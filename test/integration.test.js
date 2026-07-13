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

  it('render latex abstract block', () => {
    const src = '@abstract { @p summary }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\begin{abstract}"));
    assert.ok(tex.includes("\\textbf{Abstract}"));
    assert.ok(tex.includes("\\end{abstract}"));
    assert.ok(tex.includes("summary"));
  });

  it('render latex label', () => {
    const src = '@p text @label(fig:1)';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\label{fig:1}"));
  });

  it('render latex img with attributes', () => {
    const src = '@img(src: "pic.png" width: "0.5\\\\textwidth" height: "3cm" alt: "caption")';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\includegraphics[width=0.5\\textwidth,height=3cm]{pic.png}"));
    assert.ok(tex.includes("caption"));
  });

  it('render latex img without attributes', () => {
    const src = '@img(src: "pic.png")';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\includegraphics{pic.png}"));
  });

  it('render latex toc', () => {
    const src = '@toc';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\tableofcontents"));
  });

  it('render latex bibliography', () => {
    const src = '@bibliography { @entry(key: "k" author: "A" title: "T" year: "2024") }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\begin{thebibliography}"));
    assert.ok(tex.includes("\\bibitem{k}"));
    assert.ok(tex.includes("\\textit{T}"));
    assert.ok(tex.includes("A"));
    assert.ok(tex.includes("2024"));
    assert.ok(tex.includes("\\end{thebibliography}"));
  });

  it('render latex meta and config as comments', () => {
    const src = '@meta { key: val } @config { opt: 1 }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("% meta:"));
    assert.ok(tex.includes("% config:"));
  });

  it('render latex strong em span block-level', () => {
    const src = '@p @strong{bold} @em{italic} @span{text}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\textbf{bold}"));
    assert.ok(tex.includes("\\emph{italic}"));
    assert.ok(tex.includes("text"));
  });

  it('render latex table with headers', () => {
    const src = '@table { @header{a|b|c} @row{1|2|3} }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\begin{longtable}"));
    assert.ok(tex.includes("a & b & c"));
    assert.ok(tex.includes("\\hline"));
    assert.ok(tex.includes("1 & 2 & 3"));
  });

  it('render latex for loop', () => {
    const src = '@for(i in 3) { @p item-#{i} }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("item-0"));
    assert.ok(tex.includes("item-1"));
    assert.ok(tex.includes("item-2"));
  });

  it('render latex page header body div', () => {
    const src = '@page { @header { @p hdr } @body { @p main } @div { @p inner } }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("hdr"));
    assert.ok(tex.includes("main"));
    assert.ok(tex.includes("inner"));
  });

  it('render latex ref unresolved fallback', () => {
    const src = '@p @ref(key: "missing"){fallback}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("fallback"));
  });

  it('render latex cite unresolved fallback', () => {
    const src = '@p @cite(missing)';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("[missing]"));
  });

  it('render latex a with href', () => {
    const src = '@p click @a(href: "https://x.com"){link} now';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\href{https://x.com}{link}"));
  });

  it('render latex code with interpolation and inline_block', () => {
    const src = '@code{const #{x} = #{y};}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\begin{lstlisting}"));
  });

  it('render latex special chars escaped', () => {
    const src = '@p 100% of 10 &tag _tilde~ hat^ text';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\%"));
    assert.ok(tex.includes("\\&"));
    assert.ok(tex.includes("\\_"));
    assert.ok(tex.includes("\\textasciitilde{}"));
    assert.ok(tex.includes("\\textasciicircum{}"));
  });

  it('render latex interpolation in paragraph', () => {
    const src = '@p value is #{42}';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("42"));
  });

  it('render latex abstract with inline formatting', () => {
    const src = '@abstract { @p @em{note} }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\emph{note}"));
  });

  it('render latex section title with math', () => {
    const src = '@section { @title Formula $E=mc^2$More @p body }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("$E=mc^2$"));
  });

  it('render latex section title with interpolation', () => {
    const src = '@section { @title "Value #{unknownVar}" @p body }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("unknownVar"));
  });

  it('render latex block-level a with children', () => {
    const src = '@a(href: "https://x.com") { @p Click @strong{now} }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\href{https://x.com}"));
    assert.ok(tex.includes("Click"));
    assert.ok(tex.includes("\\textbf"));
  });

  it('render latex block-level a with children', () => {
    const src = '@a(href: "https://x.com") { @p Click @strong{now} }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\href{https://x.com}"));
    assert.ok(tex.includes("Click"));
    assert.ok(tex.includes("\\textbf"));
  });

  it('render latex default unknown block', () => {
    const src = '@unknown { @p fallthrough }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("fallthrough"));
  });

  it('render latex list item with block tag', () => {
    const src = '- @div { @p nested }\n- plain';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes("\\begin{itemize}"));
    assert.ok(tex.includes("nested"));
  });

  it('render html code block with complex children', () => {
    const src = '@code { fn(@{x}) }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const html = render(doc);
    assert.ok(html.includes('fn'));
  });

  it('render html default unknown block', () => {
    const src = '@custom { @p text }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const html = render(doc);
    assert.ok(html.includes('nova-custom'));
  });

  it('render latex standalone math at document level', () => {
    const src = '$x$ $$y$$';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes('$x$'));
    assert.ok(tex.includes('\\[y\\]'));
  });

  it('render latex block-level strong em span', () => {
    const src = '@strong { @p bold text } @em { @p italic text } @span { @p plain text }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes('\\textbf{bold text}'));
    assert.ok(tex.includes('\\emph{italic text}'));
    assert.ok(tex.includes('\\text{plain text}'));
  });

  it('render latex paragraph with braced text children', () => {
    const src = '@p text @em{hi} { "child" }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes('text'));
    assert.ok(tex.includes('\\emph{hi}'));
    assert.ok(tex.includes('child'));
  });

  it('render latex for loop with text output', () => {
    const src = '@for(x in 42) { #{x} }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes('42'));
  });

  it('render latex top-level label', () => {
    const src = '@label(fig:main)';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes('\\label{fig:main}'));
  });

  it('render latex section title with display math', () => {
    const src = '@section { @title Title $$display$$ end @p body }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes('\\[display\\]'));
  });

  it('render html standalone math at document level', () => {
    const src = '$x$ $$y$$';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const html = render(doc);
    assert.ok(html.includes('class="math"'));
    assert.ok(html.includes('class="math-display"'));
    assert.ok(html.includes('x'));
    assert.ok(html.includes('y'));
  });

  it('render html for loop with interpolation output', () => {
    const src = '@for(x in 99) { #{x} }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const html = render(doc);
    assert.ok(html.includes('99'));
  });

  it('render latex cite resolved', () => {
    const src = '@bibliography { @entry(key: knuth, author: "Knuth") } @p see @cite(knuth)';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const tex = renderLatex(doc);
    assert.ok(tex.includes('\\cite{knuth}'));
  });

  it('render html meta block inside container', () => {
    const src = '@div { @meta { key: val } }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const html = render(doc);
    assert.ok(html.includes('nova-meta'));
    assert.ok(html.includes('key'));
    assert.ok(html.includes('val'));
  });

  it('render html paragraph with braced text children', () => {
    const src = '@p text @em{hi} { "child" }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const html = render(doc);
    assert.ok(html.includes('text'));
    assert.ok(html.includes('<em>hi</em>'));
    assert.ok(html.includes('child'));
  });

  it('render html toc entry without id', () => {
    const src = '@toc\n@section { @title "No ID" @p body }';
    const tokens = tokenize(src);
    const ast = parse(tokens, src);
    const doc = interpret(ast);
    const html = render(doc);
    assert.ok(html.includes('No ID'));
  });
});
