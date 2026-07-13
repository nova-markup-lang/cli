// @ts-check

class ParseError extends Error {
  constructor(msg, tok, source = "") {
    let out = `ParseError: ${msg} at line ${tok.line}, col ${tok.col}`;
    if (source && tok.pos >= 0) {
      const lines = source.split("\n");
      const lineIdx = tok.line - 1;
      if (lineIdx >= 0 && lineIdx < lines.length) {
        const line = lines[lineIdx];
        out += "\n\n" + line;
        out += "\n" + " ".repeat(Math.max(0, tok.col - 1)) + "^";
      }
    }
    super(out);
    this.name = "ParseError";
  }
}

class StringPool {
  constructor() {
    this._map = new Map();
    this._strings = [];
  }

  dup(s) {
    if (this._map.has(s)) return this._map.get(s);
    this._map.set(s, s);
    this._strings.push(s);
    return s;
  }
}

module.exports = { ParseError, StringPool };
