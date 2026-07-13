// @ts-check
const { TokenType, NodeTag, makeNode } = require("./types");

const LIST_START_TOKENS = [TokenType.dash, TokenType.star, TokenType.plus];

function parseList(ordered) {
  const items = [];
  while (/** @type {string[]} */(LIST_START_TOKENS).includes(this.peek().type)) {
    this.advance();
    const itemNodes = this.parseListItemContent();
    const item = itemNodes.length === 1 ? itemNodes[0] :
      makeNode(NodeTag.block, {
        name: "li",
        attrs: {},
        inline_content: [],
        children: itemNodes,
      });
    items.push(item);
    this.skipNewlines();
  }
  return makeNode(NodeTag.list_block, { ordered, items });
}

function parseUL(ordered) {
  this.parseAttrs();
  const items = [];
  if (this.peek().type === TokenType.lbrace) {
    this.advance();
    this.skipNewlines();
    this.skipIndentDedent();
    while (this.peek().type !== TokenType.rbrace && this.peek().type !== TokenType.eof) {
      this.skipNewlines();
      this.skipIndentDedent();
      if (this.peek().type === TokenType.rbrace) break;
      const tok = this.peek();
      if (tok.type === TokenType.dash || tok.type === TokenType.star || (ordered && tok.type === TokenType.plus)) {
        this.advance();
        const itemNodes = this.parseListItemContent();
        const item = itemNodes.length === 1 ? itemNodes[0] :
          makeNode(NodeTag.block, {
            name: "li",
            attrs: {},
            inline_content: [],
            children: itemNodes,
          });
        items.push(item);
      } else break;
      this.skipNewlines();
    }
    this.skipToRbrace();
    this.expect(TokenType.rbrace);
  }
  return makeNode(NodeTag.list_block, { ordered, items });
}

function parseListItemContent() {
  const nodes = [];
  this.skipNewlines();
  if (this.peek().type === TokenType.command) {
    const block = this.parseBlock();
    if (block) nodes.push(block);
    return nodes;
  }
  let textParts = "";
  let lastWasText = false;

  while (true) {
    const tok = this.peek();
    switch (tok.type) {
      case TokenType.text:
        this.advance();
        textParts += tok.value;
        lastWasText = true;
        break;
      case TokenType.string:
      case TokenType.bool:
      case TokenType.null:
        this.advance();
        textParts += tok.value;
        lastWasText = false;
        break;
      case TokenType.number:
        this.advance();
        if (lastWasText) textParts += " ";
        textParts += tok.value;
        lastWasText = false;
        break;
      case TokenType.ident:
        this.advance();
        if (lastWasText) textParts += " ";
        textParts += tok.value;
        lastWasText = false;
        break;
      case TokenType.command: {
        if (textParts) {
          nodes.push(makeNode(NodeTag.text, { value: this.pool.dup(textParts) }));
          textParts = "";
        }
        const inl = this.parseInlineCommand();
        if (inl) nodes.push(inl);
        lastWasText = false;
        break;
      }
      case TokenType.at: {
        this.advance();
        textParts += "@";
        lastWasText = false;
        break;
      }
      case TokenType.math_inline:
        if (textParts) {
          nodes.push(makeNode(NodeTag.text, { value: this.pool.dup(textParts) }));
          textParts = "";
        }
        this.advance();
        nodes.push(makeNode(NodeTag.math_inline, { source: tok.value }));
        lastWasText = false;
        break;
      case TokenType.interp_start:
        if (textParts) {
          nodes.push(makeNode(NodeTag.text, { value: this.pool.dup(textParts) }));
          textParts = "";
        }
        this.advance();
        nodes.push(makeNode(NodeTag.interpolation, { expression: tok.value }));
        lastWasText = false;
        break;
      case TokenType.bang:
      case TokenType.dash:
      case TokenType.star:
      case TokenType.plus:
      case TokenType.pipe:
        this.advance();
        if (lastWasText) textParts += " ";
        textParts += tok.value;
        lastWasText = false;
        break;
      default:
        if (textParts) {
          nodes.push(makeNode(NodeTag.text, { value: this.pool.dup(textParts) }));
        }
        return nodes;
    }
  }
}

module.exports = { parseList, parseUL, parseListItemContent };
