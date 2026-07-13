const { describe, it } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { tokenize } = require("../lib/lexer");
const { parse } = require("../lib/parser");
const { interpret } = require("../lib/interpreter");
const { render } = require("../lib/renderer");
const { renderLatex } = require("../lib/render-latex");

describe("Integration", () => {
  const examplesDir = path.join(__dirname, "..", "examples");

  const renderFile = (name) => {
    const src = fs.readFileSync(path.join(examplesDir, name), "utf-8");
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast, { baseDir: examplesDir });
    return render(doc);
  };

  it('render sample.nv', () => {
    const html = renderFile('sample.nv');
    assert.ok(html.includes("<!DOCTYPE html>"));
  });

  it('render flow.nv', () => {
    const html = renderFile('flow.nv');
    assert.ok(html.includes("<!DOCTYPE html>"));
  });

  it('render builtins.nv', () => {
    const html = renderFile('builtins.nv');
    assert.ok(html.includes("<!DOCTYPE html>"));
  });

  it('render all.nv', () => {
    const html = renderFile('all.nv');
    assert.ok(html.includes("<!DOCTYPE html>"));
    assert.ok(html.includes("完全测试"));
  });

  it('render macros.nv', () => {
    const html = renderFile('macros.nv');
    assert.ok(html.includes("<!DOCTYPE html>"));
  });

  it('render schemas.nv', () => {
    const html = renderFile('schemas.nv');
    assert.ok(html.includes("<!DOCTYPE html>"));
    assert.ok(html.includes('class="nova-schema"'));
  });

  it('render tables.nv', () => {
    const html = renderFile('tables.nv');
    assert.ok(html.includes("<!DOCTYPE html>"));
    assert.ok(html.includes("<table>"));
  });

  it('render refs.nv', () => {
    const html = renderFile('refs.nv');
    assert.ok(html.includes("<!DOCTYPE html>"));
    assert.ok(html.includes('href="#sec:introduction"'));
    assert.ok(html.includes('href="#bib-nova2026"'));
    assert.ok(html.includes('1. '));
  });

  it('render edge.nv', () => {
    const html = renderFile('edge.nv');
    assert.ok(html.includes("<!DOCTYPE html>"));
    assert.ok(html.includes("边界情况"));
  });

  it('render basics.nv', () => {
    const html = renderFile('basics.nv');
    assert.ok(html.includes("<!DOCTYPE html>"));
    assert.ok(html.includes("基础语法"));
  });

  it('render blocks.nv', () => {
    const html = renderFile('blocks.nv');
    assert.ok(html.includes("<!DOCTYPE html>"));
    assert.ok(html.includes("块与嵌套"));
  });

  it('render with custom CSS injects styles', () => {
    const src = '@p hello';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const html = render(doc, { css: "/dev/null" });
    assert.ok(html.includes("</style>"));
  });

  it('render with custom template replaces placeholders', () => {
    const src = '@p hello';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const html = render(doc, { template: "/nonexistent-template-file" });
    assert.ok(html.includes("error loading"));
  });

  it('render @footnote generates superscript and footnotes section', () => {
    const src = '@p Here is a footnote@footnote{the footnote body.} and more text.';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const html = render(doc);
    assert.ok(html.includes('<sup><a id="fnref-1" href="#fn-1">1</a></sup>'));
    assert.ok(html.includes('<li id="fn-1">'));
    assert.ok(html.includes('the footnote body'));
    assert.ok(html.includes('class="footnotes"'));
    assert.ok(html.includes('class="fn-back"'));
  });

  it('render multiple @footnotes with sequential numbering', () => {
    const src = '@p First note@footnote{first body.} Second@footnote{second body.}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const html = render(doc);
    assert.ok(html.includes('id="fnref-1" href="#fn-1">1</a>'));
    assert.ok(html.includes('id="fnref-2" href="#fn-2">2</a>'));
    assert.ok(html.includes('<li id="fn-1">'));
    assert.ok(html.includes('<li id="fn-2">'));
    assert.ok(html.includes('first body'));
    assert.ok(html.includes('second body'));
  });

  it('render latex basic document structure', () => {
    const src = '@meta { title: "Test Doc" } @p Hello world';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\documentclass{article}"));
    assert.ok(tex.includes("\\begin{document}"));
    assert.ok(tex.includes("\\end{document}"));
    assert.ok(tex.includes("\\title{Test Doc}"));
    assert.ok(tex.includes("Hello world"));
  });

  it('render latex sections and formatting', () => {
    const src = `@section {
  @title Intro
  @p @em{emph} and @strong{bold}
}`;
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\subsection{"));
    assert.ok(tex.includes("\\emph{emph}"));
    assert.ok(tex.includes("\\textbf{bold}"));
  });

  it('render latex math and code', () => {
    const src = '@p Inline $E=mc^2$ $$display$$ @code{print("hi")}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("$E=mc^2$"));
    assert.ok(tex.includes("\\[display\\]"));
    assert.ok(tex.includes("\\texttt{print"));
  });

  it('render latex lists', () => {
    const src = `@ul {
  - one
  - two
}`;
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\begin{itemize}"));
    assert.ok(tex.includes("\\end{itemize}"));
    assert.ok(tex.includes("\\item one"));
    assert.ok(tex.includes("\\item two"));
  });

  it('render latex footnotes', () => {
    const src = '@p text@footnote{fn body}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\footnote{fn body}"));
    assert.ok(!tex.includes("\\footnotetext"));
  });

  it('render latex ref and cite', () => {
    const src = '@p @ref(id: "intro"){see intro} and @cite(key: "k")';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("see intro"));
  });

  it('render latex tables', () => {
    const src = '@table { @row{a|b} @row{c|d} }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\begin{longtable}"));
    assert.ok(tex.includes("a & b"));
  });

  it('render latex code with language', () => {
    const src = '@code(lang: "js"){const x = 1;}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\begin{lstlisting}[language=js]"));
    assert.ok(tex.includes("const x = 1;"));
    assert.ok(tex.includes("\\end{lstlisting}"));
  });

  it('render latex note and warn', () => {
    const src = '@note { @p note text } @warn { @p warn text }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\textbf{Note:}"));
    assert.ok(tex.includes("\\textbf{Warning:}"));
    assert.ok(tex.includes("\\begin{quote}"));
  });

  it('render latex title block', () => {
    const src = '@title "Standalone Title"';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\section*{Standalone Title}"));
  });

  it('render latex custom preamble from meta', () => {
    const src = '@meta { title: "X" latex_preamble: "\\\\usepackage{chemfig}" } @p body';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\usepackage{chemfig}"));
  });

  it('render latex equation', () => {
    const src = '@equation { E = mc^2 }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\begin{equation}"));
    assert.ok(tex.includes("E = mc^2"));
    assert.ok(tex.includes("\\end{equation}"));
  });

  it('render latex if block', () => {
    const src = '@p before @if(true){@p shown} @if(false){@p hidden} @p after';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("before"));
    assert.ok(tex.includes("shown"));
    assert.ok(!tex.includes("hidden"));
    assert.ok(tex.includes("after"));
  });

  it('custom template with all placeholders renders correctly', () => {
    const src = '@meta { title: "Test" } @p content';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tpl = '<html><head><title>{{title}}</title><style>{{styles}}</style></head><body>{{content}}{{mathjax}}</body></html>';
    const tmpFile = "/tmp/nova-test-template.html";
    fs.writeFileSync(tmpFile, tpl, "utf-8");
    const html = render(doc, { template: tmpFile });
    fs.unlinkSync(tmpFile);
    assert.ok(html.includes("<title>Test</title>"));
    assert.ok(html.includes("content"));
  });
});
