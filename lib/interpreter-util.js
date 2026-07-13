// @ts-check

class InterpreterError extends Error {
  constructor(msg, line, col) {
    super(`InterpreterError: ${msg} at line ${line}, col ${col}`);
    this.name = "InterpreterError";
  }
}

function resolveInterpolations(str, env, evalExpr) {
  if (typeof str !== "string") return str;
  const parts = [];
  let i = 0;
  while (i < str.length) {
    const idx = str.indexOf("#{", i);
    if (idx === -1) { parts.push(str.slice(i)); break; }
    parts.push(str.slice(i, idx));
    i = idx + 2;
    let depth = 1;
    const start = i;
    while (i < str.length && depth > 0) {
      if (str[i] === "{") depth++;
      else if (str[i] === "}") depth--;
      if (depth > 0) i++;
    }
    const expr = str.slice(start, i);
    const resolved = evalExpr(expr);
    if (resolved != null && resolved !== "") {
      parts.push(String(resolved));
    } else {
      parts.push(`#{${expr}}`);
    }
    i++;
  }
  return parts.join("");
}

function resolveModulePath(modulePath, baseDir) {
  if (modulePath.startsWith("./") || modulePath.startsWith("../")) {
    const resolved = require("path").resolve(baseDir, modulePath);
    return require("fs").existsSync(resolved) ? resolved : null;
  }

  const parts = modulePath.split("/");
  const hasNS = parts[0] === "nova";
  const pkgName = hasNS ? parts[1] : parts[0];
  const subPath = hasNS ? parts.slice(2).join("/") : parts.slice(1).join("/");
  const path = require("path");
  const fs = require("fs");

  const searchDirs = [
    path.join(baseDir, "node_modules", "@nova-lang", pkgName),
    path.join(baseDir, "..", "@nova-lang", pkgName),
    path.join(process.cwd(), "node_modules", "@nova-lang", pkgName),
    path.join(process.cwd(), "node_modules", pkgName),
    path.join(process.cwd(), "packages", pkgName),
  ];

  if (subPath) {
    for (const dir of searchDirs) {
      const resolved = path.resolve(dir, subPath + ".nv");
      if (fs.existsSync(resolved)) return resolved;
    }
  }

  for (const dir of searchDirs) {
    if (fs.existsSync(dir)) return dir;
  }

  return null;
}

module.exports = { InterpreterError, resolveInterpolations, resolveModulePath };
