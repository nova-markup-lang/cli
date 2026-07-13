const { describe, it } = require("node:test");
const assert = require("node:assert");
const { deepClone } = require("../lib/interpreter");

describe("deepClone", () => {
  it('deepClone plain object', () => {
    const obj = { a: 1, b: "hello", c: true, d: null };
    const clone = deepClone(obj);
    assert.deepStrictEqual(clone, obj);
    assert.notStrictEqual(clone, obj);
  });

  it('deepClone nested', () => {
    const obj = { a: { b: { c: 42 } } };
    const clone = deepClone(obj);
    assert.deepStrictEqual(clone, obj);
    clone.a.b.c = 99;
    assert.strictEqual(obj.a.b.c, 42);
  });

  it('deepClone array', () => {
    const arr = [1, [2, [3]]];
    const clone = deepClone(arr);
    assert.deepStrictEqual(clone, arr);
    clone[1][1][0] = 99;
    assert.strictEqual(arr[1][1][0], 3);
  });

  it('deepClone Date', () => {
    const d = new Date("2026-01-01");
    const clone = deepClone(d);
    assert.strictEqual(clone.getTime(), d.getTime());
    assert.notStrictEqual(clone, d);
  });

  it('deepClone RegExp', () => {
    const r = /foo/gi;
    const clone = deepClone(r);
    assert.strictEqual(clone.source, 'foo');
    assert.strictEqual(clone.flags, 'gi');
  });

  it('deepClone Map', () => {
    const m = new Map([["a", 1], ["b", 2]]);
    const clone = deepClone(m);
    assert.strictEqual(clone.get("a"), 1);
    clone.set("a", 99);
    assert.strictEqual(m.get("a"), 1);
  });

  it('deepClone Set', () => {
    const s = new Set([1, 2, 3]);
    const clone = deepClone(s);
    assert.strictEqual(clone.size, 3);
    clone.add(99);
    assert.strictEqual(s.size, 3);
  });

  it('deepClone circular', () => {
    const obj = { a: 1 };
    obj.self = obj;
    const clone = deepClone(obj);
    assert.strictEqual(clone.a, 1);
    assert.strictEqual(clone.self, clone);
  });

  it('deepClone undefined and NaN', () => {
    const obj = { u: undefined, n: NaN, inf: Infinity, ninf: -Infinity };
    const clone = deepClone(obj);
    assert.strictEqual(clone.u, undefined);
    assert.ok(isNaN(clone.n));
    assert.strictEqual(clone.inf, Infinity);
    assert.strictEqual(clone.ninf, -Infinity);
  });
});
