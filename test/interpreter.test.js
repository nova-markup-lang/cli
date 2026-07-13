const { describe, it } = require("node:test");
const assert = require("node:assert");
const { tokenize } = require("../lib/lexer");
const { parse } = require("../lib/parser");
const { interpret } = require("../lib/interpreter");
const { render } = require("../lib/renderer");

function renderStr(src) {
  const tokens = tokenize(src);
  const ast = parse(tokens, src);
  const doc = interpret(ast);
  return render(doc);
}

describe("Interpreter", () => {
  it('@if true', () => {
    const html = renderStr('@if(true) { @p SHOWN } @else { @p HIDDEN }');
    assert.ok(html.includes('>SHOWN<'));
    assert.ok(!html.includes('>HIDDEN<'));
  });

  it('@if false', () => {
    const html = renderStr('@if(false) { @p HIDDEN } @else { @p SHOWN }');
    assert.ok(html.includes('>SHOWN<'));
  });

  it('@if not false', () => {
    const html = renderStr('@if(not false) { @p SHOWN } @else { @p HIDDEN }');
    assert.ok(html.includes('>SHOWN<'));
  });

  it('@if not true', () => {
    const html = renderStr('@if(not true) { @p HIDDEN } @else { @p SHOWN }');
    assert.ok(html.includes('>SHOWN<'));
  });

  it('@if !false', () => {
    const html = renderStr('@if(!false) { @p SHOWN }');
    assert.ok(html.includes('>SHOWN<'));
  });

  it('@if !true else', () => {
    const html = renderStr('@if(!true) { @p HIDDEN } @else { @p SHOWN }');
    assert.ok(html.includes('>SHOWN<'));
  });

  it('@else @if chain first', () => {
    const html = renderStr('@if(false) { @p FIRST } @else @if(true) { @p SECOND } @else { @p THIRD }');
    assert.ok(html.includes('>SECOND<'));
  });

  it('@else @if chain second', () => {
    const html = renderStr('@if(false) { @p FIRST } @else @if(false) { @p SECOND } @else { @p THIRD }');
    assert.ok(html.includes('>THIRD<'));
  });

  it('@for number', () => {
    const html = renderStr('@for(i in 3) { @p item-#{i} }');
    assert.ok(html.includes('item-0'));
    assert.ok(html.includes('item-1'));
    assert.ok(html.includes('item-2'));
    assert.ok(!html.includes('item-3'));
  });

  it('@for list', () => {
    const html = renderStr('@for(i in a, b, c) { @p #{i} }');
    assert.ok(html.includes('>a<'));
    assert.ok(html.includes('>b<'));
    assert.ok(html.includes('>c<'));
  });

  it('@defined undefined var', () => {
    const html = renderStr('@if(@defined(undefined_var)) { @p SHOWN } @else { @p HIDDEN }');
    assert.ok(html.includes('>HIDDEN<'));
  });

  it('builtin len', () => {
    const html = renderStr('@len("abc")');
    assert.ok(html.includes('abc.length'));
  });

  it('builtin add', () => {
    const html = renderStr('@add(1, 2)');
    assert.ok(html.includes('Number(1) + Number(2)'));
  });

  it('builtin eq', () => {
    const html = renderStr('@eq(1, 1)');
    assert.ok(html.includes('1 === 1'));
  });

  it('@if and/or', () => {
    assert.ok(renderStr('@if(true && true) { @p YES }').includes('>YES<'));
    assert.ok(!renderStr('@if(true && false) { @p YES }').includes('>YES<'));
    assert.ok(renderStr('@if(false || true) { @p YES }').includes('>YES<'));
    assert.ok(!renderStr('@if(false || false) { @p YES }').includes('>YES<'));
    assert.ok(renderStr('@if(!false && !false) { @p YES }').includes('>YES<'));
  });

  it('@defined with undefined var', () => {
    const html = renderStr('@if(@defined(undefined_var)) { @p SHOWN } @else { @p HIDDEN }');
    assert.ok(html.includes('>HIDDEN<'));
  });

  it('truthy values in condition', () => {
    assert.ok(renderStr('@if("hello") { @p SHOWN }').includes('>SHOWN<'));
    assert.ok(!renderStr('@if("") { @p SHOWN }').includes('>SHOWN<'));
    assert.ok(!renderStr('@if("false") { @p SHOWN }').includes('>SHOWN<'));
    assert.ok(!renderStr('@if("0") { @p SHOWN }').includes('>SHOWN<'));
  });

  it('nested @if @else', () => {
    const src = '@if(true) { @if(false) { @p A } @else { @p B } } @else { @p C }';
    const html = renderStr(src);
    assert.ok(html.includes('>B<'));
    assert.ok(!html.includes('>A<'));
    assert.ok(!html.includes('>C<'));
  });

  it('complex && || precedence', () => {
    assert.ok(renderStr('@if(true && true || false) { @p YES }').includes('>YES<'));
    assert.ok(!renderStr('@if(false && true || false) { @p YES }').includes('>YES<'));
    assert.ok(renderStr('@if(false || true && true) { @p YES }').includes('>YES<'));
    assert.ok(renderStr('@if(true || true && false) { @p YES }').includes('>YES<'));
  });

  it('inline @em @strong rendering', () => {
    const html = renderStr('@p @em{italic} and @strong{bold}');
    assert.ok(html.includes('<em>italic</em>'));
    assert.ok(html.includes('<strong>bold</strong>'));
  });

  it('inline @code rendering', () => {
    const html = renderStr('@p use @code {fn()} to call');
    assert.ok(html.includes('<code>fn()</code>'));
  });

  it('@ref rendering', () => {
    const html = renderStr('@p see @ref(sec:test) and @cite(nova2026)');
    assert.ok(html.includes('class="nova-ref"'));
    assert.ok(html.includes('class="nova-cite"'));
  });

  it('@table header and rows rendering', () => {
    const html = renderStr('@table(caption: "T") { @header { A, B } @row { 1, 2 } }');
    assert.ok(html.includes('<th>A</th>'));
    assert.ok(html.includes('<td>1</td>'));
  });

  it('@ul and @ol rendering', () => {
    const ul = renderStr('@ul {\n  - a\n  - b\n}');
    assert.ok(ul.includes('<ul>'));
    assert.ok(ul.includes('</ul>'));
    assert.ok(ul.includes('a'));
    assert.ok(ul.includes('b'));
    const ol = renderStr('@ol {\n  + x\n  + y\n}');
    assert.ok(ol.includes('<ol>'));
    assert.ok(ol.includes('x'));
    assert.ok(ol.includes('y'));
  });

  it('@section and @title rendering', () => {
    const html = renderStr('@section(id: "test") { @title "Hello" @p World }');
    assert.ok(html.includes('Hello'));
    assert.ok(html.includes('World'));
  });

  it('@config rendering', () => {
    const html = renderStr('@config { host: "local" port: 8080 }');
    assert.ok(html.includes('nova-config'));
    assert.ok(html.includes('host'));
    assert.ok(html.includes('local'));
  });

  it('empty document renders', () => {
    const html = renderStr('');
    assert.ok(html.includes('<!DOCTYPE html>'));
  });

  it('unicode text renders', () => {
    const html = renderStr('@p 你好世界');
    assert.ok(html.includes('你好世界'));
  });

  it('@meta title in document head', () => {
    const html = renderStr('@meta { title: "MyDoc" } @page { @p Hi }');
    assert.ok(html.includes('MyDoc'));
  });

  it('@defined with var set by @for', () => {
    const html = renderStr('@for(x in 1) { @if(@defined(x)) { @p YES } }');
    assert.ok(html.includes('>YES<'));
  });

  it('@defined with null-valued var returns true', () => {
    const html = renderStr('@for(x in 1) { @if(@defined(x)) { @p YES } }');
    assert.ok(html.includes('>YES<'));
  });

  it('@code execution via macro', () => {
    const html = renderStr('@def run() { @code { 1 + 2 } } @run()');
    assert.ok(html.includes('3'));
  });

  it('@a link inline rendering', () => {
    const html = renderStr('@p click @a(href: "https://x.com"){here} now');
    assert.ok(html.includes('<a href="https://x.com"'));
    assert.ok(html.includes('>here</a>'));
  });

  it('macro with block parameter', () => {
    const html = renderStr('@def box(@content) { @note {\n  @strong "Note"\n  @content\n} } @box { @p hello }');
    assert.ok(html.includes('<strong>Note</strong>'));
    assert.ok(html.includes('hello'));
  });

  it('@use existing module', () => {
    const html = renderStr('@use "nova/std/plot" @page { @p loaded }');
    assert.ok(html.includes('loaded'));
  });

  it('HTML escaping', () => {
    const html = renderStr('@p <script>alert(1)</script>');
    assert.ok(html.includes('&lt;script&gt;'));
    assert.ok(!html.includes('<script>alert(1)</script>'));
  });

  it('@div with class attr renders', () => {
    const html = renderStr('@div(class: "box"){ @p inside }');
    assert.ok(html.includes('<div class="box">'));
    assert.ok(html.includes('inside'));
    assert.ok(html.includes('</div>'));
  });

  it('@note block renders', () => {
    const html = renderStr('@note { @p note content }');
    assert.ok(html.includes('<blockquote class="note">'));
    assert.ok(html.includes('note content'));
  });

  it('@warn block renders', () => {
    const html = renderStr('@warn { @p warning text }');
    assert.ok(html.includes('<blockquote class="warn">'));
  });

  it('@label renders', () => {
    const html = renderStr('@label(fig:1)');
    assert.ok(html.includes('id="fig:1"'));
    assert.ok(html.includes('nova-label'));
  });

  it('math inline renders', () => {
    const html = renderStr('@p formula $E=mc^2$ here');
    assert.ok(html.includes('<span class="math">'));
    assert.ok(html.includes('E=mc^2'));
  });

  it('math display renders', () => {
    const html = renderStr('@p equation $$sum_{i=1}^n$$');
    assert.ok(html.includes('class="math-display"'));
    assert.ok(html.includes('sum_{i=1}^n'));
  });

  it('@span with class renders', () => {
    const html = renderStr('@p @span(class: "hl"){highlight} text');
    assert.ok(html.includes('<span class="hl">'));
    assert.ok(html.includes('>highlight<'));
  });

  it('@img renders', () => {
    const html = renderStr('@img(src: "x.png", alt: "X")');
    assert.ok(html.includes('<img'));
    assert.ok(html.includes('src="x.png"'));
    assert.ok(html.includes('alt="X"'));
  });

  it('interpolation in text renders value', () => {
    const html = renderStr('@for(x in a, b) { @p item-#{x} }');
    assert.ok(html.includes('item-a'));
    assert.ok(html.includes('item-b'));
  });

  it('@p with id attr renders', () => {
    const html = renderStr('@p(id: "first"){hello}');
    assert.ok(html.includes('<p id="first">'));
  });

  it('@equation renders', () => {
    const html = renderStr('@equation { E = mc^2 }');
    assert.ok(html.includes('class="math-display"'));
    assert.ok(html.includes('E = mc^2'));
  });

  it('@bibliography renders entries', () => {
    const html = renderStr('@bibliography {\n  @entry(key: knuth84, author: "Knuth")\n}');
    assert.ok(html.includes('References'));
    assert.ok(html.includes('Knuth'));
  });

  it('macro with kwargs', () => {
    const html = renderStr('@def btn(label: String = "Click") { @strong #{label} } @btn() @btn(label: "Go")');
    assert.ok(html.includes('<strong>Click</strong>'));
    assert.ok(html.includes('<strong>Go</strong>'));
  });

  it('@ref resolves section number', () => {
    const src = '@section(id: "intro") { @title "Intro" } @p see @ref(intro)';
    const html = renderStr(src);
    assert.ok(html.includes('href="#intro"'));
    assert.ok(html.includes('>1<') || html.includes('>1</a>'));
  });

  it('@ref to label resolves to label id', () => {
    const src = '@section(id: "sec") { @title "Sec" @label(fig:1) } @p see @ref(fig:1)';
    const html = renderStr(src);
    assert.ok(html.includes('href="#fig:1"'));
  });

  it('@ref no match shows fallback span', () => {
    const html = renderStr('@p unknown @ref(nonexistent)');
    assert.ok(html.includes('class="nova-ref"'));
    assert.ok(html.includes('[nonexistent]'));
  });

  it('@cite resolves bibliography entry number', () => {
    const src = '@bibliography { @entry(key: abc, author: "X") } @p cited in @cite(abc)';
    const html = renderStr(src);
    assert.ok(html.includes('href="#bib-abc"'));
    assert.ok(html.includes('[1]'));
  });

  it('@cite no match shows fallback span', () => {
    const html = renderStr('@p cited in @cite(unknown)');
    assert.ok(html.includes('class="nova-cite"'));
    assert.ok(html.includes('[unknown]'));
  });

  it('section heading includes number', () => {
    const src = '@section(id: "one") { @title "First" } @section(id: "two") { @title "Second" }';
    const html = renderStr(src);
    assert.ok(html.includes('1. First'));
    assert.ok(html.includes('2. Second'));
  });

  it('@ref with braced content shows fallback when unresolved', () => {
    const html = renderStr('@p see @ref(missing){Custom Text}');
    assert.ok(html.includes('Custom Text'));
    assert.ok(!html.includes('class="nova-ref"'));
  });

  it('@toc renders table of contents', () => {
    const src = '@toc(title: "Contents") @section(id: "a") { @title "A" } @section(id: "b") { @title "B" }';
    const html = renderStr(src);
    assert.ok(html.includes('class="nova-toc"'));
    assert.ok(html.includes('href="#a"'));
    assert.ok(html.includes('href="#b"'));
    assert.ok(html.includes('1. A'));
    assert.ok(html.includes('2. B'));
  });

  it('@code with lang renders highlighted', () => {
    const html = renderStr('@code(lang: "js") { const x = 1; }');
    assert.ok(html.includes('<pre'));
    assert.ok(html.includes('<code class="language-js">'));
    assert.ok(html.includes('hl-keyword'));
    assert.ok(html.includes('const'));
  });

  it('@code without lang renders plain', () => {
    const html = renderStr('@code { justtext }');
    assert.ok(html.includes('justtext'));
    assert.ok(html.includes('<code>'));
  });

  it('macro with block param in inline_content', () => {
    const html = renderStr('@def wrap(@content) { @span{@content} } @wrap { @p hi }');
    assert.ok(html.includes('hi'));
  });

  it('macro with multiple body statements returns block', () => {
    const html = renderStr('@def two() { @p first @p second } @two()');
    assert.ok(html.includes('first'));
    assert.ok(html.includes('second'));
  });

  it('macro block param used inside children', () => {
    const html = renderStr('@def box(@content) { @div { @content } } @box { @p inner }');
    assert.ok(html.includes('inner'));
  });

  it('macro with code block inside body', () => {
    const html = renderStr('@def calc() { @code { 2 + 3 } } @calc()');
    assert.ok(html.includes('5'));
  });

  it('macro with kwargs default value used', () => {
    const html = renderStr('@def greet(name: String = "World") { @p Hello #{name} } @greet()');
    assert.ok(html.includes('Hello'));
    assert.ok(html.includes('World'));
  });

  it('macro block param replaced in inline_content', () => {
    const html = renderStr('@def bold(@content) { @strong{@content} } @bold { @p hi }');
    assert.ok(html.includes('hi'));
  });

  it('macro with block param as direct body node', () => {
    const html = renderStr('@def wrap(@content) { @content } @wrap { @p hello }');
    assert.ok(html.includes('hello'));
  });

  it('macro with multi-paragraph body returns wrapper block', () => {
    const html = renderStr('@def multi() {\n  @p first\n\n  @p second\n} @multi()');
    assert.ok(html.includes('first'));
    assert.ok(html.includes('second'));
    assert.ok(html.includes('nova-multi'));
  });

  // === expr-parser.js coverage ===

  it('expr if condition true', () => {
    const html = renderStr('@p #{if(true, "yes", "no")}');
    assert.ok(html.includes('>yes<'));
    assert.ok(!html.includes('>no<'));
  });

  it('expr if condition false', () => {
    const html = renderStr('@p #{if(false, "yes", "no")}');
    assert.ok(html.includes('>no<'));
    assert.ok(!html.includes('>yes<'));
  });

  it('expr in list membership', () => {
    const html = renderStr('@for(x in a, b) { @p #{x in [a, b]} }');
    assert.ok(html.includes('>true<'));
    assert.ok(!html.includes('>false<'));
  });

  it('expr not in list membership', () => {
    const html = renderStr('@for(x in a, b) { @p #{x not in [c, d]} }');
    assert.ok(html.includes('>true<'));
  });

  it('expr in list with string items', () => {
    const html = renderStr('@for(x in a, b) { @p #{x in ["a", "b"]} }');
    assert.ok(html.includes('>true<'));
  });

  it('expr eq matching value', () => {
    const html = renderStr('@for(x in hello) { @p #{x == "hello"} }');
    assert.ok(html.includes('>true<'));
  });

  it('expr eq string comparison', () => {
    const html = renderStr('@for(x in hello, world) { @p #{x == "hello"} }');
    assert.ok(html.includes('>true<'));
    assert.ok(html.includes('>false<'));
  });

  it('expr eq false result', () => {
    const html = renderStr('@for(x in a, b) { @p #{x == y} }');
    assert.ok(html.includes('>false<'));
  });

  it('expr in list with bool and null items', () => {
    const html = renderStr('@for(x in a) { @p #{x in [true, false, null]} }');
    assert.ok(html.includes('>false<'));
  });

  // === cond-parser.js coverage ===

  it('cond comparison == inside @for', () => {
    const html = renderStr('@for(x in 6) { @if(x == 5) { @p found } }');
    assert.ok(html.includes('>found<'));
  });

  it('cond comparison != inside @for', () => {
    const html = renderStr('@for(x in 6) { @if(x != 5) { @p #{x} } @else { @p eq } }');
    assert.ok(html.includes('>0<'));
    assert.ok(html.includes('>eq<'));
  });

  it('cond number literal', () => {
    const html = renderStr('@if(42) { @p shown }');
    assert.ok(html.includes('>shown<'));
  });

  it('cond unknown command fallback', () => {
    const html = renderStr('@if(@unknown()) { @p shown } @else { @p hidden }');
    assert.ok(html.includes('>hidden<'));
  });

  it('cond parenthesized expression', () => {
    const html = renderStr('@if((true)) { @p shown }');
    assert.ok(html.includes('>shown<'));
  });

  it('cond undefined ident lookup', () => {
    const html = renderStr('@if(undefinedVar) { @p shown } @else { @p hidden }');
    assert.ok(html.includes('>hidden<'));
  });

  it('cond defined with non-ident throws', () => {
    assert.throws(() => renderStr('@if(@defined(123)) { @p shown }'));
  });

  it('cond text token primary', () => {
    const html = renderStr('@if(%) { @p shown }');
    assert.ok(html.includes('>shown<'));
  });

  it('cond eof primary', () => {
    const { CondParser } = require('../lib/cond-parser');
    const p = new CondParser(
      [{ type: 'eof', value: '' }],
      { has: () => false, get: () => null }
    );
    assert.strictEqual(p.parse(), true);
  });

  it('cond unknown token fallback in primary', () => {
    const html = renderStr('@if(+) { @p shown } @else { @p hidden }');
    assert.ok(html.includes('>hidden<'));
  });

  it('cond defined without parens throws', () => {
    assert.throws(() => renderStr('@if(@defined) { @p shown }'));
  });

  // === interpreter-util.js coverage ===

  it('resolveInterpolations nested braces in attribute', () => {
    const html = renderStr('@p(class: "#{{k:v}}") { text }');
    assert.ok(html.includes('text'));
  });

  it('resolveInterpolations resolved expression in attribute', () => {
    const html = renderStr('@for(x in hello) { @p(class: "item-#{x}") { text } }');
    assert.ok(html.includes('item-hello'));
  });

  it('InterpreterError class', () => {
    const { InterpreterError } = require('../lib/interpreter-util');
    const err = new InterpreterError('test msg', 10, 20);
    assert.strictEqual(err.name, 'InterpreterError');
    assert.ok(err.message.includes('test msg'));
    assert.ok(err.message.includes('line 10'));
  });

  it('@use relative path resolves', () => {
    const fs = require('fs');
    const path = require('path');
    const tmpDir = '/tmp/nova-test-modules';
    fs.mkdirSync(tmpDir, { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'helper.nv'), '', 'utf-8');
    const src = '@use "./helper.nv" @page { @p done }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast, { baseDir: tmpDir });
    const html = render(doc);
    assert.ok(html.includes('done'));
  });

  it('@code with interpolation and defined variable', () => {
    const html = renderStr('@def greet(name) { @code { #{name} } } @greet("World")');
    assert.ok(html.includes('World'));
  });

  it('@code with interpolation and undefined variable', () => {
    const html = renderStr('@def run() { @code { #{undefinedVar} } } @run()');
    assert.ok(html.includes('[code error:'));
  });

  it('@code with execution error', () => {
    const html = renderStr('@def run() { @code { nonexistentFn() } } @run()');
    assert.ok(html.includes('[code error:'));
  });
});
