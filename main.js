'use strict';
/* =====================================================================
   main.js — aksi, login, tema, PWA, proses mulai
   ===================================================================== */
const DEFAULT_CRED = { user: 'hendri', salt: 'analisis-pas-pts:', hash: '30c1c00c9e1913e56e49092148234042a62a645e2bdd466d484cfb7c4025d9bb', isDefault: true };

// ---------- login ----------
async function hashStr(s) {
  if (window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
  }
  let h = 0x811c9dc5; // cadangan bila crypto.subtle tidak tersedia
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return 'f' + h.toString(16);
}
function getCred() {
  try {
    const c = JSON.parse(localStorage.getItem(CRED_KEY));
    if (c && c.user && c.hash) return c;
  } catch (e) { /* pakai bawaan */ }
  return DEFAULT_CRED;
}
function isAuthed() { try { return localStorage.getItem(AUTH_SESSION_KEY) === '1'; } catch (e) { return false; } }
function applyLock() {
  const ok = isAuthed();
  document.body.classList.toggle('locked', !ok);
  $('#loginOverlay').classList.toggle('hidden', ok);
  if (!ok) setTimeout(() => { const u = $('#loginUser'); if (u) u.focus(); }, 50);
}
async function doLogin(e) {
  e.preventDefault();
  const u = $('#loginUser').value.trim().toLowerCase(), p = $('#loginPass').value;
  const c = getCred();
  let ok = false;
  if (u === c.user.toLowerCase()) {
    ok = (await hashStr(c.salt + p)) === c.hash;
    if (!ok && c.isDefault && !(window.crypto && crypto.subtle)) ok = p === '4321';
  }
  if (ok) {
    try { localStorage.setItem(AUTH_SESSION_KEY, '1'); } catch (x) { /* abaikan */ }
    $('#loginErr').classList.add('hidden'); $('#loginPass').value = '';
    applyLock(); renderAll(false);
  } else {
    $('#loginErr').classList.remove('hidden'); $('#loginPass').select();
  }
}
function logout() {
  flushState();
  try { localStorage.removeItem(AUTH_SESSION_KEY); } catch (e) { /* abaikan */ }
  $('#loginUser').value = ''; $('#loginPass').value = '';
  closeDrawer(); applyLock();
}
function openPasswordModal() {
  const c = getCred();
  const m = openModal({
    title: 'Ganti username / password',
    body: `<div class="stack gap"><div class="fld"><label for="pw_user">Username</label><input id="pw_user" class="inp" value="${esc(c.user)}" autocomplete="username" data-autofocus></div>
      <div class="fld"><label for="pw_new">Password baru (minimal 4 karakter)</label><input id="pw_new" class="inp" type="password" autocomplete="new-password"></div>
      <div class="fld"><label for="pw_new2">Ulangi password baru</label><input id="pw_new2" class="inp" type="password" autocomplete="new-password"></div>
      <p class="hint">Password disimpan dalam bentuk hash di browser ini. Jika lupa, buka kembali dari perangkat lain lewat cadangan, atau hapus data situs di browser.</p></div>`,
    footer: '<button class="btn sec" data-modal-close>Batal</button><button class="btn pri" data-save>Simpan</button>'
  });
  m.el.querySelector('[data-save]').addEventListener('click', async () => {
    const u = $('#pw_user', m.el).value.trim(), p1 = $('#pw_new', m.el).value, p2 = $('#pw_new2', m.el).value;
    if (!u) return toast('Username wajib diisi', 'error');
    if (p1.length < 4) return toast('Password minimal 4 karakter', 'error');
    if (p1 !== p2) return toast('Pengulangan password tidak sama', 'error');
    const salt = uid('salt') + ':';
    try { localStorage.setItem(CRED_KEY, JSON.stringify({ user: u, salt, hash: await hashStr(salt + p1), isDefault: false })); }
    catch (e) { return toast('Gagal menyimpan password (penyimpanan penuh)', 'error'); }
    m.close(); renderAll(true); toast('Username dan password diperbarui');
  });
}

