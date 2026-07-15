# Contributing to Nova

Thank you for your interest in contributing to Nova! This document outlines how to set up the project locally, run tests, and submit changes.

---

## Prerequisites

- [Node.js](https://nodejs.org/) >= 18
- npm (ships with Node.js)

---

## Local Setup

```bash
# Clone the repository
git clone https://github.com/nova-markup-lang/cli.git
cd cli

# Install dependencies
npm install

# Link the CLI globally (optional)
npm link
```

---

## Project Structure

```
cli/
├── bin/          # CLI entry point (nova.js)
├── lib/          # Core library
│   ├── lexer.js
│   ├── parser.js
│   ├── interpreter.js
│   ├── renderer.js
│   ├── render-latex.js
│   ├── cli.js
│   └── ...
├── test/         # Tests (node:test)
├── examples/     # Sample .nv files
├── packages/     # Standard library packages
└── package.json
```

---

## Available Scripts

| Command                  | Description                                |
|--------------------------|--------------------------------------------|
| `npm test`               | Run all tests (`node --test`)              |
| `npm run coverage`       | Run tests with coverage report             |
| `npm run lint`           | Check code style with ESLint               |
| `npm run lint:fix`       | Auto-fix ESLint issues                     |
| `npm run format`         | Check formatting with Prettier             |
| `npm run format:write`   | Auto-format with Prettier                  |
| `npm run typecheck`      | Run TypeScript type checking (`tsc`)       |

### Running Tests

```bash
# Run all tests
npm test

# Run a single test file
node --test test/lexer.test.js

# Run tests with coverage
npm run coverage

# Run tests in watch mode
node --test --watch test/parser.test.js
```

Tests use Node's built-in [`node:test`](https://nodejs.org/api/test.html) framework with `node:assert`. No external test runner is required.

---

## Coding Conventions

- **ES5 / CommonJS** — use `require()` / `module.exports`, not ES modules
- **JSDoc types** — annotate with `// @ts-check` and JSDoc for type safety
- **2-space indentation** — configured in `.editorconfig` and `.prettierrc`
- **Semicolons** — required
- **Double quotes** — prefer `"double quotes"` for strings
- **Trailing commas** — use trailing commas where allowed
- **No unused variables** — lint will warn; prefix unused params with `_`

### Example

```js
// @ts-check
const { tokenize } = require("./lexer");

/**
 * @param {string} source
 * @returns {Array}
 */
function processSource(source) {
  const tokens = tokenize(source);
  return tokens;
}

module.exports = { processSource };
```

---

## Adding Tests

Tests live in `test/` and use the `node:test` framework:

```js
const { describe, it } = require("node:test");
const assert = require("node:assert");

describe("feature name", () => {
  it("should do something", () => {
    const result = myFunction("input");
    assert.strictEqual(result, "expected");
  });
});
```

- Place new tests in `test/<module>.test.js`
- Name test files after the module they test (e.g., `lexer.test.js`)
- Use descriptive `it()` labels
- Cover edge cases, not just the happy path

---

## How to Submit Changes

1. **Fork** the repository on GitHub.
2. **Create a feature branch** from `main`:
   ```bash
   git checkout -b feat/my-feature
   ```
3. **Make your changes** — keep them focused and well-scoped.
4. **Run the checks**:
   ```bash
   npm run lint
   npm run format
   npm test
   ```
5. **Commit** with a clear message:
   ```bash
   git commit -m "feat: add support for inline SVG blocks"
   ```
   We follow [Conventional Commits](https://www.conventionalcommits.org/) loosely — prefix with `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`.
6. **Push** to your fork and open a **Pull Request** against `main`.
7. In the PR description, explain **what** and **why**, and reference any related issues.

---

## Code of Conduct

Please be respectful and constructive. Review the [SECURITY.md](SECURITY.md) for security-related reporting.

---

## Questions?

Open an issue at [github.com/nova-markup-lang/cli/issues](https://github.com/nova-markup-lang/cli/issues).
