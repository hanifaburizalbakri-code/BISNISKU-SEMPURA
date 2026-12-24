// Robot Bisnisku: AI hanya menerjemahkan kalimat pengguna jadi satu perintah dari daftar di bawah.
// AI tidak menghitung, tidak menerima isi catatan, dan tulisannya tidak pernah dikirim ke aplikasi: jawabannya disaring dulu oleh rapikan().
// Isi kalimat tidak disimpan dan tidak boleh ditulis ke log.
export const MODEL = ['@cf/aisingapore/gemma-sea-lion-v4-27b-it', '@cf/zai-org/glm-4.7-flash'];
export const BATAS_AKUN = 30;      // kalimat per akun per hari
export const BATAS_UNIT = 9300;    // jaga di bawah jatah gratis Cloudflare (10.000 unit per hari)
const TAKSIR = 25;                 // unit yang dipesan dulu sebelum pemakaian aslinya diketahui
const HARI = 864e5;

const BLN = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
const WAKTU = ['hari_ini', 'kemarin', 'minggu_ini', 'minggu_lalu', '7_hari', 'bulan_ini', 'bulan_lalu', 'tahun_ini', 'tahun_lalu'];
export const CARA = ['produk', 'qris', 'printer', 'kasir', 'kalkulator', 'karyawan', 'cadangan_data', 'pengingat', 'kirim_laporan', 'pin', 'tema', 'cabang', 'akun_google', 'stok', 'target', 'paket', 'catat', 'ubah_catatan'];
export const ARTI = ['omset', 'laba_kotor', 'laba_bersih', 'margin', 'markup', 'hpp', 'titik_impas', 'arus_kas', 'prive', 'aset', 'utang', 'piutang'];
const POLOS = ['ramai', 'kondisi', 'target', 'stok', 'terlaris', 'terbesar', 'prediksi', 'saran', 'impas', 'belum_dicatat', 'cek_angka', 'laporan', 'mampu'];
const UMUM = ['omset', 'laba', 'pengeluaran'];

export function perintah(kolom) {
  return `Ubah kalimat pemilik warung (gaul, Jawa, Sunda, Betawi, Melayu, Inggris) jadi SATU JSON datar satu baris untuk aplikasi pembukuan. Jangan menghitung atau mengarang angka.
Contoh: {"aksi":"tanya","apa":"omset","kapan":"kemarin"}
aksi (dan kunci lain yang diisi):
tanya (apa,kapan): tanya angka
banding (kapan,banding): dua waktu, mana lebih baik
isi (apa,kapan,jumlah,mode): catat atau betulkan angka, atau cerita habis beli, bayar, laku
hapus (apa,kapan): hapus atau kosongkan; apa "semua" kalau tidak disebut
andai (apa,mode,jumlah): harga berubah. apa harga (jualan) atau bahan (tepung, minyak); mode naik/turun, atau jadi (dijual 12rb = jadi 12000)
cukup_hari (jumlah): uang segini tahan berapa hari
mampu: sanggup beli barang atau gaji orang?
impas: jual berapa biar balik modal
ramai: hari ramai, sepi, enaknya libur
terlaris: produk paling laku
terbesar: pengeluaran terbesar, boros di mana
kondisi: keadaan usaha, kenapa untung kecil
stok: bahan habis atau masih ada
laporan: minta dibuatkan atau dikirimi laporan
prediksi: kira-kira akhir bulan
target, saran, belum_dicatat, cek_angka
cara (topik): cara pakai aplikasi, atau ada yang macet. topik: ${CARA.join(',')}. Sembunyikan laba = karyawan. HP hilang = cadangan_data
arti (topik): arti atau beda istilah. topik: ${ARTI.join(',')}
lain: di luar usaha, tidak jelas
apa: ${UMUM.concat(kolom).join(', ')}. Laku, jualan, pemasukan, uang masuk = omset. Untung, cuan, bathi, bersih, sisa, rekap, "dapat berapa", "entuk piro" = laba. Beli barang tanpa kolom jelas = pengeluaran
kapan: ${WAKTU.join(',')},tgl_5,bln_oktober. Dari senin = minggu_ini. Tidak disebut = hari_ini
mode isi: tambah = uang baru, ganti = membetulkan, total = jumlah seluruhnya
jumlah: angka penuh (50rb = 50000), null kalau tidak ada`;
}

