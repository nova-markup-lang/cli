// @ts-check
const { TokenType, NodeTag, makeNode } = require("./types");

const RE_WORD = /\w/;

function parseInlineBracedString() {
  this.expect(TokenType.lbrace);
  let buf = "";
  while (this.peek().type !== TokenType.rbrace && this.peek().type !== TokenType.eof) {
    const tok = this.peek();
    if (tok.type === TokenType.lbrace) {
      buf += "{";
      buf += this.parseInlineBracedString();
      buf += "}";
    } else {
      this.advance();
      if (tok.type === TokenType.string) {
        buf += `"${tok.value}"`;
      } else if (tok.type === TokenType.command) {
        buf += "@" + tok.value;
      } else if (tok.type === TokenType.at) {
        buf += "@";
      } else if (tok.type === TokenType.lparen) {
        buf += "(";
      } else if (tok.type === TokenType.rparen) {
        buf += ")";
      } else {
        buf += tok.value || "";
      }
    }
  }
  this.expect(TokenType.rbrace);
  return this.pool.dup(buf);
}

function parseInlineBracedContent() {
  this.expect(TokenType.lbrace);
  const nodes = [];
  let textBuf = "";

  const flush = () => {
    if (textBuf) {
      nodes.push(makeNode(NodeTag.text, { value: this.pool.dup(textBuf) }));
      textBuf = "";
    }
  };

  while (this.peek().type !== TokenType.rbrace && this.peek().type !== TokenType.eof) {
    const tok = this.peek();
    switch (tok.type) {
      case TokenType.text:
      case TokenType.string:
      case TokenType.number:
      case TokenType.bool:
      case TokenType.null:
        this.advance();
        if (textBuf.length > 0 && RE_WORD.test(textBuf[textBuf.length - 1]) && RE_WORD.test(tok.value[0])) textBuf += " ";
        textBuf += tok.value;
        break;
      case TokenType.ident:
        this.advance();
        if (textBuf.length > 0 && RE_WORD.test(textBuf[textBuf.length - 1]) && RE_WORD.test(tok.value[0])) textBuf += " ";
        textBuf += tok.value;
        break;
      case TokenType.command:
        flush();
        {
          const inl = this.parseInlineCommand();
          if (inl) nodes.push(inl);
        }
        break;
      case TokenType.at:
        this.advance();
        textBuf += "@";
        break;
      case TokenType.math_inline:
        flush();
        this.advance();
        nodes.push(makeNode(NodeTag.math_inline, { source: tok.value }));
        break;
      case TokenType.interp_start:
        flush();
        this.advance();
        nodes.push(makeNode(NodeTag.interpolation, { expression: tok.value }));
        break;
      case TokenType.bang:
      case TokenType.dash:
      case TokenType.star:
      case TokenType.plus:
      case TokenType.pipe: {
        this.advance();
        textBuf += tok.value;
        break;
      }
      case TokenType.lparen:
      case TokenType.rparen:
      case TokenType.lbracket:
      case TokenType.rbracket:
      case TokenType.equals:
      case TokenType.colon:
      case TokenType.dot: {
        this.advance();
        const c =
          tok.type === TokenType.lparen ? "(" :
            tok.type === TokenType.rparen ? ")" :
              tok.type === TokenType.lbracket ? "[" :
                tok.type === TokenType.rbracket ? "]" :
                  tok.type === TokenType.equals ? "=" :
                    tok.type === TokenType.colon ? ":" :
                      tok.value[0] || " ";
        textBuf += c;
        break;
      }
      case TokenType.comma:
        this.advance();
        flush();
        nodes.push(makeNode(NodeTag.text, { value: ", " }));
        break;
      case TokenType.newline:
      case TokenType.indent:
      case TokenType.dedent:
        this.advance();
        break;
      default:
        flush();
        return nodes;
    }
  }
  flush();
  if (this.peek().type === TokenType.rbrace) this.advance();
  else this.skipToRbrace();
  return nodes;
}

module.exports = {
  parseInlineBracedString,
  parseInlineBracedContent,
};
