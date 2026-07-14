// @ts-check

const DEFAULT_STYLES = `
body { font-family: 'Georgia', 'Noto Serif CJK', serif; line-height: 1.7; color: #333; max-width: 900px; margin: 0 auto; padding: 2rem; background: #fafafa; }
.nova-document { background: #fff; padding: 2.5rem; border-radius: 4px; box-shadow: 0 1px 4px rgba(0,0,0,0.1); }
h1, h2, h3, h4 { color: #1a1a1a; margin-top: 1.5em; margin-bottom: 0.5em; font-weight: 600; }
h1 { font-size: 2em; border-bottom: 2px solid #eee; padding-bottom: 0.3em; }
h2 { font-size: 1.5em; border-bottom: 1px solid #eee; padding-bottom: 0.2em; }
p { margin: 0.8em 0; text-align: justify; }
em { font-style: italic; }
strong { font-weight: bold; }
code { font-family: 'Fira Code', 'Consolas', monospace; background: #f0f0f0; padding: 0.15em 0.3em; border-radius: 3px; font-size: 0.9em; }
a { color: #0366d6; text-decoration: none; }
a:hover { text-decoration: underline; }
table { border-collapse: collapse; width: 100%; margin: 1em 0; }
th, td { border: 1px solid #ddd; padding: 8px 12px; text-align: left; }
th { background: #f5f5f5; font-weight: 600; }
tr:nth-child(even) { background: #fafafa; }
ul, ol { padding-left: 2em; margin: 0.5em 0; }
li { margin: 0.3em 0; }
blockquote { border-left: 4px solid #ddd; margin: 1em 0; padding: 0.5em 1em; color: #666; }
.math { font-family: 'STIX', 'Latin Modern Math', serif; }
.math-display { display: block; text-align: center; margin: 1em 0; overflow-x: auto; }
.nova-meta { font-size: 0.9em; color: #888; margin: 1em 0; padding: 0.5em; background: #f9f9f9; border-radius: 4px; }
.nova-meta-key { font-weight: bold; }
.nova-schema, .nova-service { background: #f8f8ff; border: 1px solid #dde; padding: 1em; margin: 1em 0; border-radius: 4px; font-family: 'Fira Code', monospace; font-size: 0.9em; }
.nova-field { margin: 0.3em 0; }
.nova-tag { color: #888; }
.nova-def { color: #444; }
.nova-type { color: #b44; }
.nova-ref { color: #0366d6; cursor: pointer; border-bottom: 1px dotted #0366d6; }
.footnotes { margin-top: 2em; padding-top: 1em; border-top: 1px solid #ddd; font-size: 0.9em; color: #666; }
.footnotes-sep { border: none; border-top: 1px solid #ddd; margin: 2em 0 0; }
.footnotes ol { padding-left: 1.5em; }
.footnotes li { margin: 0.5em 0; }
.fn-back { font-size: 0.85em; text-decoration: none; color: #888; }
sup a { text-decoration: none; }
.nova-config dt { font-weight: bold; margin-top: 0.5em; }
.nova-config dd { margin-left: 1.5em; color: #555; }
pre { background: #1e1e1e; color: #d4d4d4; padding: 1em; border-radius: 6px; overflow-x: auto; font-size: 0.85em; line-height: 1.5; }
pre code { background: transparent; padding: 0; border-radius: 0; font-size: inherit; }
.hl-keyword { color: #569cd6; }
.hl-string { color: #ce9178; }
.hl-comment { color: #6a9955; font-style: italic; }
.hl-number { color: #b5cea8; }
.hl-builtin { color: #4ec9b0; }
.hl-tag { color: #569cd6; }
.hl-attr { color: #9cdcfe; }
`;

const MATHJAX_SCRIPT = `
<script>
MathJax = {tex: {inlineMath: [['$','$'],['\\\\\\(','\\\\\\)']],displayMath:[['$$','$$'],['\\\\[','\\\\]']]},svg:{fontCache:'global'}};
</script>
<script src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js" async></script>
`;

const ESCAPE_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
function escape(s) {
  return s.replace(/[&<>"']/g, (ch) => ESCAPE_MAP[ch]);
}

function attrsToHtml(attrs) {
  const parts = [];
  for (const [key, value] of Object.entries(attrs)) {
    if (value != null && value !== "") {
      parts.push(` ${escape(key)}="${escape(String(value))}"`);
    }
  }
  return parts.join("");
}

module.exports = { DEFAULT_STYLES, MATHJAX_SCRIPT, escape, attrsToHtml };
