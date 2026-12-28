// Pemeriksaan statis alarm aplikasi palsu: kode Android memanggil alamat yang benar-benar ada di server, hanya saat terdeteksi palsu, tanpa data pribadi.
const fs = require('fs');
const bw = fs.readFileSync(__dirname + '/../.github/workflows/build.yml', 'utf8');
const idx = fs.readFileSync(__dirname + '/../worker/src/index.js', 'utf8');
const app = fs.readFileSync(__dirname + '/../index.html', 'utf8');
function ok(c, m) { if (!c) { console.error('GAGAL: ' + m); process.exit(1) } console.log('  ok  ' + m) }
const url = (bw.match(/https:\/\/[a-z0-9.-]+\.workers\.dev\/v1\/sup\/alarm/) || [])[0];
ok(!!url, 'kode Android punya alamat alarm');
const host = url.split('/v1')[0];
ok(app.includes(host + '/v1/sup/'), 'alamat server di Android sama dengan alamat server di aplikasi');
ok(/p === '\/v1\/sup\/alarm'/.test(idx), 'server punya jalur /v1/sup/alarm');
ok((bw.match(/laporPalsu\(\);/g) || []).length === 1, 'laporPalsu() dipanggil di satu tempat saja');
ok(/if \(tampered\(\)\) \{\n\s+laporPalsu\(\);/.test(bw), 'laporPalsu() hanya dipanggil saat tampered() benar');
ok(/tamperWhy = "isi"/.test(bw) && /tamperWhy = "ttd"/.test(bw) && /tamperWhy = "cek"/.test(bw), 'tiga alasan: isi diubah, tanda tangan beda, pengecekan gagal');
const fn = bw.slice(bw.indexOf('private void laporPalsu()'), bw.indexOf('private void laporPalsu()') + 1800);
ok(!/getAccounts|getDeviceId|getLine1Number|accountName|email/i.test(fn), 'tidak membaca akun, email, atau nomor HP');
ok(/ANDROID_ID/.test(fn) && /SHA-256/.test(fn), 'kode HP berupa hash, bukan ID asli');
// tanda "laporan harian sudah terkirim" per cabang: cabang lain di HP yang sama tidak boleh ikut dianggap terkirim
ok(/if \(tgSudah\(t, today\) \|\|/.test(bw) && /putString\("done", today\)\.putString\("done_id", b\.optString\("id"\)\)/.test(bw) && /String tgDone\(\) \{[^\n]*tgSudah\(/.test(bw), 'tanda terkirim memakai id cabang');
console.log('SEMUA TES ALARM ANDROID LULUS');
