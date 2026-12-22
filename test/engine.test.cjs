'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process');
const q=require('../src/engine.js'), base=path.join(__dirname,'..');
const d={title:'The Estuary Atlas',mode:'lengths',firstPage:'1',lastPage:'200',cadence:'7',meetings:'4',date:'2027-02-04',lines:fs.readFileSync(path.join(base,'examples/estuary-chapters.txt'),'utf8')};
const p=q.plan(d);
test('Synthetic field guide reduces the busiest meeting 102 → 55, with all ranges contiguous',()=>{
  assert.deepEqual(p.meetings.map(m=>[m.a,m.b,m.first,m.last,m.pages,m.date]),[[0,5,1,55,55,'2027-02-04'],[5,7,56,102,47,'2027-02-11'],[7,8,103,148,46,'2027-02-18'],[8,12,149,200,52,'2027-02-25']]);
  assert.deepEqual([p.total,p.naivePeak,p.peak,p.saved],[200,102,55,47]);assert.equal(p.meetings.flatMap(m=>m.chapters).length,p.ch.length);
});
function oracle(x,k){
  const total=x.reduce((a,b)=>a+b,0),ans=[];
  function choose(pos,left,groups){
    if(left===1){const g=[...groups,x.slice(pos).reduce((a,b)=>a+b,0)];ans.push([Math.max(...g),g.reduce((sum,s)=>sum+(s*k-total)**2,0)]);return;}
    let sum=0;for(let i=pos;i<=x.length-left;i++){sum+=x[i];choose(i+1,left-1,[...groups,sum]);}
  }
  choose(0,k,[]);return ans.sort((a,b)=>a[0]-b[0]||a[1]-b[1])[0];
}
test('Enumerating all weights 1–3 in lengths 1–6 verifies optimum peak AND secondary objective on 6,015 partitions',()=>{
  let count=0;for(let n=1;n<=6;n++)for(let i=0;i<3**n;i++){
    const x=Array.from({length:n},(_,j)=>1+Math.floor(i/3**j)%3);
    for(let k=1;k<=n;k++){const z=q.layout(x,k);assert.deepEqual([z.peak,z.score],oracle(x,k));assert.equal(z.groups.length,k);count++;}
  }assert.equal(count,6015);
});
test('900 independently enumerated, seeded uneven-book schedules; no omitted, split, or repeated chapter',()=>{
  let rng=88224;const random=n=>(rng=(Math.imul(rng,1664525)+1013904223)>>>0)%n;
  for(let i=0;i<900;i++){const n=1+random(10),k=1+random(n),x=Array.from({length:n},()=>1+random(250));const z=q.layout(x,k);
    assert.deepEqual([z.peak,z.score],oracle(x,k));let next=0;z.groups.forEach(([a,b])=>{assert.equal(a,next);assert.ok(b>a);next=b;});assert.equal(next,n);}
});
test('Tie handling is deterministic and lower variance wins among same-peak plans',()=>{
  assert.deepEqual(q.layout([1,1,1],2).groups,[[0,1],[1,3]]);const x=[1,7,2,2,1,1,4],k=3;assert.deepEqual([q.layout(x,k).peak,q.layout(x,k).score],oracle(x,k));
  const z=q.layout([1,1,1,10],3);assert.equal(z.score,oracle([1,1,1,10],3)[1]);assert.equal(z.peak,10);
});
test('120 chapters, largest admissible page counts, exact totals and safe integer score at maximum input limits',()=>{
  const z=q.plan({...d,lines:Array.from({length:120},(_,i)=>'Section '+(i+1)+' | '+(i===1?1:20000)).join('\n'),meetings:'24'});
  assert.equal(z.total,2380001);assert.equal(z.meetings.length,24);assert.ok(Number.isSafeInteger(z.score));assert.ok(z.peak<=z.naivePeak);assert.equal(z.meetings.at(-1).last,z.total);
});
test('Counts ↔ printed starts preserves edition page offsets, Unicode names, blanks, and interior separators',()=>{
  const input={...d,firstPage:'23',lines:'  Préface | I   | 2\r\n\r\nあさ🌒 | 4\nFin | 1\n',meetings:'2'}, z=q.plan(input), starts=q.convert(input,'starts'),back=q.convert(starts,'lengths');
  assert.equal(starts.lines,'Préface | I | 23\nあさ🌒 | 25\nFin | 29');assert.equal(starts.lastPage,'29');assert.deepEqual(q.plan(starts),z);assert.deepEqual(q.plan(back),z);
});
test('Real calendar dates, leap-year boundaries, US/EU daylight-saving dates and exclusive year bound are UTC civil dates',()=>{
  for(const [s,n,t] of [['2024-02-28',1,'2024-02-29'],['2025-02-28',1,'2025-03-01'],['2027-03-13',2,'2027-03-15'],['2027-10-30',2,'2027-11-01'],['2027-12-31',1,'2028-01-01'],['9999-12-30',1,'9999-12-31']])assert.equal(q.shift(s,n),t);
  assert.throws(()=>q.plan({...d,date:'9999-12-31',meetings:1}),/year 9999/);
  const single=q.plan({...d,lines:'Solo | 1',meetings:'1',date:'9999-12-30'});assert.match(q.asCalendar(single,'f0000d','20270201T090000Z'),/DTEND;VALUE=DATE:99991231/);
});
test('Rejects wrong dates, ambiguous row values, overflows, empty fields, nonincreasing contents, and overlong lists with precise field IDs',()=>{
  const cases=[
    ['lines',{lines:'a|1\n\nb|frog'},'Line 3'],['lines',{lines:'Intro'},'Line 1'],['lines',{lines:'  | 1'},'Line 1'],['lines',{lines:'nul\u0000 x|1'},'Line 1'],['lines',{lines:'A|2.5'},'Line 1'],
    ['lines',{lines:'A|2e2'},'Line 1'],['lines',{lines:'A|20,000'},'Line 1'],['lines',{lines:'A|-1'},'Line 1'],['lines',{lines:'A|20001'},'Line 1'],['lines',{lines:'   '},'1 and 120'],
    ['lines',{lines:'a|1\n'.repeat(121)},'1 and 120'],['lines',{lines:'x'.repeat(24001)},'24,000'],['lines',{lines:'x'.repeat(121)+'|1'},'120 characters'],
    ['lines',{lines:'a|5\nb|5',mode:'starts',lastPage:'9'},'Line 2'],['lines',{lines:'a|4\nb|20005',mode:'starts',lastPage:'30002'},'line 1'],['lastPage',{lines:'a|5\nb|9',mode:'starts',lastPage:'8'},'line 2'],['lastPage',{mode:'starts',lines:'a|42',lastPage:'8'},'Last printed'],['lastPage',{mode:'starts',lines:'a|1',lastPage:'20001'},'line 1'],
    ['firstPage',{firstPage:'3000000'},'exceed'],['firstPage',{firstPage:'0'},'First printed'],['meetings',{meetings:25},'choose'],['meetings',{meetings:0},'choose'],['cadence',{cadence:367},'366'],['date',{date:'2027-02-29'},'real calendar'],['date',{date:'2024-13-32'},'real calendar'],['date',{date:'0001-01-02'},'years'],['title',{title:' \t'},'title'],['title',{title:'a\nb'},'control'],['mode',{mode:'pages'},'Choose']
  ];
  for(const [field,patch,contains] of cases){assert.throws(()=>q.plan({...d,...patch}),e=>e instanceof q.InputError&&e.field===field&&e.message.includes(contains),JSON.stringify(patch).slice(0,220));}
});
test('Text handout contains full chapter list, ordered dates, zero-based-free printed page ranges, and correct newlines',()=>{
  const txt=q.asText(p);assert.match(txt,/200 pages · 4 meetings/);assert.ok(txt.endsWith('\n'));p.ch.forEach(c=>assert.ok(txt.includes(c.name+' · pp. '+c.first+'–'+c.last)));assert.ok(!/\r/.test(txt));
});
test('iCalendar safely escapes free text, uses all-day dates, and folds UTF-8 octets with CRLF',()=>{
  const long='🌉'.repeat(23)+' é; cliff, \\';const z=q.plan({...d,lines:long+'|1\nAgain|1',meetings:2,title:'Folds, Notes; and \\ Ropes',date:'2028-02-29'});
  const bytes=q.asCalendar(z,'same-id-42','20271221T090000Z');let ls=bytes.split('\r\n');assert.equal(ls.pop(),'');assert.ok(ls.every(s=>Buffer.byteLength(s)<=75));assert.ok(ls.some(s=>s.startsWith(' ')));assert.ok(!bytes.replaceAll('\r\n','').match(/[\r\n]/));assert.ok(!bytes.includes('\uFFFD'));
  const round=bytes.replace(/\r\n /g,'');assert.ok(round.includes('DTSTART;VALUE=DATE:20280229\r\nDTEND;VALUE=DATE:20280301'));assert.match(round,/SUMMARY:Folds\\, Notes\\; and \\\\ Ropes · meeting 1/);assert.ok(round.includes('🌉'.repeat(23)+' é\\; cliff\\, \\\\'));assert.equal((round.match(/BEGIN:VEVENT/g)||[]).length,2);assert.equal((round.match(/UID:same-id-42-/g)||[]).length,2);
  assert.equal(bytes,q.asCalendar(z,'same-id-42','20271221T090000Z'));assert.throws(()=>q.asCalendar(z,'bad\r\nuid','20271221T090000Z'));assert.throws(()=>q.asCalendar(z,'same-id','bad'));
});
test('Compiled HTML is reproducible and embeds the same source, with no runtime external file references',()=>{
  cp.execFileSync(process.execPath,[path.join(base,'scripts/build.cjs'),'--check']);const html=fs.readFileSync(path.join(base,'Quirestep.html'),'utf8');
  const code=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];assert.equal(code.length,2);const ctx={TextEncoder};vm.createContext(ctx);vm.runInContext(code[0][1],ctx);assert.equal(ctx.Quirestep.plan(d).peak,55);
  assert.doesNotMatch(html,/<(?:script|link|img)[^>]+(?:src|href)="(?:https?:|\/\/)/i);assert.ok(html.includes("connect-src 'none'"));
});
