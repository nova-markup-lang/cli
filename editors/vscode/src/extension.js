const vscode = require("vscode");

function activate(context) {
  const provider = vscode.languages.registerCompletionItemProvider(
    "nova",
    {
      provideCompletionItems(document, position) {
        const linePrefix = document.lineAt(position).text.slice(0, position.character);
        const items = [];

        if (linePrefix.endsWith("@") || linePrefix.trim() === "" || /[{\s,(]$/.test(linePrefix)) {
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
            items.push(createCommandCompletion(cmd, "block"));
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
            items.push(createCommandCompletion(cmd, "inline"));
          }
          for (const cmd of ["if", "for", "else", "elif", "def", "return"]) {
            items.push(createCommandCompletion(cmd, "keyword"));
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
            items.push(createCommandCompletion(cmd, "module"));
          }
          for (const t of ["string", "number", "boolean", "any", "void", "object", "array"]) {
            items.push({
              label: t,
              kind: vscode.CompletionItemKind.TypeParameter,
              insertText: t,
              detail: "Nova type",
            });
          }
        }
        return items;
      },
    },
    "@",
  );

  context.subscriptions.push(provider);
}

function createCommandCompletion(name, type) {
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
    detail: `Nova ${type} command`,
    documentation: `${type} command: @${name}`,
  };
}

function deactivate() {}

module.exports = { activate, deactivate };
