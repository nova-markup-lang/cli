const { describe, it } = require("node:test");
const assert = require("node:assert");
const { tokenize } = require("../lib/lexer");
const { parse } = require("../lib/parser");

function tokTypes(src) {
  return tokenize(src).map(t => t.type).join(" ");
}

function parseCond(src) {
  const tokens = tokenize(src);
  const ast = parse(tokens, src);
  return ast.data.children[0].data.condition;
}

describe("Parser", () => {
  it('parse @p text', () => {
    const tokens = tokenize("@p hello");
    const ast = parse(tokens);
    const block = ast.data.children[0];
    assert.strictEqual(block.tag, 'block');
    assert.strictEqual(block.data.name, 'p');
    assert.strictEqual(block.data.inline_content[0].data.value, 'hello');
  });

  it('parse @p with +', () => {
    const tokens = tokenize("@p a + b");
    const ast = parse(tokens);
    const block = ast.data.children[0];
    assert.strictEqual(block.data.inline_content[0].data.value, 'a+b');
  });

  it('parse @p with !', () => {
    const tokens = tokenize("@p a!b");
    const ast = parse(tokens);
    const block = ast.data.children[0];
    assert.strictEqual(block.data.inline_content[0].data.value, 'a!b');
  });

  it('parse @if condition spaces', () => {
    assert.strictEqual(parseCond('@if(true) {}'), 'true');
    assert.strictEqual(parseCond('@if(not false) {}'), 'not false');
    assert.strictEqual(parseCond('@if(!true) {}'), '!true');
    assert.strictEqual(parseCond('@if(@defined(x)) {}'), '@defined(x)');
    assert.strictEqual(parseCond('@if(a == b) {}'), 'a == b');
    assert.strictEqual(parseCond('@if(a != b) {}'), 'a != b');
  });

  it('parse @else @if chain', () => {
    const src = '@if(a) { @p X } @else @if(b) { @p Y } @else { @p Z }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const ifblk = ast.data.children[0];
    assert.strictEqual(ifblk.data.condition, 'a');
    assert.ok(ifblk.data.then_body.length > 0);
    assert.strictEqual(ifblk.data.else_body.length, 1);
    assert.strictEqual(ifblk.data.else_body[0].tag, 'if_block');
    assert.strictEqual(ifblk.data.else_body[0].data.condition, 'b');
    assert.ok(ifblk.data.else_body[0].data.then_body.length > 0);
    assert.ok(ifblk.data.else_body[0].data.else_body.length > 0);
    assert.strictEqual(ast.data.children.length, 1, 'should only have one top-level child');
  });

  it('parse @for iterable', () => {
    const src = '@for(i in 1, 2, 3) {}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const forblk = ast.data.children[0];
    assert.strictEqual(forblk.data.var_name, 'i');
    assert.strictEqual(forblk.data.iterable, '1, 2, 3');
  });

  it('parse @for number', () => {
    const src = '@for(i in 5) {}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    assert.strictEqual(ast.data.children[0].data.iterable, '5');
  });

  it('parse attrs', () => {
    const tokens = tokenize('@div(class: "main", id: content)');
    const ast = parse(tokens);
    const attrs = ast.data.children[0].data.attrs;
    assert.strictEqual(attrs.class, 'main');
    assert.strictEqual(attrs.id, 'content');
  });

  it('parse inline format', () => {
    const src = '@p @em{hi} @strong{there}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const inline = ast.data.children[0].data.inline_content;
    assert.ok(inline.length >= 2);
    const em = inline.find(n => n.tag === 'inline_block' && n.data.name === 'em');
    const strong = inline.find(n => n.tag === 'inline_block' && n.data.name === 'strong');
    assert.ok(em, 'expected @em');
    assert.strictEqual(em.data.content[0].data.value, 'hi');
    assert.ok(strong, 'expected @strong');
    assert.strictEqual(strong.data.content[0].data.value, 'there');
  });

  it('parse math', () => {
    const src = '$E=mc^2$ $$sum_{i=1}^n$$';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    assert.strictEqual(ast.data.children[0].tag, 'math_inline');
    assert.strictEqual(ast.data.children[0].data.source, 'E=mc^2');
    assert.strictEqual(ast.data.children[1].tag, 'math_display');
    assert.strictEqual(ast.data.children[1].data.source, 'sum_{i=1}^n');
  });

  it('parse @def macro', () => {
    const src = '@def greet(name) { @p "Hello #{name}" }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const def = ast.data.children[0];
    assert.strictEqual(def.tag, 'macro_def');
    assert.strictEqual(def.data.name, 'greet');
    assert.deepStrictEqual(def.data.params, ['name']);
  });

  it('parse @def with kwargs and block param', () => {
    const src = '@def button(label: String = "Click", @content) { @strong "#{label}" @content }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const def = ast.data.children[0];
    assert.strictEqual(def.data.name, 'button');
    assert.ok(def.data.hasBlockParam);
    assert.strictEqual(def.data.blockParamName, 'content');
    assert.strictEqual(def.data.kwargs.label, 'Click');
  });

  it('parse @use', () => {
    const src = '@use "mymodule"';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    assert.strictEqual(ast.data.children[0].data.path, 'mymodule');
  });

  it('parse @schema', () => {
    const src = '@schema(User) { id: Int64 @1 name: String @2 = "default" }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const schema = ast.data.children[0];
    assert.strictEqual(schema.data.name, 'User');
    assert.strictEqual(schema.data.fields[0].name, 'id');
    assert.strictEqual(schema.data.fields[0].type_name, 'Int64');
    assert.strictEqual(schema.data.fields[0].tag, 1);
    assert.strictEqual(schema.data.fields[1].default, 'default');
    assert.strictEqual(schema.data.fields[1].type_name, 'String');
  });

  it('parse @service', () => {
    const src = '@service(API) { get(id: String) -> User }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const svc = ast.data.children[0];
    assert.strictEqual(svc.data.name, 'API');
    assert.strictEqual(svc.data.methods[0].name, 'get');
    assert.strictEqual(svc.data.methods[0].params[0].name, 'id');
    assert.strictEqual(svc.data.methods[0].returns, 'User');
  });

  it('parse @ref @cite', () => {
    const src = '@p see @ref(sec:test) and @cite(nova2026)';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const inline = ast.data.children[0].data.inline_content || [];
    const ref = inline.find(n => n.tag === 'inline_block' && n.data.name === 'ref');
    assert.ok(ref);
    assert.strictEqual(ref.data.attrs.key, 'sec:test');
    const cite = inline.find(n => n.tag === 'inline_block' && n.data.name === 'cite');
    assert.ok(cite);
  });

  it('parse @label top-level', () => {
    const src = '@label(sec:main)';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const lbl = ast.data.children[0];
    assert.strictEqual(lbl.data.name, 'label');
    assert.strictEqual(lbl.data.attrs.id, 'sec:main');
  });

  it('parse @table with header and rows', () => {
    const src = '@table(caption: "Test") { @header { A, B } @row { 1, 2 } }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const tbl = ast.data.children[0];
    assert.strictEqual(tbl.data.caption, 'Test');
    assert.deepStrictEqual(tbl.data.headers, ['A', 'B']);
    assert.deepStrictEqual(tbl.data.rows[0], ['1', '2']);
  });

  it('parse @table header/row without braces', () => {
    const src = '@table { @header A, B @row 1, 2 }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const tbl = ast.data.children[0];
    assert.deepStrictEqual(tbl.data.headers, ['A', 'B']);
    assert.deepStrictEqual(tbl.data.rows[0], ['1', '2']);
  });

  it('parse @table array data', () => {
    const src = '@table { [["a","b"],["c","d"]] }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const tbl = ast.data.children[0];
    assert.deepStrictEqual(tbl.data.data[0], ['a', 'b']);
    assert.deepStrictEqual(tbl.data.data[1], ['c', 'd']);
  });

  it('parse standalone table array data', () => {
    const src = '[[1,2],[3,4]]';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const tbl = ast.data.children[0];
    assert.strictEqual(tbl.tag, 'table_block');
    assert.deepStrictEqual(tbl.data.data[0], ['1', '2']);
    assert.deepStrictEqual(tbl.data.data[1], ['3', '4']);
  });

  it('parse @config mapping', () => {
    const src = '@config { host: "local" port: 8080 }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const cfg = ast.data.children[0];
    assert.strictEqual(cfg.data.name, 'config');
    assert.strictEqual(cfg.data.attrs.host, 'local');
    assert.strictEqual(cfg.data.attrs.port, '8080');
  });

  it('parse @entry', () => {
    const src = '@entry(key: knuth84, author: "Knuth", title: "The TeXbook")';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const entry = ast.data.children[0];
    assert.strictEqual(entry.tag, 'biblio_entry');
    assert.strictEqual(entry.data.key, 'knuth84');
    assert.strictEqual(entry.data.attrs.author, 'Knuth');
  });

  it('parse @meta', () => {
    const src = '@meta { title: "Test" date: 2026-06-20 }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    assert.strictEqual(ast.data.meta.title, 'Test');
    assert.strictEqual(ast.data.meta.date, '2026-06-20');
  });

  it('parse inline @em @strong @code', () => {
    const src = '@p @em{hi} @strong{there} @code{fn()}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const inline = ast.data.children[0].data.inline_content;
    const em = inline.find(n => n.tag === 'inline_block' && n.data.name === 'em');
    assert.ok(em);
    const strong = inline.find(n => n.tag === 'inline_block' && n.data.name === 'strong');
    assert.ok(strong);
    const code = inline.find(n => n.tag === 'inline_block' && n.data.name === 'code');
    assert.ok(code);
  });

  it('parse array literal in attrs', () => {
    const src = '@div(class: "main", tags: [1, 2, 3])';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const attrs = ast.data.children[0].data.attrs;
    assert.strictEqual(attrs.class, 'main');
    assert.strictEqual(attrs.tags, '[1,2,3]');
  });

  it('parse plain list items (-)', () => {
    const src = '@p items:\n- hello\n- world';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const list = ast.data.children[1];
    assert.strictEqual(list.tag, 'list_block');
    assert.strictEqual(list.data.ordered, false);
    assert.ok(list.data.items.length >= 1);
  });

  it('parse @ref with braced content', () => {
    const src = '@p see @ref(sec:intro){Section 1}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const inline = ast.data.children[0].data.inline_content;
    const ref = inline.find(n => n.tag === 'inline_block' && n.data.name === 'ref');
    assert.ok(ref);
    assert.strictEqual(ref.data.attrs.key, 'sec:intro');
    assert.ok(ref.data.content.length > 0);
  });

  it('parse @label with id', () => {
    const src = '@label(fig:main)';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const lbl = ast.data.children[0];
    assert.strictEqual(lbl.data.name, 'label');
    assert.strictEqual(lbl.data.attrs.id, 'fig:main');
  });

  it('parse nested inline commands', () => {
    const src = '@p @em{@strong{nested}}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const inline = ast.data.children[0].data.inline_content;
    const em = inline.find(n => n.tag === 'inline_block' && n.data.name === 'em');
    assert.ok(em);
    const strong = em.data.content.find(n => n.tag === 'inline_block' && n.data.name === 'strong');
    assert.ok(strong);
    assert.strictEqual(strong.data.content[0].data.value, 'nested');
  });

  it('parse @code block content', () => {
    const src = '@code { fn(x, y) }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const block = ast.data.children[0];
    assert.strictEqual(block.data.name, 'code');
    assert.ok(block.data.inline_content.length > 0 || block.data.children.length > 0);
  });

  it('parse @p with interpolation', () => {
    const src = '@p hello #{name} world';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const inline = ast.data.children[0].data.inline_content;
    const interp = inline.find(n => n.tag === 'interpolation');
    assert.ok(interp);
    assert.strictEqual(interp.data.expression, 'name');
  });

  it('parse @service with multiple methods', () => {
    const src = '@service(DB) { connect(host: String) -> Conn query(sql: String) -> Result }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const svc = ast.data.children[0];
    assert.strictEqual(svc.data.methods.length, 2);
    assert.strictEqual(svc.data.methods[1].name, 'query');
  });

  it('parse inline @span', () => {
    const src = '@p a @span(class: "hl"){b} c';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const inline = ast.data.children[0].data.inline_content;
    const span = inline.find(n => n.tag === 'inline_block' && n.data.name === 'span');
    assert.ok(span);
    assert.strictEqual(span.data.attrs.class, 'hl');
    assert.strictEqual(span.data.content[0].data.value, 'b');
  });

  it('parse inline braced string with nested brace', () => {
    const src = '@img(src: "{x}")';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const img = ast.data.children[0];
    assert.ok(img.data.attrs.src.includes('{x}') || img.data.attrs.src === '{x}');
  });

  it('parse inline braced string with command and parens', () => {
    const src = '@p @span(class: "{@foo (x)}"){hi}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const span = ast.data.children[0].data.inline_content.find(n => n.tag === 'inline_block');
    assert.ok(span);
    assert.ok(span.data.attrs.class.includes('@foo'));
    assert.ok(span.data.attrs.class.includes('(x)'));
  });

  it('parse inline braced content with math', () => {
    const src = '@p { $a+b$ text }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const children = ast.data.children[0].data.children;
    assert.ok(children.some(n => n.tag === 'math_inline'));
  });

  it('parse list item with string and number', () => {
    const src = '- item "str" 42';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const item = ast.data.children[0].data.items[0];
    assert.ok(item);
  });

  it('parse list item with at symbol', () => {
    const src = '- a@@b';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const item = ast.data.children[0].data.items[0];
    assert.ok(item);
  });

  it('parse list item with math inline', () => {
    const src = '- a $x$ b';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const list = ast.data.children[0];
    assert.ok(list.data.items.length > 0);
  });

  it('parse list item with interpolation', () => {
    const src = '- #{x}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const list = ast.data.children[0];
    assert.ok(list.data.items.length > 0);
  });

  it('parse for without parens', () => {
    const src = '@for x in 3 { @p hi }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const block = ast.data.children[0];
    assert.strictEqual(block.tag, 'for_block');
  });

  it('parse for with comma', () => {
    const src = '@for(i, items) { @p #{i} }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const block = ast.data.children[0];
    assert.strictEqual(block.tag, 'for_block');
  });

  it('parse error shows source context', () => {
    const src = '@p {';
    const tokens = tokenize(src);
    assert.throws(() => parse(tokens, src), /ParseError/);
  });

  it('parse braced string in attr value (no quotes)', () => {
    const src = '@img(src: {x})';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    assert.strictEqual(ast.data.children[0].data.attrs.src, 'x');
  });

  it('parse braced string with nested braces', () => {
    const src = '@img(src: {outer{inner}})';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const srcVal = ast.data.children[0].data.attrs.src;
    assert.ok(srcVal.includes('outer'));
    assert.ok(srcVal.includes('inner'));
  });

  it('parse braced string with string and command inside', () => {
    const src = '@img(src: {"str" @cmd (parens)})';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const srcVal = ast.data.children[0].data.attrs.src;
    assert.ok(srcVal.includes('str'));
    assert.ok(srcVal.includes('@cmd'));
    assert.ok(srcVal.includes('parens'));
  });

  it('parse inline braced content with math, interp, newline, comma, operators', () => {
    const src = '@p @span { $x$ #{y} a\nb c, d *e* f(g) [h] }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const span = ast.data.children[0].data.inline_content.find(
      n => n.tag === 'inline_block' && n.data.name === 'span'
    );
    assert.ok(span, 'expected span inline_block');
    const hasMath = span.data.content.some(n => n.tag === 'math_inline');
    const hasInterp = span.data.content.some(n => n.tag === 'interpolation');
    assert.ok(hasMath, 'expected $...$ rendered as math_inline');
    assert.ok(hasInterp, 'expected #{...} rendered as interpolation');
  });

  it('parse inline braced content with unexpected lbrace triggers default case', () => {
    const src = '@p @span { a { b }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const span = ast.data.children[0].data.inline_content.find(
      n => n.tag === 'inline_block' && n.data.name === 'span'
    );
    assert.ok(span);
  });

  it('parse inline braced content unclosed brace triggers skipToRbrace', () => {
    const src = '@p @span { a';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const span = ast.data.children[0].data.inline_content.find(
      n => n.tag === 'inline_block' && n.data.name === 'span'
    );
    assert.ok(span);
  });

  it('parse braced string with bare at sign', () => {
    const src = '@img(src: {@})';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    assert.strictEqual(ast.data.children[0].data.attrs.src, '@');
  });

  it('parse lbrace starts block children after inline', () => {
    const src = '@p a @em{hi} {world}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const p = ast.data.children[0];
    assert.ok(p.data.inline_content.length > 0);
    assert.ok(p.data.inline_content.some(n => n.tag === 'inline_block' && n.data.name === 'em'));
  });

  it('parse inline command value with braced content', () => {
    const src = '@div(class: @dynamic{val})';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const cls = ast.data.children[0].data.attrs.class;
    assert.ok(cls.includes('@dynamic'));
    assert.ok(cls.includes('val'));
  });

  it('parse ref with comma separator', () => {
    const src = '@p see @ref(sec:intro, fig:1)';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const ref = ast.data.children[0].data.inline_content.find(
      n => n.tag === 'inline_block' && n.data.name === 'ref'
    );
    assert.ok(ref);
  });

  it('parse ref with multi-line args', () => {
    const src = '@p see @ref(\n  sec:intro\n)';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const ref = ast.data.children[0].data.inline_content.find(
      n => n.tag === 'inline_block' && n.data.name === 'ref'
    );
    assert.ok(ref);
  });

  it('parse inline command value with interp_start in attr', () => {
    const src = '@img(src: @cmd#{x})';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const srcVal = ast.data.children[0].data.attrs.src;
    assert.ok(srcVal.includes('@cmd'));
    assert.ok(srcVal.includes('#{x}'));
  });
});
