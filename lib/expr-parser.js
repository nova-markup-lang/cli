// @ts-check
const { TokenType } = require("./types");

class ExprParser {
  /**
   * @param {import("./types").Token[]} tokens
   * @param {{ get: (s: string) => any }} env
   * @param {string} source
   * @param {(cond: string, env: any) => any} evalCond
   */
  constructor(tokens, env, source, evalCond) {
    /** @type {import("./types").Token[]} */ this.tokens = tokens;
    /** @type {{ get: (s: string) => any }} */ this.env = env;
    /** @type {string} */ this.source = source;
    /** @type {(cond: string, env: any) => any} */ this.evalCond = evalCond;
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

  /** @returns {any} */
  parse() {
    const trimmed = this.source.trim();
    const val = this.env.get(trimmed);
    if (val != null && val !== "") return val;

    return this.parseIf()
      ?? this.parseInExpr("not in")
      ?? this.parseInExpr("in")
      ?? this.parseEq()
      ?? null;
  }

  /** @returns {any} */
  parseIf() {
    if (this.peek().type !== TokenType.ident || this.peek().value !== "if") return null;
    if (this.peek(1).type !== TokenType.lparen) return null;
    this.advance();
    this.advance();

    const condStr = this.readUntil(TokenType.comma);
    if (condStr === null) return null;
    if (this.peek().type !== TokenType.comma) return null;
    this.advance();

    const trueStr = this.readUntil(TokenType.comma);
    if (trueStr === null) return null;
    if (this.peek().type !== TokenType.comma) return null;
    this.advance();

    const falseStr = this.readUntil(TokenType.rparen);
    if (falseStr === null) return null;
    if (this.peek().type !== TokenType.rparen) return null;
    this.advance();

    const cond = this.evalCond(condStr, this.env);
    const chosen = cond ? trueStr : falseStr;
    const unquoted = chosen.replace(/^"|"$/g, "");
    const resolved = this.env.get(unquoted);
    if (resolved != null && resolved !== "") return resolved;
    return unquoted;
  }

  /** @param {string} kind @returns {any} */
  parseInExpr(kind) {
    const saved = this.pos;
    const leftExpr = this.readIdentOrString();
    if (leftExpr === null) { this.pos = saved; return null; }

    if (kind === "not in") {
      if (this.peek().type !== TokenType.ident || this.peek().value !== "not") { this.pos = saved; return null; }
      this.advance();
    }

    if (this.peek().type !== TokenType.ident || this.peek().value !== "in") { this.pos = saved; return null; }
    this.advance();
    if (this.peek().type !== TokenType.lbracket) { this.pos = saved; return null; }
    this.advance();

    const items = [];
    while (this.peek().type !== TokenType.rbracket && this.peek().type !== TokenType.eof) {
      const item = this.readListItem();
      if (item !== null) items.push(item);
      if (this.peek().type === TokenType.comma) this.advance();
    }
    if (this.peek().type !== TokenType.rbracket) { this.pos = saved; return null; }
    this.advance();

    const varVal = this.env.get(leftExpr);
    const found = items.some(item => item === varVal);
    const result = kind === "not in" ? !found : found;
    return result ? "true" : "false";
  }

  /** @returns {any} */
  parseEq() {
    const saved = this.pos;
    const leftRaw = this.readIdentOrString();
    if (leftRaw === null) { this.pos = saved; return null; }
    if (this.peek().type !== TokenType.equals || this.peek(1).type !== TokenType.equals) { this.pos = saved; return null; }
    this.advance();
    this.advance();

    const rightRaw = this.readIdentOrString();
    if (rightRaw === null) { this.pos = saved; return null; }

    const left = this.env.get(leftRaw);
    const right = rightRaw.replace(/^"|"$/g, "");
    if (left != null) return left === right ? "true" : "false";
    return leftRaw === right ? "true" : "false";
  }

  /** @param {string} delimiter @returns {string|null} */
  readUntil(delimiter) {
    let depth = 0;
    const parts = [];
    while (this.pos < this.tokens.length) {
      const tok = this.peek();
      if (tok.type === TokenType.eof) return null;
      if (depth === 0 && tok.type === delimiter) break;
      if (tok.type === TokenType.lparen) { depth++; parts.push("("); this.advance(); continue; }
      if (tok.type === TokenType.rparen) { depth--; if (depth < 0) return parts.join(" ").trim() || null; parts.push(")"); this.advance(); continue; }
      if (tok.type === TokenType.lbrace) { depth++; parts.push("{"); this.advance(); continue; }
      if (tok.type === TokenType.rbrace) { depth--; if (depth < 0) return parts.join(" ").trim() || null; parts.push("}"); this.advance(); continue; }
      if (tok.type === TokenType.lbracket) { depth++; parts.push("["); this.advance(); continue; }
      if (tok.type === TokenType.rbracket) { depth--; if (depth < 0) return parts.join(" ").trim() || null; parts.push("]"); this.advance(); continue; }
      const val = tok.value || "";
      if (val) parts.push(val);
      this.advance();
    }
    return parts.join(" ").trim() || null;
  }

  /** @returns {any} */
  readListItem() {
    const tok = this.peek();
    if (tok.type === TokenType.string) { this.advance(); return tok.value; }
    if (tok.type === TokenType.number) { this.advance(); return tok.value; }
    if (tok.type === TokenType.ident) { this.advance(); return tok.value; }
    if (tok.type === TokenType.bool) { this.advance(); return tok.value; }
    if (tok.type === TokenType.null) { this.advance(); return null; }
    return null;
  }

  /** @returns {string|null} */
  readIdentOrString() {
    const tok = this.peek();
    if (tok.type === TokenType.ident) { this.advance(); return tok.value; }
    if (tok.type === TokenType.string) { this.advance(); return tok.value; }
    if (tok.type === TokenType.number) { this.advance(); return tok.value; }
    if (tok.type === TokenType.bool) { this.advance(); return tok.value; }
    if (tok.type === TokenType.null) { this.advance(); return null; }
    return null;
  }
}

module.exports = { ExprParser };
