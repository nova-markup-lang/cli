// @ts-check
const { NodeTag } = require("./types");
const { escape, attrsToHtml } = require("./render-util");

function renderInline(inl) {
  const name = inl.name;
  const content = renderInlineListText(inl.content);
  const attrs = inl.attrs;

  switch (name) {
    case "em":
      return `<em${attrsToHtml(attrs)}>${content}</em>`;
    case "strong":
      return `<strong${attrsToHtml(attrs)}>${content}</strong>`;
    case "code":
      return `<code${attrsToHtml(attrs)}>${content}</code>`;
    case "a": {
      return `<a${attrsToHtml(attrs)}>${content}</a>`;
    }
    case "ref": {
      const key = attrs.key || attrs.id || "";
      if (attrs.resolved) {
        return `<a href="#${escape(key)}">${escape(attrs.resolved)}</a>`;
      }
      if (content) return content;
      return `<span class="nova-ref">[${escape(key)}]</span>`;
    }
    case "cite": {
      const key = attrs.key || "";
      if (attrs.resolved) {
        return `<sup><a href="#bib-${escape(key)}">[${escape(attrs.resolved)}]</a></sup>`;
      }
      return `<span class="nova-cite">[${escape(key)}]</span>`;
    }
    case "label": {
      const id = attrs.id || attrs.key || "";
      return `<span id="${escape(id)}" class="nova-label"></span>`;
    }
    case "footnote": {
      const num = attrs.number || "";
      return `<sup><a id="fnref-${escape(num)}" href="#fn-${escape(num)}">${escape(num)}</a></sup>`;
    }
    default:
      if (content) {
        return `<span${attrsToHtml({ class: escape(name), ...attrs })}>${content}</span>`;
      }
      return "";
  }
}

function renderInlineList(nodes, out) {
  for (const node of nodes) {
    switch (node.tag) {
      case NodeTag.text:
        out.push(escape(node.data.value));
        break;
      case NodeTag.inline_block:
        out.push(renderInline(node.data));
        break;
      case NodeTag.math_inline:
        out.push(`<span class="math">\\(${escape(node.data.source)}\\)</span>`);
        break;
      case NodeTag.math_display:
        out.push(`<div class="math-display">\\[${escape(node.data.source)}\\]</div>`);
        break;
      case NodeTag.interpolation:
        out.push(escape(node.data.expression));
        break;
    }
  }
}

function renderInlineListText(nodes) {
  let buf = "";
  for (const node of nodes) {
    switch (node.tag) {
      case NodeTag.text:
        buf += escape(node.data.value);
        break;
      case NodeTag.inline_block:
        buf += renderInline(node.data);
        break;
      case NodeTag.math_inline:
        buf += `<span class="math">\\(${escape(node.data.source)}\\)</span>`;
        break;
      case NodeTag.interpolation:
        buf += `<code>#{${escape(node.data.expression)}}</code>`;
        break;
    }
  }
  return buf;
}

function renderChildrenInline(children, out) {
  for (const child of children) {
    if (child.tag === NodeTag.text) out.push(escape(child.data.value));
  }
}

function collectText(nodes) {
  let buf = "";
  for (const node of nodes) {
    switch (node.tag) {
      case NodeTag.text:
        buf += node.data.value;
        break;
      case NodeTag.inline_block:
        buf += collectText(node.data.content);
        break;
    }
  }
  return buf;
}

module.exports = { renderInline, renderInlineList, renderInlineListText, renderChildrenInline, collectText };
