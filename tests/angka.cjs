// Angka besar di kartu menghitung dari nol tiap ganti periode, tetapi tidak mengulang saat dasbor digambar ulang di belakang layar.
require('./_tema_kunci.cjs');
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');const ROOT=path.resolve(__dirname,'..');
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:406,height:904}});const err=[];p.on('pageerror',e=>err.push(e.message));
await p.route('https://bisnisku.test/**',r=>{const f=path.join(ROOT,new URL(r.request().url()).pathname);fs.existsSync(f)?r.fulfill({status:200,contentType:f.endsWith('.html')?'text/html':'application/octet-stream',body:fs.readFileSync(f)}):r.fulfill({status:404,body:''})});
await p.goto('https://bisnisku.test/index.html');await p.waitForTimeout(1500);
await p.evaluate(()=>{db.onb=1;ensureX();const c=dcols(),n=new Date();for(let i=0;i<40;i++)db.days[dk2(new Date(n.getFullYear(),n.getMonth(),n.getDate()-i))]={[c[0].id]:900000+i*7000};save()});
await p.reload();await p.waitForTimeout(6000);
const big=()=>p.evaluate(()=>+document.querySelector('#dhero .big').textContent.replace(/\D/g,''));
const ukur=async per=>{await p.evaluate(per=>document.querySelector('#dash .dper [data-p="'+per+'"]').click(),per);await p.waitForTimeout(400);const tengah=await big();await p.waitForTimeout(1800);return{tengah,akhir:await big()}};
const hasil={};for(const per of ['y','m','w','d'])hasil[per]=await ukur(per);
const latar=await p.evaluate(()=>{db.prof=db.prof||{};db.prof.name='Lapak Baru';renDash();return document.querySelector('#dhero .big').textContent.replace(/\D/g,'')});
await b.close();
const ok=Object.values(hasil).every(h=>h.akhir>0&&h.tengah<h.akhir)&&+latar===hasil.d.akhir&&!err.length;console.log(ok?'LULUS angka':'GAGAL angka',JSON.stringify(hasil),latar,err.join('|'));process.exit(ok?0:1)})();
