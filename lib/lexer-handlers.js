// @ts-check
const { TokenType } = require("./types");
const { skipComment, readStringInterp, readNumber, readIdent, readText, handleIndent } = require("./lexer-read");

const RE_DIGIT = /\d/;
const RE_IDENT_START = /[a-zA-Z_]/;
const RE_UNICODE_LETTER = /\p{L}/u;
const RE_GIMSUY = /[gimsuy]/;
const REGEX_TOKENS = /** @type {string[]} */ ([TokenType.lparen, TokenType.comma, TokenType.equals, TokenType.bang, TokenType.ampersand, TokenType.double_ampersand, TokenType.pipe, TokenType.double_pipe, TokenType.question, TokenType.colon, TokenType.semi, TokenType.lbrace, TokenType.lbracket, TokenType.dash, TokenType.plus, TokenType.star, TokenType.lt, TokenType.gt]);

/** @this {import("./lexer").Lexer} */ function tryLineStart() {
  if (this.peek(0) === "/" && (this.peek(1) === "/" || this.peek(1) === "*")) {
    skipComment.call(this);
    return true;
  }
  handleIndent.call(this);
  return false;
}

/** @this {import("./lexer").Lexer} */ function tryNewline() {
  if (this.peek(0) !== "\n") return false;
  this.pos++;
  this.line++;
  this.col = 1;
  this.lineStart = true;
  this.emit(TokenType.newline);
  return true;
}

/** @this {import("./lexer").Lexer} */ function tryWhitespace() {
  const ch = this.peek(0);
  if (ch !== " " && ch !== "\t") return false;
  this.pos++;
  this.col++;
  return true;
}

/** @this {import("./lexer").Lexer} */ function tryMath() {
  if (this.peek(0) !== "$") return false;
  if (this.peek(1) === "$") {
    this.pos += 2;
    const start = this.pos;
    let found = false;
    while (this.pos < this.source.length) {
      if (this.peek(0) === "$" && this.peek(1) === "$") {
        this.emit(TokenType.math_display, this.source.slice(start, this.pos));
        this.pos += 2;
        found = true;
        break;
      }
      this.pos++;
    }
    if (!found) this.error("Unterminated display math");
  } else {
    this.pos++;
    const start = this.pos;
    while (this.pos < this.source.length && this.source[this.pos] !== "$") {
      this.pos++;
    }
    if (this.pos >= this.source.length) {
      this.emit(TokenType.math_inline, this.source.slice(start, this.pos));
      return true;
    }
    this.emit(TokenType.math_inline, this.source.slice(start, this.pos));
    this.pos++;
  }
  return true;
}

/** @this {import("./lexer").Lexer} */ function tryAt() {
  if (this.peek(0) !== "@") return false;
  this.pos++;
  if (this.peek(0) !== "\0" && RE_IDENT_START.test(this.peek(0))) {
    this.emit(TokenType.command, readIdent.call(this));
  } else {
    this.emit(TokenType.at);
  }
  return true;
}

/** @this {import("./lexer").Lexer} */ function tryInterpolation() {
  if (this.peek(0) !== "#" || this.peek(1) !== "{") return false;
  this.pos += 2;
  let depth = 1;
  const start = this.pos;
  while (this.pos < this.source.length && depth > 0) {
    const c = this.source[this.pos++];
    if (c === "{") depth++;
    else if (c === "}") depth--;
  }
  this.emit(TokenType.interp_start, this.source.slice(start, this.pos - 1));
  return true;
}

/** @this {import("./lexer").Lexer} */ function tryString() {
  const ch = this.peek(0);
  if (ch !== '"' && ch !== "'") return false;
  this.pos++;
  readStringInterp.call(this, ch);
  return true;
}

/** @this {import("./lexer").Lexer} */ function tryOperator() {
  const ch = this.peek(0);
  const next = this.peek(1);

  switch (ch) {
    case "(": this.pos++; this.emit(TokenType.lparen, "("); return true;
    case ")": this.pos++; this.emit(TokenType.rparen, ")"); return true;
    case "{": this.pos++; this.emit(TokenType.lbrace, "{"); return true;
    case "}": this.pos++; this.emit(TokenType.rbrace, "}"); return true;
    case "[": this.pos++; this.emit(TokenType.lbracket, "["); return true;
    case "]": this.pos++; this.emit(TokenType.rbracket, "]"); return true;
    case ":": this.pos++; this.emit(TokenType.colon, ":"); return true;
    case ",": this.pos++; this.emit(TokenType.comma); return true;
    case "-": this.pos++; this.emit(TokenType.dash, "-"); return true;
    case "*": this.pos++; this.emit(TokenType.star, "*"); return true;
    case "+": this.pos++; this.emit(TokenType.plus, "+"); return true;
    case "|":
      if (next === "|") { this.pos += 2; this.emit(TokenType.double_pipe, "||"); }
      else { this.pos++; this.emit(TokenType.pipe, "|"); }
      return true;
    case "&":
      if (next === "&") { this.pos += 2; this.emit(TokenType.double_ampersand, "&&"); }
      else { this.pos++; this.emit(TokenType.ampersand, "&"); }
      return true;
    case "!": this.pos++; this.emit(TokenType.bang, "!"); return true;
    case "=": this.pos++; this.emit(TokenType.equals, "="); return true;
    case ".": this.pos++; this.emit(TokenType.dot, "."); return true;
    case ";": this.pos++; this.emit(TokenType.semi, ";"); return true;
    case "?": this.pos++; this.emit(TokenType.question, "?"); return true;
    case "<": this.pos++; this.emit(TokenType.lt, "<"); return true;
    case ">": this.pos++; this.emit(TokenType.gt, ">"); return true;
    default: return false;
  }
}

