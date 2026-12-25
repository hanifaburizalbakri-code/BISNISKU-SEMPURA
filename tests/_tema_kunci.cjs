// Tes yang ditulis untuk tampilan Hitam Putih: index.html disajikan dengan sakelar PRO_TUTUP ditutup.
const fs = require('fs'), asli = fs.readFileSync;
fs.readFileSync = function (f, ...a) {
  const r = asli.call(fs, f, ...a);
  if (!String(f).endsWith('index.html')) return r;
  const t = String(r).replace('window.PRO_TUTUP=false', 'window.PRO_TUTUP=true');
  return typeof r === 'string' ? t : Buffer.from(t);
};
// untuk tes yang menyajikan berkas lewat path/stream: sajikan index.html yang sakelarnya sudah ditutup
module.exports = (serve, root) => route => new URL(route.request().url()).pathname === '/index.html'
  ? route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(require('path').join(root, 'index.html'), 'utf8') })
  : serve(route);
