// @ts-check
const fs = require("fs");
const path = require("path");
const { NodeTag } = require("./types");
const { DEFAULT_STYLES, MATHJAX_SCRIPT, escape } = require("./render-util");
const { OutputBuffer } = require("./render-output");
const { renderNode } = require("./render-blocks");
const { renderInlineList } = require("./render-inline");

const DEFAULT_TEMPLATE = `\
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{{title}}</title>
<style>{{styles}}</style>
{{mathjax}}
</head>
<body>
<div class="nova-document">
{{content}}
</div>
</body>
</html>`;

/**
 * @param {{ tag: string, data: { meta?: { title?: string }, children?: any[], footnotes?: Array<{number:string,content:any[]}> } }} doc
 * @param {{ css?: string, template?: string }} [options]
 * @returns {string}
 */
function render(doc, options = {}) {
  let title = "Nova Document";
  if (doc.tag === NodeTag.document) {
    if (doc.data.meta.title) title = doc.data.meta.title;
  }

  let customCSS = "";
  if (options.css) {
    try { customCSS = fs.readFileSync(path.resolve(options.css), "utf-8"); }
    catch (e) { customCSS = `/* error loading ${options.css}: ${e.message} */`; }
  }
  const styles = DEFAULT_STYLES + "\n" + customCSS;

  let content = "";
  if (doc.tag === NodeTag.document) {
    const out = new OutputBuffer();
    const meta = doc.data.meta;
    if (Object.keys(meta).length > 0) {
      out.indent(1);
      out.line('<div class="nova-meta">');
      for (const [k, v] of Object.entries(meta)) {
        out.indent(2);
        out.push(`<span class="nova-meta-key">${escape(k)}</span>: <span class="nova-meta-val">${escape(v)}</span>`);
        out.line("");
      }
      out.indent(1);
      out.line("</div>");
    }
    for (const child of doc.data.children) {
      renderNode(child, 1, out);
    }
    if (doc.data.footnotes && doc.data.footnotes.length > 0) {
      out.indent(1);
      out.line('<hr class="footnotes-sep">');
      out.indent(1);
      out.line('<div class="footnotes">');
      out.indent(2);
      out.line('<h2>Notes</h2>');
      out.indent(2);
      out.line('<ol>');
      for (const fn of doc.data.footnotes) {
        out.indent(3);
        out.push(`<li id="fn-${fn.number}">`);
        renderInlineList(fn.content, out);
        out.push(` <a href="#fnref-${fn.number}" class="fn-back">&#8617;</a>`);
        out.line("</li>");
      }
      out.indent(2);
      out.line("</ol>");
      out.indent(1);
      out.line("</div>");
    }
    content = out.join();
  }

  let templ = DEFAULT_TEMPLATE;
  if (options.template) {
    try { templ = fs.readFileSync(path.resolve(options.template), "utf-8"); }
    catch (e) { templ = `<!-- error loading ${options.template}: ${e.message} -->\n` + DEFAULT_TEMPLATE; }
  }

  return templ
    .replace("{{title}}", escape(title))
    .replace("{{styles}}", styles)
    .replace("{{mathjax}}", MATHJAX_SCRIPT)
    .replace("{{content}}", content);
}

module.exports = { render };
