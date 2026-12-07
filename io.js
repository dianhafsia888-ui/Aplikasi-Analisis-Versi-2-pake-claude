'use strict';
/* =====================================================================
   io.js — ekspor Excel, cetak, cadangan/pulihkan, impor, lampiran, dialog pengaturan
   ===================================================================== */
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function saveXlsx(sheets, name) {
  download(new Blob([XL.build(sheets)], { type: XLSX_MIME }), name);
}
const sem = () => state.semester.toUpperCase();
function titleRows(title, sub) {
  const s = state.school;
  return [
    [{ v: title, s: 'title' }],
    [{ v: `${examLabel().toUpperCase()} SEMESTER ${sem()} — ${s.name}`, s: 'subtitle' }],
    [],
    ['', { v: `Kelas : ${s.className}`, s: 'default' }],
    ['', { v: `Mata pelajaran : ${sub ? sub.name : 'Semua mata pelajaran'}`, s: 'default' }],
    ['', { v: `Semester : ${state.semester} · Tahun ajaran ${s.year}${sub ? ` · KKTP ${sub.kktp}` : ''}`, s: 'default' }],
    []
  ];
}
function sigRows(lastCol) {
  const s = state.school, rc = Math.max(3, lastCol - 5);
  const r = (a, b) => { const row = []; row[1] = a; row[rc] = b; return row.map(x => x === undefined ? '' : x); };
  const rows = [[], r({ v: 'Mengetahui,', s: 'sig' }, { v: s.placeDate, s: 'sig' }), r({ v: 'Kepala Sekolah', s: 'sig' }, { v: 'Guru Kelas', s: 'sig' }), [], [], [],
    r({ v: s.principal, s: 'sigB' }, { v: s.teacher, s: 'sigB' }), r({ v: s.principalNip, s: 'sig' }, { v: s.teacherNip, s: 'sig' })];
  return { rows, rc };
}

