'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),pw=require('playwright');
const base=path.join(__dirname,'..'),url=pathToFileURL(path.join(base,'Quirestep.html')).href,which=process.env.BROWSER||'chromium',out=process.env.OUT||path.join(base,'test-output');
let checks=0,scans=0,downloads=0,requests=[],errors=[];const reports={};
function eq(a,b,msg){checks++;assert.deepEqual(a,b,msg);}function ok(a,msg){checks++;assert.ok(a,msg);}
async function go(){
  await fs.mkdir(out,{recursive:true});const exe=process.env.BROWSER_PATH||undefined;
  const b=await pw[which].launch({headless:true,executablePath:exe,...(which==='chromium'?{args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking']}: {})});
  const ctxSet={offline:true,acceptDownloads:true,locale:'en-US',timezoneId:'America/New_York',reducedMotion:'reduce'};
  const observe=p=>{p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});};
  const axe=async(p,tag)=>{await p.addScriptTag({path:process.env.AXE_CORE||require.resolve('axe-core/axe.min.js')});
    const issues=await p.evaluate(async()=>{const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return r.violations.map(i=>[i.id,i.nodes.map(n=>n.target)]);});
    eq(issues,[],'axe '+tag);scans++;};
  async function download(p,id){const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#'+id).click()]);downloads++;return {s:await fs.readFile(await dl.path(),'utf8'),name:dl.suggestedFilename()};}
  try{
    const c=await b.newContext({...ctxSet,viewport:{width:1400,height:1000}}),p=await c.newPage();observe(p);await p.goto(url);
    const $=id=>p.locator('#'+id);
    eq(await p.title(),'Quirestep · Book club reading planner');eq(await $('bookTitle').innerText(),'The Estuary Atlas');
    eq(await p.locator('.meeting').count(),4);eq(await p.locator('.pill').allTextContents(),['55 pp.','47 pp.','46 pp.','52 pp.']);ok((await $('outcome').innerText()).includes('102 to 55'));
    await $('date').fill('2027-02-04');eq(await p.locator('.dateline').first().innerText(),'Thu, Feb 4, 2027');eq(await p.locator('.dateline').last().innerText(),'Thu, Feb 25, 2027');
    await $('date').blur();await p.screenshot({path:path.join(out,which+'-desk.png')});await axe(p,'desktop');
    const summary=p.locator('.meeting > summary').first();await summary.focus();await p.keyboard.press('Enter');eq(await p.locator('.meeting').first().getAttribute('open'),'');eq(await p.locator('.meeting').first().locator('li:visible').count(),5);
    await p.keyboard.press('Space');eq(await p.locator('.meeting').first().getAttribute('open'),null);
    await $('jumpEditor').focus();await p.keyboard.press('Enter');eq(await p.evaluate(()=>document.activeElement.id),'title');
    const lengths=await $('lines').inputValue();await $('mode').selectOption('starts');eq(await $('firstBox').isVisible(),false);eq(await $('lastBox').isVisible(),true);
    eq(await $('lastPage').inputValue(),'200');ok((await $('lines').inputValue()).includes('The Drowned Road | 103'));eq(await p.locator('.pill').allTextContents(),['55 pp.','47 pp.','46 pp.','52 pp.']);
    await $('mode').selectOption('lengths');eq((await $('lines').inputValue()).trim(),lengths.trim());
    await $('lines').fill('Red | 12\nBlue | oops');eq(await $('empty').isVisible(),true);eq(await $('ical').isVisible(),false);ok((await $('formError').textContent()).includes('Line 2'));eq(await $('lines').getAttribute('aria-invalid'),'true');
    await $('mode').selectOption('starts');eq(await $('mode').inputValue(),'lengths');ok((await $('announce').innerText()).includes('Fix the chapter list'));await $('fix').click();eq(await p.evaluate(()=>document.activeElement.id),'lines');
    await axe(p,'invalid list');await p.reload();eq(await $('lines').inputValue(),'Red | 12\nBlue | oops');eq(await $('empty').isVisible(),true);
    await $('lines').fill('A | 12\nB | 6\nC | 23');await $('meetings').fill('2');await $('cadence').fill('14');await $('firstPage').fill('17');
    await $('title').fill('The & <River> / "Notes"');eq(await $('bookTitle').innerText(),'The & <River> / "Notes"');eq(await $('bookTitle').locator('*').count(),0);
    eq(await p.locator('.pill').allTextContents(),['18 pp.','23 pp.']);eq(await p.locator('.dateline').last().innerText(),'Thu, Feb 18, 2027');eq(await $('lines').getAttribute('aria-invalid'),null);
    const one=await download(p,'txt');ok(one.name.endsWith('reading plan.txt'));ok(!one.name.includes('/'));ok(one.s.includes('A · pp. 17–28'));ok(one.s.includes('C · pp. 35–57'));
    const two=await download(p,'ical');ok(two.name.endsWith('.ics'));ok(two.s.includes('DTEND;VALUE=DATE:20270219'));eq((two.s.match(/BEGIN:VEVENT/g)||[]).length,2);
    await $('draftTools').locator('summary').click();const three=await download(p,'saveDraft');const saved=JSON.parse(three.s);eq(saved.settings.firstPage,'17');eq(saved.version,1);ok(saved.settings.id.length>=6);
    await $('reset').click();eq(await $('confirmReset').isVisible(),true);eq(await p.evaluate(()=>document.activeElement.id),'noReset');await $('noReset').click();eq(await $('title').inputValue(),saved.settings.title);
    await $('reset').click();await $('yesReset').click();eq(await $('title').inputValue(),'The Estuary Atlas');await $('draftFile').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{')});
    await p.waitForFunction(()=>document.querySelector('#announce').textContent.includes('not valid JSON'));eq(await $('title').inputValue(),'The Estuary Atlas');
    await $('draftFile').setInputFiles({name:'future.json',mimeType:'application/json',buffer:Buffer.from('{"version":22}')});await p.waitForFunction(()=>document.querySelector('#announce').textContent.includes('Not a Quirestep'));eq(await $('title').inputValue(),'The Estuary Atlas');
    await $('draftFile').setInputFiles({name:'big.json',mimeType:'application/json',buffer:Buffer.alloc(125001,32)});await p.waitForFunction(()=>document.querySelector('#announce').textContent.includes('125 KB'));eq(await $('title').inputValue(),'The Estuary Atlas');
    await $('draftFile').setInputFiles({name:'mybook.json',mimeType:'application/json',buffer:Buffer.from(three.s)});await p.waitForFunction(()=>document.querySelector('#title').value.includes('River'));eq(await $('lines').inputValue(),saved.settings.lines);eq(await $('firstPage').inputValue(),'17');
    await p.reload();eq(await $('title').inputValue(),saved.settings.title);eq(await p.locator('.pill').allTextContents(),['18 pp.','23 pp.']);
    await p.evaluate(()=>{window.print=()=>{window.__printed=[...document.querySelectorAll('.meeting')].map(x=>x.open);};});await $('print').click();eq(await p.evaluate(()=>window.__printed),[true,true]);eq(await p.locator('.meeting[open]').count(),0);
    for(const width of [280,320,333,355,360,375,390,412,430,500,580,640,659,660,661,690,720,768,800,801,900,1024,1100,1366,1440,1920]){
      await p.setViewportSize({width,height:850});const metrics=await p.evaluate(()=>({vw:document.documentElement.clientWidth,doc:document.documentElement.scrollWidth,
        a:document.querySelector('#editor').getBoundingClientRect().width,b:document.querySelector('#results').getBoundingClientRect().width}));
      eq(metrics.doc<=metrics.vw+1,true,'no horizontal scroll '+width);ok(metrics.a>0&&metrics.b>0,'both regions '+width);
    }
    await p.setViewportSize({width:390,height:844});await $('jumpEditor').click();ok(await $('title').isVisible());eq(await p.evaluate(()=>document.activeElement.id),'title');await axe(p,'narrow');
    await $('draftTools').locator('summary').click();await $('reset').click();await $('yesReset').click();await $('date').fill('2027-02-04');await $('date').blur();await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:path.join(out,which+'-phone.png')});
    await $('mode').selectOption('starts');await $('lastPage').fill('190');eq(await $('empty').isVisible(),true);eq(await $('lastPage').getAttribute('aria-invalid'),'true');await $('lastPage').fill('200');eq(await p.locator('.pill').count(),4);
    if(which==='chromium'){
      await p.emulateMedia({media:'print'});eq(await $('editor').isVisible(),false);eq(await $('ical').isVisible(),false);
      await p.pdf({path:path.join(out,'reading-plan.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});await p.emulateMedia({media:'screen'});eq(await $('editor').isVisible(),true);
    }
    await $('mode').selectOption('lengths');await $('lines').fill(Array.from({length:120},(_,i)=>'Long chapter '+(i+1)+' | '+(100+(i%7))).join('\n'));await $('meetings').fill('24');
    eq(await p.locator('.barrow').count(),24);eq(await p.locator('.meeting').count(),24);await $('meetings').fill('25');eq(await $('empty').isVisible(),true);await $('meetings').fill('1');eq(await p.locator('.meeting').count(),1);
    await $('viewPlan').click();eq(await p.evaluate(()=>document.activeElement.id),'results');
    await $('newPlan').click();eq(await p.evaluate(()=>document.activeElement.id),'blankNo');await $('blankNo').click();eq(await $('title').inputValue(),'The Estuary Atlas');
    await $('newPlan').click();await $('blankYes').click();eq(await $('title').inputValue(),'');eq(await $('lines').inputValue(),'');eq(await p.evaluate(()=>document.activeElement.id),'title');eq(await $('empty').isVisible(),true);
    await $('title').fill('Tide Watch');await $('lines').fill('Dawn | 5');await $('meetings').fill('1');eq(await p.locator('.pill').allTextContents(),['5 pp.']);ok(!(await download(p,'ical')).s.includes(saved.settings.id));
    await c.close();const obs=await b.newContext({...ctxSet,viewport:{width:360,height:740},hasTouch:true});const mobile=await obs.newPage();observe(mobile);await mobile.goto(url);
    await mobile.locator('.meeting > summary').nth(2).tap();eq(await mobile.locator('.meeting').nth(2).locator('li:visible').count(),1);await mobile.locator('#jumpEditor').tap();eq(await mobile.evaluate(()=>document.activeElement.id),'title');
    await mobile.locator('#cadence').fill('28');eq(await mobile.locator('.meeting').count(),4);await obs.close();
    const m=await b.newContext({...ctxSet});await m.addInitScript(()=>{Storage.prototype.setItem=function(){throw new DOMException('Storage disabled','QuotaExceededError');};});
    const mp=await m.newPage();observe(mp);await mp.goto(url);ok((await mp.locator('#saveStatus').innerText()).includes('Memory only'));eq(await mp.locator('.meeting').count(),4);eq((await download(mp,'txt')).s.includes('The Estuary Atlas'),true);await m.close();
    const broken=await b.newContext({...ctxSet});await broken.addInitScript(()=>{localStorage.setItem('quirestep.reading-desk.v1','broken');});const bp=await broken.newPage();observe(bp);await bp.goto(url);
    ok((await bp.locator('#announce').textContent()).includes('could not be read'));eq(await bp.locator('.meeting').count(),4);eq(await bp.locator('#saveStatus').innerText(),'Sample · not saved');await broken.close();
    eq(requests,[],'no HTTP(S) calls');eq(errors,[],'no browser errors');Object.assign(reports,{browser:which,version:b.version(),checks,axeScans:scans,downloads,widths:26,externalRequests:requests.length,pageOrConsoleErrors:errors.length});
    await fs.writeFile(path.join(out,which+'-qa.json'),JSON.stringify(reports,null,2)+'\n');console.log(JSON.stringify(reports));
  }finally{await b.close();}
}
go().catch(e=>{console.error(e);process.exitCode=1;});
