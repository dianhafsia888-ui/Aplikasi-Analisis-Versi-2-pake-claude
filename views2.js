'use strict';
/* =====================================================================
   views2.js — Remedial & Pengayaan, Rekap, Ekspor & Cetak, Siswa & Pengaturan
   ===================================================================== */

// =====================================================================
// REMEDIAL & PENGAYAAN
// =====================================================================
VIEWS.remedial = function () {
  const sub = getSubject(), docs = getDocs(sub.id);
  if (!state.students.length) return subjectBar() + emptyState('Belum ada siswa', 'Tambahkan siswa dan input nilai dulu.', '<button class="btn pri" data-act="tab" data-tab="siswa">Isi data siswa</button>');
  return `${subjectBar()}
  <section class="card">
    <div class="card-h">
      <div class="grow"><h2 class="sec-t">Remedial & pengayaan — ${esc(sub.name)}</h2>
        <p class="muted sm">${state.examType} ${state.semester} · KKTP ${sub.kktp}. Siswa, butir yang salah, dan materinya dihitung otomatis dari nilai yang sudah diinput.</p></div>
      <div class="row wrap"><button class="btn sec sm" data-act="rem-export">${ic('sheet', 16)}Excel</button><button class="btn pri sm" data-act="rem-print">${ic('printer', 16)}Cetak</button></div>
    </div>
    <div class="formrow">
      <div class="fld"><label for="remDate">Tanggal pelaksanaan</label><input id="remDate" type="date" class="inp" value="${esc(docs.remDate)}" data-chg="rem-date"></div>
      <div class="fld"><label for="remRule">Aturan nilai akhir remedial</label><select id="remRule" class="sel" data-chg="rem-rule">${Object.keys(REM_RULES).map(k => `<option value="${k}" ${docs.remRule === k ? 'selected' : ''}>${REM_RULES[k]}</option>`).join('')}</select></div>
    </div>
  </section>
  <div id="remTop">${remTop(sub)}</div>
  <section class="card" id="kisiBox">${kisiBox(sub)}</section>
  <div id="remTables">${remTables(sub)}</div>`;
};

function remTop(sub) {
  const rd = remedialData(sub), A = analyzeItems(sub);
  const kisi = getKisi(sub.id);
  let alertH = '';
  if (rd.klasikal !== null && rd.klasikal < state.settings.klasikalMin) {
    alertH = `<div class="alert warn">${ic('warn', 18)}<div><b>Ketuntasan klasikal ${rd.klasikal}% (di bawah ${state.settings.klasikalMin}%).</b> Sebagian besar siswa belum mencapai KKTP ${sub.kktp}. Disarankan pembelajaran ulang secara klasikal dengan metode atau media berbeda, terutama pada butir yang paling banyak salah.</div></div>`;
  }
  const hardest = rd.g.length ? A.items.slice().sort((a, b) => a.pct - b.pct).slice(0, 3) : [];
  return `${alertH}<section class="kpis">
    <div class="kpi"><span class="kpi-l">Siswa dinilai</span><b class="kpi-v">${rd.g.length}<small>/${state.students.length}</small></b><span class="kpi-s">KKTP ${sub.kktp}</span></div>
    <div class="kpi t-bad"><span class="kpi-l">Perlu remedial</span><b class="kpi-v bad">${rd.rem.length}</b><span class="kpi-s">nilai di bawah KKTP</span></div>
    <div class="kpi t-ok"><span class="kpi-l">Pengayaan</span><b class="kpi-v ok">${rd.eng.length}</b><span class="kpi-s">nilai ≥ KKTP</span></div>
    <div class="kpi"><span class="kpi-l">Ketuntasan klasikal</span><b class="kpi-v">${rd.klasikal === null ? '-' : rd.klasikal + '<small>%</small>'}</b><span class="kpi-s">${hardest.length ? 'tersulit: ' + hardest.map(q => esc(q.label) + ' (' + q.pct + '%)').join(', ') : 'belum ada nilai'}</span></div>
  </section>`;
}

