const { describe, it } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { execSync, spawn } = require("child_process");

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

  // ── Error path: nonexistent file (cli-util.js die/readFile) ──
  it('error: nonexistent file', () => {
    try {
      run('build nonexistent.nv');
      assert.fail('should have thrown');
    } catch (e) {
      assert.ok(e.stderr.includes('nova: cannot read'), `stderr=${JSON.stringify(e.stderr)}`);
      assert.notEqual(e.status, 0);
    }
  });

  // ── Error path: dangling -o flag (cli.js parseArgs shift) ───
  it('error: dangling -o flag', () => {
    try {
      run('-o');
      assert.fail('should have thrown');
    } catch (e) {
      assert.ok(e.stderr.includes('nova:'), `stderr=${JSON.stringify(e.stderr)}`);
      assert.notEqual(e.status, 0);
    }
  });

  // ── Error path: parse error on ast (cli.js:103) ─────────────
  it('error: bad syntax in ast', () => {
    const tmp = '/tmp/nova-test-badsyntax.nv';
    fs.writeFileSync(tmp, '@unknown {{', 'utf-8');
    try {
      run(`ast ${tmp}`);
      assert.fail('should have thrown');
    } catch (e) {
      assert.ok(e.stderr.includes('nova:'), `stderr=${JSON.stringify(e.stderr)}`);
      assert.notEqual(e.status, 0);
    } finally {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    }
  });

  // ── Error path: stdin render error (cli.js:61) ──────────────
  it('error: stdin render error', () => {
    try {
      execSync(`echo '$$' | node ${nova} -i`, {
        encoding: 'utf-8',
        shell: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      assert.fail('should have thrown');
    } catch (e) {
      assert.ok(e.stderr.includes('nova:'), `stderr=${JSON.stringify(e.stderr)}`);
      assert.notEqual(e.status, 0);
    }
  });

  // ── Error path: init existing directory (cli-cmds.js:9-10) ──
  it('error: init existing directory', () => {
    const dir = '/tmp/nova-test-existingdir';
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true });
    fs.mkdirSync(dir, { recursive: true });
    run(`init ${dir}`);
    try {
      run(`init ${dir}`);
      assert.fail('should have thrown');
    } catch (e) {
      assert.ok(e.stderr.includes('already exists'), `stderr=${JSON.stringify(e.stderr)}`);
      assert.notEqual(e.status, 0);
    }
    fs.rmSync(dir, { recursive: true });
  });

  // ── formatAST: list_block ────────────────────────────────────
  it('ast list_block', () => {
    const tmp = '/tmp/nova-test-list.nv';
    fs.writeFileSync(tmp, '@ul { - a\n- b }', 'utf-8');
    const out = run(`ast ${tmp}`);
    assert.ok(out.includes('list_block'), `out=${JSON.stringify(out)}`);
    fs.unlinkSync(tmp);
  });

  // ── formatAST: table_block ───────────────────────────────────
  it('ast table_block', () => {
    const tmp = '/tmp/nova-test-table.nv';
    fs.writeFileSync(tmp, '@table { [["a"]] }', 'utf-8');
    const out = run(`ast ${tmp}`);
    assert.ok(out.includes('table_block'), `out=${JSON.stringify(out)}`);
    fs.unlinkSync(tmp);
  });

  // ── formatAST: macro_def ─────────────────────────────────────
  it('ast macro_def', () => {
    const tmp = '/tmp/nova-test-macro.nv';
    fs.writeFileSync(tmp, '@def greet(name) { @p "hi" }', 'utf-8');
    const out = run(`ast ${tmp}`);
    assert.ok(out.includes('macro_def'), `out=${JSON.stringify(out)}`);
    fs.unlinkSync(tmp);
  });

  // ── formatAST: schema_def ────────────────────────────────────
  it('ast schema_def', () => {
    const tmp = '/tmp/nova-test-schema.nv';
    fs.writeFileSync(tmp, '@schema(User) { id: Int @1 }', 'utf-8');
    const out = run(`ast ${tmp}`);
    assert.ok(out.includes('schema_def'), `out=${JSON.stringify(out)}`);
    fs.unlinkSync(tmp);
  });

  // ── formatAST: service_def ───────────────────────────────────
  it('ast service_def', () => {
    const tmp = '/tmp/nova-test-service.nv';
    fs.writeFileSync(tmp, '@service(API) { get() -> User }', 'utf-8');
    const out = run(`ast ${tmp}`);
    assert.ok(out.includes('service_def'), `out=${JSON.stringify(out)}`);
    fs.unlinkSync(tmp);
  });

  // ── formatAST: biblio_entry ──────────────────────────────────
  it('ast biblio_entry', () => {
    const tmp = '/tmp/nova-test-biblio.nv';
    fs.writeFileSync(tmp, '@bibliography { @entry(key: x) }', 'utf-8');
    const out = run(`ast ${tmp}`);
    assert.ok(out.includes('biblio_entry'), `out=${JSON.stringify(out)}`);
    fs.unlinkSync(tmp);
  });

  // ── formatAST: if_block ──────────────────────────────────────
  it('ast if_block', () => {
    const tmp = '/tmp/nova-test-if.nv';
    fs.writeFileSync(tmp, '@if(true) { @p "yes" }', 'utf-8');
    const out = run(`ast ${tmp}`);
    assert.ok(out.includes('if_block'), `out=${JSON.stringify(out)}`);
    fs.unlinkSync(tmp);
  });

  // ── formatAST: for_block ─────────────────────────────────────
  it('ast for_block', () => {
    const tmp = '/tmp/nova-test-for.nv';
    fs.writeFileSync(tmp, '@for(i in 3) { @p "#{i}" }', 'utf-8');
    const out = run(`ast ${tmp}`);
    assert.ok(out.includes('for_block'), `out=${JSON.stringify(out)}`);
    fs.unlinkSync(tmp);
  });

  // ── formatAST: use_block ─────────────────────────────────────
  it('ast use_block', () => {
    const tmp = '/tmp/nova-test-use.nv';
    fs.writeFileSync(tmp, '@use "some/module"', 'utf-8');
    const out = run(`ast ${tmp}`);
    assert.ok(out.includes('use_block'), `out=${JSON.stringify(out)}`);
    fs.unlinkSync(tmp);
  });

  // ── Error path: render error (cli.js:126-127) ───────────────
  it('error: render error', () => {
    const tmp = '/tmp/nova-test-render-error.nv';
    fs.writeFileSync(tmp, '@use "nonexistent-module-for-testing"', 'utf-8');
    try {
      run(tmp);
      assert.fail('should have thrown');
    } catch (e) {
      assert.ok(e.stderr.includes('nova:'), `stderr=${JSON.stringify(e.stderr)}`);
      assert.notEqual(e.status, 0);
    } finally {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    }
  });

  // ── formatAST: meta_block (inside @page) ──────────────────────
  it('ast meta_block', () => {
    const tmp = '/tmp/nova-test-meta-block.nv';
    fs.writeFileSync(tmp, '@page { @meta { title: "test" }  @p "hi" }', 'utf-8');
    const out = run(`ast ${tmp}`);
    assert.ok(out.includes('meta_block'), `out=${JSON.stringify(out)}`);
    assert.ok(out.includes('"test"'), `out=${JSON.stringify(out)}`);
    fs.unlinkSync(tmp);
  });

  // ── No args shows short help (cli-help.js:166-169) ───────────
  it('no args shows short help', () => {
    try {
      execSync(`node ${nova}`, {
        cwd: path.join(__dirname, '..'),
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      assert.fail('should have thrown');
    } catch (e) {
      assert.ok(e.stderr.includes('Usage:'), `stderr=${JSON.stringify(e.stderr)}`);
      assert.notEqual(e.status, 0);
    }
  });

  // ── Extra arg in build (cli-cmds.js:87) ─────────────────────
  it('build with extra arg', () => {
    const outPath = '/tmp/nova-test-extra.html';
    run(`build examples/builtins.nv --output ${outPath} extra_arg`);
    assert.ok(fs.existsSync(outPath));
    fs.unlinkSync(outPath);
  });

  // ── Default render with -i override (cli.js:114-120) ────────
  it('render with -i override', () => {
    const out = run('examples/math.nv -i examples/builtins.nv');
    assert.ok(out.includes('Builtins'), `out=${JSON.stringify(out.slice(0, 200))}`);
  });

  // ── Default render with extra non-flag arg (cli.js:118) ─────
  it('render with extra arg', () => {
    const out = run('examples/builtins.nv extra -i examples/math.nv');
    assert.ok(out.includes('<!DOCTYPE html>'), `out=${JSON.stringify(out.slice(0, 200))}`);
  });

  // ── watch: nonexistent file (cli-cmds.js:113) ───────────────
  it('error: watch nonexistent file', () => {
    try {
      run('watch nonexistent.nv');
      assert.fail('should have thrown');
    } catch (e) {
      assert.ok(e.stderr.includes('file not found'), `stderr=${JSON.stringify(e.stderr)}`);
      assert.notEqual(e.status, 0);
    }
  });

  // ── watch: detects file change and rebuilds (cli-cmds.js:99-153) ─
  it('watch rebuilds on file change', { timeout: 10_000 }, async () => {
    const tmpFile = '/tmp/nova-test-watch.nv';
    const tmpHtml = '/tmp/nova-test-watch.html';

    for (const f of [tmpFile, tmpHtml]) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }

    fs.writeFileSync(tmpFile, '@p hello', 'utf-8');

    const proc = spawn('node', [path.join(__dirname, '..', 'bin', 'nova.js'), 'watch', tmpFile], {
      cwd: path.join(__dirname, '..'),
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const out = { stdout: '', stderr: '' };
    proc.stdout.on('data', (d) => { out.stdout += d.toString(); });
    proc.stderr.on('data', (d) => { out.stderr += d.toString(); });

    let exited = false;
    proc.on('exit', () => { exited = true; });

    try {
      // Wait for initial build + watch setup
      await new Promise((r) => setTimeout(r, 500));

      // Modify the file
      fs.appendFileSync(tmpFile, '\n@p world', 'utf-8');

      // Wait for debounce (100ms) + rebuild
      await new Promise((r) => setTimeout(r, 600));

      // Send SIGINT to trigger graceful shutdown
      proc.kill('SIGINT');
      await new Promise((r) => setTimeout(r, 300));

      if (!exited) proc.kill('SIGKILL');

      const output = out.stdout + out.stderr;
      assert.ok(output.includes('rebuilt'), `expected "rebuilt" in output: ${JSON.stringify(output)}`);
      assert.ok(fs.existsSync(tmpHtml), `expected output file ${tmpHtml} to exist`);
    } finally {
      if (!exited) { proc.kill('SIGKILL'); }
      for (const f of [tmpFile, tmpHtml]) {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      }
    }
  });
});
