/* "Java Edu" — a teaching-sized subset of Java for Android, checked and translated to JavaScript.
 * Covers what WIA2007-style beginner code uses: findViewById, anonymous listener classes
 * (View.OnClickListener, RadioGroup.OnCheckedChangeListener, AdapterView.On...Listener),
 * lambdas, Toast, Log, Intent + putExtra/getXxxExtra, ArrayAdapter, switch, for, arrays.
 * It is NOT a Java compiler: it reports the beginner errors that matter most, with javac-like wording. */
(function () {
  const LIFECYCLE = ['onCreate', 'onStart', 'onResume', 'onPause', 'onStop', 'onDestroy', 'onRestart'];
  const KEYWORDS = new Set(['return', 'new', 'else', 'throw', 'case', 'if', 'for', 'while', 'do', 'switch', 'catch', 'try', 'finally', 'import', 'package', 'break', 'continue', 'default']);

  function stripComments(src) {
    let out = '', i = 0, inStr = false, q = '';
    while (i < src.length) {
      const c = src[i], n = src[i + 1];
      if (inStr) { out += c; if (c === '\\') { out += n || ''; i += 2; continue; } if (c === q || c === '\n') inStr = false; i++; continue; }
      if (c === '"' || c === "'") { inStr = true; q = c; out += c; i++; continue; }
      if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') { out += ' '; i++; } continue; }
      if (c === '/' && n === '*') { i += 2; out += '  '; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++; } i += 2; out += '  '; continue; }
      out += c; i++;
    }
    return out;
  }
  // index of the bracket matching s[open] ({ or ( or [), skipping strings
  function match(s, open) {
    const o = s[open], c = { '{': '}', '(': ')', '[': ']' }[o];
    let d = 0, inStr = false, q = '';
    for (let i = open; i < s.length; i++) {
      const ch = s[i];
      if (inStr) { if (ch === '\\') i++; else if (ch === q) inStr = false; continue; }
      if (ch === '"' || ch === "'" || ch === '`') { inStr = true; q = ch; continue; }
      if (ch === o) d++;
      else if (ch === c) { d--; if (d === 0) return i; }
    }
    return -1;
  }
  const lineOf = (s, idx) => s.slice(0, idx).split('\n').length;
  const colOf = (s, idx) => idx - s.lastIndexOf('\n', idx - 1);
  // apply fn only to code outside "..." and '...' literals
  function outsideStrings(s, fn) {
    return s.split(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])')/).map((p, i) => i % 2 ? p : fn(p)).join('');
  }
  function paramNames(p) {
    let d = 0, cur = '', parts = [];
    for (const ch of p) { if (ch === '<') d++; if (ch === '>') d--; if (ch === ',' && d === 0) { parts.push(cur); cur = ''; } else cur += ch; }
    if (cur.trim()) parts.push(cur);
    return parts.map(x => x.trim().split(/\s+/).pop()).filter(Boolean).join(', ');
  }
  const METHOD = /(?:@\w+\s*)*((?:(?:public|protected|private|static|final|synchronized)\s+)*)(void|boolean|int|long|double|float|char|String|[A-Z][\w.]*(?:<[^>{}()]*>)?(?:\[\])*)\s+(\w+)\s*\(([^)]*)\)\s*(?:throws\s+[\w.,\s]+)?\{/g;

  function compile(src, ctx) {
    const errors = [], warnings = [];
    const err = (idx, msg) => errors.push({ line: lineOf(src, idx), col: colOf(src, idx), msg });
    const warn = (idx, msg) => warnings.push({ line: lineOf(src, idx), col: colOf(src, idx), msg });
    let s = stripComments(src);
    const noStr = outsideStrings(s, x => x).replace(/"(?:\\.|[^"\\\n])*"/g, m => '"' + ' '.repeat(m.length - 2) + '"');

    // ---------- static checks ----------
    let bal = 0, par = 0;
    for (const ch of noStr) { if (ch === '{') bal++; if (ch === '}') bal--; if (ch === '(') par++; if (ch === ')') par--; }
    if (bal > 0) err(s.length, "reached end of file while parsing (missing '}')");
    if (bal < 0) err(s.lastIndexOf('}'), "class, interface, enum, or record expected (extra '}')");
    if (par !== 0) err(0, par > 0 ? "')' expected (a bracket is not closed)" : "illegal start of expression (extra ')')");

    const cls = s.match(/(?:public\s+)?class\s+(\w+)\s+extends\s+([\w.]+)\s*\{/);
    if (!cls) err(0, "Edu: expected 'public class " + ctx.activityName + " extends AppCompatActivity { ... }'");
    else if (cls[1] !== ctx.activityName) err(cls.index, `class ${cls[1]} is public, should be declared in a file named ${cls[1]}.java`);

    let m;
    const reR = /\b(android\.)?R\.(id|layout|string|color|array|drawable|mipmap)\.(\w+)/g;
    while ((m = reR.exec(noStr))) {
      if (m[1]) continue; // android.R.* = system resources
      const [, , kind, name] = m;
      const ok = kind === 'id' ? ctx.ids.has(name) : kind === 'layout' ? ctx.layouts.has(name) || name === 'support_simple_spinner_dropdown_item'
        : kind === 'string' ? name in ctx.res.string : kind === 'color' ? name in ctx.res.color : kind === 'array' ? name in ctx.res.array : true;
      if (!ok) err(m.index + 3 + kind.length, `cannot find symbol\n  symbol:   variable ${name}\n  location: class ${kind}`);
    }
    const reCls = /\b([A-Z]\w*)\.class\b/g;
    while ((m = reCls.exec(noStr))) if (!ctx.classes.has(m[1])) err(m.index, `cannot find symbol\n  symbol:   class ${m[1]}`);

    // missing semicolon (the #1 beginner error)
    const lines = noStr.split('\n');
    let offset = 0;
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i], t = raw.trim();
      const next = (lines.slice(i + 1).find(l => l.trim()) || '').trim();
      const endsLikeStatement = /[\w"')\]]$/.test(t);
      const isHeader = /^(@|if\b|for\b|while\b|else\b|switch\b|try\b|catch\b|finally\b|do\b|case\b|default\b|package\b|import\b)/.test(t) || /\b(class|interface)\b/.test(t);
      const continues = /^[.)+\-*/?:&|,=]/.test(next) || next.startsWith('{');
      const arrayItem = next.startsWith('}') && !/[(=]/.test(t);
      if (t && endsLikeStatement && !isHeader && !continues && !arrayItem) err(offset + raw.length, "';' expected");
      offset += raw.length + 1;
    }
    // method used without ()
    const reNoParen = /\.(toString|getText|show|trim|isEmpty|commit|getIntent|isChecked)\b(?!\s*\()/g;
    while ((m = reNoParen.exec(noStr))) err(m.index + 1, `cannot find symbol\n  symbol: variable ${m[1]}   (did you mean ${m[1]}()?)`);
    // = inside if (assignment instead of comparison)
    const reIfAssign = /\bif\s*\(([^()=!<>]*[^=!<>])=([^=][^()]*)\)/g;
    while ((m = reIfAssign.exec(noStr))) err(m.index, 'incompatible types: cannot be converted to boolean   (use == to compare, = assigns)');
    if (/\bwhen\s*\(/.test(noStr)) err(noStr.search(/\bwhen\s*\(/), "Edu: 'when' is Kotlin, not Java — use switch or if / else");
    if (/\bfun\s+\w+\s*\(/.test(noStr)) err(noStr.search(/\bfun\s+\w+\s*\(/), "Edu: 'fun' is Kotlin. In Java write: public void name(...) { }");

    // anonymous classes: find them now (used for 'this' checks and translation)
    const anon = [];
    const reAnon = /\bnew\s+([\w.]+)\s*\(\s*\)\s*\{/g;
    while ((m = reAnon.exec(noStr))) {
      const open = m.index + m[0].length - 1, close = match(noStr, open);
      if (close > 0) anon.push({ start: m.index, open, close, type: m[1] });
    }
    const inAnon = idx => anon.find(a => idx > a.open && idx < a.close);
    const reToastThis = /Toast\.makeText\s*\(\s*this\s*,/g;
    while ((m = reToastThis.exec(noStr))) {
      const a = inAnon(m.index);
      if (a) err(m.index + 15, `incompatible types: <anonymous ${a.type}> cannot be converted to Context\n  (inside the listener, "this" is the listener. Use getApplicationContext() or ${ctx.activityName}.this)`);
    }
    const reToast = /Toast\.makeText\s*\(/g;
    while ((m = reToast.exec(noStr))) {
      const cl = match(noStr, m.index + m[0].length - 1);
      if (cl > 0 && !/^\s*\.\s*show\s*\(/.test(noStr.slice(cl + 1))) warn(m.index, 'Toast created but not shown: did you forget to call show()?');
    }
    const reStrEq = /("[^"\n]*"\s*[!=]=)|([!=]=\s*")|(getText\(\)\.toString\(\)\s*[!=]=)/g;
    while ((m = reStrEq.exec(s))) warn(m.index, 'String values compared using \'==\', not \'equals()\'');
    for (const lm of LIFECYCLE) {
      const fm = noStr.match(new RegExp(`void\\s+${lm}\\s*\\([^)]*\\)\\s*\\{`));
      if (!fm) continue;
      const ob = noStr.indexOf('{', fm.index), cb = match(noStr, ob);
      if (!new RegExp(`super\\.${lm}\\s*\\(`).test(noStr.slice(ob, cb))) warn(fm.index, `Overriding method should call super.${lm}`);
    }
    if (ctx.activityName === 'MainActivity' && !/setContentView\s*\(/.test(noStr)) warn(cls ? cls.index : 0, 'setContentView() is never called — the screen will be empty');
    if (errors.length) return { errors, warnings };

    // ---------- translate ----------
    s = s.replace(/^[ \t]*(package|import)\b[^\n]*/gm, '');
    const c2 = s.match(/(?:public\s+)?class\s+(\w+)\s+extends\s+([\w.]+)\s*\{/);
    if (c2) {
      const ob = c2.index + c2[0].length - 1, cb = match(s, ob);
      s = s.slice(0, c2.index) + ' '.repeat(c2[0].length) + s.slice(ob + 1, cb) + ' ' + s.slice(cb + 1);
    }
    // anonymous classes -> JS class expressions; their methods become class methods
    for (;;) {
      const all = [];
      const re = /\bnew\s+([\w.]+)\s*\(\s*\)\s*\{/g;
      while ((m = re.exec(s))) all.push(m);
      if (!all.length) break;
      // innermost first: the last one whose body has no other anonymous class
      const hit = all[all.length - 1];
      const open = hit.index + hit[0].length - 1, close = match(s, open);
      if (close < 0) break;
      let body = s.slice(open + 1, close);
      body = body.replace(METHOD, (all, mods, ret, name, params) => `${name}(${paramNames(params)}) {` + '\n'.repeat((all.match(/\n/g) || []).length))
        .replace(/@\w+/g, m2 => ' '.repeat(m2.length))
        .replace(/\b[A-Z]\w*\.this\b/g, '__this')
        .replace(/\bthis\b/g, '__ANON_THIS__');
      s = s.slice(0, hit.index) + 'new (class {' + body + '})()' + s.slice(close + 1);
    }
    // activity methods -> functions
    s = s.replace(METHOD, (all, mods, ret, name, params) =>
      `function ${name}(${paramNames(params)}) {${LIFECYCLE.includes(name) ? ` __super_${name} = false;` : ''}` + '\n'.repeat((all.match(/\n/g) || []).length));
    s = outsideStrings(s, code => code
      .replace(/@\w+(\([^)]*\))?/g, m2 => ' '.repeat(m2.length))
      .replace(/\bsuper\.(on\w+)\s*\([^)]*\)/g, '__super_$1 = true')
      .replace(/->/g, '=>')
      .replace(/\b\w+\.this\b/g, '__this')
      .replace(/\bthis\b/g, '__this')
      .replace(/__ANON_THIS__/g, 'this')
      .replace(/\bandroid\.R\.layout\.(\w+)/g, '"$1"')
      .replace(/\bR\.id\.(\w+)/g, '"$1"')
      .replace(/\bR\.layout\.(\w+)/g, '"$1"')
      .replace(/\bR\.(string|color|array)\.(\w+)/g, '__res("$1","$2")')
      .replace(/\b([A-Z]\w*)\.class\b/g, '"$1"')
      .replace(/\bnew\s+(\w+)\s*\[\s*\]\s*\{/g, '[__ARR_OPEN__')
      .replace(/\bnew\s+([\w.]+)\s*<[^>()]*>/g, 'new $1')
      .replace(/\(\s*(?:int|long|double|float|char|[A-Z][\w.]*(?:<[^>]*>)?)\s*\)\s*(?=[\w(])/g, '')
      .replace(/\bfor\s*\(\s*(?:final\s+)?[\w.<>\[\]]+\s+(\w+)\s*:\s*/g, 'for (let $1 of ')
      .replace(/\bfor\s*\(\s*(?:int|long)\s+/g, 'for (let ')
      .replace(/\bcatch\s*\(\s*[\w.|\s]+\s+(\w+)\s*\)/g, 'catch ($1)')
      .replace(/\bSystem\.out\.println\s*\(/g, 'println(')
      .replace(/\bString\.valueOf\s*\(|\bInteger\.toString\s*\(|\bDouble\.toString\s*\(/g, '__str(')
      .replace(/\bInteger\.parseInt\s*\(|\bInteger\.valueOf\s*\(/g, '__parseInt(')
      .replace(/\bDouble\.parseDouble\s*\(/g, '__parseDouble(')
      .replace(/\.(length|size)\s*\(\s*\)/g, '.length')
      .replace(/\.(isChecked|isEnabled)\s*\(\s*\)/g, '.$1')
      .replace(/\.equalsIgnoreCase\s*\(/g, '.__eqIC(')
      .replace(/\bfinal\s+/g, '')
      // declarations:  Type name = ...;  /  Type name;  /  Type[] name = {...}
      .replace(/(^|[;{}]|\n)([ \t]*)(?:(?:public|private|protected|static)[ \t]+)*((?:[A-Za-z_][\w.]*)(?:<[^>;=(){}\n]*>)?(?:[ \t]*\[[ \t]*\])*)[ \t]+([A-Za-z_]\w*)[ \t]*(\[[ \t]*\])?(?=\s*[=;,])/g,
        (all, pre, ws, type, name) => KEYWORDS.has(type) || KEYWORDS.has(name) ? all : `${pre}${ws}let ${name} `)
    );
    // array initialisers  = { ... }  ->  = [ ... ]
    for (;;) {
      const i = s.search(/=\s*\{/);
      if (i < 0) break;
      const open = s.indexOf('{', i), close = match(s, open);
      if (close < 0) break;
      s = s.slice(0, open) + '[' + s.slice(open + 1, close) + ']' + s.slice(close + 1);
    }
    for (;;) {
      const i = s.indexOf('[__ARR_OPEN__');
      if (i < 0) break;
      let d = 0, j = i + 13;
      for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { if (d === 0) break; d--; } }
      s = s.slice(0, i) + '[' + s.slice(i + 13, j) + ']' + s.slice(j + 1);
    }

    const fnNames = [...new Set([...s.matchAll(/\bfunction\s+(\w+)\s*\(/g)].map(x => x[1]))];
    const body = `"use strict";const {Log, Toast, View, Color, Handler, Looper, Bundle, Intent, ArrayAdapter, ArrayList, AdapterView, println, __find, __getString, __res, __this, __str, __parseInt, __parseDouble, setContentView, finish, startActivity, getIntent, getApplicationContext, getString} = __rt; const findViewById = __find;` +
      `let ${LIFECYCLE.map(n => `__super_${n} = true`).join(', ')};` + s +
      `\n;return { ${LIFECYCLE.map(n => `${n}: (typeof ${n} === "function") ? function(){ ${n}.apply(null, arguments); if (!__super_${n}) __rt.__superNotCalled("${n}"); } : null`).join(', ')}, __methods: { ${fnNames.map(n => `${n}: ${n}`).join(', ')} } };`;
    let factory;
    try { factory = new Function('__rt', body); }
    catch (e) {
      return { errors: [{ line: 1, col: 1, msg: 'Edu translator could not understand this code: ' + e.message + ' — check brackets, quotes and semicolons' }], warnings, debug: body };
    }
    return { errors: [], warnings, factory, debug: body };
  }

  window.DSE_java = { compile };
})();