function kisiStatus(sub) {
  const cfg = cfgOf(sub), kisi = getKisi(sub.id), docs = getDocs(sub.id);
  const qs = buildQuestions(cfg);
  const mapped = qs.filter(q => kisi[q.key] && (kisi[q.key].materi || kisi[q.key].tp || kisi[q.key].soal)).length;
  const media = docs.kisiMedia.length + docs.soalMedia.length;
  return mapped || media ? badge('ok', `${media ? media + ' file · ' : ''}${mapped}/${qs.length} butir dipetakan`) : badge('warn', 'Belum diisi');
}
function mediaChips(sub) {
  const docs = getDocs(sub.id);
  const all = [].concat(
    docs.kisiMedia.map((m, i) => ({ m, i, kind: 'kisiMedia', lab: 'Kisi-kisi' })),
    docs.soalMedia.map((m, i) => ({ m, i, kind: 'soalMedia', lab: 'Naskah soal' })),
    docs.files.map((m, i) => ({ m, i, kind: 'files', lab: 'Lampiran' })));
  if (!all.length) return '<p class="muted sm">Belum ada file. Foto atau PDF kisi-kisi dan naskah soal disimpan di perangkat ini dan bisa dibuka lagi kapan saja.</p>';
  return `<div class="chips-row">${all.map(x => `<span class="fchip"><button class="lnk" data-act="media-view" data-kind="${x.kind}" data-i="${x.i}" title="${esc(x.m.name)}">${ic(x.m.isPdf ? 'doc' : 'image', 14)}<span><em>${x.lab}</em> ${esc(x.m.name)}</span></button><button class="x" data-act="media-del" data-kind="${x.kind}" data-i="${x.i}" aria-label="Hapus ${esc(x.m.name)}">${ic('x', 14)}</button></span>`).join('')}</div>`;
}
function kisiBox(sub) {
  const cfg = cfgOf(sub), kisi = getKisi(sub.id), docs = getDocs(sub.id);
  let h = `<div class="card-h"><div class="grow"><h3 class="sec-t">Kisi-kisi & bank soal ${kisiStatus(sub)}</h3>
    <p class="muted sm">Petakan materi dan tujuan pembelajaran (TP) tiap nomor soal supaya materi remedial tiap siswa terisi otomatis.</p></div>
    <button class="btn sec sm" data-act="kisi-toggle" aria-expanded="${ui.kisiOpen}">${ic(ui.kisiOpen ? 'up' : 'down', 16)}${ui.kisiOpen ? 'Tutup editor' : 'Buka editor'}</button></div>`;
  h += `<div class="row wrap gap"><label class="btn sec sm file">${ic('image', 16)}Unggah kisi-kisi (foto/PDF)<input type="file" multiple accept=".pdf,image/*" data-chg="upload-media" data-kind="kisiMedia"></label>
    <label class="btn sec sm file">${ic('doc', 16)}Unggah naskah soal (foto/PDF)<input type="file" multiple accept=".pdf,image/*" data-chg="upload-media" data-kind="soalMedia"></label>
    <label class="btn sec sm file">${ic('clip', 16)}Lampiran lain<input type="file" multiple accept=".pdf,.doc,.docx,.xlsx,.png,.jpg,.jpeg" data-chg="upload-media" data-kind="files"></label></div>
    <div id="mediaChips" class="mt">${mediaChips(sub)}</div>
    <div class="fld mt"><label for="topicInp">Fokus materi pengayaan (dipakai sebagai catatan bawaan)</label><input id="topicInp" class="inp" value="${esc(docs.pengayaanTopic)}" placeholder="mis. soal HOTS pecahan, menulis cerita pendek" data-chg="topic"></div>`;
  if (ui.kisiOpen) {
    h += `<div class="editor mt"><div class="rangebar">
      <div class="fld"><label for="rType">Jenis</label><select id="rType" class="sel"><option value="pg">PG</option><option value="isian">Isian</option><option value="uraian">Uraian</option></select></div>
      <div class="fld sm"><label for="rFrom">Dari no.</label><input id="rFrom" type="number" min="1" class="inp" value="1"></div>
      <div class="fld sm"><label for="rTo">Sampai no.</label><input id="rTo" type="number" min="1" class="inp" value="5"></div>
      <div class="fld grow"><label for="rMateri">Materi pokok</label><input id="rMateri" class="inp" placeholder="mis. Teks deskripsi"></div>
      <div class="fld grow2"><label for="rTp">Tujuan pembelajaran (TP)</label><input id="rTp" class="inp" placeholder="mis. Peserta didik mampu menentukan ide pokok"></div>
      <button class="btn pri sm" data-act="kisi-range">Terapkan ke rentang</button></div>
      <div class="row wrap gap mt"><button class="btn ghost sm" data-act="kisi-template">${ic('download', 15)}Template Excel</button>
      <label class="btn ghost sm file">${ic('upload', 15)}Impor Excel / CSV<input type="file" accept=".xlsx,.csv" data-chg="import-kisi"></label></div>
      <div class="tw short mt"><table class="tbl"><thead><tr><th class="c">No. soal</th><th class="l">Materi pokok</th><th class="l">Tujuan pembelajaran</th><th class="l">Butir soal</th><th class="l">Kunci</th></tr></thead><tbody>${buildQuestions(cfg).map(q => {
        const e = kisi[q.key] || {};
        const f = (k, ph) => `<td class="ed"><input class="cell" data-chg="kisi-f" data-key="${q.key}" data-f="${k}" value="${esc(e[k] || '')}" placeholder="${ph}" aria-label="${q.label} ${k}"></td>`;
        return `<tr><td class="c"><b>${q.label}</b></td>${f('materi', 'Materi pokok')}${f('tp', 'Tujuan pembelajaran')}${f('soal', 'Teks soal')}${f('kunci', 'Kunci')}</tr>`;
      }).join('')}</tbody></table></div></div>`;
  }
  return h;
}

