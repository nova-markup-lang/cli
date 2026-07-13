// @ts-check
const { escape } = require("./render-util");

/** @param {{ name: string, fields: Array<{ name: string, type_name: string, optional?: boolean, tag?: number, default?: string|null }> }} schema @param {import("./render-output").OutputBuffer} out */
function renderSchema(schema, out) {
  out.line('<div class="nova-schema">');
  out.push(`<strong>schema</strong> ${escape(schema.name)} {`);
  out.line("");
  for (const field of schema.fields) {
    out.push(`  <span class="nova-field">${escape(field.name)}: <span class="nova-type">${escape(field.type_name)}`);
    if (field.optional) out.push("?");
    out.push("</span>");
    if (field.tag > 0) out.push(` <span class="nova-tag">@${field.tag}</span>`);
    if (field.default != null) out.push(` = ${escape(field.default)}`);
    out.line("</span>");
  }
  out.line("}");
  out.line("</div>");
}

/** @param {{ name: string, methods: Array<{ name: string, params: Array<{ name: string, type_name: string }>, returns?: string }> }} service @param {import("./render-output").OutputBuffer} out */
function renderService(service, out) {
  out.line('<div class="nova-service">');
  out.push(`<strong>service</strong> ${escape(service.name)} {`);
  out.line("");
  for (const method of service.methods) {
    out.push(`  <span class="nova-method">${escape(method.name)}(`);
    for (let i = 0; i < method.params.length; i++) {
      if (i > 0) out.push(", ");
      out.push(`${escape(method.params[i].name)}: ${escape(method.params[i].type_name)}`);
    }
    out.push(")");
    if (method.returns) out.push(` → ${escape(method.returns)}`);
    out.line("</span>");
  }
  out.line("}");
  out.line("</div>");
}

/** @param {{ key: string, attrs: { author?: string, title?: string, year?: string } }} entry @param {import("./render-output").OutputBuffer} out */
function renderBiblioEntry(entry, out) {
  const author = entry.attrs.author || "";
  const title = entry.attrs.title || "";
  const year = entry.attrs.year || "";
  out.push(`<p id="bib-${escape(entry.key)}">[${escape(entry.key)}] ${escape(author)}, <em>${escape(title)}</em>, ${escape(year)}.</p>`);
  out.line("");
}

module.exports = { renderSchema, renderService, renderBiblioEntry };
