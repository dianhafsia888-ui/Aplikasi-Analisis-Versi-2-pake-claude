'use strict';
/* =====================================================================
   core.js — util, ikon, penyimpanan (localStorage + IndexedDB), state, perhitungan
   ===================================================================== */
const APP_VERSION = '2.0.0';
const STORAGE_KEY = 'analisis_pas_pts_v1';            // kunci sama dengan versi lama → data lama tetap terbaca
const PRE_MIGRATE_KEY = 'analisis_pas_pts_v1_premigrate';
const AUTH_SESSION_KEY = 'analisis_pas_pts_auth_v1';
const CRED_KEY = 'analisis_pas_pts_cred_v2';
const SCHEMA = 2;
const TABS = ['dashboard', 'input', 'statistik', 'remedial', 'rekap', 'ekspor', 'siswa'];

// ---------- util ----------
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
function esc(s) {
  return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
const uid = (p) => (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const round1 = n => Math.round(n * 10) / 10;
const round2 = n => Math.round(n * 100) / 100;
function fmt(n) { return (n === null || n === undefined || isNaN(n)) ? '-' : String(round1(n)).replace('.', ','); }
function fmt2(n) { return (n === null || n === undefined || isNaN(n)) ? '-' : String(round2(n)).replace('.', ','); }
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function fmtDateId(iso) {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${Number(m[3])} ${MONTHS_ID[Number(m[2]) - 1]} ${m[1]}` : iso;
}
function fileSafe(s) { return String(s).replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, ''); }
function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ---------- ikon (gaya garis, 24px) ----------
const ICONS = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  refresh: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
  printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  settings: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  menu: '<path d="M4 12h16"/><path d="M4 6h16"/><path d="M4 18h16"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  sheet: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13h2"/><path d="M14 13h2"/><path d="M8 17h2"/><path d="M14 17h2"/>',
  doc: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/><line x1="10" x2="8" y1="9" y2="9"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  clip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  warn: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  phone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
  offline: '<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',
  clipcheck: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  list: '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  tick: '<path d="M20 6 9 17l-5-5"/>',
  cross: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'
};
function ic(name, size, cls) {
  return `<svg class="ic${cls ? ' ' + cls : ''}" width="${size || 18}" height="${size || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

// ---------- IndexedDB untuk lampiran (foto/PDF) ----------
const FileDB = {
  _db: null, _mem: new Map(), _broken: false,
  open() {
    if (this._db) return Promise.resolve(this._db);
    if (this._broken || !window.indexedDB) { this._broken = true; return Promise.resolve(null); }
    return new Promise(res => {
      let req;
      try { req = indexedDB.open('analisis_pas_pts_files', 1); } catch (e) { this._broken = true; return res(null); }
      req.onupgradeneeded = () => { req.result.createObjectStore('files', { keyPath: 'id' }); };
      req.onsuccess = () => { this._db = req.result; res(this._db); };
      req.onerror = () => { this._broken = true; res(null); };
      req.onblocked = () => { this._broken = true; res(null); };
    });
  },
  async put(rec) {
    const db = await this.open();
    if (!db) { this._mem.set(rec.id, rec); return true; }
    return new Promise(res => {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put(rec);
      tx.oncomplete = () => res(true);
      tx.onerror = tx.onabort = () => { this._mem.set(rec.id, rec); res(false); };
    });
  },
  async get(id) {
    if (this._mem.has(id)) return this._mem.get(id);
    const db = await this.open();
    if (!db) return null;
    return new Promise(res => {
      const rq = db.transaction('files').objectStore('files').get(id);
      rq.onsuccess = () => res(rq.result || null);
      rq.onerror = () => res(null);
    });
  },
  async del(id) {
    this._mem.delete(id);
    const db = await this.open();
    if (!db) return;
    return new Promise(res => {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').delete(id);
      tx.oncomplete = tx.onerror = tx.onabort = () => res();
    });
  }
};

// ---------- state ----------
function defaultPeriod() {
  const d = new Date(), y = d.getFullYear(), m = d.getMonth() + 1;
  return m >= 7 ? { semester: 'Ganjil', year: `${y}/${y + 1}` } : { semester: 'Genap', year: `${y - 1}/${y}` };
}
const DEFAULT_SUBJECTS = [
  { id: 'bind', name: 'Bahasa Indonesia', short: 'B.Ind', kktp: 65, pas: { pg: 30, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 }, pts: { pg: 20, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 } },
  { id: 'pancasila', name: 'Pendidikan Pancasila', short: 'Pancasila', kktp: 65, pas: { pg: 30, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 }, pts: { pg: 20, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 } },
  { id: 'mtk', name: 'Matematika', short: 'MTK', kktp: 60, pas: { pg: 25, pgW: 1, isian: 5, isianW: 2, uraian: 5, uraianW: 3 }, pts: { pg: 20, pgW: 1, isian: 5, isianW: 2, uraian: 5, uraianW: 3 } },
  { id: 'ipas', name: 'IPAS', short: 'IPAS', kktp: 62, pas: { pg: 30, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 }, pts: { pg: 20, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 } },
  { id: 'lampung', name: 'Bahasa Lampung', short: 'B.Lampung', kktp: 65, pas: { pg: 30, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 }, pts: { pg: 20, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 } },
  { id: 'pak', name: 'PAK', short: 'PAK', kktp: 70, pas: { pg: 30, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 }, pts: { pg: 20, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 } },
  { id: 'tari', name: 'Seni Tari', short: 'Seni Tari', kktp: 65, pas: { pg: 30, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 }, pts: { pg: 20, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 } },
  { id: 'rupa', name: 'Seni Rupa', short: 'Seni Rupa', kktp: 65, pas: { pg: 30, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 }, pts: { pg: 20, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 } },
  { id: 'bing', name: 'Bahasa Inggris', short: 'B.Inggris', kktp: 65, pas: { pg: 30, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 }, pts: { pg: 20, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 } }
];
const DEFAULT_STUDENTS = [
  'ADELLIA', 'AFZAHDAN AXELO PRADANA', 'Alfiza Anggun Triana', 'ALLENA ARIHANA', 'ALYA PUTRI CAHYANI', 'AQILLA ANINDYA SAFITRI',
  'ASYIFA DEWI PRATIWI', 'CHANDRA ARDIANSYAH', 'CHANIYA ZAHRA AZIFA', 'DAFFA AL RIDWAN', 'DAYU WIDHIYANSAH', 'DEWI ANJANI',
  'DILLA AZZAHRA', 'ERVIKO MS HERWINSYAH', 'FATHU ROHMAN', 'FEBITRI LEMBAYUNG', 'INTAN MAHARANI', 'M.AL FERDIAN PRATAMA',
  'NADIA VANESYA SAPUTRI', 'NAYLA ARKANA', 'RAFFI AINUN RAHMAN', 'RAIHAN APRIYANDA SAPUTRA', 'REFANO ARGA PRATAMA',
  'REPAN SETIAWAN', 'REYHAN AL-FAQIH', 'SITI NURBAITI', 'SYAFIA AGUSTIN', 'YAHYA RAMA DHANI', 'ZAHRA SISIL MAULIDYA'
];

function createDefaultState() {
  const p = defaultPeriod();
  const now = new Date();
  return {
    v: SCHEMA,
    examType: 'PAS',
    semester: p.semester,
    activeTab: 'dashboard',
    inputView: 'card',
    activeSubjectId: 'bind',
    activeStudentIdx: 0,
    school: {
      name: 'SD NEGERI 2 BULUSARI', className: 'V (Lima)', year: p.year,
      placeDate: `Tulung Kakan, ${MONTHS_ID[now.getMonth()]} ${now.getFullYear()}`,
      teacher: 'SUHENDRI, S.Pd.', teacherNip: 'NIP. 19850410 201410 1 001',
      principal: 'ENI SETIANINGSIH, S.Pd., M.Pd.', principalNip: 'NIP. 19920617 201903 2 005'
    },
    students: DEFAULT_STUDENTS.map((name, i) => ({ id: 's_' + (i + 1), name })),
    subjects: JSON.parse(JSON.stringify(DEFAULT_SUBJECTS)),
    scores: {},      // scores[PAS_Ganjil][subId][stId] = {pg:[1|0|null], isian:[n|null], uraian:[n|null]}
    kisiKisi: {},    // kisiKisi[ek][subId][qKey] = {materi,tp,soal,kunci}
    remedial: {},    // remedial[ek][subId][stId] = {method,score,enrichMethod,enrichNote}
    docsMeta: {},    // docsMeta[ek][subId] = {files:[], kisiMedia:[], soalMedia:[], pengayaanTopic, remDate, remRule}
    settings: { theme: 'auto', klasikalMin: 50, lastBackupAt: null }
  };
}

function normCfg(c, def) {
  c = c && typeof c === 'object' ? c : {};
  const n = (v, d, lo, hi) => { v = Math.round(Number(v)); return isNaN(v) ? d : clamp(v, lo, hi); };
  return {
    pg: n(c.pg, def.pg, 0, 100), pgW: n(c.pgW, def.pgW, 1, 10),
    isian: n(c.isian, def.isian, 0, 50), isianW: n(c.isianW, def.isianW, 1, 10),
    uraian: n(c.uraian, def.uraian, 0, 30), uraianW: n(c.uraianW, def.uraianW, 1, 20)
  };
}

function normalizeState(raw) {
  const d = createDefaultState();
  if (!raw || typeof raw !== 'object') return d;
  const oldV = Number(raw.v) || 1;
  const s = d;
  s.examType = raw.examType === 'PTS' ? 'PTS' : 'PAS';
  s.semester = raw.semester === 'Ganjil' || raw.semester === 'Genap' ? raw.semester : d.semester;
  s.activeTab = TABS.includes(raw.activeTab) ? raw.activeTab : 'dashboard';
  s.inputView = raw.inputView === 'table' ? 'table' : 'card';
  if (raw.school && typeof raw.school === 'object') {
    Object.keys(d.school).forEach(k => { if (typeof raw.school[k] === 'string') s.school[k] = raw.school[k]; });
  }
  // siswa
  if (Array.isArray(raw.students)) {
    const seen = new Set();
    s.students = [];
    raw.students.forEach(x => {
      if (!x || typeof x.name !== 'string' || !x.name.trim()) return;
      let id = typeof x.id === 'string' && x.id ? x.id : uid('s');
      while (seen.has(id)) id = uid('s');
      seen.add(id);
      s.students.push({ id, name: x.name.trim() });
    });
  }
  // mapel
  if (Array.isArray(raw.subjects)) {
    const seen = new Set();
    const list = [];
    raw.subjects.forEach(x => {
      if (!x || typeof x !== 'object' || x.id === 'coding') return;
      let id = typeof x.id === 'string' && x.id ? x.id : uid('m');
      while (seen.has(id)) id = uid('m');
      seen.add(id);
      const def = DEFAULT_SUBJECTS.find(z => z.id === id) || DEFAULT_SUBJECTS[0];
      const kk = Number(x.kktp);
      list.push({
        id, name: String(x.name || def.name), short: String(x.short || x.name || def.short).slice(0, 14),
        kktp: isNaN(kk) ? 65 : clamp(Math.round(kk), 0, 100),
        pas: normCfg(x.pas, def.pas), pts: normCfg(x.pts, def.pts)
      });
    });
    if (list.length) s.subjects = list;
  }
  ['scores', 'kisiKisi', 'remedial', 'docsMeta'].forEach(k => { s[k] = raw[k] && typeof raw[k] === 'object' ? raw[k] : {}; });
  // migrasi v1 → v2: PG disimpan sebagai tanda benar(1)/salah(0)
  Object.keys(s.scores).forEach(ek => {
    const byS = s.scores[ek];
    if (!byS || typeof byS !== 'object') { delete s.scores[ek]; return; }
    Object.keys(byS).forEach(subId => {
      const byStu = byS[subId];
      if (!byStu || typeof byStu !== 'object') { delete byS[subId]; return; }
      Object.keys(byStu).forEach(stId => {
        const r = byStu[stId];
        if (!r || typeof r !== 'object') { delete byStu[stId]; return; }
        const fix = (arr, isPg) => (Array.isArray(arr) ? arr : []).map(v => {
          if (v === null || v === undefined || v === '') return null;
          const n = Number(v);
          if (isNaN(n)) return null;
          return isPg ? (n > 0 ? 1 : 0) : Math.max(0, n);
        });
        byStu[stId] = { pg: fix(r.pg, true), isian: fix(r.isian, false), uraian: fix(r.uraian, false) };
      });
    });
  });
  if (raw.settings && typeof raw.settings === 'object') {
    s.settings = Object.assign({}, d.settings, raw.settings);
    s.settings.klasikalMin = clamp(Number(s.settings.klasikalMin) || 50, 1, 100);
  }
  s.activeSubjectId = s.subjects.some(x => x.id === raw.activeSubjectId) ? raw.activeSubjectId : s.subjects[0].id;
  s.activeStudentIdx = clamp(Math.round(Number(raw.activeStudentIdx)) || 0, 0, Math.max(0, s.students.length - 1));
  s.v = SCHEMA;
  void oldV;
  return s;
}

let state = loadState();
const ui = {
  q: { table: '', rekap: '' },
  selected: new Set(),
  kisiOpen: false,
  weakOnly: false,
  savedAt: null,
  saveError: false,
  installPrompt: null
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.students) && Array.isArray(parsed.subjects)) {
        if ((Number(parsed.v) || 1) < SCHEMA) {
          try { if (!localStorage.getItem(PRE_MIGRATE_KEY) && raw.length < 2000000) localStorage.setItem(PRE_MIGRATE_KEY, raw); } catch (e) { /* abaikan */ }
        }
        return normalizeState(parsed);
      }
    }
  } catch (e) { /* data rusak → mulai baru */ }
  return createDefaultState();
}