/** @this {import("./lexer").Lexer} */ function tryRegex() {
  if (this.peek(0) !== "/") return false;
  const prev = this.tokens.length > 0 ? this.tokens[this.tokens.length - 1] : null;
  if (!prev || REGEX_TOKENS.includes(prev.type)) {
    const start = this.pos;
    this.pos++;
    while (this.pos < this.source.length && this.source[this.pos] !== "/" && this.source[this.pos] !== "\n") {
      if (this.source[this.pos] === "\\") this.pos++;
      this.pos++;
    }
    if (this.pos < this.source.length && this.source[this.pos] === "/") {
      this.pos++;
      while (this.pos < this.source.length && RE_GIMSUY.test(this.source[this.pos])) {
        this.pos++;
      }
      this.emit(TokenType.text, this.source.slice(start, this.pos));
      return true;
    }
    this.pos = start;
  }
  return false;
}

/** @this {import("./lexer").Lexer} */ function tryNumber() {
  const ch = this.peek(0);
  if (RE_DIGIT.test(ch) || ((ch === "+" || ch === "-") && this.peek(1) !== "\0" && RE_DIGIT.test(this.peek(1)))) {
    this.emit(TokenType.number, readNumber.call(this));
    return true;
  }
  return false;
}

/** @this {import("./lexer").Lexer} */ function tryIdent() {
  const ch = this.peek(0);
  if (!RE_IDENT_START.test(ch) && !(ch > "\x7F" && RE_UNICODE_LETTER.test(ch))) return false;
  const ident = readIdent.call(this);
  if (ident === "true" || ident === "false") {
    this.emit(TokenType.bool, ident);
  } else if (ident === "null") {
    this.emit(TokenType.null, ident);
  } else {
    this.emit(TokenType.ident, ident);
  }
  return true;
}

/** @this {import("./lexer").Lexer} */ function tryText() {
  const text = readText.call(this);
  if (text.length === 0) return false;
  this.emit(TokenType.text, text);
  return true;
}

/** @this {import("./lexer").Lexer} */ function tryCR() {
  if (this.peek(0) !== "\r") return false;
  this.pos++;
  return true;
}

/** @this {import("./lexer").Lexer} */ function finalize() {
  while (this.indentStack.length > 1) {
    this.indentStack.pop();
    this.emit(TokenType.dedent);
  }
  this.emit(TokenType.eof);
}

/** @this {import("./lexer").Lexer} */ function tryPlusMinus() {
  if (this.peek(1) !== "\0" && RE_DIGIT.test(this.peek(1))) {
    this.emit(TokenType.number, readNumber.call(this));
    return true;
  }
  const ch = this.peek(0);
  this.pos++;
  this.emit(ch === "+" ? TokenType.plus : TokenType.dash, ch);
  return true;
}

const CHAR_HANDLERS = new Array(128);
CHAR_HANDLERS.fill(null);
const _ = (code, fn) => { CHAR_HANDLERS[code] = fn; };

_(0x0A, tryNewline); // \n
_(0x0D, tryCR); // \r
_(0x20, tryWhitespace); // space
_(0x09, tryWhitespace); // \t
_(0x24, tryMath); // $
_(0x40, tryAt); // @
_(0x23, tryInterpolation); // #
_(0x22, tryString); // "
_(0x27, tryString); // '
_(0x2B, tryPlusMinus); // +
_(0x2D, tryPlusMinus); // -
_(0x2F, tryRegex); // /

for (const op of "(){}[]:,*|&=!.;?<>") _(op.charCodeAt(0), tryOperator);
for (let i = 0; i <= 9; i++) _("0".charCodeAt(0) + i, tryNumber);
for (let i = 0; i < 26; i++) {
  _("A".charCodeAt(0) + i, tryIdent);
  _("a".charCodeAt(0) + i, tryIdent);
}
_(0x5F, tryIdent); // _

module.exports = {
  tryLineStart, tryNewline, tryWhitespace, tryMath, tryAt,
  tryInterpolation, tryString, tryOperator, tryRegex, tryNumber,
  tryIdent, tryText, tryCR, finalize,
  tryPlusMinus, CHAR_HANDLERS,
};
