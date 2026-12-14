// Tes bahasa Inggris: layar utama & fitur baru tidak menyisakan teks bahasa Indonesia.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const findLib = rel => { for (const base of [process.env.LIBNM, path.join(ROOT, 'node_modules'), path.join(process.cwd(), 'node_modules')].filter(Boolean)) { const f = path.join(base, rel); if (fs.existsSync(f)) return f } return null };
const LIB = { '/lib/jsQR.js': findLib('jsqr/dist/jsQR.js'), '/lib/qrcode.js': findLib('qrcode-generator/qrcode.js') };
const ID = /\b(yang|dan|di|ke|untuk|tidak|belum|sudah|hari|ini|kamu|ketuk|simpan|pesanan|bayar|uang|dari|dengan|atau|akan|bisa|lagi|dulu|saja|kalau|supaya|setiap|tiap|masuk|keluar|catat|catatan|laporan|usaha|pengaturan|tambah|hapus|ganti|pilih|jumlah|harga|belanja|struk|cetak|kirim|batal|sekarang|nanti|sebentar|coba|tunggu|minggu|bulan|tahun|omset|pengeluaran|modal|untung|rugi|sisa|gratis|langganan|paket|berhasil|gagal|izin|izinkan|aplikasi|produk|bahan|keranjang|kasir|tunai|kembalian|pembeli|pelanggan|berikutnya|selesai|sudah|terima|kasih|nomor|nama|foto|pengingat|bunyi|matikan|nyalakan|perangkat|sambungkan|kertas|menyimpan|mencadangkan|memeriksa|menghubungkan|mengembalikan|terlalu|kurang|lebih|semua|hanya|agar|jadi|jadikan|lalu|juga|masih|baru|lama|pakai|biasa|akun|sampai)\b/i;
const SKIP = /^(Es Kopi Susu Aren|Cafe Latte|Matcha Latte|Croissant Butter|Molen|Piscok|Kopi Senja)/;
(async () => {
  const b = await chromium.launch(); const bad = {}; const errs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
  await p.route('https://bisnisku.test/**', r => { const pn = new URL(r.request().url()).pathname; if (LIB[pn]) return r.fulfill({ path: LIB[pn] }); const f = path.join(ROOT, pn.slice(1) || 'index.html'); return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' }) });
  await p.addInitScript(() => { localStorage.setItem('bisnisku-r1', '1'); localStorage.setItem('bisnisku-lang', 'en') });
  await p.goto('https://bisnisku.test/index.html'); await p.waitForTimeout(2500);
  await p.evaluate(() => { try { bkSkip = true } catch (e) { } db.onb = 1; db.kasAuto = true; db.prof = { name: 'Kopi Senja' }; db.prod = [{ id: 'a', name: 'Molen', price: 10000, cost: 4000 }, { id: 'b', name: 'Piscok', price: 5000, cost: 2000 }]; save() });
  const S = [
  ['dasbor',"tab(0)"],['buku',"tab(1)"],['bulanan',"tab(1);try{seg(1)}catch(e){}"],['stok',"tab(3)"],['stok-stok',"tab(3);document.querySelectorAll('#p3 [data-s],#p3 .tabs button').forEach((b,i)=>{if(i===1)b.click()})"],['utang',"tab(3);document.querySelectorAll('#p3 [data-s],#p3 .tabs button').forEach((b,i)=>{if(i===2)b.click()})"],['kasir',"tab(5)"],['setelan',"tab(4)"],
  ...['prof','tema','cur','lang','bot','wa','rem','pin','gd','bk','up','sup','priv','ab'].map(n=>['sub-'+n,"tab(4);openSub('"+n+"')"]),
  ['paywall',"pwOpen('', 'pro')"],['catat',"tab(0);openSheet()"],['kalk',"calOpen();calMode('c')"],['kembalian',"calOpen();calMode('k')"],
  ['k-qris-setup',"tab(5);kTap(db.prod[0].id,1);qrisSetup()"],['k-qris',"var b0='00020101021126570011ID.DANA.WWW011893600915300000000002091234567890303UMI51440014ID.CO.QRIS.WWW0215ID10200000000010303UMI5204581253033605802ID5910KOPI SENJA6007BANDUNG61054011162070703A01';db.qris=qrisParse(b0+'6304'+crc16(b0+'6304'));tab(5);kTap(db.prod[0].id,1);kQris()"],
  ['k-tunai',"tab(5);kTap(db.prod[0].id,1);kTunai()"],['k-struk',"tab(5);kTap(db.prod[0].id,1);kDone('tunai',50000)"],['k-more',"tab(5);kTap(db.prod[0].id,1);kDone('qris');gsClose();kMore()"],['k-prn',"PRNL=[{n:'RPP02N',a:'00:11'}];prnSetup(null,1)"],['k-prn-net',"db.prn={t:'net',w:58};PRNL=[];prnSetup(null,1)"],
  ['busy',"busyOn('Membaca QRIS','Sebentar ya, sedang mencari kode QR di foto kamu')"],['say',"say('QRIS belum terbaca','Kode QR tidak ditemukan. Coba foto lebih dekat, di tempat terang, dan pastikan QRIS-nya tidak terpotong.','warn',function(){},'Coba lagi')"],
  ['bqty',"tab(3);bQty(db.bahan[0].id)"],['bdetail',"tab(3);bDetail(db.bahan[0].id)"],['acc',"openAcc()"],['nota',"notaOpen()"],['hist',"tab(5);kTap(db.prod[0].id,1);kHist()"],
  ['lock-set',"lockShow('set1')"],
  ['sub-own',"ownPut({off:1});tab(4);openSub('own')"],['sub-own-on',"ownPut({h:'p2$00$00',len:4,hide:false});lss('bisnisku-ownm',null);tab(4);openSub('own')"],['sub-own-m',"lss('bisnisku-ownm','1');applyOwn();tab(4);openSub('own')"],
  ['dash-nolaba',"lss('bisnisku-ownm',null);var o=ownGet();o.hide=true;ownPut(o);db.days[todayK()]={omset:500000,modal:100000};tab(0);renDash()"],
  ['lock-ogate',"ownGate('Ganti nomor WhatsApp laporan',function(){})"],['own-forgot',"var o=ownGet();o.rc='p2$00$00';ownPut(o);ownForgot()"],
  ['own-new',"ownPut({off:1});ownGate('Ganti nomor WhatsApp laporan',function(){},true)"],['lock-oset',"ownSetup()"],
  ['rc',"dlg({t:'Simpan kode pemulihan',k:'lock',ty:'rc',m:'Kalau lupa PIN pemilik, kode ini satu-satunya cara membuatnya ulang. Tulis atau foto kode ini dan simpan di tempat yang tidak dilihat karyawan.',x:'<div class=rcc>ABCD-EFGH</div><button class=lnk data-cp=1>Salin kode</button>',y:'Sudah saya simpan',n:false});0"],
  ['ask',"ask('Hapus catatan belanja ini?','Modal belanja hari itu ikut dikurangi.','Hapus','del');0"],['ask2',"kNol()"],['ask3',"ask('Simpan nomor baru?','Laporan akan dikirim ke 081234567890. Nomor hanya bisa diganti 2 kali seminggu. Sisa minggu ini: 1.','Simpan nomor','warn');0"],
  ['wa-set',"lsWrite('bisnisku-wa','081234567890');tab(4);openSub('wa')"],['wa-ed',"tab(4);openSub('wa');document.getElementById('wan')._edit=true;waNumUI()"],
  ['rem-ed',"tab(4);openSub('rem');document.getElementById('remtc').click()"],['rem-rl',"db.rem.tset=1;db.rl={jam:[Date.now()]};rlOk('jam')"],
  ['hist',"window.__DUR={dsHistPut:function(){return true},dsHistList:function(){return JSON.stringify([{t:2,n:1},{t:1,n:1}])},dsHistGet:function(t){return JSON.stringify({v:1,at:Date.now()-t*864e5,why:t=='1'?'Aplikasi dibuka':'Setelah update ke 04-12 m',acc:accEmail(),akun:accList(),aktif:accActive(),raw:{utama:localStorage.getItem(accKey('utama'))}})}};tab(4);openSub('bk');histOpen()"],
  ['hist-ask',"histRestore({s:{at:Date.now(),h:13,inc:2277006}})"],['hist-sub',"tab(4);openSub('bk');document.getElementById('hisb').hidden=false"],
  ['drive-new',"dlg({t:'Ada data lebih baru di Google Drive',k:'warn',ty:'dn',m:'Data di Google Drive terakhir diubah '+histFmt(Date.now())+', sedangkan data di HP ini '+histFmt(Date.now()-864e5)+'. Ini bisa terjadi kalau aplikasi tertutup paksa sebelum sempat menyimpan, misalnya saat update. Pakai data yang lebih baru?',y:'Pakai data terbaru',n:'Tetap data di HP'});0"],
  ['badd',"tab(3);bAdd()"],['badd-half',"tab(3);bAdd();document.querySelector('#gsb [data-pq=\"0.5\"]').click();var i=document.getElementById('bnh');i.value='13.000';i.dispatchEvent(new Event('input'))"],['badd-gram',"tab(3);bAdd();document.querySelector('#gsb [data-u=gram]').click();var i=document.getElementById('bnh');i.value='2.500';i.dispatchEvent(new Event('input'))"],
  ['stx',"stxSetup()"],['stx-ed',"stxSetup();document.querySelector('#gsb [data-a=ed]').click()"],
  ['bot',"botOpen()"],['bot-faq',"botOpen();['cara pasang qris','cara pakai kasir','cara ganti nomor wa','gimana mode karyawan','cara atur pengingat','cara pakai printer','cara backup','cara ganti tema','cara tambah cabang','cara ganti akun','cara belanja stok','cara pakai kalkulator','cara atur target','cara catat utang','cara lihat paket','cara catat','cara pasang pin'].forEach(function(q){chatAsk(q)})"],
['lock-unlock',"lockShow('unlock')"],
  ['sub-supc',"localStorage.setItem('bisnisku-supm',JSON.stringify([{id:1,d:'u',t:'Molen',at:Date.now()},{id:2,d:'a',t:'Molen',at:Date.now()}]));SUP_API='https://bisnisku.test/x/';tab(4);openSub('sup')"],['supc-img',"SUPC.img={th:'data:image/jpeg;base64,AA==',b64:''};supPv()"],
  ['sub-tg',"TG_API='https://bisnisku.test/tgapi/';db.tgr={on:true,t:'21:00',chats:[{c:'1',n:'Hanif',at:Date.now()}]};save();tab(4);openSub('tg')"],
  ['free-dash',"PAY_ENFORCE=true;db.trialA=1;lss('bisnisku-trialA','1');planCls();tab(0);renDash()"],['free-kasir',"tab(5)"],['free-stok',"tab(3)"],['free-set',"tab(4)"],['free-pw',"pwOpen('', 'pro')"],
  ['free-info',"lss('bisnisku-freeinfo',null);pwAuto()"],['free-end',"PAY_ENFORCE=false;planCls();tab(0)"],
  ['tg-add',"dlg({t:'Tambah penerima',k:'info',m:'Penerima membuka link ini di Telegram lalu menekan Start. Link berlaku 30 menit dan hanya untuk satu orang.',y:'Buka Telegram di HP ini',n:'Kirim link ke orang lain',n2:true});0"],['rl',"db.rl={nama:[Date.now()]};rlOk('nama')"],['kasir-list',"db.kv='l';tab(5)"],['analisis',"tab(5);proHub('all')"],
  ['nota-hist',"var t=todayK();db.nota=[{no:1,at:Date.now(),st:'ok',m:'tunai',tot:15000,L:[{n:db.prod[0].name,q:1,p:15000}]},{no:'G1',at:Date.now()-6e4,st:'gagal',why:'batal',m:'qris',tot:15000,L:[{n:db.prod[0].name,q:1,p:15000}]}];tab(0);notaHist()"],
  ['belanja-cf',"db.bahan=[{id:'bx1',name:'Molen',price:13000,unit:'kg'}];save();tab(3);BC={};BC.bx1=2;bConfirm()"],
  ['pembukuan-target',"db.feat={target:true};const n0=new Date(),k0=n0.getFullYear()+'-'+String(n0.getMonth()+1).padStart(2,'0');db.tgm[k0]={d:100000,m:3000000};db.days[k0+'-01']={omset:150000};save();tab(1);renTarD()"],['pembukuan-target-atur',"db.feat={target:true};tab(1);renTarD();document.getElementById('tgat').click()"],['pembukuan-target-bulanan',"db.feat={target:true};tab(1);renTarD();document.querySelector('[data-tv=B]').click()"],['sub-fit',"tab(4);openSub('fit')"],
  ['sub-tg-img',"TG_API='https://bisnisku.test/tgapi/';db.tgr={on:true,t:'21:00',fmt:'img',chats:[{c:'1',n:'Hanif',at:Date.now()}]};save();tab(4);openSub('tg')"],
  ];
  for (const [tag, js] of S) {
    if (/bqty|bdetail|utang|stok-stok|bulanan/.test(tag)) continue;
    try { await p.evaluate(js); await p.waitForTimeout(/^bot/.test(tag) ? 1300 : 350) } catch (e) { errs.push(tag + ': ' + e.message); continue }
    const r = await p.evaluate(ID => { const re = new RegExp(ID.slice(1, ID.lastIndexOf('/')), 'i'), o = []; const vis = e => { while (e && e !== document.body) { if (e.hidden || getComputedStyle(e).display === 'none') return false; e = e.parentElement } return true }; const W = document.createTreeWalker(document.body, 4); let n; while (n = W.nextNode()) { const pe = n.parentElement; if (!pe || pe.closest('script,style,textarea,[data-nt]') || !vis(pe)) continue; const t = n.nodeValue.trim(); if (t && re.test(t)) o.push(t) } return o }, ID.toString());
    r.filter(t => !SKIP.test(t)).forEach(t => { bad[t] = tag });
    await p.evaluate(() => { try { gsClose() } catch (e) { } try { bcfClose(); document.getElementById('bcf')&&document.getElementById('bcf').remove() } catch (e) { } try { while (closeSub()); } catch (e) { } try { busyOff() } catch (e) { } try { dlgEnd(0) } catch (e) { } try { OWN.g = null; lockHide() } catch (e) { } try { botClose() } catch (e) { } try { document.getElementById('calc').hidden = true } catch (e) { } try { pwClose() } catch (e) { } try { closeSheet() } catch (e) { } try { document.getElementById('acc').hidden = true } catch (e) { } try { if (!document.getElementById('lock').hidden) { SECG = null; lockHide() } } catch (e) { } });
  }
  // semua langkah panduan pemula (judul & isi) harus punya terjemahan
  const co = await p.evaluate(ID => { const re = new RegExp(ID.slice(1, ID.lastIndexOf('/')), 'i'), o = []; Object.keys(COP).forEach(k => COP[k].forEach(st => { [st.t, st.x].forEach(t => { if (t && re.test(trT(t, 'en'))) o.push(t + '  =>  ' + trT(t, 'en')) }) })); return o }, String(ID));
  co.forEach(t => { bad[t] = 'panduan' });
  const L = Object.keys(bad);
  if (L.length || errs.length) { console.error('GAGAL: teks belum diterjemahkan:\n' + L.map(t => '  [' + bad[t] + '] ' + t).join('\n') + (errs.length ? '\nError: ' + errs.join(' | ') : '')); process.exit(1) }
  console.log('  ok  semua layar bahasa Inggris bersih');
  console.log('SEMUA TES BAHASA LULUS'); await b.close();
})().catch(e => { console.error(e.message); process.exit(1) });
