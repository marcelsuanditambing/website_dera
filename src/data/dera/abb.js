// Penjelasan 12 ABB DERA (paragraf di bawah Tabel III.20, subbab III.4.8),
// diambil dari dera.json: { 'ABB-01': { nama, fungsi }, ... }
import dera from './dera.json';

const POLA = /^(ABB-\d{2})\s+([^.;:]{2,90}?), yaitu (.+)$/s;
export const ABB = {};

(function cari(x) {
  if (Array.isArray(x)) x.forEach(cari);
  else if (x && typeof x === 'object') {
    if (x.t === 'p') {
      const m = POLA.exec(x.v);
      if (m) ABB[m[1]] = { nama: m[2], fungsi: m[3].charAt(0).toUpperCase() + m[3].slice(1) };
    }
    Object.values(x).forEach(cari);
  }
})(dera);

/** Teks singkat untuk tooltip, mis. "ABB-04 Gambaran situasi bersama: Aplikasi yang ..." */
export function keteranganAbb(kode) {
  const a = ABB[kode];
  return a ? `${kode} ${a.nama}: ${a.fungsi}` : '';
}