function remRowFinal(sub, item, rData, rule) {
  const rs = isSet(rData.score) && rData.score !== '' ? Number(rData.score) : null;
  const fin = finalRemedial(item.res.nilai, rs, sub.kktp, rule);
  const ok = fin >= sub.kktp;
  return `<span class="${ok ? 'ok' : 'bad'}"><b>${fmt(fin)}</b></span>${rs !== null ? `<div class="xs ${ok ? 'ok' : 'bad'}">${ok ? 'Tuntas' : 'Belum tuntas'}</div>` : ''}`;
}
function remTables(sub) {
  const rd = remedialData(sub), kisi = getKisi(sub.id), docs = getDocs(sub.id);
  const rule = docs.remRule || 'kktp';
  let rem;
  if (!rd.rem.length) rem = `<tr><td colspan="9" class="emptyrow">${rd.g.length ? 'Semua siswa yang dinilai sudah tuntas.' : 'Belum ada nilai yang diinput untuk mata pelajaran ini.'}</td></tr>`;
  else rem = rd.rem.map((item, idx) => {
    const wrong = wrongItems(sub, item.st.id);
    const rData = getRem(sub.id, item.st.id);
    const tps = [], seen = new Set();
    wrong.forEach(q => {
      const e = kisi[q.key];
      if (e && (e.tp || e.materi)) { const t = e.materi || e.tp; if (!seen.has(t)) { seen.add(t); tps.push(t); } }
    });
    const intensif = item.res.nilai < sub.kktp - 15;
    return `<tr data-st="${esc(item.st.id)}"><td class="c">${idx + 1}</td><td class="nm">${esc(item.st.name)}</td><td class="c bad"><b>${fmt(item.res.nilai)}</b></td>
      <td class="c">${intensif ? badge('bad', 'A · Intensif') : badge('warn', 'B · Mandiri')}</td>
      <td><div class="wrongs">${wrong.slice(0, 10).map(q => `<button class="wq" data-act="soal-detail" data-key="${q.key}" data-label="${esc(q.label)}">${esc(q.label.replace('Isian ', 'I').replace('Uraian ', 'U').replace('PG ', ''))}</button>`).join('')}${wrong.length > 10 ? `<span class="muted xs">+${wrong.length - 10}</span>` : ''}${wrong.length ? '' : '-'}</div></td>
      <td class="tpcell">${tps.length ? tps.slice(0, 3).map(t => `<div>• ${esc(t)}</div>`).join('') + (tps.length > 3 ? `<div class="muted xs">+${tps.length - 3} materi lain</div>` : '') : '<span class="muted xs">Petakan kisi-kisi di atas</span>'}</td>
      <td class="ed"><select class="sel sm" data-chg="rem-method" data-st="${esc(item.st.id)}" aria-label="Bentuk remedial ${esc(item.st.name)}">${REM_METHODS.map(m => `<option ${rData.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select></td>
      <td class="ed c"><input class="inp sm num" type="number" min="0" max="100" inputmode="decimal" placeholder="-" value="${isSet(rData.score) ? rData.score : ''}" data-chg="rem-score" data-st="${esc(item.st.id)}" aria-label="Nilai remedial ${esc(item.st.name)}"></td>
      <td class="c fin">${remRowFinal(sub, item, rData, rule)}</td></tr>`;
  }).join('');
  let eng;
  if (!rd.eng.length) eng = `<tr><td colspan="6" class="emptyrow">Belum ada siswa yang mencapai KKTP.</td></tr>`;
  else eng = rd.eng.map((item, idx) => {
    const r = getRem(sub.id, item.st.id);
    return `<tr><td class="c">${idx + 1}</td><td class="nm">${esc(item.st.name)}</td><td class="c ok"><b>${fmt(item.res.nilai)}</b></td>
      <td class="c">${badge(item.res.nilai >= 85 ? 'ok' : 'info', item.res.nilai >= 85 ? 'Sangat baik' : 'Baik')}</td>
      <td class="ed"><select class="sel sm" data-chg="enr-method" data-st="${esc(item.st.id)}" aria-label="Bentuk pengayaan ${esc(item.st.name)}">${ENR_METHODS.map(m => `<option ${r.enrichMethod === m ? 'selected' : ''}>${m}</option>`).join('')}</select></td>
      <td class="ed"><input class="inp sm" value="${esc(r.enrichNote)}" placeholder="${esc(docs.pengayaanTopic || 'Materi / hasil pengayaan')}" data-chg="enr-note" data-st="${esc(item.st.id)}" aria-label="Catatan pengayaan ${esc(item.st.name)}"></td></tr>`;
  }).join('');
  return `<section class="card flush"><div class="card-h tint-bad"><div class="grow"><h3 class="sec-t">A. Daftar siswa remedial</h3><p class="muted sm">Nilai di bawah KKTP ${sub.kktp}. Kelompok A (intensif) bila selisih lebih dari 15 poin.</p></div>${badge('bad', rd.rem.length + ' siswa')}</div>
    <div class="tw"><table class="tbl"><thead><tr><th class="c">No</th><th class="l">Nama siswa</th><th class="c">Nilai awal</th><th class="c">Kelompok</th><th class="l">Butir salah</th><th class="l">Materi / TP terkait</th><th class="l">Bentuk remedial</th><th class="c">Nilai remedial</th><th class="c">Nilai akhir</th></tr></thead><tbody>${rem}</tbody></table></div></section>
  <section class="card flush"><div class="card-h tint-ok"><div class="grow"><h3 class="sec-t">B. Daftar siswa pengayaan</h3><p class="muted sm">Sudah mencapai KKTP dan siap diberi kegiatan pengayaan.</p></div>${badge('ok', rd.eng.length + ' siswa')}</div>
    <div class="tw"><table class="tbl"><thead><tr><th class="c">No</th><th class="l">Nama siswa</th><th class="c">Nilai</th><th class="c">Predikat</th><th class="l">Bentuk pengayaan</th><th class="l">Materi / catatan</th></tr></thead><tbody>${eng}</tbody></table></div></section>`;
}
function refreshRemedial(parts) {
  const sub = getSubject();
  parts = parts || ['top', 'tables', 'status'];
  const keep = document.activeElement && document.activeElement.id;
  if (parts.includes('top') && $('#remTop')) $('#remTop').innerHTML = remTop(sub);
  if (parts.includes('tables') && $('#remTables')) $('#remTables').innerHTML = remTables(sub);
  if (parts.includes('status') && $('#kisiBox h3')) $('#kisiBox h3').innerHTML = 'Kisi-kisi & bank soal ' + kisiStatus(sub);
  if (parts.includes('media') && $('#mediaChips')) $('#mediaChips').innerHTML = mediaChips(sub);
  if (keep && $('#' + keep)) $('#' + keep).focus({ preventScroll: true });
}

// =====================================================================
// REKAP
// =====================================================================
VIEWS.rekap = function () {
  if (!state.students.length) return emptyState('Belum ada siswa', 'Tambahkan siswa dan input nilai dulu.', '<button class="btn pri" data-act="tab" data-tab="siswa">Isi data siswa</button>');
  return `<section class="card flush">
    <div class="card-h"><div class="grow"><h2 class="sec-t">Rekap nilai semua mapel · ${state.examType} ${state.semester}</h2>
      <p class="muted sm">Nilai diambil otomatis dari input tiap mapel. <span class="bad">Merah</span> = di bawah KKTP. Peringkat memakai rata-rata nilai; nilai sama berbagi peringkat.</p></div>
      <label class="search">${ic('search', 16)}<input id="qRekap" class="inp" placeholder="Cari nama siswa" value="${esc(ui.q.rekap)}" data-inp="q-rekap" autocomplete="off"></label></div>
    <div class="tw tall"><table class="tbl grid rekap"><thead id="rekapHead">${rekapHead()}</thead><tbody id="rekapBody">${rekapBody()}</tbody><tfoot id="rekapFoot">${rekapFoot()}</tfoot></table></div></section>`;
};
function rekapHead() {
  return `<tr><th class="s1 c">No</th><th class="s2 l">Nama siswa</th>${state.subjects.map(s => `<th class="c" title="${esc(s.name)}">${esc(s.short)}<div class="xs thin">KKTP ${s.kktp}</div></th>`).join('')}<th class="c">Jumlah</th><th class="c">Rata-rata</th><th class="c">&lt; KKTP</th><th class="c sr">Peringkat</th></tr>`;
}
function rekapBody() {
  const q = ui.q.rekap.trim().toLowerCase();
  const stats = studentTotals();
  const rows = stats.map((x, i) => ({ x, i })).filter(r => !q || r.x.st.name.toLowerCase().includes(q));
  return rows.map(({ x, i }) => `<tr><td class="s1 c">${i + 1}</td><td class="s2 nm">${esc(x.st.name)}</td>${state.subjects.map(s => {
    const r = x.per[s.id];
    return `<td class="c ${!r.filled ? 'dim' : r.tuntas ? '' : 'bad cellbad'}">${r.filled ? fmt(r.nilai) : '-'}</td>`;
  }).join('')}<td class="c"><b>${x.cnt ? fmt(x.sum) : '-'}</b></td><td class="c"><b>${x.cnt ? fmt(x.rata) : '-'}</b></td><td class="c ${x.below ? 'bad' : 'dim'}">${x.cnt ? x.below : '-'}</td><td class="c sr"><b>${x.rank || '-'}</b></td></tr>`).join('') || `<tr><td colspan="${state.subjects.length + 6}" class="emptyrow">Tidak ada siswa yang cocok.</td></tr>`;
}
function rekapFoot() {
  const stats = studentTotals();
  const col = fn => state.subjects.map(s => { const v = stats.map(x => x.per[s.id]).filter(r => r.filled); return `<td class="c">${v.length ? fn(v) : '-'}</td>`; }).join('');
  const row = (l, fn) => `<tr><td colspan="2" class="r">${l}</td>${col(fn)}<td colspan="4"></td></tr>`;
  return row('Rata-rata', v => fmt(avg(v.map(r => r.nilai)))) + row('Tertinggi', v => fmt(Math.max(...v.map(r => r.nilai)))) + row('Terendah', v => fmt(Math.min(...v.map(r => r.nilai)))) + row('Ketuntasan', v => Math.round(v.filter(r => r.tuntas).length / v.length * 100) + '%');
}

// =====================================================================
// EKSPOR & CETAK
// =====================================================================
VIEWS.ekspor = function () {
  const opts = (sel) => state.subjects.map(s => `<option value="${esc(s.id)}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  const cur = state.activeSubjectId;
  return `<div class="grid2">
  <section class="card">
    <div class="card-h"><div class="ico ok">${ic('sheet', 20)}</div><div class="grow"><h2 class="sec-t">Ekspor ke Excel (.xlsx)</h2><p class="muted sm">Untuk arsip, pengolahan lanjutan, atau dikirim ke kepala sekolah.</p></div></div>
    <div class="opt"><div class="grow"><b>Semua mapel + rekap</b><p class="muted sm">${state.subjects.length} lembar mata pelajaran dan 1 lembar rekap nilai.</p></div><button class="btn pri sm" data-act="export-all">${ic('download', 16)}Unduh</button></div>
    <div class="opt col"><div><b>Satu mata pelajaran</b><p class="muted sm">Analisis jawaban per siswa dan analisis butir soal.</p></div><div class="row"><select id="exSingle" class="sel grow" aria-label="Mata pelajaran">${opts(cur)}</select><button class="btn sec sm" data-act="export-single">${ic('download', 16)}Unduh</button></div></div>
    <div class="opt col"><div><b>Remedial & pengayaan</b><p class="muted sm">Daftar siswa remedial (butir salah, materi, nilai akhir) dan pengayaan.</p></div><div class="row"><select id="exRem" class="sel grow" aria-label="Mata pelajaran">${opts(cur)}</select><button class="btn sec sm" data-act="export-rem-sel">${ic('download', 16)}Unduh</button></div></div>
  </section>
  <section class="card">
    <div class="card-h"><div class="ico info">${ic('printer', 20)}</div><div class="grow"><h2 class="sec-t">Cetak / simpan PDF</h2><p class="muted sm">Dokumen berkop sekolah, siap A4. Pilih “Simpan sebagai PDF” di jendela cetak.</p></div></div>
    <fieldset class="radios"><legend>Dokumen</legend>
      <label class="radio"><input type="radio" name="pscope" value="mapel" checked data-chg="print-scope"><span><b>Daftar nilai satu mapel</b><em>Skor PG, isian, uraian, nilai, dan ketuntasan.</em></span></label>
      <label class="radio"><input type="radio" name="pscope" value="matriks" data-chg="print-scope"><span><b>Matriks jawaban per butir</b><em>Tabel lebar (landscape) seperti lembar analisis manual.</em></span></label>
      <label class="radio"><input type="radio" name="pscope" value="butir" data-chg="print-scope"><span><b>Analisis butir soal</b><em>Kesukaran, daya pembeda, dan catatan tiap butir.</em></span></label>
      <label class="radio"><input type="radio" name="pscope" value="rekap" data-chg="print-scope"><span><b>Rekap nilai semua mapel</b><em>Jumlah, rata-rata, dan peringkat (landscape).</em></span></label>
      <label class="radio"><input type="radio" name="pscope" value="remedial" data-chg="print-scope"><span><b>Program remedial & pengayaan</b><em>Daftar siswa, butir salah, dan nilai akhir.</em></span></label>
    </fieldset>
    <div class="fld" id="pMapelWrap"><label for="pMapel">Mata pelajaran</label><select id="pMapel" class="sel">${opts(cur)}</select></div>
    <label class="check"><input id="pSig" type="checkbox" checked><span>Sertakan tanda tangan kepala sekolah & guru kelas</span></label>
    <label class="check"><input id="pSum" type="checkbox" checked><span>Sertakan ringkasan nilai tertinggi, terendah, dan rata-rata</span></label>
    <button class="btn pri block mt" data-act="print">${ic('printer', 18)}Cetak / simpan PDF</button>
  </section></div>`;
};

// =====================================================================
// SISWA & PENGATURAN
// =====================================================================
function cfgSummary(c) { return `PG ${c.pg}×${c.pgW} · Isian ${c.isian}×${c.isianW} · Uraian ${c.uraian}×${c.uraianW} = ${maxScore(c)}`; }
function studentList() {
  if (!state.students.length) return '<p class="empty-sm">Daftar siswa kosong. Tambahkan siswa di atas.</p>';
  return state.students.map((st, i) => `<div class="srow ${ui.selected.has(st.id) ? 'sel' : ''}"><input type="checkbox" data-chg="chk-student" data-id="${esc(st.id)}" ${ui.selected.has(st.id) ? 'checked' : ''} aria-label="Pilih ${esc(st.name)}"><span class="no">${i + 1}</span><input class="cell grow" value="${esc(st.name)}" data-chg="edit-student" data-id="${esc(st.id)}" aria-label="Nama siswa ${i + 1}"><button class="btn icon ghost dng-t" data-act="del-student" data-id="${esc(st.id)}" aria-label="Hapus ${esc(st.name)}">${ic('trash', 16)}</button></div>`).join('');
}
function bulkBar() {
  const c = ui.selected.size, t = state.students.length;
  return `<label class="check"><input type="checkbox" id="chkAll" data-chg="chk-all" ${t && c === t ? 'checked' : ''}><span>Pilih semua</span></label><span class="muted sm grow">${c} dipilih</span><button class="btn sm ${c ? 'dng' : 'sec'}" data-act="del-selected" ${c ? '' : 'disabled'}>${ic('trash', 15)}Hapus terpilih</button>`;
}
function refreshStudents() {
  if ($('#studentList')) $('#studentList').innerHTML = studentList();
  if ($('#bulkBar')) $('#bulkBar').innerHTML = bulkBar();
  if ($('#stuCount')) $('#stuCount').textContent = state.students.length + ' siswa';
  const all = $('#chkAll'); if (all) all.indeterminate = ui.selected.size > 0 && ui.selected.size < state.students.length;
}
VIEWS.siswa = function () {
  const s = state.school, cred = getCred();
  const field = (k, label, ph) => `<div class="fld"><label for="sch_${k}">${label}</label><input id="sch_${k}" class="inp" data-school="${k}" value="${esc(s[k])}" ${ph ? `placeholder="${ph}"` : ''}></div>`;
  return `<div class="grid2 start">
  <div class="stack">
  <section class="card">
    <div class="card-h"><div class="grow"><h2 class="sec-t">Daftar siswa</h2><p class="muted sm">Satu daftar dipakai di semua mapel PAS dan PTS.</p></div>${badge('info', `<span id="stuCount">${state.students.length} siswa</span>`)}</div>
    <form id="formAddStudent" class="row gap" autocomplete="off"><input id="newStudent" class="inp grow" placeholder="Nama lengkap siswa baru" aria-label="Nama siswa baru" required><button class="btn pri" type="submit">${ic('plus', 16)}Tambah</button></form>
    <details class="fold mt"><summary>Impor dari Excel / CSV atau tempel daftar nama</summary>
      <div class="fold-b">
        <div class="row wrap gap"><button class="btn sec sm" data-act="student-template">${ic('download', 15)}Unduh template</button>
        <select id="impMode" class="sel sm" aria-label="Mode impor"><option value="append">Tambahkan ke daftar</option><option value="replace">Ganti seluruh daftar (nilai direset)</option></select>
        <label class="btn pri sm file">${ic('upload', 15)}Pilih file .xlsx / .csv<input type="file" accept=".xlsx,.csv" data-chg="import-students"></label></div>
        <div class="fld mt"><label for="bulkText">Atau tempel nama (satu nama per baris)</label><textarea id="bulkText" class="inp" rows="5" placeholder="ADELLIA&#10;AFZAHDAN AXELO PRADANA"></textarea></div>
        <div class="row gap"><button class="btn sec sm" data-act="bulk-append">Tambahkan ke daftar</button><button class="btn sec sm" data-act="bulk-replace">Ganti seluruh daftar</button></div>
      </div></details>
    <div id="bulkBar" class="bulkbar mt">${bulkBar()}</div>
    <div id="studentList" class="slist">${studentList()}</div>
  </section>
  <section class="card">
    <div class="card-h"><div class="grow"><h2 class="sec-t">Mata pelajaran</h2><p class="muted sm">Atur nama, KKTP, jumlah soal, dan bobot untuk PAS dan PTS.</p></div><button class="btn pri sm" data-act="subject-add">${ic('plus', 16)}Tambah</button></div>
    <div class="mlist">${state.subjects.map((m, i) => `<div class="mrow"><div class="grow"><b>${esc(m.name)}</b> <span class="muted sm">(${esc(m.short)}) · KKTP ${m.kktp}</span><div class="muted xs">PAS: ${cfgSummary(m.pas)}</div><div class="muted xs">PTS: ${cfgSummary(m.pts)}</div></div>
      <div class="row"><button class="btn icon ghost" data-act="subject-up" data-id="${esc(m.id)}" ${i === 0 ? 'disabled' : ''} aria-label="Naik">${ic('up', 16)}</button><button class="btn icon ghost" data-act="subject-down" data-id="${esc(m.id)}" ${i === state.subjects.length - 1 ? 'disabled' : ''} aria-label="Turun">${ic('down', 16)}</button><button class="btn icon ghost" data-act="cfg-subject" data-id="${esc(m.id)}" aria-label="Ubah ${esc(m.name)}">${ic('edit', 16)}</button><button class="btn icon ghost dng-t" data-act="subject-del" data-id="${esc(m.id)}" aria-label="Hapus ${esc(m.name)}">${ic('trash', 16)}</button></div></div>`).join('')}</div>
  </section>
  </div>
  <div class="stack">
  <section class="card">
    <div class="card-h"><div class="grow"><h2 class="sec-t">Identitas sekolah & penandatangan</h2><p class="muted sm">Dipakai pada kop cetak dan file Excel.</p></div></div>
    <div class="formgrid">${field('name', 'Nama sekolah')}${field('className', 'Kelas')}${field('year', 'Tahun ajaran', '2026/2027')}${field('placeDate', 'Tempat, tanggal cetak', 'Tulung Kakan, Desember 2026')}${field('teacher', 'Nama guru kelas')}${field('teacherNip', 'NIP guru')}${field('principal', 'Nama kepala sekolah')}${field('principalNip', 'NIP kepala sekolah')}</div>
    <div class="row mt"><button class="btn pri" data-act="save-school">${ic('save', 16)}Simpan identitas</button></div>
  </section>
  <section class="card">
    <div class="card-h"><div class="grow"><h2 class="sec-t">Cadangan & data</h2><p class="muted sm">Data tersimpan di browser perangkat ini. Unduh cadangan untuk memindahkan data HP ↔ laptop atau berjaga-jaga.</p></div></div>
    <div class="row wrap gap"><button class="btn pri sm" data-act="backup-json">${ic('download', 16)}Unduh cadangan (.json)</button>
      <label class="btn sec sm file">${ic('upload', 16)}Pulihkan dari cadangan<input type="file" accept=".json,application/json" data-chg="restore-json"></label></div>
    <label class="check mt"><input id="bkMedia" type="checkbox" checked><span>Sertakan foto/PDF lampiran dalam cadangan</span></label>
    <p class="muted sm mt">Terakhir dicadangkan: <b>${state.settings.lastBackupAt ? new Date(state.settings.lastBackupAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : 'belum pernah'}</b> · <span id="storageInfo"></span></p>
    <hr>
    <div class="fld sm"><label for="klasMin">Batas ketuntasan klasikal (%) untuk saran pembelajaran ulang</label><input id="klasMin" type="number" min="1" max="100" class="inp" value="${state.settings.klasikalMin}" data-chg="klasikal-min"></div>
    <hr>
    <div class="row wrap gap"><button class="btn sec sm" data-act="archive-year">${ic('archive', 16)}Arsipkan & mulai tahun ajaran baru</button><button class="btn sec sm" data-act="demo">Isi nilai contoh (demo)</button><button class="btn sec sm dng-t" data-act="reset-scores">${ic('trash', 16)}Kosongkan nilai ${state.examType} ${state.semester}</button></div>
  </section>
  <section class="card">
    <div class="card-h"><div class="grow"><h2 class="sec-t">Keamanan</h2><p class="muted sm">Kunci aplikasi ini hanya mencegah orang lain membuka layar di perangkat Anda. Data tetap tersimpan di browser, jadi jangan pakai kata sandi penting lain.</p></div></div>
    <p class="sm">Akun: <b>${esc(cred.user)}</b> ${cred.isDefault ? badge('warn', 'password bawaan') : badge('ok', 'sudah diganti')}</p>
    <div class="row mt"><button class="btn sec sm" data-act="pw-change">${ic('lock', 16)}Ganti username / password</button></div>
  </section>
  </div></div>`;
};
POST.siswa = function () {
  if (navigator.storage && navigator.storage.estimate) {
    navigator.storage.estimate().then(e => {
      const el = $('#storageInfo');
      if (el && e.usage !== undefined) el.textContent = `Penyimpanan terpakai ${(e.usage / 1048576).toFixed(1)} MB`;
    }).catch(() => { });
  }
};
