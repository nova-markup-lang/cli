// @ts-check
const pkg = require("../package.json");
const VERSION = pkg.version;

function formatTokens(tokens) {
  const lines = [];
  for (const tok of tokens) {
    lines.push(`${tok.type}${tok.value ? " " + JSON.stringify(tok.value) : ""}`);
  }
  return lines.join("\n") + "\n";
}

function formatAST(node, indent = 0) {
  const pad = "  ".repeat(indent);
  const tag = node.tag;
  const data = node.data;
  let result = pad + tag;

  switch (tag) {
    case "document":
      result += ` (meta: ${JSON.stringify(data.meta)})`;
      result += "\n";
      for (const child of data.children) result += formatAST(child, indent + 1);
      break;
    case "text":
      result += ` ${JSON.stringify(data.value)}\n`;
      break;
    case "math_inline":
      result += ` ${JSON.stringify(data.source)}\n`;
      break;
    case "math_display":
      result += ` ${JSON.stringify(data.source)}\n`;
      break;
    case "interpolation":
      result += ` ${JSON.stringify(data.expression)}\n`;
      break;
    case "block":
      result += ` @${data.name}`;
      if (Object.keys(data.attrs).length > 0)
        result += ` attrs=${JSON.stringify(data.attrs)}`;
      if (data.inline_content && data.inline_content.length > 0) {
        result += "\n" + pad + "  inline:";
        for (const c of data.inline_content)
          result += "\n" + formatAST(c, indent + 2).trimEnd();
      }
      result += "\n";
      for (const child of data.children) result += formatAST(child, indent + 1);
      break;
    case "inline_block":
      result += ` @${data.name}`;
      if (Object.keys(data.attrs).length > 0)
        result += ` attrs=${JSON.stringify(data.attrs)}`;
      if (data.content && data.content.length > 0) {
        result += "\n" + pad + "  content:";
        for (const c of data.content)
          result += "\n" + formatAST(c, indent + 2).trimEnd();
      }
      result += "\n";
      break;
    case "list_block":
      result += ` ordered=${data.ordered}\n`;
      for (const item of data.items) {
        result += pad + "  - item:\n";
        result += formatAST(item, indent + 3);
      }
      break;
    case "table_block":
      result += "\n";
      if (data.caption) result += pad + "  caption: " + JSON.stringify(data.caption) + "\n";
      if (data.headers) result += pad + "  headers: " + JSON.stringify(data.headers) + "\n";
      if (data.rows) for (const row of data.rows) result += pad + "  row: " + JSON.stringify(row) + "\n";
      if (data.data) for (const d of data.data) result += pad + "  data: " + JSON.stringify(d) + "\n";
      break;
    case "macro_def":
      result += ` name=${data.name} params=${JSON.stringify(data.params)} kwargs=${JSON.stringify(data.kwargs)} hasBlockParam=${data.hasBlockParam} blockParamName=${data.blockParamName} body_len=${data.body.length}\n`;
      break;
    case "schema_def":
      result += ` name=${data.name}\n`;
      for (const f of data.fields) result += pad + "  field: " + JSON.stringify(f) + "\n";
      break;
    case "service_def":
      result += ` name=${data.name}\n`;
      for (const m of data.methods) result += pad + "  method: " + JSON.stringify(m) + "\n";
      break;
    case "biblio_entry":
      result += ` key=${data.key}\n`;
      break;
    case "if_block":
      result += ` condition=${JSON.stringify(data.condition)}\n`;
      result += pad + "  then:\n";
      for (const c of data.then_body) result += formatAST(c, indent + 2);
      if (data.else_body && data.else_body.length > 0) {
        result += pad + "  else:\n";
        for (const c of data.else_body) result += formatAST(c, indent + 2);
      }
      break;
    case "for_block":
      result += ` var=${data.var_name} iterable=${data.iterable}\n`;
      result += pad + "  body:\n";
      for (const c of data.body) result += formatAST(c, indent + 2);
      break;
    case "meta_block":
      result += ` ${JSON.stringify(data.pairs)}\n`;
      break;
    case "use_block":
      result += ` path=${data.path}\n`;
      break;
    default:
      result += ` ${JSON.stringify(data)}\n`;
  }
  return result;
}

function showHelp() {
  console.log(`\
nova v${VERSION}
Nested Ordered Versatile Architecture — a programmable markup language

USAGE
  nova [options] <file>
  nova <command> [options] [file]

OPTIONS
  -i, --input <file>      Input .nv file
  -o, --output <file>     Output file path (build only)
  -p, --pretty            Pretty-print HTML output
  -h, --help              Show this help
  -v, --version           Show version
  --css <file>            Inject custom CSS stylesheet
  --template <file>       Use custom HTML template (placeholders: {{title}} {{styles}} {{mathjax}} {{content}})
  --latex                 Output LaTeX instead of HTML

COMMANDS
  <file>                  Render .nv file to HTML (stdout)
  build <file>            Render and write to output file
  lex <file>              Tokenize and show tokens
  ast <file>              Parse and show AST
  watch <file>            Watch file and re-render on changes
  init [dir]              Scaffold a new Nova project
  help                    Show this help
  version                 Show version

STDIN
  nova -i                 Read from stdin (pipe mode)
  nova                    Alias for \`nova help\`

EXAMPLES
  nova doc.nv             Render to stdout
  nova -i doc.nv          Same, using --input flag
  nova build doc.nv       Emit doc.html
  nova build -i doc.nv -o out.html
  cat doc.nv | nova -i    Pipe from stdin
  nova lex doc.nv         Debug token stream
  nova ast doc.nv         Debug AST structure
  nova watch doc.nv       Dev server with auto-rebuild
  nova init my-project    Create starter project

DOCS
  https://nova-lang.org`);
}

function showVersion() {
  console.log(`nova v${VERSION}`);
}

function showShortHelp() {
  console.error(`Usage: nova [-i <file>] | nova <command> [options] [args...]
Try \`nova help\` for full usage.`);
}

module.exports = { formatTokens, formatAST, showHelp, showVersion, showShortHelp };
