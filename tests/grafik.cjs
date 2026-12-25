// Grafik dasbor tidak boleh mengulang animasi (jatuh ke nol) saat dasbor digambar ulang di belakang layar.
require('./_tema_kunci.cjs');
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');const ROOT=path.resolve(__dirname,'..');
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:406,height:904}});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.route('https://bisnisku.test/**',r=>{const f=path.join(ROOT,new URL(r.request().url()).pathname);fs.existsSync(f)?r.fulfill({status:200,contentType:f.endsWith('.html')?'text/html':'application/octet-stream',body:fs.readFileSync(f)}):r.fulfill({status:404,body:''})});
await p.goto('https://bisnisku.test/index.html');await p.waitForTimeout(1500);
await p.evaluate(()=>{db.onb=1;ensureX();const c=dcols(),n=new Date();for(let i=0;i<10;i++)db.days[dk2(new Date(n.getFullYear(),n.getMonth(),n.getDate()-i))]={[c[0].id]:900000+i*7000};save()});
await p.reload();await p.waitForTimeout(5000);
const r=await p.evaluate(async()=>{const t=()=>Math.round([...document.querySelectorAll('#dch .dbars i')].reduce((a,i)=>a+i.getBoundingClientRect().height,0));const awal=t();db.prof=db.prof||{};db.prof.name='Lapak Baru';renDash();const sesudah=t();return{awal,sesudah}});
await b.close();
const ok=r.awal>0&&r.sesudah>=r.awal*0.9&&!err.length;console.log(ok?'LULUS grafik':'GAGAL grafik',JSON.stringify(r),err.join('|'));process.exit(ok?0:1)})();