function sheetJawaban(sub) {
  const cfg = cfgOf(sub), max = maxScore(cfg);
  const rows = titleRows('ANALISIS JAWABAN SISWA', sub);
  const nQ = cfg.pg + cfg.isian + cfg.uraian, lastCol = 2 + nQ + 2; // index kolom KETERANGAN
  const h = rows.length; // baris header 1 (0-based)
  const merges = [`A1:${XL.colName(Math.min(lastCol, 12))}1`];
  const h1 = [{ v: 'NO', s: 'th' }, { v: 'NAMA SISWA', s: 'thL' }], h2 = [{ v: '', s: 'th' }, { v: '', s: 'th' }];
  let c = 2;
  [['PILIHAN GANDA (skor ' + cfg.pgW + ')', cfg.pg], ['ISIAN (maks ' + cfg.isianW + ')', cfg.isian], ['URAIAN (maks ' + cfg.uraianW + ')', cfg.uraian]].forEach(([lab, n], gi) => {
    if (!n) return;
    for (let i = 0; i < n; i++) { h1.push({ v: i === 0 ? lab : '', s: 'th' }); h2.push({ v: i + 1, s: 'th' }); }
    if (n > 1) merges.push(`${XL.colName(c)}${h + 1}:${XL.colName(c + n - 1)}${h + 1}`);
    c += n; void gi;
  });
  h1.push({ v: 'SKOR', s: 'th' }, { v: 'NILAI', s: 'th' }, { v: 'KETERANGAN', s: 'th' });
  h2.push({ v: '', s: 'th' }, { v: '', s: 'th' }, { v: '', s: 'th' });
  [0, 1, lastCol - 2, lastCol - 1, lastCol].forEach(ci => merges.push(`${XL.colName(ci)}${h + 1}:${XL.colName(ci)}${h + 2}`));
  rows.push(h1, h2);
  const vals = [];
  state.students.forEach((st, i) => {
    const rec = getRec(sub.id, st.id), res = calc(sub, st.id);
    const r = [{ v: i + 1, s: 'tdc' }, { v: st.name, s: 'td' }];
    for (let k = 0; k < cfg.pg; k++) { const v = rec.pg[k]; r.push(isSet(v) ? { v: v ? cfg.pgW : 0, s: v ? 'tdc' : 'tdLow' } : { v: '', s: 'tdc' }); }
    ['isian', 'uraian'].forEach(t => { for (let k = 0; k < cfg[t]; k++) { const v = rec[t][k]; r.push(isSet(v) ? { v: Number(v), s: Number(v) === 0 ? 'tdLow' : 'tdc' } : { v: '', s: 'tdc' }); } });
    r.push({ v: res.filled ? res.total : '', s: 'tdc' });
    r.push({ v: res.filled ? res.nilai : '', s: res.filled ? (res.tuntas ? 'tdOk' : 'tdLow') : 'tdc' });
    r.push({ v: res.filled ? (res.tuntas ? 'Tuntas' : 'Belum tuntas') : '', s: 'tdc' });
    if (res.filled) vals.push(res.nilai);
    rows.push(r);
  });
  const sum = (label, v) => { const r = new Array(lastCol + 1).fill(''); r[0] = { v: label, s: 'sumL' }; for (let k = 1; k < lastCol - 1; k++) r[k] = { v: '', s: 'sumL' }; r[lastCol - 1] = { v: v, s: 'sumC' }; r[lastCol - 2] = { v: label === 'Nilai tertinggi' ? max : '', s: 'sumC' }; r[lastCol] = { v: '', s: 'sumC' }; merges.push(`A${rows.length + 1}:${XL.colName(lastCol - 3)}${rows.length + 1}`); rows.push(r); };
  rows.push([]);
  if (vals.length) {
    sum('Nilai tertinggi', Math.max(...vals)); sum('Nilai terendah', Math.min(...vals)); sum('Rata-rata', round1(avg(vals)));
    sum('Ketuntasan klasikal (%)', Math.round(vals.filter(v => v >= sub.kktp).length / vals.length * 100));
  }
  const sg = sigRows(lastCol), start = rows.length;
  sg.rows.forEach(r => rows.push(r));
  [1, 2, 6, 7].forEach(o => merges.push(`${XL.colName(sg.rc)}${start + o + 1}:${XL.colName(lastCol)}${start + o + 1}`));
  const cols = [5, 30]; for (let i = 0; i < nQ; i++) cols.push(5); cols.push(8, 8, 14);
  return { name: sub.short, rows, merges, cols, freeze: { row: h + 2, col: 2 }, landscape: true };
}
function sheetButir(sub) {
  const A = analyzeItems(sub), kisi = getKisi(sub.id);
  const rows = titleRows('ANALISIS BUTIR SOAL', sub);
  rows.push(['No', 'Butir', 'Skor maks', 'Rata-rata skor', 'Ketercapaian (%)', 'Kesukaran (P)', 'Kategori P', 'Daya pembeda (D)', 'Kategori D', 'Catatan', 'Materi / TP'].map((v, i) => ({ v, s: i === 9 || i === 10 ? 'thL' : 'th' })));
  A.items.forEach((q, i) => rows.push([{ v: i + 1, s: 'tdc' }, { v: q.label, s: 'td' }, { v: q.max, s: 'tdc' }, { v: q.mean === null ? '' : round2(q.mean), s: 'tdc' }, { v: q.pct === null ? '' : q.pct, s: q.flag ? 'tdLow' : 'tdc' }, { v: q.P === null ? '' : round2(q.P), s: 'tdc' }, { v: q.level || '', s: 'tdc' }, { v: q.D === null ? '' : round2(q.D), s: 'tdc' }, { v: q.dLevel || '', s: 'tdc' }, { v: q.note, s: 'wrap' }, { v: (kisi[q.key] && (kisi[q.key].materi || kisi[q.key].tp)) || '', s: 'wrap' }]));
  return { name: 'Analisis Butir', rows, merges: ['A1:K1'], cols: [5, 14, 10, 14, 16, 14, 12, 16, 13, 44, 34], freeze: { row: 8, col: 2 }, landscape: true };
}
function sheetRekap() {
  const rows = titleRows('REKAP NILAI SISWA', null);
  const hdr = ['No', 'Nama siswa'].concat(state.subjects.map(s => `${s.short} (KKTP ${s.kktp})`), ['Jumlah', 'Rata-rata', 'Mapel < KKTP', 'Peringkat']);
  rows.push(hdr.map((v, i) => ({ v, s: i === 1 ? 'thL' : 'th' })));
  const stats = studentTotals();
  stats.forEach((x, i) => {
    const r = [{ v: i + 1, s: 'tdc' }, { v: x.st.name, s: 'td' }];
    state.subjects.forEach(s => { const p = x.per[s.id]; r.push({ v: p.filled ? p.nilai : '', s: p.filled ? (p.tuntas ? 'tdc' : 'tdLow') : 'tdc' }); });
    r.push({ v: x.cnt ? x.sum : '', s: 'tdcB' }, { v: x.cnt ? x.rata : '', s: 'tdcB' }, { v: x.cnt ? x.below : '', s: 'tdc' }, { v: x.rank || '', s: 'tdcB' });
    rows.push(r);
  });
  const foot = (label, fn) => { const r = [{ v: label, s: 'sumL' }, { v: '', s: 'sumL' }]; state.subjects.forEach(s => { const v = stats.map(x => x.per[s.id]).filter(p => p.filled); r.push({ v: v.length ? fn(v) : '', s: 'sumC' }); }); r.push({ v: '', s: 'sumC' }, { v: '', s: 'sumC' }, { v: '', s: 'sumC' }, { v: '', s: 'sumC' }); return r; };
  rows.push([]);
  rows.push(foot('Rata-rata', v => round1(avg(v.map(p => p.nilai)))), foot('Tertinggi', v => Math.max(...v.map(p => p.nilai))), foot('Terendah', v => Math.min(...v.map(p => p.nilai))), foot('Ketuntasan (%)', v => Math.round(v.filter(p => p.tuntas).length / v.length * 100)));
  const cols = [5, 30]; state.subjects.forEach(() => cols.push(12)); cols.push(10, 10, 12, 11);
  return { name: 'Rekap Nilai', rows, merges: [`A1:${XL.colName(Math.min(cols.length - 1, 10))}1`], cols, freeze: { row: 8, col: 2 }, landscape: true };
}
function sheetsRemedial(sub) {
  const rd = remedialData(sub), kisi = getKisi(sub.id), docs = getDocs(sub.id), rule = docs.remRule;
  const r1 = titleRows('DAFTAR SISWA REMEDIAL', sub);
  if (docs.remDate) r1.splice(6, 0, ['', { v: `Tanggal pelaksanaan : ${fmtDateId(docs.remDate)}`, s: 'default' }]);
  r1.push(['No', 'Nama siswa', 'Nilai awal', 'Butir salah', 'Materi remedial', 'Bentuk remedial', 'Nilai remedial', 'Nilai akhir', 'Keterangan'].map((v, i) => ({ v, s: i === 1 || i === 3 || i === 4 || i === 5 ? 'thL' : 'th' })));
  rd.rem.forEach((it, i) => {
    const wrong = wrongItems(sub, it.st.id), mats = new Set();
    wrong.forEach(q => { const e = kisi[q.key]; if (e && (e.materi || e.tp)) mats.add(e.materi || e.tp); });
    const r = getRem(sub.id, it.st.id), rs = isSet(r.score) && r.score !== '' ? Number(r.score) : null, fin = finalRemedial(it.res.nilai, rs, sub.kktp, rule);
    r1.push([{ v: i + 1, s: 'tdc' }, { v: it.st.name, s: 'td' }, { v: it.res.nilai, s: 'tdLow' }, { v: wrong.map(q => q.label).join(', '), s: 'wrap' }, { v: Array.from(mats).join('; '), s: 'wrap' }, { v: r.method, s: 'td' }, { v: rs === null ? '' : rs, s: 'tdc' }, { v: fin, s: fin >= sub.kktp ? 'tdOk' : 'tdLow' }, { v: rs === null ? 'Belum remedial' : (fin >= sub.kktp ? 'Tuntas' : 'Belum tuntas'), s: 'tdc' }]);
  });
  if (!rd.rem.length) r1.push([{ v: '', s: 'td' }, { v: 'Tidak ada siswa remedial', s: 'td' }]);
  const r2 = titleRows('DAFTAR SISWA PENGAYAAN', sub);
  r2.push(['No', 'Nama siswa', 'Nilai', 'Predikat', 'Bentuk pengayaan', 'Materi / catatan'].map((v, i) => ({ v, s: i === 1 || i >= 4 ? 'thL' : 'th' })));
  rd.eng.forEach((it, i) => { const r = getRem(sub.id, it.st.id); r2.push([{ v: i + 1, s: 'tdc' }, { v: it.st.name, s: 'td' }, { v: it.res.nilai, s: 'tdOk' }, { v: it.res.nilai >= 85 ? 'Sangat baik' : 'Baik', s: 'tdc' }, { v: r.enrichMethod, s: 'td' }, { v: r.enrichNote || docs.pengayaanTopic || '', s: 'wrap' }]); });
  return [
    { name: 'Remedial', rows: r1, merges: ['A1:I1'], cols: [5, 30, 11, 26, 36, 24, 14, 12, 16], freeze: { row: r1.length - rd.rem.length - (rd.rem.length ? 0 : 1), col: 2 }, landscape: true },
    { name: 'Pengayaan', rows: r2, merges: ['A1:F1'], cols: [5, 30, 10, 14, 26, 40], landscape: true }
  ];
}
function exportAll() {
  if (!state.students.length) { toast('Belum ada siswa untuk diekspor', 'error'); return; }
  const sheets = state.subjects.map(sheetJawaban).concat([sheetRekap()]);
  saveXlsx(sheets, `Analisis_${state.examType}_${state.semester}_${fileSafe(state.school.className)}.xlsx`);
  toast('File Excel berhasil dibuat');
}
function exportSingle(id) {
  const sub = getSubject(id);
  saveXlsx([sheetJawaban(sub), sheetButir(sub)], `Analisis_${fileSafe(sub.short)}_${state.examType}_${state.semester}.xlsx`);
  toast(`Excel ${sub.short} berhasil dibuat`);
}
function exportRemedial(id) {
  const sub = getSubject(id);
  saveXlsx(sheetsRemedial(sub), `Remedial_Pengayaan_${fileSafe(sub.short)}_${state.examType}_${state.semester}.xlsx`);
  toast('Excel remedial & pengayaan berhasil dibuat');
}

