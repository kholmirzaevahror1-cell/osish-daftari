'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)],app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I={
 back:'<path d="M15 5l-7 7 7 7"/>',fwd:'<path d="M9 5l7 7-7 7"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
 cal:'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',check:'<path d="M5 12l5 5L19 7"/>',plus:'<path d="M12 5v14M5 12h14"/>',
 pen:'<path d="M4 20l1-4L16 5l3 3L8 19z"/>',up:'<path d="M5 5h14M12 5v14M7 10l5-5 5 5"/>',flame:'<path d="M12 3c3 4 5 6 5 9a5 5 0 01-10 0c0-1.5.8-3 2-4 .2 1.5 1 2.3 2 2.5C10 8 11 5 12 3z"/>',
 down:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',trash:'<path d="M5 7h14M9 7V5h6v2M6 7l1 13h10l1-13"/>',chev:'<path d="M9 5l7 7-7 7"/>',dn:'<path d="M19 5H5M12 5v14M17 14l-5 5-5-5"/>'};
const ic=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
// одатлар: kind — simple | wake (соат) | money (пул) | check (ичида рўйхат; tri — намоз: вақтида/кечикди)
const DEF=[
 {name:'Эрта уйғониш',kind:'wake',target:'05:00'},
 {name:'Китоб ўқиш',kind:'check',items:['Қуръон','Дунёвий илм']},
 {name:'Ибодат қилиш',kind:'check',tri:true,items:['Таҳажжуд','Бомдод','Пешин','Аср','Шом','Хуфтон']},
 {name:'Эҳсон қилиш',kind:'money',amount:5},
 {name:'Спорт',kind:'check',items:['Эрталаб зарядка','Оғир машқ (кун ора)']},
 {name:'Ишлаш',kind:'count',unit:'соат',q:'Бугун неча соат ишладингиз'},
 {name:'Оила билан бўлиш',kind:'check',any:true,items:['Уйда','Узоқда (сафар)']},
 {name:'Тўғри ва вақтида овқатланиш',kind:'check',items:['Нонушта','Туш','Кечки']},
 {name:'Хотирага машқ қилиш',kind:'count',unit:'сўз',q:'Бугун нечта сўз ёдладингиз'},
];
const MON=['январ','феврал','март','апрел','май','июн','июл','август','сентабр','октабр','ноябр','декабр'];
const MONC=['Январ','Феврал','Март','Апрел','Май','Июн','Июл','Август','Сентабр','Октабр','Ноябр','Декабр'];
const WD=['Ду','Се','Ча','Па','Жу','Ша','Як'];
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const p2=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const today=()=>ymd(new Date());
const parse=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const dayLabel=s=>{const d=parse(s);return d.getDate()+'-'+MON[d.getMonth()]+(d.getFullYear()===new Date().getFullYear()?'':' '+d.getFullYear())};
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return ymd(d)};
const cur=v=>v+' сомон';

