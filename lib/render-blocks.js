// @ts-check
const { NodeTag } = require("./types");
const { escape, attrsToHtml } = require("./render-util");
const { renderInline, renderInlineList, renderChildrenInline, collectText } = require("./render-inline");
const { renderTable } = require("./render-table");
const { renderSchema, renderService, renderBiblioEntry } = require("./render-decl");
const { highlight } = require("./highlight");

function renderContainerBlock(block, indent, out) {
  for (const child of block.children) renderNode(child, indent, out);
}

function renderTitleBlock(block, indent, out) {
  out.indent(indent);
  out.push('<h1 class="nova-title">');
  renderInlineList(block.inline_content, out);
  out.line("</h1>");
}

function renderAbstractBlock(block, indent, out) {
  out.indent(indent);
  out.line('<blockquote class="abstract">');
  out.indent(indent + 1);
  out.line("<strong>Abstract</strong>");
  for (const child of block.children) renderNode(child, indent + 1, out);
  out.indent(indent);
  out.line("</blockquote>");
}

function renderSectionBlock(block, indent, out) {
  const level = block.name === "chapter" ? 2 : 3;
  const tag = `h${level}`;
  let titleText = "";
  for (const child of block.children) {
    if (child.tag === NodeTag.block && child.data.name === "title") {
      titleText = collectText(child.data.inline_content);
    }
  }
  out.indent(indent);
  out.push(`<${tag}`);
  if (block.attrs.id) out.push(` id="${escape(block.attrs.id)}"`);
  out.push(">");
  out.line("");
  if (titleText) {
    out.indent(indent + 1);
    if (block.attrs["section-number"]) {
      out.push(escape(block.attrs["section-number"]) + ". ");
    }
    out.push(escape(titleText));
    out.line("");
  }
  out.indent(indent);
  out.push(`</${tag}>`);
  out.line("");
  for (const child of block.children) {
    if (child.tag === NodeTag.block && child.data.name === "title") continue;
    renderNode(child, indent, out);
  }
}

function renderPBlock(block, indent, out) {
  out.indent(indent);
  out.push(`<p${attrsToHtml(block.attrs)}>`);
  renderInlineList(block.inline_content, out);
  renderChildrenInline(block.children, out);
  out.line("</p>");
}

function renderDivBlock(block, indent, out) {
  out.indent(indent);
  out.push(`<div${attrsToHtml(block.attrs)}>`);
  out.line("");
  for (const child of block.children) renderNode(child, indent + 1, out);
  out.indent(indent);
  out.line("</div>");
}

function renderMetaBlock(block, indent, out) {
  out.indent(indent);
  out.line('<div class="nova-meta">');
  for (const [k, v] of Object.entries(block.attrs)) {
    out.indent(indent + 1);
    out.push(`<span class="nova-meta-key">${escape(k)}</span>: <span class="nova-meta-val">${escape(v)}</span>`);
    out.line("");
  }
  out.indent(indent);
  out.line("</div>");
}

function renderConfigBlock(block, indent, out) {
  out.indent(indent);
  out.line('<dl class="nova-config">');
  for (const [k, v] of Object.entries(block.attrs)) {
    out.indent(indent + 1);
    out.push(`<dt>${escape(k)}</dt>`);
    out.line("");
    out.indent(indent + 1);
    out.push(`<dd>${escape(v)}</dd>`);
    out.line("");
  }
  out.indent(indent);
  out.line("</dl>");
}

function renderNoteBlock(block, indent, out) {
  out.indent(indent);
  out.push(`<blockquote class="${block.name}">`);
  out.line("");
  for (const child of block.children) renderNode(child, indent + 1, out);
  out.indent(indent);
  out.line("</blockquote>");
}

function renderFormatBlock(block, indent, out) {
  out.indent(indent);
  out.push(`<${block.name}${attrsToHtml(block.attrs)}>`);
  renderInlineList(block.inline_content, out);
  for (const child of block.children) renderNode(child, indent, out);
  out.push(`</${block.name}>`);
  out.line("");
}

function renderBibliographyBlock(block, indent, out) {
  out.indent(indent);
  out.line("<hr>");
  out.indent(indent);
  out.line("<h2>References</h2>");
  for (const child of block.children) {
    if (child.tag === NodeTag.biblio_entry) renderBiblioEntry(child.data, out);
  }
}

function renderEquationBlock(block, indent, out) {
  let mathText = "";
  for (const c of block.inline_content) {
    if (c.tag === NodeTag.text) mathText += c.data.value;
  }
  for (const c of block.children) {
    if (c.tag === NodeTag.text) mathText += c.data.value;
  }
  out.indent(indent);
  out.push(`<div class="math-display">\\[${escape(mathText)}\\]</div>`);
  out.line("");
}

function renderImageBlock(block, indent, out) {
  out.indent(indent);
  out.push(`<img${attrsToHtml(block.attrs)}>`);
  out.line("");
}

