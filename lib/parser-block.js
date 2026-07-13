// @ts-check
const { TokenType, NodeTag, makeNode } = require("./types");

const BLOCK_HANDLER_NAMES = {
  def: "parseMacroDef",
  macro: "parseMacroDef",
  use: "parseUse",
  meta: "parseMeta",
  schema: "parseSchema",
  service: "parseService",
  if: "parseIf",
  for: "parseFor",
  table: "parseTable",
  entry: "parseEntry",
  code: "parseCode",
  equation: "parseEquation",
};

const DEF_MACRO_NAMES = new Set(["def", "macro"]);
const REF_LIKE_NAMES = new Set(["label", "ref", "cite"]);

/** @this {import("./parser").Parser} @returns {any} */
function parseTopLevel() {
  this.skipNewlines();
  this.skipIndentDedent();
  const tok = this.peek();
  switch (tok.type) {
    case TokenType.command:
      return this.parseBlock();
    case TokenType.text: {
      this.advance();
      return makeNode(NodeTag.text, { value: tok.value });
    }
    case TokenType.string:
    case TokenType.number:
    case TokenType.bool:
    case TokenType.null: {
      this.advance();
      return makeNode(NodeTag.text, { value: tok.value });
    }
    case TokenType.interp_start: {
      this.advance();
      return makeNode(NodeTag.interpolation, { expression: tok.value });
    }
    case TokenType.dash:
    case TokenType.star:
      return this.parseList(false);
    case TokenType.plus:
      return this.parseList(true);
    case TokenType.bang: {
      this.advance();
      return makeNode(NodeTag.text, { value: "!" });
    }
    case TokenType.math_inline: {
      this.advance();
      return makeNode(NodeTag.math_inline, { source: tok.value });
    }
    case TokenType.math_display: {
      this.advance();
      return makeNode(NodeTag.math_display, { source: tok.value });
    }
    case TokenType.lbracket: {
      this.advance();
      return this.parseTableData();
    }
    default:
      this.advance();
      return null;
  }
}

/** @this {import("./parser").Parser} @returns {any} */
function parseBlock() {
  const name = this.expect(TokenType.command).value;

  const handlerName = BLOCK_HANDLER_NAMES[name];
  if (handlerName) {
    if (!DEF_MACRO_NAMES.has(name) || this.peek().type === TokenType.ident) {
      return this[handlerName]();
    }
  }

  if (name === "ul") return this.parseUL(false);
  if (name === "ol") return this.parseUL(true);
  if (name === "config") return this.parseMapping(name);

  if (REF_LIKE_NAMES.has(name)) {
    return this.parseRefLikeInline(name);
  }

  const hasAttrs = this.peek().type === TokenType.lparen;
  const attrs = this.parseAttrs();
  let inline_content = [];
  if (!hasAttrs || this.peek().type !== TokenType.command) {
    inline_content = this.parseInlineContent();
  }
  let children = [];
  if (this.peek().type === TokenType.lbrace) {
    children = this.parseBlockWithChildren();
  }
  return makeNode(NodeTag.block, {
    name,
    attrs,
    inline_content,
    children,
  });
}

/** @this {import("./parser").Parser} @returns {any[]} */
function parseBlockWithChildren() {
  this.expect(TokenType.lbrace);
  const children = [];
  this.skipNewlines();
  this.skipIndentDedent();
  while (this.peek().type !== TokenType.rbrace && this.peek().type !== TokenType.eof) {
    this.skipNewlines();
    this.skipIndentDedent();
    if (this.peek().type === TokenType.rbrace) break;
    const node = this.parseTopLevel();
    if (node) children.push(node);
  }
  this.expect(TokenType.rbrace);
  return children;
}

/** @this {import("./parser").Parser} @param {string} name @returns {any} */
function parseMapping(name) {
  const pairs = {};
  if (this.peek().type === TokenType.lbrace) {
    this.advance();
    this.skipNewlines();
    while (this.peek().type !== TokenType.rbrace && this.peek().type !== TokenType.eof) {
      this.skipNewlines();
      this.skipIndentDedent();
      if (this.peek().type === TokenType.rbrace) break;
      const keyTok = this.peek();
      if (keyTok.type === TokenType.ident &&
        (this.peek(1).type === TokenType.colon || this.peek(1).type === TokenType.equals)) {
        this.advance();
        this.advance();
        pairs[keyTok.value] = this.parseAttrValue();
      } else break;
      this.maybe(TokenType.comma);
      this.skipNewlines();
    }
    this.skipToRbrace();
    this.expect(TokenType.rbrace);
  }
  return makeNode(NodeTag.block, { name, attrs: pairs, inline_content: [], children: [] });
}

/** @this {import("./parser").Parser} @returns {any} */
function parseEquation() {
  const attrs = this.parseAttrs();
  let raw = "";
  if (this.peek().type === TokenType.lbrace) {
    const openTok = this.advance();
    const startPos = openTok.pos;
    let depth = 1;
    let endPos = startPos;
    while (this.peek().type !== TokenType.eof && depth > 0) {
      const tok = this.peek();
      if (tok.type === TokenType.lbrace) { depth++; this.advance(); }
      else if (tok.type === TokenType.rbrace) { depth--; if (depth > 0) this.advance(); else { endPos = tok.start; this.advance(); } }
      else { this.advance(); }
    }
    if (this.source) {
      raw = this.source.slice(startPos, endPos);
    }
  }
  return makeNode(NodeTag.block, {
    name: "equation",
    attrs,
    inline_content: raw.trim() ? [makeNode(NodeTag.text, { value: raw.trim() })] : [],
    children: [],
  });
}

module.exports = { parseTopLevel, parseBlock, parseBlockWithChildren, parseMapping, parseEquation };