/* ---- storage: everything stays on this phone ---- */
let db,H=[],DAYS={},S={};
const open=()=>new Promise((ok,no)=>{const q=indexedDB.open('osish-daftari',1);
 q.onupgradeneeded=()=>{for(const s of['habits','days','meta'])q.result.createObjectStore(s,{keyPath:'id'})};
 q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
const tx=fn=>new Promise((ok,no)=>{const t=db.transaction(['habits','days','meta'],'readwrite');t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error);try{fn(n=>t.objectStore(n))}catch(e){t.abort();no(e)}});
const all=s=>new Promise((ok,no)=>{const q=db.transaction(s).objectStore(s).getAll();q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
async function load(){
 let h=await all('habits');
 if(!h.length){h=DEF.map((x,i)=>({id:uid(),ord:i,made:Date.now()+i,kind:'simple',...x}));await tx(o=>h.forEach(x=>o('habits').put(x)))}
 H=h.sort((a,b)=>a.ord-b.ord);
 DAYS={};for(const d of await all('days'))DAYS[d.id]=d;
}
const getDay=s=>DAYS[s]||{id:s,m:{},sleep:0,mood:0};
const saveDay=async d=>{DAYS[d.id]=d;await tx(o=>o('days').put(d))};
const markOf=(d,id)=>d.m?d.m[id]:undefined;

/* одатнинг кунлик қиймати 0..1 ва ранги */
function val(d,h){
 const m=markOf(d,h.id);
 if(h.kind==='check'){
  const n=(h.items||[]).length||1;
  if(!Array.isArray(m)) return m?{v:1,color:'g',done:n,total:n,full:true}:{v:0,color:'',done:0,total:n,full:false};
  const g=m.filter(x=>x===1).length,y=m.filter(x=>x===2).length,prayed=g+y;
  if(h.tri){const v=(g+0.5*y)/n;let color=prayed===0?'':g===n?'g':prayed===n?'y':'r';return{v,color,done:prayed,total:n,full:g===n}}
  if(h.any)return{v:g>0?1:0,color:g>0?'g':'',done:g,total:n,full:g>0};
  const v=g/n;return{v,color:g===0?'':g===n?'g':'y',done:g,total:n,full:g===n};
 }
 if(h.kind==='count'){const c=+m||0;return{v:c>0?1:0,color:c>0?'g':'',done:c,total:0,full:c>0,count:c}}
 return m?{v:1,color:'g',done:1,total:1,full:true}:{v:0,color:'',done:0,total:1,full:false};
}
const pct=s=>{const d=DAYS[s];if(!d)return 0;return H.length?H.reduce((a,h)=>a+val(d,h).v,0)/H.length:0};
const fullCount=s=>{const d=getDay(s);return H.reduce((a,h)=>a+(val(d,h).full?1:0),0)};
const GOOD=0.6;
function streak(){if(!H.length)return 0;let d=today(),s=0;if(pct(d)<GOOD)d=addDays(d,-1);while(pct(d)>=GOOD){s++;d=addDays(d,-1)}return s}
function monthDays(y,m){const n=new Date(y,m+1,0).getDate(),a=[];for(let i=1;i<=n;i++)a.push(ymd(new Date(y,m,i)));return a}
const cls=p=>p<=0?'':p<.4?'lo':p<GOOD?'mi':p<1?'hi':'full';

let tt;const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2400)};
const go=h=>location.hash=h;
const saveS=()=>tx(o=>o('meta').put({...S,id:'s'}));
const back=()=>history.length>1?history.back():go('#/');
const head=(title,left='',right='')=>`<header class="head"><div class="bar">${left}<h1>${esc(title)}</h1>${right}</div></header>`;
const nav=(h,i,l)=>`<button class="ib" data-go="${h}" aria-label="${l}">${ic(i)}</button>`;
const bk=`<button class="ib" data-back aria-label="Орқага">${ic('back')}</button>`;

let installEvt=null;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;if((location.hash||'#/')==='#/')render()});
addEventListener('appinstalled',()=>{installEvt=null;render()});

function ring(p){const R=62,C=2*Math.PI*R,off=C*(1-p);
 return `<div class="ring"><div class="r"><svg viewBox="0 0 150 150"><circle class="bgc" cx="75" cy="75" r="${R}"/><circle class="fg" cx="75" cy="75" r="${R}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg><div class="mid"><b>${Math.round(p*100)}<span style="font-size:.5em">%</span></b><span>бугун</span></div></div></div>`}
const rateDots=v=>Array.from({length:10},(_,i)=>`<button data-v="${i+1}" class="${v>=i+1?'on':''}" aria-label="${i+1}">${i+1}</button>`).join('');
const ratePick=(t,key)=>async e=>{const b=e.target.closest('[data-v]');if(!b)return;const d=getDay(t);const v=+b.dataset.v;d[key]=d[key]===v?0:v;await saveDay(d);render()};
const hrs=n=>(n?(Number.isInteger(n)?n:String(n).replace('.',','))+' соат':'0 соат');
const sleepBlock=d=>`<div class="rate"><div class="t"><b>Уйқу</b><span class="${d.sleep?'':'e'}">${d.sleep?hrs(d.sleep):'—'}</span></div><div class="step" id="sleep"><button data-s="-1" aria-label="Камроқ">−</button><b>${hrs(d.sleep)}</b><button data-s="1" aria-label="Кўпроқ">+</button></div><p class="hint">Кечаси неча соат ухладингиз</p></div>`;
const moodBlock=d=>`<div class="rate"><div class="t"><b>Кайфият</b><span class="${d.mood?'':'e'}">${d.mood||'—'}</span></div><div class="dots m" id="mood">${rateDots(d.mood)}</div></div>`;
const sleepStep=t=>async e=>{const b=e.target.closest('[data-s]');if(!b)return;const d=getDay(t);d.sleep=Math.max(0,Math.min(14,(d.sleep||0)+ +b.dataset.s*0.5));await saveDay(d);render()};
function habitStreak(id,from){const h=H.find(x=>x.id===id);let d=from,s=0;const ok=x=>{const dd=DAYS[x];return dd&&val(dd,h).full};if(!ok(from))d=addDays(from,-1);while(ok(d)){s++;d=addDays(d,-1)}return s}

