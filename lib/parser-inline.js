// @ts-check
const { TokenType, NodeTag, makeNode } = require("./types");

const RE_WORD = /\w/;
const REF_LIKE_NAMES = new Set(["ref", "cite", "label"]);
const REF_LIKE_TOKENS = [TokenType.ident, TokenType.colon, TokenType.string, TokenType.number, TokenType.dot];
const LINE_BREAK_TOKENS = [TokenType.newline, TokenType.indent, TokenType.dedent];

function parseInlineContent() {
  const nodes = [];
  let textBuf = "";

  const flush = () => {
    if (textBuf) {
      nodes.push(makeNode(NodeTag.text, { value: this.pool.dup(textBuf) }));
      textBuf = "";
    }
  };

  while (true) {
    const tok = this.peek();
    switch (tok.type) {
      case TokenType.text:
      case TokenType.string:
      case TokenType.number:
        this.advance();
        textBuf += tok.value;
        break;
      case TokenType.bool:
      case TokenType.null:
        this.advance();
        textBuf += tok.value;
        break;
      case TokenType.ident:
        if (this.peek(1).type === TokenType.colon) {
          this.advance();
          textBuf += tok.value;
          textBuf += this.advance().value;
          break;
        }
        this.advance();
        if (textBuf.length > 0 && RE_WORD.test(textBuf[textBuf.length - 1]) && RE_WORD.test(tok.value[0])) {
          textBuf += " ";
        }
        textBuf += tok.value;
        break;
      case TokenType.command: {
        flush();
        const inl = this.parseInlineCommand();
        if (inl) nodes.push(inl);
        break;
      }
      case TokenType.math_inline:
        flush();
        this.advance();
        nodes.push(makeNode(NodeTag.math_inline, { source: tok.value }));
        break;
      case TokenType.math_display:
        flush();
        this.advance();
        nodes.push(makeNode(NodeTag.math_display, { source: tok.value }));
        break;
      case TokenType.interp_start:
        flush();
        this.advance();
        nodes.push(makeNode(NodeTag.interpolation, { expression: tok.value }));
        break;
      case TokenType.lbrace:
        if (nodes.length > 0 && nodes[nodes.length - 1].tag === NodeTag.text) {
          this.advance();
          textBuf += "{";
          break;
        } else {
          flush();
          return nodes;
        }
      case TokenType.bang:
      case TokenType.dash:
      case TokenType.star:
      case TokenType.plus:
      case TokenType.pipe:
        this.advance();
        textBuf += tok.value;
        break;
      case TokenType.lt:
      case TokenType.gt:
        this.advance();
        textBuf += tok.value;
        break;
      case TokenType.lparen:
      case TokenType.rparen:
        this.advance();
        textBuf += tok.value;
        break;
      case TokenType.lbracket:
      case TokenType.rbracket:
      case TokenType.equals:
      case TokenType.colon:
      case TokenType.dot:
        this.advance();
        break;
      default:
        flush();
        return nodes;
    }
  }
}

function parseInlineCommand() {
  const name = this.expect(TokenType.command).value;
  if (REF_LIKE_NAMES.has(name)) return this.parseRefLikeInline(name);
  const attrs = this.parseAttrs();
  let content = [];
  if (this.peek().type === TokenType.lbrace) {
    content = this.parseInlineBracedContent();
  } else if (this.peek().type === TokenType.code_content || this.peek().type === TokenType.interp_start) {
    const codeParts = [];
    while (this.peek().type === TokenType.code_content || this.peek().type === TokenType.interp_start) {
      const tok = this.advance();
      if (tok.type === TokenType.code_content) {
        codeParts.push(makeNode(NodeTag.text, { value: tok.value }));
      } else {
        codeParts.push(makeNode(NodeTag.interpolation, { expression: tok.value }));
      }
    }
    content = codeParts;
  }
  return makeNode(NodeTag.inline_block, { name, attrs, content });
}

function parseInlineCommandValue() {
  const name = this.expect(TokenType.command).value;
  this.parseAttrs();
  if (this.peek().type === TokenType.lparen) this.parseAttrs();
  let val = "";
  if (this.peek().type === TokenType.lbrace) {
    val = this.parseInlineBracedString();
  } else if (this.peek().type === TokenType.code_content || this.peek().type === TokenType.interp_start) {
    const parts = [];
    while (this.peek().type === TokenType.code_content || this.peek().type === TokenType.interp_start) {
      const tok = this.advance();
      if (tok.type === TokenType.code_content) {
        parts.push(tok.value);
      } else {
        parts.push("#{" + tok.value + "}");
      }
    }
    val = parts.join("");
  }
  if (val) return `@${name}(${val})`;
  return `@${name}`;
}

function parseRefLikeInline(name) {
  const keyAttr = name === "label" ? "id" : "key";
  const attrs = {};
  if (this.peek().type === TokenType.lparen) {
    this.advance();
    const parts = [];
    while (this.peek().type !== TokenType.rparen && this.peek().type !== TokenType.eof) {
      const tok = this.peek();
      if (REF_LIKE_TOKENS.includes(tok.type)) {
        this.advance();
        parts.push(tok.value || ":");
      } else if (tok.type === TokenType.comma) {
        this.advance();
        parts.push(", ");
      } else if (LINE_BREAK_TOKENS.includes(tok.type)) {
        this.advance();
      } else break;
    }
    const combined = parts.join("").trim();
    if (combined) attrs[keyAttr] = this.pool.dup(combined);
    this.expect(TokenType.rparen);
  }
  let content = [];
  if (name !== "label" && this.peek().type === TokenType.lbrace) {
    content = this.parseInlineBracedContent();
  }
  return makeNode(NodeTag.inline_block, { name, attrs, content });
}

module.exports = {
  parseInlineContent,
  parseInlineCommand,
  parseInlineCommandValue,
  parseRefLikeInline,
};