// ---------- cetak ----------
function ptable(head, body, cls) {
  return `<table class="ptbl ${cls || ''}"><thead>${head}</thead><tbody>${body}</tbody></table>`;
}
function printDoc(scope, subId, showSig, showSum) {
  const sub = getSubject(subId), cfg = cfgOf(sub), s = state.school;
  let body = '', landscape = false, heading = '', subhead = sub.name;
  const stu = state.students;
  const sumRows = (vals, cols, valCols) => {
    if (!showSum || !vals.length) return '';
    const r = (l, v) => `<tr class="sum"><td colspan="${cols}" class="r">${l}</td><td colspan="${valCols}" class="c"><b>${v}</b></td></tr>`;
    return r('Nilai tertinggi', fmt(Math.max(...vals))) + r('Nilai terendah', fmt(Math.min(...vals))) + r('Rata-rata', fmt(avg(vals))) + r('Ketuntasan klasikal', Math.round(vals.filter(v => v >= sub.kktp).length / vals.length * 100) + '%');
  };
  if (scope === 'mapel') {
    heading = 'DAFTAR NILAI ' + examLabel().toUpperCase();
    const vals = [];
    const rows = stu.map((st, i) => { const r = calc(sub, st.id); if (r.filled) vals.push(r.nilai); return `<tr><td class="c">${i + 1}</td><td>${esc(st.name)}</td><td class="c">${r.filled ? r.pgSum : '-'}</td><td class="c">${r.filled ? r.isianSum : '-'}</td><td class="c">${r.filled ? r.uraianSum : '-'}</td><td class="c">${r.filled ? r.total : '-'}</td><td class="c"><b>${r.filled ? fmt(r.nilai) : '-'}</b></td><td class="c ${r.filled && !r.tuntas ? 'neg' : ''}">${!r.filled ? '-' : r.tuntas ? 'Tuntas' : 'Belum tuntas'}</td></tr>`; }).join('');
    body = ptable(`<tr><th>No</th><th>Nama siswa</th><th>PG<br><small>maks ${cfg.pg * cfg.pgW}</small></th><th>Isian<br><small>maks ${cfg.isian * cfg.isianW}</small></th><th>Uraian<br><small>maks ${cfg.uraian * cfg.uraianW}</small></th><th>Skor<br><small>maks ${maxScore(cfg)}</small></th><th>Nilai</th><th>Keterangan</th></tr>`, rows + sumRows(vals, 6, 2));
  } else if (scope === 'matriks') {
    landscape = true; heading = 'MATRIKS JAWABAN SISWA PER BUTIR';
    let h1 = `<tr><th rowspan="2">No</th><th rowspan="2" class="nm">Nama siswa</th>`, h2 = '<tr>';
    [['PG', cfg.pg, ''], ['Isian', cfg.isian, 'I'], ['Uraian', cfg.uraian, 'U']].forEach(([l, n, p]) => { if (n) { h1 += `<th colspan="${n}">${l}</th>`; for (let i = 1; i <= n; i++) h2 += `<th class="q">${p}${i}</th>`; } });
    h1 += '<th rowspan="2">Skor</th><th rowspan="2">Nilai</th></tr>'; h2 += '</tr>';
    const vals = [];
    const rows = stu.map((st, i) => {
      const rec = getRec(sub.id, st.id), r = calc(sub, st.id); if (r.filled) vals.push(r.nilai);
      let c = `<tr><td class="c">${i + 1}</td><td class="nm">${esc(st.name)}</td>`;
      for (let k = 0; k < cfg.pg; k++) { const v = rec.pg[k]; c += `<td class="c q ${v === 0 ? 'neg' : ''}">${isSet(v) ? (v ? cfg.pgW : 0) : ''}</td>`; }
      ['isian', 'uraian'].forEach(t => { for (let k = 0; k < cfg[t]; k++) { const v = rec[t][k]; c += `<td class="c q ${isSet(v) && Number(v) === 0 ? 'neg' : ''}">${isSet(v) ? v : ''}</td>`; } });
      return c + `<td class="c">${r.filled ? r.total : '-'}</td><td class="c"><b>${r.filled ? fmt(r.nilai) : '-'}</b></td></tr>`;
    }).join('');
    body = ptable(h1 + h2, rows + sumRows(vals, 2 + cfg.pg + cfg.isian + cfg.uraian + 1, 1), 'dense');
  } else if (scope === 'butir') {
    heading = 'ANALISIS BUTIR SOAL';
    const A = analyzeItems(sub), kisi = getKisi(sub.id);
    body = `<p class="pnote">Jumlah siswa dinilai: ${A.n}${A.k ? '' : ' (daya pembeda dihitung mulai 10 siswa)'}.</p>` + ptable('<tr><th>Butir</th><th>Rata-rata</th><th>Ketercapaian</th><th>P</th><th>Kategori</th><th>D</th><th>Kategori</th><th>Catatan / materi</th></tr>',
      A.items.map(q => { const mt = kisi[q.key] && (kisi[q.key].materi || kisi[q.key].tp); return `<tr class="${q.flag ? 'flag' : ''}"><td>${q.label}</td><td class="c">${fmt2(q.mean)}/${q.max}</td><td class="c">${q.pct === null ? '-' : q.pct + '%'}</td><td class="c">${fmt2(q.P)}</td><td class="c">${q.level || '-'}</td><td class="c">${q.D === null ? '-' : fmt2(q.D)}</td><td class="c">${q.dLevel || '-'}</td><td>${esc(q.note)}${mt ? `<br><small>${esc(mt)}</small>` : ''}</td></tr>`; }).join(''));
  } else if (scope === 'rekap') {
    landscape = true; heading = 'REKAP NILAI SEMUA MATA PELAJARAN'; subhead = 'Semua mata pelajaran';
    const stats = studentTotals();
    const head = `<tr><th>No</th><th class="nm">Nama siswa</th>${state.subjects.map(m => `<th>${esc(m.short)}<br><small>KKTP ${m.kktp}</small></th>`).join('')}<th>Jumlah</th><th>Rata-rata</th><th>Peringkat</th></tr>`;
    const rows = stats.map((x, i) => `<tr><td class="c">${i + 1}</td><td class="nm">${esc(x.st.name)}</td>${state.subjects.map(m => { const p = x.per[m.id]; return `<td class="c ${p.filled && !p.tuntas ? 'neg' : ''}">${p.filled ? fmt(p.nilai) : '-'}</td>`; }).join('')}<td class="c"><b>${x.cnt ? fmt(x.sum) : '-'}</b></td><td class="c"><b>${x.cnt ? fmt(x.rata) : '-'}</b></td><td class="c">${x.rank || '-'}</td></tr>`).join('');
    const foot = showSum ? `<tr class="sum"><td colspan="2" class="r">Rata-rata mapel</td>${state.subjects.map(m => { const v = stats.map(x => x.per[m.id]).filter(p => p.filled); return `<td class="c"><b>${v.length ? fmt(avg(v.map(p => p.nilai))) : '-'}</b></td>`; }).join('')}<td colspan="3"></td></tr>` : '';
    body = ptable(head, rows + foot, 'dense');
  } else {
    heading = 'PROGRAM REMEDIAL DAN PENGAYAAN';
    const rd = remedialData(sub), kisi = getKisi(sub.id), docs = getDocs(sub.id);
    const rem = rd.rem.map((it, i) => {
      const wrong = wrongItems(sub, it.st.id), mats = new Set(); wrong.forEach(q => { const e = kisi[q.key]; if (e && (e.materi || e.tp)) mats.add(e.materi || e.tp); });
      const r = getRem(sub.id, it.st.id), rs = isSet(r.score) && r.score !== '' ? Number(r.score) : null, fin = finalRemedial(it.res.nilai, rs, sub.kktp, docs.remRule);
      return `<tr><td class="c">${i + 1}</td><td>${esc(it.st.name)}</td><td class="c">${fmt(it.res.nilai)}</td><td>${esc(wrong.map(q => q.label.replace('Isian ', 'I').replace('Uraian ', 'U').replace('PG ', '')).join(', '))}</td><td>${esc(Array.from(mats).join('; '))}</td><td>${esc(r.method)}</td><td class="c">${rs === null ? '' : fmt(rs)}</td><td class="c"><b>${fmt(fin)}</b></td></tr>`;
    }).join('') || '<tr><td colspan="8" class="c">Tidak ada siswa remedial.</td></tr>';
    const eng = rd.eng.map((it, i) => { const r = getRem(sub.id, it.st.id); return `<tr><td class="c">${i + 1}</td><td>${esc(it.st.name)}</td><td class="c">${fmt(it.res.nilai)}</td><td>${esc(r.enrichMethod)}</td><td>${esc(r.enrichNote || docs.pengayaanTopic || '')}</td></tr>`; }).join('') || '<tr><td colspan="5" class="c">Belum ada siswa pengayaan.</td></tr>';
    body = `<p class="pnote">${docs.remDate ? 'Tanggal pelaksanaan: ' + fmtDateId(docs.remDate) + '. ' : ''}Ketuntasan klasikal: ${rd.klasikal === null ? '-' : rd.klasikal + '%'} (${rd.eng.length} dari ${rd.g.length} siswa tuntas). Aturan nilai akhir: ${REM_RULES[docs.remRule]}.</p>
      <h4>A. Daftar siswa remedial (nilai &lt; KKTP ${sub.kktp})</h4>${ptable('<tr><th>No</th><th>Nama siswa</th><th>Nilai awal</th><th>Butir salah</th><th>Materi remedial</th><th>Bentuk remedial</th><th>Nilai remedial</th><th>Nilai akhir</th></tr>', rem)}
      <h4>B. Daftar siswa pengayaan (nilai ≥ KKTP ${sub.kktp})</h4>${ptable('<tr><th>No</th><th>Nama siswa</th><th>Nilai</th><th>Bentuk pengayaan</th><th>Materi / catatan</th></tr>', eng)}`;
  }
  const kop = `<header class="pkop"><div class="pkop-t"><b>${esc(s.name)}</b><span>${heading}</span></div>
    <dl class="pmeta"><div><dt>Mata pelajaran</dt><dd>${esc(subhead)}</dd></div><div><dt>Kelas</dt><dd>${esc(s.className)}</dd></div><div><dt>Semester</dt><dd>${state.semester} · TA ${esc(s.year)}</dd></div>${scope === 'rekap' ? '' : `<div><dt>KKTP</dt><dd>${sub.kktp}</dd></div>`}</dl></header>`;
  const sig = showSig ? `<footer class="psig"><div><p>Mengetahui,<br>Kepala Sekolah</p><p class="sp"></p><p><b class="u">${esc(s.principal)}</b><br>${esc(s.principalNip)}</p></div><div><p>${esc(s.placeDate)}<br>Guru Kelas</p><p class="sp"></p><p><b class="u">${esc(s.teacher)}</b><br>${esc(s.teacherNip)}</p></div></footer>` : '';
  $('#printRoot').innerHTML = kop + body + sig;
  $('#pageStyle').textContent = `@page{size:A4 ${landscape ? 'landscape' : 'portrait'};margin:${landscape ? '10mm' : '14mm'}}`;
  setTimeout(() => window.print(), 80);
}

