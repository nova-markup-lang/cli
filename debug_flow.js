const { readFileSync } = require("fs");
const { tokenize } = require("./lib/lexer");
const parserMod = require("./lib/parser");
const { parse, Parser } = parserMod;
const { TokenType } = require("./lib/types");

// Instrument parseIf in detail
const origParseIf = Parser.prototype.parseIf;
Parser.prototype.parseIf = function () {
  const t = this.peek();
  console.log("parseIf ENTER at " + t.line + ":" + t.col + " " + t.type + " " + JSON.stringify(t.value));
  
  // Peek at next few tokens
  const tokens = [];
  for (let i = 0; i < 15; i++) {
    const p = this.peek(i);
    if (p.type === "eof") { tokens.push("EOF"); break; }
    tokens.push(p.type + "=" + JSON.stringify(p.value) + "@" + p.line + ":" + p.col);
  }
  console.log("  next tokens:", tokens.join(", "));
  
  const result = origParseIf.call(this);
  
  const after = this.peek();
  console.log("parseIf EXIT at " + after.line + ":" + after.col + " " + after.type);
  return result;
};

try {
  const src = readFileSync("examples/flow.nv", "utf-8");
  const doc = parse(tokenize(src));
  console.log("Parse OK");
} catch (e) {
  console.log("Error:", e.message);
}
