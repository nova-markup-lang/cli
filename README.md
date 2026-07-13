# Nova

**N**ested **O**rdered **V**ersatile **A**rchitecture — a programmable markup language.

Nova is not a simple mashup of HTML, YAML, and TeX. It abstracts their strengths into a **unified node model** — everything is a **functional Block** with attributes and children.

---

## 安装 / Install

### npm (recommended)
```bash
npm install -g @nova-lang/cli
nova build examples/sample.nv
```

---

## CLI Usage

```bash
nova <file>                # Render .nv file to HTML (stdout)
nova build <file>          # Render to .html file
nova build <file> -o out   # Specify output path
nova lex <file>            # Show token stream (debug)
nova ast <file>            # Show AST structure (debug)
nova watch <file>          # Watch file and auto-rebuild
nova init [dir]            # Scaffold new Nova project
nova help                  # Show full usage
nova -i                    # Read from stdin
```

### Options

| Flag | Description |
|------|-------------|
| `-i, --input <file>` | Input .nv file |
| `-o, --output <file>` | Output file path (build) |
| `-p, --pretty` | Pretty-print HTML |
| `-h, --help` | Show help |
| `-v, --version` | Show version |

---

## Packages / Standard Library

Nova ships with a rich standard library. Load with `@use "nova/std"` or import individual packages:

### Core (`packages/std/`)

| Package | Description |
|---------|-------------|
| `std/sugar` | Truthiness, comparison, string helpers, presence checks |
| `std/functional` | `pipe`, `compose`, `map`, `filter`, `reduce`, `curry`, `memoize`, `debounce` |
| `std/control` | `when`, `unless`, `switch`, `cond`, `if-else`, `try-catch`, `retry`, `delay` |
| `std/types` | Type checking, conversion, JSON, clone, comparison |
| `std/strings` | String manipulation utilities |
| `std/math` | Math helpers |
| `std/lists` | List operations |
| `std/datetime` | Date/time formatting, math, comparisons, ranges |
| `std/encoding` | Base64, URL, hex encoding |
| `std/colors` | Named colors utility |
| `std/random` | Random generation |
| `std/json` | JSON read/write utilities |
| `std/io` | File I/O helpers |
| `std/plot` | Plotting primitives |
| `std/components` | Reusable UI components |

### Data (`packages/data/`)

| Package | Description |
|---------|-------------|
| `data/csv` | CSV parsing and generation |
| `data/json` | JSON processing |
| `data/yaml` | YAML processing |
| `data/sql` | SQL query generation |
| `data/excel` | Excel file support |
| `data/stats` | Statistics functions |
| `data/transform` | Data transformation pipelines |

### Schema (`packages/schema/`)

| Package | Description |
|---------|-------------|
| `schema/types` | Type system definitions |
| `schema/api` | API specification |
| `schema/openapi` | OpenAPI code generation |
| `schema/grpc` | gRPC/Protobuf code generation |
| `schema/graphql` | GraphQL schema generation |
| `schema/db` | Database schema generation |
| `schema/codegen` | Multi-language code generation |
| `schema/validation` | Validation rule generation |

### UI (`packages/ui/`)

| Package | Description |
|---------|-------------|
| `ui/layout` | Layout components |
| `ui/typography` | Typography components |
| `ui/form` | Form components |
| `ui/navigation` | Navigation components |
| `ui/surface` | Surface/card components |
| `ui/media` | Media components |
| `ui/feedback` | Feedback/alert components |

### Other

| Package | Description |
|---------|-------------|
| `nova/http` | HTTP client (via `@use "@nova-lang/http"` or `@use "nova/http"`) |
| `nova/crypto` | Cryptography (hash, HMAC, AES, Base64, UUID) |
| `nova/html` | HTML rendering utilities |
| `nova/markdown` | Markdown conversion |
| `nova/fs` | Filesystem operations |

---

## Nova 语法规范 v1.0 / Language Specification

### 核心理念 / Core Design

