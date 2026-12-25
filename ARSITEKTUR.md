# Arsitektur Bisnisku

Dokumen ini menjelaskan cara Bisnisku menyimpan dan mengelola data. Baca dulu sebelum mengubah apa pun yang berhubungan dengan penyimpanan, backup, atau langganan.

## Gambaran besar

- **Aplikasi web satu file**: `index.html` berisi tampilan dan seluruh logika pembukuan.
- **Pembungkus Android**: Capacitor 8. `MainActivity.java` dibuat oleh `.github/workflows/build.yml` dan menyediakan jembatan `BisnisAndroid` (enkripsi, Google Drive, Google Play Billing, sidik jari, mikrofon, file, WhatsApp, cek keaslian).
- **Prinsip**: local-first. Data utama ada di HP. Google Drive hanya untuk backup dan pemulihan, bukan akun.

## Lapisan data

```
Fitur (dasbor, pembukuan, kasir, ...)
      │  baca/ubah objek `db`, lalu panggil save()
      ▼
Store  (satu-satunya pintu baca/tulis data usaha)
      │  read / write / readRaw / writeRaw / remove / list / active / exportAll / snapshot / on
      ▼
lsRead / lsWrite  (enkripsi + tulis aman)
      ▼
localStorage WebView  (isi terenkripsi "enc1:..." di Android)
```

- Fitur **tidak boleh** memanggil `localStorage` langsung untuk data usaha. Pakai `db` + `save()`, atau `Store`.
- `Store.write(id, obj)` menaikkan `obj._m.rev`, mencatat `obj._m.at` (waktu) dan `obj._m.dev` (ID perangkat acak). Ini disiapkan untuk sinkron antar-HP di masa depan (deteksi bentrok per revisi).
- Simpan tanpa perubahan tidak menulis ulang (revisi tetap).
- `Store.on(fn)` memberi tahu setiap perubahan (`write`, `replace`, `remove`). Nanti dipakai oleh backend cloud untuk mengirim perubahan.

### Kunci penyimpanan

| Kunci | Isi | Terenkripsi |
|---|---|---|
| `laporan-lapak-v2` | data usaha utama | ya |
| `laporan-lapak-v2::<id>` | data cabang / usaha lain | ya |
| `bisnisku-akun` | daftar usaha `[{id,name}]` | tidak (hanya nama) |
| `bisnisku-akun-aktif` | id usaha yang sedang dibuka | tidak |
| `bisnisku-snap` + `-d` | salinan otomatis harian usaha aktif | ya |
| `bisnisku-rb` | salinan pengaman sebelum pemulihan Drive (7 hari) | isi mentah yang sudah terenkripsi |
| `bisnisku-pin` | hash PIN (PBKDF2-SHA256, garam acak) | ya |
| `bisnisku-wa` | nomor WA laporan | ya |
| `bisnisku-ent` | cache status langganan dari Google Play | tidak (dibenahi di Tahap 4) |
| `bisnisku-dev` | ID perangkat acak | tidak |

## Enkripsi

- AES-256-GCM, kunci dibuat dan disimpan di **Android Keystore** (`bisnisku_data`), tidak bisa diekspor.
- `lsWrite` di Android **wajib** mengenkripsi. Kalau enkripsi gagal, tidak menulis dan memunculkan peringatan. Teks biasa hanya dipakai di browser (pratinjau dan tes).
- Setelah menulis, isi dibaca ulang; dekripsi penuh dicek berkala. Kalau tidak cocok, isi lama dikembalikan.
- Kalau kunci Keystore hilang (`LOADERR`), aplikasi tidak menimpa data lama dan menampilkan layar pemulihan.

## Versi format data

- `db.sv` = versi format. Sekarang **2**.
- Data tanpa `sv` dianggap versi 1 dan dimigrasi oleh `migrate()`: salinan dibuat dulu lewat `Store.snapshot`, lalu `fixDb()`, lalu `sv` dinaikkan. Kalau gagal, data dikembalikan dan tidak disimpan.
- Aturan untuk migrasi berikutnya: naikkan `SV`, tambahkan langkah di `migrate()` yang hanya berjalan untuk `from < versi baru`, dan uji dengan data lama di `tests/storage.cjs`.

## Backup Google Drive (format v2)

```
{ app:'bisnisku', v:2, at, appv, sv, dev, akun, aktif,
  data: { <id>: "<teks JSON usaha>" },
  n:    { <id>: {h: jumlah hari, p: produk, u: utang} },
  sha:  SHA-256 dari [v, at, akun, aktif, data] }
```

- Disimpan di folder tersembunyi `appDataFolder`, ditandai `appProperties.bk = '1'`. 3 cadangan terakhir disimpan.
- Pemulihan: cek checksum dan jumlah catatan, buat salinan pengaman semua usaha, tulis, cek ulang, batal dan kembalikan persis kalau gagal. Usaha yang hanya ada di HP tidak dihapus.
- Format v1 (satu file `bisnisku-cadangan.json`) tetap bisa dipulihkan.

