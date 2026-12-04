/* Layout inflater: turns a (subset of) Android layout XML into HTML elements.
 * Supports LinearLayout, FrameLayout, ConstraintLayout (simplified), ScrollView,
 * TextView, Button, EditText, ImageView, CheckBox, Switch, View, Space. */
(function () {
  const A = 'http://schemas.android.com/apk/res/android';
  const APP = 'http://schemas.android.com/apk/res-auto';
  const TOOLS = 'http://schemas.android.com/tools';

  function parseXml(src) {
    const doc = new DOMParser().parseFromString(src, 'application/xml');
    const err = doc.querySelector('parsererror');
    if (err) {
      const txt = err.textContent || '';
      const lm = txt.match(/line (?:number )?(\d+)/i);
      return { error: cleanXmlError(txt), line: lm ? Number(lm[1]) : 1 };
    }
    return { doc };
  }
  function cleanXmlError(t) {
    t = t.replace(/This page contains the following errors:|Below is a rendering of the page up to the first error\.?/g, '').trim();
    return t.split('\n').find(l => l.trim()) || 'XML parse error';
  }

  // ---- resources --------------------------------------------------------
  function readValues(files) {
    const res = { string: {}, color: {}, array: {} };
    for (const [path, src] of Object.entries(files)) {
      if (!/res\/values\/[^/]+\.xml$/.test(path)) continue;
      const p = parseXml(src);
      if (p.error) continue;
      p.doc.querySelectorAll('string').forEach(n => res.string[n.getAttribute('name')] = n.textContent);
      p.doc.querySelectorAll('string-array').forEach(n => res.array[n.getAttribute('name')] = Array.from(n.querySelectorAll('item')).map(i => i.textContent));
      p.doc.querySelectorAll('color').forEach(n => res.color[n.getAttribute('name')] = n.textContent.trim());
    }
    return res;
  }
  function androidColor(v) {
    v = (v || '').trim();
    if (/^#[0-9a-f]{8}$/i.test(v)) {
      const a = parseInt(v.slice(1, 3), 16) / 255;
      return `rgba(${parseInt(v.slice(3, 5), 16)},${parseInt(v.slice(5, 7), 16)},${parseInt(v.slice(7, 9), 16)},${a.toFixed(3)})`;
    }
    if (/^#[0-9a-f]{3,6}$/i.test(v)) return v;
    const named = { '@android:color/white': '#fff', '@android:color/black': '#000', '@android:color/transparent': 'transparent',
      '@android:color/holo_red_dark': '#cc0000', '@android:color/holo_blue_dark': '#0099cc', '@android:color/holo_green_dark': '#669900' };
    return named[v] || null;
  }
  function resolve(v, res, problems, kind) {
    if (v == null) return v;
    if (v.startsWith('@string/')) {
      const k = v.slice(8);
      if (k in res.string) return res.string[k];
      problems.push(`Cannot resolve symbol '@string/${k}'`);
      return v;
    }
    if (v.startsWith('@color/')) {
      const k = v.slice(7);
      if (k in res.color) return androidColor(res.color[k]);
      problems.push(`Cannot resolve symbol '@color/${k}'`);
      return null;
    }
    if (kind === 'color') return androidColor(v);
    return v;
  }
  function dim(v) {
    if (!v) return null;
    const m = String(v).match(/^(-?\d+(?:\.\d+)?)(dp|dip|sp|px)$/);
    return m ? Number(m[1]) : null;
  }

  // ---- inflate ----------------------------------------------------------
  const SUPPORTED = new Set(['LinearLayout', 'FrameLayout', 'ScrollView', 'ConstraintLayout', 'TextView', 'Button',
    'EditText', 'ImageView', 'CheckBox', 'Switch', 'View', 'Space', 'RelativeLayout', 'RadioGroup', 'RadioButton', 'Spinner', 'ListView']);

  function shortName(tag) {
    const s = tag.split('.').pop();
    if (s === 'MaterialButton') return 'Button';
    if (s === 'SwitchMaterial' || s === 'SwitchCompat') return 'Switch';
    if (s === 'TextInputEditText' || s === 'AppCompatEditText') return 'EditText';
    if (s === 'AppCompatTextView' || s === 'MaterialTextView') return 'TextView';
    if (s === 'NestedScrollView') return 'ScrollView';
    return s;
  }

  function inflate(xmlSrc, files, opts = {}) {
    const problems = [];
    const p = parseXml(xmlSrc);
    if (p.error) return { error: p.error, line: p.line, problems: [p.error] };
    const res = readValues(files);
    const views = {};
    const rootNode = p.doc.documentElement;
    const rootEl = build(rootNode, null);

    function a(n, name) { return n.getAttributeNS(A, name) ?? n.getAttribute('android:' + name); }
    function ap(n, name) { return n.getAttributeNS(APP, name) ?? n.getAttribute('app:' + name); }
    function tl(n, name) { return n.getAttributeNS(TOOLS, name) ?? n.getAttribute('tools:' + name); }

    function build(n, parentType) {
      const type = shortName(n.tagName);
      let el;
      if (!SUPPORTED.has(type)) {
        el = document.createElement('div');
        el.className = 'av av-bad';
        el.textContent = `Unsupported view: <${n.tagName}> (Edu supports basic widgets only)`;
        problems.push(`Unsupported view <${n.tagName}> rendered as placeholder`);
        return el;
      }
      const textAttr = opts.design && tl(n, 'text') != null ? tl(n, 'text') : a(n, 'text');
      const text = resolve(textAttr, res, problems) ?? '';
      switch (type) {
        case 'TextView':
          el = document.createElement('div'); el.className = 'av av-text'; el.textContent = text; break;
        case 'Button':
          el = document.createElement('button'); el.className = 'av av-btn'; el.textContent = text; el.type = 'button'; break;
        case 'EditText': {
          el = document.createElement('input'); el.className = 'av av-edit';
          const it = a(n, 'inputType') || '';
          if (/Password/.test(it)) el.type = 'password';
          if (/number/.test(it)) el.inputMode = 'numeric';
          el.placeholder = resolve(a(n, 'hint'), res, problems) || '';
          el.value = text; break;
        }
        case 'CheckBox': case 'Switch': {
          el = document.createElement('label'); el.className = 'av av-check';
          const cb = document.createElement('input'); cb.type = 'checkbox';
          if (a(n, 'checked') === 'true') cb.checked = true;
          const sp = document.createElement('span'); sp.textContent = text;
          if (type === 'Switch') { el.append(sp, cb); el.style.justifyContent = 'space-between'; } else el.append(cb, sp);
          break;
        }
        case 'RadioButton': {
          el = document.createElement('label'); el.className = 'av av-check';
          const rb = document.createElement('input'); rb.type = 'radio';
          if (a(n, 'checked') === 'true') rb.checked = true;
          const sp = document.createElement('span'); sp.textContent = text;
          el.append(rb, sp);
          break;
        }
        case 'Spinner': {
          el = document.createElement('select'); el.className = 'av av-spin';
          const ent = a(n, 'entries');
          const items = ent && ent.startsWith('@array/') ? (res.array[ent.slice(7)] || (problems.push(`Cannot resolve symbol '${ent}'`), [])) : (opts.design ? ['Item 1'] : []);
          items.forEach(t => { const o = document.createElement('option'); o.textContent = t; el.appendChild(o); });
          break;
        }
        case 'ListView': {
          el = document.createElement('div'); el.className = 'av av-list';
          const ent = a(n, 'entries');
          const items = ent && ent.startsWith('@array/') ? (res.array[ent.slice(7)] || (problems.push(`Cannot resolve symbol '${ent}'`), [])) : (opts.design ? ['Item 1', 'Item 2', 'Item 3'] : []);
          items.forEach(t => { const r = document.createElement('div'); r.className = 'av-row'; r.textContent = t; el.appendChild(r); });
          break;
        }
        case 'ImageView':
          el = document.createElement('div'); el.className = 'av av-img'; el.textContent = 'ImageView';
          if (!dim(a(n, 'layout_width'))) el.style.width = '96px';
          if (!dim(a(n, 'layout_height'))) el.style.height = '96px';
          break;
        default:
          el = document.createElement('div'); el.className = 'av av-group';
      }
      el.dataset.type = type;

      // ----- size relative to parent -----
      const w = a(n, 'layout_width'), h = a(n, 'layout_height');
      const weight = Number(a(n, 'layout_weight') || 0);
      const parentVertical = parentType === 'col';
      const parentRow = parentType === 'row';
      if (w === 'match_parent' || w === 'fill_parent') {
        if (parentRow) el.style.flex = '1 1 0'; else el.style.alignSelf = 'stretch';
        if (!parentType || parentType === 'frame' || parentType === 'abs') { el.style.width = '100%'; }
      } else if (dim(w) != null && !(weight && parentRow && dim(w) === 0)) el.style.width = dim(w) + 'px';
      if (h === 'match_parent' || h === 'fill_parent') {
        if (parentVertical) el.style.flex = '1 1 0'; else el.style.alignSelf = el.style.alignSelf || 'stretch';
        if (!parentType || parentType === 'frame' || parentType === 'abs') el.style.height = '100%';
      } else if (dim(h) != null && !(weight && parentVertical && dim(h) === 0)) el.style.height = dim(h) + 'px';
      if (weight && (parentRow || parentVertical)) el.style.flex = `${weight} 1 0`;
      el.style.flexShrink = el.style.flexShrink || '0';

      // ----- margins / padding -----
      const mAll = dim(a(n, 'layout_margin'));
      const m = {
        t: dim(a(n, 'layout_marginTop')) ?? dim(a(n, 'layout_marginVertical')) ?? mAll,
        b: dim(a(n, 'layout_marginBottom')) ?? dim(a(n, 'layout_marginVertical')) ?? mAll,
        l: dim(a(n, 'layout_marginStart')) ?? dim(a(n, 'layout_marginLeft')) ?? dim(a(n, 'layout_marginHorizontal')) ?? mAll,
        r: dim(a(n, 'layout_marginEnd')) ?? dim(a(n, 'layout_marginRight')) ?? dim(a(n, 'layout_marginHorizontal')) ?? mAll
      };
      el.style.margin = `${m.t || 0}px ${m.r || 0}px ${m.b || 0}px ${m.l || 0}px`;
      el._margins = m;
      const pAll = dim(a(n, 'padding'));
      const pd = [dim(a(n, 'paddingTop')) ?? dim(a(n, 'paddingVertical')) ?? pAll,
        dim(a(n, 'paddingEnd')) ?? dim(a(n, 'paddingRight')) ?? dim(a(n, 'paddingHorizontal')) ?? pAll,
        dim(a(n, 'paddingBottom')) ?? dim(a(n, 'paddingVertical')) ?? pAll,
        dim(a(n, 'paddingStart')) ?? dim(a(n, 'paddingLeft')) ?? dim(a(n, 'paddingHorizontal')) ?? pAll];
      if (pd.some(x => x != null)) el.style.padding = pd.map(x => (x || 0) + 'px').join(' ');

      // ----- appearance -----
      const bg = resolve(a(n, 'background'), res, problems, 'color');
      if (bg) el.style.background = bg;
      const tc = resolve(a(n, 'textColor'), res, problems, 'color');
      if (tc) el.style.color = tc;
      const ts = dim(a(n, 'textSize'));
      if (ts) el.style.fontSize = ts + 'px';
      const st = a(n, 'textStyle') || '';
      if (/bold/.test(st)) el.style.fontWeight = '700';
      if (/italic/.test(st)) el.style.fontStyle = 'italic';
      const vis = a(n, 'visibility');
      if (vis === 'gone') el.style.display = 'none';
      if (vis === 'invisible') el.style.visibility = 'hidden';
      if (a(n, 'enabled') === 'false') el.disabled = true;
      const alpha = a(n, 'alpha'); if (alpha) el.style.opacity = alpha;

      const grav = a(n, 'gravity') || '';
      const lg = a(n, 'layout_gravity') || '';
      if (lg && (parentVertical || parentRow)) {
        const self = parentVertical
          ? (/center_horizontal|^center$|\|center|center\|/.test(lg) ? 'center' : /end|right/.test(lg) ? 'flex-end' : null)
          : (/center_vertical|^center$/.test(lg) ? 'center' : /bottom/.test(lg) ? 'flex-end' : null);
        if (self) el.style.alignSelf = self;
      }

      // ----- containers -----
      const isGroup = ['LinearLayout', 'FrameLayout', 'ScrollView', 'ConstraintLayout', 'RelativeLayout', 'RadioGroup'].includes(type);
      if (isGroup) {
        let childType;
        if (type === 'LinearLayout' || type === 'RadioGroup') {
          // real Android: LinearLayout defaults to horizontal, RadioGroup defaults to vertical
          const o = a(n, 'orientation');
          const horiz = type === 'RadioGroup' ? o === 'horizontal' : o !== 'vertical';
          el.style.display = 'flex';
          el.style.flexDirection = horiz ? 'row' : 'column';
          el.style.alignItems = 'flex-start';
          childType = horiz ? 'row' : 'col';
          const main = /center_vertical|^center$|center\||\|center$/.test(grav) && !horiz || /center_horizontal|^center$|center\||\|center$/.test(grav) && horiz ? 'center'
            : (!horiz && /bottom/.test(grav)) || (horiz && /end|right/.test(grav)) ? 'flex-end' : 'flex-start';
          const cross = (!horiz && /center_horizontal|^center$|center\||\|center$/.test(grav)) || (horiz && /center_vertical|^center$|center\||\|center$/.test(grav)) ? 'center'
            : (!horiz && /end|right/.test(grav)) || (horiz && /bottom/.test(grav)) ? 'flex-end' : 'flex-start';
          el.style.justifyContent = main; el.style.alignItems = cross;
        } else if (type === 'ScrollView') {
          el.style.overflow = 'auto'; el.style.display = 'flex'; el.style.flexDirection = 'column'; childType = 'col';
        } else if (type === 'ConstraintLayout' || type === 'RelativeLayout') {
          el.style.position = 'relative'; childType = 'abs';
          if (!el.style.height) el.style.minHeight = '100%';
        } else { el.style.position = 'relative'; childType = 'frame'; }
        for (const c of Array.from(n.children)) {
          const ce = build(c, childType);
          if (childType === 'frame') placeFrame(ce, a(c, 'layout_gravity') || '');
          if (childType === 'abs') { ce.style.position = 'absolute'; ce._constraints = readConstraints(c); }
          el.appendChild(ce);
        }
        if (childType === 'abs') el._needsSolve = true;
        if (type === 'RadioGroup') {
          const gname = 'rg' + Math.random().toString(36).slice(2, 8);
          el.querySelectorAll('input[type=radio]').forEach(r => r.name = gname);
        }
      } else if (grav) {
        el.style.textAlign = /center_horizontal|^center$|center\||\|center$/.test(grav) ? 'center' : /end|right/.test(grav) ? 'right' : 'left';
        if (type === 'TextView' && /center_vertical|^center$/.test(grav)) { el.style.display = 'flex'; el.style.alignItems = 'center'; el.style.justifyContent = el.style.textAlign === 'center' ? 'center' : 'flex-start'; }
      }

      const oc = a(n, 'onClick');
      if (oc) el.dataset.onclick = oc;
      const idv = a(n, 'id');
      if (idv) {
        const id = idv.replace(/^@\+?id\//, '');
        el.dataset.id = id;
        views[id] = { el, type, id };
      }
      return el;

      function readConstraints(c) {
        const k = {};
        for (const name of ['Top_toTopOf', 'Top_toBottomOf', 'Bottom_toBottomOf', 'Bottom_toTopOf', 'Start_toStartOf', 'Start_toEndOf',
          'End_toEndOf', 'End_toStartOf', 'Left_toLeftOf', 'Right_toRightOf', 'Left_toRightOf', 'Right_toLeftOf']) {
          const v = ap(c, 'layout_constraint' + name);
          if (v) k[name.replace('Left', 'Start').replace('Right', 'End').replace('toLeftOf', 'toStartOf').replace('toRightOf', 'toEndOf')] = v === 'parent' ? 'parent' : v.replace(/^@\+?id\//, '');
        }
        k.hBias = Number(ap(c, 'layout_constraintHorizontal_bias') ?? 0.5);
        k.vBias = Number(ap(c, 'layout_constraintVertical_bias') ?? 0.5);
        if (a(c, 'layout_centerInParent') === 'true') { k.Top_toTopOf = k.Bottom_toBottomOf = k.Start_toStartOf = k.End_toEndOf = 'parent'; }
        if (a(c, 'layout_centerHorizontal') === 'true') { k.Start_toStartOf = k.End_toEndOf = 'parent'; }
        if (a(c, 'layout_below')) k.Top_toBottomOf = a(c, 'layout_below').replace(/^@\+?id\//, '');
        return k;
      }
    }

    function placeFrame(el, lg) {
      el.style.position = 'absolute';
      const h = /center_horizontal|^center$|\|center|center\|/.test(lg) ? 'c' : /end|right/.test(lg) ? 'e' : 's';
      const v = /center_vertical|^center$|\|center|center\|/.test(lg) ? 'c' : /bottom/.test(lg) ? 'e' : 's';
      el.style.left = h === 's' ? '0' : h === 'c' ? '50%' : 'auto';
      el.style.right = h === 'e' ? '0' : 'auto';
      el.style.top = v === 's' ? '0' : v === 'c' ? '50%' : 'auto';
      el.style.bottom = v === 'e' ? '0' : 'auto';
      el.style.transform = `translate(${h === 'c' ? '-50%' : '0'},${v === 'c' ? '-50%' : '0'})`;
    }

    return { root: rootEl, views, problems };
  }

  // Simplified ConstraintLayout solver — run after the root is attached to the DOM.
  function solve(root) {
    root.querySelectorAll('*').forEach(g => { if (g._needsSolve) solveGroup(g); });
    if (root._needsSolve) solveGroup(root);
  }
  function solveGroup(g) {
    const W = g.clientWidth, H = g.clientHeight;
    const kids = Array.from(g.children);
    const pos = {};
    const byId = {};
    kids.forEach(k => { if (k.dataset.id) byId[k.dataset.id] = k; });
    for (let pass = 0; pass < 3; pass++) {
      for (const k of kids) {
        const c = k._constraints || {}, m = k._margins || {};
        if (k.style.width === '0px' && (c.Start_toStartOf || c.Start_toEndOf) && (c.End_toEndOf || c.End_toStartOf)) k.style.width = 'auto';
        const w = k.offsetWidth, h = k.offsetHeight;
        const ref = (id, side) => {
          if (id === 'parent') return side === 'start' || side === 'top' ? 0 : side === 'end' ? W : H;
          const p = pos[id]; if (!p) return null;
          return { start: p.x, end: p.x + p.w, top: p.y, bottom: p.y + p.h }[side];
        };
        let L = c.Start_toStartOf ? ref(c.Start_toStartOf, 'start') : c.Start_toEndOf ? ref(c.Start_toEndOf, 'end') : null;
        let R = c.End_toEndOf ? ref(c.End_toEndOf, 'end') : c.End_toStartOf ? ref(c.End_toStartOf, 'start') : null;
        let T = c.Top_toTopOf ? ref(c.Top_toTopOf, 'top') : c.Top_toBottomOf ? ref(c.Top_toBottomOf, 'bottom') : null;
        let B = c.Bottom_toBottomOf ? ref(c.Bottom_toBottomOf, 'bottom') : c.Bottom_toTopOf ? ref(c.Bottom_toTopOf, 'top') : null;
        if (L != null) L += m.l || 0; if (R != null) R -= m.r || 0;
        if (T != null) T += m.t || 0; if (B != null) B -= m.b || 0;
        let x = L != null && R != null ? L + (R - L - w) * c.hBias : L != null ? L : R != null ? R - w : (m.l || 0);
        let y = T != null && B != null ? T + (B - T - h) * c.vBias : T != null ? T : B != null ? B - h : (m.t || 0);
        if (k.style.width === 'auto' && L != null && R != null) { k.style.width = (R - L) + 'px'; x = L; }
        k.style.left = x + 'px'; k.style.top = y + 'px'; k.style.margin = '0';
        if (k.dataset.id) pos[k.dataset.id] = { x, y, w: k.offsetWidth, h: k.offsetHeight };
      }
    }
  }

  function layoutIds(xmlSrc) {
    const ids = new Set();
    (xmlSrc.match(/@\+id\/([A-Za-z_]\w*)/g) || []).forEach(s => ids.add(s.slice(5)));
    return ids;
  }

  window.DSE_layout = { inflate, solve, parseXml, readValues, layoutIds };
})();