let _saveTimer = null;
function saveState(immediate) {
  if (immediate) { clearTimeout(_saveTimer); flushState(); return; }
  clearTimeout(_saveTimer);
  _saveTimer = setTimeout(flushState, 300);
}
function flushState() {
  clearTimeout(_saveTimer);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    ui.savedAt = Date.now();
    if (ui.saveError) { ui.saveError = false; }
  } catch (e) {
    if (!ui.saveError && typeof toast === 'function') toast('Penyimpanan browser penuh atau diblokir. Unduh cadangan (.json) sekarang agar data tidak hilang.', 'error', 8000);
    ui.saveError = true;
  }
  if (typeof updateSaveIndicator === 'function') updateSaveIndicator();
}
window.addEventListener('pagehide', flushState);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushState(); });

// ---------- akses data ----------
const EK = () => state.examType + '_' + state.semester;
const examLabel = (t) => (t || state.examType) === 'PAS' ? 'Penilaian Akhir Semester (PAS)' : 'Penilaian Tengah Semester (PTS)';
function getSubject(id) { return state.subjects.find(s => s.id === (id || state.activeSubjectId)) || state.subjects[0]; }
function cfgOf(sub) { return state.examType === 'PAS' ? sub.pas : sub.pts; }
function maxScore(cfg) { return cfg.pg * cfg.pgW + cfg.isian * cfg.isianW + cfg.uraian * cfg.uraianW; }
const EMPTY_REC = Object.freeze({ pg: [], isian: [], uraian: [] });
function getRec(subId, stId) {
  const sc = state.scores[EK()];
  return (sc && sc[subId] && sc[subId][stId]) || EMPTY_REC;
}
function ensureRec(subId, stId) {
  const ek = EK();
  if (!state.scores[ek]) state.scores[ek] = {};
  if (!state.scores[ek][subId]) state.scores[ek][subId] = {};
  if (!state.scores[ek][subId][stId]) state.scores[ek][subId][stId] = { pg: [], isian: [], uraian: [] };
  return state.scores[ek][subId][stId];
}
const isSet = v => v !== null && v !== undefined;