// ---------- lampiran (foto / PDF) ----------
function compressImage(file) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const maxW = 1800; let w = img.naturalWidth, h = img.naturalHeight;
      if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      cv.toBlob(b => resolve(b && b.size < file.size ? b : file), 'image/jpeg', 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}
async function uploadMedia(fileList, kind) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const sub = getSubject(), docs = ensureDocs(sub.id);
  let ok = 0;
  for (const f of files) {
    if (f.size > 25 * 1048576) { toast(`${f.name} lebih dari 25 MB, dilewati`, 'error'); continue; }
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    const isImg = f.type.startsWith('image/');
    const blob = isImg ? await compressImage(f) : f;
    const id = uid('m');
    const stored = await FileDB.put({ id, blob, name: f.name, type: blob.type || f.type, size: blob.size });
    docs[kind].push({ id, name: f.name, type: blob.type || f.type, size: blob.size, isPdf });
    ok++;
    if (!stored) toast('Penyimpanan file diblokir browser; file hanya tersedia selama aplikasi terbuka.', 'error', 6000);
  }
  saveState();
  refreshRemedial(['media', 'status']);
  if (ok) toast(`${ok} file diunggah`);
}
async function viewMedia(kind, i) {
  const sub = getSubject(), item = getDocs(sub.id)[kind][i];
  if (!item) return;
  const rec = item.id ? await FileDB.get(item.id) : null;
  if (!rec) { toast('Isi file ini tidak tersimpan. Unggah ulang untuk melihatnya.', 'error', 4500); return; }
  const url = URL.createObjectURL(rec.blob);
  const isPdf = item.isPdf || /pdf/.test(rec.type || '');
  openModal({
    title: item.name, wide: true,
    body: `<div class="mediaview">${isPdf ? `<iframe src="${url}" title="${esc(item.name)}"></iframe>` : `<img src="${url}" alt="${esc(item.name)}">`}</div>
      <p class="muted sm mt">Jika pratinjau tidak tampil di perangkat ini, gunakan tombol di bawah.</p>`,
    footer: `<a class="btn sec" href="${url}" target="_blank" rel="noopener">Buka di tab baru</a><a class="btn pri" href="${url}" download="${esc(item.name)}">${ic('download', 16)}Unduh</a>`,
    onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000)
  });
}
async function deleteMedia(kind, i) {
  const sub = getSubject(), docs = ensureDocs(sub.id), item = docs[kind][i];
  if (!item) return;
  if (!(await confirmDialog({ title: 'Hapus file', message: `Hapus "${item.name}" dari aplikasi?` }))) return;
  docs[kind].splice(i, 1);
  if (item.id) await FileDB.del(item.id);
  saveState(); refreshRemedial(['media', 'status']);
}
function openSoalDetail(key, label) {
  const sub = getSubject(), e = getKisi(sub.id)[key] || {}, docs = getDocs(sub.id);
  const media = [].concat(docs.kisiMedia.map((m, i) => ({ m, i, k: 'kisiMedia', l: 'Kisi-kisi' })), docs.soalMedia.map((m, i) => ({ m, i, k: 'soalMedia', l: 'Naskah soal' })));
  const m = openModal({
    title: `${label} — ${sub.name}`,
    body: `<dl class="detail"><dt>Materi pokok</dt><dd>${esc(e.materi) || '<span class="muted">Belum diisi</span>'}</dd><dt>Tujuan pembelajaran</dt><dd>${esc(e.tp) || '<span class="muted">Belum diisi</span>'}</dd>${e.soal ? `<dt>Butir soal</dt><dd class="pre">${esc(e.soal)}</dd>` : ''}${e.kunci ? `<dt>Kunci jawaban</dt><dd><b>${esc(e.kunci)}</b></dd>` : ''}</dl>
    ${media.length ? `<div class="row wrap gap mt">${media.map(x => `<button class="btn sec sm" data-vm="${x.k}:${x.i}">${esc(x.l)}: ${esc(x.m.name)}</button>`).join('')}</div>` : ''}`
  });
  m.el.addEventListener('click', ev => { const b = ev.target.closest('[data-vm]'); if (b) { const [k, i] = b.dataset.vm.split(':'); viewMedia(k, Number(i)); } });
}
async function migrateLegacyMedia() {
  let changed = false;
  for (const ek of Object.keys(state.docsMeta)) {
    for (const sid of Object.keys(state.docsMeta[ek] || {})) {
      const d = state.docsMeta[ek][sid];
      for (const k of ['kisiMedia', 'soalMedia']) {
        for (const m of (d[k] || [])) {
          if (m && typeof m.dataUrl === 'string' && m.dataUrl) {
            try {
              const blob = await (await fetch(m.dataUrl)).blob();
              await FileDB.put({ id: m.id, blob, name: m.name, type: blob.type, size: blob.size });
              m.type = blob.type; m.size = blob.size; delete m.dataUrl; changed = true;
            } catch (e) { /* biarkan */ }
          } else if (m && 'dataUrl' in m) { delete m.dataUrl; changed = true; }
        }
      }
    }
  }
  if (changed) saveState(true);
}