/* одат қатори */
function habitRow(d,h){
 const g=val(d,h);
 if(h.kind==='simple'){const st=habitStreak(h.id,d.id);
  return `<button class="row ${g.full?'on':''}" data-h="${h.id}"><span class="check">${ic('check')}</span><span class="nm">${esc(h.name)}</span>${st>1?`<span class="st">${ic('flame')} ${st}</span>`:''}</button>`}
 let right;
 if(h.kind==='check')right=`<span class="st">${g.done}/${g.total}</span>`;
 else if(h.kind==='wake')right=`<span class="st">${g.full?'✓ ':''}${esc(h.target||'—')}</span>`;
 else if(h.kind==='count')right=`<span class="st">${g.full?'✓ ':''}${g.count||0} ${esc(h.unit||'сўз')}</span>`;
 else right=`<span class="st">${g.full?'✓ ':''}${cur(h.amount||0)}</span>`;
 const dot=g.full?`<span class="dot ${g.color||'g'}">${ic('check')}</span>`:g.color?`<span class="dot ${g.color}">${g.done||''}</span>`:`<span class="dot"></span>`;
 return `<button class="row" data-open="${h.id}">${dot}<span class="nm">${esc(h.name)}</span>${right}<span class="go">${ic('chev')}</span></button>`;
}

function home(){
 const t=today(),d=getDay(t),dn=fullCount(t),st=streak(),dt=new Date();
 let tip='';
 if(!standalone()){if(installEvt)tip=`<button class="btn l" id="inst" style="margin-bottom:12px">${ic('down')}Телефонга ўрнатиш</button>`;
  else if(isIOS)tip=`<p class="p" style="margin:0 2px 12px">Телефонга ўрнатиш: Safari’да «Улашиш» → «Бош экранга», кейин иконкадан очинг.</p>`}
 app.innerHTML=head(MON[dt.getMonth()].replace(/^./,c=>c.toUpperCase())+', '+dt.getDate(),nav('#/month','cal','Ой'),nav('#/settings','gear','Созламалар'))
 +`<main class="wrap" style="padding-top:2px">
 <div class="hero">${ring(H.length?dn/H.length:0)}<div class="streak">${ic('flame')} Кетма-кет: ${st} кун</div></div>
 <div style="height:14px"></div>${tip}
 ${sleepBlock(d)}
 ${moodBlock(d)}
 <p class="h">Бугунги одатлар <span style="color:var(--gold)">${dn}/${H.length}</span></p>
 ${H.length?`<div class="card">${H.map(h=>habitRow(d,h)).join('')}</div>`:`<div class="empty"><b>Одат йўқ</b>Созламалардан одат қўшинг</div>`}
 <button class="btn l" data-go="#/mine" style="margin-top:14px">${ic('flame')}Яхши ва ёмон одатларим</button></main>`;
 $('#sleep').onclick=sleepStep(t);$('#mood').onclick=ratePick(t,'mood');
 wireHabits(t,home);
 if($('#inst'))$('#inst').onclick=async()=>{const e=installEvt;installEvt=null;await e.prompt();render()};
}
function wireHabits(date,rerender){
 $$('[data-h]').forEach(b=>b.onclick=async()=>{const d=getDay(date);d.m={...d.m};d.m[b.dataset.h]=d.m[b.dataset.h]?undefined:1;if(!d.m[b.dataset.h])delete d.m[b.dataset.h];await saveDay(d);navigator.storage?.persist?.().catch(()=>{});rerender()});
 $$('[data-open]').forEach(b=>b.onclick=()=>go('#/do/'+b.dataset.open+(date!==today()?'@'+date:'')));
}