// ---------- tema ----------
function applyTheme() {
  const t = state.settings.theme;
  const dark = t === 'dark' || (t !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const mt = document.querySelector('meta[name="theme-color"]');
  if (mt) mt.content = dark ? '#0f1320' : '#2f3fb8';
}
function toggleTheme() {
  state.settings.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  saveState(); applyTheme(); renderChrome();
}

// ---------- PWA ----------
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ui.installPrompt = e; });
window.addEventListener('appinstalled', () => { ui.installPrompt = null; renderChrome(); toast('Aplikasi berhasil dipasang'); });
async function installApp() {
  if (ui.installPrompt) {
    ui.installPrompt.prompt();
    try { await ui.installPrompt.userChoice; } catch (e) { /* abaikan */ }
    ui.installPrompt = null; return;
  }
  openModal({
    title: 'Pasang aplikasi',
    body: `<p class="msg">Pasang supaya muncul sebagai ikon di layar dan bisa dipakai tanpa internet.</p><ul class="steps">
      <li><b>Android (Chrome):</b> ketuk menu ⋮ lalu <i>Instal aplikasi</i> atau <i>Tambahkan ke layar utama</i>.</li>
      <li><b>iPhone / iPad (Safari):</b> ketuk tombol Bagikan lalu <i>Tambah ke Layar Utama</i>.</li>
      <li><b>Laptop (Chrome / Edge):</b> klik ikon Instal di sisi kanan kolom alamat.</li></ul>`
  });
}
function setupServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) return; reloading = true; flushState(); location.reload(); });
  navigator.serviceWorker.register('./sw.js').then(reg => {
    const show = w => { $('#updateBar').classList.remove('hidden'); $('#updateBtn').onclick = () => w.postMessage({ type: 'SKIP_WAITING' }); };
    if (reg.waiting && navigator.serviceWorker.controller) show(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      if (nw) nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) show(nw); });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => { }); });
  }).catch(() => { });
}
function updateNet() { const off = !navigator.onLine; $('#netInd').classList.toggle('hidden', !off); }

// ---------- operasi siswa / mapel ----------
function moveStudent(d) {
  const n = state.students.length; if (!n) return;
  state.activeStudentIdx = (state.activeStudentIdx + d + n) % n;
  saveState(); refreshCard(); window.scrollTo({ top: 0, behavior: 'smooth' });
}
function currentRec() { const st = state.students[state.activeStudentIdx]; return st ? ensureRec(getSubject().id, st.id) : null; }
function scoreChanged() { saveState(); refreshCard(); }
function cyclePg(v) { return v === null || v === undefined ? 1 : v === 1 ? 0 : null; }
function parseNumberList(txt, max) {
  const out = new Set(); let bad = false;
  txt.split(/[\s,;]+/).filter(Boolean).forEach(t => {
    const m = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(t);
    if (!m) { bad = true; return; }
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    if (a < 1 || b > max || a > b) { bad = true; return; }
    for (let i = a; i <= b; i++) out.add(i);
  });
  return { set: out, bad };
}
async function removeStudents(ids) {
  purgeStudentData(ids);
  const set = new Set(ids);
  state.students = state.students.filter(s => !set.has(s.id));
  ids.forEach(id => ui.selected.delete(id));
  state.activeStudentIdx = clamp(state.activeStudentIdx, 0, Math.max(0, state.students.length - 1));
  saveState(); renderAll(true);
}
async function deleteSubject(id) {
  if (state.subjects.length < 2) return toast('Minimal harus ada satu mata pelajaran', 'error');
  const sub = getSubject(id);
  if (!(await confirmDialog({ title: 'Hapus mata pelajaran', message: `Hapus "${sub.name}" beserta seluruh nilai, kisi-kisi, dan lampirannya (PAS dan PTS)?` }))) return;
  const ids = collectMediaIds(state.docsMeta, id);
  for (const m of ids) await FileDB.del(m);
  [state.scores, state.kisiKisi, state.remedial, state.docsMeta].forEach(root => Object.keys(root).forEach(ek => { if (root[ek]) delete root[ek][id]; }));
  state.subjects = state.subjects.filter(s => s.id !== id);
  if (state.activeSubjectId === id) state.activeSubjectId = state.subjects[0].id;
  saveState(); renderAll(true); toast('Mata pelajaran dihapus');
}
function moveSubject(id, d) {
  const i = state.subjects.findIndex(s => s.id === id), j = i + d;
  if (i < 0 || j < 0 || j >= state.subjects.length) return;
  [state.subjects[i], state.subjects[j]] = [state.subjects[j], state.subjects[i]];
  saveState(); renderView(true);
}
function namesFromText(t) { return t.split(/\r?\n/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean); }