// ---------- cadangan & pulihkan ----------
function blobToDataUrl(b) { return new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(''); r.readAsDataURL(b); }); }
async function backupJson(silent) {
  const withMedia = $('#bkMedia') ? $('#bkMedia').checked : true;
  const pack = { app: 'analisis-pas-pts', version: APP_VERSION, exportedAt: new Date().toISOString(), state: JSON.parse(JSON.stringify(state)), media: {} };
  if (withMedia) {
    for (const id of collectMediaIds(state.docsMeta)) {
      const rec = await FileDB.get(id);
      if (rec) pack.media[id] = { name: rec.name, type: rec.type, data: await blobToDataUrl(rec.blob) };
    }
  }
  const d = new Date(), stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  download(new Blob([JSON.stringify(pack)], { type: 'application/json' }), `Cadangan_Analisis_PAS_PTS_${stamp}.json`);
  state.settings.lastBackupAt = Date.now();
  saveState(true);
  if (!silent) { toast('Cadangan berhasil diunduh'); if (state.activeTab === 'dashboard' || state.activeTab === 'siswa') renderView(true); }
}
async function restoreJson(file) {
  let pack;
  try { pack = JSON.parse(await file.text()); } catch (e) { toast('File bukan cadangan yang valid (JSON rusak).', 'error'); return; }
  const raw = pack && pack.state ? pack.state : pack;
  if (!raw || !Array.isArray(raw.students) || !Array.isArray(raw.subjects)) { toast('Format cadangan tidak dikenali.', 'error'); return; }
  const next = normalizeState(raw);
  const nSt = next.students.length;
  if (!(await confirmDialog({ title: 'Pulihkan cadangan', message: `Data saat ini akan diganti dengan isi cadangan (${nSt} siswa, ${next.subjects.length} mata pelajaran). Lanjutkan?` }))) return;
  if (pack.media) {
    for (const id of Object.keys(pack.media)) {
      try {
        const m = pack.media[id], blob = await (await fetch(m.data)).blob();
        await FileDB.put({ id, blob, name: m.name, type: m.type || blob.type, size: blob.size });
      } catch (e) { /* lewati */ }
    }
  }
  state = next;
  saveState(true);
  await migrateLegacyMedia();
  renderAll(false);
  toast('Data berhasil dipulihkan');
}

