(function(){
  'use strict';
  const q=window.Quirestep,$=id=>document.getElementById(id),key='quirestep.reading-desk.v1',demoLines=/*%%DEMO%%*/;
  const ids=['title','meetings','cadence','date','mode','firstPage','lastPage','lines'];
  const uid=()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);return Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');};
  function localDate(){const t=new Date();const d=new Date(Date.UTC(t.getFullYear(),t.getMonth(),t.getDate()+7));return d.toISOString().slice(0,10);}
  const sample=()=>({id:uid(),title:'The Estuary Atlas',meetings:'4',cadence:'7',date:localDate(),mode:'lengths',firstPage:'1',lastPage:'200',lines:demoLines});
  const el=(tag,cl,content)=>{const out=document.createElement(tag);if(cl)out.className=cl;if(content!==undefined)out.textContent=content;return out;};
  let data=sample(),current=null, invalidField='title', storageAvailable=true,wrote=false,shownOpen=new Set(), restoreOpen=null;
  function loadObject(obj){
    if(!obj||obj.version!==1||!obj.settings||typeof obj.settings!=='object')throw Error('Not a Quirestep version 1 draft.');
    const d=obj.settings,copy={};
    for(const k of ids){if(typeof d[k]!=='string'||d[k].length>(k==='lines'?24000:k==='title'?180:24))throw Error('Invalid or missing draft field: '+k+'.');copy[k]=d[k];}
    if(!['lengths','starts'].includes(copy.mode))throw Error('Unknown chapter format.');
    copy.id=typeof d.id==='string'&&/^[a-z0-9-]{6,64}$/i.test(d.id)?d.id:uid();return copy;
  }
  let initialNotice='';
  try{const v=localStorage.getItem(key);if(v)data=loadObject(JSON.parse(v));}catch(e){if(e.name==='SecurityError'||e.name==='QuotaExceededError')storageAvailable=false;else initialNotice='The saved draft could not be read. Showing the sample book instead.';}
  function populate(){for(const k of ids)$(k).value=data[k];modeInfo();}
  function modeInfo(){const starts=data.mode==='starts';$('firstBox').hidden=starts;$('lastBox').hidden=!starts;$('formatHelp').textContent=starts?'One per line: Chapter title | first printed page. Use pages from the same edition.':'One per line: Chapter title | page count. Include any interludes or blanks you want to assign.';}
  function notify(msg){const a=$('announce');a.textContent=msg;a.classList.toggle('has-message',!!msg);}
  function save(){try{localStorage.setItem(key,JSON.stringify({version:1,settings:data}));storageAvailable=true;wrote=true;}catch(e){storageAvailable=false;wrote=false;}}
  function display(){
    const prior=$('form').querySelector('[aria-invalid]');if(prior){prior.removeAttribute('aria-invalid');const original=prior.dataset.initialHelp;if(original)prior.setAttribute('aria-describedby',original);else prior.removeAttribute('aria-describedby');}
    $('saveStatus').textContent=storageAvailable?(wrote?'Saved on this device':'Sample · not saved'):'Memory only · save a draft';
    try{current=q.plan(data);}catch(e){
      current=null;invalidField=e.field||'lines';const input=$(invalidField);
      input.dataset.initialHelp=input.getAttribute('aria-describedby')||'';input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',[input.dataset.initialHelp,'formError'].filter(Boolean).join(' '));
      $('emptyText').textContent=e.message;$('formError').textContent=e.message;$('formError').hidden=false;$('validPlan').hidden=true;$('empty').hidden=false;
      $('results').setAttribute('aria-labelledby','emptyText');return;
    }
    $('validPlan').hidden=false;$('empty').hidden=true;$('formError').hidden=true;$('results').setAttribute('aria-labelledby','bookTitle');
    const p=current, k=p.meetings.length;$('bookTitle').textContent=p.title;$('bookInfo').textContent=p.ch.length+' chapter'+(p.ch.length===1?'':'s')+'  ·  '+p.total.toLocaleString('en-US')+' pages  ·  '+k+' meeting'+(k===1?'':'s');
    const bars=$('bars');bars.replaceChildren();const sizes=[];let point=0;
    for(let i=0;i<k;i++){const step=Math.floor(p.ch.length/k)+(i<p.ch.length%k?1:0);sizes.push(p.ch.slice(point,point+step).reduce((s,c)=>s+c.pages,0));point+=step;}
    const max=Math.max(1,p.peak,p.naivePeak);for(const m of p.meetings){
      const other=sizes[m.number-1],row=el('div','barrow');row.setAttribute('role','img');row.setAttribute('aria-label','Meeting '+m.number+': balanced '+m.pages+' pages; equal chapters '+other+' pages.');
      const tag=el('span','bar-tag','M'+String(m.number).padStart(2,'0')),field=el('span','bar-field'),a=el('i'),b=el('b'),num=el('span','bar-num',String(m.pages)+' / ');a.style.setProperty('--bar',(m.pages/max*100)+'%');b.style.setProperty('--bar',(other/max*100)+'%');field.append(a,b);num.append(el('b','',String(other)));row.append(tag,field,num);bars.append(row);
    }
    const legend=el('div','legend');legend.append(el('span','','Balanced pages'),el('span','','Equal chapter count'));bars.append(legend);
    const out=$('outcome');out.replaceChildren(el('strong','',p.peak+' pages at most. '),document.createTextNode(p.saved?'The busiest meeting drops from '+p.naivePeak+' to '+p.peak+' pages versus assigning equal chapter counts.':'Dividing by chapter count already hits the lowest possible peak.'));
    const itinerary=$('itinerary');itinerary.replaceChildren();
    for(const m of p.meetings){
      const det=el('details','meeting');if(shownOpen.has(m.number))det.open=true;
      const s=el('summary'),number=el('span','num',String(m.number).padStart(2,'0'));number.setAttribute('aria-hidden','true');
      const text=el('span'),date=el('span','dateline',q.displayDate(m.date,{weekday:'short',month:'short',day:'numeric',year:'numeric'}));
      const range=el('span','chapter-range',(m.b-m.a===1?'Ch. '+m.b:'Ch. '+(m.a+1)+'–'+m.b)+'  ·  pp. '+m.first+'–'+m.last);
      text.append(date,range);const chev=el('span','chev','›');chev.setAttribute('aria-hidden','true');s.append(number,text,el('span','pill',m.pages+' pp.'),chev);
      s.setAttribute('aria-label','Meeting '+m.number+', '+date.textContent+', '+range.textContent+', '+m.pages+' pages; chapter titles');
      const list=el('ul','chapter-table');for(const c of m.chapters){const li=el('li');li.append(el('span','cname',c.name),el('span','cpage','pp. '+c.first+'–'+c.last));list.append(li);}det.append(s,list);
      det.addEventListener('toggle',()=>{if(!det.isConnected||restoreOpen!==null)return;if(det.open)shownOpen.add(m.number);else shownOpen.delete(m.number);});itinerary.append(det);
    }
  }
  function update(){save();modeInfo();display();}
  for(const k of ids.filter(k=>k!=='mode'))$(k).addEventListener('input',()=>{data[k]=$(k).value;notify('');update();});
  $('form').addEventListener('submit',e=>e.preventDefault());
  $('mode').addEventListener('change',()=>{const v=$('mode').value;try{data=q.convert(data,v);populate();notify('Converted the list without changing the printed pages.');update();}catch(e){$('mode').value=data.mode;notify('Fix the chapter list before switching formats: '+e.message);}});
  $('fix').onclick=e=>{e.preventDefault();$(invalidField).focus();};
  $('jumpEditor').onclick=e=>{e.preventDefault();$('title').focus({preventScroll:true});$('editor').scrollIntoView({block:'start'});};
  $('viewPlan').onclick=e=>{e.preventDefault();$('results').focus({preventScroll:true});$('results').scrollIntoView({block:'start'});};
  $('newPlan').onclick=()=>{$('newConfirm').hidden=false;$('blankNo').focus();};
  $('blankNo').onclick=()=>{$('newConfirm').hidden=true;$('newPlan').focus();};
  $('blankYes').onclick=()=>{data={...sample(),title:'',lines:'',lastPage:''};shownOpen.clear();populate();update();$('newConfirm').hidden=true;$('title').focus();notify('New book started. Enter its title and add a chapter list.');};
  const filename=(suffix)=>'Quirestep - '+(data.title.normalize('NFKC').replace(/[<>:"/\\|?*\u0000-\u001F]/g,'').replace(/^[. ]+|[. ]+$/g,'').slice(0,58)||'Reading plan')+' - '+suffix;
  function download(name,text,mime){const url=URL.createObjectURL(new Blob([text],{type:mime}));const a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
  $('ical').onclick=()=>{if(!current)return;const when=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');download(filename('meetings.ics'),q.asCalendar(current,data.id,when),'text/calendar;charset=utf-8');notify('Calendar file prepared. Import it as all-day meetings in your calendar app.');};
  $('txt').onclick=()=>{if(!current)return;download(filename('reading plan.txt'),q.asText(current),'text/plain;charset=utf-8');notify('Text reading plan prepared.');};
  function openForPrint(){if(restoreOpen!==null)return;const details=[...document.querySelectorAll('.meeting')];restoreOpen=details.map(d=>d.open);details.forEach(d=>d.open=true);}
  function afterPrint(){if(!restoreOpen)return;const states=restoreOpen;document.querySelectorAll('.meeting').forEach((d,i)=>d.open=!!states[i]);restoreOpen=null;}
  window.addEventListener('beforeprint',openForPrint);window.addEventListener('afterprint',afterPrint);
  $('print').onclick=()=>{if(current){openForPrint();try{window.print();}finally{afterPrint();}}};
  $('saveDraft').onclick=()=>{download(filename('draft.json'),JSON.stringify({version:1,settings:data},null,2)+'\n','application/json');notify('Portable draft prepared. Keep it to reopen or move the plan.');};
  $('loadDraft').onclick=()=>$('draftFile').click();
  $('draftFile').onchange=async()=>{const f=$('draftFile').files[0];if(!f)return;try{if(f.size>125000)throw Error('Choose a draft no larger than 125 KB.');const obj=loadObject(JSON.parse(await f.text()));data=obj;shownOpen.clear();populate();update();notify('Draft opened. '+(current?'Your reading plan is ready.':'Fix the highlighted field to generate the plan.'));}catch(e){notify('Could not open that draft. Your current book was kept. '+(e instanceof SyntaxError?'The file is not valid JSON.':e.message));}finally{$('draftFile').value='';}};
  $('reset').onclick=()=>{$('confirmReset').hidden=false;$('noReset').focus();};
  $('noReset').onclick=()=>{$('confirmReset').hidden=true;$('reset').focus();};
  $('yesReset').onclick=()=>{data=sample();shownOpen.clear();populate();update();$('confirmReset').hidden=true;$('reset').focus();notify('Sample book restored.');};
  populate();if(!initialNotice)save();display();if(initialNotice)notify(initialNotice);
})();
