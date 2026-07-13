const { readFileSync } = require("fs");
const { tokenize } = require("./lib/lexer");
const { Parser } = require("./lib/parser");

// Track block stack
let blockStack = [];
const origBWC = Parser.prototype.parseBlockWithChildren;
Parser.prototype.parseBlockWithChildren = function () {
  blockStack.push("blockWithChildren");
  const r = origBWC.call(this);
  blockStack.pop();
  return r;
};

const origBlock = Parser.prototype.parseBlock;
Parser.prototype.parseBlock = function () {
  const t = this.peek(1);
  const name = t ? t.value : "?";
  blockStack.push(name);
  const line = this.peek()?.line;
  try {
    const r = origBlock.call(this);
    blockStack.pop();
    return r;
  } catch (e) {
    console.log("FAIL in @" + name + " line " + line + " stack:", blockStack.join(" > "));
    throw e;
  }
};

const src = readFileSync("examples/paper.nv", "utf-8");
try {
  const doc = parse(tokenize(src));
  console.log("OK");
} catch (e) {
  console.log("Error:", e.message);
}
