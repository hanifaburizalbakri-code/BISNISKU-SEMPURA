// Sakelar PRO_TUTUP: tema Profesional dikunci, semua paket memakai Hitam Putih, pilihan lama tidak dihapus.
require('./_tema_kunci.cjs');
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');const ROOT=path.resolve(__dirname,'..');
const ok=(c,m)=>{if(!c)throw new Error('GAGAL: '+m);console.log('  ok  '+m)};
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:390,height:844}});const err=[];p.on('pageerror',e=>err.push(e.message));let buka=false;
await p.route('https://bisnisku.test/**',r=>{const f=path.join(ROOT,new URL(r.request().url()).pathname);if(!fs.existsSync(f))return r.fulfill({status:404,body:''});let body=fs.readFileSync(f);if(buka&&f.endsWith('index.html'))body=body.toString().replace('window.PRO_TUTUP=true','window.PRO_TUTUP=false');r.fulfill({status:200,contentType:f.endsWith('.html')?'text/html':'application/octet-stream',body})});
const st=()=>p.evaluate(()=>({gaya:document.documentElement.getAttribute('data-style'),simpan:db.style}));
await p.goto('https://bisnisku.test/index.html');await p.waitForTimeout(1500);await p.evaluate(()=>{db.onb=1;db.style='modern';save()});await p.reload();await p.waitForTimeout(3000);
let s=await st();ok(s.gaya==='warna'&&s.simpan==='modern','pengguna Profesional melihat Hitam Putih, pilihannya tetap tersimpan');
await p.evaluate(()=>document.querySelector('#tsel [data-v="modern"]').click());await p.waitForTimeout(500);
ok((await st()).gaya==='warna','ketuk Profesional tidak mengganti tema');
ok(await p.evaluate(()=>{const b=document.querySelector('#tsel [data-v="modern"]'),f=document.querySelector('#tsel [data-v="foto"]');return /Lagi diperbaiki/.test(b.textContent)&&!!b.querySelector('svg')&&!b.classList.contains('lk')&&!f.classList.contains('lk')&&f.getAttribute('aria-pressed')==='true'}),'Profesional bergambar kunci, Hitam Putih terpilih dan tanpa label Max');
buka=true;await p.reload();await p.waitForTimeout(3000);s=await st();ok(s.gaya==='modern','sakelar dibuka: tema Profesional kembali seperti semula');
ok(!err.length,'tanpa error '+err.join('|'));await b.close();console.log('LULUS kunci tema')})().catch(e=>{console.log(e.message);process.exit(1)});