- **一切皆块 / Everything is a Block** — document elements, metadata, styles, data types, and macros all share one syntax form.
- **缩进定界 / Indentation-based** — block content is delimited by indentation (like YAML/Python), no closing tags needed.
- **标签即函数 / Tags are Functions** — block types are invoked with `@command`, attributes in `()`, children in indented `{}` — **functional markup**.
- **双模数据 / Dual-mode Data** — natural inline writing for prose, compact CSV-like tables or external references for data.
- **强类型可编译 / Strongly Typed** — embed type definitions and interfaces, generate code or validate data directly.
- **数学与宏不变质 / Math & Macros** — retains TeX's powerful typesetting, unified into one syntax.

English · [中文](#nova-语法规范-v10)

---

### 1. 基础词法 / Lexical Basics

```nova
// single-line comment
/* multi-line
    comment */

// document metadata
@meta {
    title: "Nova Example"
    author: Li Hua
    date: 2026-06-20
}

// importing external packages
@use "nova/std"
@use "nova/schema/codegen"
```

| Token | Examples | Notes |
|-------|----------|-------|
| 字符串 / String | `"double"` `'single'` | Supports `#{...}` interpolation |
| 数字 / Number | `42` `3.14` `6.02e23` `0xAB` | Integer, float, hex, scientific |
| 布尔与空 / Bool & Null | `true` `false` `null` | |
| 标识符 / Identifier | `[a-zA-Z_][a-zA-Z0-9_-]*` | |

---

### 2. 块语法 / Block Syntax

A block's basic form:

```nova
@BlockName(attr1: val, attr2: val) optional inline text {
    child block 1
    child block 2
}
```

- **No children** → omit braces: `@image(src: "photo.png", alt: "avatar")`
- **Anonymous block** → unnamed container, acts like `<div>` or YAML mapping.
- **Attributes** in `()`, comma-separated, `:` or `=` for key-value pairs, boolean attrs can omit value.
- **Children** must be indented 2 spaces deeper than parent.

#### 示例 / Example

```nova
@page {
    @header {
        @title "Nova Language Manual"
        @author "Li Hua"
    }
    @body {
        @section(id: "intro") {
            @p "Nova is a new programmable markup language."
        }
    }
}
```

Equivalent to HTML `<page><header><title>...</title>`… but without closing tags, structure clearly expressed by indentation.

---

### 3. 内联元素与格式 / Inline Elements & Formatting

Inline content uses `@tag{ text }` or `@tag(attrs){ text }`:

```nova
Text with @em{emphasis} and @strong{bold},
a @a(href: "https://nova-lang.org"){link} and @code{print(x)}.
```

Similar to TeX's `\emph{...}`, but with unified attribute syntax.

**Math** — TeX syntax embedded directly:
- Inline: `$E = mc^2$`
- Display: `$$ \sum_{i=1}^n i = \frac{n(n+1)}{2} $$`
- Block form: `@equation { x = \frac{-b \pm \sqrt{b^2-4ac}}{2a} }`

---

### 4. 列表与映射 / Lists & Maps

**Unordered** (`-` or `*`):
```nova
@ul {
    - Apple
    - Banana
    - Orange
}
```

**Ordered** (`+`):
```nova
@ol {
    + Step one
    + Step two
}
```

**Maps** — key-value pairs:
```nova
@config {
    host: "localhost"
    port: 8080
    timeout: 30s
}
```

List items can be blocks themselves:
```nova
- @p "First point with details"
  @note "Supplementary info"
- @p "Second point"
```

---

### 5. 表格系统 / Tables

#### 5.1 Inline 2D Array (CSV style)
```nova
@table {
    [["Name", "Age", "City"],
     ["Alice", 30, "Beijing"],
     ["Bob", 25, "Shanghai"]]
}
```

#### 5.2 Block table with headers
```nova
@table {
    @header { Name, Age, City }
    @row { Alice, 30, Beijing }
    @row { Bob, 25, Shanghai }
}
```

#### 5.3 External data reference
```nova
@table(src: @csv("data/measurements.csv"), caption: "Measurement Data")
```

---

### 6. 宏与变量 / Macros & Variables

Define macros with `@def` or `@macro`, supporting positional, keyword, and block parameters.

```nova
@def greet(name) {
    @p "Hello, #{name}!"
}

@def framed(title: String = "Notice", @content) {
    @div(style: "border") {
        @strong "#{title}"
        @content
    }
}

@greet("World")
@framed("Warning") {
    This is important information.
}
```

Calls are syntactically identical to regular blocks — **markup is code**.

---

### 7. 类型定义与代码生成 / Types & Code Generation

Define strongly-typed schemas for code generation, data validation, or API contracts.

```nova
@schema(Person) {
    id: Int32 @1
    name: String @2 = ""
    email: String? @3       // ? means optional
    tags: List<String> @4
}

@service(UserAPI) {
    getUser(id: Int32) -> Person
    listUsers() -> List<Person>
    updateUser(id: Int32, data: UpdateMask) -> Person
}
```

The compiler can output Go structs, Protobuf, JSON Schema, or Python dataclasses.

---

### 8. 交叉引用与参考文献 / Cross-references & Bibliography

- **Label**: `@label(identifier)`
- **Reference**: `@ref(identifier)`
- **Citation**: `@cite(key)`

```nova
@chapter(id: "intro") {
    @title "Introduction"
    @label(sec:intro)
}

See @ref(sec:intro) for discussion. This method originates from @cite(lamport94).

@bibliography {
    @entry(key: lamport94, type: book,
            author: "Leslie Lamport",
            title: "LATEX: A Document Preparation System",
            year: 1994)
}
```

---

### 9. 流程控制 / Flow Control

- **Conditional**: `@if(condition) { ... }` `@else { ... }` `@else @if(...) { ... }`
- **Negation**: `!` prefix or `not` keyword
- **Defined check**: `@defined(variable)`
- **Comparison**: `==`, `!=`
- **Loop**: `@for(item in list) { ... }`

```nova
@if(@defined(debug)) {
    @warn "Debug mode: #{value}"
}

@if(not visible) {
    @p "Hidden section"
}
@else @if(highlighted) {
    @p "Highlighted section"
}
@else {
    @p "Default section"
}

@ul {
    @for(user in users) {
        - @strong(user.name) (#{user.email})
    }
}
```

Documents become **living documents** with lightweight logic, not just static text.

---

### 10. 完整综合示例 / Complete Example

```nova
@use "nova/std"
@use "nova/std/plot"

@meta {
    title: "Nova Language Whitepaper"
    authors: ["Li Hua", "Zhang Wei"]
    version: 1.0
}

@page {
    @title "Nova Language Whitepaper"

    @abstract {
        Nova unifies document and data, providing an unprecedented authoring experience.
        See @ref(sec:design) for details.
    }

    @chapter(id: "intro") @label(sec:intro) {
        @p "This paper describes Nova's syntax and design philosophy."
        @p "Math example: conservation of energy $E = mc^2$."
    }

    @chapter(id: "design") @label(sec:design) {
        @p "Core architecture is based on unified functional blocks."
        @table(caption: "Language Comparison") {
            @header { Feature, HTML, YAML, TeX, Nova }
            @row { Tags, ✅, ❌, ✅, ✅ Functional }
            @row { Indentation, ❌, ✅, Partial, ✅ }
            @row { Math, ❌, ❌, ✅, ✅ }
            @row { Type Defs, ❌, ❌, ❌, ✅ }
        }
    }

    @chapter(id: "api") {
        @p "Data model definition:"
        @schema(Measurement) {
            sensor_id: Int32 @1
            value: Float64 @2 = 0.0
            unit: String @3 = "mV"
        }
    }

    @bibliography {
        @entry(key: nova2026, title: "Nova Language Spec", year: 2026)
    }
}
```
