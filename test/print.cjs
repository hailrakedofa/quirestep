'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),cp=require('node:child_process'),{pathToFileURL}=require('node:url');
const dir=path.join(__dirname,'..'),output=process.env.OUT||path.join(dir,'test-output');let checks=0;
async function main(){
  await fs.mkdir(output,{recursive:true});const b=await chromium.launch({executablePath:process.env.BROWSER_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
    const p=await b.newPage({offline:true,locale:'en-US'});await p.goto(pathToFileURL(path.join(dir,'Quirestep.html')).href);await p.locator('#date').fill('2027-02-04');
    const sample=(await fs.readFile(path.join(dir,'examples/estuary-chapters.txt'),'utf8')).trim().split('\n').map(x=>x.split(' | ')[0]);
    const results=[];
    async function pdf(name,format,chapters,expectedText,minimum,maximum){
      const f=path.join(output,name+'.pdf');await p.pdf({path:f,format,preferCSSPageSize:true,printBackground:true});
      const s=cp.execFileSync('pdftotext',['-layout',f,'-'],{encoding:'utf8'}),n=Number(cp.execFileSync('pdfinfo',[f],{encoding:'utf8'}).match(/^Pages:\s+(\d+)/m)[1]);
      for(const text of [...chapters,...expectedText]){assert.ok(s.includes(text),'Missing from print: '+text);checks++;}
      for(const text of ['AUTO-UPDATES','Save calendar','Start a blank book']){assert.ok(!s.includes(text),'Unexpected control in print: '+text);checks++;}
      assert.ok(n>=minimum&&n<=maximum,'Unexpected page count '+n);checks++;results.push({format,chapters:chapters.length,pages:n});
    }
    await pdf('sample-a4','A4',sample,['pp. 1–10','pp. 191–200','55 pp.','47 pp.','46 pp.','52 pp.','Thu, Feb 25, 2027'],1,1);
    await pdf('sample-letter','Letter',sample,['02','03','pp. 103–148'],1,1);
    const labels=Array.from({length:120},(_,i)=>'Section '+String(i+1).padStart(3,'0')+' in the sample');await p.locator('#lines').fill(labels.map((x,i)=>x+' | '+(i%5+1)).join('\n'));await p.locator('#meetings').fill('1');
    await pdf('large-a4','A4',labels,['pp. 1–360','360 pp.'],2,8);await p.locator('#meetings').fill('24');await pdf('large-letter','Letter',labels,['pp. 356–360','24 meetings'],2,12);
    const report={checks,results};await fs.writeFile(path.join(output,'print-qa.json'),JSON.stringify(report,null,2)+'\n');console.log(report);
  }finally{await b.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
