// Bantuan tes: dialog konfirmasi bergaya aplikasi (#dlg) otomatis disetujui, seperti dulu dialog bawaan HP di-accept.
// Pesan biasa (say) tidak ikut ditutup supaya isinya bisa diperiksa.
module.exports.autoYes = p => p.addInitScript(() => {
  setInterval(() => { const d = document.getElementById('dlg'); if (d && !d.hidden && d.dataset.ty === 'ask' && !window.__noYes) { const b = d.querySelector('[data-v="1"]'); if (b) b.click() } }, 50);
});
// teks dialog yang sedang tampil ('' kalau tidak ada)
module.exports.dlgText = p => p.evaluate(() => { const d = document.getElementById('dlg'); return d && !d.hidden ? d.innerText : '' });
