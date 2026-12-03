/* Android Studio For Education Use For MacOS — IDE shell, build simulation, emulator and Logcat. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const L = window.DSE_layout, K = window.DSE_kotlin, TPL = window.DSE_TEMPLATES;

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
    const names = { empty: 'My Application', counter: 'Counter', login: 'Login Demo', lifecycle: 'Lifecycle Lab', broken: 'Debug Challenge' };
    $('#fName').value = names[tplChoice]; syncPkg();
  });
  function syncPkg() { $('#fPkg').value = 'com.example.' + ($('#fName').value.toLowerCase().replace(/[^a-z0-9]/g, '') || 'app'); }
  $('#fName').addEventListener('input', syncPkg);
  $$('.wnav').forEach(b => b.addEventListener('click', () => showPane(b.dataset.pane)));
  $('#btnNewProject').addEventListener('click', () => { renderTemplates(); showPane('wizard'); });
  $('#btnWizCancel').addEventListener('click', () => showPane('projects'));
  $('#btnWizFinish').addEventListener('click', () => {
    const name = $('#fName').value.trim() || 'My Application';
    const pkg = $('#fPkg').value.trim();
    if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(pkg)) { $('#fPkg').focus(); $('#fPkg').style.borderColor = 'var(--err)'; return; }
    const p = window.DSE_makeProject(tplChoice, name, pkg, $('#fMin').value);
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
  function fileIcon(p) { return p.endsWith('.kt') ? '🟣' : p.endsWith('.kts') ? '🐘' : p.endsWith('.toml') ? '⚙️' : p.includes('/layout/') ? '🖼' : p.endsWith('Manifest.xml') ? '📄' : '🔶'; }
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
    const lang = activePath.endsWith('.kt') ? 'Kotlin' : activePath.endsWith('.kts') ? 'Gradle Kotlin DSL' : activePath.endsWith('.xml') ? 'XML' : 'TOML';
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
  const kotlinPath = () => Object.keys(P.files).find(f => f.endsWith('/MainActivity.kt')) || Object.keys(P.files).find(f => f.endsWith('.kt'));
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
    return { ids, layouts, res: L.readValues(P.files), activityName: 'MainActivity' };
  }
  function analyze() {
    problems = [];
    const kp = kotlinPath();
    if (kp) {
      const r = K.compile(P.files[kp], compileCtx());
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
      ':app:processDebugManifest', ':app:processDebugResources', ':app:compileDebugKotlin', ':app:compileDebugJavaWithJavac NO-SOURCE',
      ':app:dexBuilderDebug', ':app:mergeDebugDexs', ':app:packageDebug', ':app:createDebugApkListingFileRedirect', ':app:assembleDebug'];
    const xmlErr = problems.filter(p => p.sev === 'e' && p.path.endsWith('.xml'));
    const ktErr = problems.filter(p => p.sev === 'e' && p.path.endsWith('.kt'));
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
      if (t === ':app:compileDebugKotlin') {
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
  const emu = { state: 'off', pid: 0, act: null, actState: 'none', land: false, saved: null, installed: false };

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
    if (emu.act) await destroyActivity(false, true); // re-install kills old process
    emu.installed = true;
    newProcess();
    await createActivity();
  }
  function newProcess() {
    emu.pid = 4000 + Math.floor(Math.random() * 5000);
    log('I', 'ActivityManager', `Start proc ${emu.pid}:${gradleInfo().appId}/u0a190 for top-activity {${gradleInfo().appId}/.MainActivity}`, false);
    log('I', 'Zygote', 'Process forked', true);
  }

  // ---- the Android runtime handed to translated Kotlin ----
  function makeRuntime(rootRef, compiledFiles) {
    const res = L.readValues(P.files);
    const Kt = K.KtException;
    const View = { VISIBLE: 0, INVISIBLE: 4, GONE: 8 };
    const Color = { RED: '#f44336', GREEN: '#4caf50', BLUE: '#2196f3', BLACK: '#000', WHITE: '#fff', GRAY: '#888', YELLOW: '#ffeb3b', TRANSPARENT: 'transparent',
      parseColor: s => { const c = s.length === 9 ? 'rgba(' + [3, 5, 7].map(i => parseInt(s.slice(i, i + 2), 16)).join(',') + ',' + (parseInt(s.slice(1, 3), 16) / 255) + ')' : s; return c; },
      rgb: (r, g, b) => `rgb(${r},${g},${b})` };
    const alive = () => emu.act && emu.act.rt === rt && emu.actState !== 'destroyed';
    const guard = fn => function () { if (!alive()) return; try { return fn.apply(this, arguments); } catch (e) { crash(e); } };
    const wrappers = new Map();
    function wrap(v) {
      if (wrappers.has(v.el)) return wrappers.get(v.el);
      const el = v.el, type = v.type;
      const textEl = () => (type === 'CheckBox' || type === 'Switch') ? el.querySelector('span') : el;
      const box = () => el.querySelector('input');
      let errEl = null;
      const w = {
        id: v.id,
        get text() { return type === 'EditText' ? el.value : textEl().textContent; },
        set text(x) { w.setText(x); },
        setText(x) {
          if (typeof x === 'number') throw new Kt('android.content.res.Resources$NotFoundException', `String resource ID #0x${(x >>> 0).toString(16)}`);
          if (x === null || x === undefined) x = '';
          if (type === 'EditText') el.value = String(x); else textEl().textContent = String(x);
        },
        get hint() { return el.placeholder || ''; }, set hint(x) { el.placeholder = x; },
        set error(msg) {
          if (errEl) { errEl.remove(); errEl = null; }
          el.style.borderBottomColor = msg ? '#b3261e' : '';
          if (msg) { errEl = document.createElement('div'); errEl.textContent = '⚠ ' + msg; errEl.style.cssText = 'color:#b3261e;font-size:12px;margin:2px 4px 0'; el.after(errEl); }
        },
        get error() { return errEl ? errEl.textContent.slice(2) : null; },
        get visibility() { return el.style.display === 'none' ? 8 : el.style.visibility === 'hidden' ? 4 : 0; },
        set visibility(x) { el.style.display = x === 8 ? 'none' : ''; el.style.visibility = x === 4 ? 'hidden' : ''; },
        get isEnabled() { return !(type === 'CheckBox' || type === 'Switch' ? box().disabled : el.disabled); },
        set isEnabled(x) { if (type === 'CheckBox' || type === 'Switch') box().disabled = !x; else el.disabled = !x; el.style.opacity = x ? '' : (type === 'Button' ? '' : '.5'); },
        get isChecked() { return box() ? box().checked : false; }, set isChecked(x) { if (box()) box().checked = !!x; },
        get alpha() { return Number(el.style.opacity || 1); }, set alpha(x) { el.style.opacity = x; },
        get textSize() { return parseFloat(getComputedStyle(el).fontSize); }, set textSize(x) { el.style.fontSize = x + 'px'; },
        setTextColor(c) { el.style.color = c; }, setBackgroundColor(c) { el.style.background = c; },
        setOnClickListener(fn) { el.onclick = fn ? guard(() => { log('D', 'ViewRootImpl', `ViewPostIme pointer 1`, false); fn(w); }) : null; },
        setOnLongClickListener(fn) { el.oncontextmenu = guard(e => { e.preventDefault(); fn(w); }); },
        setOnCheckedChangeListener(fn) { const b = box(); if (b) b.onchange = guard(() => fn(w, b.checked)); },
        addTextChangedListener(fn) { el.oninput = guard(() => fn(el.value)); },
        performClick() { el.click(); return true; },
        requestFocus() { if (type === 'EditText') el.focus(); return true; },
        toString() { return `android.widget.${type}{${Math.random().toString(16).slice(2, 9)} id/${v.id}}`; }
      };
      wrappers.set(el, w);
      return w;
    }
    const rt = {
      View, Color, Bundle: {},
      Log: Object.fromEntries(['v', 'd', 'i', 'w', 'e'].map(l => [l, (tag, msg) => { log(l.toUpperCase(), String(tag), msg); return 0; }])),
      println: m => log('I', 'System.out', m), print: m => log('I', 'System.out', m),
      Toast: { LENGTH_SHORT: 0, LENGTH_LONG: 1, makeText: (ctx, msg, len) => ({ show: () => showToast(typeof msg === 'number' ? res.string[msg] ?? msg : msg, len) }) },
      Handler: function () { return { postDelayed: (fn, ms) => setTimeout(guard(fn), ms), post: fn => setTimeout(guard(fn), 0) }; },
      Looper: { getMainLooper: () => ({}) },
      Random: { nextInt: (a, b) => b === undefined ? Math.floor(Math.random() * a) : a + Math.floor(Math.random() * (b - a)) },
      maxOf: Math.max, minOf: Math.min, abs: Math.abs,
      __list: (...a) => a,
      __range: (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; },
      __repeat: (n, fn) => { for (let i = 0; i < n; i++) fn(i); },
      __lateinit: name => new Proxy({}, { get(_, k) { if (k === Symbol.toPrimitive || k === 'toJSON') return undefined; throw new Kt('kotlin.UninitializedPropertyAccessException', `lateinit property ${name} has not been initialized`); }, set() { throw new Kt('kotlin.UninitializedPropertyAccessException', `lateinit property ${name} has not been initialized`); } }),
      __getString: k => res.string[k] ?? '',
      __res: (kind, k) => kind === 'color' ? (L.readValues(P.files).color[k] ? Color.parseColor(L.readValues(P.files).color[k]) : '#000') : res.string[k],
      __this: { toString: () => `${P.pkg}.MainActivity@${emu.pid.toString(16)}`, finish: () => setTimeout(() => backPressed(), 0) },
      setContentView: name => {
        const lf = layoutFiles().find(f => f.endsWith('/' + name + '.xml'));
        const r = L.inflate(P.files[lf], P.files);
        rootRef.views = r.views;
        const content = rootRef.content; content.innerHTML = '';
        r.root.style.flex = r.root.style.flex || '1 1 auto';
        content.appendChild(r.root);
        requestAnimationFrame(() => L.solve(r.root));
        log('I', 'Choreographer', 'Skipped 0 frames!', false);
      },
      __find: (id) => { const v = rootRef.views && rootRef.views[id]; return v ? wrap(v) : null; },
      finish: () => setTimeout(() => backPressed(), 0),
      __superNotCalled: n => { throw new Kt('android.util.SuperNotCalledException', `Activity {${gradleInfo().appId}/${P.pkg}.MainActivity} did not call through to super.${n}()`); }
    };
    return rt;
  }

  function showToast(msg, len) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = String(msg);
    screen.appendChild(t);
    setTimeout(() => t.remove(), len === 1 ? 3500 : 2000);
  }

  async function createActivity() {
    const kp = kotlinPath();
    const comp = K.compile(P.files[kp], compileCtx());
    if (comp.errors.length) { bLine('<span class="e">Sources changed since the last build — please Run again.</span>'); return; }
    screen.innerHTML = '';
    const root = document.createElement('div'); root.className = 'aroot';
    const landW = emu.land;
    if (hasActionBar()) { const bar = document.createElement('div'); bar.className = 'abar'; bar.textContent = appLabel(); root.appendChild(bar); }
    const content = document.createElement('div'); content.className = 'acontent'; root.appendChild(content);
    // render at real dp size, then scale to the phone screen
    const W = landW ? 690 : 360;
    const scale = screen.clientWidth / W;
    root.style.width = W + 'px'; root.style.height = (screen.clientHeight / scale) + 'px';
    root.style.transform = `scale(${scale})`; root.style.transformOrigin = '0 0'; root.style.right = 'auto'; root.style.bottom = 'auto';
    screen.appendChild(root);
    const ref = { content, views: null };
    const rt = makeRuntime(ref);
    emu.act = { rt, ref, inst: null, root };
    emu.state = 'app';
    log('I', 'ActivityTaskManager', `START u0 {act=android.intent.action.MAIN cat=[android.intent.category.LAUNCHER] cmp=${gradleInfo().appId}/${P.pkg}.MainActivity} from uid 2000`, false);
    try {
      emu.act.inst = comp.factory(rt);
    } catch (e) { return crash(e, 'MainActivity.<init>'); }
    const ok = await lifecycle(['onCreate', 'onStart', 'onResume']);
    if (!ok) return;
    // restore view state after rotation (Android saves EditText text / checked state for views with ids)
    if (emu.saved && ref.views) {
      for (const [id, s] of Object.entries(emu.saved)) { const v = ref.views[id]; if (!v) continue; const inp = v.el.matches('input') ? v.el : v.el.querySelector('input'); if (inp) { if (inp.type === 'checkbox') inp.checked = s; else inp.value = s; } }
      emu.saved = null;
    }
    log('I', 'ActivityTaskManager', `Displayed ${gradleInfo().appId}/${P.pkg}.MainActivity: +${(180 + Math.random() * 200) | 0}ms`, false);
    markLesson('run');
  }

  async function lifecycle(names) {
    for (const n of names) {
      if (!emu.act) return false;
      const fn = emu.act.inst && emu.act.inst[n];
      emu.actState = { onCreate: 'created', onStart: 'started', onResume: 'resumed', onPause: 'paused', onStop: 'stopped', onDestroy: 'destroyed', onRestart: 'restarting' }[n];
      if (fn) {
        try { fn(n === 'onCreate' ? (emu.saved ? {} : null) : undefined); }
        catch (e) { crash(e, 'MainActivity.' + n); return false; }
      }
      await sleep(15);
    }
    return true;
  }

  function crash(e, where) {
    if (!emu.act) return;
    const k = K.toKotlinException(e);
    const g = gradleInfo();
    const line = kotlinLineFromStack(e);
    const kp = kotlinPath();
    const fn = where || 'MainActivity.onCreate$lambda$0';
    log('E', 'AndroidRuntime', 'FATAL EXCEPTION: main');
    log('E', 'AndroidRuntime', `Process: ${g.appId}, PID: ${emu.pid}`);
    log('E', 'AndroidRuntime', `${k.name}: ${k.msg}`);
    log('E', 'AndroidRuntime', `\tat ${P.pkg}.${fn}(MainActivity.kt:${line || '?'})`);
    if (where && /onCreate|onStart|onResume|init/.test(where)) log('E', 'AndroidRuntime', '\tat android.app.Activity.performCreate(Activity.java:8595)');
    else log('E', 'AndroidRuntime', '\tat android.view.View.performClick(View.java:7659)');
    log('E', 'AndroidRuntime', '\tat android.os.Handler.dispatchMessage(Handler.java:106)');
    log('E', 'AndroidRuntime', '\tat android.app.ActivityThread.main(ActivityThread.java:8705)');
    log('I', 'Process', `Sending signal. PID: ${emu.pid} SIG: 9`);
    emu.act = null; emu.actState = 'destroyed';
    const box = document.createElement('div'); box.className = 'crash';
    box.innerHTML = `<div class="crash-box"><b>${esc(appLabel())} keeps stopping</b><button data-a="info">App info</button><button data-a="close">Close app</button></div>`;
    screen.appendChild(box);
    box.addEventListener('click', ev => { if (ev.target.closest('button')) showLauncher(); });
    showBottom('logcat');
    if (line && kp) { problemsCrash = { path: kp, line }; flashStatus(`App crashed: ${k.name} at MainActivity.kt:${line} — see Logcat`); }
  }
  let problemsCrash = null;
  function kotlinLineFromStack(e) {
    const st = String(e && e.stack || '');
    const m = st.match(/<anonymous>:(\d+):\d+/) || st.match(/Function:(\d+):\d+/) || st.match(/eval[^\n]*?:(\d+):\d+/);
    if (!m) return null;
    // translated code keeps Kotlin line numbers; Function() adds 2 lines of header and our 1-line prelude
    return Math.max(1, Number(m[1]) - 2);
  }

  async function destroyActivity(keepProcess, silent) {
    if (!emu.act) return;
    if (emu.actState === 'resumed') await lifecycle(['onPause']);
    if (emu.actState === 'paused') await lifecycle(['onStop']);
    if (emu.act && emu.actState === 'stopped') await lifecycle(['onDestroy']);
    emu.act = null;
  }
  async function backPressed() {
    if (emu.state === 'app' && emu.act) {
      log('D', 'OnBackPressedDispatcher', 'onBackPressed → finish()', false);
      await destroyActivity(true);
      showLauncher();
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
      ${emu.act ? `<button id="recentCard" style="width:72%;height:60%;border-radius:18px;border:0;background:#fffbfe;color:#1d1b20;font:14px Roboto,sans-serif;box-shadow:0 10px 30px #0008">${esc(appLabel())}<br><small style="color:#777">tap to return</small></button>` : '<div style="opacity:.8">No recent items</div>'}</div>`;
    const c = $('#recentCard'); if (c) c.addEventListener('click', resumeFromStopped);
  }
  async function resumeFromStopped() {
    if (!emu.act) return createActivityFresh();
    emu.state = 'app';
    screen.innerHTML = ''; screen.appendChild(emu.act.root);
    if (emu.actState === 'stopped') await lifecycle(['onRestart', 'onStart', 'onResume']);
    else if (emu.actState === 'paused') await lifecycle(['onResume']);
  }
  async function createActivityFresh() { if (!emu.pid) newProcess(); await createActivity(); }
  async function launchFromLauncher() {
    if (emu.act && emu.actState === 'stopped') return resumeFromStopped();
    return createActivityFresh();
  }
  async function rotate() {
    if (emu.state === 'off' || emu.state === 'booting') return;
    emu.land = !emu.land;
    $('#phone').classList.toggle('land', emu.land);
    $('#emuPanel').style.width = emu.land ? '600px' : '';
    if (emu.state === 'app' && emu.act) {
      log('I', 'ActivityTaskManager', 'Config changes=480 {orientation=' + (emu.land ? 'LANDSCAPE' : 'PORTRAIT') + '} → relaunching activity', false);
      const saved = {};
      for (const [id, v] of Object.entries(emu.act.ref.views || {})) { const inp = v.el.matches('input') ? v.el : v.el.querySelector('input'); if (inp) saved[id] = inp.type === 'checkbox' ? inp.checked : inp.value; }
      await destroyActivity(true);
      emu.saved = saved;
      await sleep(80);
      await createActivity();
      markLesson('rotate');
    } else if (emu.state === 'home') showLauncher();
  }
  async function stopApp(quiet) {
    if (emu.act) { log('I', 'ActivityManager', `Force stopping ${P ? gradleInfo().appId : ''}`, false); emu.act = null; emu.actState = 'destroyed'; }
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
  // Lifecycle logs carry the "mine" flag; when the user presses buttons we also want lessons to notice.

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
