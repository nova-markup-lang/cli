// @ts-check
const { TokenType, NodeTag, makeNode } = require("./types");
const { tokenize } = require("./lexer");

const FOR_VAR_TOKENS = [TokenType.ident, TokenType.number, TokenType.string, TokenType.bool, TokenType.null];

function parseIf() {
  let condition = "";
  if (this.peek().type === TokenType.lparen) {
    const lparen = this.advance();
    const condStart = lparen.pos;
    let depth = 1;
    while (depth > 0 && this.peek().type !== TokenType.eof) {
      const tok = this.peek();
      if (tok.type === TokenType.lparen) depth++;
      else if (tok.type === TokenType.rparen) depth--;
      if (depth === 0) break;
      this.advance();
    }
    const rparen = this.peek();
    const condEnd = rparen.pos - 1;
    const raw = this.source.slice(condStart, condEnd);
    condition = this.pool.dup(raw.trim());
    this.expect(TokenType.rparen);
  }
  let thenBody = [];
  if (this.peek().type === TokenType.lbrace) thenBody = this.parseBlockWithChildren();
  let elseBody = [];
  this.skipNewlines();
  if (this.peek().type === TokenType.command && this.peek().value === "else") {
    this.advance();
    this.skipNewlines();
    if (this.peek().type === TokenType.command && this.peek().value === "if") {
      this.advance();
      elseBody = [this.parseIf()];
    } else if (this.peek().type === TokenType.lbrace) {
      elseBody = this.parseBlockWithChildren();
    }
  }
  const condTokens = condition ? tokenize(condition) : [];
  return makeNode(NodeTag.if_block, { condition, condition_tokens: condTokens, then_body: thenBody, else_body: elseBody });
}

function parseFor() {
  const hasParens = this.peek().type === TokenType.lparen;
  if (hasParens) this.advance();
  const varName = this.expect(TokenType.ident).value;
  let iterable;
  if (this.peek().type === TokenType.ident && this.peek().value === "in") {
    const inTok = this.advance();
    if (hasParens) {
      const iterStart = inTok.pos;
      let depth = 1;
      while (depth > 0 && this.peek().type !== TokenType.eof) {
        const tok = this.peek();
        if (tok.type === TokenType.lparen) depth++;
        else if (tok.type === TokenType.rparen) depth--;
        if (depth === 0) break;
        this.advance();
      }
      const rparenTok = this.peek();
      iterable = this.pool.dup(this.source.slice(iterStart, rparenTok.pos - 1).trim());
    } else {
      const parts = [];
      while (this.peek().type !== TokenType.newline && this.peek().type !== TokenType.eof) {
        if (FOR_VAR_TOKENS.includes(this.peek().type)) {
          parts.push(this.advance().value);
        } else break;
      }
      iterable = parts.join(" ");
    }
  } else if (hasParens) {
    this.expect(TokenType.comma);
    iterable = this.expect(TokenType.ident).value;
  } else {
    iterable = this.expect(TokenType.ident).value;
  }
  if (hasParens) this.expect(TokenType.rparen);
  let body = [];
  if (this.peek().type === TokenType.lbrace) body = this.parseBlockWithChildren();
  return makeNode(NodeTag.for_block, { var_name: varName, iterable, body });
}

module.exports = { parseIf, parseFor };
