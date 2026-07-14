// @ts-check
const { TokenType } = require("./types");

const RE_HEX_PREFIX = /[xX]/;
const RE_HEX_DIGIT = /[0-9a-fA-F]/;
const RE_NUMBER_CHAR = /[0-9.]/;
const RE_EXP_MARKER = /[eE]/;
const RE_EXP_SIGN = /[+-]/;
const RE_DIGIT = /\d/;
const RE_IDENT_CHAR = /[a-zA-Z0-9_-]/;
const RE_UNICODE_LETTER = /\p{L}/u;
const RE_UNICODE_NUMBER = /\p{N}/u;

const ESCAPE_MAP = {
  n: "\n",
  t: "\t",
  r: "\r",
  '"': '"',
  "'": "'",
  "\\": "\\",
  "#": "#",
  $: "$",
};

class LexerError extends Error {
  constructor(msg, line, col, source = "") {
    let out = `SyntaxError: ${msg} at line ${line}, col ${col}`;
    if (source) {
      const lines = source.split("\n");
      const lineIdx = line - 1;
      if (lineIdx >= 0 && lineIdx < lines.length) {
        out += "\n\n" + lines[lineIdx];
        out += "\n" + " ".repeat(Math.max(0, col - 1)) + "^";
      }
    }
    super(out);
    this.name = "LexerError";
  }
}

function skipComment() {
  this.pos++;
  if (this.peek(0) === "/") {
    this.pos++;
    while (this.pos < this.source.length && this.source[this.pos] !== "\n") this.pos++;
  } else if (this.peek(0) === "*") {
    this.pos++;
    let depth = 1;
    while (depth > 0 && this.pos < this.source.length) {
      if (this.peek(0) === "/" && this.peek(1) === "*") {
        this.pos += 2;
        depth++;
      } else if (this.peek(0) === "*" && this.peek(1) === "/") {
        this.pos += 2;
        depth--;
      } else this.pos++;
    }
  }
}

function readStringInterp(quote) {
  while (true) {
    const parts = [];
    while (this.pos < this.source.length) {
      const ch = this.advance();
      if (ch === "\\") {
        if (this.pos < this.source.length) {
          const next = this.advance();
          const escaped = ESCAPE_MAP[next];
          parts.push(escaped !== undefined ? escaped : "\\" + next);
        }
      } else if (ch === "#" && this.peek(0) === "{") {
        this.pos++;
        if (parts.length > 0) this.emit(TokenType.string, parts.join(""));
        let depth = 1;
        const start = this.pos;
        let inStr = false;
        let strQuote = "";
        while (this.pos < this.source.length && depth > 0) {
          const c = this.source[this.pos++];
          if (inStr) {
            if (c === "\\") {
              this.pos++;
              continue;
            }
            if (c === strQuote) inStr = false;
          } else {
            if (c === '"' || c === "'") {
              inStr = true;
              strQuote = c;
            } else if (c === "{") depth++;
            else if (c === "}") depth--;
          }
        }
        this.emit(TokenType.interp_start, this.source.slice(start, this.pos - 1));
        parts.length = 0;
        break;
      } else if (ch === quote) {
        this.emit(TokenType.string, parts.join(""));
        return;
      } else {
        parts.push(ch);
      }
    }
    if (this.pos >= this.source.length) return;
  }
}

function readNumber() {
  const start = this.pos;
  if (this.peek(0) === "+" || this.peek(0) === "-") this.pos++;
  if (this.peek(0) === "0" && RE_HEX_PREFIX.test(this.peek(1))) {
    this.pos += 2;
    while (this.pos < this.source.length && RE_HEX_DIGIT.test(this.source[this.pos])) this.pos++;
    return this.source.slice(start, this.pos);
  }
  while (this.pos < this.source.length && RE_NUMBER_CHAR.test(this.source[this.pos])) this.pos++;
  if (this.pos < this.source.length && RE_EXP_MARKER.test(this.source[this.pos])) {
    this.pos++;
    if (this.pos < this.source.length && RE_EXP_SIGN.test(this.source[this.pos])) this.pos++;
    while (this.pos < this.source.length && RE_DIGIT.test(this.source[this.pos])) this.pos++;
  }
  return this.source.slice(start, this.pos);
}

function readIdent() {
  const start = this.pos;
  while (this.pos < this.source.length) {
    const ch = this.source[this.pos];
    if (
      RE_IDENT_CHAR.test(ch) ||
      (ch > "\x7F" && RE_UNICODE_LETTER.test(ch)) ||
      (ch > "\x7F" && RE_UNICODE_NUMBER.test(ch))
    ) {
      this.pos++;
    } else break;
  }
  return this.source.slice(start, this.pos);
}

function readText() {
  const start = this.pos;
  while (this.pos < this.source.length) {
    const ch = this.source[this.pos];
    const next = this.pos + 1 < this.source.length ? this.source[this.pos + 1] : "\0";
    if (ch === "\\" && next !== "\0") {
      this.pos += 2;
      continue;
    }
    if ("@{}$\n\"'()!".indexOf(ch) !== -1) break;
    if (ch === "#" && next === "{") break;
    this.pos++;
  }
  return this.source.slice(start, this.pos);
}

function handleIndent() {
  let count = 0;
  while (this.pos < this.source.length && this.source[this.pos] === " ") {
    this.pos++;
    count++;
  }
  while (this.pos < this.source.length && this.source[this.pos] === "\t") {
    this.pos++;
    count += 4;
  }
  if (this.pos >= this.source.length) return;
  if (this.source[this.pos] === "\n") return;
  if (this.source[this.pos] === "#") return;

  const top = this.indentStack[this.indentStack.length - 1];
  if (count > top) {
    this.indentStack.push(count);
    this.emit(TokenType.indent);
  } else if (count < top) {
    while (this.indentStack.length > 0 && count < this.indentStack[this.indentStack.length - 1]) {
      this.indentStack.pop();
      this.emit(TokenType.dedent);
    }
    const isCloseBrace = this.pos < this.source.length && this.source[this.pos] === "}";
    if (
      !isCloseBrace &&
      this.indentStack.length > 0 &&
      count !== this.indentStack[this.indentStack.length - 1]
    ) {
      this.error("Inconsistent indentation");
    }
  }
}

module.exports = {
  LexerError,
  ESCAPE_MAP,
  skipComment,
  readStringInterp,
  readNumber,
  readIdent,
  readText,
  handleIndent,
};
