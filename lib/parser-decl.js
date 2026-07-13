// @ts-check
const { TokenType, NodeTag, makeNode } = require("./types");

function parseMeta() {
  const pairs = {};
  if (this.peek().type === TokenType.lbrace) {
    this.advance();
    this.skipNewlines();
    this.skipIndentDedent();
    while (this.peek().type !== TokenType.rbrace && this.peek().type !== TokenType.eof) {
      this.skipNewlines();
      this.skipIndentDedent();
      if (this.peek().type === TokenType.rbrace) break;
      const key = this.expect(TokenType.ident).value;
      this.expect(TokenType.colon);
      pairs[key] = this.parseMetaValue();
      this.maybe(TokenType.comma);
      this.skipNewlines();
    }
    this.expect(TokenType.rbrace);
  }
  return makeNode(NodeTag.meta_block, { pairs });
}

function parseMetaValue() {
  const tok = this.peek();
  switch (tok.type) {
    case TokenType.string:
    case TokenType.bool:
    case TokenType.null:
      return this.advance().value;
    case TokenType.lbracket:
      return this.parseArrayLiteral();
    default: {
      let buf = "";
      while (true) {
        const t = this.peek();
        if ([TokenType.newline, TokenType.rbrace, TokenType.comma, TokenType.eof, TokenType.dedent].includes(t.type)) break;
        if ([TokenType.text, TokenType.number, TokenType.ident, TokenType.dash, TokenType.dot, TokenType.colon, TokenType.equals].includes(t.type)) {
          this.advance();
          buf += t.value || "";
        } else break;
      }
      return this.pool.dup(buf.trim());
    }
  }
}

function parseEntry() {
  let attrs = {};
  if (this.peek().type === TokenType.lparen) {
    attrs = this.parseAttrs();
  }
  const key = attrs.key || "";
  return makeNode(NodeTag.biblio_entry, { key, attrs });
}

function parseSchema() {
  let name;
  if (this.peek().type === TokenType.lparen) {
    this.advance();
    name = this.expect(TokenType.ident).value;
    this.expect(TokenType.rparen);
  } else {
    name = this.expect(TokenType.ident).value;
  }
  const fields = [];
  if (this.peek().type === TokenType.lbrace) {
    this.advance();
    this.skipNewlines();
    while (this.peek().type !== TokenType.rbrace && this.peek().type !== TokenType.eof) {
      this.skipNewlines();
      this.skipIndentDedent();
      if (this.peek().type === TokenType.rbrace) break;
      const fieldName = this.expect(TokenType.ident).value;
      this.expect(TokenType.colon);
      const typeName = this.parseTypeExpr();
      let optional = false;
      if (this.peek().type === TokenType.question) {
        this.advance();
        optional = true;
      }
      let tag = 0;
      if (this.peek().type === TokenType.at) {
        this.advance();
        tag = parseInt(this.expect(TokenType.number).value, 10);
      }
      let defaultVal = null;
      if (this.peek().type === TokenType.equals) {
        this.advance();
        defaultVal = this.parseAttrValue();
      }
      fields.push({ name: fieldName, type_name: typeName, tag, optional, default: defaultVal });
      this.maybe(TokenType.comma);
      this.maybe(TokenType.semi);
      this.skipNewlines();
    }
    this.expect(TokenType.rbrace);
  }
  return makeNode(NodeTag.schema_def, { name, fields });
}

function parseTypeExpr() {
  let buf = this.expect(TokenType.ident).value;
  if (this.peek().type === TokenType.lt) {
    this.advance();
    buf += "<";
    buf += this.parseTypeExpr();
    while (this.peek().type === TokenType.comma) {
      this.advance();
      buf += ", ";
      buf += this.parseTypeExpr();
    }
    this.expect(TokenType.gt);
    buf += ">";
  }
  return this.pool.dup(buf);
}

function parseService() {
  let name;
  if (this.peek().type === TokenType.lparen) {
    this.advance();
    name = this.expect(TokenType.ident).value;
    this.expect(TokenType.rparen);
  } else {
    name = this.expect(TokenType.ident).value;
  }
  const methods = [];
  if (this.peek().type === TokenType.lbrace) {
    this.advance();
    this.skipNewlines();
    while (this.peek().type !== TokenType.rbrace && this.peek().type !== TokenType.eof) {
      this.skipNewlines();
      this.skipIndentDedent();
      if (this.peek().type === TokenType.rbrace) break;
      const methodName = this.expect(TokenType.ident).value;
      const params = [];
      if (this.peek().type === TokenType.lparen) {
        this.advance();
        while (this.peek().type !== TokenType.rparen && this.peek().type !== TokenType.eof) {
          if (this.peek().type === TokenType.comma) { this.advance(); continue; }
          const pname = this.expect(TokenType.ident).value;
          this.expect(TokenType.colon);
          const ptype = this.parseTypeExpr();
          params.push({ name: pname, type_name: ptype });
          this.maybe(TokenType.comma);
        }
        this.expect(TokenType.rparen);
      }
      let returns = null;
      if (this.peek().type === TokenType.dash && this.peek(1).type === TokenType.gt) {
        this.advance();
        this.advance();
        returns = this.parseTypeExpr();
      }
      methods.push({ name: methodName, params, returns });
      this.maybe(TokenType.comma);
      this.skipNewlines();
    }
    this.expect(TokenType.rbrace);
  }
  return makeNode(NodeTag.service_def, { name, methods });
}

module.exports = { parseMeta, parseMetaValue, parseEntry, parseSchema, parseTypeExpr, parseService };