/** Hitung hasil satu siswa. nilai dibulatkan 1 desimal — dipakai sama persis untuk tampilan & status tuntas. */
function calc(sub, stId) {
  const cfg = cfgOf(sub), rec = getRec(sub.id, stId);
  let filled = false, pgSum = 0, isianSum = 0, uraianSum = 0;
  for (let i = 0; i < cfg.pg; i++) { const v = rec.pg[i]; if (isSet(v)) { filled = true; if (v) pgSum += cfg.pgW; } }
  for (let i = 0; i < cfg.isian; i++) { const v = rec.isian[i]; if (isSet(v)) { filled = true; isianSum += clamp(Number(v) || 0, 0, cfg.isianW); } }
  for (let i = 0; i < cfg.uraian; i++) { const v = rec.uraian[i]; if (isSet(v)) { filled = true; uraianSum += clamp(Number(v) || 0, 0, cfg.uraianW); } }
  const total = pgSum + isianSum + uraianSum, max = maxScore(cfg);
  const nilai = max > 0 ? round1(total / max * 100) : 0;
  return { filled, pgSum, isianSum, uraianSum, total, max, nilai, tuntas: filled && nilai >= sub.kktp };
}
function itemScore(rec, cfg, type, i) {
  if (type === 'pg') return rec.pg[i] ? cfg.pgW : 0;
  const v = rec[type][i];
  return clamp(Number(v) || 0, 0, type === 'isian' ? cfg.isianW : cfg.uraianW);
}
function graded(sub) {
  return state.students.map(st => ({ st, res: calc(sub, st.id) })).filter(x => x.res.filled);
}
function filledCount(sub) { return graded(sub).length; }
function buildQuestions(cfg) {
  const l = [];
  for (let i = 0; i < cfg.pg; i++) l.push({ key: 'pg_' + i, type: 'pg', idx: i, label: 'PG ' + (i + 1), max: cfg.pgW });
  for (let i = 0; i < cfg.isian; i++) l.push({ key: 'isian_' + i, type: 'isian', idx: i, label: 'Isian ' + (i + 1), max: cfg.isianW });
  for (let i = 0; i < cfg.uraian; i++) l.push({ key: 'uraian_' + i, type: 'uraian', idx: i, label: 'Uraian ' + (i + 1), max: cfg.uraianW });
  return l;
}

