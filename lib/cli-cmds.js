// @ts-check
const fs = require("fs");
const path = require("path");
const { die, readSource, processSource } = require("./cli-util");

function cmdInit(dir) {
  const target = dir ? path.resolve(dir) : path.resolve("nova-project");
  if (fs.existsSync(target) && fs.readdirSync(target).length > 0) {
    die(`directory "${target}" already exists and is not empty`);
  }
  fs.mkdirSync(target, { recursive: true });

  const pkg = require("../package.json");
  const VERSION = pkg.version;

  const files = {
    "main.nv": `\
@meta {
    title: "My Nova Project"
    author: "Nova User"
    date: ${new Date().toISOString().slice(0, 10)}
}

@page {
    @title "Hello, Nova!"

    @section(id: "intro") {
        @title "Introduction"
        @p Welcome to your new Nova project!
        @p Nova is a @strong{programmable markup language} that combines @em{writing}, @em{data}, and @em{logic} into a single document format.
    }

    @section(id: "features") {
        @title "Features"
        @ul {
            @li Easy-to-read syntax
            @li Built-in math rendering
            @li Macros and templates
            @li Schema definitions
            @li Extensible package system
        }
    }

    @section(id: "math") {
        @title "Math Support"
        @p Inline math -- $E = mc^2$
        @p Display math display
        $$ \\sum_{i=1}^n i = \\frac{n(n+1)}{2} $$
    }

    @p Built with Nova version ${VERSION}
}
`,
    "package.json": JSON.stringify({
      name: path.basename(target),
      version: "0.1.0",
      private: true,
      scripts: {
        build: "nova build main.nv",
        dev: "nova watch main.nv",
      },
    }, null, 2) + "\n",
    ".gitignore": "node_modules/\n*.html\n",
  };

  for (const [name, content] of Object.entries(files)) {
    const fp = path.join(target, name);
    fs.writeFileSync(fp, content, "utf-8");
    console.log("  create  " + path.relative(process.cwd(), fp));
  }
  console.log("\n\u2728 Nova project created in " + target);
  console.log("  cd " + path.relative(process.cwd(), target) + " && nova build main.nv");
}

function cmdBuild(args) {
  let filePath, outPath;
  const renderOpts = {};
  while (args.length > 0) {
    const a = args[0];
    if (a === "-i" || a === "--input") { args.shift(); filePath = args.shift(); continue; }
    if (a === "-o" || a === "--output") { args.shift(); outPath = args.shift(); continue; }
    if (a === "-p" || a === "--pretty") { args.shift(); continue; }
    if (a === "--css") { args.shift(); renderOpts.css = args.shift(); continue; }
    if (a === "--template") { args.shift(); renderOpts.template = args.shift(); continue; }
    if (a === "--latex") { args.shift(); renderOpts.latex = true; continue; }
    if (!filePath) { filePath = args.shift(); continue; }
    args.shift();
  }
  if (!filePath) die("Usage: nova build [-i] <file> [-o output.html] [--css style.css] [--template template.html] [--latex]");

  const { source, resolved } = readSource(filePath);
  const html = processSource(source, resolved, renderOpts);
  const ext = renderOpts.latex ? ".tex" : ".html";
  const output = outPath || resolved.replace(/\.nv$/, "") + ext;
  fs.writeFileSync(output, html, "utf-8");
  console.log("wrote " + path.relative(process.cwd(), output));
}

function cmdWatch(args) {
  let filePath;
  const renderOpts = {};
  while (args.length > 0) {
    const a = args[0];
    if (a === "-i" || a === "--input") { args.shift(); filePath = args.shift(); continue; }
    if (a === "--css") { args.shift(); renderOpts.css = args.shift(); continue; }
    if (a === "--template") { args.shift(); renderOpts.template = args.shift(); continue; }
    if (a === "--latex") { args.shift(); renderOpts.latex = true; continue; }
    if (!filePath) { filePath = args.shift(); continue; }
    args.shift();
  }
  if (!filePath) die("Usage: nova watch [-i] <file> [--css style.css] [--template template.html] [--latex]");
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) die(`file not found: "${filePath}"`);

  let timer = null;
  let prevSrc = "";

  const rebuild = () => {
    try {
      const src = fs.readFileSync(resolved, "utf-8");
      if (src === prevSrc) return;
      prevSrc = src;
      const html = processSource(src, resolved, renderOpts);
      const ext = renderOpts.latex ? ".tex" : ".html";
      const outPath = resolved.replace(/\.nv$/, "") + ext;
      fs.writeFileSync(outPath, html, "utf-8");
      const now = new Date().toLocaleTimeString();
      console.log(`[${now}] rebuilt -> ${path.basename(outPath)}`);
    } catch (e) {
      console.error(`[${new Date().toLocaleTimeString()}] error: ${e.message}`);
    }
  };

  console.log(`watching "${path.relative(process.cwd(), resolved)}" for changes...`);

  let watcher;
  try {
    watcher = fs.watch(resolved, (eventType) => {
      if (eventType === "rename" && !fs.existsSync(resolved)) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(rebuild, 100);
    });
  } catch (e) {
    die(`failed to watch file: ${e.message}`);
  }

  rebuild();

  process.on("SIGINT", () => {
    if (watcher) watcher.close();
    process.exit(0);
  });
}

module.exports = { cmdInit, cmdBuild, cmdWatch };