/* ичига кириш экрани */
function detail(arg){
 const [id,date=today()]=arg.split('@');
 const h=H.find(x=>x.id===id);if(!h)return go('#/');
 const d=getDay(date),g=val(d,h);
 const re=()=>detail(arg);
 let body='';
 if(h.kind==='check'){
  const arr=Array.isArray(d.m?.[id])?d.m[id].slice():Array(h.items.length).fill(0);
  const tip=h.tri?`<p class="p" style="margin:2px 2px 12px">Бир марта босинг — <b style="color:var(--green)">вақтида</b>, яна — <b style="color:var(--amber)">кечикди</b>, яна — бўш.</p>`:`<p class="p" style="margin:2px 2px 12px">Бажарганингизни белгиланг.</p>`;
  body=tip+`<div class="card">${h.items.map((nm,i)=>{const s=arr[i]||0;
   if(h.tri){const c=s===1?'on':s===2?'late':'';const txt=s===1?'Вақтида':s===2?'Кечикди':'Белгиланг';
    return `<button class="row ${c}" data-i="${i}"><span class="check">${ic('check')}</span><span class="nm">${esc(nm)}</span><span class="st2">${txt}</span></button>`}
   return `<button class="row ${s===1?'on':''}" data-i="${i}"><span class="check">${ic('check')}</span><span class="nm">${esc(nm)}</span></button>`}).join('')}</div>`;
 } else if(h.kind==='wake'){
  const done=!!d.m?.[id];
  body=`<div class="f"><span>Неча соатда турмоқчисиз (мақсад)</span><input type="time" id="tt" value="${esc(h.target||'05:00')}"></div>
  <button class="btn ${done?'l':''}" id="mark">${done?ic('check')+' Эрта уйғондим':'Эрта уйғондим'}</button>
  <p class="p" style="text-align:center">Уйғонганингизда бир марта босинг.</p>`;
 } else if(h.kind==='money'){
  const done=!!d.m?.[id];
  body=`<div class="rate"><div class="t"><b>Кунлик эҳсон</b><span>${cur(h.amount||0)}</span></div><div class="step" id="amt"><button data-s="-1" aria-label="Камроқ">−</button><b>${cur(h.amount||0)}</b><button data-s="1" aria-label="Кўпроқ">+</button></div><p class="hint">Ҳар куни қанча эҳсон қиласиз</p></div>
  <button class="btn ${done?'l':''}" id="mark" style="margin-top:12px">${done?ic('check')+' Эҳсон берилди':'Эҳсон бердим'}</button>`;
 } else if(h.kind==='count'){
  const c=+d.m?.[id]||0,mt=monthDays(new Date().getFullYear(),new Date().getMonth()).reduce((a,x)=>a+(+(DAYS[x]?.m?.[id])||0),0);
  body=`<div class="f"><span>${esc(h.q||'Бугун қанча')}</span><input type="number" id="cnt" inputmode="numeric" min="0" step="1" value="${c||''}" placeholder="0"></div>
  <p class="p" style="text-align:center">Шу ой: <b>${mt}</b> ${esc(h.unit||'')}. Ҳар куни ошириб боринг.</p>`;
 } else {
  const done=!!d.m?.[id];
  body=`<button class="btn ${done?'l':''}" id="mark">${done?ic('check')+' Бажарилди':'Бажардим'}</button>`;
 }
 app.innerHTML=head(h.name,bk)+`<main class="wrap" style="padding-top:16px">
 <div class="dhead ${g.color||''}"><b>${g.color==='g'?'Аъло':g.color==='y'?'Ўртача':g.color==='r'?'Тўлиқ эмас':'Белгиланмаган'}</b><span>${h.kind==='count'?(g.count||0)+' сўз':(g.total>1?g.done+'/'+g.total:'')}</span></div>
 ${date!==today()?`<p class="p" style="margin:0 2px 12px">${dayLabel(date)}</p>`:''}
 ${body}</main>`;
 if(h.kind==='check'){
  $$('[data-i]').forEach(b=>b.onclick=async()=>{const i=+b.dataset.i,day=getDay(date);const a=Array.isArray(day.m?.[id])?day.m[id].slice():Array(h.items.length).fill(0);
   a[i]=h.tri?((a[i]||0)+1)%3:(a[i]?0:1);day.m={...day.m,[id]:a};await saveDay(day);re()});
 } else if(h.kind==='count'){
  $('#cnt').onchange=async e=>{const n=Math.max(0,Math.floor(+e.target.value||0)),day=getDay(date);day.m={...day.m};if(n)day.m[id]=n;else delete day.m[id];await saveDay(day);re()};
 } else {
  const mark=async()=>{const day=getDay(date);day.m={...day.m};day.m[id]=day.m[id]?undefined:1;if(!day.m[id])delete day.m[id];await saveDay(day);re()};
  $('#mark').onclick=mark;
  if(h.kind==='wake')$('#tt').onchange=async e=>{h.target=e.target.value;await tx(o=>o('habits').put(h))};
  if(h.kind==='money')$('#amt').onclick=async e=>{const b=e.target.closest('[data-s]');if(!b)return;h.amount=Math.max(0,(h.amount||0)+ +b.dataset.s);await tx(o=>o('habits').put(h));re()};
 }
}

function dayEdit(date){
 if(date>today())return go('#/month');
 const d=getDay(date),dn=fullCount(date);
 app.innerHTML=head(dayLabel(date),bk)
 +`<main class="wrap" style="padding-top:16px">
 ${sleepBlock(d)}
 ${moodBlock(d)}
 <p class="h">Одатлар <span style="color:var(--gold)">${dn}/${H.length}</span></p>
 <div class="card">${H.map(h=>habitRow(d,h)).join('')}</div></main>`;
 $('#sleep').onclick=sleepStep(date);$('#mood').onclick=ratePick(date,'mood');
 wireHabits(date,()=>dayEdit(date));
}

