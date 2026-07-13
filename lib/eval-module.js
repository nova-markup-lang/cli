// @ts-check
const fs = require("fs");
const path = require("path");
const { tokenize } = require("./lexer");
const { parse } = require("./parser");
const { resolveModulePath } = require("./interpreter-util");

/** @this {import("./interpreter").Interpreter} @param {string} modulePath @returns {string|null} */
function resolveModule(modulePath) {
  return resolveModulePath(modulePath, this.baseDir);
}

/** @this {import("./interpreter").Interpreter} @param {string} modulePath */
function evalUse(modulePath) {
  const resolved = resolveModulePath(modulePath, this.baseDir);
  if (!resolved) {
    const parts = modulePath.split("/");
    const pkgName = parts[0] === "nova" ? parts[1] : parts[0];
    throw new Error(`Module not found: "${modulePath}" (searched @nova-lang/${pkgName}, node_modules/${pkgName})`);
  }
  const normalized = path.resolve(resolved);
  const stat = fs.statSync(normalized);

  if (stat.isDirectory()) {
    const savedBase = this.baseDir;
    this.baseDir = normalized;
    const files = fs.readdirSync(normalized)
      .filter(f => f.endsWith(".nv"))
      .sort();
    for (const file of files) {
      const filePath = path.join(normalized, file);
      if (this.loadedModules.has(filePath)) continue;
      this.loadedModules.add(filePath);
      const source = fs.readFileSync(filePath, "utf-8");
      const tokens = tokenize(source);
      const ast = parse(tokens, source);
      for (const child of ast.data.children) {
        this.evalNode(child, this.globalEnv);
      }
    }
    this.baseDir = savedBase;
    return;
  }

  if (this.loadedModules.has(normalized)) return;
  this.loadedModules.add(normalized);
  const source = fs.readFileSync(normalized, "utf-8");
  const tokens = tokenize(source);
  const ast = parse(tokens, source);
  const savedBase = this.baseDir;
  this.baseDir = path.dirname(normalized);
  for (const child of ast.data.children) {
    this.evalNode(child, this.globalEnv);
  }
  this.baseDir = savedBase;
}

module.exports = { resolveModule, evalUse };
