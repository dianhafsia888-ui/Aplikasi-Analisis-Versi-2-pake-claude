'use strict';
/* =====================================================================
   ui.js — komponen dasar, kerangka halaman, Beranda, Input Nilai, Analisis Soal
   ===================================================================== */
const VIEWS = {};
const POST = {};
const badge = (kind, text) => `<span class="badge ${kind}">${text}</span>`;

// ---------- toast ----------
function toast(msg, kind, ms) {
  const root = $('#toastRoot');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (kind || 'ok');
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  el.innerHTML = `${ic(kind === 'error' ? 'warn' : 'check', 16)}<span>${esc(msg)}</span>`;
  root.appendChild(el);
  while (root.children.length > 3) root.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 250); }, ms || 2600);
}

// ---------- modal ----------
const modalStack = [];
function openModal(opts) {
  const root = $('#modalRoot');
  const prevFocus = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(opts.title || '')}">
    <div class="modal-h"><h3>${esc(opts.title || '')}</h3><button class="btn icon ghost" data-modal-close aria-label="Tutup">${ic('x', 18)}</button></div>
    <div class="modal-b">${opts.body || ''}</div>
    ${opts.footer === false ? '' : `<div class="modal-f">${opts.footer || '<button class="btn sec" data-modal-close>Tutup</button>'}</div>`}
  </div>`;
  root.appendChild(wrap);
  document.body.classList.add('modal-open');
  const api = {
    el: wrap,
    close(result) {
      const i = modalStack.indexOf(api);
      if (i >= 0) modalStack.splice(i, 1);
      wrap.remove();
      if (!modalStack.length) document.body.classList.remove('modal-open');
      try { prevFocus && prevFocus.focus && prevFocus.focus({ preventScroll: true }); } catch (e) { /* abaikan */ }
      if (opts.onClose) opts.onClose(result);
    }
  };
  wrap.addEventListener('mousedown', e => { if (e.target === wrap && !opts.sticky) api.close(); });
  wrap.addEventListener('click', e => { if (e.target.closest('[data-modal-close]')) api.close(); });
  modalStack.push(api);
  const f = wrap.querySelector('[data-autofocus]') || wrap.querySelector('input,select,textarea,button:not([data-modal-close])') || wrap.querySelector('button');
  setTimeout(() => f && f.focus({ preventScroll: true }), 30);
  return api;
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modalStack.length) { modalStack[modalStack.length - 1].close(); e.preventDefault(); }
  if (e.key === 'Tab' && modalStack.length) {
    const m = modalStack[modalStack.length - 1].el;
    const f = $$('button:not([disabled]),input:not([disabled]),select,textarea,a[href]', m).filter(x => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
    else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
  }
});
function confirmDialog(o) {
  return new Promise(resolve => {
    let done = false;
    const m = openModal({
      title: o.title || 'Konfirmasi',
      body: `<p class="msg">${esc(o.message || '')}</p>`,
      footer: `<button class="btn sec" data-modal-close>Batal</button><button class="btn ${o.danger === false ? 'pri' : 'dng'}" data-ok data-autofocus>${esc(o.confirmText || 'Ya, lanjutkan')}</button>`,
      onClose: () => { if (!done) resolve(false); }
    });
    m.el.querySelector('[data-ok]').addEventListener('click', () => { done = true; m.close(); resolve(true); });
  });
}

// ---------- grafik SVG ----------
function barSvg(o) {
  const n = o.values.length, bw = o.barW || 26, gap = o.gap || 8;
  const L = 34, R = 8, T = 18, B = 26, H = o.h || 200;
  const W = L + R + n * (bw + gap) + gap;
  const max = o.max || Math.max(1, ...o.values);
  const ih = H - T - B;
  const y = v => T + ih - (v / max) * ih;
  let s = `<svg class="barsvg" viewBox="0 0 ${W} ${H}" width="${o.fluid ? '100%' : W}" ${o.fluid ? '' : `height="${H}"`} role="img" aria-label="${esc(o.label || 'Grafik batang')}" preserveAspectRatio="xMidYMid meet">`;
  (o.ticks || [0, max / 2, max]).forEach(t => {
    s += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text class="ax" x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${Math.round(t)}</text>`;
  });
  (o.lines || []).forEach(l => { s += `<line class="gl ref" x1="${L}" x2="${W - R}" y1="${y(l)}" y2="${y(l)}"/>`; });
  o.values.forEach((v, i) => {
    const x = L + gap + i * (bw + gap), h = Math.max(0, (v / max) * ih);
    const col = o.colors ? o.colors[i] : 'var(--brand)';
    s += `<g><title>${esc(o.labels[i])}: ${esc(o.fmtVal ? o.fmtVal(v) : v)}</title><rect x="${x}" y="${y(v)}" width="${bw}" height="${h}" rx="3" fill="${col}"/>`;
    if (o.showVal !== false && bw >= 18) s += `<text class="vl" x="${x + bw / 2}" y="${y(v) - 5}" text-anchor="middle">${esc(o.fmtVal ? o.fmtVal(v) : v)}</text>`;
    s += `<text class="ax" x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${esc(o.labels[i])}</text></g>`;
  });
  return s + '</svg>';
}

