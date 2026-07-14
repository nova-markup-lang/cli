// @ts-check
const { escape } = require("./render-util");

function tokenizeWithPatterns(code, patterns) {
  let result = "";
  let i = 0;
  for (const p of patterns) {
    if (!p.re.sticky) {
      p.re = new RegExp(p.re.source, "y");
    }
  }
  while (i < code.length) {
    let matched = false;
    for (const p of patterns) {
      p.re.lastIndex = i;
      const m = p.re.exec(code);
      if (m) {
        result += `<span class="hl-${p.type}">${escape(m[0])}</span>`;
        i += m[0].length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      result += escape(code[i]);
      i++;
    }
  }
  return result;
}

const JS_PATTERNS = [
  { type: "comment", re: /\/\/[^\n]*|\/\*[\s\S]*?\*\// },
  { type: "string", re: /`(?:[^`\\]|\\.)*`|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/ },
  { type: "number", re: /\b\d+\.?\d*(?:[eE][+-]?\d+)?\b/ },
  {
    type: "keyword",
    re: /\b(?:const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|typeof|instanceof|class|import|export|from|async|await|yield|throw|try|catch|finally|this|super|void|delete|in|of|default|null|undefined|true|false)\b/,
  },
  {
    type: "builtin",
    re: /\b(?:console|Math|JSON|Array|Object|String|Number|Boolean|Date|RegExp|Map|Set|Promise|Error|parseInt|parseFloat|setTimeout|setInterval|fetch|require|module|process)\b/,
  },
];

const PY_PATTERNS = [
  { type: "comment", re: /#[^\n]*/ },
  { type: "string", re: /'''[\s\S]*?'''|"""[\s\S]*?"""|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/ },
  { type: "number", re: /\b\d+\.?\d*(?:[eE][+-]?\d+)?\b/ },
  {
    type: "keyword",
    re: /\b(?:def|class|return|if|else|elif|for|while|import|from|as|try|except|finally|raise|with|yield|lambda|pass|break|continue|and|or|not|in|is|None|True|False|self|async|await|print|range|len)\b/,
  },
  {
    type: "builtin",
    re: /\b(?:list|dict|set|tuple|str|int|float|bool|type|super|open|zip|map|filter|reversed|enumerate|sorted|hasattr|getattr|setattr)\b/,
  },
];

const HTML_PATTERNS = [
  { type: "comment", re: /<!--[\s\S]*?-->/ },
  { type: "string", re: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/ },
  { type: "tag", re: /<\/?[a-zA-Z][\w-]*(?:\s[^>]*)?\/?>/ },
  {
    type: "attr",
    re: /\b(?:class|id|style|src|href|alt|title|name|type|value|placeholder|disabled|checked|selected|data-\w+)\b(?=\s*=)/,
  },
  { type: "keyword", re: /&[a-z]+;/ },
];

const CSS_PATTERNS = [
  { type: "comment", re: /\/\*[\s\S]*?\*\// },
  { type: "string", re: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/ },
  { type: "number", re: /\b\d+\.?\d*(?:px|em|rem|%|vh|vw|pt|s|ms)?\b/ },
  { type: "keyword", re: /(?:^|\s)([a-z-]+)(?=\s*:)/m },
  {
    type: "keyword",
    re: /\b(?:!important|inherit|initial|auto|none|block|inline|flex|grid|hidden|visible|absolute|relative|fixed|sticky|center|left|right|top|bottom|cover|contain|repeat|no-repeat)\b/,
  },
  { type: "builtin", re: /#[0-9a-fA-F]{3,8}\b/ },
];

const BASH_PATTERNS = [
  { type: "comment", re: /#[^\n]*/ },
  { type: "string", re: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`/ },
  { type: "number", re: /\b\d+\b/ },
  {
    type: "keyword",
    re: /\b(?:if|then|else|elif|fi|for|while|do|done|case|esac|function|return|exit|export|source|local|in|cd|echo|printf|read|set|unset|trap|exec|eval)\b/,
  },
  {
    type: "builtin",
    re: /\b(?:ls|cat|grep|sed|awk|find|cp|mv|rm|mkdir|touch|chmod|chown|ps|kill|top|df|du|tar|gzip|git|npm|node|python|make|curl|wget)\b/,
  },
];

const JSON_PATTERNS = [
  { type: "string", re: /"(?:[^"\\]|\\.)*"/ },
  { type: "number", re: /\b-?\d+\.?\d*(?:[eE][+-]?\d+)?\b/ },
  { type: "keyword", re: /\b(?:true|false|null)\b/ },
];

