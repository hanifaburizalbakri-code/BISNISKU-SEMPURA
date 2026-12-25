// daftar baru: layar "Kenalin tokomu" muncul walau HP ini sudah pernah memakai Bisnisku.
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');const ROOT=path.join(__dirname,'..');
let gagal=0;const ok=(c,m)=>{console.log((c?'✓ ':'✗ ')+m);if(!c)gagal++};
(async()=>{const b=await chromium.launch();
for(const [nama,L] of [['akun Google baru',0],['sudah pernah punya nama toko di HP',1]]){
  const p=await b.newPage({viewport:{width:390,height:844}});const E=[];p.on('pageerror',e=>E.push(e.message));
  await p.route('https://bisnisku.test/**',r=>{const f=path.join(ROOT,new URL(r.request().url()).pathname);fs.existsSync(f)?r.fulfill(/html$/.test(f)?{contentType:'text/html; charset=utf-8',body:fs.readFileSync(f)}:{path:f}):r.fulfill({status:404,body:''})});
  await p.goto('https://bisnisku.test/index.html');await p.waitForTimeout(3500);
  await p.evaluate(L=>{localStorage.setItem('bisnisku-kenal','2');if(L){db.prof={name:'Toko Lama'};save()}window.gLogin=()=>Promise.resolve('baru@contoh.id');window.gdTok=()=>Promise.resolve('t');window.gdList=()=>Promise.resolve([]);window.gdBest=()=>Promise.resolve(null);glogShow()},L);
  await p.waitForTimeout(400);
  await p.evaluate(()=>loginStart('first'));await p.waitForTimeout(1500);
  const ada=await p.evaluate(()=>!!document.getElementById('knl'));
  ok(ada===!L,nama+': layar nama toko '+(L?'tidak muncul':'muncul'));ok(!E.length,'tanpa error '+E.join(';'));await p.close()}
await b.close();process.exit(gagal?1:0)})();