// ---------- aksi klik ----------
const ACTIONS = {
  'tab': el => gotoTab(el.dataset.tab),
  'menu-open': () => document.body.classList.add('drawer-open'),
  'menu-close': closeDrawer,
  'exam': el => { state.examType = el.dataset.type; saveState(); renderAll(true); toast('Halaman ' + state.examType); },
  'theme': toggleTheme,
  'install': installApp,
  'logout': logout,
  'sub': el => { state.activeSubjectId = el.dataset.id; saveState(); renderView(true); },
  'sub-open': el => { state.activeSubjectId = el.dataset.id; gotoTab('input'); },
  'sub-open-rem': el => { state.activeSubjectId = el.dataset.id; gotoTab('remedial'); },
  'view-mode': el => { state.inputView = el.dataset.mode; saveState(); renderView(true); },
  'cfg-subject': el => openSubjectModal(el.dataset.id),
  'stu-prev': () => moveStudent(-1),
  'stu-next': () => moveStudent(1),
  'pg': el => { const r = currentRec(); if (!r) return; const i = Number(el.dataset.i); r.pg[i] = cyclePg(isSet(r.pg[i]) ? r.pg[i] : null); scoreChanged(); },
  'pill': el => { const r = currentRec(); if (!r) return; const t = el.dataset.type, i = Number(el.dataset.i), v = Number(el.dataset.v); r[t][i] = r[t][i] === v ? null : v; scoreChanged(); },
  'pg-wrong': () => {
    const r = currentRec(); if (!r) return;
    const cfg = cfgOf(getSubject()), txt = ($('#wrongInp').value || '').trim();
    if (!txt) { r.pg.length = 0; for (let i = 0; i < cfg.pg; i++) r.pg[i] = 1; toast('Semua PG ditandai benar'); scoreChanged(); return; }
    const p = parseNumberList(txt, cfg.pg);
    if (p.bad) return toast(`Format salah. Contoh: 3, 7, 12-14 (nomor 1–${cfg.pg})`, 'error', 4000);
    for (let i = 0; i < cfg.pg; i++) r.pg[i] = p.set.has(i + 1) ? 0 : 1;
    $('#wrongInp').value = ''; toast(`${p.set.size} soal ditandai salah, sisanya benar`); scoreChanged();
  },
  'fill-all-correct': () => { const r = currentRec(); if (!r) return; const c = cfgOf(getSubject()); for (let i = 0; i < c.pg; i++) r.pg[i] = 1; for (let i = 0; i < c.isian; i++) r.isian[i] = c.isianW; for (let i = 0; i < c.uraian; i++) r.uraian[i] = c.uraianW; scoreChanged(); },
  'fill-zero': () => { const r = currentRec(); if (!r) return; const c = cfgOf(getSubject()); for (let i = 0; i < c.pg; i++) if (!isSet(r.pg[i])) r.pg[i] = 0; for (let i = 0; i < c.isian; i++) if (!isSet(r.isian[i])) r.isian[i] = 0; for (let i = 0; i < c.uraian; i++) if (!isSet(r.uraian[i])) r.uraian[i] = 0; scoreChanged(); toast('Butir kosong dihitung salah (0)'); },
  'reset-stu': async () => {
    const st = state.students[state.activeStudentIdx], sub = getSubject(); if (!st) return;
    if (!(await confirmDialog({ title: 'Reset nilai siswa', message: `Hapus semua nilai ${st.name} pada ${sub.name}?` }))) return;
    const sc = state.scores[EK()]; if (sc && sc[sub.id]) delete sc[sub.id][st.id];
    scoreChanged(); toast('Nilai siswa direset');
  },
  'tpg': el => {
    const r = ensureRec(getSubject().id, el.dataset.st), i = Number(el.dataset.i);
    r.pg[i] = cyclePg(isSet(r.pg[i]) ? r.pg[i] : null);
    const v = r.pg[i];
    el.className = 'tg ' + (v === 1 ? 'ok' : v === 0 ? 'no' : ''); el.textContent = markOf(isSet(v) ? v : null);
    saveState(); updateGridRow(el.dataset.st);
  },
  // remedial
  'kisi-toggle': () => { ui.kisiOpen = !ui.kisiOpen; $('#kisiBox').innerHTML = kisiBox(getSubject()); },
  'kisi-range': () => {
    const sub = getSubject(), cfg = cfgOf(sub), type = $('#rType').value, max = cfg[type];
    const a = Math.max(1, Number($('#rFrom').value) || 1), b = Math.min(max, Number($('#rTo').value) || a);
    const materi = $('#rMateri').value.trim(), tp = $('#rTp').value.trim();
    if (!materi && !tp) return toast('Isi materi pokok atau TP dulu', 'error');
    if (a > b) return toast('Rentang nomor tidak valid', 'error');
    for (let n = a; n <= b; n++) setKisi(sub.id, `${type}_${n - 1}`, Object.assign({}, materi ? { materi } : {}, tp ? { tp } : {}));
    saveState(); $('#kisiBox').innerHTML = kisiBox(sub); refreshRemedial(['tables']); toast(`Diterapkan ke ${b - a + 1} nomor soal`);
  },
  'kisi-template': () => downloadTemplate('kisi'),
  'media-view': el => viewMedia(el.dataset.kind, Number(el.dataset.i)),
  'media-del': el => deleteMedia(el.dataset.kind, Number(el.dataset.i)),
  'soal-detail': el => openSoalDetail(el.dataset.key, el.dataset.label),
  'rem-export': () => exportRemedial(state.activeSubjectId),
  'rem-print': () => printDoc('remedial', state.activeSubjectId, true, true),
  // ekspor
  'export-all': exportAll,
  'export-single': () => exportSingle($('#exSingle').value),
  'export-rem-sel': () => exportRemedial($('#exRem').value),
  'print': () => {
    const r = document.querySelector('input[name="pscope"]:checked');
    printDoc(r ? r.value : 'mapel', $('#pMapel').value, $('#pSig').checked, $('#pSum').checked);
  },
  // siswa & pengaturan
  'del-student': async el => {
    const st = state.students.find(s => s.id === el.dataset.id); if (!st) return;
    if (await confirmDialog({ title: 'Hapus siswa', message: `Hapus "${st.name}" beserta seluruh nilainya di semua mapel?` })) { await removeStudents([st.id]); toast('Siswa dihapus'); }
  },
  'del-selected': async () => {
    const ids = Array.from(ui.selected); if (!ids.length) return;
    if (await confirmDialog({ title: 'Hapus siswa terpilih', message: `Hapus ${ids.length} siswa beserta seluruh nilainya di semua mapel (PAS dan PTS)?` })) { await removeStudents(ids); toast(`${ids.length} siswa dihapus`); }
  },
  'bulk-append': () => { const n = namesFromText($('#bulkText').value); if (!n.length) return toast('Tempel nama siswa dulu', 'error'); applyNames(n, 'append').then(() => { $('#bulkText').value = ''; }); },
  'bulk-replace': () => { const n = namesFromText($('#bulkText').value); if (!n.length) return toast('Tempel nama siswa dulu', 'error'); applyNames(n, 'replace'); },
  'student-template': () => downloadTemplate('siswa'),
  'save-school': () => {
    $$('[data-school]').forEach(i => { state.school[i.dataset.school] = i.value.trim(); });
    if (!state.school.name) state.school.name = 'SD NEGERI 2 BULUSARI';
    saveState(); renderChrome(); toast('Identitas sekolah disimpan');
  },
  'subject-add': () => openSubjectModal(null),
  'subject-del': el => deleteSubject(el.dataset.id),
  'subject-up': el => moveSubject(el.dataset.id, -1),
  'subject-down': el => moveSubject(el.dataset.id, 1),
  'backup-json': () => backupJson(),
  'archive-year': archiveYear,
  'demo': async () => {
    if (!(await confirmDialog({ title: 'Isi nilai contoh', message: `Nilai ${state.examType} ${state.semester} untuk semua mapel akan ditimpa dengan data acak (hanya untuk uji coba). Lanjutkan?` }))) return;
    fillDemo(); saveState(); renderAll(true); toast('Nilai contoh terisi');
  },
  'reset-scores': async () => {
    if (!(await confirmDialog({ title: 'Kosongkan nilai', message: `Hapus semua nilai ${state.examType} Semester ${state.semester}? Daftar siswa dan pengaturan tidak ikut terhapus. Disarankan unduh cadangan dulu.` }))) return;
    delete state.scores[EK()]; saveState(); renderAll(true); toast('Nilai dikosongkan');
  },
  'pw-change': openPasswordModal
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) fn(el, e);
});

