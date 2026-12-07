/* xlsx-lite.js — penulis & pembaca .xlsx mini tanpa library eksternal (jalan offline).
 * Tulis: XL.build(sheets) -> Uint8Array   |  Baca: await XL.read(arrayBuffer) -> array of rows
 * Sel tulis: nilai biasa, atau {v, s:'namaGaya'}.  */
(function (root) {
  'use strict';

  // ---------- util ----------
  const enc = new TextEncoder();
  const dec = new TextDecoder('utf-8');
  let CRC_TABLE = null;
  function crc32(buf) {
    if (!CRC_TABLE) {
      CRC_TABLE = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        CRC_TABLE[n] = c >>> 0;
      }
    }
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function colName(i) { // 0 -> A
    let s = '';
    i++;
    while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }
  function colIndex(ref) { // "AB12" -> 27
    const m = /^([A-Z]+)/i.exec(ref);
    if (!m) return 0;
    let n = 0;
    for (const ch of m[1].toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }
  function esc(s) {
    return String(s)
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ---------- ZIP (store) ----------
  function zipStore(files) {
    const parts = [];
    const central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    files.forEach(f => {
      const name = enc.encode(f.name);
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
      lh.setUint16(8, 0, true); lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
      lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, dosTime, true);
      ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true);
      ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    });
    let csize = 0;
    central.forEach(p => { csize += p.length; });
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, csize, true); end.setUint32(16, offset, true);
    const all = parts.concat(central, [new Uint8Array(end.buffer)]);
    let total = 0;
    all.forEach(p => { total += p.length; });
    const out = new Uint8Array(total);
    let pos = 0;
    all.forEach(p => { out.set(p, pos); pos += p.length; });
    return out;
  }

  // ---------- gaya sel ----------
  // urutan harus sama dengan STYLE_NAMES
  const STYLE_NAMES = ['default', 'title', 'subtitle', 'label', 'th', 'thL', 'td', 'tdc', 'tdLow', 'tdOk', 'sumL', 'sumC', 'sig', 'sigB', 'wrap', 'tdcB'];
  const STYLES_XML = (function () {
    const fonts = [
      '<font><sz val="10"/><name val="Arial"/></font>',                                   // 0
      '<font><b/><sz val="10"/><name val="Arial"/></font>',                               // 1 bold
      '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>',        // 2 white bold
      '<font><b/><sz val="14"/><color rgb="FF1B2A4A"/><name val="Arial"/></font>',        // 3 title
      '<font><b/><sz val="10"/><color rgb="FFC2312D"/><name val="Arial"/></font>',        // 4 red bold
      '<font><b/><sz val="10"/><color rgb="FF0B7A52"/><name val="Arial"/></font>',        // 5 green bold
      '<font><sz val="10"/><color rgb="FF5B6475"/><name val="Arial"/></font>'             // 6 gray
    ];
    const fills = [
      '<fill><patternFill patternType="none"/></fill>',
      '<fill><patternFill patternType="gray125"/></fill>',
      '<fill><patternFill patternType="solid"><fgColor rgb="FF2F3FB8"/><bgColor indexed="64"/></patternFill></fill>', // 2 header
      '<fill><patternFill patternType="solid"><fgColor rgb="FFEEF0F5"/><bgColor indexed="64"/></patternFill></fill>', // 3 summary
      '<fill><patternFill patternType="solid"><fgColor rgb="FFFDECEA"/><bgColor indexed="64"/></patternFill></fill>', // 4 red
      '<fill><patternFill patternType="solid"><fgColor rgb="FFE6F6EF"/><bgColor indexed="64"/></patternFill></fill>'  // 5 green
    ];
    const b = '<color rgb="FFBFC5D0"/>';
    const borders = [
      '<border><left/><right/><top/><bottom/><diagonal/></border>',
      `<border><left style="thin">${b}</left><right style="thin">${b}</right><top style="thin">${b}</top><bottom style="thin">${b}</bottom><diagonal/></border>`
    ];
    const al = (h, wrap, v) => `<alignment horizontal="${h}" vertical="${v || 'center'}"${wrap ? ' wrapText="1"' : ''}/>`;
    // [fontId, fillId, borderId, alignment]
    const xf = [
      [0, 0, 0, al('left')],        // default
      [3, 0, 0, al('left')],        // title
      [6, 0, 0, al('left')],        // subtitle
      [1, 0, 0, al('left')],        // label
      [2, 2, 1, al('center', true)],// th
      [2, 2, 1, al('left', true)],  // thL
      [0, 0, 1, al('left')],        // td
      [0, 0, 1, al('center')],      // tdc
      [4, 4, 1, al('center')],      // tdLow
      [5, 5, 1, al('center')],      // tdOk
      [1, 3, 1, al('right')],       // sumL
      [1, 3, 1, al('center')],      // sumC
      [0, 0, 0, al('center')],      // sig
      [1, 0, 0, al('center')],      // sigB
      [0, 0, 1, al('left', true, 'top')], // wrap
      [1, 0, 1, al('center')]       // tdcB
    ];
    const xfs = xf.map(x => `<xf numFmtId="0" fontId="${x[0]}" fillId="${x[1]}" borderId="${x[2]}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${x[3]}</xf>`).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      `<fonts count="${fonts.length}">${fonts.join('')}</fonts>` +
      `<fills count="${fills.length}">${fills.join('')}</fills>` +
      `<borders count="${borders.length}">${borders.join('')}</borders>` +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      `<cellXfs count="${xf.length}">${xfs}</cellXfs>` +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '</styleSheet>';
  })();

  // ---------- tulis ----------
  function sheetXml(sh) {
    const rows = sh.rows || [];
    let maxCols = 0;
    rows.forEach(r => { if (r.length > maxCols) maxCols = r.length; });
    let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${colName(Math.max(0, maxCols - 1))}${Math.max(1, rows.length)}"/>`;
    x += '<sheetViews><sheetView workbookViewId="0" showGridLines="0">';
    if (sh.freeze) {
      const fr = sh.freeze.row || 0, fc = sh.freeze.col || 0;
      x += `<pane${fc ? ` xSplit="${fc}"` : ''}${fr ? ` ySplit="${fr}"` : ''} topLeftCell="${colName(fc)}${fr + 1}" activePane="${fr && fc ? 'bottomRight' : fr ? 'bottomLeft' : 'topRight'}" state="frozen"/>`;
    }
    x += '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>';
    if (sh.cols && sh.cols.length) {
      x += '<cols>' + sh.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>';
    }
    x += '<sheetData>';
    rows.forEach((r, ri) => {
      const h = sh.rowHeights && sh.rowHeights[ri];
      x += `<row r="${ri + 1}"${h ? ` ht="${h}" customHeight="1"` : ''}>`;
      r.forEach((cell, ci) => {
        if (cell === null || cell === undefined) return;
        let v = cell, s = 0;
        if (typeof cell === 'object' && !Array.isArray(cell)) {
          v = cell.v; s = Math.max(0, STYLE_NAMES.indexOf(cell.s));
        }
        const ref = colName(ci) + (ri + 1);
        if (v === '' || v === null || v === undefined) {
          if (s) x += `<c r="${ref}" s="${s}"/>`;
        } else if (typeof v === 'number' && isFinite(v)) {
          x += `<c r="${ref}"${s ? ` s="${s}"` : ''}><v>${v}</v></c>`;
        } else {
          x += `<c r="${ref}"${s ? ` s="${s}"` : ''} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
        }
      });
      x += '</row>';
    });
    x += '</sheetData>';
    if (sh.merges && sh.merges.length) {
      x += `<mergeCells count="${sh.merges.length}">` + sh.merges.map(m => `<mergeCell ref="${m}"/>`).join('') + '</mergeCells>';
    }
    x += '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>';
    x += `<pageSetup paperSize="9" orientation="${sh.landscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>`;
    x += '</worksheet>';
    return x;
  }

  function build(sheets) {
    const used = new Set();
    const names = sheets.map((s, i) => {
      let n = String(s.name || 'Sheet' + (i + 1)).replace(/[\\\/\?\*\[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet' + (i + 1);
      let base = n, k = 2;
      while (used.has(n.toLowerCase())) { n = base.slice(0, 28) + ' ' + k++; }
      used.add(n.toLowerCase());
      return n;
    });
    const files = [];
    files.push({ name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>' });
    files.push({ name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' });
    files.push({ name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>' });
    files.push({ name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` });
    files.push({ name: 'xl/styles.xml', data: STYLES_XML });
    sheets.forEach((s, i) => files.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s) }));
    return zipStore(files);
  }

  // ---------- baca ----------
  async function inflateRaw(data) {
    if (typeof DecompressionStream === 'undefined') throw new Error('NO_DECOMPRESSION');
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function unzip(buf) {
    const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('BAD_ZIP');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const entries = {};
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('BAD_ZIP');
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      entries[name] = { method, csize, lho };
      p += 46 + nlen + elen + clen;
    }
    async function get(name) {
      const e = entries[name];
      if (!e) return null;
      const nlen = dv.getUint16(e.lho + 26, true), elen = dv.getUint16(e.lho + 28, true);
      const start = e.lho + 30 + nlen + elen;
      const raw = u8.subarray(start, start + e.csize);
      if (e.method === 0) return raw;
      if (e.method === 8) return inflateRaw(raw);
      throw new Error('BAD_METHOD');
    }
    return { names: Object.keys(entries), get };
  }
  function parseXml(str) {
    const doc = new DOMParser().parseFromString(str, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('BAD_XML');
    return doc;
  }
  function textOf(el) { // gabungkan semua <t>
    let s = '';
    const ts = el.getElementsByTagName('t');
    for (let i = 0; i < ts.length; i++) s += ts[i].textContent;
    return s;
  }
  /** Baca sheet pertama -> array of rows (array of string|number) */
  async function read(buf) {
    const zip = await unzip(buf);
    const wbBytes = await zip.get('xl/workbook.xml');
    if (!wbBytes) throw new Error('NOT_XLSX');
    let sheetPath = 'xl/worksheets/sheet1.xml';
    try {
      const wb = parseXml(dec.decode(wbBytes));
      const first = wb.getElementsByTagName('sheet')[0];
      const rid = first && (first.getAttribute('r:id') || first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
      const relBytes = await zip.get('xl/_rels/workbook.xml.rels');
      if (rid && relBytes) {
        const rels = parseXml(dec.decode(relBytes)).getElementsByTagName('Relationship');
        for (let i = 0; i < rels.length; i++) {
          if (rels[i].getAttribute('Id') === rid) {
            let t = rels[i].getAttribute('Target');
            sheetPath = t.startsWith('/') ? t.slice(1) : 'xl/' + t;
          }
        }
      }
    } catch (e) { /* pakai default */ }
    const shared = [];
    const ssBytes = await zip.get('xl/sharedStrings.xml');
    if (ssBytes) {
      const sis = parseXml(dec.decode(ssBytes)).getElementsByTagName('si');
      for (let i = 0; i < sis.length; i++) shared.push(textOf(sis[i]));
    }
    const shBytes = await zip.get(sheetPath);
    if (!shBytes) throw new Error('NO_SHEET');
    const sdoc = parseXml(dec.decode(shBytes));
    const rowEls = sdoc.getElementsByTagName('row');
    const out = [];
    for (let i = 0; i < rowEls.length; i++) {
      const rn = parseInt(rowEls[i].getAttribute('r'), 10);
      const ri = isNaN(rn) ? out.length : rn - 1;
      while (out.length < ri) out.push([]);
      const row = [];
      const cells = rowEls[i].getElementsByTagName('c');
      for (let j = 0; j < cells.length; j++) {
        const c = cells[j];
        const ci = colIndex(c.getAttribute('r') || '');
        const t = c.getAttribute('t');
        const vEl = c.getElementsByTagName('v')[0];
        let val = '';
        if (t === 's' && vEl) val = shared[parseInt(vEl.textContent, 10)] || '';
        else if (t === 'inlineStr') val = textOf(c);
        else if (t === 'str') val = vEl ? vEl.textContent : '';
        else if (t === 'b') val = vEl && vEl.textContent === '1' ? 'TRUE' : 'FALSE';
        else if (vEl) { const n = Number(vEl.textContent); val = isNaN(n) ? vEl.textContent : n; }
        while (row.length < ci) row.push('');
        row[ci] = val;
      }
      out[ri] = row;
    }
    for (let i = 0; i < out.length; i++) if (!out[i]) out[i] = [];
    return out;
  }

  // ---------- CSV ----------
  function parseCsv(text) {
    text = String(text).replace(/^﻿/, '');
    const first = text.split(/\r?\n/, 1)[0] || '';
    const counts = { ',': 0, ';': 0, '\t': 0 };
    let q = false;
    for (const ch of first) { if (ch === '"') q = !q; else if (!q && counts[ch] !== undefined) counts[ch]++; }
    const delim = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const rows = [];
    let row = [], cur = '', inQ = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
        else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); rows.push(row); row = []; cur = '';
      } else cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(c => String(c).trim() !== ''));
  }
  function toCsv(rows) {
    return '﻿' + rows.map(r => r.map(c => {
      const s = c === null || c === undefined ? '' : (typeof c === 'object' ? c.v : c);
      const t = String(s === undefined || s === null ? '' : s);
      return /[",;\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    }).join(',')).join('\r\n');
  }

  const XL = { build, read, parseCsv, toCsv, colName, STYLE_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = XL;
  root.XL = XL;
})(typeof window !== 'undefined' ? window : globalThis);
