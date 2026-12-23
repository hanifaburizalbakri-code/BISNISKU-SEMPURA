// Tes tema Profesional dijalankan dengan sakelar PRO_TUTUP dibuka, supaya temanya tetap diuji selama ditutup.
const fs=require('fs'),path=require('path');
module.exports=(route,root)=>route.fulfill({status:200,contentType:'text/html',body:fs.readFileSync(path.join(root,'index.html'),'utf8').replace('window.PRO_TUTUP=true','window.PRO_TUTUP=false')});
