// @ts-check
const { NodeTag } = require("./types");
const { OutputBuffer } = require("./render-output");

const ESCAPE_MAP = {
  "\\": "\\textbackslash{}",
  "{": "\\{",
  "}": "\\}",
  "$": "\\$",
  "%": "\\%",
  "&": "\\&",
  "#": "\\#",
  "_": "\\_",
  "~": "\\textasciitilde{}",
  "^": "\\textasciicircum{}",
};

function latexEscape(s) {
  return String(s).replace(/[\\{}$%&#_~^]/g, (ch) => ESCAPE_MAP[ch] || ch);
}

const LATEX_PREAMBLE = `\
\\documentclass{article}
\\usepackage[utf8]{inputenc}
\\usepackage{amsmath,amssymb}
\\usepackage{hyperref}
\\usepackage{listings}
\\usepackage{graphicx}
\\usepackage{xcolor}
\\usepackage{longtable}

\\lstset{basicstyle=\\ttfamily\\small,breaklines=true,frame=single,backgroundcolor=\\color{gray!5}}
\\hypersetup{colorlinks=true,linkcolor=blue,citecolor=blue,urlcolor=blue}

`;

function renderLatexInlineList(nodes, out) {
  for (const node of nodes) {
    switch (node.tag) {
      case NodeTag.text:
        out.push(latexEscape(node.data.value));
        break;
      case NodeTag.inline_block:
        out.push(renderLatexInline(node.data));
        break;
      case NodeTag.math_inline:
        out.push(`$${node.data.source}$`);
        break;
      case NodeTag.math_display:
        out.push(`\n\\[${node.data.source}\\]\n`);
        break;
      case NodeTag.interpolation:
        out.push(latexEscape(node.data.expression));
        break;
    }
  }
}

function renderLatexInlineListText(nodes) {
  let buf = "";
  for (const node of nodes) {
    switch (node.tag) {
      case NodeTag.text:
        buf += latexEscape(node.data.value);
        break;
      case NodeTag.inline_block:
        buf += renderLatexInline(node.data);
        break;
      case NodeTag.math_inline:
        buf += `$${node.data.source}$`;
        break;
      case NodeTag.math_display:
        buf += `\\[${node.data.source}\\]`;
        break;
      case NodeTag.interpolation:
        buf += latexEscape(node.data.expression);
        break;
    }
  }
  return buf;
}

function renderLatexInline(inl) {
  const name = inl.name;
  const content = renderLatexInlineListText(inl.content);
  const attrs = inl.attrs;

  switch (name) {
    case "em":
      return `\\emph{${content}}`;
    case "strong":
      return `\\textbf{${content}}`;
    case "code":
      return `\\texttt{${content}}`;
    case "a": {
      const url = attrs.href || attrs.url || "";
      if (url) return `\\href{${url}}{${content}}`;
      return content;
    }
    case "ref": {
      const key = attrs.key || attrs.id || "";
      if (attrs.resolved) return `\\ref{${latexEscape(key)}}`;
      if (content) return content;
      return `[${latexEscape(key)}]`;
    }
    case "cite": {
      const key = attrs.key || "";
      if (attrs.resolved) return `\\cite{${latexEscape(key)}}`;
      return `[${latexEscape(key)}]`;
    }
    case "label": {
      const id = attrs.id || attrs.key || content || "";
      return `\\label{${latexEscape(id)}}`;
    }
    case "footnote": {
      return `\\footnote{${content}}`;
    }
    default:
      return content;
  }
}

function renderLatexBlock(block, out) {
  const name = block.name;

  switch (name) {
    case "page":
    case "header":
    case "body":
    case "div":
      for (const child of block.children) renderLatexNode(child, out);
      break;

    case "title": {
      const buf = new OutputBuffer();
      renderLatexInlineList(block.inline_content, buf);
      const text = buf.join().trim();
      if (text) out.emit(`\\section*{${text}}`);
      break;
    }

    case "abstract": {
      out.line("\\begin{abstract}");
      out.emit("\\textbf{Abstract}");
      for (const child of block.children) renderLatexNode(child, out);
      out.line("\\end{abstract}");
      break;
    }

    case "chapter":
    case "section": {
      const level = name === "chapter" ? "section" : "subsection";
      let title = "";
      for (const child of block.children) {
        if (child.tag === NodeTag.block && child.data.name === "title") {
          title = renderLatexInlineListText(child.data.inline_content);
        }
      }
      out.line(`\\${level}{${title}}`);
      for (const child of block.children) {
        if (child.tag === NodeTag.block && child.data.name === "title") continue;
        renderLatexNode(child, out);
      }
      break;
    }

    case "p":
    case "para": {
      const buf = new OutputBuffer();
      renderLatexInlineList(block.inline_content, buf);
      for (const child of block.children) {
        if (child.tag === NodeTag.text) buf.push(latexEscape(child.data.value));
      }
      const text = buf.join().trim();
      if (text) {
        out.emit("");
        out.emit(text);
        out.emit("");
      }
      break;
    }

    case "note":
      out.line("\\begin{quote}");
      out.emit("\\textbf{Note:} ");
      for (const child of block.children) renderLatexNode(child, out);
      out.line("\\end{quote}");
      break;
    case "warn":
      out.line("\\begin{quote}");
      out.emit("\\textbf{Warning:} ");
      for (const child of block.children) renderLatexNode(child, out);
      out.line("\\end{quote}");
      break;

    case "code": {
      let codeText = "";
      const collectCode = (nodes) => {
        for (const c of nodes) {
          if (c.tag === NodeTag.text) codeText += c.data.value;
          else if (c.tag === NodeTag.interpolation) codeText += `#{${c.data.expression}}`;
          else if (c.tag === NodeTag.inline_block) codeText += renderLatexInlineListText(c.data.content);
        }
      };
      collectCode(block.inline_content);
      collectCode(block.children);
      const lang = block.attrs.lang || "";
      if (lang) {
        out.line(`\\begin{lstlisting}[language=${latexEscape(lang)}]`);
      } else {
        out.line("\\begin{lstlisting}");
      }
      out.emit(codeText);
      out.line("\\end{lstlisting}");
      break;
    }

    case "equation": {
      let mathText = "";
      for (const c of block.inline_content) {
        if (c.tag === NodeTag.text) mathText += c.data.value;
      }
      for (const c of block.children) {
        if (c.tag === NodeTag.text) mathText += c.data.value;
      }
      mathText = mathText.replace(/%/g, "\\%");
      out.line(`\\begin{equation}`);
      out.emit(mathText);
      out.line(`\\end{equation}`);
      break;
    }

    case "img":
    case "image": {
      const src = block.attrs.src || "";
      let opts = "";
      if (block.attrs.width) opts += `,width=${block.attrs.width}`;
      if (block.attrs.height) opts += `,height=${block.attrs.height}`;
      const optStr = opts ? `[${opts.slice(1)}]` : "";
      out.line(`\\includegraphics${optStr}{${latexEscape(src)}}`);
      if (block.attrs.alt) {
        out.emit(latexEscape(block.attrs.alt));
      }
      break;
    }

    case "toc":
      out.line("\\tableofcontents");
      break;

    case "bibliography":
      out.line("\\begin{thebibliography}{99}");
      for (const child of block.children) {
        if (child.tag === NodeTag.biblio_entry) {
          renderLatexBiblioEntry(child.data, out);
        }
      }
      out.line("\\end{thebibliography}");
      break;

    case "meta":
      out.emit(`% meta: ${Object.entries(block.attrs).map(([k, v]) => `${k}=${v}`).join(", ")}`);
      break;
    case "config":
      out.emit(`% config: ${Object.entries(block.attrs).map(([k, v]) => `${k}=${v}`).join(", ")}`);
      break;

    case "a": {
      const url = block.attrs.href || block.attrs.url || "";
      const buf = new OutputBuffer();
      renderLatexInlineList(block.inline_content, buf);
      for (const child of block.children) {
        if (child.tag === NodeTag.text) buf.push(latexEscape(child.data.value));
        else renderLatexNode(child, buf);
      }
      const text = buf.join().trim();
      if (url && text) {
        out.push(`\\href{${url}}{${text}}`);
      } else if (url) {
        out.push(`\\href{${url}}{${url}}`);
      } else if (text) {
        out.push(text);
      }
      break;
    }

    case "strong":
    case "em":
    case "span": {
      const tag = name === "strong" ? "textbf" : name === "em" ? "emph" : "text";
      const buf = new OutputBuffer();
      renderLatexInlineList(block.inline_content, buf);
      for (const child of block.children) {
        if (child.tag === NodeTag.text) buf.push(latexEscape(child.data.value));
        else renderLatexNode(child, buf);
      }
      out.push(`\\${tag}{${buf.join().trim()}}`);
      break;
    }

    default: {
      const buf = new OutputBuffer();
      renderLatexInlineList(block.inline_content, buf);
      const text = buf.join().trim();
      if (text) out.emit(text);
      for (const child of block.children) renderLatexNode(child, out);
      break;
    }
  }
}

function renderLatexBiblioEntry(entry, out) {
  const key = entry.key || "unknown";
  const a = entry.attrs || entry;
  const fields = [];
  if (a.author) fields.push(a.author);
  if (a.title) fields.push(`\\textit{${latexEscape(a.title)}}`);
  if (a.year) fields.push(String(a.year));
  if (a.journal || a.publisher) fields.push(a.journal || a.publisher);
  out.line(`\\bibitem{${latexEscape(key)}} ${fields.join(", ")}.`);
}

function renderLatexList(list, out) {
  const env = list.ordered ? "enumerate" : "itemize";
  out.line(`\\begin{${env}}`);
  for (const item of list.items) {
    out.push("\\item ");
    if (item.tag === NodeTag.block) {
      const buf = new OutputBuffer();
      renderLatexInlineList(item.data.inline_content, buf);
      out.emit(buf.join().trim());
      for (const child of item.data.children) renderLatexNode(child, out);
    } else {
      renderLatexNode(item, out);
    }
  }
  out.line(`\\end{${env}}`);
}

function renderLatexTable(table, out) {
  const headers = table.headers || [];
  const rows = table.rows || [];
  const cols = headers.length || (rows[0] && rows[0].length) || 1;
  const align = "l".repeat(cols);
  out.line(`\\begin{longtable}{${align}}`);
  if (headers.length > 0) {
    const hdr = headers.map((h) => latexEscape(String(h))).join(" & ");
    out.emit(`${hdr} \\\\`);
    out.emit("\\hline");
  }
  for (const row of rows) {
    const cells = row.map((c) => latexEscape(String(c))).join(" & ");
    out.emit(`${cells} \\\\`);
  }
  out.line(`\\end{longtable}`);
}

function renderLatexNode(node, out) {
  switch (node.tag) {
    case NodeTag.block:
      renderLatexBlock(node.data, out);
      break;
    case NodeTag.inline_block:
      out.push(renderLatexInline(node.data));
      break;
    case NodeTag.text:
      out.push(latexEscape(node.data.value));
      break;
    case NodeTag.math_inline:
      out.push(`$${node.data.source}$`);
      break;
    case NodeTag.math_display:
      out.emit(`\\[${node.data.source}\\]`);
      break;
    case NodeTag.interpolation:
      out.push(latexEscape(node.data.expression));
      break;
    case NodeTag.list_block:
      renderLatexList(node.data, out);
      break;
    case NodeTag.table_block:
      renderLatexTable(node.data, out);
      break;
    case NodeTag.biblio_entry:
      renderLatexBiblioEntry(node.data, out);
      break;
    case NodeTag.if_block:
      for (const c of node.data.then_body) renderLatexNode(c, out);
      break;
    case NodeTag.for_block:
      for (const c of node.data.body) renderLatexNode(c, out);
      break;
    case NodeTag.document:
      for (const c of node.data.children) renderLatexNode(c, out);
      break;
    case NodeTag.schema_def:
    case NodeTag.service_def:
    case NodeTag.macro_def:
    case NodeTag.meta_block:
    case NodeTag.use_block:
      break;
  }
}

function renderLatex(doc) {
  let title = "Nova Document";
  let author = "";
  let date = "";
  let customPreamble = "";
  if (doc.tag === NodeTag.document) {
    if (doc.data.meta.title) title = doc.data.meta.title;
    if (doc.data.meta.author) author = doc.data.meta.author;
    if (doc.data.meta.date) date = doc.data.meta.date;
    if (doc.data.meta.latex_preamble) customPreamble = doc.data.meta.latex_preamble;
  }

  const out = new OutputBuffer();

  out.emit(LATEX_PREAMBLE);
  if (customPreamble) out.emit(customPreamble);
  if (doc.tag === NodeTag.document) {
    for (const [k, v] of Object.entries(doc.data.meta)) {
      if (!["title", "author", "date", "latex_preamble"].includes(k)) {
        out.emit(`% meta: ${k}=${v}`);
      }
    }
  }
  out.emit(`\\title{${latexEscape(title)}}`);
  out.emit(`\\author{${latexEscape(author)}}`);
  out.emit(`\\date{${latexEscape(date)}}`);
  out.emit("");
  out.emit("\\begin{document}");
  out.emit("\\maketitle");
  out.emit("");

  if (doc.tag === NodeTag.document) {
    for (const child of doc.data.children) {
      renderLatexNode(child, out);
    }
  }

  out.emit("");
  out.emit("\\end{document}");

  return out.join();
}

module.exports = { renderLatex, latexEscape };