let curM=null,chartMode='day';
function month(){
 const n=new Date();if(!curM)curM={y:n.getFullYear(),m:n.getMonth()};
 const {y,m}=curM,days=monthDays(y,m),t=today();
 const off=(parse(days[0]).getDay()+6)%7;
 const vals=days.map(s=>s<=t?pct(s):-1);
 app.innerHTML=head('Ой',bk,nav('#/settings','gear','Созламалар'))
 +`<main class="wrap" style="padding-top:16px">
 <div class="monthnav"><button data-m="-1" aria-label="Олдинги ой">${ic('back')}</button><b>${MONC[m]} ${y}</b><button data-m="1" aria-label="Кейинги ой" ${y===n.getFullYear()&&m===n.getMonth()?'disabled style="opacity:.3"':''}>${ic('fwd')}</button></div>
 <div class="cal" style="margin-top:12px"><div class="wd">${WD.map(w=>`<span>${w}</span>`).join('')}</div><div class="grid">${Array(off).fill('<div class="d e"></div>').join('')}${days.map((s,i)=>{const v=vals[i],col={'':'#f1f4f8',lo:'#f7d9d6',mi:'#fdeccb',hi:'#cfeadd',full:'#9fd9bf'}[v<0?'':cls(v)];
  return`<button class="d ${v<0?'future':cls(v)} ${s===t?'today':''}" data-d="${s}" style="background:${v<0?'#f1f4f8':col}"><span>${i+1}</span>${v>0?`<small>${Math.round(v*H.length)}</small>`:''}</button>`}).join('')}</div></div>
 <p class="h" style="margin-top:22px">Ўсиш графиги</p>
 <div class="seg" id="seg"><button data-cm="day" class="${chartMode==='day'?'on':''}">Кунлик</button><button data-cm="week" class="${chartMode==='week'?'on':''}">Ҳафталик</button><button data-cm="month" class="${chartMode==='month'?'on':''}">Ойлик</button></div>
 ${chartMode==='day'?chart(y,m):chartMode==='week'?weekChart(y,m):monthChart()}
 <p class="h" style="margin-top:22px">Шу ойда қайси одат неча кун</p>
 <div class="card">${H.map(h=>{const c=days.filter(s=>s<=t&&val(getDay(s),h).full).length,tot=days.filter(s=>s<=t).length;
  return`<div class="stat"><span class="nm">${esc(h.name)}</span><span class="ba"><i style="width:${tot?Math.round(c/tot*100):0}%"></i></span><span class="vl">${c}/${tot}</span></div>`}).join('')}</div>
 <p class="p" style="text-align:center;margin:14px 6px 0">Кунни очиб, белгиларни ўзгартириш мумкин</p></main>`;
 $$('[data-cm]').forEach(b=>b.onclick=()=>{chartMode=b.dataset.cm;month()});
 $$('[data-m]').forEach(b=>b.onclick=()=>{if(b.disabled)return;let mm=m+ +b.dataset.m,yy=y;if(mm<0){mm=11;yy--}if(mm>11){mm=0;yy++}curM={y:yy,m:mm};month()});
 $$('[data-d]').forEach(b=>b.onclick=()=>{if(b.dataset.d<=t)go('#/day/'+b.dataset.d)});
}
/* кунлик — кўтарилиб борадиган чизиқ (нуқталар) */
function chart(y,m){
 const days=monthDays(y,m),t=today(),W=320,Hh=126,pad=7;
 const pts=days.map((s,i)=>({x:pad+(days.length>1?i/(days.length-1):0)*(W-2*pad),v:s<=t?pct(s):null}));
 const vis=pts.filter(p=>p.v!==null);
 if(vis.length<2)return `<div class="chart"><p class="p" style="text-align:center;margin:0">Ҳар куни белги қўйсангиз, чизиқ нуқтама-нуқта юқорига ўсиб боради.</p></div>`;
 const yv=v=>Hh-pad-v*(Hh-2*pad);
 const line=vis.map((p,i)=>(i?'L':'M')+p.x.toFixed(1)+' '+yv(p.v).toFixed(1)).join(' ');
 const area=`M${vis[0].x.toFixed(1)} ${(Hh-pad).toFixed(1)} `+vis.map(p=>'L'+p.x.toFixed(1)+' '+yv(p.v).toFixed(1)).join(' ')+` L${vis[vis.length-1].x.toFixed(1)} ${(Hh-pad).toFixed(1)} Z`;
 const avg=vis.reduce((a,b)=>a+b.v,0)/vis.length;
 const half=Math.floor(vis.length/2),a1=vis.slice(0,half).reduce((a,b)=>a+b.v,0)/half,a2=vis.slice(half).reduce((a,b)=>a+b.v,0)/(vis.length-half);
 const trend=a2>a1+.03?'ўсиб боряпти 📈':a2<a1-.03?'бироз тушди 📉':'барқарор';
 const GR='#2f9e76',RD='#dc6a5e';
 const segs=vis.slice(1).map((p,i)=>{const a=vis[i],down=p.v<a.v;return `<line x1="${a.x.toFixed(1)}" y1="${yv(a.v).toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${yv(p.v).toFixed(1)}" stroke="${down?RD:GR}" stroke-width="2.5" stroke-linecap="round"/>`}).join('');
 const dots=vis.map((p,i)=>{const down=i&&p.v<vis[i-1].v;return `<circle cx="${p.x.toFixed(1)}" cy="${yv(p.v).toFixed(1)}" r="2.8" fill="${down?RD:GR}" stroke="#fff" stroke-width="1.4"/>`}).join('');
 return `<div class="chart"><div class="cap"><span>Ҳар кунги натижа, %</span><span>Ўртача: ${Math.round(avg*100)}%</span></div>
 <svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none"><line class="avg" x1="${pad}" y1="${yv(avg).toFixed(1)}" x2="${W-pad}" y2="${yv(avg).toFixed(1)}"/><path class="ar" d="${area}"/>${segs}${dots}</svg>
 <div class="lg"><span><i style="background:#0f7a55"></i>кўтарилди</span><span><i style="background:#c22f28"></i>тушди</span><span><i style="background:var(--gold)"></i>ўртача</span><span>${trend}</span></div></div>`;
}
function bars(items,cap){
 const W=320,Hh=146,bw=W/items.length,has=items.some(x=>x.v!=null);
 if(!has)return `<div class="chart"><p class="p" style="text-align:center;margin:0">Маълумот тўпланса, шу ерда устунлар кўринади.</p></div>`;
 return `<div class="chart"><div class="cap"><span>${cap}</span></div><svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none">${items.map((x,i)=>{const cx=i*bw+bw/2;if(x.v==null)return `<text x="${cx.toFixed(0)}" y="${Hh-5}" text-anchor="middle">${x.label}</text>`;const h=(Hh-38)*x.v,yy=Hh-22-h,col=x.v>=.6?'#2f9e76':x.v>=.4?'#d6a43a':'#dc6a5e';return `<rect x="${(cx-bw*0.3).toFixed(1)}" y="${yy.toFixed(1)}" width="${(bw*0.6).toFixed(1)}" height="${Math.max(3,h).toFixed(1)}" rx="5" fill="${col}"/><text x="${cx.toFixed(0)}" y="${(yy-5).toFixed(1)}" text-anchor="middle" class="bv">${Math.round(x.v*100)}</text><text x="${cx.toFixed(0)}" y="${Hh-5}" text-anchor="middle">${x.label}</text>`}).join('')}</svg></div>`;
}
function weekChart(y,m){const days=monthDays(y,m),t=today(),off=(parse(days[0]).getDay()+6)%7,weeks=[];let c=[];
 days.forEach((s,i)=>{if((off+i)%7===0&&c.length){weeks.push(c);c=[]}c.push(s)});if(c.length)weeks.push(c);
 return bars(weeks.map((wk,i)=>{const r=wk.filter(s=>s<=t).map(pct);return{label:(i+1)+'-ҳафта',v:r.length?r.reduce((a,b)=>a+b,0)/r.length:null}}),'Ҳар ҳафта ўртача, %');}