const CPP_PATTERNS = [
  { type: "comment", re: /\/\/[^\n]*|\/\*[\s\S]*?\*\// },
  { type: "string", re: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/ },
  { type: "number", re: /\b\d+\.?\d*(?:[eE][+-]?\d+)?[fFlLuU]*\b/ },
  {
    type: "keyword",
    re: /\b(?:int|long|short|char|float|double|void|bool|auto|const|static|virtual|override|explicit|inline|template|typename|class|struct|enum|union|namespace|using|public|private|protected|if|else|for|while|do|switch|case|break|continue|return|new|delete|throw|try|catch|include|define|nullptr|true|false|this|friend|operator|sizeof|typedef|export|extern|noexcept|constexpr|decltype|mutable|register|signed|unsigned|volatile)\b/,
  },
  {
    type: "builtin",
    re: /\b(?:cout|cin|cerr|clog|endl|string|vector|map|set|list|queue|stack|pair|make_pair|make_shared|make_unique|shared_ptr|unique_ptr|weak_ptr|printf|scanf|malloc|calloc|realloc|free|fopen|fclose|fread|fwrite|fprintf|fscanf|sprintf|sscanf|strlen|strcpy|strcat|strcmp|memcpy|memset|sizeof|assert|std)\b/,
  },
];

const JAVA_PATTERNS = [
  { type: "comment", re: /\/\/[^\n]*|\/\*[\s\S]*?\*\// },
  { type: "string", re: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/ },
  { type: "number", re: /\b\d+\.?\d*(?:[eE][+-]?\d+)?[fLlLdD]?\b/ },
  {
    type: "keyword",
    re: /\b(?:public|private|protected|class|interface|enum|extends|implements|abstract|final|static|void|int|long|short|byte|char|float|double|boolean|if|else|for|while|do|switch|case|break|continue|return|new|throw|throws|try|catch|finally|import|package|super|this|null|true|false|instanceof|synchronized|volatile|transient|native|strictfp|assert|enum|record|var|yield|sealed|permits)\b/,
  },
  {
    type: "builtin",
    re: /\b(?:String|Integer|Long|Double|Float|Boolean|Character|Byte|Short|Object|Class|System|Math|Arrays|List|ArrayList|Map|HashMap|Set|HashSet|Collection|Collections|Optional|Stream|Collectors|Function|Consumer|Predicate|Supplier|Runnable|Thread|Exception|RuntimeException|Error|Throwable)\b/,
  },
];

const GO_PATTERNS = [
  { type: "comment", re: /\/\/[^\n]*|\/\*[\s\S]*?\*\// },
  { type: "string", re: /"(?:[^"\\]|\\.)*"|`[^`]*`/ },
  { type: "number", re: /\b\d+\.?\d*(?:[eE][+-]?\d+)?[i]?\b/ },
  {
    type: "keyword",
    re: /\b(?:func|return|if|else|for|range|switch|case|break|continue|go|defer|select|chan|interface|struct|type|map|var|const|package|import|fallthrough|default|goto|nil|true|false|make|new|append|len|cap|copy|close|delete|panic|recover|print|println|printf|error|string|int|int8|int16|int32|int64|uint|uint8|uint16|uint32|uint64|float32|float64|bool|byte|rune|complex64|complex128)\b/,
  },
  {
    type: "builtin",
    re: /\b(?:fmt|json|http|io|os|log|time|sync|strings|strconv|bytes|errors|sort|math|net|path|filepath|reflect|regexp|testing|context|encoding|database|sql)\b/,
  },
];

const RUST_PATTERNS = [
  { type: "comment", re: /\/\/[^\n]*|\/\*[\s\S]*?\*\// },
  { type: "string", re: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|r#"[^"]*"#/ },
  {
    type: "number",
    re: /\b\d+\.?\d*(?:[eE][+-]?\d+)?(?:f32|f64|u8|u16|u32|u64|i8|i16|i32|i64|usize|isize)?\b/,
  },
  {
    type: "keyword",
    re: /\b(?:fn|let|mut|const|if|else|for|while|loop|match|return|break|continue|struct|enum|trait|impl|mod|use|pub|crate|self|super|where|as|in|ref|move|async|await|unsafe|dyn|type|static|extern|macro_rules|true|false|Some|None|Ok|Err|null|abstract|become|box|do|final|override|priv|try|typeof|unsized|virtual|yield)\b/,
  },
  {
    type: "builtin",
    re: /\b(?:Vec|HashMap|HashSet|String|Option|Result|Box|Rc|Arc|Cell|RefCell|Mutex|RwLock|Path|PathBuf|OsString|OsStr|Duration|Instant|SystemTime|Iterator|IntoIterator|From|Into|Clone|Copy|Debug|Display|Eq|PartialEq|Ord|PartialOrd|Hash|Default|Deref|Drop|Sized)\b/,
  },
];

const RUBY_PATTERNS = [
  { type: "comment", re: /#[^\n]*|^=begin[\s\S]*?^=end/m },
  { type: "string", re: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`/ },
  { type: "number", re: /\b\d+\.?\d*(?:[eE][+-]?\d+)?\b/ },
  {
    type: "keyword",
    re: /\b(?:def|class|module|if|else|elsif|unless|case|when|then|for|while|until|do|end|return|break|next|redo|retry|yield|begin|rescue|ensure|raise|throw|catch|super|self|nil|true|false|and|or|not|defined\?|alias|undef|require|include|extend|prepend|attr_reader|attr_writer|attr_accessor|private|protected|public|module_function|lambda|proc|block_given\?|__FILE__|__LINE__|__ENCODING__)\b/,
  },
  {
    type: "builtin",
    re: /\b(?:puts|print|p|gets|chomp|chop|to_s|to_i|to_f|to_a|to_h|to_sym|inspect|length|size|each|map|select|reject|reduce|inject|sort|uniq|flatten|compact|empty\?|include\?|any\?|all\?|nil\?|respond_to\?|send|public_send|new|initialize|attr|attr_reader|attr_writer|attr_accessor|raise|fail|catch|throw|loop|sleep|require|load|autoload|private|protected|public|module_function|alias_method|undef_method|define_method|class_eval|instance_eval|module_eval|binding|eval|local_variables|instance_variables|class_variables|global_variables|constants|methods|private_methods|protected_methods|public_methods|singleton_methods|instance_methods)\b/,
  },
];

const PHP_PATTERNS = [
  { type: "comment", re: /\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*/ },
  { type: "string", re: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/ },
  { type: "number", re: /\b\d+\.?\d*(?:[eE][+-]?\d+)?\b/ },
  {
    type: "keyword",
    re: /\b(?:function|class|interface|trait|enum|abstract|final|public|private|protected|static|const|if|else|elseif|for|foreach|while|do|switch|case|break|continue|return|new|throw|try|catch|finally|namespace|use|require|include|require_once|include_once|declare|strict_types|extends|implements|readonly|match|fn|yield|array|callable|iterable|string|int|float|bool|void|null|true|false|self|parent|static|echo|print|die|exit|var_dump|isset|unset|empty|defined|define|eval|list|global|and|or|xor|instanceof|clone|die|exit|__FILE__|__LINE__|__CLASS__|__FUNCTION__|__METHOD__|__NAMESPACE__|__DIR__|__TRAIT__)\b/,
  },
  { type: "builtin", re: /\b(?:\\?[A-Z][a-zA-Z]*(?:::\$?[a-zA-Z_]\w*)?|\$[a-zA-Z_]\w*)\b/ },
];

const HIGHLIGHTERS = {
  js: JS_PATTERNS,
  javascript: JS_PATTERNS,
  ts: JS_PATTERNS,
  typescript: JS_PATTERNS,
  py: PY_PATTERNS,
  python: PY_PATTERNS,
  html: HTML_PATTERNS,
  xml: HTML_PATTERNS,
  svg: HTML_PATTERNS,
  css: CSS_PATTERNS,
  bash: BASH_PATTERNS,
  sh: BASH_PATTERNS,
  shell: BASH_PATTERNS,
  json: JSON_PATTERNS,
  cpp: CPP_PATTERNS,
  "c++": CPP_PATTERNS,
  c: CPP_PATTERNS,
  java: JAVA_PATTERNS,
  go: GO_PATTERNS,
  rust: RUST_PATTERNS,
  rs: RUST_PATTERNS,
  ruby: RUBY_PATTERNS,
  rb: RUBY_PATTERNS,
  php: PHP_PATTERNS,
};

/** @param {string} code @param {string} lang @returns {string} */
function highlight(code, lang) {
  const patterns = HIGHLIGHTERS[lang];
  if (patterns) return tokenizeWithPatterns(code, patterns);
  return escape(code);
}

module.exports = { highlight };
