/* Tiny syntax highlighters for Kotlin (.kt/.kts), XML and TOML. Output is escaped HTML. */
(function () {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const span = (c, s) => `<span class="${c}">${esc(s)}</span>`;

  const KW = new Set(('package import class object interface fun val var if else when for while do return ' +
    'override private public protected internal lateinit open abstract data sealed companion this super ' +
    'null true false is as in try catch finally throw by get set const suspend init enum').split(' '));

  const JKW = new Set(('package import class interface extends implements new return void int long double float boolean char byte short ' +
    'if else switch case default for while do break continue public private protected static final abstract this super ' +
    'null true false try catch finally throw throws instanceof').split(' '));

  function kotlin(src, kw = KW) {
    let out = '', i = 0;
    const re = /(\/\/[^\n]*)|(\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?)|('(?:\\.|[^'\\\n])*'?)|(@[A-Za-z_]\w*)|(\b\d[\d_]*(?:\.\d+)?[fFL]?\b)|([A-Za-z_]\w*)|([\s\S])/g;
    let m;
    while ((m = re.exec(src))) {
      if (m[1] || m[2]) out += span('c', m[0]);
      else if (m[3] || m[4]) out += strWithTemplates(m[0]);
      else if (m[5]) out += span('an', m[0]);
      else if (m[6]) out += span('n', m[0]);
      else if (m[7]) {
        const w = m[7];
        if (kw.has(w)) out += span('k', w);
        else if (/^[A-Z]/.test(w)) out += span('t', w);
        else if (src[re.lastIndex] === '(' || src.slice(re.lastIndex).startsWith(' {')) out += span('f', w);
        else out += esc(w);
      } else out += esc(m[0]);
      i++;
    }
    return out;
  }

  function strWithTemplates(s) {
    // highlight $name and ${...} inside strings
    let html = '', last = 0;
    const re = /\$\{[^}]*\}|\$[A-Za-z_]\w*/g;
    let m;
    while ((m = re.exec(s))) {
      html += span('s', s.slice(last, m.index)) + span('k', m[0]);
      last = re.lastIndex;
    }
    return html + span('s', s.slice(last));
  }

  function xml(src) {
    let out = '';
    const re = /(<!--[\s\S]*?(?:-->|$))|(<\?[\s\S]*?(?:\?>|$))|(<\/?)([\w.:-]+)|("[^"]*"?)|([\w:-]+)(?==)|(\/?>)|([\s\S])/g;
    let m, inTag = false;
    while ((m = re.exec(src))) {
      if (m[1] || m[2]) out += span('c', m[0]);
      else if (m[3]) { inTag = true; out += esc(m[3]) + span('tag', m[4]); }
      else if (m[5] && inTag) out += span('av', m[5]);
      else if (m[6] && inTag) {
        const [ns, name] = m[6].includes(':') ? m[6].split(':') : [null, m[6]];
        out += ns ? span('ns', ns + ':') + span('attr', name) : span('attr', name);
      } else if (m[7]) { inTag = false; out += esc(m[7]); }
      else out += esc(m[0]);
    }
    return out;
  }

  function toml(src) {
    return src.split('\n').map(line => {
      if (/^\s*#/.test(line)) return span('c', line);
      if (/^\s*\[/.test(line)) return span('tag', line);
      return esc(line).replace(/(&quot;|"[^"]*")/g, '<span class="s">$1</span>')
        .replace(/^([\w.-]+)(\s*=)/, '<span class="attr">$1</span>$2');
    }).join('\n');
  }

  window.DSE_highlight = function (path, src) {
    if (/\.(kt|kts)$/.test(path)) return kotlin(src);
    if (/\.java$/.test(path)) return kotlin(src, JKW);
    if (/\.xml$/.test(path)) return xml(src);
    if (/\.toml$/.test(path)) return toml(src);
    return esc(src);
  };
})();