// ---------- kerangka ----------
const NAV = [
  { id: 'dashboard', label: 'Beranda', icon: 'home' },
  { id: 'input', label: 'Input Nilai', icon: 'edit' },
  { id: 'statistik', label: 'Analisis Soal', icon: 'chart' },
  { id: 'remedial', label: 'Remedial & Pengayaan', icon: 'refresh' },
  { id: 'rekap', label: 'Rekap Nilai', icon: 'table' },
  { id: 'ekspor', label: 'Ekspor & Cetak', icon: 'printer' },
  { id: 'siswa', label: 'Siswa & Pengaturan', icon: 'settings' }
];
const BOTTOM = ['dashboard', 'input', 'statistik', 'remedial'];

function renderChrome() {
  $('#sideNav').innerHTML = NAV.map(n => `<button class="nav-i ${n.id === state.activeTab ? 'on' : ''}" data-act="tab" data-tab="${n.id}" ${n.id === state.activeTab ? 'aria-current="page"' : ''}>${ic(n.icon, 18)}<span>${esc(n.label)}</span></button>`).join('');
  $('#bottomNav').innerHTML = BOTTOM.map(id => {
    const n = NAV.find(x => x.id === id);
    return `<button class="bn-i ${id === state.activeTab ? 'on' : ''}" data-act="tab" data-tab="${id}">${ic(n.icon, 20)}<span>${esc(n.label.split(' ')[0])}</span></button>`;
  }).join('') + `<button class="bn-i ${BOTTOM.includes(state.activeTab) ? '' : 'on'}" data-act="menu-open">${ic('more', 20)}<span>Lainnya</span></button>`;
  const cur = NAV.find(n => n.id === state.activeTab);
  $('#pageTitle').textContent = cur ? cur.label : '';
  $$('#examSeg button').forEach(b => { const on = b.dataset.type === state.examType; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('#semSel').value = state.semester;
  $('#brandSub').textContent = `${state.school.name} · Kelas ${state.school.className}`;
  $('#periodInfo').textContent = `TA ${state.school.year}`;
  $('#sideUser').textContent = (getCred().user || 'guru');
  const dark = document.documentElement.dataset.theme === 'dark';
  $('#themeBtn').innerHTML = ic(dark ? 'sun' : 'moon', 18);
  $('#themeBtn').setAttribute('aria-label', dark ? 'Tema terang' : 'Tema gelap');
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('#installBtn').classList.toggle('hidden', !!standalone);
  updateSaveIndicator();
}
function updateSaveIndicator() {
  const el = $('#saveInd');
  if (!el) return;
  if (ui.saveError) { el.className = 'save-ind bad'; el.textContent = 'Gagal menyimpan'; return; }
  if (ui.savedAt) {
    const d = new Date(ui.savedAt);
    el.className = 'save-ind';
    el.textContent = 'Tersimpan ' + String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
  }
}
function renderView(keepScroll) {
  const y = window.scrollY;
  const fn = VIEWS[state.activeTab] || VIEWS.dashboard;
  $('#view').innerHTML = fn();
  if (POST[state.activeTab]) POST[state.activeTab]();
  window.scrollTo(0, keepScroll ? y : 0);
}
function renderAll(keepScroll) { renderChrome(); renderView(keepScroll); }
function gotoTab(tab) {
  state.activeTab = tab; saveState();
  closeDrawer();
  renderAll(false);
}
function closeDrawer() { document.body.classList.remove('drawer-open'); }

function subjectBar() {
  const total = state.students.length;
  return `<div class="subbar" role="tablist" aria-label="Mata pelajaran">${state.subjects.map(s => {
    const n = filledCount(s), on = s.id === state.activeSubjectId;
    return `<button class="chip ${on ? 'on' : ''}" role="tab" aria-selected="${on}" data-act="sub" data-id="${esc(s.id)}"><span>${esc(s.short)}</span><i class="cnt ${total && n === total ? 'full' : ''}">${n}/${total}</i></button>`;
  }).join('')}</div>`;
}
function refreshSubBar() {
  const el = $('.subbar');
  if (el) el.outerHTML = subjectBar();
}
const emptyState = (title, text, btn) => `<div class="empty"><div class="empty-i">${ic('users', 28)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${btn || ''}</div>`;

// =====================================================================
// BERANDA
// =====================================================================
VIEWS.dashboard = function () {
  const other = state.examType === 'PAS' ? 'PTS' : 'PAS';
  const total = state.students.length;
  let nilaiAll = [], tuntasAll = 0;
  const cards = state.subjects.map(sub => {
    const g = graded(sub);
    g.forEach(x => { nilaiAll.push(x.res.nilai); if (x.res.tuntas) tuntasAll++; });
    return { sub, g };
  });
  const complete = cards.filter(c => total && c.g.length === total).length;
  const hasScores = nilaiAll.length > 0;
  const alerts = [];
  const cred = getCred();
  if (cred.isDefault) alerts.push(`<div class="alert warn">${ic('lock', 18)}<div><b>Password masih bawaan.</b> Ganti dengan password milik Anda agar data tidak mudah dibuka orang lain di perangkat ini.</div><button class="btn sm sec" data-act="pw-change">Ganti password</button></div>`);
  if (hasScores) {
    const days = state.settings.lastBackupAt ? Math.floor((Date.now() - state.settings.lastBackupAt) / 864e5) : null;
    if (days === null || days >= 7) alerts.push(`<div class="alert info">${ic('save', 18)}<div><b>${days === null ? 'Data belum pernah dicadangkan.' : `Cadangan terakhir ${days} hari lalu.`}</b> Data tersimpan di browser perangkat ini. Unduh cadangan (.json) agar aman jika browser dibersihkan atau ganti HP/laptop.</div><button class="btn sm pri" data-act="backup-json">Unduh cadangan</button></div>`);
  }
  if (!total) alerts.push(`<div class="alert warn">${ic('users', 18)}<div><b>Daftar siswa masih kosong.</b> Tambahkan siswa terlebih dahulu untuk mulai input nilai.</div><button class="btn sm pri" data-act="tab" data-tab="siswa">Isi data siswa</button></div>`);
  const attention = [];
  cards.forEach(({ sub, g }) => {
    if (g.length && g.length < total) attention.push(`<li><button class="lnk" data-act="sub-open" data-id="${esc(sub.id)}"><b>${esc(sub.name)}</b></button> belum lengkap: ${total - g.length} siswa belum diinput.</li>`);
    const rd = remedialData(sub);
    if (rd.klasikal !== null && rd.klasikal < state.settings.klasikalMin) attention.push(`<li><button class="lnk" data-act="sub-open-rem" data-id="${esc(sub.id)}"><b>${esc(sub.name)}</b></button> ketuntasan klasikal hanya ${rd.klasikal}% — pertimbangkan pembelajaran ulang.</li>`);
  });
  return `
  <section class="hero">
    <div>
      <p class="hero-k">${esc(state.school.name)} · Kelas ${esc(state.school.className)} · TA ${esc(state.school.year)}</p>
      <h1>Analisis ${state.examType} Semester ${state.semester}</h1>
      <p class="muted">${examLabel()}</p>
    </div>
    <div class="row wrap">
      <button class="btn pri" data-act="tab" data-tab="input">${ic('edit', 16)}Mulai input nilai</button>
      <button class="btn sec" data-act="exam" data-type="${other}">Pindah ke ${other}</button>
    </div>
  </section>
  ${alerts.join('')}
  <section class="kpis">
    <div class="kpi"><span class="kpi-l">Jumlah siswa</span><b class="kpi-v">${total}</b><span class="kpi-s">${state.subjects.length} mata pelajaran</span></div>
    <div class="kpi"><span class="kpi-l">Mapel selesai diinput</span><b class="kpi-v">${complete}<small>/${state.subjects.length}</small></b><span class="kpi-s">semua siswa terisi</span></div>
    <div class="kpi"><span class="kpi-l">Rata-rata nilai</span><b class="kpi-v">${hasScores ? fmt(avg(nilaiAll)) : '-'}</b><span class="kpi-s">seluruh mapel yang terisi</span></div>
    <div class="kpi"><span class="kpi-l">Ketuntasan</span><b class="kpi-v">${hasScores ? Math.round(tuntasAll / nilaiAll.length * 100) + '<small>%</small>' : '-'}</b><span class="kpi-s">${hasScores ? `${tuntasAll} dari ${nilaiAll.length} nilai ≥ KKTP` : 'belum ada nilai'}</span></div>
  </section>
  <section class="card">
    <div class="card-h"><h2 class="sec-t">Mata pelajaran</h2><div class="row"><button class="btn ghost sm" data-act="tab" data-tab="rekap">Rekap nilai</button><button class="btn ghost sm" data-act="tab" data-tab="remedial">Remedial</button></div></div>
    <div class="mcards">${cards.map(({ sub, g }) => {
      const pct = total ? Math.round(g.length / total * 100) : 0;
      const a = g.length ? fmt(avg(g.map(x => x.res.nilai))) : '-';
      const t = g.length ? Math.round(g.filter(x => x.res.tuntas).length / g.length * 100) : null;
      const st = !g.length ? badge('neu', 'Belum dimulai') : g.length === total ? badge('ok', 'Lengkap') : badge('warn', 'Sebagian');
      return `<button class="mcard" data-act="sub-open" data-id="${esc(sub.id)}">
        <div class="mc-h"><b>${esc(sub.name)}</b>${st}</div>
        <div class="prog"><i style="width:${pct}%"></i></div>
        <div class="mc-s"><span>${g.length}/${total} siswa</span><span>KKTP ${sub.kktp}</span></div>
        <div class="mc-n"><div><span>Rata-rata</span><b>${a}</b></div><div><span>Tuntas</span><b>${t === null ? '-' : t + '%'}</b></div><div><span>Remedial</span><b>${g.length ? g.filter(x => !x.res.tuntas).length : '-'}</b></div></div>
      </button>`;
    }).join('')}</div>
  </section>
  ${attention.length ? `<section class="card"><div class="card-h"><h2 class="sec-t">Perlu perhatian</h2></div><ul class="plain">${attention.join('')}</ul></section>` : ''}`;
};

// =====================================================================
// INPUT NILAI
// =====================================================================
const markOf = v => v === 1 ? '✓' : v === 0 ? '✗' : '·';
VIEWS.input = function () {
  const sub = getSubject(), cfg = cfgOf(sub);
  if (!state.students.length) return subjectBar() + emptyState('Belum ada siswa', 'Tambahkan daftar siswa dulu, lalu input nilai bisa dimulai.', '<button class="btn pri" data-act="tab" data-tab="siswa">Isi data siswa</button>');
  return `${subjectBar()}
  <section class="card infobar">
    <div class="grow">
      <h2 class="sec-t">${esc(sub.name)} <span class="muted">· ${state.examType} ${state.semester}</span></h2>
      <p class="muted sm">PG ${cfg.pg} × ${cfg.pgW} · Isian ${cfg.isian} × ${cfg.isianW} · Uraian ${cfg.uraian} × ${cfg.uraianW} · Skor maks ${maxScore(cfg)} · KKTP ${sub.kktp}</p>
    </div>
    <div class="row wrap">
      <button class="btn sec sm" data-act="cfg-subject" data-id="${esc(sub.id)}">${ic('settings', 16)}Atur soal & KKTP</button>
      <div class="seg" role="group" aria-label="Mode input">
        <button class="${state.inputView === 'card' ? 'on' : ''}" data-act="view-mode" data-mode="card" aria-pressed="${state.inputView === 'card'}">${ic('phone', 15)}Per siswa</button>
        <button class="${state.inputView === 'table' ? 'on' : ''}" data-act="view-mode" data-mode="table" aria-pressed="${state.inputView === 'table'}">${ic('table', 15)}Tabel</button>
      </div>
    </div>
  </section>
  ${state.inputView === 'card' ? `<div id="cardBody">${cardBody()}</div>` : tableView(sub, cfg)}`;
};

function statusBadge(res) {
  return !res.filled ? badge('neu', 'Belum diisi') : res.tuntas ? badge('ok', 'Tuntas') : badge('bad', 'Belum tuntas');
}
function cardBody() {
  const sub = getSubject(), cfg = cfgOf(sub);
  state.activeStudentIdx = clamp(state.activeStudentIdx, 0, state.students.length - 1);
  const idx = state.activeStudentIdx, st = state.students[idx];
  const rec = getRec(sub.id, st.id), res = calc(sub, st.id);
  const opts = state.students.map((s, i) => {
    const r = calc(sub, s.id);
    return `<option value="${i}" ${i === idx ? 'selected' : ''}>${i + 1}. ${esc(s.name)}${r.filled ? ' — ' + fmt(r.nilai) : ''}</option>`;
  }).join('');
  let h = `<section class="card stu">
    <div class="stu-nav">
      <button class="btn icon sec" data-act="stu-prev" aria-label="Siswa sebelumnya">${ic('left', 20)}</button>
      <div class="grow"><label class="lbl" for="selStudent">Siswa ${idx + 1} dari ${state.students.length}</label><select id="selStudent" class="sel big" data-chg="stu-select">${opts}</select></div>
      <button class="btn icon sec" data-act="stu-next" aria-label="Siswa berikutnya">${ic('right', 20)}</button>
    </div>
    <div class="scorestrip">
      <div class="sc"><span>Skor</span><b>${res.total}<small>/${res.max}</small></b></div>
      <div class="sc"><span>Nilai</span><b class="${res.filled ? (res.tuntas ? 'ok' : 'bad') : ''}">${res.filled ? fmt(res.nilai) : '-'}</b></div>
      <div>${statusBadge(res)}</div>
      <div class="grow"></div>
      <div class="row wrap">
        <button class="btn sec sm" data-act="fill-all-correct">${ic('check', 15)}Semua benar</button>
        <button class="btn sec sm" data-act="fill-zero">Kosong jadi salah</button>
        <button class="btn ghost sm dng-t" data-act="reset-stu">Reset</button>
      </div>
    </div>
  </section>`;
  if (cfg.pg > 0) {
    h += `<section class="card"><div class="card-h"><h3 class="sec-t">I. Pilihan ganda</h3><span class="legend"><b class="lg ok">✓</b> benar <b class="lg no">✗</b> salah <b class="lg">·</b> belum</span><span class="sub-t">${res.pgSum}/${cfg.pg * cfg.pgW}</span></div>
      <div class="quick"><label for="wrongInp">Isi cepat — nomor yang salah:</label><input id="wrongInp" class="inp" inputmode="text" placeholder="contoh: 3, 7, 12-14" autocomplete="off"><button class="btn sec sm" data-act="pg-wrong">Terapkan</button></div>
      <p class="hint">Ketuk nomor untuk mengganti: benar → salah → kosong.</p>
      <div class="qgrid">${Array.from({ length: cfg.pg }, (_, i) => { const v = isSet(rec.pg[i]) ? rec.pg[i] : null; return `<button class="qb ${v === 1 ? 'ok' : v === 0 ? 'no' : ''}" data-act="pg" data-i="${i}" data-fid="pg${i}" aria-label="Soal PG ${i + 1}: ${v === 1 ? 'benar' : v === 0 ? 'salah' : 'belum diisi'}"><span class="n">${i + 1}</span><span class="m">${markOf(v)}</span></button>`; }).join('')}</div></section>`;
  }
  const scoreRows = (type, count, W, title, subt, prefix) => {
    if (count <= 0) return '';
    return `<section class="card"><div class="card-h"><h3 class="sec-t">${title}</h3><span class="muted sm">skor 0 – ${W}</span><span class="sub-t">${subt}</span></div>
      <div class="irows">${Array.from({ length: count }, (_, i) => {
      const v = rec[type][i];
      return `<div class="irow"><span class="in">${prefix}${i + 1}</span><div class="pills" role="group" aria-label="Skor ${prefix}${i + 1}">${Array.from({ length: W + 1 }, (_, s) => `<button class="pill ${v === s ? (s === 0 ? 'zero' : s === W ? 'full' : 'part') : ''}" data-act="pill" data-type="${type}" data-i="${i}" data-v="${s}" data-fid="${type}${i}_${s}" aria-pressed="${v === s}">${s}</button>`).join('')}</div></div>`;
    }).join('')}</div></section>`;
  };
  h += scoreRows('isian', cfg.isian, cfg.isianW, 'II. Isian singkat', `${res.isianSum}/${cfg.isian * cfg.isianW}`, 'No. ');
  h += scoreRows('uraian', cfg.uraian, cfg.uraianW, 'III. Uraian', `${res.uraianSum}/${cfg.uraian * cfg.uraianW}`, 'No. ');
  h += `<div class="sticky-bar"><button class="btn sec" data-act="stu-prev">${ic('left', 18)}<span class="hide-s">Sebelumnya</span></button>
    <div class="live"><b>${res.total}/${res.max}</b><span>${res.filled ? 'Nilai ' + fmt(res.nilai) : 'Belum diisi'}</span></div>
    <button class="btn pri" data-act="stu-next"><span>Berikutnya</span>${ic('right', 18)}</button></div>`;
  return h;
}
function refreshCard() {
  const box = $('#cardBody');
  if (!box) return;
  const y = window.scrollY, fid = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.fid;
  const wrong = $('#wrongInp') ? $('#wrongInp').value : '';
  box.innerHTML = cardBody();
  if ($('#wrongInp') && wrong) $('#wrongInp').value = wrong;
  window.scrollTo(0, y);
  if (fid) { const el = box.querySelector(`[data-fid="${fid}"]`); if (el) el.focus({ preventScroll: true }); }
  refreshSubBar();
}

// ----- mode tabel -----
function tableView(sub, cfg) {
  return `<section class="card tcard">
    <div class="card-h"><p class="muted sm grow">Ketuk sel PG: ✓ benar → ✗ salah → kosong. Isian & uraian: ketik angka; <kbd>Enter</kbd> / <kbd>↓</kbd> pindah ke siswa berikutnya.</p>
      <label class="search">${ic('search', 16)}<input id="qTable" class="inp" placeholder="Cari nama siswa" value="${esc(ui.q.table)}" data-inp="q-table" autocomplete="off"></label></div>
    <div class="tw tall"><table class="tbl grid"><thead>${gridHead(cfg)}</thead><tbody id="gridBody">${gridBody(sub, cfg)}</tbody><tfoot id="gridFoot">${gridFoot(sub, cfg)}</tfoot></table></div></section>`;
}
function gridHead(cfg) {
  let a = `<tr><th rowspan="2" class="s1 c">No</th><th rowspan="2" class="s2 l">Nama siswa</th>`;
  if (cfg.pg) a += `<th colspan="${cfg.pg}" class="grp">Pilihan ganda (×${cfg.pgW})</th>`;
  if (cfg.isian) a += `<th colspan="${cfg.isian}" class="grp">Isian (maks ${cfg.isianW})</th>`;
  if (cfg.uraian) a += `<th colspan="${cfg.uraian}" class="grp">Uraian (maks ${cfg.uraianW})</th>`;
  a += `<th rowspan="2" class="c">Skor</th><th rowspan="2" class="c sr">Nilai</th></tr><tr class="sub">`;
  for (let i = 1; i <= cfg.pg; i++) a += `<th class="q">${i}</th>`;
  for (let i = 1; i <= cfg.isian; i++) a += `<th class="q">I${i}</th>`;
  for (let i = 1; i <= cfg.uraian; i++) a += `<th class="q">U${i}</th>`;
  return a + '</tr>';
}
function gridRow(sub, cfg, st, no) {
  const rec = getRec(sub.id, st.id), res = calc(sub, st.id);
  let r = `<tr data-st="${esc(st.id)}"><td class="s1 c">${no}</td><td class="s2 nm">${esc(st.name)}</td>`;
  for (let i = 0; i < cfg.pg; i++) { const v = isSet(rec.pg[i]) ? rec.pg[i] : null; r += `<td class="qc"><button class="tg ${v === 1 ? 'ok' : v === 0 ? 'no' : ''}" data-act="tpg" data-st="${esc(st.id)}" data-i="${i}" aria-label="${esc(st.name)} PG ${i + 1}">${markOf(v)}</button></td>`; }
  ['isian', 'uraian'].forEach(t => {
    for (let i = 0; i < cfg[t]; i++) { const v = rec[t][i]; r += `<td class="qc"><input class="tn" type="number" inputmode="numeric" min="0" max="${cfg[t + 'W']}" step="1" data-chg="tnum" data-st="${esc(st.id)}" data-type="${t}" data-i="${i}" value="${isSet(v) ? v : ''}" aria-label="${esc(st.name)} ${t} ${i + 1}"></td>`; }
  });
  return r + `<td class="c c-skor">${res.filled ? res.total : '-'}</td><td class="c sr c-nilai ${res.filled ? (res.tuntas ? 'ok' : 'bad') : ''}">${res.filled ? fmt(res.nilai) : '-'}</td></tr>`;
}
function gridBody(sub, cfg) {
  const q = ui.q.table.trim().toLowerCase();
  const rows = state.students.map((st, i) => ({ st, i })).filter(x => !q || x.st.name.toLowerCase().includes(q));
  return rows.map(x => gridRow(sub, cfg, x.st, x.i + 1)).join('') || `<tr><td colspan="${4 + cfg.pg + cfg.isian + cfg.uraian}" class="emptyrow">Tidak ada siswa yang cocok.</td></tr>`;
}
function gridFoot(sub, cfg) {
  const cols = 2 + cfg.pg + cfg.isian + cfg.uraian;
  const v = graded(sub).map(x => x.res.nilai);
  const tun = graded(sub).filter(x => x.res.tuntas).length;
  const row = (l, val) => `<tr><td colspan="${cols}" class="r">${l}</td><td class="c"></td><td class="c sr">${val}</td></tr>`;
  return row('Nilai tertinggi', v.length ? fmt(Math.max(...v)) : '-') + row('Nilai terendah', v.length ? fmt(Math.min(...v)) : '-') + row('Rata-rata', v.length ? fmt(avg(v)) : '-') + row('Ketuntasan', v.length ? Math.round(tun / v.length * 100) + '%' : '-');
}
function updateGridRow(stId) {
  const sub = getSubject(), cfg = cfgOf(sub);
  const tr = $(`#gridBody tr[data-st="${CSS.escape(stId)}"]`);
  if (!tr) return;
  const res = calc(sub, stId);
  tr.querySelector('.c-skor').textContent = res.filled ? res.total : '-';
  const n = tr.querySelector('.c-nilai');
  n.textContent = res.filled ? fmt(res.nilai) : '-';
  n.className = 'c sr c-nilai ' + (res.filled ? (res.tuntas ? 'ok' : 'bad') : '');
  $('#gridFoot').innerHTML = gridFoot(sub, cfg);
  refreshSubBar();
}

// =====================================================================
// ANALISIS SOAL
// =====================================================================
VIEWS.statistik = function () {
  const sub = getSubject();
  const g = graded(sub), n = g.length;
  if (!state.students.length) return subjectBar() + emptyState('Belum ada siswa', 'Tambahkan siswa dan input nilai untuk melihat analisis.', '<button class="btn pri" data-act="tab" data-tab="siswa">Isi data siswa</button>');
  const head = subjectBar();
  if (!n) return head + `<section class="card"><div class="empty"><div class="empty-i">${ic('chart', 28)}</div><h3>Belum ada nilai untuk ${esc(sub.name)}</h3><p>Analisis butir soal muncul otomatis setelah nilai siswa diinput.</p><button class="btn pri" data-act="tab" data-tab="input">Input nilai</button></div></section>`;
  const sorted = g.slice().sort((a, b) => b.res.nilai - a.res.nilai);
  const vals = g.map(x => x.res.nilai);
  const tun = g.filter(x => x.res.tuntas).length;
  const A = analyzeItems(sub);
  const buckets = [0, 0, 0, 0, 0];
  vals.forEach(v => { buckets[v < 50 ? 0 : v < 65 ? 1 : v < 75 ? 2 : v < 85 ? 3 : 4]++; });
  const bColors = ['var(--bad)', 'var(--warn)', 'var(--info)', 'var(--brand)', 'var(--ok)'];
  const itemLabels = A.items.map(q => q.type === 'pg' ? String(q.idx + 1) : (q.type === 'isian' ? 'I' : 'U') + (q.idx + 1));
  const itemCol = A.items.map(q => q.pct < 30 ? 'var(--bad)' : q.pct <= 70 ? 'var(--warn)' : 'var(--ok)');
  const kisi = getKisi(sub.id);
  const rows = A.items.filter(q => !ui.weakOnly || q.flag).map(q => {
    const mt = kisi[q.key] && (kisi[q.key].materi || kisi[q.key].tp);
    return `<tr class="${q.flag ? 'flag' : ''}"><td class="l"><b>${q.label}</b>${mt ? `<div class="muted xs">${esc(mt)}</div>` : ''}</td>
      <td class="c">${fmt2(q.mean)} <span class="muted xs">/ ${q.max}</span></td>
      <td class="c"><div class="mini"><i style="width:${q.pct}%;background:${q.pct < 30 ? 'var(--bad)' : q.pct <= 70 ? 'var(--warn)' : 'var(--ok)'}"></i></div>${q.pct}%</td>
      <td class="c">${fmt2(q.P)} ${badge(q.level === 'sukar' ? 'bad' : q.level === 'sedang' ? 'info' : 'ok', q.level)}</td>
      <td class="c">${q.D === null ? '<span class="muted">-</span>' : fmt2(q.D) + ' ' + badge(q.dLevel === 'rendah' ? 'bad' : q.dLevel === 'cukup' ? 'warn' : 'ok', q.dLevel)}</td>
      <td class="l ${q.flag ? 'flagtxt' : ''}">${esc(q.note)}</td></tr>`;
  }).join('');
  return `${head}
  <section class="kpis">
    <div class="kpi"><span class="kpi-l">Rata-rata kelas</span><b class="kpi-v">${fmt(avg(vals))}</b><span class="kpi-s">${n} dari ${state.students.length} siswa dinilai</span></div>
    <div class="kpi"><span class="kpi-l">Nilai tertinggi</span><b class="kpi-v ok">${fmt(sorted[0].res.nilai)}</b><span class="kpi-s">${esc(sorted[0].st.name)}</span></div>
    <div class="kpi"><span class="kpi-l">Nilai terendah</span><b class="kpi-v bad">${fmt(sorted[n - 1].res.nilai)}</b><span class="kpi-s">${esc(sorted[n - 1].st.name)}</span></div>
    <div class="kpi"><span class="kpi-l">Ketuntasan klasikal</span><b class="kpi-v">${Math.round(tun / n * 100)}<small>%</small></b><span class="kpi-s">${tun} tuntas · KKTP ${sub.kktp}</span></div>
  </section>
  <section class="grid2">
    <div class="card"><div class="card-h"><h3 class="sec-t">Sebaran nilai siswa</h3></div><div class="chart-box">${barSvg({ labels: ['<50', '50–64', '65–74', '75–84', '85–100'], values: buckets, colors: bColors, max: Math.max(4, ...buckets), barW: 44, gap: 16, h: 210, fluid: true, ticks: [0, Math.max(4, ...buckets)], label: 'Sebaran nilai siswa' })}</div></div>
    <div class="card"><div class="card-h"><h3 class="sec-t">Ketercapaian per butir soal</h3><span class="legend"><b class="dot bad"></b>&lt;30% <b class="dot warn"></b>30–70% <b class="dot ok"></b>&gt;70%</span></div><div class="chart-scroll">${barSvg({ labels: itemLabels, values: A.items.map(q => q.pct), colors: itemCol, max: 100, barW: 20, gap: 6, h: 210, ticks: [0, 25, 50, 75, 100], lines: [30, 70], showVal: false, fmtVal: v => v + '%', label: 'Ketercapaian per butir soal' })}</div></div>
  </section>
  <section class="card">
    <div class="card-h"><div class="grow"><h3 class="sec-t">Analisis butir soal</h3><p class="muted sm">Tingkat kesukaran (P) = rata-rata skor ÷ skor maks. Daya pembeda (D) = selisih rata-rata kelompok atas dan bawah (27%) ÷ skor maks.</p></div>
      <label class="check"><input type="checkbox" data-chg="weak-only" ${ui.weakOnly ? 'checked' : ''}><span>Tampilkan yang perlu perhatian saja</span></label></div>
    ${A.k ? '' : `<div class="alert info">${ic('info', 18)}<div>Daya pembeda dihitung mulai 10 siswa dinilai (saat ini ${n}).</div></div>`}
    <div class="tw"><table class="tbl"><thead><tr><th class="l">Butir</th><th class="c">Rata-rata skor</th><th class="c">Ketercapaian</th><th class="c">Kesukaran (P)</th><th class="c">Daya pembeda (D)</th><th class="l">Catatan</th></tr></thead><tbody>${rows || `<tr><td colspan="6" class="emptyrow">Tidak ada butir yang perlu perhatian.</td></tr>`}</tbody></table></div>
    <p class="hint">Kategori P: sukar &lt; 0,30 · sedang 0,30–0,70 · mudah &gt; 0,70. Kategori D: rendah &lt; 0,20 · cukup 0,20–0,29 · baik 0,30–0,39 · sangat baik ≥ 0,40. Butir tanpa jawaban terisi dihitung 0.</p>
  </section>`;
};
