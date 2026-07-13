// @ts-check
const { tokenize } = require("./lexer");
const { parse } = require("./parser");
const { die, readSource, processSource } = require("./cli-util");
const { formatTokens, formatAST, showHelp, showVersion, showShortHelp } = require("./cli-help");
const { cmdInit, cmdBuild, cmdWatch } = require("./cli-cmds");

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {};

  const shift = () => {
    if (args.length === 0) die("unexpected end of arguments");
    return args.shift();
  };

  while (args.length > 0) {
    const a = args[0];
    if (a === "--") { args.shift(); break; }
    if (a === "--help" || a === "-h") { opts.help = true; args.shift(); continue; }
    if (a === "--version" || a === "-v") { opts.version = true; args.shift(); continue; }
    if (a === "-i" || a === "--input") {
      args.shift();
      opts.input = args.length > 0 && !args[0].startsWith("-") ? shift() : "";
      continue;
    }
    if (a === "-o" || a === "--output") { args.shift(); opts.output = shift(); continue; }
    if (a === "-p" || a === "--pretty") { opts.pretty = true; args.shift(); continue; }
    if (a === "--css") { args.shift(); opts.css = shift(); continue; }
    if (a === "--template") { args.shift(); opts.template = shift(); continue; }
    if (a === "--latex") { opts.latex = true; args.shift(); continue; }
    break;
  }

  opts._ = args;
  return opts;
}

function run(argv) {
  const opts = parseArgs(argv);
  const args = opts._;

  if (opts.help) { showHelp(); return; }
  if (opts.version) { showVersion(); return; }

  const command = args[0];

  const renderOpts = {};
  if (opts.css) renderOpts.css = opts.css;
  if (opts.template) renderOpts.template = opts.template;
  if (opts.latex) renderOpts.latex = true;
  if (opts.pretty) renderOpts.pretty = true;

  if (!command) {
    if (opts.input !== undefined) {
      const { source, resolved } = readSource(opts.input);
      try {
        const html = processSource(source, resolved, renderOpts);
        process.stdout.write(html);
      } catch (e) {
        die(`render error: ${e.message}`);
      }
      return;
    }
    showShortHelp();
    process.exit(1);
  }

  if (command === "help") { showHelp(); return; }
  if (command === "version") { showVersion(); return; }
  if (command === "init") { cmdInit(args[1]); return; }

  if (command === "lex") {
    let filePath;
    const rest = args.slice(1);
    while (rest.length > 0) {
      const a = rest[0];
      if (a === "-i" || a === "--input") { rest.shift(); filePath = rest.length > 0 && !rest[0].startsWith("-") ? rest.shift() : ""; continue; }
      if (!filePath) { filePath = rest.shift(); continue; }
    }
    if (filePath === undefined) die("Usage: nova lex [-i] <file>");
    const { source } = readSource(filePath);
    const tokens = tokenize(source);
    process.stdout.write(formatTokens(tokens));
    return;
  }

  if (command === "ast") {
    let filePath;
    const rest = args.slice(1);
    while (rest.length > 0) {
      const a = rest[0];
      if (a === "-i" || a === "--input") { rest.shift(); filePath = rest.length > 0 && !rest[0].startsWith("-") ? rest.shift() : ""; continue; }
      if (!filePath) { filePath = rest.shift(); continue; }
    }
    if (filePath === undefined) die("Usage: nova ast [-i] <file>");
    const { source } = readSource(filePath);
    const tokens = tokenize(source);
    try {
      const ast = parse(tokens, source);
      process.stdout.write(formatAST(ast));
    } catch (e) {
      die(`parse error: ${e.message}`);
    }
    return;
  }

  if (command === "build") { cmdBuild(args.slice(1)); return; }
  if (command === "watch") { cmdWatch(args.slice(1)); return; }

  // Default: render file to stdout
  let filePath = command;
  if (args.length > 1) {
    const rest = args.slice(1);
    while (rest.length > 0) {
      const a = rest[0];
      if (a === "-i" || a === "--input") { rest.shift(); filePath = rest.shift(); continue; }
      rest.shift();
    }
  }
  const { source, resolved } = readSource(filePath);
  try {
    const html = processSource(source, resolved, renderOpts);
    process.stdout.write(html);
  } catch (e) {
    die(`render error: ${e.message}`);
  }
}

module.exports = { run, formatAST, formatTokens };
