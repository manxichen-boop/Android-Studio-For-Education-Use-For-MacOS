/* "Kotlin Edu" — a teaching-sized Kotlin subset that is checked, translated to JavaScript and run
 * against a fake Android runtime. It is NOT a real Kotlin compiler: it supports the patterns that
 * beginner Android code uses (findViewById, click listeners, if/else, string templates, Toast, Log,
 * lifecycle callbacks) and reports the errors students most often hit, with real-looking messages. */
(function () {
  // ---------- Kotlin-ish helpers on built-in types (non-enumerable) ----------
  class KtException extends Error {
    constructor(kName, msg) { super(msg); this.kName = kName; }
  }
  function def(proto, name, fn) {
    if (!Object.prototype.hasOwnProperty.call(proto, name)) Object.defineProperty(proto, name, { value: fn, configurable: true, writable: true });
  }
  const S = String.prototype, N = Number.prototype, Ar = Array.prototype;
  def(S, 'isEmpty', function () { return this.length === 0; });
  def(S, 'isNotEmpty', function () { return this.length > 0; });
  def(S, 'isBlank', function () { return this.trim().length === 0; });
  def(S, 'isNotBlank', function () { return this.trim().length > 0; });
  def(S, 'contains', function (s, ignoreCase) { return ignoreCase ? this.toLowerCase().includes(String(s).toLowerCase()) : this.includes(s); });
  def(S, 'toInt', function () {
    const s = String(this);
    if (!/^[+-]?\d+$/.test(s)) throw new KtException('java.lang.NumberFormatException', `For input string: "${s}"`);
    return parseInt(s, 10);
  });
  def(S, 'toIntOrNull', function () { return /^[+-]?\d+$/.test(String(this)) ? parseInt(this, 10) : null; });
  def(S, 'toDouble', function () {
    const s = String(this);
    if (s.trim() === '' || isNaN(Number(s))) throw new KtException('java.lang.NumberFormatException', s.trim() === '' ? 'empty String' : `For input string: "${s}"`);
    return Number(s);
  });
  def(S, 'toDoubleOrNull', function () { const s = String(this); return s.trim() === '' || isNaN(Number(s)) ? null : Number(s); });
  def(S, 'substringBefore', function (d) { const i = this.indexOf(d); return i < 0 ? String(this) : this.slice(0, i); });
  def(S, 'substringAfter', function (d) { const i = this.indexOf(d); return i < 0 ? String(this) : this.slice(i + d.length); });
  def(S, 'uppercase', function () { return this.toUpperCase(); });
  def(S, 'lowercase', function () { return this.toLowerCase(); });
  def(S, 'reversed', function () { return [...this].reverse().join(''); });
  def(S, 'equals', function (o, ic) { return ic ? this.toLowerCase() === String(o).toLowerCase() : String(this) === String(o); });
  def(N, 'toInt', function () { return Math.trunc(this); });
  def(N, 'toDouble', function () { return Number(this); });
  def(N, 'toFloat', function () { return Number(this); });
  def(N, 'coerceAtLeast', function (m) { return Math.max(this, m); });
  def(N, 'coerceAtMost', function (m) { return Math.min(this, m); });
  def(N, 'coerceIn', function (a, b) { return Math.min(Math.max(this, a), b); });
  def(Ar, 'isEmpty', function () { return this.length === 0; });
  def(Ar, 'isNotEmpty', function () { return this.length > 0; });
  def(Ar, 'joinToString', function (sep = ', ') { return this.join(sep); });
  def(Ar, 'add', function (x) { this.push(x); return true; });
  def(Ar, 'first', function () { if (!this.length) throw new KtException('java.util.NoSuchElementException', 'List is empty.'); return this[0]; });
  def(Ar, 'last', function () { if (!this.length) throw new KtException('java.util.NoSuchElementException', 'List is empty.'); return this[this.length - 1]; });
  def(Ar, 'sum', function () { return this.reduce((a, b) => a + b, 0); });
  def(Ar, 'random', function () { return this[Math.floor(Math.random() * this.length)]; });
  def(Ar, 'shuffled', function () { const a = this.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; });
  def(Ar, 'get', function (i) {
    if (i < 0 || i >= this.length) throw new KtException('java.lang.IndexOutOfBoundsException', `Index ${i} out of bounds for length ${this.length}`);
    return this[i];
  });

  // ---------- source utilities ----------
  // Replace comments with spaces (keeping newlines so line numbers stay the same).
  function stripComments(src) {
    let out = '', i = 0, inStr = false;
    while (i < src.length) {
      const c = src[i], n = src[i + 1];
      if (inStr) { out += c; if (c === '\\') { out += n || ''; i += 2; continue; } if (c === '"' || c === '\n') inStr = false; i++; continue; }
      if (c === '"') { inStr = true; out += c; i++; continue; }
      if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') { out += ' '; i++; } continue; }
      if (c === '/' && n === '*') { i += 2; out += '  '; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++; } i += 2; out += '  '; continue; }
      out += c; i++;
    }
    return out;
  }
  // Find the index of the brace matching the "{" at position open (naive string skipping).
  function matchBrace(s, open) {
    let d = 0, inStr = false;
    for (let i = open; i < s.length; i++) {
      const c = s[i];
      if (inStr) { if (c === '\\') i++; else if (c === '"' || c === '`') inStr = false; continue; }
      if (c === '"' || c === '`') { inStr = true; continue; }
      if (c === '{') d++;
      else if (c === '}') { d--; if (d === 0) return i; }
    }
    return -1;
  }
  const lineOf = (s, idx) => s.slice(0, idx).split('\n').length;
  const colOf = (s, idx) => idx - s.lastIndexOf('\n', idx - 1);

  // Kotlin string literal -> JS template literal (recursive for ${...} with nested strings).
  function convertStrings(s) {
    let out = '', i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === '\'' ) { // char literal
        const m = s.slice(i).match(/^'(\\.|[^'\\])'/);
        if (m) { out += m[0]; i += m[0].length; continue; }
      }
      if (c !== '"') { out += c; i++; continue; }
      if (s.startsWith('"""', i)) { // raw string
        const end = s.indexOf('"""', i + 3);
        const body = s.slice(i + 3, end < 0 ? s.length : end);
        out += '`' + body.replace(/`/g, '\\`').replace(/\$\{/g, '${').replace(/\$([A-Za-z_]\w*)/g, '${$1}') + '`';
        i = end < 0 ? s.length : end + 3; continue;
      }
      i++; let body = '';
      while (i < s.length && s[i] !== '"' && s[i] !== '\n') {
        if (s[i] === '\\') { body += s[i] === '\\' && s[i + 1] === '$' ? '\\$' : s[i] + (s[i + 1] || ''); i += 2; continue; }
        if (s[i] === '`') { body += '\\`'; i++; continue; }
        if (s[i] === '$' && s[i + 1] === '{') {
          let d = 0, j = i + 1;
          for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } }
          body += '${' + convertStrings(s.slice(i + 2, j)) + '}';
          i = j + 1; continue;
        }
        if (s[i] === '$' && /[A-Za-z_]/.test(s[i + 1] || '')) {
          const m = s.slice(i + 1).match(/^[A-Za-z_]\w*/)[0];
          body += '${' + m + '}'; i += 1 + m.length; continue;
        }
        body += s[i]; i++;
      }
      out += '`' + body + '`'; i++;
    }
    return out;
  }

  const LAMBDA_FUNS = ['setOnClickListener', 'setOnLongClickListener', 'setOnCheckedChangeListener', 'addTextChangedListener',
    'forEach', 'forEachIndexed', 'repeat', 'let', 'also', 'filter', 'map', 'postDelayed', 'post', 'runOnUiThread'];

  function convertLambdas(s) {
    const re = new RegExp(`\\b(${LAMBDA_FUNS.join('|')})\\s*(\\(([^()]*)\\))?\\s*\\{`, 'g');
    const hits = []; let m;
    while ((m = re.exec(s))) hits.push({ idx: m.index, len: m[0].length, name: m[1], args: m[3] });
    for (let h = hits.length - 1; h >= 0; h--) {
      const { idx, len, name, args } = hits[h];
      const open = idx + len - 1;
      const close = matchBrace(s, open);
      if (close < 0) continue;
      let inner = s.slice(open + 1, close);
      let params = 'it';
      const pm = inner.match(/^[ \t]*([\w, \t]*?)[ \t]*->/);
      if (pm) { params = pm[1].trim() || '_'; inner = inner.slice(pm[0].length); }
      const call = name === 'repeat' ? `__repeat(${args}, (${params}) => {` : args != null && args.trim() ? `${name}(${args}, (${params}) => {` : `${name}((${params}) => {`;
      s = s.slice(0, idx) + call + inner + '})' + s.slice(close + 1);
    }
    return s.replace(/\(\{/g, '(() => {'); // postDelayed({ ... }, 1000)
  }

  // ---------- compile ----------
  function compile(src, ctx) {
    const errors = [], warnings = [];
    const err = (idx, msg) => errors.push({ line: lineOf(src, idx), col: colOf(src, idx), msg });
    const warn = (idx, msg) => warnings.push({ line: lineOf(src, idx), col: colOf(src, idx), msg });
    let s = stripComments(src);

    // --- static checks (on comment-free source) ---
    let open = 0;
    for (const ch of s.replace(/"(?:\\.|[^"\\\n])*"/g, '""')) { if (ch === '{') open++; if (ch === '}') open--; }
    if (open > 0) err(s.length, "Expecting '}'");
    if (open < 0) err(s.lastIndexOf('}'), "Expecting a top level declaration");

    const cls = s.match(/class\s+(\w+)\s*:\s*(\w+)\s*\(\s*\)\s*\{/);
    if (!cls) err(0, "Edu: expected 'class MainActivity : AppCompatActivity() { ... }'");
    else if (cls[1] !== ctx.activityName) err(cls.index, `Class '${cls[1]}' is declared but the manifest launches '.${ctx.activityName}'`);

    let rm;
    const reR = /\bR\.(id|layout|string|color|drawable|mipmap)\.(\w+)/g;
    while ((rm = reR.exec(s))) {
      const [, kind, name] = rm;
      const ok = kind === 'id' ? ctx.ids.has(name) : kind === 'layout' ? ctx.layouts.has(name)
        : kind === 'string' ? name in ctx.res.string : kind === 'color' ? name in ctx.res.color : true;
      if (!ok) err(rm.index + 3 + kind.length, `Unresolved reference '${name}'.`);
    }
    if (/\bwhen\s*(\(|\{)/.test(s)) err(s.search(/\bwhen\s*(\(|\{)/), "Edu runtime: 'when' is not supported yet — use if / else if");
    if (/\bstartActivity\s*\(/.test(s)) err(s.search(/\bstartActivity\s*\(/), 'Edu runtime: only one Activity is supported (Intents are not simulated)');
    if (/\b(launch|async|runBlocking)\s*\{/.test(s)) err(s.search(/\b(launch|async|runBlocking)\s*\{/), 'Edu runtime: coroutines are not simulated');

    // val reassignment & obvious type mismatches
    const decl = {}; const reD = /\b(val|var)\s+(\w+)\s*(?::\s*([\w<>?]+))?\s*(?:=\s*([^\n]+))?/g;
    while ((rm = reD.exec(s))) decl[rm[2]] = { kind: rm[1], type: rm[3], init: (rm[4] || '').trim(), idx: rm.index };
    const reA = /^[ \t]*(\w+)\s*(=(?!=)|\+=|-=|\*=|\/=|\+\+|--)/gm;
    while ((rm = reA.exec(s))) {
      const d = decl[rm[1]];
      if (d && d.kind === 'val' && !/\b(val|var)\b/.test(s.slice(s.lastIndexOf('\n', rm.index), rm.index + rm[0].length)))
        err(rm.index + rm[0].indexOf(rm[1]), "Val cannot be reassigned");
    }
    const isNumberish = d => d && (/^-?\d+(\.\d+)?[fFL]?$/.test(d.init) || /\.toInt\(\)|\.toDouble\(\)|\.size\b|\.length\b/.test(d.init) || /^(Int|Double|Float|Long)\??$/.test(d.type || ''));
    const reT = /\.text\s*=\s*(\w+)\s*$/gm;
    while ((rm = reT.exec(s))) {
      if (isNumberish(decl[rm[1]])) {
        const t = /\./.test(decl[rm[1]].init) || /Double|Float/.test(decl[rm[1]].type || '') ? 'Double' : 'Int';
        err(rm.index + rm[0].indexOf(rm[1], 6), `Type mismatch: inferred type is ${t} but CharSequence! was expected`);
      }
    }
    for (const lm of ['onCreate', 'onStart', 'onResume', 'onPause', 'onStop', 'onDestroy', 'onRestart']) {
      const fm = s.match(new RegExp(`override\\s+fun\\s+${lm}\\s*\\(`));
      if (!fm) continue;
      const ob = s.indexOf('{', fm.index); const cb = matchBrace(s, ob);
      if (!new RegExp(`super\\.${lm}\\s*\\(`).test(s.slice(ob, cb))) warn(fm.index, `Overriding method should call super.${lm}`);
    }
    const setCV = s.search(/setContentView\s*\(/);
    if (setCV < 0) warn(cls ? cls.index : 0, 'setContentView() is never called — the screen will be empty');
    if (errors.length) return { errors, warnings };

    // --- translate ---
    s = s.replace(/^[ \t]*(package|import)\b[^\n]*/gm, '');
    const cls2 = s.match(/class\s+(\w+)\s*:\s*(\w+)\s*\(\s*\)\s*\{/);
    if (cls2) {
      const ob = cls2.index + cls2[0].length - 1, cb = matchBrace(s, ob);
      s = s.slice(0, cls2.index) + ' '.repeat(cls2[0].length) + s.slice(ob + 1, cb) + ' ' + s.slice(cb + 1);
    }
    s = convertLambdas(s);
    s = s.replace(/=\s*if\s*\((.+)\)\s*([^\n{]+?)\s+else\s+([^\n{]+)$/gm, '= ($1) ? ($2) : ($3)');
    const lateinits = [];
    s = outsideStrings(s, code => code
      .replace(/\b(private|public|protected|internal|open|final)\s+(?=(val|var|fun|lateinit|const|override))/g, '')
      .replace(/\blateinit\s+var\s+(\w+)\s*:\s*[\w.<>?]+/g, (_, n) => { lateinits.push(n); return `let ${n} = __lateinit("${n}")`; })
      .replace(/\bconst\s+val\b/g, 'val')
      .replace(/\b(val|var)\s+(\w+)\s*:\s*[\w.<>?]+(\s*=)/g, 'let $2$3')
      .replace(/\b(val|var)\s+(\w+)\s*:\s*[\w.<>?]+/g, 'let $2 = null')
      .replace(/\b(val|var)\s+/g, 'let ')
      .replace(/\b(override\s+)?fun\s+(\w+)\s*\(([^)]*)\)\s*(?::\s*[\w.<>?]+)?\s*=\s*([^\n]+)/g,
        (_, o, n, p, body) => `function ${n}(${stripTypes(p)}) { return ${body} }`)
      .replace(/\b(override\s+)?fun\s+(\w+)\s*\(([^)]*)\)\s*(?::\s*[\w.<>?]+)?\s*\{/g,
        (_, o, n, p) => `function ${n}(${stripTypes(p)}) {${o ? ` __super_${n} = false;` : ''}`)
      .replace(/\bsuper\.(on\w+)\s*\([^)]*\)/g, '__super_$1 = true')
      .replace(/\bfindViewById\s*(<\s*(\w+)\s*>)?\s*\(\s*R\.id\.(\w+)\s*\)/g, (_, g, t, id) => `__find("${id}","${t || ''}")`)
      .replace(/\bR\.layout\.(\w+)/g, '"$1"')
      .replace(/\bgetString\s*\(\s*R\.string\.(\w+)\s*\)/g, '__getString("$1")')
      .replace(/\bR\.string\.(\w+)/g, '__res("string","$1")')
      .replace(/\bR\.color\.(\w+)/g, '__res("color","$1")')
      .replace(/\bContextCompat\.getColor\s*\(\s*\w+\s*,\s*([^)]+)\)/g, '$1')
      .replace(/\bthis@\w+/g, '__this').replace(/\bthis\b/g, '__this')
      .replace(/!!/g, '').replace(/\?:/g, '??')
      .replace(/\s+as\??\s+[A-Z][\w.<>]*\??/g, '')
      .replace(/(\d+(?:\.\d+)?)[fFL]\b/g, '$1')
      .replace(/\bfor\s*\(\s*(\w+)\s+in\s+([^.\s)]+)\s*\.\.\s*([^)]+)\)/g, 'for (let $1 of __range($2, $3))')
      .replace(/\bfor\s*\(\s*(\w+)\s+in\s+(\S+)\s+until\s+([^)]+)\)/g, 'for (let $1 of __range($2, ($3) - 1))')
      .replace(/\bfor\s*\(\s*(\w+)\s+in\s+([^)]+)\)/g, 'for (let $1 of $2)')
      .replace(/\b(mutableListOf|listOf|arrayListOf|arrayOf)\s*(<[^>]*>)?\s*\(/g, '__list(')
      .replace(/\.size\b/g, '.length')
      .replace(/\b(\w+)\s*\.\s*isNullOrEmpty\s*\(\s*\)/g, '($1 == null || $1.length === 0)'));
    s = convertStrings(s);

    const supers = ['onCreate', 'onStart', 'onResume', 'onPause', 'onStop', 'onDestroy', 'onRestart'];
    const body = `"use strict";const {Log, Toast, View, Color, Handler, Looper, Bundle, println, print, __find, __getString, __res, __this, __lateinit, __range, __repeat, __list, maxOf, minOf, abs, setContentView, finish, Random} = __rt;` +
      `let ${supers.map(n => `__super_${n} = true`).join(', ')};` + s +
      `\n;return { ${supers.map(n => `${n}: (typeof ${n} === "function") ? function(){ ${n}.apply(null, arguments); if (!__super_${n}) __rt.__superNotCalled("${n}"); } : null`).join(', ')}, __methods: { ${[...new Set([...s.matchAll(/\bfunction\s+(\w+)\s*\(/g)].map(x => x[1]))].map(n => `${n}: ${n}`).join(', ')} } };`;
    let factory;
    try { factory = new Function('__rt', body); }
    catch (e) {
      return { errors: [{ line: guessSyntaxLine(src), col: 1, msg: 'Syntax error: ' + e.message + ' (Edu translator — check brackets, quotes and commas)' }], warnings };
    }
    return { errors: [], warnings, factory, lateinits };
  }

  // Apply fn only to code outside "..." string literals (naive, good enough for teaching code).
  function outsideStrings(s, fn) {
    const parts = s.split(/("(?:\\.|[^"\\\n])*")/);
    return parts.map((p, i) => i % 2 ? p : fn(p)).join('');
  }
  function stripTypes(p) {
    return p.split(',').map(x => x.split(':')[0].trim()).filter(Boolean).join(', ');
  }
  function guessSyntaxLine(src) {
    const lines = src.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i].replace(/"(?:\\.|[^"\\])*"/g, '""');
      if ((l.match(/"/g) || []).length % 2) return i + 1;
      const o = (l.match(/\(/g) || []).length, c = (l.match(/\)/g) || []).length;
      if (o !== c && !/[,(]\s*$/.test(l) && !/^\s*\)/.test(l)) return i + 1;
    }
    return 1;
  }

  // Map a JS runtime error to a Kotlin/Android-style exception.
  function toKotlinException(e) {
    if (e instanceof KtException) return { name: e.kName, msg: e.message };
    const m = String(e && e.message || e);
    let pm = m.match(/properties of (null|undefined) \(reading '(\w+)'\)|(null|undefined) is not an object \(evaluating '[^']*\.(\w+)'\)|Cannot set properties of (null|undefined) \(setting '(\w+)'\)/);
    if (pm) {
      const prop = pm[2] || pm[4] || pm[6];
      return { name: 'java.lang.NullPointerException', msg: `Attempt to invoke virtual method on a null object reference (accessing '${prop}')` };
    }
    pm = m.match(/^(?:Can't find variable: |)(\w+) is not defined|Can't find variable: (\w+)/);
    if (pm) return { name: 'java.lang.RuntimeException', msg: `Unresolved reference '${pm[1] || pm[2]}' (a real compiler would reject this at build time: cannot find symbol)` };
    if (/is not a function/.test(m)) return { name: 'java.lang.NoSuchMethodError', msg: m.replace(/^.*?(\w+(?:\.\w+)*) is not a function.*$/, "No method '$1' (not available in Edu runtime)") };
    return { name: 'java.lang.RuntimeException', msg: m };
  }

  window.DSE_kotlin = { compile, toKotlinException, KtException };
})();
