const { describe, it } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

describe("CLI smoke tests", () => {
  const nova = path.join(__dirname, "..", "bin", "nova.js");

  const run = (args, opts = {}) => {
    return execSync(`node ${nova} ${args}`, {
      cwd: path.join(__dirname, ".."),
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
      ...opts,
    });
  };

  it('--version', () => {
    const out = run('--version');
    assert.ok(out.includes('nova v'));
  });

  it('--help', () => {
    const out = run('--help');
    assert.ok(out.includes('USAGE'));
  });

  it('lex examples/math.nv', () => {
    const out = run('lex examples/math.nv');
    assert.ok(out.includes('math_inline'));
  });

  it('ast examples/math.nv', () => {
    const out = run('ast examples/math.nv');
    assert.ok(out.includes('math_inline'));
  });

  it('render examples/math.nv', () => {
    const out = run('examples/math.nv');
    assert.ok(out.includes('<!DOCTYPE html>'));
  });

  it('lex examples/builtins.nv', () => {
    const out = run('lex examples/builtins.nv');
    assert.ok(out.length > 0);
  });

  it('ast examples/builtins.nv', () => {
    const out = run('ast examples/builtins.nv');
    assert.ok(out.includes('and'));
  });

  it('render examples/builtins.nv', () => {
    const out = run('examples/builtins.nv');
    assert.ok(out.includes('<!DOCTYPE html>'));
  });

  it('build examples/builtins.nv', () => {
    const outPath = '/tmp/nova-test.html';
    run(`build examples/builtins.nv -o ${outPath}`);
    assert.ok(fs.existsSync(outPath));
    const content = fs.readFileSync(outPath, 'utf-8');
    assert.ok(content.includes('<!DOCTYPE html>'));
    fs.unlinkSync(outPath);
  });

  it('init and build', () => {
    const initDir = '/tmp/nova-test-init';
    if (fs.existsSync(initDir)) fs.rmSync(initDir, { recursive: true });
    run(`init ${initDir}`);
    assert.ok(fs.existsSync(path.join(initDir, 'main.nv')));
    run(`build ${path.join(initDir, 'main.nv')}`);
    assert.ok(fs.existsSync(path.join(initDir, 'main.html')));
    fs.rmSync(initDir, { recursive: true });
  });

  it('stdin pipe', () => {
    const out = execSync(`echo '@page {@p hi}' | node ${nova} -i`, {
      encoding: "utf-8",
      shell: true,
    });
    assert.ok(out.includes('hi'));
  });

  it('stdin pipe lex', () => {
    const out = execSync(`echo '@page {@p hi}' | node ${nova} lex -i`, {
      encoding: "utf-8",
      shell: true,
    });
    assert.ok(out.includes('command'));
  });

  it('stdin pipe ast', () => {
    const out = execSync(`echo '@page {@p hi}' | node ${nova} ast -i`, {
      encoding: "utf-8",
      shell: true,
    });
    assert.ok(out.includes('document'));
  });

  it('render with --latex flag', () => {
    const out = run('--latex examples/math.nv');
    assert.ok(out.includes('\\documentclass{article}'));
  });

  it('build with --latex flag', () => {
    const outPath = '/tmp/nova-test-latex.tex';
    run(`build examples/builtins.nv --latex -o ${outPath}`);
    assert.ok(fs.existsSync(outPath));
    const content = fs.readFileSync(outPath, 'utf-8');
    assert.ok(content.includes('\\documentclass{article}'));
    fs.unlinkSync(outPath);
  });
});
