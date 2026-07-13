// @ts-check
const { TokenType, NodeTag, makeNode } = require("./types");
const { ParseError, StringPool } = require("./parser-util");
const inline = require("./parser-inline");
const inlineBraced = require("./parser-inline-braced");
const macro = require("./parser-macro");
const decl = require("./parser-decl");
const flow = require("./parser-flow");
const table = require("./parser-table");
const code = require("./parser-code");
const attrs = require("./parser-attrs");
const lists = require("./parser-lists");
const block = require("./parser-block");

/** @param {import("./types").Token[]} tokens @param {string} [source] @returns {{ tag: string, data: any }} */
function parse(tokens, source) {
  const pool = new StringPool();
  const p = new Parser(tokens, pool, source);
  return p.parse();
}

class Parser {
  /** @param {import("./types").Token[]} tokens @param {StringPool} pool @param {string} [source] */
  constructor(tokens, pool, source) {
    /** @type {import("./types").Token[]} */ this.tokens = tokens;
    /** @type {number} */ this.pos = 0;
    /** @type {StringPool} */ this.pool = pool;
    /** @type {string} */ this.source = source || "";
  }

  peek(offset = 0) {
    const idx = this.pos + offset;
    return idx < this.tokens.length ? this.tokens[idx] : this.tokens[this.tokens.length - 1];
  }

  advance() {
    return this.tokens[this.pos++];
  }

  expect(type) {
    const tok = this.peek();
    if (tok.type !== type) {
      throw new ParseError(
        `Expected ${type}, got ${tok.type} ('${tok.value}')`,
        tok,
        this.source
      );
    }
    return this.advance();
  }

  maybe(type) {
    if (this.peek().type === type) return this.advance();
    return null;
  }

  skipNewlines() {
    while (this.peek().type === TokenType.newline) this.advance();
  }

  skipIndentDedent() {
    while (this.peek().type === TokenType.indent || this.peek().type === TokenType.dedent) this.advance();
  }

  parse() {
    const children = [];
    const meta = {};

    while (this.peek().type !== TokenType.eof) {
      const node = this.parseTopLevel();
      if (node) {
        if (node.tag === NodeTag.meta_block) {
          Object.assign(meta, node.data.pairs);
        } else {
          children.push(node);
        }
      }
      this.skipNewlines();
    }

    return makeNode(NodeTag.document, {
      children,
      meta,
    });
  }

  // Mixed-in methods delegated to sub-modules
  /** @returns {any} */ parseTopLevel() { return block.parseTopLevel.call(this); }
  /** @returns {any} */ parseBlock() { return block.parseBlock.call(this); }
  /** @returns {any[]} */ parseBlockWithChildren() { return block.parseBlockWithChildren.call(this); }
  /** @param {string} name @returns {any} */ parseMapping(name) { return block.parseMapping.call(this, name); }

  /** @returns {any} */ parseAttrs() { return attrs.parseAttrs.call(this); }
  /** @returns {any} */ parseAttrValue() { return attrs.parseAttrValue.call(this); }
  /** @returns {any} */ parseArrayLiteral() { return attrs.parseArrayLiteral.call(this); }
  /** @returns {void} */ skipToRbrace() { return attrs.skipToRbrace.call(this); }

  /** @returns {any} */ parseList(ordered) { return lists.parseList.call(this, ordered); }
  /** @returns {any} */ parseUL(ordered) { return lists.parseUL.call(this, ordered); }
  /** @returns {any} */ parseListItemContent() { return lists.parseListItemContent.call(this); }

  /** @returns {any} */ parseMacroDef() { return macro.parseMacroDef.call(this); }
  /** @returns {any} */ parseUse() { return macro.parseUse.call(this); }

  /** @returns {any} */ parseMeta() { return decl.parseMeta.call(this); }
  /** @returns {any} */ parseMetaValue() { return decl.parseMetaValue.call(this); }
  /** @returns {any} */ parseEntry() { return decl.parseEntry.call(this); }
  /** @returns {any} */ parseSchema() { return decl.parseSchema.call(this); }
  /** @returns {any} */ parseTypeExpr() { return decl.parseTypeExpr.call(this); }
  /** @returns {any} */ parseService() { return decl.parseService.call(this); }

  /** @returns {any} */ parseIf() { return flow.parseIf.call(this); }
  /** @returns {any} */ parseFor() { return flow.parseFor.call(this); }

  /** @returns {any} */ parseTable() { return table.parseTable.call(this); }
  /** @returns {any} */ parseTableRowContent() { return table.parseTableRowContent.call(this); }
  /** @returns {any} */ parseTableData() { return table.parseTableData.call(this); }
  /** @returns {any} */ parseTableArrayData() { return table.parseTableArrayData.call(this); }
  /** @returns {any} */ parseTableArrayData2() { return table.parseTableArrayData2.call(this); }

  /** @returns {any} */ parseCode() { return code.parseCode.call(this); }
  /** @returns {any} */ parseEquation() { return block.parseEquation.call(this); }

  // Mixed-in methods delegated to parser-inline
  /** @returns {any} */ parseInlineContent() { return inline.parseInlineContent.call(this); }
  /** @returns {any} */ parseInlineCommand() { return inline.parseInlineCommand.call(this); }
  /** @returns {any} */ parseInlineCommandValue() { return inline.parseInlineCommandValue.call(this); }
  /** @returns {string} */ parseInlineBracedString() { return inlineBraced.parseInlineBracedString.call(this); }
  /** @param {string} name @returns {any} */ parseRefLikeInline(name) { return inline.parseRefLikeInline.call(this, name); }
  /** @returns {any} */ parseInlineBracedContent() { return inlineBraced.parseInlineBracedContent.call(this); }
}

module.exports = { parse, Parser };
