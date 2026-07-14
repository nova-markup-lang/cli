// @ts-check
const { NodeTag, makeNode } = require("./types");
const { tokenize } = require("./lexer");
const { evalBuiltin } = require("./builtins");
const RE_SIMPLE_IDENT = /^[a-zA-Z_$][\w$]*$/;
const { Env } = require("./env");
const { ExprParser } = require("./expr-parser");
const { resolveInterpolations } = require("./interpreter-util");
const { expandMacro } = require("./macro-expander");
const flow = require("./eval-flow");
const mod = require("./eval-module");

class Interpreter {
  /** @param {{ baseDir?: string }} [options] */
  constructor(options = {}) {
    /** @type {Env} */ this.globalEnv = new Env();
    /** @type {string} */ this.baseDir = options.baseDir || process.cwd();
    /** @type {Set<string>} */ this.loadedModules = new Set();
    /** @type {{ sections: Record<string,{number:string,title:string,hasId:boolean}>, labels: Record<string,{id:string}>, citations: Record<string,{number:number}> }} */ this.refs =
      { sections: {}, labels: {}, citations: {} };
    /** @type {number} */ this.citationCounter = 0;
    /** @type {number} */ this.footnoteCounter = 0;
    /** @type {Array<{number:string,content:any[]}>} */ this.footnoteEntries = [];
  }

  /** @param {{ tag: string, data: any }} doc @returns {{ tag: string, data: any }} */
  evalDocument(doc) {
    this.citationCounter = 0;
    this.footnoteCounter = 0;
    this.footnoteEntries = [];
    this.collectReferences(doc);
    const children = [];
    for (const child of doc.data.children) {
      const result = this.evalNode(child, this.globalEnv);
      if (result != null) children.push(result);
    }
    doc.data.children = children;
    doc.data.footnotes = this.footnoteEntries;
    return doc;
  }

  /** @param {{ tag: string, data: any }} doc @returns {void} */
  collectReferences(doc) {
    this.refs = { sections: {}, labels: {}, citations: {} };
    const sectionStack = [];
    const walk = (nodes, parentDepth) => {
      for (const node of nodes) {
        if (!node || !node.tag) continue;
        if (node.tag === NodeTag.block) {
          const data = node.data;
          if (data.name === "chapter" || data.name === "section") {
            const depth = data.name === "chapter" ? 0 : Math.max(0, parentDepth + 1);
            while (sectionStack.length <= depth) sectionStack.push(0);
            sectionStack[depth]++;
            sectionStack.length = depth + 1;
            const number = sectionStack.join(".");
            const title = extractSectionTitle(data);
            const hasId = !!(data.attrs && data.attrs.id);
            if (hasId) {
              this.refs.sections[data.attrs.id] = { number, title, hasId: true };
            } else {
              const key = `__auto_${number.replace(/\./g, "_")}`;
              this.refs.sections[key] = { number, title, hasId: false };
            }
            walk(data.children, depth);
            continue;
          }
          walk(data.children, parentDepth);
          walk(data.inline_content, parentDepth);
        }
        if (node.tag === NodeTag.inline_block) {
          if (node.data.name === "label" && node.data.attrs && node.data.attrs.id) {
            this.refs.labels[node.data.attrs.id] = { id: node.data.attrs.id };
          }
          walk(node.data.content, parentDepth);
        }
        if (node.tag === NodeTag.biblio_entry) {
          this.citationCounter++;
          this.refs.citations[node.data.key] = { number: this.citationCounter };
        }
      }
    };
    walk(doc.data.children, -1);
  }

