/* Android Studio For Education Use For MacOS — IDE shell, build simulation, emulator and Logcat. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const L = window.DSE_layout, K = window.DSE_kotlin, J = window.DSE_java, TPL = window.DSE_TEMPLATES;

  // ================= storage =================
  const store = {
    load() { try { return JSON.parse(localStorage.getItem('dse.projects') || '[]'); } catch { return []; } },
    save(list) { try { localStorage.setItem('dse.projects', JSON.stringify(list)); } catch { /* private mode */ } },
    getDone() { try { return JSON.parse(localStorage.getItem('dse.lessons') || '{}'); } catch { return {}; } },
    setDone(d) { try { localStorage.setItem('dse.lessons', JSON.stringify(d)); } catch { } }
  };
  let projects = store.load();
  let P = null; // current project
  const persist = () => { if (P) { const i = projects.findIndex(x => x.id === P.id); if (i >= 0) projects[i] = P; else projects.unshift(P); } store.save(projects); };

  // ================= welcome =================
  let tplChoice = 'empty';
  function renderRecent() {
    const ul = $('#recentList');
    if (!projects.length) { ul.innerHTML = '<li class="muted" style="cursor:default">No projects yet — click New Project to start.</li>'; return; }
    ul.innerHTML = projects.map(p => `<li data-id="${esc(p.id)}"><span class="ico">${esc(p.name[0] || 'A').toUpperCase()}</span>
      <div><div>${esc(p.name)}</div><div class="muted" style="font-size:11.5px">~/AndroidStudioProjects/${esc(dirName(p.name))} · ${esc(TPL[p.template]?.title || '')}</div></div>
      <button class="del" data-del="${esc(p.id)}" title="Remove from list">✕</button></li>`).join('');
  }
  function showPane(name) {
    $$('.wpane').forEach(x => x.hidden = x.id !== 'pane-' + name);
    $$('.wnav').forEach(b => b.classList.toggle('on', b.dataset.pane === name));
  }
  function renderTemplates() {
    $('#tplGrid').innerHTML = Object.entries(TPL).map(([k, t]) => `<button class="tpl ${k === tplChoice ? 'on' : ''}" data-tpl="${k}">
      <div class="thumb"><pre style="margin:0;font:11px Roboto,sans-serif;text-align:center">${esc(t.thumb)}</pre></div><b>${esc(t.title)}</b><span>${esc(t.desc)}</span></button>`).join('');
  }
  $('#tplGrid').addEventListener('click', e => {
    const b = e.target.closest('.tpl'); if (!b) return;
    tplChoice = b.dataset.tpl; renderTemplates();
    const names = { empty: 'My Application', counter: 'Counter', login: 'Login Demo', lifecycle: 'Lifecycle Lab', broken: 'Debug Challenge',
      radio: 'Subscription', spinner: 'Appointment', listview: 'Chapter List', intent: 'Birth Month' };
    $('#fName').value = names[tplChoice]; syncPkg(); syncLang();
  });
  function syncLang() {
    const only = TPL[tplChoice].javaOnly;
    const k = $('#fLang').querySelector('option[value=kotlin]');
    k.disabled = !!only; k.textContent = only ? 'Kotlin (this template is Java only)' : 'Kotlin';
    if (only) $('#fLang').value = 'java';
  }
  function syncPkg() { $('#fPkg').value = 'com.example.' + ($('#fName').value.toLowerCase().replace(/[^a-z0-9]/g, '') || 'app'); }
  $('#fName').addEventListener('input', syncPkg);
  $$('.wnav').forEach(b => b.addEventListener('click', () => showPane(b.dataset.pane)));
  $('#btnNewProject').addEventListener('click', () => { renderTemplates(); syncLang(); showPane('wizard'); });
  $('#btnWizCancel').addEventListener('click', () => showPane('projects'));
  $('#btnWizFinish').addEventListener('click', () => {
    const name = $('#fName').value.trim() || 'My Application';
    const pkg = $('#fPkg').value.trim();
    if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(pkg)) { $('#fPkg').focus(); $('#fPkg').style.borderColor = 'var(--err)'; return; }
    const p = window.DSE_makeProject(tplChoice, name, pkg, $('#fMin').value, $('#fLang').value);
    projects.unshift(p); store.save(projects);
    openProject(p, true);
  });
  $('#recentList').addEventListener('click', e => {
    const d = e.target.closest('[data-del]');
    if (d) { e.stopPropagation(); projects = projects.filter(p => p.id !== d.dataset.del); store.save(projects); renderRecent(); return; }
    const li = e.target.closest('li[data-id]'); if (!li) return;
    openProject(projects.find(p => p.id === li.dataset.id), false);
  });
  const LEARN = [
    ['Project structure', 'Open the Project panel. <b>manifests</b> declares the app, <b>kotlin+java</b> holds code, <b>res/layout</b> holds XML screens, <b>res/values</b> holds strings & colors, <b>Gradle Scripts</b> configures the build.'],
    ['Layouts', 'Open activity_main.xml. Switch between Code / Split / Design. Change <code>android:text</code> or <code>android:gravity</code> and watch the preview.'],
    ['Run the app', 'Press ▶ Run. Watch the Build window (Gradle tasks), then the emulator boots and launches your app.'],
    ['Logcat', 'Use <code>Log.d("TAG", "message")</code> in Kotlin and filter Logcat with <code>tag:TAG</code>. Remove <code>package:mine</code> to see system logs too.'],
    ['Lifecycle', 'Create a <b>Lifecycle Lab</b> project. Press Home, Back and Rotate on the emulator and read the order of callbacks.'],
    ['Debugging', 'Create a <b>Debug Challenge</b> project. Fix the build error, then read the crash stack trace in Logcat.']
  ];
  $('#learnList').innerHTML = LEARN.map(([t, d]) => `<li><b>${t}.</b> ${d}</li>`).join('');

  function dirName(name) { return name.replace(/[^A-Za-z0-9]/g, '') || 'MyApplication'; }

  // ================= IDE: open project =================
  let activePath = null;
  function openProject(p, fresh) {
    P = p; activePath = P.active || P.open[0];
    $('#welcome').hidden = true; $('#ide').hidden = false;
    $('#tbProject').textContent = P.name;
    $('#termPrompt').textContent = `~/AndroidStudioProjects/${dirName(P.name)} $`;
    renderTree(); renderTabs(); loadEditor();
    buildOut.innerHTML = ''; logs.length = 0; renderLog();
    // a different project = a different app: nothing of it is installed on the emulator yet
    emu.act = null; emu.installed = false; emu.saved = null;
    if (emu.state !== 'off' && emu.state !== 'booting') showLauncher();
    termOut.textContent = 'Welcome to the Edu terminal. Type "help".\n';
    gradleSync(fresh);
    renderLessons();
    analyze();
  }
  $('#btnHome').addEventListener('click', () => {
    stopApp(true); persist(); P = null;
    $('#ide').hidden = true; $('#welcome').hidden = false; renderRecent(); showPane('projects');
  });

  // ================= project tree (Android view) =================
  const collapsed = new Set();
  function treeModel() {
    const f = Object.keys(P.files);
    const pkgPath = 'app/src/main/java/' + P.pkg.replace(/\./g, '/') + '/';
    const g = (label, icon, kids, key) => ({ label, icon, kids, key });
    const file = (path, label) => ({ path, label: label || path.split('/').pop() });
    return [g('app', '📦', [
      g('manifests', '📁', f.filter(x => x.endsWith('AndroidManifest.xml')).map(x => file(x)), 'manifests'),
      g('kotlin+java', '📁', [g(P.pkg, '📦', f.filter(x => x.startsWith(pkgPath)).map(x => file(x)), 'pkg')], 'java'),
      g('res', '📁', [
        g('layout', '📁', f.filter(x => x.includes('/res/layout/')).map(x => file(x)), 'layout'),
        g('values', '📁', f.filter(x => x.includes('/res/values/')).map(x => file(x)), 'values')
      ], 'res')
    ], 'app'),
    g('Gradle Scripts', '🐘', [
      file('build.gradle.kts', 'build.gradle.kts (Project: ' + dirName(P.name) + ')'),
      file('app/build.gradle.kts', 'build.gradle.kts (Module :app)'),
      file('gradle/libs.versions.toml', 'libs.versions.toml (Version Catalog)'),
      file('settings.gradle.kts', 'settings.gradle.kts (Project Settings)')
    ], 'gradle')];
  }
  function fileIcon(p) { return p.endsWith('.java') ? '☕' : p.endsWith('.kt') ? '🟣' : p.endsWith('.kts') ? '🐘' : p.endsWith('.toml') ? '⚙️' : p.includes('/layout/') ? '🖼' : p.endsWith('Manifest.xml') ? '📄' : '🔶'; }
  function renderTree() {
    const rows = [];
    const walk = (nodes, depth) => nodes.forEach(n => {
      if (n.kids) {
        const c = collapsed.has(n.key);
        rows.push(`<div class="node" data-key="${n.key}" style="padding-left:${8 + depth * 14}px"><span class="tw">${c ? '▸' : '▾'}</span><span class="fi">${n.icon}</span>${esc(n.label)}</div>`);
        if (!c) walk(n.kids, depth + 1);
      } else rows.push(`<div class="node ${n.path === activePath ? 'sel' : ''}" data-path="${esc(n.path)}" style="padding-left:${8 + depth * 14}px"><span class="tw"></span><span class="fi">${fileIcon(n.path)}</span>${esc(n.label)}</div>`);
    });
    walk(treeModel(), 0);
    $('#tree').innerHTML = rows.join('');
  }
  $('#tree').addEventListener('click', e => {
    const n = e.target.closest('.node'); if (!n) return;
    if (n.dataset.key) { collapsed.has(n.dataset.key) ? collapsed.delete(n.dataset.key) : collapsed.add(n.dataset.key); renderTree(); }
    else openFile(n.dataset.path);
  });
  $$('.rail').forEach(b => b.addEventListener('click', () => {
    $$('.rail').forEach(x => x.classList.toggle('on', x === b));
    const lessons = b.dataset.tool === 'lessons';
    $('#tree').hidden = lessons; $('#lessons').hidden = !lessons;
    $('#leftTitle').innerHTML = lessons ? 'Lessons <span class="muted">· 教学任务</span>' : 'Project <span class="muted">· Android</span>';
  }));

  // ================= tabs & editor =================
  function openFile(path, line) {
    if (!P.files[path]) return;
    if (!P.open.includes(path)) P.open.push(path);
    activePath = P.active = path;
    renderTabs(); renderTree(); loadEditor();
    if (line) gotoLine(line);
    persist();
  }
  function renderTabs() {
    $('#tabs').innerHTML = P.open.map(p => `<div class="tab ${p === activePath ? 'on' : ''}" data-path="${esc(p)}"><span>${fileIcon(p)}</span>${esc(p.split('/').pop())}<button class="close" data-close="${esc(p)}" title="Close">×</button></div>`).join('');
  }
  $('#tabs').addEventListener('click', e => {
    const c = e.target.closest('[data-close]');
    if (c) {
      P.open = P.open.filter(x => x !== c.dataset.close);
      if (!P.open.length) P.open = [Object.keys(P.files).find(f => f.endsWith('.kt'))];
      if (activePath === c.dataset.close) activePath = P.active = P.open[P.open.length - 1];
      renderTabs(); loadEditor(); renderTree(); return;
    }
    const t = e.target.closest('.tab'); if (t) openFile(t.dataset.path);
  });

  const code = $('#code'), hl = $('#hl'), gutter = $('#gutter');
  let viewMode = 'split';
  function loadEditor() {
    code.value = P.files[activePath] ?? '';
    paint();
    const isLayout = activePath.includes('/res/layout/');
    $('#design').hidden = !isLayout;
    const split = $('#editorSplit');
    split.classList.toggle('design-only', isLayout && viewMode === 'design');
    split.classList.toggle('code-only', !isLayout || viewMode === 'code');
    if (isLayout) renderDesign();
    code.scrollTop = 0; $('#codeWrap').scrollTop = 0;
    updateStatus();
  }
  let errLines = new Set();
  function paint() {
    const src = code.value;
    hl.innerHTML = window.DSE_highlight(activePath, src) + '\n';
    const n = src.split('\n').length;
    let g = '';
    for (let i = 1; i <= n; i++) g += errLines.has(i) ? `<div class="err">● ${i}</div>` : `<div>${i}</div>`;
    gutter.innerHTML = g;
    const lines = n * 20 + 50;
    code.style.height = hl.style.height = lines + 'px';
    const w = Math.max(...src.split('\n').map(l => l.length)) * 7.9 + 80;
    $('.code-box').style.width = Math.max(w, 300) + 'px';
  }
  let anTimer;
  code.addEventListener('input', () => {
    P.files[activePath] = code.value; paint(); updateStatus();
    clearTimeout(anTimer); anTimer = setTimeout(() => { analyze(); if (activePath.includes('/layout/') || activePath.includes('/values/')) renderDesign(); persist(); }, 300);
  });
  code.addEventListener('keydown', e => {
    if (e.key === 'Tab') {
      e.preventDefault();
      document.execCommand('insertText', false, '    ');
    } else if (e.key === 'Enter') {
      const before = code.value.slice(0, code.selectionStart);
      const lineStart = before.lastIndexOf('\n') + 1;
      const indent = before.slice(lineStart).match(/^\s*/)[0];
      const extra = /[{(]\s*$/.test(before) ? '    ' : '';
      e.preventDefault();
      document.execCommand('insertText', false, '\n' + indent + extra);
    } else if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); persist(); flashStatus('All files saved'); }
  });
  code.addEventListener('keyup', updateStatus); code.addEventListener('click', updateStatus);
  document.addEventListener('keydown', e => { if (e.ctrlKey && e.key === 'r' && !$('#ide').hidden) { e.preventDefault(); run(); } });
  function updateStatus() {
    if (!P) return;
    const before = code.value.slice(0, code.selectionStart);
    const line = before.split('\n').length, col = before.length - before.lastIndexOf('\n');
    const lang = activePath.endsWith('.java') ? 'Java' : activePath.endsWith('.kt') ? 'Kotlin' : activePath.endsWith('.kts') ? 'Gradle Kotlin DSL' : activePath.endsWith('.xml') ? 'XML' : 'TOML';
    $('#statusline').textContent = `${dirName(P.name)} > ${activePath.replace(/^app\/src\/main\//, 'app > ').replace(/\//g, ' > ')}      ${line}:${col}   LF   UTF-8   4 spaces   ${lang}`;
  }
  let flashT;
  function flashStatus(msg) { $('#statusline').textContent = msg; clearTimeout(flashT); flashT = setTimeout(updateStatus, 1800); }
  function gotoLine(line) {
    const lines = code.value.split('\n');
    const idx = lines.slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0);
    code.focus(); code.setSelectionRange(idx, idx + (lines[line - 1] || '').length);
    $('#codeWrap').scrollTop = Math.max(0, (line - 6) * 20);
    updateStatus();
  }

  // view segment (Code / Split / Design)
  $('#viewSeg').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    viewMode = b.dataset.v;
    $$('#viewSeg button').forEach(x => x.classList.toggle('on', x === b));
    loadEditor();
  });

  // ================= project helpers =================
  const codeFiles = () => Object.keys(P.files).filter(f => f.startsWith('app/src/main/java/') && /\.(kt|java)$/.test(f));
  const classOf = f => f.split('/').pop().replace(/\.(kt|java)$/, '');
  const activityPath = (name = 'MainActivity') => codeFiles().find(f => classOf(f) === name);
  const kotlinPath = () => activityPath('MainActivity') || codeFiles()[0];
  function compileFile(path) {
    const ctx = compileCtx(); ctx.activityName = classOf(path);
    return path.endsWith('.java') ? J.compile(P.files[path], ctx) : K.compile(P.files[path], ctx);
  }
  const layoutFiles = () => Object.keys(P.files).filter(f => f.includes('/res/layout/'));
  function manifestInfo() {
    const r = L.parseXml(P.files['app/src/main/AndroidManifest.xml'] || '');
    if (r.error) return { error: r.error, line: r.line };
    const A = 'http://schemas.android.com/apk/res/android';
    const app = r.doc.querySelector('application');
    const label = app?.getAttributeNS(A, 'label') || 'App';
    const theme = app?.getAttributeNS(A, 'theme') || '';
    const acts = Array.from(r.doc.querySelectorAll('activity')).map(a => ({
      name: (a.getAttributeNS(A, 'name') || '').replace(/^.*\./, ''),
      launcher: !!a.querySelector('action[*|name="android.intent.action.MAIN"]') || /android.intent.action.MAIN/.test(a.outerHTML),
      exported: a.getAttributeNS(A, 'exported')
    }));
    return { label, theme, acts };
  }
  function appLabel() {
    const m = manifestInfo(); if (m.error) return P.name;
    const res = L.readValues(P.files);
    return m.label.startsWith('@string/') ? (res.string[m.label.slice(8)] ?? P.name) : m.label;
  }
  function hasActionBar() {
    const t = P.files['app/src/main/res/values/themes.xml'] || '';
    return !/NoActionBar/.test(t);
  }
  function gradleInfo() {
    const g = P.files['app/build.gradle.kts'] || '';
    const num = k => { const m = g.match(new RegExp(`\\b${k}\\s*=\\s*(\\d+)`)); return m ? Number(m[1]) : null; };
    const str = k => { const m = g.match(new RegExp(`\\b${k}\\s*=\\s*"([^"]*)"`)); return m ? m[1] : null; };
    let bal = 0; for (const c of g) { if (c === '{') bal++; if (c === '}') bal--; }
    return { minSdk: num('minSdk'), targetSdk: num('targetSdk'), compileSdk: num('compileSdk'), appId: str('applicationId') || P.pkg, versionName: str('versionName') || '1.0', balanced: bal === 0 };
  }

  // ================= analysis → Problems & gutter =================
  let problems = [];
  function compileCtx() {
    const ids = new Set(), layouts = new Set();
    layoutFiles().forEach(f => { layouts.add(f.split('/').pop().replace('.xml', '')); L.layoutIds(P.files[f]).forEach(i => ids.add(i)); });
    return { ids, layouts, classes: new Set(codeFiles().map(classOf)), res: L.readValues(P.files), activityName: 'MainActivity' };
  }
  function analyze() {
    problems = [];
    for (const kp of codeFiles()) {
      const r = compileFile(kp);
      r.errors.forEach(e => problems.push({ path: kp, line: e.line, col: e.col, msg: e.msg, sev: 'e' }));
      r.warnings.forEach(e => problems.push({ path: kp, line: e.line, col: e.col, msg: e.msg, sev: 'w' }));
    }
    for (const f of Object.keys(P.files)) {
      if (!f.endsWith('.xml')) continue;
      const r = L.parseXml(P.files[f]);
      if (r.error) problems.push({ path: f, line: r.line, col: 1, msg: r.error, sev: 'e' });
      else if (f.includes('/layout/')) {
        const inf = L.inflate(P.files[f], P.files);
        (inf.problems || []).forEach(m => problems.push({ path: f, line: findLine(P.files[f], m), col: 1, msg: m, sev: /Cannot resolve/.test(m) ? 'e' : 'w' }));
      }
    }
    const errs = problems.filter(p => p.sev === 'e').length;
    $('#probCount').hidden = !errs; $('#probCount').textContent = errs;
    $('#probList').innerHTML = problems.length ? problems.map((p, i) => `<li class="${p.sev}" data-i="${i}">${esc(p.path.split('/').pop())}:${p.line}  ${esc(p.msg)}</li>`).join('')
      : '<li class="w" style="list-style:none">No problems found 🎉</li>';
    errLines = new Set(problems.filter(p => p.path === activePath && p.sev === 'e').map(p => p.line));
    paintGutterOnly();
  }
  function findLine(src, msg) {
    const m = msg.match(/'(@\w+\/\w+)'|<([\w.]+)>/);
    const key = m ? (m[1] || '<' + m[2]) : null;
    if (!key) return 1;
    const i = src.indexOf(key); return i < 0 ? 1 : src.slice(0, i).split('\n').length;
  }
  function paintGutterOnly() {
    const n = code.value.split('\n').length; let g = '';
    for (let i = 1; i <= n; i++) g += errLines.has(i) ? `<div class="err">● ${i}</div>` : `<div>${i}</div>`;
    gutter.innerHTML = g;
  }
  $('#probList').addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) { const p = problems[li.dataset.i]; openFile(p.path, p.line); } });

  // ================= design preview =================
  function renderDesign() {
    const host = $('#designScreen');
    const lf = activePath.includes('/layout/') ? activePath : layoutFiles()[0];
    const r = L.inflate(P.files[lf], P.files, { design: true });
    host.innerHTML = '';
    if (r.error) { host.innerHTML = `<div style="padding:20px;color:#b3261e;font:14px Roboto,sans-serif">Render problem<br><small>${esc(r.error)}</small></div>`; return; }
    const root = document.createElement('div'); root.className = 'aroot';
    if (hasActionBar()) { const bar = document.createElement('div'); bar.className = 'abar'; bar.textContent = appLabel(); root.appendChild(bar); }
    const content = document.createElement('div'); content.className = 'acontent'; content.appendChild(r.root);
    r.root.style.flex = r.root.style.flex || '1 1 auto';
    root.appendChild(content); host.appendChild(root);
    L.solve(r.root);
    r.root.querySelectorAll('input,button').forEach(x => x.tabIndex = -1);
  }

  // ================= Build window =================
  const buildOut = $('#buildOut');
  function bLine(html, cls) { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; buildOut.appendChild(d); buildOut.scrollTop = buildOut.scrollHeight; }
  function showBottom(name) {
    $$('#bottomTabs button').forEach(b => b.classList.toggle('on', b.dataset.b === name));
    $$('.bpane').forEach(p => p.hidden = p.id !== 'b-' + name);
    if (name === 'terminal') $('#termIn').focus();
  }
  $('#bottomTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) showBottom(b.dataset.b); });
  buildOut.addEventListener('click', e => { const a = e.target.closest('[data-goto]'); if (a) { const [p, l] = a.dataset.goto.split('|'); openFile(p, Number(l)); } });
  const projDir = () => `/Users/you/AndroidStudioProjects/${dirName(P.name)}`;

  let syncing = false;
  async function gradleSync(fresh) {
    while (syncing) await sleep(50);
    syncing = true;
    showBottom('build');
    const t0 = performance.now();
    bLine(`<span class="i">${fresh ? 'Gradle sync started' : 'Gradle sync'}</span> <span class="muted">— ${projDir()}</span>`);
    const g = gradleInfo();
    await sleep(fresh ? 500 : 250);
    if (!g.balanced) { bLine(`<span class="e">Build file '${projDir()}/app/build.gradle.kts' line: — Unexpected tokens (use ';' to separate expressions on the same line) / missing '}'</span>`); bLine('<span class="e">Gradle sync failed</span>'); syncing = false; return false; }
    if (fresh) { bLine('Download https://dl.google.com/dl/android/maven2/com/android/tools/build/gradle/8.7.3/gradle-8.7.3.pom <span class="muted">(simulated, nothing is downloaded)</span>'); await sleep(350); }
    bLine(`Configure project :app  <span class="muted">compileSdk ${g.compileSdk} · minSdk ${g.minSdk} · targetSdk ${g.targetSdk}</span>`);
    await sleep(200);
    bLine(`<span class="ok">Gradle sync finished</span> in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    syncing = false; return true;
  }
  $('#btnSync').addEventListener('click', () => gradleSync(false));

  let building = false;
  async function run() {
    if (!P || building) return;
    building = true; $('#btnRun').disabled = true;
    persist(); analyze();
    buildOut.innerHTML = ''; showBottom('build');
    const t0 = performance.now();
    const ok = await gradleSync(false);
    if (!ok) return endBuild(false, t0);
    bLine(`<span class="muted">Executing tasks: [:app:assembleDebug] in project ${projDir()}</span>`);
    const g = gradleInfo();
    const tasks = [':app:preBuild UP-TO-DATE', ':app:preDebugBuild UP-TO-DATE', ':app:checkDebugAarMetadata', ':app:generateDebugResValues',
      ':app:mapDebugSourceSetPaths', ':app:generateDebugResources', ':app:mergeDebugResources', ':app:processDebugMainManifest',
      ':app:processDebugManifest', ':app:processDebugResources', ':app:compileDebugKotlin' + (codeFiles().some(f => f.endsWith('.kt')) ? '' : ' NO-SOURCE'), ':app:compileDebugJavaWithJavac' + (codeFiles().some(f => f.endsWith('.java')) ? '' : ' NO-SOURCE'),
      ':app:dexBuilderDebug', ':app:mergeDebugDexs', ':app:packageDebug', ':app:createDebugApkListingFileRedirect', ':app:assembleDebug'];
    const xmlErr = problems.filter(p => p.sev === 'e' && p.path.endsWith('.xml'));
    const ktErr = problems.filter(p => p.sev === 'e' && p.path.endsWith('.kt'));
    const jErr = problems.filter(p => p.sev === 'e' && p.path.endsWith('.java'));
    const man = manifestInfo();
    for (const t of tasks) {
      await sleep(40 + Math.random() * 70);
      bLine(`&gt; Task ${t}`);
      if (t === ':app:mergeDebugResources' && xmlErr.some(p => !p.path.endsWith('Manifest.xml'))) {
        bLine('&gt; Task :app:mergeDebugResources <span class="e">FAILED</span>');
        xmlErr.filter(p => !p.path.endsWith('Manifest.xml')).forEach(p =>
          bLine(`<span class="e">ERROR:</span> <span class="lnk" data-goto="${esc(p.path)}|${p.line}">${esc(projDir() + '/' + p.path)}:${p.line}</span>: AAPT: error: ${esc(p.msg.replace(/^Cannot resolve symbol '@(\w+)\/(\w+)'$/, (m, k, n) => `resource ${k}/${n} (aka ${g.appId}:${k}/${n}) not found.`))}`));
        return endBuild(false, t0, 'Execution failed for task \':app:mergeDebugResources\'. > Android resource compilation failed');
      }
      if (t === ':app:processDebugMainManifest' && man.error) {
        bLine(`<span class="e">ERROR:</span> <span class="lnk" data-goto="app/src/main/AndroidManifest.xml|${man.line}">AndroidManifest.xml:${man.line}</span>: ${esc(man.error)}`);
        return endBuild(false, t0, "Manifest merger failed");
      }
      if (t.startsWith(':app:compileDebugJavaWithJavac') && codeFiles().some(f => f.endsWith('.java'))) {
        const link = p => `<span class="lnk" data-goto="${esc(p.path)}|${p.line}">${esc(projDir() + '/' + p.path)}:${p.line}</span>`;
        problems.filter(p => p.sev === 'w' && p.path.endsWith('.java')).forEach(p => bLine(`${link(p)}: <span class="w">warning:</span> ${esc(p.msg)}`));
        if (jErr.length) {
          bLine('&gt; Task :app:compileDebugJavaWithJavac <span class="e">FAILED</span>');
          jErr.forEach(p => {
            const src = (P.files[p.path] || '').split('\n')[p.line - 1] || '';
            bLine(`${link(p)}: <span class="e">error:</span> ${esc(p.msg)}\n<span class="muted">${esc(src)}\n${' '.repeat(Math.max(0, p.col - 1))}^</span>`);
          });
          bLine(`${jErr.length} error${jErr.length > 1 ? 's' : ''}`);
          return endBuild(false, t0, "Execution failed for task ':app:compileDebugJavaWithJavac'. > Compilation failed; see the compiler error output for details.");
        }
      }
      if (t.startsWith(':app:compileDebugKotlin') && codeFiles().some(f => f.endsWith('.kt'))) {
        problems.filter(p => p.sev === 'w' && p.path.endsWith('.kt')).forEach(p =>
          bLine(`<span class="w">w:</span> <span class="lnk" data-goto="${esc(p.path)}|${p.line}">file://${esc(projDir() + '/' + p.path)}:${p.line}:${p.col}</span> ${esc(p.msg)}`));
        if (ktErr.length) {
          bLine('&gt; Task :app:compileDebugKotlin <span class="e">FAILED</span>');
          ktErr.forEach(p => bLine(`<span class="e">e:</span> <span class="lnk" data-goto="${esc(p.path)}|${p.line}">file://${esc(projDir() + '/' + p.path)}:${p.line}:${p.col}</span> ${esc(p.msg)}`));
          return endBuild(false, t0, "Execution failed for task ':app:compileDebugKotlin'. > Compilation error. See log for more details");
        }
      }
    }
    bLine(`<span class="ok">BUILD SUCCESSFUL</span> in ${((performance.now() - t0) / 1000).toFixed(0) || 1}s`);
    bLine(`<span class="muted">${tasks.length + 17} actionable tasks: ${tasks.length - 3} executed, 20 up-to-date</span>`);
    building = false; $('#btnRun').disabled = false;
    // install & launch
    const launcher = man.acts && man.acts.find(a => a.launcher);
    if (!launcher) { bLine('<span class="e">Error running \'app\': Default Activity not found</span>'); return; }
    if (launcher.name !== 'MainActivity') { bLine(`<span class="e">Error: Activity class {${g.appId}/${g.appId}.${esc(launcher.name)}} does not exist.</span>`); return; }
    if (g.minSdk > DEVICE_API) {
      bLine(`<span class="e">Installation did not succeed.\nThe application could not be installed: INSTALL_FAILED_OLDER_SDK\nThe device's API level (${DEVICE_API}) is lower than the app's minSdk (${g.minSdk}).</span>`); return;
    }
    await deployToEmulator();
  }
  function endBuild(ok, t0, why) {
    if (why) { bLine(''); bLine(`<span class="e">FAILURE: Build failed with an exception.</span>`); bLine(`<span class="e">* What went wrong:\n${esc(why)}</span>`); }
    bLine(`<span class="e">BUILD FAILED</span> in ${Math.max(1, Math.round((performance.now() - t0) / 1000))}s`);
    building = false; $('#btnRun').disabled = false;
    flashStatus('Build failed — see the Build window');
  }
  $('#btnRun').addEventListener('click', run);

  // ================= Logcat =================
  const logs = [];
  const logOut = $('#logOut');
  $('#logFilter').value = 'package:mine';
  function ts() {
    const d = new Date(); const p = (n, l = 2) => String(n).padStart(l, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
  }
  function log(level, tag, msg, mine = true, pid) {
    logs.push({ t: ts(), level, tag, msg: String(msg), mine, pid: pid || (mine ? emu.pid : 1543) });
    if (logs.length > 3000) logs.splice(0, 500);
    renderLogSoon();
  }
  let lr;
  function renderLogSoon() { if (lr) return; lr = requestAnimationFrame(() => { lr = null; renderLog(); }); }
  function renderLog() {
    const f = $('#logFilter').value.trim();
    const toks = f.split(/\s+/).filter(Boolean);
    const mineOnly = toks.includes('package:mine');
    const tag = toks.find(t => t.startsWith('tag:'))?.slice(4);
    const lvl = toks.find(t => t.startsWith('level:'))?.slice(6);
    const order = 'VDIWEA';
    const minL = lvl ? order.indexOf(lvl[0].toUpperCase()) : 0;
    const text = toks.filter(t => !/^(package|tag|level):/.test(t)).join(' ').toLowerCase();
    const pkg = P ? gradleInfo().appId : '';
    const rows = logs.filter(l => (!mineOnly || l.mine) && (!tag || l.tag.toLowerCase().includes(tag.toLowerCase())) && order.indexOf(l.level) >= minL &&
      (!text || (l.tag + ' ' + l.msg).toLowerCase().includes(text)));
    const cls = { V: 'v', D: 'd', I: 'i', W: 'w', E: 'e', A: 'e' };
    logOut.innerHTML = rows.slice(-800).map(l => `<span class="${cls[l.level]}">${l.t}  ${String(l.pid).padStart(5)}-${String(l.pid).padStart(5)}  <span class="tag">${esc(l.tag.padEnd(22).slice(0, 22))}</span> ${esc((l.mine ? pkg : 'system_process').padEnd(28).slice(0, 28))} ${l.level}  ${esc(l.msg)}</span>`).join('\n');
    logOut.scrollTop = logOut.scrollHeight;
  }
  $('#logFilter').addEventListener('input', renderLog);
  $('#logClear').addEventListener('click', () => { logs.length = 0; renderLog(); });

  // ================= Emulator =================
  const DEVICE_API = 35;
  const screen = $('#screen');
  // The emulator keeps a stack of Activities (Back / finish() pop it, startActivity() pushes).
  const emu = {
    state: 'off', pid: 0, land: false, saved: null, installed: false, stack: [],
    get act() { return this.stack[this.stack.length - 1] || null; },
    set act(v) { if (v === null) this.stack = []; else this.stack.push(v); },
    get actState() { return this.act ? this.act.state : 'destroyed'; },
    set actState(v) { if (this.act) this.act.state = v; }
  };

  function clock() { const d = new Date(); $('#sbTime').textContent = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; }
  setInterval(clock, 15000); clock();

  async function bootEmulator() {
    $('#emuPanel').hidden = false;
    if (emu.state !== 'off') return;
    emu.state = 'booting';
    screen.innerHTML = '<div class="boot"><div class="boot-logo">android</div></div>';
    log('I', 'emulator', 'Launching Pixel_8_API_35 (simulated)…', false, 1);
    await sleep(1600);
    ['Zygote: System server process 1543 has been created', 'SystemServer: Entered the Android system server!', 'ActivityManager: System now ready',
      'WindowManager: Boot animation finished'].forEach(m => log('I', m.split(':')[0], m.split(': ')[1], false));
    emu.state = 'home';
    showLauncher();
  }
  function showLauncher() {
    emu.state = 'home';
    const d = new Date();
    const appIcon = emu.installed ? `<button class="app-ico" id="appIcon"><i style="background:#3ddc84;color:#0d1f14">${esc(appLabel()[0] || 'A')}</i>${esc(appLabel())}</button>` : '';
    screen.innerHTML = `<div class="launcher"><div class="clock">${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}</div>
      <div class="date">${d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</div>
      <div class="apps">
        <button class="app-ico" disabled><i style="background:#e8f0fe;color:#1a73e8">☎</i>Phone</button>
        <button class="app-ico" disabled><i style="background:#e6f4ea;color:#188038">✉</i>Messages</button>
        <button class="app-ico" disabled><i style="background:#fce8e6;color:#d93025">◉</i>Chrome</button>
        <button class="app-ico" disabled><i style="background:#f1f3f4;color:#5f6368">⚙</i>Settings</button>
        ${appIcon}
      </div></div>`;
    const ic = $('#appIcon'); if (ic) ic.addEventListener('click', () => launchFromLauncher());
  }
  async function deployToEmulator() {
    await bootEmulator();
    while (emu.state === 'booting') await sleep(100);
    const g = gradleInfo();
    bLine(`<span class="muted">${ts()}: Launching 'app' on Pixel 8 API 35.</span>`);
    bLine(`Install successfully finished in ${(250 + Math.random() * 300) | 0} ms.`);
    bLine(`$ adb shell am start -n "${g.appId}/${P.pkg}.MainActivity" -a android.intent.action.MAIN -c android.intent.category.LAUNCHER`);
    while (emu.act) await destroyActivity(); // re-install kills the old process
    emu.installed = true;
    newProcess();
    await createActivity('MainActivity', null);
  }
  function newProcess() {
    emu.pid = 4000 + Math.floor(Math.random() * 5000);
    log('I', 'ActivityManager', `Start proc ${emu.pid}:${gradleInfo().appId}/u0a190 for top-activity {${gradleInfo().appId}/.MainActivity}`, false);
    log('I', 'Zygote', 'Process forked', true);
  }

  // ---- classes shared by every runtime ----
  const Kt = K.KtException;
  class Intent {
    constructor(ctx, target) { this.target = target || null; this.extras = {}; }
    putExtra(k, v) { this.extras[k] = v; return this; }
    getStringExtra(k) { const v = this.extras[k]; return typeof v === 'string' ? v : null; }
    getIntExtra(k, d) { const v = this.extras[k]; return typeof v === 'number' && Number.isInteger(v) ? v : d; }
    getDoubleExtra(k, d) { const v = this.extras[k]; return typeof v === 'number' ? v : d; }
    getBooleanExtra(k, d) { const v = this.extras[k]; return typeof v === 'boolean' ? v : d; }
    hasExtra(k) { return k in this.extras; }
  }
  class ArrayAdapter {
    constructor(ctx, layout, data) { this.items = Array.isArray(data) ? data.slice() : []; this._views = []; }
    static createFromResource(ctx, arr, layout) { return new ArrayAdapter(ctx, layout, arr || []); }
    setDropDownViewResource() { }
    getItem(i) { return this.items[i]; }
    getCount() { return this.items.length; }
    add(x) { this.items.push(x); this.notifyDataSetChanged(); }
    clear() { this.items.length = 0; this.notifyDataSetChanged(); }
    notifyDataSetChanged() { this._views.forEach(f => f()); }
  }
  const callL = (l, m, ...args) => typeof l === 'function' ? l(...args) : l && typeof l[m] === 'function' ? l[m](...args) : undefined;

  // ---- the Android runtime handed to the translated Java / Kotlin of ONE activity ----
  function makeRuntime(act) {
    const rootRef = act.ref;
    const res = L.readValues(P.files);
    const View = { VISIBLE: 0, INVISIBLE: 4, GONE: 8 };
    const Color = { RED: '#f44336', GREEN: '#4caf50', BLUE: '#2196f3', BLACK: '#000', WHITE: '#fff', GRAY: '#888', YELLOW: '#ffeb3b', TRANSPARENT: 'transparent',
      parseColor: s => { const c = s.length === 9 ? 'rgba(' + [3, 5, 7].map(i => parseInt(s.slice(i, i + 2), 16)).join(',') + ',' + (parseInt(s.slice(1, 3), 16) / 255) + ')' : s; return c; },
      rgb: (r, g, b) => `rgb(${r},${g},${b})` };
    const alive = () => emu.act === act && act.state !== 'destroyed';
    const guard = fn => function () { if (!alive()) return; try { return fn.apply(this, arguments); } catch (e) { crash(e); } };
    const wrappers = new Map();
    const ctxObj = { toString: () => `${P.pkg}.${act.name}@${emu.pid.toString(16)}`, finish: () => setTimeout(() => finishActivity(act), 0), __ctx: true };
    function wrap(v) {
      if (wrappers.has(v.el)) return wrappers.get(v.el);
      const el = v.el, type = v.type;
      const hasBox = type === 'CheckBox' || type === 'Switch' || type === 'RadioButton';
      const textEl = () => hasBox ? el.querySelector('span') : el;
      const box = () => el.querySelector('input');
      let errEl = null, adapter = null, itemClick = null, itemSel = null;
      const radioId = r => r && r.closest('[data-id]') && r.closest('[data-id]') !== el ? r.closest('[data-id]').dataset.id : -1;
      function renderAdapter() {
        if (type === 'ListView') {
          el.innerHTML = '';
          adapter.items.forEach((t, i) => {
            const r = document.createElement('div'); r.className = 'av-row'; r.textContent = String(t);
            r.onclick = guard(() => { if (itemClick) callL(itemClick, 'onItemClick', w, r, i, i); });
            el.appendChild(r);
          });
        } else if (type === 'Spinner') {
          const keep = el.selectedIndex;
          el.innerHTML = adapter.items.map(t => `<option>${esc(String(t))}</option>`).join('');
          if (keep > 0 && keep < adapter.items.length) el.selectedIndex = keep;
        }
      }
      const w = {
        id: v.id,
        getId() { return v.id; },
        // ---- text ----
        get text() { return type === 'EditText' ? el.value : textEl().textContent; },
        set text(x) { w.setText(x); },
        getText() { return w.text; },
        setText(x) {
          if (typeof x === 'number') throw new Kt('android.content.res.Resources$NotFoundException', `String resource ID #0x${(x >>> 0).toString(16)}  (setText(int) expects a resource ID — use String.valueOf(number))`);
          if (x === null || x === undefined) x = type === 'EditText' ? '' : 'null';
          if (type === 'EditText') el.value = String(x); else textEl().textContent = String(x);
        },
        get hint() { return el.placeholder || ''; }, set hint(x) { el.placeholder = x; }, setHint(x) { el.placeholder = x; },
        set error(msg) {
          if (errEl) { errEl.remove(); errEl = null; }
          el.style.borderBottomColor = msg ? '#b3261e' : '';
          if (msg) { errEl = document.createElement('div'); errEl.textContent = '⚠ ' + msg; errEl.style.cssText = 'color:#b3261e;font-size:12px;margin:2px 4px 0'; el.after(errEl); }
        },
        get error() { return errEl ? errEl.textContent.slice(2) : null; },
        setError(msg) { w.error = msg; }, getError() { return w.error; },
        // ---- state ----
        get visibility() { return el.style.display === 'none' ? 8 : el.style.visibility === 'hidden' ? 4 : 0; },
        set visibility(x) { el.style.display = x === 8 ? 'none' : ''; el.style.visibility = x === 4 ? 'hidden' : ''; },
        setVisibility(x) { w.visibility = x; }, getVisibility() { return w.visibility; },
        get isEnabled() { return !(hasBox ? box().disabled : el.disabled); },
        set isEnabled(x) { if (hasBox) box().disabled = !x; else el.disabled = !x; el.style.opacity = x ? '' : (type === 'Button' ? '' : '.5'); },
        setEnabled(x) { w.isEnabled = x; },
        get isChecked() { return box() ? box().checked : false; }, set isChecked(x) { if (box()) box().checked = !!x; },
        setChecked(x) { w.isChecked = x; },
        get alpha() { return Number(el.style.opacity || 1); }, set alpha(x) { el.style.opacity = x; }, setAlpha(x) { el.style.opacity = x; },
        get textSize() { return parseFloat(getComputedStyle(el).fontSize); }, set textSize(x) { el.style.fontSize = x + 'px'; }, setTextSize(x) { el.style.fontSize = x + 'px'; },
        setTextColor(c) { el.style.color = c; }, setBackgroundColor(c) { el.style.background = c; },
        // ---- listeners (a Kotlin lambda, a Java lambda, or a Java anonymous class object) ----
        setOnClickListener(l) { el.onclick = l ? guard(() => { log('D', 'ViewRootImpl', 'ViewPostIme pointer 1', false); callL(l, 'onClick', w); }) : null; },
        setOnLongClickListener(l) { el.oncontextmenu = guard(e => { e.preventDefault(); callL(l, 'onLongClick', w); }); },
        setOnCheckedChangeListener(l) {
          if (type === 'RadioGroup') el.querySelectorAll('input[type=radio]').forEach(r => r.onchange = guard(() => callL(l, 'onCheckedChanged', w, radioId(r))));
          else { const b = box(); if (b) b.onchange = guard(() => callL(l, 'onCheckedChanged', w, b.checked)); }
        },
        addTextChangedListener(l) { el.oninput = guard(() => typeof l === 'function' ? l(el.value) : callL(l, 'afterTextChanged', el.value)); },
        // ---- RadioGroup ----
        getCheckedRadioButtonId() { return radioId(el.querySelector('input[type=radio]:checked')); },
        check(id) { const t = el.querySelector(`[data-id="${id}"] input`); if (t) { t.checked = true; t.dispatchEvent(new Event('change')); } },
        clearCheck() { el.querySelectorAll('input[type=radio]').forEach(r => r.checked = false); },
        // ---- ListView / Spinner ----
        setAdapter(a) { adapter = a; a._views.push(renderAdapter); renderAdapter(); },
        getAdapter() { return adapter; },
        getItemAtPosition(i) {
          const items = adapter ? adapter.items : Array.from(el.children).map(c => c.textContent);
          if (i < 0 || i >= items.length) throw new Kt('java.lang.IndexOutOfBoundsException', `Index ${i} out of bounds for length ${items.length}`);
          return items[i];
        },
        getSelectedItem() { return adapter ? adapter.items[el.selectedIndex] ?? null : el.value; },
        getSelectedItemPosition() { return el.selectedIndex; },
        getCount() { return adapter ? adapter.items.length : 0; },
        setOnItemClickListener(l) { itemClick = l; },
        setOnItemSelectedListener(l) {
          itemSel = l;
          el.onchange = guard(() => callL(l, 'onItemSelected', w, null, el.selectedIndex, el.selectedIndex));
          // real Android calls onItemSelected once for the first item right after layout
          setTimeout(guard(() => { if (el.options && el.options.length) callL(l, 'onItemSelected', w, null, el.selectedIndex, el.selectedIndex); }), 30);
        },
        performClick() { el.click(); return true; },
        requestFocus() { if (type === 'EditText') el.focus(); return true; },
        toString() { return `android.widget.${type}{${Math.random().toString(16).slice(2, 9)} id/${v.id}}`; }
      };
      wrappers.set(el, w);
      return w;
    }
    const rt = {
      View, Color, Bundle: {}, Intent, ArrayAdapter, AdapterView: {},
      ArrayList: function () { return []; },
      Log: Object.fromEntries(['v', 'd', 'i', 'w', 'e'].map(l => [l, (tag, msg) => { log(l.toUpperCase(), String(tag), msg); return 0; }])),
      println: m => log('I', 'System.out', m), print: m => log('I', 'System.out', m),
      Toast: { LENGTH_SHORT: 0, LENGTH_LONG: 1, makeText: (ctx, msg, len) => ({ show: () => showToast(typeof msg === 'number' ? res.string[msg] ?? msg : msg, len) }) },
      Handler: function () { return { postDelayed: (f, ms) => setTimeout(guard(() => callL(f, 'run')), ms), post: f => setTimeout(guard(() => callL(f, 'run')), 0) }; },
      Looper: { getMainLooper: () => ({}) },
      Random: { nextInt: (a, b) => b === undefined ? Math.floor(Math.random() * a) : a + Math.floor(Math.random() * (b - a)) },
      maxOf: Math.max, minOf: Math.min, abs: Math.abs,
      __list: (...a) => a,
      __range: (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; },
      __repeat: (n, fn) => { for (let i = 0; i < n; i++) fn(i); },
      __lateinit: name => new Proxy({}, { get(_, k) { if (k === Symbol.toPrimitive || k === 'toJSON') return undefined; throw new Kt('kotlin.UninitializedPropertyAccessException', `lateinit property ${name} has not been initialized`); }, set() { throw new Kt('kotlin.UninitializedPropertyAccessException', `lateinit property ${name} has not been initialized`); } }),
      __getString: k => res.string[k] ?? '',
      __res: (kind, k) => kind === 'color' ? (res.color[k] ? Color.parseColor(res.color[k]) : '#000') : kind === 'array' ? (res.array[k] || []) : res.string[k],
      __str: x => x === null || x === undefined ? 'null' : String(x),
      __parseInt: s => { const t = String(s); if (!/^[+-]?\d+$/.test(t)) throw new Kt('java.lang.NumberFormatException', `For input string: "${t}"`); return parseInt(t, 10); },
      __parseDouble: s => { const t = String(s); if (t.trim() === '' || isNaN(Number(t))) throw new Kt('java.lang.NumberFormatException', t.trim() === '' ? 'empty String' : `For input string: "${t}"`); return Number(t); },
      __this: ctxObj,
      getApplicationContext: () => ctxObj,
      getString: v => typeof v === 'string' ? v : '',
      getIntent: () => act.intent || new Intent(null, act.name),
      startActivity: intent => { setTimeout(() => startActivityFor(act, intent), 0); },
      setContentView: name => {
        const lf = layoutFiles().find(f => f.endsWith('/' + name + '.xml'));
        const r = L.inflate(P.files[lf], P.files);
        rootRef.views = r.views;
        const content = rootRef.content; content.innerHTML = '';
        r.root.style.flex = r.root.style.flex || '1 1 auto';
        content.appendChild(r.root);
        // android:onClick="methodName" → public void methodName(View v) in the Activity
        r.root.querySelectorAll('[data-onclick]').forEach(node => {
          node.addEventListener('click', guard(() => {
            const nm = node.dataset.onclick, m = act.inst && act.inst.__methods && act.inst.__methods[nm];
            const vtype = node.dataset.type || 'View';
            if (!m || m.length !== 1) throw new Kt('java.lang.IllegalStateException', `Could not find method ${nm}(View) in a parent or ancestor Context for android:onClick attribute defined on view class android.widget.${vtype}${node.dataset.id ? ` with id '${node.dataset.id}'` : ''}${m ? '  (the method exists but must take exactly one View parameter)' : ''}`);
            m(wrap({ el: node, type: vtype, id: node.dataset.id || '' }));
          }));
        });
        requestAnimationFrame(() => L.solve(r.root));
        log('I', 'Choreographer', 'Skipped 0 frames!', false);
      },
      __find: id => { const v = rootRef.views && rootRef.views[id]; return v ? wrap(v) : null; },
      finish: () => setTimeout(() => finishActivity(act), 0),
      __superNotCalled: n => { throw new Kt('android.util.SuperNotCalledException', `Activity {${gradleInfo().appId}/${P.pkg}.${act.name}} did not call through to super.${n}()`); }
    };
    return rt;
  }

  function showToast(msg, len) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = String(msg);
    screen.appendChild(t);
    setTimeout(() => t.remove(), len === 1 ? 3500 : 2000);
  }
  function showAct(act) { screen.innerHTML = ''; screen.appendChild(act.root); emu.state = 'app'; }

  async function createActivity(name = 'MainActivity', intent = null) {
    const path = activityPath(name);
    if (!path) { bLine(`<span class="e">Activity class ${esc(name)} does not exist.</span>`); return false; }
    const comp = compileFile(path);
    if (comp.errors.length) { bLine('<span class="e">Sources changed since the last build — please Run again.</span>'); return false; }
    const root = document.createElement('div'); root.className = 'aroot';
    if (hasActionBar()) { const bar = document.createElement('div'); bar.className = 'abar'; bar.textContent = appLabel(); root.appendChild(bar); }
    const content = document.createElement('div'); content.className = 'acontent'; root.appendChild(content);
    const W = emu.land ? 690 : 360;          // render at real dp size, then scale to the phone screen
    const scale = screen.clientWidth / W;
    root.style.width = W + 'px'; root.style.height = (screen.clientHeight / scale) + 'px';
    root.style.transform = `scale(${scale})`; root.style.transformOrigin = '0 0'; root.style.right = 'auto'; root.style.bottom = 'auto';
    const act = { name, path, intent, root, ref: { content, views: null }, inst: null, state: 'initialized' };
    act.rt = makeRuntime(act);
    emu.stack.push(act);
    showAct(act);
    log('I', 'ActivityTaskManager', `START u0 {${intent ? '' : 'act=android.intent.action.MAIN cat=[android.intent.category.LAUNCHER] '}cmp=${gradleInfo().appId}/${P.pkg}.${name}${intent && Object.keys(intent.extras).length ? ' (has extras)' : ''}} from uid 10190`, false);
    try { act.inst = comp.factory(act.rt); }
    catch (e) { crash(e, `${name}.<init>`); return false; }
    const ok = await lifecycle(['onCreate', 'onStart', 'onResume']);
    if (!ok) return false;
    // restore view state after rotation (Android saves EditText text / checked state for views with ids)
    if (emu.saved && act.ref.views) {
      for (const [id, s] of Object.entries(emu.saved)) { const v = act.ref.views[id]; if (!v) continue; const inp = v.el.matches('input') ? v.el : v.el.querySelector('input'); if (inp) { if (inp.type === 'checkbox' || inp.type === 'radio') inp.checked = s; else inp.value = s; } }
      emu.saved = null;
    }
    log('I', 'ActivityTaskManager', `Displayed ${gradleInfo().appId}/${P.pkg}.${name}: +${(180 + Math.random() * 200) | 0}ms`, false);
    markLesson('run');
    return true;
  }

  const STATE_AFTER = { onCreate: 'created', onStart: 'started', onResume: 'resumed', onPause: 'paused', onStop: 'stopped', onDestroy: 'destroyed', onRestart: 'restarting' };
  async function lifecycleOf(act, names) {
    for (const n of names) {
      if (!act || !emu.stack.includes(act)) return false;
      const fn = act.inst && act.inst[n];
      act.state = STATE_AFTER[n];
      if (fn) {
        try { fn(n === 'onCreate' ? (emu.saved ? {} : null) : undefined); }
        catch (e) { crash(e, `${act.name}.${n}`); return false; }
      }
      await sleep(15);
    }
    return true;
  }
  const lifecycle = names => lifecycleOf(emu.act, names);

  async function startActivityFor(from, intent) {
    if (!(intent instanceof Intent)) return crash(new Kt('java.lang.NullPointerException', 'startActivity() was given null instead of an Intent'), `${from.name}.startActivity`);
    const target = intent.target;
    const man = manifestInfo();
    const declared = man.acts && man.acts.some(a => a.name === target);
    log('I', 'ActivityTaskManager', `START u0 {cmp=${gradleInfo().appId}/${P.pkg}.${target}} from ${from.name}`, false);
    if (!declared) {
      const callLine = (P.files[from.path] || '').split('\n').findIndex(l => /startActivity\s*\(/.test(l)) + 1 || null;
      return crash(new Kt('android.content.ActivityNotFoundException', `Unable to find explicit activity class {${gradleInfo().appId}/${P.pkg}.${target}}; have you declared this activity in your AndroidManifest.xml?`), `${from.name}.startActivity`, callLine);
    }
    await lifecycleOf(from, ['onPause']);
    const ok = await createActivity(target, intent);
    if (ok) await lifecycleOf(from, ['onStop']);
  }
  // finish() or Back on the top activity
  async function finishActivity(act) {
    if (!act || emu.act !== act) return;
    const i = emu.stack.indexOf(act);
    const prev = emu.stack[i - 1];
    log('D', 'ActivityTaskManager', `finishActivity ${act.name}`, false);
    await lifecycleOf(act, ['onPause']);
    if (prev) {
      showAct(prev);
      await lifecycleOf(prev, ['onRestart', 'onStart', 'onResume']);
      await lifecycleOf(act, ['onStop', 'onDestroy']);
      emu.stack.splice(emu.stack.indexOf(act), 1);
    } else {
      await lifecycleOf(act, ['onStop', 'onDestroy']);
      emu.stack.splice(emu.stack.indexOf(act), 1);
      showLauncher();
    }
  }

  function crash(e, where, lineHint) {
    const act = emu.act;
    if (!act) return;
    const k = K.toKotlinException(e);
    const g = gradleInfo();
    const line = kotlinLineFromStack(e) || lineHint;
    const file = act.path ? act.path.split('/').pop() : 'MainActivity.java';
    const fn = where || (file.endsWith('.java') ? `${act.name}$1.onClick` : `${act.name}.onCreate$lambda$0`);
    log('E', 'AndroidRuntime', 'FATAL EXCEPTION: main');
    log('E', 'AndroidRuntime', `Process: ${g.appId}, PID: ${emu.pid}`);
    log('E', 'AndroidRuntime', `${k.name}: ${k.msg}`);
    log('E', 'AndroidRuntime', `\tat ${P.pkg}.${fn}(${file}:${line || '?'})`);
    if (where && /onCreate|onStart|onResume|init/.test(where)) log('E', 'AndroidRuntime', '\tat android.app.Activity.performCreate(Activity.java:8595)');
    else log('E', 'AndroidRuntime', '\tat android.view.View.performClick(View.java:7659)');
    log('E', 'AndroidRuntime', '\tat android.os.Handler.dispatchMessage(Handler.java:106)');
    log('E', 'AndroidRuntime', '\tat android.app.ActivityThread.main(ActivityThread.java:8705)');
    log('I', 'Process', `Sending signal. PID: ${emu.pid} SIG: 9`);
    emu.act = null;
    const box = document.createElement('div'); box.className = 'crash';
    box.innerHTML = `<div class="crash-box"><b>${esc(appLabel())} keeps stopping</b><button data-a="info">App info</button><button data-a="close">Close app</button></div>`;
    screen.appendChild(box);
    box.addEventListener('click', ev => { if (ev.target.closest('button')) showLauncher(); });
    showBottom('logcat');
    if (line) flashStatus(`App crashed: ${k.name} at ${file}:${line} — see Logcat`);
  }
  function kotlinLineFromStack(e) {
    const st = String(e && e.stack || '');
    const m = st.match(/<anonymous>:(\d+):\d+/) || st.match(/Function:(\d+):\d+/) || st.match(/eval[^\n]*?:(\d+):\d+/);
    if (!m) return null;
    // translated code keeps the source line numbers; Function() adds 2 lines of header and our 1-line prelude
    return Math.max(1, Number(m[1]) - 2);
  }

  // destroy the top activity (rotation, re-install)
  async function destroyActivity() {
    const act = emu.act;
    if (!act) return;
    if (act.state === 'resumed') await lifecycleOf(act, ['onPause']);
    if (act.state === 'paused') await lifecycleOf(act, ['onStop']);
    if (act.state === 'stopped') await lifecycleOf(act, ['onDestroy']);
    const i = emu.stack.indexOf(act); if (i >= 0) emu.stack.splice(i, 1);
  }
  async function backPressed() {
    if (emu.state === 'app' && emu.act) {
      log('D', 'OnBackPressedDispatcher', 'onBackPressed → finish()', false);
      await finishActivity(emu.act);
    } else if (emu.state === 'recents' && emu.act) { await resumeFromStopped(); }
  }
  async function homePressed() {
    if (emu.state === 'app' && emu.act) {
      await lifecycle(['onPause', 'onStop']);
      showLauncher();
    } else if (emu.state === 'recents') showLauncher();
  }
  async function recentsPressed() {
    if (emu.state === 'app' && emu.act) await lifecycle(['onPause', 'onStop']);
    if (emu.state === 'off' || emu.state === 'booting') return;
    emu.state = 'recents';
    screen.innerHTML = `<div class="launcher" style="display:grid;place-items:center;padding:20px">
      ${emu.act ? `<button id="recentCard" style="width:72%;height:60%;border-radius:18px;border:0;background:#fffbfe;color:#1d1b20;font:14px Roboto,sans-serif;box-shadow:0 10px 30px #0008">${esc(appLabel())}<br><small style="color:#777">${esc(emu.act.name)} · tap to return</small></button>` : '<div style="opacity:.8">No recent items</div>'}</div>`;
    const c = $('#recentCard'); if (c) c.addEventListener('click', resumeFromStopped);
  }
  async function resumeFromStopped() {
    if (!emu.act) return createActivityFresh();
    showAct(emu.act);
    if (emu.actState === 'stopped') await lifecycle(['onRestart', 'onStart', 'onResume']);
    else if (emu.actState === 'paused') await lifecycle(['onResume']);
  }
  async function createActivityFresh() { if (!emu.pid) newProcess(); await createActivity('MainActivity', null); }
  async function launchFromLauncher() {
    if (emu.act && emu.actState === 'stopped') return resumeFromStopped();
    return createActivityFresh();
  }
  async function rotate() {
    if (emu.state === 'off' || emu.state === 'booting') return;
    emu.land = !emu.land;
    $('#phone').classList.toggle('land', emu.land);
    $('#emuPanel').classList.toggle('land', emu.land);
    if (emu.state === 'app' && emu.act) {
      const top = emu.act;
      log('I', 'ActivityTaskManager', 'Config changes=480 {orientation=' + (emu.land ? 'LANDSCAPE' : 'PORTRAIT') + '} → relaunching activity', false);
      const saved = {};
      for (const [id, v] of Object.entries(top.ref.views || {})) { const inp = v.el.matches('input') ? v.el : v.el.querySelector('input'); if (inp) saved[id] = inp.type === 'checkbox' || inp.type === 'radio' ? inp.checked : inp.value; }
      await destroyActivity();
      emu.saved = saved;
      await sleep(80);
      await createActivity(top.name, top.intent);
      markLesson('rotate');
    } else if (emu.state === 'home') showLauncher();
  }
  async function stopApp(quiet) {
    if (emu.act) { log('I', 'ActivityManager', `Force stopping ${P ? gradleInfo().appId : ''}`, false); emu.act = null; }
    if (emu.state === 'app' || emu.state === 'recents') showLauncher();
    if (!quiet && P) bLine('<span class="muted">Process stopped (no lifecycle callbacks — the process was killed).</span>');
  }
  $('#navBack').addEventListener('click', backPressed);
  $('#navHome').addEventListener('click', homePressed);
  $('#navRecent').addEventListener('click', recentsPressed);
  $('#emuRotate').addEventListener('click', rotate);
  $('#btnStop').addEventListener('click', () => stopApp(false));
  $('#emuPower').addEventListener('click', () => {
    if (emu.state === 'off') return bootEmulator();
    emu.act = null; emu.state = 'off'; emu.installed = false; screen.innerHTML = '<div class="boot"></div>'; log('I', 'emulator', 'Emulator shut down', false, 1);
  });
  $('#emuClose').addEventListener('click', () => $('#emuPanel').hidden = true);

  // ================= Terminal =================
  const termOut = $('#termOut');
  const term = s => { termOut.textContent += s + '\n'; termOut.scrollTop = termOut.scrollHeight; };
  $('#termIn').addEventListener('keydown', async e => {
    if (e.key !== 'Enter') return;
    const cmd = e.target.value.trim(); e.target.value = '';
    term($('#termPrompt').textContent + ' ' + cmd);
    const g = P ? gradleInfo() : {};
    const [c0, c1, ...rest] = cmd.split(/\s+/);
    if (!cmd) return;
    if (cmd === 'help') term('Commands: ls, pwd, tree, clear, cat <file>, ./gradlew assembleDebug | tasks | clean, adb devices, adb logcat, adb shell am start, adb uninstall, git status, whoami');
    else if (cmd === 'clear') termOut.textContent = '';
    else if (cmd === 'pwd') term(projDir());
    else if (cmd === 'whoami') term('student');
    else if (c0 === 'ls') term('app  build.gradle.kts  gradle  gradle.properties  gradlew  gradlew.bat  local.properties  settings.gradle.kts');
    else if (cmd === 'tree') term(Object.keys(P.files).sort().join('\n'));
    else if (c0 === 'cat') { const f = Object.keys(P.files).find(x => x.endsWith(c1 || '#')); term(f ? P.files[f] : `cat: ${c1}: No such file or directory`); }
    else if (c0 === './gradlew' || c0 === 'gradlew') {
      if (c1 === 'tasks') term('Build tasks\n-----------\nassemble - Assembles all variants of all applications.\nassembleDebug - Assembles main outputs for the debug variant.\nbuild - Assembles and tests this project.\nclean - Deletes the build directory.\ninstallDebug - Installs the Debug build.');
      else if (c1 === 'clean') { term('> Task :app:clean'); term('BUILD SUCCESSFUL in 1s'); }
      else if (/assemble|build|installDebug/.test(c1 || '')) { term('Starting a Gradle Daemon (simulated)…'); showBottom('build'); await run(); showBottom('terminal'); term(buildOut.textContent.includes('BUILD SUCCESSFUL') ? `BUILD SUCCESSFUL\nAPK: app/build/outputs/apk/debug/app-debug.apk (simulated — no real APK)` : 'BUILD FAILED — see the Build window'); }
      else term(`Task '${c1 || ''}' not found in root project '${dirName(P.name)}'.`);
    }
    else if (c0 === 'adb') {
      if (c1 === 'devices') term('List of devices attached\n' + (emu.state === 'off' ? '' : 'emulator-5554\tdevice'));
      else if (c1 === 'logcat') { term('(Showing Logcat tool window)'); showBottom('logcat'); }
      else if (c1 === 'uninstall') { emu.installed = false; emu.act = null; if (emu.state !== 'off') showLauncher(); term('Success'); }
      else if (c1 === 'shell' && rest[0] === 'am' && rest[1] === 'start') { if (!emu.installed) term('Error: Activity not started, unable to resolve Intent'); else { term(`Starting: Intent { cmp=${g.appId}/.MainActivity }`); launchFromLauncher(); } }
      else term('adb: usage: adb devices | logcat | shell am start | uninstall <package>');
    }
    else if (c0 === 'git') term('On branch main\nnothing to commit, working tree clean (Edu terminal: git is simulated)');
    else term(`zsh: command not found: ${c0}`);
  });

  // ================= Lessons =================
  const LESSONS = [
    { id: 'run', t: '1 · Run your first app', d: 'Press <b>▶</b> in the toolbar. Read the Build window: each line is a Gradle task. Then watch the emulator boot.' },
    { id: 'text', t: '2 · Change the text', d: 'In <code>activity_main.xml</code> change an <code>android:text</code> value or edit <code>strings.xml</code>. The Split view updates live. Run again.', check: () => true },
    { id: 'button', t: '3 · Add a Button', d: 'Add a <code>&lt;Button android:id="@+id/myButton" …/&gt;</code> to the layout, then in Kotlin:<br><code>findViewById&lt;Button&gt;(R.id.myButton).setOnClickListener { Toast.makeText(this, "Hi!", Toast.LENGTH_SHORT).show() }</code>',
      check: () => /<Button[\s\S]*?@\+id\//.test(P.files['app/src/main/res/layout/activity_main.xml']) && /setOnClickListener/.test(P.files[kotlinPath()]) },
    { id: 'log', t: '4 · Use Logcat', d: 'Add <code>Log.d("MainActivity", "clicked")</code> inside a click listener. Run, click, and filter Logcat with <code>tag:MainActivity</code>.', check: () => /Log\.[dive]\(/.test(P.files[kotlinPath()]) },
    { id: 'rotate', t: '5 · Lifecycle & rotation', d: 'Run the app, then press ⟲ on the emulator. In Logcat you will see the Activity destroyed and created again. Variables reset; EditText text with an id survives.' },
    { id: 'error', t: '6 · Read an error', d: 'Rename an id in Kotlin (e.g. <code>R.id.helloTextX</code>) and Run. Click the blue file link in the Build window to jump to the error. Fix it.' }
  ];
  function markLesson(id) { const d = store.getDone(); if (!d[id]) { d[id] = Date.now(); store.setDone(d); renderLessons(); } }
  function renderLessons() {
    const d = store.getDone();
    $('#lessons').innerHTML = `<p class="muted" style="margin-top:0">Small tasks to practise the real Android Studio workflow. 每一步都能在这里模拟。</p>` +
      LESSONS.map(l => `<div class="lesson"><h4>${l.t} ${d[l.id] ? '<span class="done">✓</span>' : ''}</h4><p>${l.d}</p>${l.check ? `<button class="btn sm" data-check="${l.id}">Check</button>` : ''}</div>`).join('');
  }
  $('#lessons').addEventListener('click', e => {
    const b = e.target.closest('[data-check]'); if (!b) return;
    const l = LESSONS.find(x => x.id === b.dataset.check);
    if (l.check()) { markLesson(l.id); flashStatus('✓ ' + l.t + ' — done'); } else { b.textContent = 'Not yet — try again'; setTimeout(() => b.textContent = 'Check', 1600); }
  });
  // lesson 6: notice when a build error has been seen and then fixed
  let sawError = false;
  const obs = new MutationObserver(() => { const t = buildOut.textContent; if (t.includes('BUILD FAILED')) sawError = true; else if (sawError && t.includes('BUILD SUCCESSFUL')) { markLesson('error'); sawError = false; } });
  obs.observe(buildOut, { childList: true });

  // ================= start =================
  renderRecent();
  window.addEventListener('beforeunload', persist);
})();