// ---------- aksi perubahan input ----------
const CHANGE = {
  'stu-select': el => { state.activeStudentIdx = Number(el.value); saveState(); refreshCard(); },
  'tnum': el => {
    const sub = getSubject(), cfg = cfgOf(sub), t = el.dataset.type, i = Number(el.dataset.i), mx = cfg[t + 'W'];
    const r = ensureRec(sub.id, el.dataset.st);
    if (el.value === '') r[t][i] = null;
    else { let v = Math.round(Number(el.value)); if (isNaN(v) || v < 0) v = 0; if (v > mx) { v = mx; toast(`Skor maksimal ${mx}`, 'error', 1800); } r[t][i] = v; el.value = v; }
    saveState(); updateGridRow(el.dataset.st);
  },
  'weak-only': el => { ui.weakOnly = el.checked; renderView(true); },
  'rem-date': el => { ensureDocs(getSubject().id).remDate = el.value; saveState(); toast('Tanggal disimpan'); },
  'rem-rule': el => { ensureDocs(getSubject().id).remRule = el.value; saveState(); refreshRemedial(['tables']); },
  'rem-method': el => { setRem(getSubject().id, el.dataset.st, { method: el.value }); saveState(); },
  'rem-score': el => {
    const sub = getSubject(), v = el.value === '' ? null : clamp(Number(el.value) || 0, 0, 100);
    if (v !== null) el.value = v;
    setRem(sub.id, el.dataset.st, { score: v }); saveState();
    const row = el.closest('tr'), docs = getDocs(sub.id);
    row.querySelector('.fin').innerHTML = remRowFinal(sub, { res: calc(sub, el.dataset.st) }, getRem(sub.id, el.dataset.st), docs.remRule);
  },
  'enr-method': el => { setRem(getSubject().id, el.dataset.st, { enrichMethod: el.value }); saveState(); },
  'enr-note': el => { setRem(getSubject().id, el.dataset.st, { enrichNote: el.value.trim() }); saveState(); },
  'topic': el => { ensureDocs(getSubject().id).pengayaanTopic = el.value.trim(); saveState(); refreshRemedial(['tables']); toast('Fokus pengayaan disimpan'); },
  'kisi-f': el => { setKisi(getSubject().id, el.dataset.key, { [el.dataset.f]: el.value.trim() }); saveState(); refreshRemedial(['tables', 'status']); },
  'upload-media': el => { uploadMedia(el.files, el.dataset.kind).then(() => { el.value = ''; }); },
  'import-kisi': el => { const f = el.files[0]; if (f) importKisi(f).then(() => { el.value = ''; }); },
  'import-students': el => { const f = el.files[0]; if (!f) return; const mode = $('#impMode').value; readTable(f).then(rows => { if (rows) applyNames(extractNames(rows), mode); }).then(() => { el.value = ''; }); },
  'restore-json': el => { const f = el.files[0]; if (f) restoreJson(f).then(() => { el.value = ''; }); },
  'print-scope': el => { if (el.checked) $('#pMapelWrap').classList.toggle('hidden', el.value === 'rekap'); },
  'chk-student': el => { if (el.checked) ui.selected.add(el.dataset.id); else ui.selected.delete(el.dataset.id); refreshStudents(); },
  'chk-all': el => { if (el.checked) state.students.forEach(s => ui.selected.add(s.id)); else ui.selected.clear(); refreshStudents(); },
  'edit-student': el => {
    const st = state.students.find(s => s.id === el.dataset.id); if (!st) return;
    const v = el.value.replace(/\s+/g, ' ').trim();
    if (!v) { el.value = st.name; return toast('Nama tidak boleh kosong', 'error'); }
    st.name = v; saveState(); toast('Nama diperbarui');
  },
  'klasikal-min': el => { state.settings.klasikalMin = clamp(Number(el.value) || 50, 1, 100); el.value = state.settings.klasikalMin; saveState(); toast('Batas klasikal disimpan'); }
};
document.addEventListener('change', e => {
  const el = e.target.closest('[data-chg]');
  if (el && CHANGE[el.dataset.chg]) CHANGE[el.dataset.chg](el, e);
});
const INPUT = {
  'q-table': el => { ui.q.table = el.value; const s = getSubject(); $('#gridBody').innerHTML = gridBody(s, cfgOf(s)); },
  'q-rekap': el => { ui.q.rekap = el.value; $('#rekapBody').innerHTML = rekapBody(); }
};
document.addEventListener('input', e => {
  const el = e.target.closest('[data-inp]');
  if (el && INPUT[el.dataset.inp]) INPUT[el.dataset.inp](el, e);
});
document.addEventListener('submit', e => {
  if (e.target.id === 'formAddStudent') {
    e.preventDefault();
    const inp = $('#newStudent'), name = inp.value.replace(/\s+/g, ' ').trim();
    if (!name) return;
    if (state.students.some(s => s.name.toLowerCase() === name.toLowerCase())) return toast('Nama itu sudah ada di daftar', 'error');
    state.students.push({ id: uid('s'), name });
    saveState(); renderAll(true); toast(`"${name}" ditambahkan`);
    const n = $('#newStudent'); if (n) n.focus();
  }
});

