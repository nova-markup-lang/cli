// @ts-check
const { NodeTag, makeNode } = require("./types");
const { CondParser } = require("./cond-parser");
const { tokenize } = require("./lexer");

const RE_NUMBER_START = /^-?\d/;

/** @this {import("./interpreter").Interpreter} @param {{ condition: string, condition_tokens?: import("./types").Token[], then_body: any[], else_body: any[] }} ifblk @param {import("./env").Env} env @returns {any} */
function evalIf(ifblk, env) {
  const cond = ifblk.condition_tokens && ifblk.condition_tokens.length > 0
    ? this.parseCondition(ifblk.condition_tokens, env)
    : this.evaluateCondition(ifblk.condition, env);
  const result = cond
    ? this.evalChildren(ifblk.then_body, env)
    : this.evalChildren(ifblk.else_body, env);
  if (result.length === 1) return result[0];
  return makeNode(NodeTag.document, {
    children: result,
    meta: {},
  });
}

/** @this {import("./interpreter").Interpreter} @param {{ var_name: string, iterable: string, body: any[] }} forblk @param {import("./env").Env} env @returns {{ tag: string, data: any }} */
function evalFor(forblk, env) {
  const childEnv = env.clone();
  const resultNodes = [];

  const iterableVal = env.get(forblk.iterable) || forblk.iterable;
  const items = [];

  if (iterableVal === "true" || iterableVal === "false" || iterableVal === "null") {
    // skip: not a valid iterable
  } else if (RE_NUMBER_START.test(iterableVal)) {
    const count = parseInt(iterableVal, 10) || 1;
    for (let i = 0; i < count; i++) {
      items.push(String(i));
    }
  } else {
    const parts = iterableVal.split(",");
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.length > 0) items.push(trimmed);
    }
  }

  for (const itemVal of items) {
    childEnv.set(forblk.var_name, itemVal);
    const evaled = this.evalChildren(forblk.body, childEnv);
    for (const n of evaled) resultNodes.push(n);
  }

  return makeNode(NodeTag.document, {
    children: resultNodes,
    meta: {},
  });
}

/** @this {import("./interpreter").Interpreter} @param {string} condition @param {import("./env").Env} env @returns {boolean} */
function evaluateCondition(condition, env) {
  if (!condition || condition.length === 0) return false;
  const tokens = tokenize(condition.trim());
  return this.parseCondition(tokens, env);
}

/** @this {import("./interpreter").Interpreter} @param {import("./types").Token[]} tokens @param {import("./env").Env} env @returns {boolean} */
function parseCondition(tokens, env) {
  const p = new CondParser(tokens, env);
  return p.parse();
}

module.exports = { evalIf, evalFor, evaluateCondition, parseCondition };