// ---------- impor ----------
async function readTable(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.xlsx')) {
    try { return await XL.read(await file.arrayBuffer()); }
    catch (e) { toast(e.message === 'NO_DECOMPRESSION' ? 'Browser ini belum mendukung baca .xlsx. Simpan file sebagai .csv lalu impor lagi.' : 'Gagal membaca file Excel. Pastikan formatnya .xlsx (bukan .xls lama).', 'error', 5000); return null; }
  }
  if (name.endsWith('.csv') || name.endsWith('.txt')) return XL.parseCsv(await file.text());
  toast('Format file belum didukung. Gunakan .xlsx atau .csv.', 'error');
  return null;
}
function extractNames(rows) {
  let col = -1, start = 0;
  for (let r = 0; r < Math.min(6, rows.length); r++) {
    const idx = (rows[r] || []).findIndex(c => /nama/i.test(String(c)));
    if (idx !== -1) { col = idx; start = r + 1; break; }
  }
  const names = [];
  for (let r = start; r < rows.length; r++) {
    const row = rows[r] || [];
    let val = col !== -1 ? row[col] : row.find(c => String(c).trim() && isNaN(Number(String(c).trim())));
    val = String(val === undefined ? '' : val).replace(/\s+/g, ' ').trim();
    if (val && !/^nama( siswa)?$/i.test(val)) names.push(val);
  }
  return names;
}
async function applyNames(names, mode) {
  if (!names.length) { toast('Tidak ada nama siswa ditemukan di file.', 'error'); return; }
  if (mode === 'replace') {
    if (!(await confirmDialog({ title: 'Ganti seluruh daftar siswa', message: `Daftar saat ini diganti ${names.length} nama baru. Semua nilai dan data remedial siswa lama akan dihapus. Disarankan unduh cadangan dulu. Lanjutkan?` }))) return;
    purgeStudentData(state.students.map(s => s.id));
    state.students = names.map(n => ({ id: uid('s'), name: n }));
    state.activeStudentIdx = 0; ui.selected.clear();
    saveState(); renderAll(true); toast(`${names.length} siswa menggantikan daftar lama`);
    return;
  }
  const have = new Set(state.students.map(s => s.name.toLowerCase()));
  let added = 0, skipped = 0;
  names.forEach(n => { if (have.has(n.toLowerCase())) { skipped++; return; } have.add(n.toLowerCase()); state.students.push({ id: uid('s'), name: n }); added++; });
  saveState(); renderAll(true);
  toast(`${added} siswa ditambahkan${skipped ? `, ${skipped} nama ganda dilewati` : ''}`);
}
async function importKisi(file) {
  const rows = await readTable(file);
  if (!rows) return;
  const sub = getSubject(); let n = 0;
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r] || [];
    let key = String(row[0] || '').trim().toLowerCase();
    if (!/^(pg|isian|uraian)_\d+$/.test(key)) {
      const m = String(row[1] || '').trim().toLowerCase().match(/(pg|isian|uraian)\s*(\d+)/);
      key = m ? `${m[1]}_${Number(m[2]) - 1}` : '';
    }
    const v = i => String(row[i] === undefined ? '' : row[i]).trim();
    if (key && (v(2) || v(3) || v(4) || v(5))) { setKisi(sub.id, key, { materi: v(2), tp: v(3), soal: v(4), kunci: v(5) }); n++; }
  }
  saveState(); refreshRemedial(); if (ui.kisiOpen) $('#kisiBox').innerHTML = kisiBox(sub);
  toast(n ? `${n} butir kisi-kisi diimpor` : 'Tidak ada baris yang cocok dengan template.', n ? 'ok' : 'error');
}
function downloadTemplate(kind) {
  if (kind === 'siswa') {
    saveXlsx([{ name: 'Template Siswa', rows: [[{ v: 'NO', s: 'th' }, { v: 'NAMA SISWA', s: 'thL' }], [1, 'ADELLIA'], [2, 'AFZAHDAN AXELO PRADANA'], [3, 'ALFIZA ANGGUN TRIANA']], cols: [6, 36] }], 'Template_Import_Siswa.xlsx');
  } else {
    const sub = getSubject(), cfg = cfgOf(sub);
    const rows = [['KODE', 'NOMOR SOAL', 'MATERI POKOK', 'TUJUAN PEMBELAJARAN (TP)', 'BUTIR SOAL', 'KUNCI JAWABAN'].map(v => ({ v, s: 'th' }))];
    buildQuestions(cfg).forEach(q => rows.push([q.key, q.label, '', '', '', '']));
    saveXlsx([{ name: 'Kisi-kisi', rows, cols: [12, 14, 26, 40, 50, 18], freeze: { row: 1, col: 0 } }], `Template_KisiKisi_${fileSafe(sub.short)}_${state.examType}.xlsx`);
  }
  toast('Template diunduh');
}