  /** @returns {Array<{id:string,number:string,title:string,children:any[]}>} */
  buildTocTree() {
    const entries = [];
    for (const [id, info] of Object.entries(this.refs.sections)) {
      const parts = info.number.split(".").map((n) => parseInt(n, 10));
      const entry = { number: info.number, title: info.title, sortKey: parts, children: [] };
      if (info.hasId) entry.id = id;
      entries.push(entry);
    }
    entries.sort((a, b) => {
      for (let i = 0; i < Math.max(a.sortKey.length, b.sortKey.length); i++) {
        const av = a.sortKey[i] || 0;
        const bv = b.sortKey[i] || 0;
        if (av !== bv) return av - bv;
      }
      return 0;
    });
    const root = { children: [] };
    const stack = [root];
    for (const entry of entries) {
      while (stack.length > entry.sortKey.length) stack.pop();
      while (stack.length <= entry.sortKey.length) stack.push({ children: [] });
      stack[entry.sortKey.length - 1].children.push(entry);
      stack[entry.sortKey.length] = entry;
    }
    return root.children;
  }

  /** @param {{ tag: string, data: any }} node @param {Env} env @returns {any} */
  evalNode(node, env) {
    switch (node.tag) {
      case NodeTag.document:
        return this.evalDocument(node);
      case NodeTag.block:
        return this.evalBlock(node.data, env);
      case NodeTag.inline_block:
        return this.evalInline(node.data, env);
      case NodeTag.text:
        return this.evalText(node.data, env);
      case NodeTag.interpolation:
        return this.evalInterpolation(node.data, env);
      case NodeTag.math_inline:
      case NodeTag.math_display:
        return node;
      case NodeTag.list_block:
        return this.evalList(node.data, env);
      case NodeTag.table_block:
        return node;
      case NodeTag.macro_def:
        env.defMacro(node.data.name, node.data);
        return null;
      case NodeTag.schema_def:
      case NodeTag.service_def:
        return node;
      case NodeTag.if_block:
        return this.evalIf(node.data, env);
      case NodeTag.for_block:
        return this.evalFor(node.data, env);
      case NodeTag.use_block:
        this.evalUse(node.data.path);
        return null;
      case NodeTag.meta_block:
        return node;
      default:
        return node;
    }
  }

  /** @param {string} expr @param {Env} env @returns {any} */
  evalInterpolationExpr(expr, env) {
    if (!expr || expr.trim().length === 0) return null;
    const trimmed = expr.trim();
    if (RE_SIMPLE_IDENT.test(trimmed)) return env.get(trimmed) ?? null;
    const tokens = tokenize(trimmed);
    return new ExprParser(tokens, env, trimmed, (cond, e) =>
      this.evaluateCondition(cond, e),
    ).parse();
  }

  /**
   * @param {string} str
   * @param {Env} env
   * @returns {string}
   */
  resolveInterpolations(str, env) {
    return resolveInterpolations(str, env, (expr) => this.evalInterpolationExpr(expr, env));
  }

  /** @param {{ [key: string]: string }} attrs @param {Env} env @returns {{ [key: string]: string }} */
  evalAttrs(attrs, env) {
    /** @type {{ [key: string]: string }} */
    const result = {};
    for (const [key, value] of Object.entries(attrs)) {
      result[key] = this.resolveInterpolations(value, env);
    }
    return result;
  }

  /** @param {{ name: string, attrs: any, inline_content: any[], children: any[] }} block @param {Env} env @returns {{ tag: string, data: any }} */
  evalBlock(block, env) {
    block = { ...block };
    if (!block.name || block.name.length === 0) {
      block.children = this.evalChildren(block.children, env);
      return makeNode(NodeTag.block, block);
    }
    block.attrs = this.evalAttrs(block.attrs, env);
    if ((block.name === "section" || block.name === "chapter") && block.attrs.id) {
      const ref = this.refs.sections[block.attrs.id];
      if (ref) block.attrs["section-number"] = ref.number;
    }
    if (block.name === "toc") {
      /** @type {any} */ (block).toc_entries = this.buildTocTree();
      block.children = this.evalChildren(block.children, env);
      block.inline_content = this.evalInlineList(block.inline_content, env);
      return makeNode(NodeTag.block, block);
    }
    const macro = env.lookupMacro(block.name);
    if (macro) {
      return expandMacro(this, macro, block, env);
    }
    const hasNamedAttrs = Object.keys(block.attrs).some((k) => !/^\d+$/.test(k));
    const hasChildren = block.children && block.children.length > 0;
    const builtin =
      !hasNamedAttrs && !hasChildren
        ? evalBuiltin(block.name, this.collectArgs(block.inline_content, env, block.attrs))
        : null;
    if (builtin) return builtin;
    block.children = this.evalChildren(block.children, env);
    block.inline_content = this.evalInlineList(block.inline_content, env);
    return makeNode(NodeTag.block, block);
  }

