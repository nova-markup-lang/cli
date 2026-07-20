const vscode = require("vscode");
const path = require("path");
const fs = require("fs");

function activate(context) {
  const provider = vscode.languages.registerCompletionItemProvider(
    "nova",
    {
      provideCompletionItems(document, position) {
        const linePrefix = document.lineAt(position).text.slice(0, position.character);
        const items = [];
        const atIndex = linePrefix.lastIndexOf("@");

        if (linePrefix.endsWith("@") || linePrefix.trim() === "" || /[{\s,(]$/.test(linePrefix)) {
          const range = new vscode.Range(
            position.line,
            atIndex >= 0 ? atIndex : position.character,
            position.line,
            position.character,
          );

          for (const cmd of [
            "section",
            "p",
            "div",
            "title",
            "abstract",
            "note",
            "warn",
            "code",
            "img",
            "image",
            "equation",
            "toc",
            "bibliography",
            "header",
            "body",
            "page",
            "config",
          ]) {
            items.push(createCommandCompletion(cmd, "block", range));
          }
          for (const cmd of [
            "em",
            "strong",
            "code",
            "a",
            "ref",
            "cite",
            "label",
            "footnote",
            "br",
            "span",
          ]) {
            items.push(createCommandCompletion(cmd, "inline", range));
          }
          for (const cmd of ["if", "for", "else", "elif", "def", "return"]) {
            items.push(createCommandCompletion(cmd, "keyword", range));
          }
          for (const cmd of [
            "import",
            "use",
            "export",
            "include",
            "macro",
            "schema",
            "service",
            "meta",
          ]) {
            items.push(createCommandCompletion(cmd, "module", range));
          }
          for (const t of ["string", "number", "boolean", "any", "void", "object", "array"]) {
            items.push({
              label: t,
              kind: vscode.CompletionItemKind.TypeParameter,
              insertText: t,
              range,
              detail: "Nova type",
            });
          }
        }
        return items;
      },
    },
    "@",
  );

  const useProvider = vscode.languages.registerCompletionItemProvider("nova", {
    provideCompletionItems(document, position) {
      const textBefore = document.getText(
        new vscode.Range(new vscode.Position(position.line, 0), position),
      );
      const useMatch = textBefore.match(/@use\s+"?(\S*)$/);
      if (useMatch) {
        return getPackageCompletions();
      }
      return [];
    },
  });

  const interpolationProvider = vscode.languages.registerCompletionItemProvider(
    "nova",
    {
      provideCompletionItems(document, position) {
        const textBefore = document.getText(
          new vscode.Range(new vscode.Position(position.line, 0), position),
        );
        const interpolationMatch = textBefore.match(/#\{[^}]*$/);
        if (interpolationMatch) {
          return getDefinedVariables(document).map((v) => ({
            label: v,
            kind: vscode.CompletionItemKind.Variable,
            insertText: v,
            detail: "Defined variable",
          }));
        }
        return [];
      },
    },
    "#",
    "{",
  );

  context.subscriptions.push(provider, useProvider, interpolationProvider);
}

function getPackageCompletions() {
  const packages = [];
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (workspaceFolders) {
    for (const folder of workspaceFolders) {
      const packagesDir = path.join(folder.uri.fsPath, "packages");
      try {
        if (fs.statSync(packagesDir).isDirectory()) {
          const dirs = fs.readdirSync(packagesDir);
          for (const dir of dirs) {
            const pkgPath = path.join(packagesDir, dir, "package.json");
            try {
              const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
              if (pkg.name) packages.push(pkg.name);
            } catch {
              /* ignore */
            }
          }
        }
      } catch {
        /* ignore */
      }
    }
  }

  const fallbackPackages = [
    "@nova-lang/std",
    "@nova-lang/http",
    "@nova-lang/crypto",
    "@nova-lang/data",
    "@nova-lang/fs",
    "@nova-lang/html",
    "@nova-lang/markdown",
    "@nova-lang/schema",
    "@nova-lang/ui",
  ];

  const allPackages = packages.length > 0 ? packages : fallbackPackages;

  return allPackages.map((pkg) => ({
    label: pkg,
    kind: vscode.CompletionItemKind.Module,
    insertText: pkg,
    detail: "Nova package",
  }));
}

function getDefinedVariables(document) {
  const vars = [];
  for (let i = 0; i < document.lineCount; i++) {
    const line = document.lineAt(i).text;
    const match = line.match(/@def\s+(\w+)\s*=/);
    if (match) vars.push(match[1]);
  }
  return vars;
}

function createCommandCompletion(name, type, range) {
  const kinds = {
    block: vscode.CompletionItemKind.Class,
    inline: vscode.CompletionItemKind.Function,
    keyword: vscode.CompletionItemKind.Keyword,
    module: vscode.CompletionItemKind.Module,
  };
  const snippets = {
    section: "@section${1:($2)}{\n  @title{${3:Title}}\n  ${4}\n}",
    p: "@p{${1:text}}",
    a: '@a{href: "${1:url}"}{${2:text}}',
    code: '@code{lang: "${1:language}"}{\n  ${2}\n}',
    img: '@img{src: "${1:url}"${2:, alt: "${3:description}"}}',
    if: "@if(${1:condition}){\n  ${2}\n}@else{\n  ${3}\n}",
    for: "@for(${1:item} in ${2:list}){\n  ${3}\n}",
    table: "@table{\n  ${1}\n}",
    schema: "@schema{\n  ${1}\n}",
    service: "@service{\n  ${1}\n}",
  };

  return {
    label: name,
    kind: kinds[type] || vscode.CompletionItemKind.Reference,
    insertText: new vscode.SnippetString(snippets[name] || `@${name}`),
    range,
    detail: `Nova ${type} command`,
    documentation: `${type} command: @${name}`,
  };
}

function deactivate() {}

module.exports = { activate, deactivate };
