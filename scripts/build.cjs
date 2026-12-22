'use strict';
const fs=require('node:fs'),p=require('node:path'),base=p.join(__dirname,'..');
const read=n=>fs.readFileSync(p.join(base,n),'utf8').replace(/\r\n/g,'\n').trimEnd();
const demo=read('examples/estuary-chapters.txt');
let html=read('src/shell.html');
const parts={CSS:read('src/style.css'),ENGINE:read('src/engine.js'),APP:read('src/app.js').replace('/*%%DEMO%%*/',()=>JSON.stringify(demo))};
for(const [k,v] of Object.entries(parts))html=html.replace('/*%%'+k+'%%*/',()=>v);
if(/\/\*%%[A-Z]+%%\*\//.test(html))throw Error('Unreplaced placeholder.');
const result=html+'\n',target=p.join(base,'Quirestep.html');
if(process.argv.includes('--check')){if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==result)throw Error('Quirestep.html differs. Run npm run build.');}
else fs.writeFileSync(target,result);