  /**
   * @param {any[]} nodes
   * @param {Env} env
   * @param {{ [key: string]: string }} attrs
   * @returns {string[]}
   */
  collectArgs(nodes, env, attrs) {
    const positional = (nodes || []).map((n) => {
      if (n.tag === NodeTag.text) return n.data.value;
      if (n.tag === NodeTag.interpolation) {
        const resolved = this.evalInterpolationExpr(n.data.expression, env);
        return resolved != null ? String(resolved) : "";
      }
      return "";
    });
    if (attrs && positional.length === 0) {
      const keys = Object.keys(attrs).sort((a, b) => Number(a) - Number(b));
      for (const key of keys) {
        if (/^\d+$/.test(key)) positional.push(attrs[key]);
      }
    }
    return positional;
  }

  /** @param {any[]} inline_content @param {any[]} children @returns {string} */
  collectCodeText(inline_content, children) {
    const parts = [];
    for (const node of inline_content) {
      if (node.tag === NodeTag.text) parts.push(node.data.value);
    }
    for (const node of children) {
      if (node.tag === NodeTag.text) parts.push(node.data.value);
    }
    return parts.join("");
  }

  /** @param {{ inline_content: any[], children: any[] }} codeBlock @param {Env} env @returns {{ tag: string, data: { value: string } }|null} */
  execCodeBlock(codeBlock, env) {
    const raw = this.collectCodeText(codeBlock.inline_content, codeBlock.children);
    const jsCode = raw.replace(/#\{([^}]+)\}/g, (match, expr) => {
      const trimmed = expr.trim();
      const val = env.get(trimmed);
      if (val !== null && val !== undefined) return JSON.stringify(val);
      return match;
    });
    try {
      const fn = new Function(`return (${jsCode})`);
      const result = fn();
      if (result === undefined || result === null) return null;
      return makeNode(NodeTag.text, { value: String(result) });
    } catch (e) {
      return makeNode(NodeTag.text, { value: `[code error: ${e.message}]` });
    }
  }

  /** @param {{ name: string, attrs: any, content: any[] }} inl @param {Env} env @returns {{ tag: string, data: any }} */
  evalInline(inl, env) {
    inl = { ...inl };
    inl.attrs = this.evalAttrs(inl.attrs || {}, env);
    if (inl.name === "ref") {
      const key = inl.attrs.key || "";
      const ref = this.refs.sections[key] || this.refs.labels[key];
      if (ref) inl.attrs.resolved = /** @type {{number?: string}} */ (ref).number || key;
    } else if (inl.name === "cite") {
      const key = inl.attrs.key || "";
      const cit = this.refs.citations[key];
      if (cit) inl.attrs.resolved = String(cit.number);
    } else if (inl.name === "footnote") {
      this.footnoteCounter++;
      inl.attrs.number = String(this.footnoteCounter);
      inl.content = this.evalInlineList(inl.content, env);
      this.footnoteEntries.push({
        number: inl.attrs.number,
        content: inl.content,
      });
      return makeNode(NodeTag.inline_block, inl);
    } else if (inl.name === "if") {
      const condition = inl.attrs && inl.attrs["0"];
      const ok = this.evaluateCondition(condition, env);
      if (ok) {
        inl.content = this.evalInlineList(inl.content, env);
        return makeNode(NodeTag.inline_block, inl);
      }
      return null;
    }
    const builtin = evalBuiltin(inl.name, this.collectArgs(inl.content, env, inl.attrs));
    if (builtin) return builtin;
    const macro = env.lookupMacro(inl.name);
    if (macro) {
      return expandMacro(
        this,
        macro,
        {
          name: inl.name,
          attrs: inl.attrs,
          inline_content: inl.content || [],
          children: [],
        },
        env,
      );
    }
    inl.content = this.evalInlineList(inl.content, env);
    return makeNode(NodeTag.inline_block, inl);
  }

  /** @param {{ value: string }} _text @returns {{ tag: string, data: { value: string } }} */
  evalText(_text, _env) {
    return makeNode(NodeTag.text, { value: _text.value });
  }

  /** @param {{ expression: string }} interp @param {Env} env @returns {{ tag: string, data: { value: string } }} */
  evalInterpolation(interp, env) {
    const resolved = this.evalInterpolationExpr(interp.expression, env);
    if (resolved != null) return makeNode(NodeTag.text, { value: String(resolved) });
    return makeNode(NodeTag.text, { value: interp.expression });
  }

  /** @param {any[]} children @param {Env} env @returns {any[]} */
  evalChildren(children, env) {
    const result = [];
    for (const child of children) {
      const evaled = this.evalNode(child, env);
      if (evaled != null) result.push(evaled);
    }
    return result;
  }

  /** @param {any[]} nodes @param {Env} env @returns {any[]} */
  evalInlineList(nodes, env) {
    const result = [];
    for (const node of nodes) {
      const evaled = this.evalNode(node, env);
      if (evaled != null) result.push(evaled);
    }
    return result;
  }

  /** @param {{ items: any[], ordered: boolean }} list @param {Env} env @returns {{ tag: string, data: any }} */
  evalList(list, env) {
    const newItems = [];
    for (const item of list.items) {
      if (item.tag === NodeTag.block) {
        const children = this.evalChildren(item.data.children, env);
        newItems.push(makeNode(NodeTag.block, { ...item.data, children }));
      } else {
        newItems.push(item);
      }
    }
    return makeNode(NodeTag.list_block, { ...list, items: newItems });
  }

  /** @returns {any} */ evalIf(ifblk, env) {
    return flow.evalIf.call(this, ifblk, env);
  }
  /** @returns {any} */ evalFor(forblk, env) {
    return flow.evalFor.call(this, forblk, env);
  }
  /** @returns {boolean} */ evaluateCondition(condition, env) {
    return flow.evaluateCondition.call(this, condition, env);
  }
  /** @returns {boolean} */ parseCondition(tokens, env) {
    return flow.parseCondition.call(this, tokens, env);
  }

  /** @returns {string|null} */ resolveModulePath(modulePath) {
    return mod.resolveModule.call(this, modulePath);
  }
  /** @returns {void} */ evalUse(modulePath) {
    return mod.evalUse.call(this, modulePath);
  }
}

/** @param {{ children?: any[], inline_content?: any[] }} data @returns {string} */
function extractSectionTitle(data) {
  for (const child of data.children || []) {
    if (child.tag === NodeTag.block && child.data.name === "title") {
      let buf = "";
      for (const c of child.data.inline_content || []) {
        if (c.tag === NodeTag.text) buf += c.data.value;
      }
      return buf;
    }
  }
  return "";
}

/**
 * @param {{ tag: string, data: any }} doc
 * @param {{ baseDir?: string }} [options]
 * @returns {{ tag: string, data: any }}
 */
function interpret(doc, options = {}) {
  const interp = new Interpreter(options);
  return interp.evalDocument(doc);
}

module.exports = { Interpreter, Env, interpret, deepClone: require("./deep-clone").deepClone };