/** Analisis butir: tingkat kesukaran (P) dan daya pembeda (D, kelompok atas–bawah 27%). */
function analyzeItems(sub) {
  const cfg = cfgOf(sub), list = graded(sub), n = list.length;
  const qs = buildQuestions(cfg);
  const sorted = list.slice().sort((a, b) => b.res.total - a.res.total);
  const k = n >= 10 ? Math.max(2, Math.round(n * 0.27)) : 0;
  const upper = sorted.slice(0, k), lower = sorted.slice(n - k);
  const items = qs.map(q => {
    const sc = x => itemScore(getRec(sub.id, x.st.id), cfg, q.type, q.idx);
    const mean = n ? avg(list.map(sc)) : null;
    const P = n && q.max ? mean / q.max : null;
    let D = null;
    if (k && q.max) D = (avg(upper.map(sc)) - avg(lower.map(sc))) / q.max;
    const level = P === null ? null : P < 0.3 ? 'sukar' : P <= 0.7 ? 'sedang' : 'mudah';
    const dLevel = D === null ? null : D >= 0.4 ? 'sangat baik' : D >= 0.3 ? 'baik' : D >= 0.2 ? 'cukup' : 'rendah';
    let note = 'Baik', flag = false;
    if (P === null) note = '-';
    else if (D !== null && D < 0) { note = 'Daya pembeda negatif: periksa kunci/redaksi soal'; flag = true; }
    else if (P < 0.3 && D !== null && D >= 0.2) { note = 'Sukar tapi membedakan: bahas ulang materinya'; flag = true; }
    else if (P < 0.3) { note = 'Sukar: bahas ulang materi, cek redaksi soal'; flag = true; }
    else if (D !== null && D < 0.2) { note = 'Daya pembeda rendah: tinjau kembali soal'; flag = true; }
    else if (P > 0.85) { note = 'Sangat mudah'; }
    return Object.assign({}, q, { mean, P, D, level, dLevel, pct: P === null ? null : Math.round(P * 100), note, flag });
  });
  return { n, k, items };
}