function renderCodeBlock(block, indent, out) {
  let codeText = "";
  for (const c of block.inline_content) {
    if (c.tag === "text") codeText += c.data.value;
  }
  for (const c of block.children) {
    if (c.tag === "text") codeText += c.data.value;
  }
  const lang = block.attrs.lang || "";
  const highlighted = lang ? highlight(codeText, lang) : escape(codeText);
  out.indent(indent);
  out.push(`<pre${attrsToHtml(block.attrs)}>`);
  if (lang) out.push(`<code class="language-${escape(lang)}">`);
  else out.push("<code>");
  out.line("");
  out.indent(indent + 1);
  out.push(highlighted);
  out.line("");
  out.indent(indent);
  out.line("</code></pre>");
}

function renderTocBlock(block, indent, out) {
  out.indent(indent);
  out.line('<nav class="nova-toc">');
  if (block.attrs.title) {
    out.indent(indent + 1);
    out.push(`<h2>${escape(block.attrs.title)}</h2>`);
    out.line("");
  }
  renderTocLevel(block.toc_entries || [], indent + 1, out);
  out.indent(indent);
  out.line("</nav>");
}

function renderTocLevel(entries, indent, out) {
  if (!entries || entries.length === 0) return;
  out.indent(indent);
  out.line("<ol>");
  for (const entry of entries) {
    out.indent(indent + 1);
    out.push("<li>");
    if (entry.id) {
      let display = "";
      if (entry.number) display = entry.number + ". ";
      display += entry.title || entry.id;
      out.push(`<a href="#${escape(entry.id)}">${escape(display)}</a>`);
    } else {
      out.push(escape(entry.title || ""));
    }
    out.line("</li>");
    renderTocLevel(entry.children, indent + 1, out);
  }
  out.indent(indent);
  out.line("</ol>");
}

const BLOCK_RENDERERS = {
  page: renderContainerBlock,
  header: renderContainerBlock,
  body: renderContainerBlock,
  title: renderTitleBlock,
  abstract: renderAbstractBlock,
  chapter: renderSectionBlock,
  section: renderSectionBlock,
  p: renderPBlock,
  para: renderPBlock,
  div: renderDivBlock,
  meta: renderMetaBlock,
  config: renderConfigBlock,
  note: renderNoteBlock,
  warn: renderNoteBlock,
  strong: renderFormatBlock,
  em: renderFormatBlock,
  code: renderCodeBlock,
  span: renderFormatBlock,
  bibliography: renderBibliographyBlock,
  equation: renderEquationBlock,
  img: renderImageBlock,
  image: renderImageBlock,
  toc: renderTocBlock,
};

function renderNode(node, indent, out) {
  switch (node.tag) {
    case NodeTag.block:
      renderBlock(node.data, indent, out);
      break;
    case NodeTag.inline_block: {
      const html = renderInline(node.data);
      out.push(html);
      break;
    }
    case NodeTag.text:
      out.push(escape(node.data.value));
      break;
    case NodeTag.math_inline:
      out.indent(indent);
      out.push(`<span class="math">\\(${escape(node.data.source)}\\)</span>`);
      break;
    case NodeTag.math_display:
      out.indent(indent);
      out.push(`<div class="math-display">\\[${escape(node.data.source)}\\]</div>`);
      break;
    case NodeTag.interpolation:
      out.push(`<code>#{${escape(node.data.expression)}}</code>`);
      break;
    case NodeTag.list_block:
      renderList(node.data, indent, out);
      break;
    case NodeTag.table_block:
      renderTable(node.data, indent, out);
      break;
    case NodeTag.schema_def:
      renderSchema(node.data, out);
      break;
    case NodeTag.service_def:
      renderService(node.data, out);
      break;
    case NodeTag.biblio_entry:
      renderBiblioEntry(node.data, out);
      break;
    case NodeTag.if_block:
      for (const c of node.data.then_body) renderNode(c, indent, out);
      break;
    case NodeTag.for_block:
      for (const c of node.data.body) renderNode(c, indent, out);
      break;
    case NodeTag.document:
      for (const c of node.data.children) renderNode(c, indent, out);
      break;
    case NodeTag.macro_def:
    case NodeTag.meta_block:
      renderMetaBlock({ name: "meta", attrs: node.data.pairs || {} }, indent, out);
      break;
  }
}

function renderBlock(block, indent, out) {
  const renderer = BLOCK_RENDERERS[block.name];
  if (renderer) {
    renderer(block, indent, out);
    return;
  }
  out.indent(indent);
  out.push(`<div${attrsToHtml({ class: `nova-${block.name}`, ...block.attrs })}>`);
  out.line("");
  renderInlineList(block.inline_content, out);
  for (const child of block.children) renderNode(child, indent + 1, out);
  out.indent(indent);
  out.line("</div>");
}

function renderList(list, indent, out) {
  const tag = list.ordered ? "ol" : "ul";
  out.indent(indent);
  out.push(`<${tag}>`);
  out.line("");
  for (const item of list.items) {
    out.indent(indent + 1);
    out.line("<li>");
    if (item.tag === NodeTag.block) {
      for (const child of item.data.children) renderNode(child, indent + 2, out);
      renderInlineList(item.data.inline_content, out);
    } else {
      renderNode(item, indent + 2, out);
    }
    out.indent(indent + 1);
    out.line("</li>");
  }
  out.indent(indent);
  out.push(`</${tag}>`);
  out.line("");
}

module.exports = { renderNode, renderBlock, renderList };
