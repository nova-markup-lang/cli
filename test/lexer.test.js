const { describe, it } = require("node:test");
const assert = require("node:assert");
const { tokenize } = require("../lib/lexer");

function tokTypes(src) {
  return tokenize(src).map(t => t.type).join(" ");
}

describe("Lexer", () => {
  it("basic tokens", () => {
    assert.strictEqual(tokTypes('@page{@p hi}'), 'command lbrace command ident rbrace eof');
  });

  it("string", () => {
    const t = tokenize('"hello"');
    assert.strictEqual(t[0].type, 'string');
    assert.strictEqual(t[0].value, 'hello');
  });

  it("number", () => {
    const t = tokenize('42');
    assert.strictEqual(t[0].type, 'number');
    assert.strictEqual(t[0].value, '42');
  });

  it("bool and null", () => {
    const t = tokenize('true false null');
    assert.strictEqual(t[0].type, 'bool');
    assert.strictEqual(t[0].value, 'true');
    assert.strictEqual(t[2].type, 'null');
    assert.strictEqual(t[2].value, 'null');
  });

  it("comments", () => {
    assert.strictEqual(tokTypes('@p // comment\n@div'), 'command text newline command eof');
    assert.strictEqual(tokTypes('/* block */@p'), 'command eof');
  });

  it("math inline", () => {
    const t = tokenize("$E=mc^2$");
    assert.strictEqual(t[0].type, 'math_inline');
    assert.strictEqual(t[0].value, 'E=mc^2');
  });

  it("math display", () => {
    const t = tokenize("$$sum_{i=1}^n$$");
    assert.strictEqual(t[0].type, 'math_display');
    assert.strictEqual(t[0].value, 'sum_{i=1}^n');
  });

  it("interpolation", () => {
    const t = tokenize("#{x}");
    assert.strictEqual(t[0].type, 'interp_start');
    assert.strictEqual(t[0].value, 'x');
  });

  it("operators", () => {
    assert.strictEqual(tokTypes('- * + | : = . , ; ? < > !'), 'dash star plus pipe colon equals dot comma semi question lt gt bang eof');
  });

  it("string escapes", () => {
    const t = tokenize('"hello\\nworld"');
    assert.strictEqual(t[0].type, 'string');
    assert.strictEqual(t[0].value, 'hello\nworld');
  });

  it("bang token", () => {
    assert.strictEqual(tokTypes('!true'), 'bang bool eof');
    assert.strictEqual(tokTypes('hello!world'), 'ident bang ident eof');
  });

  it("logical operator tokens", () => {
    assert.strictEqual(tokTypes('&&'), 'double_ampersand eof');
    assert.strictEqual(tokTypes('||'), 'double_pipe eof');
    assert.strictEqual(tokTypes('&'), 'ampersand eof');
    assert.strictEqual(tokTypes('|| && &'), 'double_pipe double_ampersand ampersand eof');
  });

  it("unicode identifiers", () => {
    assert.strictEqual(tokTypes('@页面'), 'at ident eof');
    const t = tokenize('变量');
    assert.strictEqual(t[0].type, 'ident');
    assert.strictEqual(t[0].value, '变量');
  });

  it("hex and scientific number", () => {
    const t = tokenize('0xFF');
    assert.strictEqual(t[0].type, 'number');
    assert.strictEqual(t[0].value, '0xFF');
    const t2 = tokenize('1e10');
    assert.strictEqual(t2[0].type, 'number');
    assert.strictEqual(t2[0].value, '1e10');
    const t3 = tokenize('3.14e-2');
    assert.strictEqual(t3[0].type, 'number');
    assert.strictEqual(t3[0].value, '3.14e-2');
  });

  it("empty string", () => {
    const t = tokenize('""');
    assert.strictEqual(t[0].type, 'string');
    assert.strictEqual(t[0].value, '');
  });

  it("string with interpolation", () => {
    const t = tokenize('"hello #{name}"');
    assert.strictEqual(t[0].type, 'string');
    assert.strictEqual(t[0].value, 'hello ');
    assert.strictEqual(t[1].type, 'interp_start');
    assert.strictEqual(t[1].value, 'name');
    assert.strictEqual(t[2].type, 'string');
  });

  it("question lt gt tokens", () => {
    assert.strictEqual(tokTypes('? < >'), 'question lt gt eof');
  });

  it("escaped string chars", () => {
    const t = tokenize('"tab\\there"');
    assert.strictEqual(t[0].value, 'tab\there');
    const t2 = tokenize('"quote\\"here"');
    assert.strictEqual(t2[0].value, 'quote"here');
  });

  it("pipe token", () => {
    const t = tokenize('|');
    assert.strictEqual(t[0].type, 'pipe');
  });

  it("command token", () => {
    const t = tokenize('@hello');
    assert.strictEqual(t[0].type, 'command');
    assert.strictEqual(t[0].value, 'hello');
  });

  it("bare at (not followed by ident)", () => {
    const t = tokenize('@3');
    assert.strictEqual(t[0].type, 'at');
    assert.strictEqual(t[1].type, 'number');
  });

  it("bare at at EOF", () => {
    const t = tokenize('@');
    assert.strictEqual(t[0].type, 'at');
    assert.strictEqual(t[1].type, 'eof');
  });

  it("command with underscore ident", () => {
    const t = tokenize('@_foo');
    assert.strictEqual(t[0].type, 'command');
    assert.strictEqual(t[0].value, '_foo');
  });

  it("empty source", () => {
    const t = tokenize('');
    assert.strictEqual(t.length, 1);
    assert.strictEqual(t[0].type, 'eof');
  });

  it("multiple tokens types", () => {
    assert.strictEqual(tokTypes('@p(1, 2)'), 'command lparen number comma number rparen eof');
  });

  it("at followed by dollar is bare at", () => {
    const t = tokenize('@$');
    assert.strictEqual(t[0].type, 'at');
    assert.strictEqual(t[1].type, 'math_inline');
  });

  it("unterminated display math throws", () => {
    assert.throws(() => tokenize('$$unterminated'), /LexerError/);
  });

  it("tokenize handles carriage return", () => {
    const tokens = tokenize('a\rb');
    assert.strictEqual(tokens.length, 3);
    assert.strictEqual(tokens[0].type, "ident");
    assert.strictEqual(tokens[1].type, "ident");
    assert.strictEqual(tokens[2].type, "eof");
  });

  it("tokenize handles control characters", () => {
    const tokens = tokenize("a\x00b");
    assert.strictEqual(tokens.length, 3);
    assert.strictEqual(tokens[0].type, "ident");
    assert.strictEqual(tokens[1].type, "text");
    assert.strictEqual(tokens[2].type, "eof");
  });

  it("tokenize emits dedent at end of nested block", () => {
    const tokens = tokenize("@div {\n  @p hi\n}");
    const types = tokens.map(t => t.type);
    assert.ok(types.includes("dedent"));
  });

  it("tokenize dedents at EOF for unclosed indented block", () => {
    const tokens = tokenize("@div {\n  @p hi");
    const types = tokens.map(t => t.type);
    assert.ok(types.includes("dedent"));
  });

  it("tokenize handles non-ASCII combining marks", () => {
    const tokens = tokenize("a\u0300b");
    assert.strictEqual(tokens.length, 3);
    assert.strictEqual(tokens[0].type, "ident");
    assert.strictEqual(tokens[1].type, "text");
    assert.strictEqual(tokens[2].type, "eof");
  });

  it("tokenize parses regex after operators", () => {
    const tokens = tokenize("(/regex/)");
    assert.strictEqual(tokens.length, 4);
    assert.strictEqual(tokens[1].type, "text");
    assert.strictEqual(tokens[1].value, "/regex/");
  });

  it("tokenize handles signed numbers", () => {
    const tokens = tokenize("+1 -2");
    assert.strictEqual(tokens[0].type, "number");
    assert.strictEqual(tokens[0].value, "+1");
    assert.strictEqual(tokens[1].type, "number");
    assert.strictEqual(tokens[1].value, "-2");
  });

  it("tokenize handles raw newlines inside strings", () => {
    const tokens = tokenize('"hello\nworld"');
    assert.strictEqual(tokens[0].type, "string");
    assert.strictEqual(tokens[0].value, "hello\nworld");
  });
});
