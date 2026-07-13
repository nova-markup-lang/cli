// @ts-check
const { escape } = require("./render-util");

/** @param {{ caption?: string, headers?: string[], rows?: string[][], data?: string[][] }} table @param {import("./render-output").OutputBuffer} out @param {number} indent */
function renderTable(table, indent, out) {
  if (table.caption) {
    out.indent(indent);
    out.push(`<p><strong>${escape(table.caption)}</strong></p>`);
    out.line("");
  }
  out.indent(indent);
  out.line("<table>");

  if (table.headers) {
    out.indent(indent + 1);
    out.line("<thead>");
    out.indent(indent + 2);
    out.line("<tr>");
    for (const h of table.headers) {
      out.push(`<th>${escape(h)}</th>`);
    }
    out.line("");
    out.indent(indent + 2);
    out.line("</tr>");
    out.indent(indent + 1);
    out.line("</thead>");
  }

  if (table.rows && table.rows.length > 0) {
    out.indent(indent + 1);
    out.line("<tbody>");
    for (const row of table.rows) {
      out.indent(indent + 2);
      out.line("<tr>");
      for (const cell of row) {
        out.push(`<td>${escape(cell)}</td>`);
      }
      out.line("");
      out.indent(indent + 2);
      out.line("</tr>");
    }
    out.indent(indent + 1);
    out.line("</tbody>");
  }

  if (!table.rows || table.rows.length === 0) {
    if (table.data) {
      out.indent(indent + 1);
      out.line("<tbody>");
      for (const row of table.data) {
        out.indent(indent + 2);
        out.line("<tr>");
        for (const cell of row) {
          out.push(`<td>${escape(cell)}</td>`);
        }
        out.line("");
        out.indent(indent + 2);
        out.line("</tr>");
      }
      out.indent(indent + 1);
      out.line("</tbody>");
    }
  }

  out.indent(indent);
  out.line("</table>");
}

module.exports = { renderTable };
