// @ts-check
"use strict";

const { makeNode, NodeTag } = require("./types");

// ---- Helpers ----

function text(value) {
  return makeNode(NodeTag.text, { value: String(value) });
}

function arg(args, idx, def) {
  return args[idx] != null ? args[idx] : def;
}

// ---- Logic ----

function and(args) {
  return text(`${arg(args, 0, "true")} && ${arg(args, 1, "true")}`);
}
function or(args) {
  return text(`${arg(args, 0, "false")} || ${arg(args, 1, "false")}`);
}
function not(args) {
  return text(`!${arg(args, 0, "true")}`);
}
function toggle(args) {
  return text(`!${arg(args, 0, "false")}`);
}

// ---- Truthiness ----

function truthy(args) {
  return text(`!!${arg(args, 0, "false")}`);
}
function falsy(args) {
  return text(`!${arg(args, 0, "true")}`);
}
function present(args) {
  const v = arg(args, 0, "null");
  return text(`${v} !== null && ${v} !== undefined && ${v} !== ""`);
}
function blank(args) {
  const v = arg(args, 0, "null");
  return text(`${v} === null || ${v} === undefined || ${v} === ""`);
}
function nil(args) {
  const v = arg(args, 0, "null");
  return text(`${v} === null || ${v} === undefined`);
}

// ---- Comparisons ----

function eq(args) {
  return text(`${arg(args, 0, "")} === ${arg(args, 1, "")}`);
}
function neq(args) {
  return text(`${arg(args, 0, "")} !== ${arg(args, 1, "")}`);
}
function gt(args) {
  return text(`${arg(args, 0, "0")} > ${arg(args, 1, "0")}`);
}
function lt(args) {
  return text(`${arg(args, 0, "0")} < ${arg(args, 1, "0")}`);
}
function gte(args) {
  return text(`${arg(args, 0, "0")} >= ${arg(args, 1, "0")}`);
}
function lte(args) {
  return text(`${arg(args, 0, "0")} <= ${arg(args, 1, "0")}`);
}
function between(args) {
  const v = arg(args, 0, "0");
  const lo = arg(args, 1, "0");
  const hi = arg(args, 2, "0");
  return text(`${v} >= ${lo} && ${v} <= ${hi}`);
}

// ---- Null coalescing ----

function coalesce(args) {
  if (args.length === 0) return text("null");
  return text(args.join(" ?? "));
}
function defaults(args) {
  return text(`${arg(args, 0, "null")} ?? ${arg(args, 1, "null")}`);
}

// ---- Arithmetic ----

function inc(args) {
  return text(`Number(${arg(args, 0, "0")}) + 1`);
}
function dec(args) {
  return text(`Number(${arg(args, 0, "0")}) - 1`);
}
function add(args) {
  return text(`Number(${arg(args, 0, "0")}) + Number(${arg(args, 1, "0")})`);
}
function sub(args) {
  return text(`Number(${arg(args, 0, "0")}) - Number(${arg(args, 1, "0")})`);
}
function mul(args) {
  return text(`Number(${arg(args, 0, "1")}) * Number(${arg(args, 1, "1")})`);
}
function div(args) {
  return text(`Number(${arg(args, 0, "1")}) / Number(${arg(args, 1, "1")})`);
}

// ---- Access ----

function get(args) {
  return text(`${arg(args, 0, "{}")}?.[${arg(args, 1, '""')}] ?? ${arg(args, 2, "null")}`);
}
function has(args) {
  return text(`${arg(args, 1, "{}")}?.hasOwnProperty?.(${arg(args, 0, "")})`);
}
function len(args) {
  return text(`${arg(args, 0, '""')}.length`);
}

// ---- Type ----

function typeof_(args) {
  return text(`typeof ${arg(args, 0, "null")}`);
}
function instanceOf(args) {
  return text(`${arg(args, 0, "null")} instanceof ${arg(args, 1, "Object")}`);
}

// ---- String ----

function inspect(args) {
  return text(`JSON.stringify(${arg(args, 0, "null")}, null, 2)`);
}
function pluralize(args) {
  const count = arg(args, 0, "0");
  const singular = arg(args, 1, "");
  const plural = arg(args, 2, "");
  if (plural) {
    return text(`Number(${count}) === 1 ? "${singular}" : "${plural}"`);
  }
  return text(`Number(${count}) === 1 ? "${singular}" : "${singular}s"`);
}
function ordinal(args) {
  const n = arg(args, 0, "0");
  return text(
    `(() => { const s = ["th","st","nd","rd"]; const v = Number(${n}) % 100; return Number(${n}) + (s[(v-20)%10] || s[v] || s[0]); })()`
  );
}
function yesno(args) {
  return text(`${arg(args, 0, "true")} ? "${arg(args, 1, "Yes")}" : "${arg(args, 2, "No")}"`);
}

// ---- Registry ----

const BUILTINS = {
  and,
  or,
  not,
  toggle,
  truthy,
  falsy,
  present,
  blank,
  nil,
  eq,
  neq,
  gt,
  lt,
  gte,
  lte,
  between,
  coalesce,
  default: defaults,
  inc,
  dec,
  add,
  sub,
  mul,
  div,
  get,
  has,
  len,
  typeof: typeof_,
  "instance-of": instanceOf,
  inspect,
  pluralize,
  ordinal,
  yesno,
};

/** @param {string} name @param {string[]} args @returns {{ tag: string, data: { value: string } }|null} */
function evalBuiltin(name, args) {
  const fn = BUILTINS[name];
  if (!fn) return null;
  return fn(args);
}

module.exports = { evalBuiltin };
