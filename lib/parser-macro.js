// @ts-check
const { TokenType, NodeTag, makeNode } = require("./types");

function parseMacroDef() {
  const name = this.expect(TokenType.ident).value;
  const params = [];
  const kwargs = {};
  let hasBlockParam = false;
  let blockParamName = "content";

  if (this.peek().type === TokenType.lparen) {
    this.advance();
    while (this.peek().type !== TokenType.rparen && this.peek().type !== TokenType.eof) {
      if (this.peek().type === TokenType.comma) { this.advance(); continue; }
      if (this.peek().type === TokenType.command) {
        hasBlockParam = true;
        blockParamName = this.advance().value;
      } else if (this.peek().type === TokenType.ident && this.peek(1).type === TokenType.colon) {
        const key = this.advance().value;
        this.advance();
        const typeTokens = [TokenType.ident, TokenType.null, TokenType.bool, TokenType.string, TokenType.number];
        if (typeTokens.includes(this.peek().type)) this.advance();
        let defaultVal = "";
        if (this.peek().type === TokenType.equals) {
          this.advance();
          defaultVal = this.parseAttrValue();
        }
        kwargs[key] = defaultVal;
      } else {
        params.push(this.expect(TokenType.ident).value);
      }
      this.maybe(TokenType.comma);
    }
    this.expect(TokenType.rparen);
  }

  let body = [];
  if (this.peek().type === TokenType.lbrace) {
    body = this.parseBlockWithChildren();
  }
  return makeNode(NodeTag.macro_def, {
    name, params, kwargs, hasBlockParam, blockParamName, body,
  });
}

function parseUse() {
  const path = this.expect(TokenType.string).value;
  return makeNode(NodeTag.use_block, { path });
}

module.exports = { parseMacroDef, parseUse };