## Akun Google & simpan otomatis

- Wajib masuk Google di aplikasi Android (layar `#glog`). Akun dipilih lewat pemilih akun Android (`BisnisAndroid.gdLogin`), email disimpan terenkripsi di `bisnisku-gacc` dan di preferensi native (`akun`), token Drive diminta untuk akun itu (`setAccount`).
- Simpan otomatis: setiap perubahan (`Store.on`) dijadwalkan disimpan ke Drive 1 menit kemudian; langsung disimpan saat aplikasi ditinggalkan atau internet kembali.
- Drive menyimpan 3 versi terbaru + 1 versi per hari (8 hari terakhir).
- Masuk di HP baru: data Drive dikembalikan otomatis. HP dan Drive sama-sama punya data: pengguna memilih, yang lain tetap jadi cadangan.
- Ganti akun: data disimpan dulu ke akun lama (wajib berhasil), lalu data akun baru dipakai. Keluar: simpan dulu (wajib berhasil), lalu data dihapus dari HP.
- Tidak ada server Bisnisku. Data hanya di HP dan di Google Drive milik pengguna.

## Rencana ke depan (belum dibangun)

- **Akun Bisnisku / Google Sign-In**: identitas pengguna. Data tetap local-first.
- **Database cloud**: backend baru di belakang `Store` (mis. dokumen per usaha dengan `_m.rev`). Data tiap pengguna terisolasi per akun.
- **Sinkron antar-HP**: kirim perubahan dari `Store.on`, tarik perubahan berdasarkan revisi, selesaikan bentrok per usaha.

## Tampilan (tema)

- 4 tema: **Profesional** (`modern`), **Clean** (`tinta`, bawaan), **Simple** (`simple`), **Dari foto profil** (`foto`, memakai CSS `warna`).
- Mode gelap semua tema: latar hitam pekat. Clean tetap oranye, Simple tetap coral, Profesional aksen putih.
- Ganti tema = fitur **Max** (masa coba 7 hari boleh). Selain itu tampil Profesional. Pilihan user tetap di `db.style`; tema yang tampil dihitung `effStyle()`.
- Ikon aplikasi ikut tema lewat activity-alias `IkonPro/IkonClean/IkonSimple/IkonFoto`, diganti saat aplikasi ditinggalkan (`onStop`).
- Rumus warna 60/30/10: aksen **hanya** di tombol utama. Huruf: Inter + Lora miring (lokal, folder `fonts/`).
- Widget dasbor bisa dipindah & disembunyikan (`db.dlay = {o: urutan, h: tersembunyi}`), kartu laba selalu tampil.
- **Tema biru baru** (`modern`, masih dikunci `PRO_TUTUP`): dipasang per halaman. Sudah: Dasbor dan menu bawah. CSS di blok "TEMA BIRU PROFESIONAL", semua nama kelas berawalan `zb-`. JS di blok "TEMA BIRU: Dasbor" (`brHero`, `brChart`, `brPie`, `brRec`, `brBub`), dipanggil dari `dHero`, `dChart`, dan seterusnya kalau `biru()`. Hitungan memakai fungsi yang sama dengan Hitam Putih.
- CSS: `<style id="tinta">`, `<style id="simple">`, `<style id="gerak">` (animasi + gelap Profesional/Foto + atur dasbor).

## Tes

| Berkas | Isi |
|---|---|
| `tests/smoke.cjs` | alur utama aplikasi |
| `tests/storage.cjs` | enkripsi wajib, tulis aman, memori penuh, migrasi, PIN, kunci hilang |
| `tests/backup.cjs` | backup & pemulihan Drive (Drive tiruan) |
| `tests/store.cjs` | lapisan Store |
| `tests/billing.cjs` | langganan Google Play (tiruan) |
| `tests/tema.cjs` | tema, mode gelap, kunci tema per paket, widget dasbor |
| `tests/biru.cjs` | tema biru: angka Dasbor sama dengan Hitam Putih, menu, target, tombol kembali, karyawan, paket Free, HP kecil |
| `tests/robotai.cjs` | robot dibantu AI: izin dulu, satu kalimat satu kali kirim, data pribadi tidak dikirim, gagal jaringan, laba khusus pemilik |
| `tests/bebanlayar.cjs` | beban gambar halaman Buku (kepala tabel tidak boleh hilang) |
| `tests/bandingbulan.cjs` | banding bulan lalu di tanggal yang sama (Dasbor dan robot) |
| `tests/akun.cjs` | masuk Google, simpan otomatis, HP baru, ganti akun, keluar |
| job `emulator` di build.yml | APK dibuka di emulator Android 14 |

Jalankan lokal: `node tests/<berkas>.cjs` (butuh Playwright).