// ---------- dialog mata pelajaran ----------
function openSubjectModal(id) {
  const isNew = !id;
  const sub = isNew ? { name: '', short: '', kktp: 65, pas: { pg: 30, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 }, pts: { pg: 20, pgW: 1, isian: 10, isianW: 2, uraian: 5, uraianW: 3 } } : getSubject(id);
  const grid = (t, c) => `<fieldset class="cfgset"><legend>${t.toUpperCase()}</legend><div class="cfggrid">
    ${[['pg', 'Jumlah PG'], ['pgW', 'Skor / PG'], ['isian', 'Jumlah isian'], ['isianW', 'Skor maks / isian'], ['uraian', 'Jumlah uraian'], ['uraianW', 'Skor maks / uraian']].map(([k, l]) => `<div class="fld"><label for="c_${t}_${k}">${l}</label><input id="c_${t}_${k}" class="inp" type="number" min="${/W$/.test(k) ? 1 : 0}" max="${/W$/.test(k) ? 20 : 100}" step="1" value="${c[k]}"></div>`).join('')}</div>
    <p class="muted xs" id="mx_${t}">Skor maksimal: ${maxScore(c)}</p></fieldset>`;
  const m = openModal({
    title: isNew ? 'Tambah mata pelajaran' : `Atur ${sub.name}`, wide: true,
    body: `<div class="formgrid"><div class="fld"><label for="m_name">Nama mata pelajaran</label><input id="m_name" class="inp" value="${esc(sub.name)}" data-autofocus></div>
      <div class="fld"><label for="m_short">Singkatan (maks 14 huruf)</label><input id="m_short" class="inp" maxlength="14" value="${esc(sub.short)}"></div>
      <div class="fld"><label for="m_kktp">KKTP (0–100)</label><input id="m_kktp" class="inp" type="number" min="0" max="100" value="${sub.kktp}"></div></div>
      <div class="grid2 mt">${grid('pas', sub.pas)}${grid('pts', sub.pts)}</div>
      <p class="hint">Mengubah jumlah atau bobot soal tidak menghapus nilai yang sudah ada. Nilai isian/uraian yang melebihi skor maksimal baru akan disesuaikan.</p>`,
    footer: `<button class="btn sec" data-modal-close>Batal</button><button class="btn pri" data-save>Simpan</button>`
  });
  const readCfg = t => {
    const o = {}, lim = { pg: [0, 100], pgW: [1, 10], isian: [0, 50], isianW: [1, 10], uraian: [0, 30], uraianW: [1, 20] };
    Object.keys(lim).forEach(k => { o[k] = clamp(Math.round(Number($(`#c_${t}_${k}`, m.el).value)) || (lim[k][0]), lim[k][0], lim[k][1]); });
    return o;
  };
  m.el.addEventListener('input', e => { if (/^c_(pas|pts)_/.test(e.target.id)) { const t = e.target.id.split('_')[1]; $('#mx_' + t, m.el).textContent = 'Skor maksimal: ' + maxScore(readCfg(t)); } });
  m.el.querySelector('[data-save]').addEventListener('click', () => {
    const name = $('#m_name', m.el).value.trim(), short = ($('#m_short', m.el).value.trim() || name).slice(0, 14);
    if (!name) { toast('Nama mata pelajaran wajib diisi', 'error'); return; }
    const kk = Number($('#m_kktp', m.el).value);
    const data = { name, short, kktp: isNaN(kk) ? 65 : clamp(Math.round(kk), 0, 100), pas: readCfg('pas'), pts: readCfg('pts') };
    if (maxScore(data.pas) <= 0 || maxScore(data.pts) <= 0) { toast('Jumlah soal tidak boleh nol semua', 'error'); return; }
    let target;
    if (isNew) { target = Object.assign({ id: (fileSafe(short).toLowerCase() || 'mapel') + '_' + Date.now().toString(36) }, data); state.subjects.push(target); state.activeSubjectId = target.id; }
    else { target = getSubject(id); Object.assign(target, data); }
    ['pas', 'pts'].forEach(t => {
      Object.keys(state.scores).filter(ek => ek.startsWith(t.toUpperCase() + '_')).forEach(ek => {
        const bySt = state.scores[ek][target.id]; if (!bySt) return;
        Object.keys(bySt).forEach(sid => ['isian', 'uraian'].forEach(ty => { bySt[sid][ty] = bySt[sid][ty].map(v => isSet(v) ? Math.min(v, target[t][ty + 'W']) : v); }));
      });
    });
    saveState(); m.close(); renderAll(true); toast(isNew ? 'Mata pelajaran ditambahkan' : 'Pengaturan disimpan');
  });
}

