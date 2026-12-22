/* Quirestep's deterministic reading-plan engine; no I/O or dependencies. */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Quirestep = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const MAX_CH=120, MAX_MEET=24, MAX_PAGES=20000, MAX_PAGE_NO=3000000, DAY=86400000;
  class InputError extends Error {
    constructor(field,message){ super(message); this.name='InputError'; this.field=field; }
  }
  const bad=(f,msg)=>{throw new InputError(f,msg);};
  const integer=(x,lo,hi,f,msg)=>{const s=String(x).trim(); if(!/^[0-9]+$/.test(s)||+s<lo||+s>hi)bad(f,msg);return +s;};
  function dateValue(s) {
    if(!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s)||s<'1000-01-01'||s>'9999-12-31')bad('date','Enter a valid first meeting date (years 1000–9999).');
    const d=new Date(s+'T00:00:00.000Z');
    if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s)bad('date','Enter a real calendar date for the first meeting.');
    return +d;
  }
  function shift(s,days){
    const t=dateValue(s)+days*DAY;
    if(!Number.isFinite(t)||t>253402214400000)bad('date','The last meeting and the following day must fit before the end of year 9999.');
    return new Date(t).toISOString().slice(0,10);
  }
  function chapters(d){
    if(!['lengths','starts'].includes(d.mode))bad('mode','Choose either page counts or start pages.');
    const source=String(d.lines??'');
    if(source.length>24000)bad('lines','The chapter list is too long (24,000 characters maximum).');
    const lines=source.split(/\r\n|\r|\n/); const parts=[];
    for(let j=0;j<lines.length;j++){
      const line=lines[j].trim();if(!line)continue;
      const pos=line.lastIndexOf('|');
      if(pos<1)bad('lines','Line '+(j+1)+': use Chapter title | number.');
      const name=line.slice(0,pos).trim();const n=line.slice(pos+1).trim();
      if(!name||[...name].length>120||/[\u0000-\u001F\u007F]/.test(name))bad('lines','Line '+(j+1)+': use a chapter title between 1 and 120 characters, without control characters.');
      const value=integer(n,1,d.mode==='starts'?MAX_PAGE_NO:MAX_PAGES,'lines','Line '+(j+1)+': enter a whole number from 1 to '+(d.mode==='starts'?'3,000,000':'20,000')+'.');
      if(d.mode==='starts'&&parts.length&&value<=parts.at(-1).value)bad('lines','Line '+(j+1)+': start pages must increase from one chapter to the next.');
      parts.push({name,value,line:j+1});
    }
    if(!parts.length||parts.length>MAX_CH)bad('lines','Enter between 1 and 120 chapters, one per line.');
    let start=d.mode==='starts'?parts[0].value:integer(d.firstPage,1,MAX_PAGE_NO,'firstPage','First printed page must be an integer from 1 to 3,000,000.');
    const last=d.mode==='starts'?integer(d.lastPage,start,MAX_PAGE_NO,'lastPage','Last printed page must be at least the first chapter’s start and at most 3,000,000.'):0;
    return parts.map((item,i)=>{
      const len=d.mode==='lengths'?item.value:(i+1<parts.length?parts[i+1].value:last+1)-item.value;
      if(len<1||len>MAX_PAGES)bad(i===parts.length-1&&d.mode==='starts'?'lastPage':'lines','Chapter on line '+item.line+' must contain 1–20,000 pages. Check the '+(i===parts.length-1?'final page.':'next start page.'));
      const first=start,end=start+len-1;if(end>MAX_PAGE_NO)bad('firstPage','The last printed page would exceed 3,000,000.');
      start=end+1;return {name:item.name,pages:len,first,last:end,index:i};
    });
  }
  function convert(d,mode){
    const c=chapters(d);if(!['lengths','starts'].includes(mode))bad('mode','Unknown chapter format.');
    return {...d,mode,firstPage:String(c[0].first),lastPage:String(c.at(-1).last),lines:c.map(x=>x.name+' | '+(mode==='lengths'?x.pages:x.first)).join('\n')};
  }
  function layout(weights,k){
    const n=weights.length; const prefix=[0];for(const v of weights)prefix.push(prefix.at(-1)+v); const total=prefix[n];
    let low=Math.max(...weights,Math.ceil(total/k)),high=total;
    const count=(ceiling)=>{let used=1,load=0;for(const v of weights){if(load+v>ceiling){used++;load=0;}load+=v;}return used;};
    while(low<high){const mid=Math.floor((low+high)/2);if(count(mid)<=k)high=mid;else low=mid+1;}
    const cap=low;let before=Array(n+1).fill(Infinity);before[0]=0;
    const back=Array.from({length:k+1},()=>Array(n+1).fill(-1));
    for(let groups=1;groups<=k;groups++){
      const after=Array(n+1).fill(Infinity);
      for(let end=groups;end<=n-(k-groups);end++){
        for(let cut=end-1;cut>=groups-1;cut--){
          const sum=prefix[end]-prefix[cut];if(sum>cap)break;
          const score=before[cut]+(k*sum-total)**2;
          if(score<after[end]||(Number.isFinite(score)&&score===after[end]&&cut<back[groups][end])){
            after[end]=score;back[groups][end]=cut;
          }
        }
      }
      before=after;
    }
    const groups=[];let j=n; for(let g=k;g>0;g--){
      const i=back[g][j];if(i<0)throw Error('No feasible partition.');
      groups.unshift([i,j]);j=i;
    }
    return {groups,peak:cap,score:before[n],total};
  }
  function plan(d){
    const title=String(d.title??'').trim();
    if(!title||[...title].length>90||/[\u0000-\u001F\u007F]/.test(title))bad('title','Give the book a title of 1–90 characters, without control characters.');
    const ch=chapters(d), max=Math.min(ch.length,MAX_MEET);
    const k=integer(d.meetings,1,max,'meetings','For '+ch.length+' chapter'+(ch.length===1?'':'s')+', choose 1–'+max+' meetings. Each meeting needs a whole chapter.');
    const cadence=integer(d.cadence,1,366,'cadence','Days between meetings must be an integer from 1 to 366.');
    const first=String(d.date);dateValue(first);shift(first,(k-1)*cadence+1);
    const result=layout(ch.map(x=>x.pages),k);
    let naivePeak=0;let index=0;
    for(let i=0;i<k;i++){const num=Math.floor(ch.length/k)+(i<ch.length%k?1:0);naivePeak=Math.max(naivePeak,ch.slice(index,index+num).reduce((s,x)=>s+x.pages,0));index+=num;}
    const meetings=result.groups.map(([a,b],i)=>({number:i+1,date:shift(first,i*cadence),a,b,chapters:ch.slice(a,b),first:ch[a].first,last:ch[b-1].last,pages:ch[b-1].last-ch[a].first+1}));
    return {title,ch,meetings,cadence,total:result.total,peak:result.peak,score:result.score,naivePeak,saved:naivePeak-result.peak};
  }
  function displayDate(date,options={}){return new Intl.DateTimeFormat('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC',...options}).format(dateValue(date));}
  function asText(p){
    return [p.title,'Reading schedule · '+p.total+' pages · '+p.meetings.length+' meeting'+(p.meetings.length===1?'':'s'),
      '',...p.meetings.flatMap(m=>['Meeting '+m.number+' · '+displayDate(m.date)+' · pp. '+m.first+'–'+m.last+' ('+m.pages+' pages)',...m.chapters.map(c=>'  '+c.name+' · pp. '+c.first+'–'+c.last),'']),
      'Prepared with Quirestep. All pages are inclusive.'].join('\n')+'\n';
  }
  const esc=s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  function fold(s){
    const enc=new TextEncoder();let line='',size=0;const lines=[];
    for(const char of s){const bytes=enc.encode(char).length;if(size+bytes>75){lines.push(line);line=' ';size=1;}line+=char;size+=bytes;}
    lines.push(line);return lines.join('\r\n');
  }
  function asCalendar(p,id,stamp){
    if(!/^[a-z0-9-]{6,64}$/i.test(id))throw Error('Missing plan ID.');
    if(!/^\d{8}T\d{6}Z$/.test(stamp))throw Error('Invalid export timestamp.');
    const ds=s=>s.replaceAll('-','');
    const items=['BEGIN:VCALENDAR','PRODID:-//Quirestep//Whole Chapter Planner//EN','VERSION:2.0','CALSCALE:GREGORIAN'];
    for(const m of p.meetings)items.push('BEGIN:VEVENT','UID:'+id+'-'+m.number+'@quirestep.invalid','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+ds(m.date),
      'DTEND;VALUE=DATE:'+ds(shift(m.date,1)),'SUMMARY:'+esc(p.title+' · meeting '+m.number),
      'DESCRIPTION:'+esc('Read pp. '+m.first+'–'+m.last+' ('+m.pages+' pages).\n'+m.chapters.map(c=>c.name).join('\n')),'TRANSP:TRANSPARENT','END:VEVENT');
    items.push('END:VCALENDAR');return items.map(fold).join('\r\n')+'\r\n';
  }
  return {InputError,chapters,convert,plan,layout,displayDate,asText,asCalendar,shift};
});