function monthChart(){const n=new Date(),t=today(),items=[];
 for(let k=5;k>=0;k--){const d=new Date(n.getFullYear(),n.getMonth()-k,1),yy=d.getFullYear(),mm=d.getMonth();
  const r=monthDays(yy,mm).filter(s=>s<=t&&DAYS[s]).map(pct);items.push({label:MON[mm].slice(0,3),v:r.length?r.reduce((a,b)=>a+b,0)/r.length:null})}
 return bars(items,'Ҳар ой ўртача, % (ойма-ой)');}

function habits(){
 app.innerHTML=head('Одатлар',bk,`<button class="ib" data-go="#/habit" aria-label="Қўшиш">${ic('plus')}</button>`)
 +`<main class="wrap" style="padding-top:16px">${H.length?H.map((h,i)=>`<div class="he"><button class="mv" data-up="${h.id}" ${i?'':'disabled style="opacity:.3"'} aria-label="Юқорига">${ic('up')}</button><button class="mv" data-dn="${h.id}" ${i<H.length-1?'':'disabled style="opacity:.3"'} aria-label="Пастга">${ic('dn')}</button><button class="nm" data-go="#/habit/${h.id}" style="text-align:left">${esc(h.name)}</button><button class="rm" data-del="${h.id}" aria-label="Ўчириш">${ic('trash')}</button></div>`).join(''):'<div class="empty"><b>Одат йўқ</b>Тепадаги + ни босинг</div>'}
 <button class="btn l" data-go="#/habit" style="margin-top:4px">${ic('plus')}Янги одат қўшиш</button>
 <p class="p" style="text-align:center">Одатни ўчирсангиз, у билан боғлиқ белгилар ҳам кетади.</p></main>`;
 $$('[data-up]').forEach(b=>b.onclick=async()=>{const i=H.findIndex(x=>x.id===b.dataset.up);if(i<=0)return;const a=H[i-1],c=H[i];[a.ord,c.ord]=[c.ord,a.ord];await tx(o=>{o('habits').put(a);o('habits').put(c)});await load();habits()});
 $$('[data-dn]').forEach(b=>b.onclick=async()=>{const i=H.findIndex(x=>x.id===b.dataset.dn);if(i<0||i>=H.length-1)return;const a=H[i],c=H[i+1];[a.ord,c.ord]=[c.ord,a.ord];await tx(o=>{o('habits').put(a);o('habits').put(c)});await load();habits()});
 $$('[data-del]').forEach(b=>b.onclick=async()=>{const h=H.find(x=>x.id===b.dataset.del);if(!confirm(`«${h.name}» ўчирилсинми? Кунлардаги белгилари ҳам кетади.`))return;
  const upd=Object.values(DAYS).filter(d=>d.m&&d.m[h.id]!==undefined).map(d=>{d=structuredClone(d);delete d.m[h.id];return d});
  await tx(o=>{o('habits').delete(h.id);upd.forEach(d=>o('days').put(d))});await load();toast('Ўчирилди');habits()});
}
function habitForm(id){
 const h=id?H.find(x=>x.id===id):null;if(id&&!h)return go('#/habits');
 app.innerHTML=head(h?'Одатни ўзгартириш':'Янги одат',bk)+`<form class="wrap" id="fm" style="padding-top:16px"><label class="f"><span>Одат номи</span><input id="nm" maxlength="60" autocomplete="off" autocapitalize="sentences" placeholder="Масалан: Сув ичиш" value="${esc(h?.name)}"></label></form><div class="wrap" style="padding-top:0"><button class="btn" form="fm">Сақлаш</button></div>`;
 if(!h)$('#nm').focus();
 $('#fm').onsubmit=async e=>{e.preventDefault();const name=$('#nm').value.trim();if(!name){toast('Номини ёзинг');return $('#nm').focus()}
  const n=h?{...h,name}:{id:uid(),name,kind:'simple',ord:(H.at(-1)?.ord??-1)+1,made:Date.now()};await tx(o=>o('habits').put(n));await load();back()};
}

