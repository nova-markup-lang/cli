// @ts-check
const { Token } = require("./types");
const { LexerError } = require("./lexer-read");
const h = require("./lexer-handlers");

class Lexer {
  /** @param {string} source */
  constructor(source) {
    /** @type {string} */ this.source = source;
    /** @type {number} */ this.pos = 0;
    /** @type {number} */ this.line = 1;
    /** @type {number} */ this.col = 1;
    /** @type {Token[]} */ this.tokens = [];
    /** @type {number[]} */ this.indentStack = [0];
    /** @type {boolean} */ this.lineStart = true;
  }

  peek(offset = 0) {
    const idx = this.pos + offset;
    return idx < this.source.length ? this.source[idx] : "\0";
  }

  advance() {
    const ch = this.source[this.pos++];
    if (ch === "\n") {
      this.line++;
      this.col = 1;
    } else {
      this.col++;
    }
    return ch;
  }

  error(msg) {
    throw new LexerError(msg, this.line, this.col, this.source);
  }

  emit(type, value = "", start) {
    const tok = new Token(type, value, this.line, this.col, this.pos);
    tok.start = start >= 0 ? start : this.pos - (value.length || 1);
    this.tokens.push(tok);
  }

  tokenize() {
    while (this.pos < this.source.length) {
      if (this.lineStart) {
        if (h.tryLineStart.call(this)) continue;
        this.lineStart = false;
        if (this.pos >= this.source.length) break;
      }

      const code = this.source.charCodeAt(this.pos);
      if (code < 128) {
        const handler = h.CHAR_HANDLERS[code];
        if (handler) {
          if (handler.call(this)) continue;
          if (h.tryText.call(this)) continue;
          this.pos++;
          continue;
        }
      }

      if (code > 127 && h.tryIdent.call(this)) continue;
      if (h.tryText.call(this)) continue;
      this.pos++;
    }

    h.finalize.call(this);
  }
}

/** @param {string} source @returns {Token[]} */
function tokenize(source) {
  const lexer = new Lexer(source);
  lexer.tokenize();
  return lexer.tokens;
}

module.exports = { Lexer, tokenize };
