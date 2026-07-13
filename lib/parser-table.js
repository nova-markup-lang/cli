// @ts-check
const { TokenType, NodeTag, makeNode } = require("./types");

function parseTable() {
  const attrs = this.parseAttrs();
  const src = attrs.src || null;
  const caption = attrs.caption || attrs.cap || null;
  let headers = null;
  const rows = [];
  let data = null;

  if (this.peek().type === TokenType.lbrace) {
    this.advance();
    this.skipNewlines();
    this.skipIndentDedent();
    while (this.peek().type !== TokenType.rbrace && this.peek().type !== TokenType.eof) {
      this.skipNewlines();
      this.skipIndentDedent();
      if (this.peek().type === TokenType.rbrace) break;
      if (this.peek().type === TokenType.command) {
        const subName = this.advance().value;
        const cells = this.parseTableRowContent();
        if (subName === "header") headers = cells;
        else if (subName === "row") rows.push(cells);
      } else if (this.peek().type === TokenType.lbracket) {
        data = this.parseTableArrayData();
      } else break;
      this.skipNewlines();
      this.skipIndentDedent();
    }
    this.skipToRbrace();
    this.expect(TokenType.rbrace);
  }
  return makeNode(NodeTag.table_block, { headers, rows, src, caption, data });
}

function parseTableRowContent() {
  const cells = [];
  if (this.peek().type === TokenType.lbrace) {
    this.advance();
    this.skipNewlines();
    while (this.peek().type !== TokenType.rbrace && this.peek().type !== TokenType.eof) {
      if ([TokenType.comma, TokenType.pipe, TokenType.newline, TokenType.indent, TokenType.dedent].includes(this.peek().type)) {
        this.advance();
        continue;
      }
      const val = this.parseAttrValue();
      cells.push(val || "");
      this.maybe(TokenType.comma);
    }
    this.skipToRbrace();
    this.expect(TokenType.rbrace);
  } else if (this.peek().type === TokenType.lbracket) {
    this.advance();
    this.skipNewlines();
    while (this.peek().type !== TokenType.rbracket && this.peek().type !== TokenType.eof) {
      if ([TokenType.comma, TokenType.pipe, TokenType.newline, TokenType.indent, TokenType.dedent].includes(this.peek().type)) {
        this.advance();
        continue;
      }
      const val = this.parseAttrValue();
      cells.push(val || "");
      this.maybe(TokenType.comma);
      this.skipNewlines();
    }
    this.expect(TokenType.rbracket);
  } else {
    let cellText = "";
    while (true) {
      const tok = this.peek();
      if ([TokenType.newline, TokenType.rbrace, TokenType.dedent, TokenType.indent, TokenType.eof].includes(tok.type)) break;
      if (tok.type === TokenType.comma) {
        this.advance();
        cells.push(this.pool.dup(cellText.trim()));
        cellText = "";
      } else if ([TokenType.text, TokenType.string, TokenType.number, TokenType.ident, TokenType.bool, TokenType.null].includes(tok.type)) {
        this.advance();
        cellText += tok.value;
      } else break;
    }
    if (cellText) cells.push(this.pool.dup(cellText.trim()));
  }
  return cells;
}

function parseTableData() {
  const data = parseTableArrayData2.call(this);
  return makeNode(NodeTag.table_block, {
    headers: null, rows: [], src: null, caption: null, data,
  });
}

function parseTableArrayData() {
  const data = [];
  this.expect(TokenType.lbracket);
  this.skipNewlines();
  this.skipIndentDedent();
  while (this.peek().type === TokenType.lbracket) {
    data.push(this.parseTableRowContent());
    this.maybe(TokenType.comma);
    this.skipNewlines();
    this.skipIndentDedent();
  }
  this.expect(TokenType.rbracket);
  return data;
}

function parseTableArrayData2() {
  const data = [];
  this.skipNewlines();
  this.skipIndentDedent();
  while (this.peek().type !== TokenType.rbracket && this.peek().type !== TokenType.eof) {
    this.skipNewlines();
    this.skipIndentDedent();
    if (this.peek().type === TokenType.rbracket) break;
    if (this.peek().type === TokenType.lbracket) {
      data.push(this.parseTableRowContent());
    } else break;
    this.maybe(TokenType.comma);
    this.skipNewlines();
    this.skipIndentDedent();
  }
  this.expect(TokenType.rbracket);
  return data;
}

module.exports = { parseTable, parseTableRowContent, parseTableData, parseTableArrayData, parseTableArrayData2 };