function save(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
function valid(d){const id=x=>typeof x==='string'&&/^[a-z0-9]{1,40}$/.test(x);
 if(d?.app!=='osish-daftari'||!Array.isArray(d.habits)||!Array.isArray(d.days))return false;
 return d.habits.every(h=>h&&id(h.id)&&typeof h.name==='string'&&h.name.trim()&&Number.isFinite(h.ord))
 &&d.days.every(x=>x&&/^\d{4}-\d\d-\d\d$/.test(x.id)&&[0,1,2,3,4,5,6,7,8,9,10].includes(x.sleep??0)&&[0,1,2,3,4,5,6,7,8,9,10].includes(x.mood??0));}
function settings(){
 app.innerHTML=head('Созламалар',bk)+`<main class="wrap" style="padding-top:16px">
 <button class="btn l" data-go="#/habits">${ic('pen')}Одатларни созлаш</button>
 <button class="btn l" data-go="#/mine">${ic('flame')}Яхши ва ёмон одатларим</button>
 <p class="h">Захира нусха</p><p class="p" style="margin:0 2px 8px">Ҳамма маълумот фақат шу телефонда туради. Телефон алмашса, захира файлдан тикланади.</p>
 <button class="btn l" id="exp">${ic('down')}Нусха олиш</button><button class="btn l" id="imp">Нусхадан тиклаш</button><input type="file" id="bf" accept=".json,application/json" hidden>
 <p class="p">${S.backup?'Охирги нусха: '+dayLabel(S.backup.slice(0,10)):'Ҳали нусха олинмаган'}</p></main>`;
 $('#exp').onclick=async()=>{const name=`osish-daftari-${today()}.json`;
  const blob=new Blob([JSON.stringify({app:'osish-daftari',v:2,habits:H,days:Object.values(DAYS),good:S.good||[],bad:S.bad||[]})],{type:'application/json'}),f=new File([blob],name,{type:blob.type});
  if(navigator.maxTouchPoints&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch(e){if(e.name==='AbortError')return;save(blob,name)}}else save(blob,name);
  S.backup=new Date().toISOString();await tx(o=>o('meta').put({...S,id:'s'}));settings();toast('Нусха тайёр')};
 $('#imp').onclick=()=>$('#bf').click();
 $('#bf').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let d;try{d=JSON.parse(await f.text())}catch{}
  if(!valid(d))return toast('Бу файл «Ўсиш дафтари» нусхаси эмас');
  if(!confirm(`Нусхада ${d.habits.length} одат, ${d.days.length} кун бор. Ҳозирги маълумот ўрнига қўйилади. Давом этилсинми?`))return;
  try{await tx(o=>{for(const s of['habits','days'])o(s).clear();d.habits.forEach(x=>o('habits').put(x));d.days.forEach(x=>o('days').put({id:x.id,m:x.m||{},sleep:x.sleep||0,mood:x.mood||0}))})}catch{return toast('Тикланмади')}
  S.good=Array.isArray(d.good)?d.good:(S.good||[]);S.bad=Array.isArray(d.bad)?d.bad:(S.bad||[]);try{await saveS()}catch{}
  await load();toast('Тикланди');go('#/')};
}

