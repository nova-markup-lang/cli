// @ts-check
const { TokenType } = require("./types");

const ARRAY_SEP_TOKENS = [TokenType.comma, TokenType.indent, TokenType.dedent];
const INDENT_TOKENS = [TokenType.indent, TokenType.dedent];

function skipToRbrace() {
  let depth = 1;
  while (depth > 0 && this.peek().type !== TokenType.eof) {
    const t = this.peek().type;
    if (t === TokenType.string) { this.advance(); continue; }
    if (t === TokenType.lbrace) depth++;
    else if (t === TokenType.rbrace) depth--;
    if (depth > 0) this.advance();
  }
}

function parseAttrs() {
  const attrs = {};
  if (this.peek().type !== TokenType.lparen) return attrs;
  this.advance();
  let idx = 0;
  this.skipNewlines();
  while (this.peek().type !== TokenType.rparen && this.peek().type !== TokenType.eof) {
    this.skipNewlines();
    this.skipIndentDedent();
    if (this.peek().type === TokenType.rparen) break;
    if (this.peek().type === TokenType.comma) { this.advance(); continue; }

    const keyTok = this.peek();
    if (keyTok.type === TokenType.ident && this.peek(1).type === TokenType.colon) {
      this.advance();
      this.advance();
      attrs[keyTok.value] = this.parseAttrValue();
    } else if (keyTok.type === TokenType.ident && this.peek(1).type === TokenType.equals) {
      this.advance();
      this.advance();
      attrs[keyTok.value] = this.parseAttrValue();
    } else if (keyTok.type === TokenType.ident &&
      (this.peek(1).type === TokenType.comma ||
        this.peek(1).type === TokenType.rparen ||
        this.peek(1).type === TokenType.newline)) {
      this.advance();
      attrs[keyTok.value] = "true";
    } else {
      const val = this.parseAttrValue();
      attrs[String(idx++)] = val;
    }
    this.maybe(TokenType.comma);
    this.skipNewlines();
  }
  this.expect(TokenType.rparen);
  return attrs;
}

function parseAttrValue() {
  const tok = this.peek();
  switch (tok.type) {
    case TokenType.string:
    case TokenType.number:
    case TokenType.bool:
    case TokenType.null: {
      const val = this.advance().value;
      if (this.peek().type === TokenType.interp_start) {
        let combined = val;
        while (this.peek().type === TokenType.string || this.peek().type === TokenType.interp_start) {
          const n = this.peek();
          if (n.type === TokenType.interp_start) {
            this.advance();
            combined += `#{${n.value}}`;
          } else {
            combined += this.advance().value;
          }
        }
        return combined;
      }
      return val;
    }
    case TokenType.ident: {
      const val = this.advance().value;
      if (this.peek().type === TokenType.interp_start) {
        let combined = val;
        while (this.peek().type === TokenType.string || this.peek().type === TokenType.interp_start) {
          const n = this.peek();
          if (n.type === TokenType.interp_start) {
            this.advance();
            combined += `#{${n.value}}`;
          } else {
            combined += this.advance().value;
          }
        }
        return combined;
      }
      return val;
    }
    case TokenType.text:
      return this.advance().value;
    case TokenType.bang:
      return this.advance().value;
    case TokenType.dash:
      if (this.peek(1).type === TokenType.number) {
        const neg = this.advance().value;
        return neg + this.advance().value;
      }
      return this.advance().value;
    case TokenType.dot:
      return this.advance().value;
    case TokenType.lbracket:
      return this.parseArrayLiteral();
    case TokenType.lbrace:
      return this.parseInlineBracedString();
    case TokenType.command:
      return this.parseInlineCommandValue();
    case TokenType.interp_start: {
      let val = `#{${this.advance().value}}`;
      while (this.peek().type === TokenType.string || this.peek().type === TokenType.interp_start) {
        const n = this.peek();
        if (n.type === TokenType.interp_start) {
          this.advance();
          val += `#{${n.value}}`;
        } else {
          val += this.advance().value;
        }
      }
      return val;
    }
    case TokenType.lparen: {
      this.advance();
      let depth = 1;
      while (depth > 0 && this.peek().type !== TokenType.eof) {
        const t = this.advance();
        if (t.type === TokenType.lparen) depth++;
        else if (t.type === TokenType.rparen) depth--;
      }
      return "";
    }
    default:
      this.advance();
      return "";
  }
}

function parseArrayLiteral() {
  this.expect(TokenType.lbracket);
  const parts = ["["];
  let needComma = false;
  while (this.peek().type !== TokenType.rbracket && this.peek().type !== TokenType.eof) {
    this.skipNewlines();
    if (this.peek().type === TokenType.rbracket) break;
    if (/** @type {string[]} */(ARRAY_SEP_TOKENS).includes(this.peek().type)) {
      this.advance();
      if (needComma) parts.push(",");
      needComma = false;
      continue;
    }
    if (needComma) parts.push(",");
    if (this.peek().type === TokenType.lbracket) {
      parts.push(this.parseArrayLiteral());
    } else {
      parts.push(this.parseAttrValue());
    }
    needComma = true;
    this.skipNewlines();
  }
  while (/** @type {string[]} */(INDENT_TOKENS).includes(this.peek().type)) this.advance();
  this.expect(TokenType.rbracket);
  parts.push("]");
  return parts.join("");
}

module.exports = { parseAttrs, parseAttrValue, parseArrayLiteral, skipToRbrace };
