// @ts-check
const { TokenType, NodeTag, makeNode } = require("./types");

function parseCode() {
  const attrs = this.parseAttrs();
  let raw = null;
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
  const text = (raw || "").trim();
  return makeNode(NodeTag.block, {
    name: "code",
    attrs,
    inline_content: text ? [makeNode(NodeTag.text, { value: text })] : [],
    children: [],
  });
}

module.exports = { parseCode };