// papan ketik: navigasi tabel & ganti siswa
document.addEventListener('keydown', e => {
  const t = e.target;
  if (t.classList && t.classList.contains('tn') && ['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
    e.preventDefault();
    const td = t.closest('td'), ci = td.cellIndex;
    let tr = e.key === 'ArrowUp' ? td.parentElement.previousElementSibling : td.parentElement.nextElementSibling;
    t.blur();
    const nx = tr && tr.cells[ci] && tr.cells[ci].querySelector('input');
    if (nx) { nx.focus(); nx.select(); }
    return;
  }
  if (state.activeTab === 'input' && state.inputView === 'card' && !modalStack.length && /^(BODY|BUTTON)$/.test(t.tagName) && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.key === 'ArrowRight') { moveStudent(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { moveStudent(-1); e.preventDefault(); }
  }
});

// ---------- mulai ----------
function boot() {
  applyTheme();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (state.settings.theme === 'auto') { applyTheme(); renderChrome(); } });
  $('#formLogin').addEventListener('submit', doLogin);
  $('#togglePass').addEventListener('click', () => { const i = $('#loginPass'); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; $('#togglePass').innerHTML = ic(show ? 'eyeoff' : 'eye', 18); });
  $('#semSel').addEventListener('change', e => { state.semester = e.target.value; saveState(); renderAll(true); });
  $('#togglePass').innerHTML = ic('eye', 18);
  $('#loginMark').innerHTML = ic('clipcheck', 28);
  $('#brandMark').innerHTML = ic('clipcheck', 20);
  $('#drawerClose').innerHTML = ic('x', 18);
  $('#menuBtn').innerHTML = ic('menu', 20);
  $('#installBtn').innerHTML = ic('phone', 16) + '<span>Pasang aplikasi</span>';
  $('#logoutBtn').innerHTML = ic('logout', 16) + '<span>Kunci aplikasi</span>';
  $('#netInd').innerHTML = ic('offline', 14) + '<span>Offline</span>';
  window.addEventListener('online', updateNet); window.addEventListener('offline', updateNet); updateNet();
  applyLock();
  renderAll(false);
  setupServiceWorker();
  migrateLegacyMedia();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