function mine(){
 const good=S.good||[],bad=S.bad||[];
 const item=(x,kind)=>`<div class="mitem">${kind==='bad'?`<button class="conv" data-conv="${x.id}">${ic('check')}Фойдалига</button>`:`<span class="dot g">${ic('check')}</span>`}<span class="mt">${esc(x.text)}</span><button class="rm" data-del-${kind}="${x.id}" aria-label="Ўчириш">${ic('trash')}</button></div>`;
 app.innerHTML=head('Яхши ва ёмон одатларим',bk)+`<main class="wrap" style="padding-top:16px">
 <p class="p" style="margin:0 2px 14px">Ўзингизни билиб олинг: қайси одатларингиз фойдали, қайсилари зарарли. Зарарли устида ишлаб, «Фойдалига» тугмаси билан ўтказиб боринг.</p>
 <p class="h" style="color:var(--green)">✅ Фойдали одатларим</p>
 <div class="card">${good.length?good.map(x=>item(x,'good')).join(''):`<div class="mitem"><span class="mt" style="color:var(--mute)">Ҳали йўқ — пастдан қўшинг</span></div>`}</div>
 <form id="gf" class="addf good"><input id="gi" placeholder="Фойдали одат ёзинг" maxlength="80" autocomplete="off"><button class="add" aria-label="Қўшиш">${ic('plus')}</button></form>
 <p class="h" style="color:var(--red);margin-top:22px">⚠️ Зарарли одатларим</p>
 <div class="card">${bad.length?bad.map(x=>item(x,'bad')).join(''):`<div class="mitem"><span class="mt" style="color:var(--mute)">Ҳали йўқ — пастдан қўшинг</span></div>`}</div>
 <form id="bf2" class="addf bad"><input id="bi" placeholder="Зарарли одат ёзинг" maxlength="80" autocomplete="off"><button class="add" aria-label="Қўшиш">${ic('plus')}</button></form>
 </main>`;
 const re=()=>mine();
 $('#gf').onsubmit=async e=>{e.preventDefault();const v=$('#gi').value.trim();if(!v)return;S.good=[...(S.good||[]),{id:uid(),text:v}];await saveS();re()};
 $('#bf2').onsubmit=async e=>{e.preventDefault();const v=$('#bi').value.trim();if(!v)return;S.bad=[...(S.bad||[]),{id:uid(),text:v}];await saveS();re()};
 $$('[data-del-good]').forEach(b=>b.onclick=async()=>{S.good=(S.good||[]).filter(x=>x.id!==b.dataset.delGood);await saveS();re()});
 $$('[data-del-bad]').forEach(b=>b.onclick=async()=>{S.bad=(S.bad||[]).filter(x=>x.id!==b.dataset.delBad);await saveS();re()});
 $$('[data-conv]').forEach(b=>b.onclick=async()=>{const x=(S.bad||[]).find(y=>y.id===b.dataset.conv);if(!x)return;
  const nn=prompt('Енди бу фойдали одат. Ижобий ном билан ёзинг:',x.text);if(nn===null)return;const text=nn.trim()||x.text;
  S.bad=S.bad.filter(y=>y.id!==x.id);S.good=[...(S.good||[]),{id:uid(),text}];await saveS();toast('Фойдалига ўтказилди');re()});
}
function render(){const[,a,b]=(location.hash||'#/').split('/');
 if(a==='month')month();else if(a==='day'&&b)dayEdit(b);else if(a==='do'&&b)detail(b);else if(a==='habits')habits();
 else if(a==='habit')habitForm(b);else if(a==='settings')settings();else if(a==='mine')mine();else home()}
app.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g&&!g.disabled)return go(g.dataset.go);if(e.target.closest('[data-back]'))back()});
addEventListener('hashchange',()=>{scrollTo(0,0);render()});
(async()=>{try{db=await open();await load();S={...(await new Promise(r=>{const q=db.transaction('meta').objectStore('meta').get('s');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)})||{})};render()}
 catch(e){app.innerHTML='<div class="empty"><b>Дафтар очилмади</b>Браузернинг махфий (инкогнито) режимидан чиқиб, қайта очинг</div>'}
 if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})})();