// ---------- ranking ----------
function studentTotals() {
  const stats = state.students.map(st => {
    const per = {};
    let sum = 0, cnt = 0, below = 0;
    state.subjects.forEach(sub => {
      const r = calc(sub, st.id);
      per[sub.id] = r;
      if (r.filled) { sum += r.nilai; cnt++; if (!r.tuntas) below++; }
    });
    return { st, per, sum: round1(sum), cnt, rata: cnt ? round1(sum / cnt) : null, below };
  });
  const ranked = stats.filter(x => x.cnt > 0).sort((a, b) => b.rata - a.rata || b.sum - a.sum);
  ranked.forEach((x, i) => { x.rank = i > 0 && ranked[i - 1].rata === x.rata && ranked[i - 1].sum === x.sum ? ranked[i - 1].rank : i + 1; });
  return stats;
}

// ---------- remedial / dokumen ----------
const REM_METHODS = ['Bimbingan Individu', 'Pembelajaran Ulang', 'Tutor Sebaya', 'Tugas Terstruktur', 'Analisis Kesalahan Mandiri'];
const ENR_METHODS = ['Soal Tantangan HOTS', 'Tutor Sebaya', 'Proyek Mini / Eksplorasi', 'Membaca & Resume Mandiri'];
const REM_RULES = { kktp: 'Maksimal sebatas KKTP', avg: 'Rata-rata nilai awal & remedial', actual: 'Nilai tertinggi (awal atau remedial)' };
function getKisi(subId) { const k = state.kisiKisi[EK()]; return (k && k[subId]) || {}; }
function setKisi(subId, key, patch) {
  const ek = EK();
  if (!state.kisiKisi[ek]) state.kisiKisi[ek] = {};
  if (!state.kisiKisi[ek][subId]) state.kisiKisi[ek][subId] = {};
  const m = state.kisiKisi[ek][subId];
  m[key] = Object.assign({ materi: '', tp: '', soal: '', kunci: '' }, m[key], patch);
}
function getRem(subId, stId) {
  const r = state.remedial[EK()];
  return Object.assign({ method: REM_METHODS[0], score: null, enrichMethod: ENR_METHODS[0], enrichNote: '' }, r && r[subId] && r[subId][stId]);
}
function setRem(subId, stId, patch) {
  const ek = EK();
  if (!state.remedial[ek]) state.remedial[ek] = {};
  if (!state.remedial[ek][subId]) state.remedial[ek][subId] = {};
  state.remedial[ek][subId][stId] = Object.assign(getRem(subId, stId), patch);
}
function getDocs(subId) {
  const d = state.docsMeta[EK()];
  return Object.assign({ files: [], kisiMedia: [], soalMedia: [], pengayaanTopic: '', remDate: '', remRule: 'kktp' }, d && d[subId]);
}
function ensureDocs(subId) {
  const ek = EK();
  if (!state.docsMeta[ek]) state.docsMeta[ek] = {};
  state.docsMeta[ek][subId] = getDocs(subId);
  return state.docsMeta[ek][subId];
}
function finalRemedial(orig, remScore, kktp, rule) {
  if (remScore === null || remScore === '' || remScore === undefined || isNaN(Number(remScore))) return orig;
  const rs = Number(remScore);
  if (rule === 'avg') return round1((orig + rs) / 2);
  if (rule === 'actual') return Math.max(orig, rs);
  return rs >= kktp ? kktp : Math.max(orig, rs);
}
/** Daftar butir yang belum penuh bagi seorang siswa. */
function wrongItems(sub, stId) {
  const cfg = cfgOf(sub), rec = getRec(sub.id, stId);
  return buildQuestions(cfg).filter(q => itemScore(rec, cfg, q.type, q.idx) < q.max);
}
function remedialData(sub) {
  const g = graded(sub);
  const rem = g.filter(x => !x.res.tuntas).sort((a, b) => a.res.nilai - b.res.nilai);
  const eng = g.filter(x => x.res.tuntas).sort((a, b) => b.res.nilai - a.res.nilai);
  const pct = g.length ? Math.round(eng.length / g.length * 100) : null;
  return { g, rem, eng, klasikal: pct };
}

// ---------- hapus data terkait ----------
function purgeStudentData(ids) {
  const set = new Set(ids);
  [state.scores, state.remedial].forEach(root => {
    Object.keys(root).forEach(ek => Object.keys(root[ek] || {}).forEach(subId => {
      set.forEach(id => { if (root[ek][subId]) delete root[ek][subId][id]; });
    }));
  });
}
function collectMediaIds(docsRoot, subId) {
  const ids = [];
  Object.keys(docsRoot).forEach(ek => {
    Object.keys(docsRoot[ek] || {}).forEach(sid => {
      if (subId && sid !== subId) return;
      const d = docsRoot[ek][sid];
      [].concat(d.kisiMedia || [], d.soalMedia || [], d.files || []).forEach(m => { if (m && m.id) ids.push(m.id); });
    });
  });
  return ids;
}
