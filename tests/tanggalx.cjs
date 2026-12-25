// Grafik > Kustom: tombol X menutup pemilih tanggal dalam sekali ketuk, juga setelah lembar lain pernah dibuka.
require('./_tema_kunci.cjs');
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');const ROOT=path.resolve(__dirname,'..');
let gagal=0;const ok=(c,m)=>{console.log((c?'  ok  ':'GAGAL ')+m);if(!c)gagal++};
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:390,height:844}});const err=[];p.on('pageerror',e=>err.push(e.message));p.setDefaultTimeout(8000);
await p.route('https://bisnisku.test/**',r=>{const f=path.join(ROOT,new URL(r.request().url()).pathname);fs.existsSync(f)?r.fulfill({status:200,contentType:f.endsWith('.html')?'text/html':'application/octet-stream',body:fs.readFileSync(f)}):r.fulfill({status:404,body:''})});
await p.goto('https://bisnisku.test/index.html');await p.waitForTimeout(3000);
await p.evaluate(()=>{const g=document.getElementById('glog');if(g)g.remove();['lock','dlg'].forEach(i=>{const e=document.getElementById(i);if(e)e.hidden=true});db.onb=1;ensureX();tab(0);renDash()});await p.waitForTimeout(600);
const tutup=()=>p.evaluate(()=>document.getElementById('rgp').hidden),buka=async()=>{await p.evaluate(()=>document.querySelector('#dch [data-rg="c"]').click());await p.waitForTimeout(450)},x=async()=>{await p.click('#rgx');await p.waitForTimeout(250)};
await buka();ok(!await tutup(),'Kustom membuka pemilih tanggal');await x();ok(await tutup(),'X sekali ketuk langsung menutup');
await buka();await x();ok(await tutup(),'buka lagi, X tetap sekali ketuk');
await p.evaluate(()=>{qeOpen();qeClose()});await p.waitForTimeout(400);await buka();await x();ok(await tutup(),'setelah Catat dibuka-tutup, X tetap sekali ketuk');
await buka();const t=await p.evaluate(()=>{const L=[...document.querySelectorAll('#rgb button:not([disabled])')].slice(-2);L.forEach(b=>b.click());return L.map(b=>b.dataset.k)});await p.click('#rgs');await p.waitForTimeout(400);
ok(await tutup()&&await p.evaluate(()=>DRG)==='c','Simpan menutup dan rentang terpakai ('+t.length+' tanggal)');
await buka();await x();ok(await tutup()&&await p.evaluate(()=>document.documentElement.dataset.tab)==='0','setelah Simpan, X sekali ketuk dan tetap di Dasbor');
await buka();const k=await p.evaluate(()=>window.onBackKey());await p.waitForTimeout(200);ok(k===true&&await tutup(),'tombol kembali HP menutup');
await buka();await p.evaluate(()=>{document.getElementById('lock').hidden=false;history.back()});await p.waitForTimeout(300);ok(!await tutup(),'saat layar PIN terkunci, tidak ada yang tertutup di belakangnya');
ok(!err.length,'tanpa error '+err.join('|'));await b.close();console.log(gagal?'GAGAL tanggalx':'LULUS tanggalx');process.exit(gagal?1:0)})().catch(e=>{console.log('GAGAL',e.message);process.exit(1)});
