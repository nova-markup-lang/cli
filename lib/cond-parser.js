// @ts-check
const { TokenType } = require("./types");

class CondParser {
  /** @param {import("./types").Token[]} tokens @param {{ has: (s: string) => boolean, get: (s: string) => any }} env */
  constructor(tokens, env) {
    /** @type {import("./types").Token[]} */ this.tokens = tokens;
    /** @type {{ has: (s: string) => boolean, get: (s: string) => any }} */ this.env = env;
    /** @type {number} */ this.pos = 0;
  }

  /** @param {number} [offset] @returns {import("./types").Token} */
  peek(offset = 0) {
    const i = this.pos + offset;
    return i < this.tokens.length ? this.tokens[i] : this.tokens[this.tokens.length - 1];
  }

  /** @returns {import("./types").Token} */
  advance() {
    return this.tokens[this.pos++];
  }

  /** @returns {boolean} */
  parse() {
    return this.parseOr();
  }

  /** @param {any} val @returns {boolean} */
  isTruthy(val) {
    if (typeof val === "boolean") return val;
    if (val == null) return false;
    if (val === "false") return false;
    if (val === "") return false;
    if (val === "0") return false;
    return true;
  }

  /** @returns {boolean} */
  parseOr() {
    let left = this.parseAnd();
    while (this.peek().type === TokenType.double_pipe) {
      this.advance();
      left = left || this.parseAnd();
    }
    return left;
  }

  /** @returns {boolean} */
  parseAnd() {
    let left = this.parseNot();
    while (this.peek().type === TokenType.double_ampersand) {
      this.advance();
      left = left && this.parseNot();
    }
    return left;
  }

  /** @returns {boolean} */
  parseNot() {
    if (this.peek().type === TokenType.bang && this.peek(1).type !== TokenType.equals) {
      this.advance();
      return !this.isTruthy(this.parseNot());
    }
    if (this.peek().type === TokenType.ident && this.peek().value === "not") {
      this.advance();
      return !this.isTruthy(this.parseNot());
    }
    const val = this.parseComparison();
    if (typeof val === "boolean") return val;
    return this.isTruthy(val);
  }

  /** @returns {any} */
  parseComparison() {
    const left = this.parsePrimary();

    if (this.peek().type === TokenType.equals && this.peek(1).type === TokenType.equals) {
      this.advance(); this.advance();
      return left === this.parsePrimary();
    }

    if (this.peek().type === TokenType.bang && this.peek(1).type === TokenType.equals) {
      this.advance(); this.advance();
      return left !== this.parsePrimary();
    }

    return left;
  }

  /** @returns {any} */
  parsePrimary() {
    const tok = this.peek();

    if (tok.type === TokenType.bool) {
      this.advance();
      return tok.value === "true";
    }

    if (tok.type === TokenType.null) {
      this.advance();
      return null;
    }

    if (tok.type === TokenType.number) {
      this.advance();
      return tok.value;
    }

    if (tok.type === TokenType.string) {
      this.advance();
      return tok.value;
    }

    if (tok.type === TokenType.text) {
      this.advance();
      return tok.value;
    }

    if (tok.type === TokenType.command) {
      this.advance();
      const name = tok.value;
      if (name === "defined") {
        this.expect(TokenType.lparen);
        const inner = this.expectIdent().value;
        this.expect(TokenType.rparen);
        return this.env.has(inner);
      }
      return null;
    }

    if (tok.type === TokenType.lparen) {
      this.advance();
      const val = this.parse();
      this.expect(TokenType.rparen);
      return val;
    }

    if (tok.type === TokenType.ident) {
      this.advance();
      return this.env.get(tok.value);
    }

    if (tok.type === TokenType.eof) {
      return true;
    }

    this.advance();
    return null;
  }

  /** @returns {import("./types").Token} */
  expectIdent() {
    const tok = this.peek();
    if (tok.type !== TokenType.ident) {
      throw new Error(`Expected ident, got ${tok.type} at line ${tok.line}, col ${tok.col}`);
    }
    return this.advance();
  }

  /** @param {string} type @returns {import("./types").Token} */
  expect(type) {
    const tok = this.peek();
    if (tok.type !== type) {
      throw new Error(`Expected ${type}, got ${tok.type} at line ${tok.line}, col ${tok.col}`);
    }
    return this.advance();
  }
}

module.exports = { CondParser };