// Kalimat dibungkus supaya AI menerjemahkannya, bukan mengobrol dengannya.
export const bungkus = t => 'Kalimat: "' + String(t).replace(/["\n\r]/g, ' ') + '"\nJSON:';

// Nama kolom dari aplikasi: pendek, tanpa baris baru atau tanda kutip, paling banyak 12.
export function kolomRapi(k) {
  const L = [];
  for (const x of Array.isArray(k) ? k : []) {
    const s = String(x == null ? '' : x).replace(/[^\p{L}\p{N} &.\-/]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 24);
    if (s && !UMUM.includes(s.toLowerCase()) && !L.includes(s)) L.push(s);
    if (L.length >= 12) break;
  }
  return L;
}

const waktu = w => {
  const s = String(w || '').toLowerCase();
  if (WAKTU.includes(s)) return s;
  const t = s.match(/^tgl_(\d{1,2})$/); if (t && +t[1] >= 1 && +t[1] <= 31) return 'tgl_' + (+t[1]);
  const b = s.match(/^bln_([a-z]+)$/); if (b && BLN.includes(b[1])) return s;
  return '';
};

// Hanya nilai dari daftar yang lolos. Apa pun di luar itu jadi "lain", jadi robot biasa yang menjawab.
export function rapikan(teks, kolom) {
  const LAIN = { aksi: 'lain' };
  let o; try { o = JSON.parse(String(teks).slice(0, 1000).match(/\{[\s\S]*\}/)[0]); } catch (e) { return LAIN; }
  if (!o || typeof o !== 'object') return LAIN;
  for (const x of Object.values(o)) if (x && typeof x === 'object' && !Array.isArray(x)) o = { ...x, ...o }; // kadang isiannya dibungkus sekali lagi
  const a = String(o.aksi || '');
  if (POLOS.includes(a)) return a === 'laporan' ? { aksi: a, kapan: waktu(o.kapan) || 'hari_ini' } : { aksi: a };
  if (a === 'sembunyikan') return { aksi: 'cara', topik: ['karyawan'] };
  const n = Number(o.jumlah), jumlah = Number.isFinite(n) && n > 0 && n <= 1e11 ? Math.round(n) : null;
  const apaS = String(o.apa || '').replace(/_/g, ' ').trim().toLowerCase(), kol = kolom.find(k => k.toLowerCase() === apaS), apa = UMUM.includes(apaS) ? apaS : kol || '';
  const kapan = waktu(o.kapan) || (o.kapan ? '' : 'hari_ini');
  if (a === 'tanya') return apa && kapan ? { aksi: a, apa, kapan } : LAIN;
  if (a === 'banding') { const P = String(o.kapan || '').split(',').concat(String(o.banding || '').split(',')).map(x => waktu(x.trim())).filter((x, i, L) => x && L.indexOf(x) === i); return P.length === 2 ? { aksi: a, kapan: P[0], banding: P[1] } : LAIN; }
  if (a === 'isi') { if (!apa || !kapan) return LAIN; const mode = ['tambah', 'ganti', 'total'].includes(o.mode) ? o.mode : 'tambah'; return { aksi: a, apa: apa === 'laba' ? 'omset' : apa, kapan, jumlah, mode }; }
  if (a === 'hapus') return kapan && apa !== 'laba' ? { aksi: a, apa: apa || 'semua', kapan } : LAIN;
  if (a === 'andai' && !UMUM.includes(apaS)) { const m = String(o.mode || ''), ap = !apaS || apaS === 'harga' || /jual|produk|menu/.test(apaS) ? 'harga' : 'bahan'; /* "harga tepung" = harga bahan */ return ['naik', 'turun', 'jadi'].includes(m) && jumlah ? { aksi: a, apa: ap, mode: m, jumlah } : LAIN; }
  if (a === 'cukup_hari') return jumlah ? { aksi: a, jumlah } : LAIN;
  if (a === 'cara' || a === 'arti') { const L = String(o.topik || o.apa || '').toLowerCase().split(/[,/]| dan /).map(x => x.trim().replace(/ /g, '_')).map(x => x === 'laba' && a === 'arti' ? 'laba_bersih' : x).filter(x => (a === 'cara' ? CARA : ARTI).includes(x)).slice(0, a === 'cara' ? 1 : 2); return L.length ? { aksi: a, topik: L } : LAIN; }
  return LAIN;
}

const isi = r => { const c = r && r.choices && r.choices[0] && r.choices[0].message; return (c && c.content) || (r && typeof r.response === 'string' ? r.response : '') || ''; };

// Menanyakan ke AI, paling lama `maks` ms. Kalau model pertama gagal, sekali coba model kedua. Mengembalikan { cmd, unit } atau null.
export async function pahami(AI, teks, kolom, maks = 6000) {
  const mulai = Date.now();
  for (const m of MODEL) {
    const sisa = maks - (Date.now() - mulai); if (sisa < 800) return null;
    const opt = { messages: [{ role: 'system', content: perintah(kolom) }, { role: 'user', content: bungkus(teks) }], max_tokens: 80, temperature: 0 };
    if (/glm/.test(m)) opt.chat_template_kwargs = { enable_thinking: false };
    let t; const batas = new Promise((_, x) => { t = setTimeout(() => x(new Error('lama')), sisa); });
    try {
      const r = await Promise.race([AI.run(m, opt), batas]), s = isi(r);
      if (!s) throw new Error('kosong');
      const u = Number(r.usage && r.usage.neurons);
      return { cmd: rapikan(s, kolom), unit: u > 0 && u < 1000 ? u : TAKSIR };
    } catch (e) { if (e && e.message === 'lama') return null; } finally { clearTimeout(t); }
  }
  return null;
}

// Satu Durable Object: berapa kali tiap akun memakai AI hari ini. Hanya kode acak dan jumlahnya, dihapus begitu ganti hari (jam 7 pagi WIB, sama dengan jatah Cloudflare).
export class AiHub {
  constructor(ctx) {
    this.sql = (q, ...b) => ctx.storage.sql.exec(q, ...b).toArray(); this.now = () => Date.now();
    this.sql('CREATE TABLE IF NOT EXISTS pakai (k TEXT PRIMARY KEY, h INTEGER NOT NULL, n INTEGER NOT NULL)');
    this.sql('CREATE TABLE IF NOT EXISTS total (h INTEGER PRIMARY KEY, u REAL NOT NULL)');
  }
  async fetch(req) {
    const b = await req.json(), p = new URL(req.url).pathname, h = Math.floor(this.now() / HARI), J = o => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
    if (!/^[0-9a-f]{64}$/.test(String(b.k || ''))) return J({ ok: false, code: 'format_salah' });
    this.sql('DELETE FROM pakai WHERE h <> ?', h); this.sql('DELETE FROM total WHERE h <> ?', h);
    const n = (this.sql('SELECT n FROM pakai WHERE k = ?', b.k)[0] || { n: 0 }).n, u = (this.sql('SELECT u FROM total WHERE h = ?', h)[0] || { u: 0 }).u;
    if (p === '/sisa') return J({ ok: true, sisa: BATAS_AKUN - n });
    if (p === '/ambil') {
      if (n >= BATAS_AKUN) return J({ ok: false, code: 'jatah_habis', sisa: 0 });
      if (u + TAKSIR > BATAS_UNIT) return J({ ok: false, code: 'jatah_umum_habis', sisa: BATAS_AKUN - n });
      this.sql('INSERT INTO pakai (k, h, n) VALUES (?, ?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1', b.k, h);
      this.sql('INSERT INTO total (h, u) VALUES (?, ?) ON CONFLICT(h) DO UPDATE SET u = u + ?', h, TAKSIR, TAKSIR);
      return J({ ok: true, sisa: BATAS_AKUN - n - 1, h });
    }
    // selesai: pesanan unit diganti pemakaian asli. Gagal: jatah akun dikembalikan (unit tetap dihitung, karena AI bisa saja sudah bekerja).
    if (p === '/selesai' && b.h === h) { this.sql('UPDATE total SET u = MAX(0, u + ?) WHERE h = ?', Number(b.unit) - TAKSIR || 0, h); return J({ ok: true }); }
    if (p === '/batal' && b.h === h) { this.sql('UPDATE pakai SET n = MAX(0, n - 1) WHERE k = ?', b.k); return J({ ok: true, sisa: BATAS_AKUN - Math.max(0, n - 1) }); }
    return J({ ok: true });
  }
}