// ---------- data contoh / arsip / reset ----------
function fillDemo() {
  const ek = EK();
  state.scores[ek] = state.scores[ek] || {};
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  state.subjects.forEach(sub => {
    const cfg = cfgOf(sub);
    state.scores[ek][sub.id] = state.scores[ek][sub.id] || {};
    state.students.forEach(st => {
      const skill = 0.35 + rnd() * 0.6;
      state.scores[ek][sub.id][st.id] = {
        pg: Array.from({ length: cfg.pg }, () => rnd() < skill ? 1 : 0),
        isian: Array.from({ length: cfg.isian }, () => rnd() < skill ? cfg.isianW : 0),
        uraian: Array.from({ length: cfg.uraian }, () => Math.min(cfg.uraianW, Math.round(rnd() * cfg.uraianW * (0.4 + skill * 0.7))))
      };
    });
  });
}
async function archiveYear() {
  if (!(await confirmDialog({ title: 'Arsipkan & mulai tahun ajaran baru', message: 'Aplikasi akan mengunduh cadangan lengkap lebih dulu, lalu menghapus semua nilai, kisi-kisi, data remedial, dan lampiran. Daftar siswa, mata pelajaran, dan identitas sekolah tetap ada (silakan perbarui kelas dan tahun ajaran). Lanjutkan?', confirmText: 'Cadangkan lalu kosongkan' }))) return;
  await backupJson(true);
  for (const id of collectMediaIds(state.docsMeta)) await FileDB.del(id);
  state.scores = {}; state.remedial = {}; state.kisiKisi = {}; state.docsMeta = {};
  saveState(true);
  gotoTab('siswa');
  toast('Cadangan diunduh dan data nilai dikosongkan. Perbarui kelas & tahun ajaran.', 'ok', 5000);
}
