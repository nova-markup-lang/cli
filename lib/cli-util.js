// @ts-check
const fs = require("fs");
const path = require("path");
const { tokenize } = require("./lexer");
const { parse } = require("./parser");
const { interpret } = require("./interpreter");
const { render } = require("./renderer");
const { renderLatex } = require("./render-latex");

function die(msg, code = 1) {
  console.error("nova: " + msg);
  process.exit(code);
}

function readFile(filePath) {
  try {
    return fs.readFileSync(path.resolve(filePath), "utf-8");
  } catch (e) {
    die(`cannot read "${filePath}": ${e.message}`);
  }
}

function readSource(filePath) {
  if (filePath && filePath !== "/dev/stdin") return { source: readFile(filePath), resolved: path.resolve(filePath) };
  return { source: fs.readFileSync(0, "utf-8"), resolved: "/dev/stdin" };
}

function processSource(source, filePath, renderOpts = {}) {
  const tokens = tokenize(source);
  const ast = parse(tokens, source);
  const doc = interpret(ast, { baseDir: path.dirname(path.resolve(filePath)) });
  if (renderOpts.latex) return renderLatex(doc);
  return render(doc, renderOpts);
}

module.exports = { die, readFile, readSource, processSource };
