// Oyunlar. Durum (gs) yalnızca oda sahibinde (host) değiştirilir: reduce(gs, a, who, ctx).
// ctx: {award(who,n), names, rand()} — view(root, gs, v) arayüzü çizer; v: {me, other, name(w), act(a), net}
import {WORDS,ABOUT,WYR} from './data.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const other=w=>w==='h'?'g':'h';
const pickN=(arr,n,used=[])=>{const pool=arr.map((_,i)=>i).filter(i=>!used.includes(i));const out=[];while(out.length<n&&pool.length)out.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);return out};
const trLow=s=>String(s).toLocaleLowerCase('tr-TR').trim().replace(/\s+/g,' ');
const WIN=(v,w)=>w===v.me?'Kazandın, helal aşgım!':esc(v.name(w))+' kazandı. Helal aşgım!';
const turnLine=(v,turn,extra='')=>`<p class="turn ${turn===v.me?'mine':''}">${turn===v.me?'Sıra sende'+extra:esc(v.name(turn))+' oynuyor…'}</p>`;

// ---------------- XOX ----------------
const L3=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const xox={id:'xox',name:'XOX',desc:'Klasik üçte üç. Her turda başlayan değişir.',
  init:()=>({b:Array(9).fill(''),turn:'h',first:'h',win:null,line:null,draw:false}),
  reduce(gs,a,who,ctx){
    if(a.k==='move'){if(gs.win||gs.draw||gs.turn!==who||gs.b[a.i])return gs;gs.b[a.i]=who;
      const l=L3.find(l=>l.every(i=>gs.b[i]===who));if(l){gs.win=who;gs.line=l;ctx.award(who,1)}else if(gs.b.every(x=>x))gs.draw=true;else gs.turn=other(who)}
    if(a.k==='again'&&(gs.win||gs.draw)){const f=other(gs.first);return {...xox.init(),turn:f,first:f}}
    return gs},
  view(root,gs,v){const sym=w=>w==='h'?'X':'O';
    root.innerHTML=`${gs.win?`<p class="turn big ${gs.win===v.me?'mine':''}">${WIN(v,gs.win)}</p>`:gs.draw?'<p class="turn big">Berabere</p>':turnLine(v,gs.turn,` (${sym(v.me)})`)}
     <div class="xox">${gs.b.map((c,i)=>`<button class="cell ${c?'p'+c:''} ${gs.line&&gs.line.includes(i)?'wl':''}" data-i="${i}" aria-label="Kare ${i+1}" ${c||gs.win||gs.draw||gs.turn!==v.me?'disabled':''}>${c?sym(c):''}</button>`).join('')}</div>
     ${gs.win||gs.draw?'<div class="center"><button class="btn pri" data-again>Yeni tur</button></div>':''}`;
    root.querySelectorAll('.cell').forEach(b=>b.onclick=()=>v.act({k:'move',i:+b.dataset.i}));
    const ag=root.querySelector('[data-again]');if(ag)ag.onclick=()=>v.act({k:'again'})}};

// ---------------- DÖRT BAĞLANTI ----------------
const C=7,R=6;
function c4win(b,r,c,w){const dirs=[[0,1],[1,0],[1,1],[1,-1]];for(const[dr,dc]of dirs){const cells=[[r,c]];for(const s of[1,-1]){let rr=r+dr*s,cc=c+dc*s;while(rr>=0&&rr<R&&cc>=0&&cc<C&&b[rr*C+cc]===w){cells.push([rr,cc]);rr+=dr*s;cc+=dc*s}}if(cells.length>=4)return cells.map(([a,b2])=>a*C+b2)}return null}
const c4={id:'c4',name:'Dört Bağlantı',desc:'Taşları sütunlara bırak, dördü yan yana getiren kazanır.',
  init:()=>({b:Array(C*R).fill(''),turn:'h',first:'h',win:null,line:null,draw:false,last:-1}),
  reduce(gs,a,who,ctx){
    if(a.k==='drop'){if(gs.win||gs.draw||gs.turn!==who)return gs;let r=-1;for(let rr=R-1;rr>=0;rr--)if(!gs.b[rr*C+a.c]){r=rr;break}if(r<0)return gs;
      gs.b[r*C+a.c]=who;gs.last=r*C+a.c;const l=c4win(gs.b,r,a.c,who);if(l){gs.win=who;gs.line=l;ctx.award(who,1)}else if(gs.b.every(x=>x))gs.draw=true;else gs.turn=other(who)}
    if(a.k==='again'&&(gs.win||gs.draw)){const f=other(gs.first);return {...c4.init(),turn:f,first:f}}
    return gs},
  view(root,gs,v){const my=!gs.win&&!gs.draw&&gs.turn===v.me;
    root.innerHTML=`${gs.win?`<p class="turn big ${gs.win===v.me?'mine':''}">${WIN(v,gs.win)}</p>`:gs.draw?'<p class="turn big">Berabere</p>':turnLine(v,gs.turn,'')}
     <div class="c4-legend"><span><i class="disc ph"></i>${esc(v.name('h'))}</span><span><i class="disc pg"></i>${esc(v.name('g'))}</span></div>
     <div class="c4 ${my?'live':''}">${Array.from({length:C},(_,c)=>`<button class="col" data-c="${c}" aria-label="Sütun ${c+1}" ${my&&!gs.b[c]?'':'disabled'}>${Array.from({length:R},(_,r)=>{const x=gs.b[r*C+c];return `<i class="slot ${x?'p'+x:''} ${gs.line&&gs.line.includes(r*C+c)?'wl':''} ${gs.last===r*C+c?'last':''}"></i>`}).join('')}</button>`).join('')}</div>
     ${gs.win||gs.draw?'<div class="center"><button class="btn pri" data-again>Yeni tur</button></div>':''}`;
    root.querySelectorAll('.col').forEach(b=>b.onclick=()=>v.act({k:'drop',c:+b.dataset.c}));
    const ag=root.querySelector('[data-again]');if(ag)ag.onclick=()=>v.act({k:'again'})}};

// ---------------- TAŞ KAĞIT MAKAS ----------------
const RPS={tas:'Taş',kagit:'Kağıt',makas:'Makas'},BEATS={tas:'makas',kagit:'tas',makas:'kagit'};
const RPS_SVG={tas:'<circle cx="24" cy="26" r="15"/><path d="M14 22c4-3 8-3 10 0m-2 8c3 2 7 2 10-1"/>',kagit:'<rect x="11" y="7" width="26" height="34" rx="3"/><path d="M17 16h14M17 22h14M17 28h10"/>',makas:'<circle cx="15" cy="34" r="6"/><circle cx="33" cy="34" r="6"/><path d="M19 30L34 8M29 30L14 8"/>'};
const ico=k=>`<svg viewBox="0 0 48 48" class="rps-i" aria-hidden="true">${RPS_SVG[k]}</svg>`;
const rps={id:'rps',name:'Taş Kağıt Makas',desc:'İkiniz aynı anda seçin. 3 olan kazanır.',
  init:()=>({pick:{h:null,g:null},wins:{h:0,g:0},last:null,round:1,done:null}),
  reduce(gs,a,who,ctx){
    if(a.k==='pick'&&!gs.done&&!gs.pick[who]&&RPS[a.v]){gs.pick[who]=a.v;
      if(gs.pick.h&&gs.pick.g){const h=gs.pick.h,g=gs.pick.g,w=h===g?null:BEATS[h]===g?'h':'g';if(w)gs.wins[w]++;gs.last={h,g,w};gs.pick={h:null,g:null};gs.round++;
        if(gs.wins.h>=3||gs.wins.g>=3){gs.done=gs.wins.h>=3?'h':'g';ctx.award(gs.done,1)}}}
    if(a.k==='again'&&gs.done)return rps.init();
    return gs},
  view(root,gs,v){const L=gs.last,o=v.other;
    root.innerHTML=`<div class="score-row"><span>${esc(v.name(v.me))} <b class="c${v.me}">${gs.wins[v.me]}</b></span><span class="muted">ilk 3 alan kazanır</span><span><b class="c${o}">${gs.wins[o]}</b> ${esc(v.name(o))}</span></div>
     ${L?`<div class="rps-show"><div>${ico(L[v.me])}<small>Sen</small></div><b>${L.w?L.w===v.me?'Bu el senin!':'Bu el '+esc(v.name(L.w))+'\'nin':'Berabere'}</b><div>${ico(L[o])}<small>${esc(v.name(o))}</small></div></div>`:''}
     ${gs.done?`<p class="turn big ${gs.done===v.me?'mine':''}">${WIN(v,gs.done)}</p><div class="center"><button class="btn pri" data-again>Yeniden oyna</button></div>`:
      `<p class="turn">${gs.pick[v.me]?'Seçimin yapıldı. '+(gs.pick[o]?'':esc(v.name(o))+' bekleniyor…'):(gs.pick[o]?esc(v.name(o))+' seçti, sıra sende!':'Seçimini yap')}</p>
      <div class="rps">${Object.keys(RPS).map(k=>`<button class="rps-b ${gs.pick[v.me]===k?'on':''}" data-v="${k}" ${gs.pick[v.me]?'disabled':''}>${ico(k)}<span>${RPS[k]}</span></button>`).join('')}</div>`}`;
    root.querySelectorAll('.rps-b').forEach(b=>b.onclick=()=>v.act({k:'pick',v:b.dataset.v}));
    const ag=root.querySelector('[data-again]');if(ag)ag.onclick=()=>v.act({k:'again'})}};

// ---------------- ÇİZ & TAHMİN ----------------
const DRAW_MS=80000;
// Hız puanı: kalan süreye göre. İlk 20 sn 5, 40 sn'ye kadar 4, 60 sn'ye kadar 3, sonrası 2 puan. Çizen, tahmin edenin yarısını (yukarı yuvarlanır) alır.
export const speedPts=left=>left<=0?1:1+Math.ceil(Math.min(1,left/DRAW_MS)*4);
// İpuçları: 40 sn kala ilk harf, 20 sn kala bir harf daha açılır.
const HINT_AT=[40000,20000];
const hintsOpen=(gs,now)=>HINT_AT.filter(t=>gs.endsAt-now<=t).length;
const mask=(w,open=[])=>w.split('').map((c,i)=>c===' '?'  ':open.includes(i)?c.toLocaleUpperCase('tr-TR'):'_').join(' ');
const lev=(a,b)=>{if(Math.abs(a.length-b.length)>1)return 9;const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]};
const plain=s=>trLow(s).replace(/[çğıöşüâîû]/g,c=>({ç:'c',ğ:'g',ı:'i',ö:'o',ş:'s',ü:'u',â:'a',î:'i',û:'u'}[c]));
const pickHints=w=>{const idx=w.split('').map((c,i)=>c===' '?-1:i).filter(i=>i>0);return [0,idx.length?idx[Math.floor(Math.random()*idx.length)]:0]};
const draw={id:'draw',name:'Çiz & Tahmin',desc:'Biri çizer, diğeri tahmin eder. Ne kadar hızlı bilirsen o kadar çok puan!',
  init:()=>({phase:'choose',drawer:'h',choices:pickN(WORDS,3).map(i=>WORDS[i]),word:null,endsAt:0,guesses:[],round:1,used:[],result:null,hints:[0,0],gain:null,best:null}),
  reduce(gs,a,who,ctx){const g=other(gs.drawer);
    if(a.k==='choose'&&gs.phase==='choose'&&who===gs.drawer&&gs.choices.includes(a.w)){gs.word=a.w;gs.phase='draw';gs.endsAt=ctx.now()+DRAW_MS;gs.guesses=[];gs.used.push(a.w);gs.hints=pickHints(a.w);gs.gain=null}
    else if(a.k==='guess'&&gs.phase==='draw'&&who===g){const t=String(a.text||'').slice(0,40);if(!t.trim())return gs;
      const ok=trLow(t)===trLow(gs.word)||plain(t)===plain(gs.word);
      const near=!ok&&gs.word.length>=3&&lev(plain(t),plain(gs.word))<=1;
      gs.guesses.push({t,ok,near});gs.guesses=gs.guesses.slice(-8);
      if(ok){const left=Math.max(0,gs.endsAt-ctx.now()),secs=Math.max(1,Math.round((DRAW_MS-left)/1000)),gp=speedPts(left),dp=Math.ceil(gp/2);
        gs.phase='reveal';gs.result='ok';gs.gain={g:gp,d:dp,secs,who:g};ctx.award(g,gp);ctx.award(gs.drawer,dp);
        if(!gs.best||secs<gs.best.secs){gs.best={secs,who:g,word:gs.word};gs.gain.record=true}}}
    else if(a.k==='giveup'&&gs.phase==='draw'){gs.phase='reveal';gs.result='pas'}
    else if(a.k==='tick'&&gs.phase==='draw'&&ctx.now()>gs.endsAt){gs.phase='reveal';gs.result='sure'}
    else if(a.k==='next'&&gs.phase==='reveal'){gs.drawer=g;gs.phase='choose';gs.round++;gs.word=null;gs.guesses=[];gs.result=null;gs.gain=null;const pool=WORDS.filter(w=>!gs.used.includes(w));gs.choices=pickN(pool,3).map(i=>pool[i])}
    return gs},
  tick:(gs,now)=>gs.phase==='draw'&&now>gs.endsAt,
  view(root,gs,v){
    const me=v.me,drawer=gs.drawer===me;
    if(root.dataset.round!==String(gs.round)||!root.querySelector('canvas')){root.dataset.round=gs.round;
      root.innerHTML=`<div class="draw-top"><div id="dInfo"></div><div class="timer" id="dTime"></div></div>
       <div class="canvas-wrap"><canvas id="cv" width="800" height="600" aria-label="Çizim alanı"></canvas><div class="cv-over" id="cvOver"></div></div>
       <div class="tools" id="dTools"></div><div id="dBottom"></div>`;
      setupCanvas(root,v)}
    const info=root.querySelector('#dInfo'),bottom=root.querySelector('#dBottom'),tools=root.querySelector('#dTools'),over=root.querySelector('#cvOver');
    root._canDraw=drawer&&gs.phase==='draw';
    tools.innerHTML=root._canDraw?`${['#1d1a2b','#e5484d','#f59e0b','#2f9e6b','#3b6fe0','#a855f7'].map((c,i)=>`<button class="sw ${(root._col||'#1d1a2b')===c?'on':''}" data-c="${c}" style="background:${c}" aria-label="Renk ${i+1}"></button>`).join('')}<button class="btn sm ${root._w===14?'on':''}" data-w="14">Kalın</button><button class="btn sm ${root._w!==14?'on':''}" data-w="5">İnce</button><button class="btn sm" data-clear>Temizle</button>`:'';
    tools.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{root._col=b.dataset.c;draw.view(root,gs,v)});
    tools.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{root._w=+b.dataset.w;draw.view(root,gs,v)});
    const cl=tools.querySelector('[data-clear]');if(cl)cl.onclick=()=>{root._clear();v.send('ink',{clear:true,r:gs.round})};
    over.hidden=gs.phase==='draw';
    if(gs.phase==='choose'){info.innerHTML=`<b>Tur ${gs.round}</b> · çizen: ${esc(v.name(gs.drawer))}`;
      over.innerHTML=drawer?`<p>Çizeceğin kelimeyi seç</p><div class="row center">${gs.choices.map(w=>`<button class="btn pri" data-w2="${esc(w)}">${esc(w)}</button>`).join('')}</div>`:`<p>${esc(v.name(gs.drawer))} bir kelime seçiyor…</p>`;
      over.querySelectorAll('[data-w2]').forEach(b=>b.onclick=()=>v.act({k:'choose',w:b.dataset.w2}));bottom.innerHTML=''}
    else if(gs.phase==='draw'){const lastG=gs.guesses[gs.guesses.length-1];
      info.innerHTML=drawer?`Çiz: <b class="word">${esc(gs.word)}</b>`:`Tahmin et: <span class="mask" id="dMask">${esc(mask(gs.word,gs.hints.slice(0,hintsOpen(gs,v.now()))))}</span> <small class="muted">(${gs.word.replace(/ /g,'').length} harf)</small>`;
      bottom.innerHTML=`<div class="speed" id="dSpeed"></div>${lastG&&lastG.near?`<p class="near" role="status">${drawer?esc(v.name(other(gs.drawer)))+' çok yaklaştı!':'Çok yakın! Bir harfi kontrol et.'}</p>`:''}<ul class="guesses">${gs.guesses.map(x=>`<li class="${x.ok?'ok':x.near?'nr':''}">${esc(x.t)}</li>`).join('')}</ul>`+(drawer?'<div class="row"><button class="btn sm" data-give>Pas geç</button></div>':`<form class="row guess-f"><label class="vh" for="gIn">Tahminin</label><input id="gIn" autocomplete="off" maxlength="40" placeholder="Tahminini yaz"><button class="btn pri">Tahmin et</button></form>`);
      const f=bottom.querySelector('form');if(f){f.onsubmit=e=>{e.preventDefault();const i=f.querySelector('input');if(i.value.trim())v.act({k:'guess',text:i.value});i.value='';i.focus()};if(document.activeElement===document.body)f.querySelector('input').focus()}
      const gv=bottom.querySelector('[data-give]');if(gv)gv.onclick=()=>v.act({k:'giveup'})}
    else{info.innerHTML=`Kelime: <b class="word">${esc(gs.word)}</b>`;over.hidden=true;
      const G2=gs.gain;
      bottom.innerHTML=`<p class="turn big ${gs.result==='ok'?'mine':''}">${gs.result==='ok'?(G2.who===me?`${G2.secs} saniyede bildin, helal aşgım!`:esc(v.name(G2.who))+` ${G2.secs} saniyede bildi, helal aşgım!`):gs.result==='sure'?'Süre doldu':'Pas geçildi'}</p>
       ${gs.result==='ok'?`<div class="gain"><span><b>+${G2.g}</b>${G2.who===me?'sana':esc(v.name(G2.who))}</span><span><b>+${G2.d}</b>${gs.drawer===me?'sana (çizen)':esc(v.name(gs.drawer))+' (çizen)'}</span></div>${G2.record&&gs.round>1?'<p class="muted center-t">Bu oyunun en hızlı tahmini!</p>':''}`:''}
       ${gs.best?`<p class="muted sm center-t">Rekor: ${esc(gs.best.who===me?'sen':v.name(gs.best.who))}, "${esc(gs.best.word)}" ${gs.best.secs} sn</p>`:''}<div class="center"><button class="btn pri" data-next>Sıradaki tur (roller değişir)</button></div>`;
      bottom.querySelector('[data-next]').onclick=()=>v.act({k:'next'})}
    clearInterval(root._tm);const tEl=root.querySelector('#dTime');const upd=()=>{if(gs.phase!=='draw'){tEl.textContent='';return}const left=gs.endsAt-v.now(),s=Math.max(0,Math.ceil(left/1000));tEl.textContent=s+' sn';tEl.classList.toggle('low',s<=10);
      const sp=root.querySelector('#dSpeed');if(sp){const p=speedPts(Math.max(0,left));sp.innerHTML=`<span>Şimdi bilirse</span>${[5,4,3,2].map(n=>`<i class="${n===p?'on':''} ${n>p?'gone':''}">${n}</i>`).join('')}<span>puan</span>`}
      const mk=root.querySelector('#dMask');if(mk){const t=mask(gs.word,gs.hints.slice(0,hintsOpen(gs,v.now())));if(mk.textContent!==t)mk.textContent=t}};upd();root._tm=setInterval(upd,500);
  },
  onMsg(root,m,gs){if(m.t!=='ink'||!root._ink)return;if(String(m.r)!==String(gs.round))return;if(m.clear)root._clear();else root._ink(m.s)}};
function setupCanvas(root,v){const cv=root.querySelector('#cv'),x=cv.getContext('2d');x.lineCap='round';x.lineJoin='round';
  const paint=s=>{x.strokeStyle=s.c;x.lineWidth=s.w;x.beginPath();s.p.forEach(([a,b],i)=>{const X=a*cv.width,Y=b*cv.height;i?x.lineTo(X,Y):x.moveTo(X,Y)});if(s.p.length===1)x.lineTo(s.p[0][0]*cv.width+.1,s.p[0][1]*cv.height);x.stroke()};
  root._ink=s=>paint(s);root._clear=()=>x.clearRect(0,0,cv.width,cv.height);
  let cur=null,buf=null,last=0;
  const pt=e=>{const r=cv.getBoundingClientRect();return [Math.round((e.clientX-r.left)/r.width*1000)/1000,Math.round((e.clientY-r.top)/r.height*1000)/1000]};
  const flush=()=>{if(buf&&buf.p.length>1){v.send('ink',{s:buf,r:root.dataset.round});buf={c:buf.c,w:buf.w,p:[buf.p[buf.p.length-1]]}}};
  cv.addEventListener('pointerdown',e=>{if(!root._canDraw)return;e.preventDefault();cv.setPointerCapture(e.pointerId);const p=pt(e);cur={c:root._col||'#1d1a2b',w:root._w||5,p:[p]};buf={...cur,p:[p]};paint(cur)});
  cv.addEventListener('pointermove',e=>{if(!cur)return;const p=pt(e);const seg={c:cur.c,w:cur.w,p:[cur.p[cur.p.length-1],p]};cur.p.push(p);buf.p.push(p);paint(seg);if(Date.now()-last>45){last=Date.now();flush()}});
  const end=()=>{if(!cur)return;if(buf.p.length===1&&cur.p.length===1)v.send('ink',{s:cur,r:root.dataset.round});else flush();cur=null;buf=null};
  cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);cv.addEventListener('pointerleave',end);
}

// ---------------- KELİME ZİNCİRİ ----------------
const CHAIN_MS=20000;
const START=WORDS.filter(w=>!w.includes(' ')&&!/[ğ]$/.test(w));
const lastLetter=w=>{const s=trLow(w).replace(/[^a-zçğıöşüâîû]/g,'');let l=s.slice(-1);if(l==='ğ')l=s.slice(-2,-1);return l};
const chain={id:'chain',name:'Kelime Zinciri',desc:'Kelimeyi bir öncekinin son harfiyle başlat. 20 saniyen var.',
  init:()=>({words:[{w:START[Math.floor(Math.random()*START.length)],who:null}],turn:'h',endsAt:0,started:false,msg:'',lost:null}),
  reduce(gs,a,who,ctx){
    const startTimer=()=>{gs.endsAt=ctx.now()+CHAIN_MS;gs.started=true};
    if(a.k==='word'&&!gs.lost&&gs.turn===who){const w=trLow(a.w).slice(0,30),prev=gs.words[gs.words.length-1].w;
      if(!/^[a-zçğıöşüâîû]{2,}$/.test(w)){gs.msg='Yalnızca harflerden oluşan, en az 2 harfli tek kelime yaz.';return gs}
      if(w[0]!==lastLetter(prev)){gs.msg=`Kelime "${lastLetter(prev).toLocaleUpperCase('tr-TR')}" harfiyle başlamalı.`;return gs}
      if(gs.words.some(x=>x.w===w)){gs.msg='Bu kelime zaten kullanıldı.';return gs}
      gs.words.push({w,who});gs.words=gs.words.slice(-40);gs.turn=other(who);gs.msg='';startTimer()}
    else if(a.k==='object'&&!gs.lost){const lw=gs.words[gs.words.length-1];if(lw.who&&lw.who!==who){gs.words.pop();gs.turn=lw.who;gs.msg=`${ctx.names[who]} itiraz etti: "${lw.w}" geçersiz sayıldı. ${ctx.names[lw.who]} yeni kelime bulmalı.`;startTimer()}}
    else if(a.k==='tick'&&gs.started&&!gs.lost&&ctx.now()>gs.endsAt){gs.lost=gs.turn;ctx.award(other(gs.turn),1)}
    else if(a.k==='again'&&gs.lost){const n=chain.init();n.turn=other(gs.lost);return n}
    return gs},
  tick:(gs,now)=>gs.started&&!gs.lost&&now>gs.endsAt,
  view(root,gs,v){const prev=gs.words[gs.words.length-1],L=lastLetter(prev.w).toLocaleUpperCase('tr-TR'),my=gs.turn===v.me&&!gs.lost;
    root.innerHTML=`<div class="chain-head"><div>Son kelime<b>${esc(prev.w)}</b></div><div class="letter" aria-label="Başlaması gereken harf">${esc(L)}</div><div class="timer" id="cTime"></div></div>
     ${gs.lost?`<p class="turn big ${gs.lost!==v.me?'mine':''}">${gs.lost===v.me?'Süren doldu. '+WIN(v,v.other):WIN(v,v.me)+' '+esc(v.name(gs.lost))+' kelime bulamadı.'}</p><div class="center"><button class="btn pri" data-again>Yeni zincir</button></div>`:turnLine(v,gs.turn,`: "${esc(L)}" ile başlayan bir kelime yaz`)}
     ${my?`<form class="row guess-f"><label class="vh" for="wIn">Kelimen</label><input id="wIn" autocomplete="off" maxlength="30" placeholder="${esc(L)}…"><button class="btn pri">Gönder</button></form>`:''}
     ${gs.msg?`<p class="note">${esc(gs.msg)}</p>`:''}
     ${!gs.lost&&prev.who&&prev.who!==v.me?`<div class="row"><button class="btn sm" data-obj>İtiraz et: "${esc(prev.w)}" gerçek bir kelime değil</button></div>`:''}
     <ol class="chain">${gs.words.slice().reverse().map(x=>`<li class="${x.who?'p'+x.who:''}"><span>${esc(x.w)}</span><small>${x.who?esc(v.name(x.who)):'başlangıç'}</small></li>`).join('')}</ol>`;
    const f=root.querySelector('form');if(f){f.onsubmit=e=>{e.preventDefault();const i=f.querySelector('input');if(i.value.trim())v.act({k:'word',w:i.value});i.value=''};f.querySelector('input').focus()}
    const ob=root.querySelector('[data-obj]');if(ob)ob.onclick=()=>v.act({k:'object'});
    const ag=root.querySelector('[data-again]');if(ag)ag.onclick=()=>v.act({k:'again'});
    clearInterval(root._tm);const t=root.querySelector('#cTime');const upd=()=>{if(!gs.started||gs.lost){t.textContent=gs.started?'':'süre ilk kelimeyle başlar';return}const s=Math.max(0,Math.ceil((gs.endsAt-v.now())/1000));t.textContent=s+' sn';t.classList.toggle('low',s<=5)};upd();root._tm=setInterval(upd,300)}};

// ---------------- BENİ NE KADAR TANIYORSUN ----------------
export const ABOUT_COUNTS=[5,10,15,20,30];
const TIERS=[[90,'Ruh eşi seviyesi! Birbirinizi ezbere biliyorsunuz.'],[70,'Çok iyi tanıyorsunuz, helal aşgım!'],[50,'Fena değil, ama keşfedecek çok şey var.'],[25,'Daha çok sohbet lazım, bu akşam konuşun!'],[0,'Yeni tanışmış gibisiniz… tekrar oynayın!']];
const tier=p=>TIERS.find(([m])=>p>=m)[1];
const about={id:'about',name:'Beni Ne Kadar Tanıyorsun?',desc:'Biri kendi cevabını verir, diğeri tahmin eder. 5 ile 30 soru arasında seç.',
  init:(n=null)=>({phase:n?'play':'setup',n:n||10,round:1,subject:'h',q:pickN(ABOUT,1)[0],ans:{h:null,g:null},reveal:false,used:[],hits:{h:0,g:0},asked:{h:0,g:0},streak:{h:0,g:0},bestStreak:{h:0,g:0},done:false}),
  reduce(gs,a,who,ctx){
    if(gs.phase==='setup'){if(a.k==='start'&&ABOUT_COUNTS.includes(a.n))return about.init(Math.min(a.n,ABOUT.length));return gs}
    if(a.k==='answer'&&!gs.reveal&&!gs.done&&gs.ans[who]==null&&a.v>=0&&a.v<4){gs.ans[who]=a.v;
      if(gs.ans.h!=null&&gs.ans.g!=null){gs.reveal=true;const gu=other(gs.subject);gs.asked[gu]++;
        if(gs.ans.h===gs.ans.g){gs.hits[gu]++;gs.streak[gu]++;gs.bestStreak[gu]=Math.max(gs.bestStreak[gu],gs.streak[gu]);
          // seri bonusu: üst üste 3. doğrudan itibaren +1 ekstra
          ctx.award(gu,gs.streak[gu]>=3?2:1)}else gs.streak[gu]=0}}
    else if(a.k==='next'&&gs.reveal){gs.used.push(gs.q);if(gs.round>=gs.n){gs.done=true;return gs}gs.round++;gs.subject=other(gs.subject);gs.q=pickN(ABOUT,1,gs.used)[0];gs.ans={h:null,g:null};gs.reveal=false}
    else if(a.k==='again'&&gs.done)return about.init();
    return gs},
  view(root,gs,v){const o=v.other;
    if(gs.phase==='setup'){
      root.innerHTML=`<h2 class="q center-t">Kaç soru olsun?</h2><p class="muted center-t">Sorular sırayla ikinize sorulur: biri kendi cevabını verir, diğeri tahmin eder. Havuzda ${ABOUT.length} farklı soru var.</p>
       <div class="nset">${ABOUT_COUNTS.map(n=>`<button class="btn ${n===10?'pri':''}" data-n="${n}">${n}</button>`).join('')}</div>
       <p class="muted sm center-t">Üst üste 3 doğru bilirsen her doğru 2 puan.</p>`;
      root.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>v.act({k:'start',n:+b.dataset.n}));return}
    const [q,opts]=ABOUT[gs.q],subj=gs.subject===v.me;
    const pct=w=>gs.asked[w]?Math.round(100*gs.hits[w]/gs.asked[w]):0;
    if(gs.done){const avg=Math.round((pct('h')+pct('g'))/2);
      root.innerHTML=`<p class="turn big">Sonuç · ${gs.n} soru</p><div class="match-res"><div><b>%${pct(v.me)}</b><span>Senin ${esc(v.name(o))}'yi tanıma oranın</span></div><div><b>%${pct(o)}</b><span>${esc(v.name(o))}'nin seni tanıma oranı</span></div></div>
       <p class="tier">${tier(avg)}</p><p class="muted sm center-t">En uzun seri: sen ${gs.bestStreak[v.me]} · ${esc(v.name(o))} ${gs.bestStreak[o]}</p><div class="center"><button class="btn pri" data-again>Yeniden oyna</button></div>`;
      root.querySelector('[data-again]').onclick=()=>v.act({k:'again'});return}
    const title=subj?`Senin hakkında: kendi cevabını seç`:`${esc(v.name(gs.subject))} ne cevap verdi? Tahmin et`;
    const gu=other(gs.subject),hit=gs.reveal&&gs.ans.h===gs.ans.g,st=gs.streak[gu];
    root.innerHTML=`<div class="aprog"><p class="muted">Soru ${gs.round} / ${gs.n}</p><div class="meter"><i style="width:${Math.round(100*(gs.round-(gs.reveal?0:1))/gs.n)}%"></i></div></div><p class="q-sub">${title}</p><h2 class="q">${esc(q)}</h2>
     <div class="opts">${opts.map((x,i)=>{let cls='';if(gs.reveal){if(i===gs.ans[gs.subject])cls='truth';if(i===gs.ans[gu]&&!hit)cls+=' wrongp'}else if(gs.ans[v.me]===i)cls='on';
       return `<button class="opt ${cls}" data-v="${i}" ${gs.reveal||gs.ans[v.me]!=null?'disabled':''}>${esc(x)}${gs.reveal&&i===gs.ans[gs.subject]?'<small>gerçek cevap</small>':''}${gs.reveal&&i===gs.ans[gu]&&!hit?'<small>tahmin</small>':''}</button>`}).join('')}</div>
     ${gs.reveal?`<p class="turn big ${hit?'mine':''}">${gu===v.me?(hit?'Bildin, helal aşgım! ♥':'Bilemedin'):(hit?esc(v.name(gu))+' bildi, helal aşgım! ♥':esc(v.name(gu))+' bilemedi')}</p>${hit&&st>=3?`<p class="streak">${st} doğru üst üste! Bu soru 2 puan</p>`:''}<div class="center"><button class="btn pri" data-next>${gs.round>=gs.n?'Sonucu gör':'Sonraki soru'}</button></div>`:
      `<p class="turn">${gs.ans[v.me]!=null?(gs.ans[o]!=null?'':esc(v.name(o))+' bekleniyor…'):(gs.ans[o]!=null?esc(v.name(o))+' cevapladı, sıra sende':'')}</p>`}
     <p class="muted sm">Tanıma skoru: sen ${gs.hits[v.me]}/${gs.asked[v.me]} · ${esc(v.name(o))} ${gs.hits[o]}/${gs.asked[o]}</p>`;
    root.querySelectorAll('.opt').forEach(b=>b.onclick=()=>v.act({k:'answer',v:+b.dataset.v}));
    const n=root.querySelector('[data-next]');if(n)n.onclick=()=>v.act({k:'next'});}};

// ---------------- HANGİSİNİ SEÇERDİN ----------------
const wyr={id:'wyr',name:'Hangisini Seçerdin?',desc:'İkiniz aynı anda seçin, ne kadar uyumlu olduğunuzu görün.',
  init:()=>({q:pickN(WYR,1)[0],pick:{h:null,g:null},reveal:false,used:[],same:0,total:0}),
  reduce(gs,a,who){
    if(a.k==='pick'&&!gs.reveal&&gs.pick[who]==null&&(a.v===0||a.v===1)){gs.pick[who]=a.v;if(gs.pick.h!=null&&gs.pick.g!=null){gs.reveal=true;gs.total++;if(gs.pick.h===gs.pick.g)gs.same++}}
    else if(a.k==='next'&&gs.reveal){gs.used.push(gs.q);if(gs.used.length>=WYR.length)gs.used=[];gs.q=pickN(WYR,1,gs.used)[0];gs.pick={h:null,g:null};gs.reveal=false}
    return gs},
  view(root,gs,v){const [A,B]=WYR[gs.q],o=v.other,pct=gs.total?Math.round(100*gs.same/gs.total):0;
    root.innerHTML=`<div class="uyum"><span>Uyum</span><div class="meter"><i style="width:${pct}%"></i></div><b>%${pct}</b><small class="muted">${gs.same}/${gs.total}</small></div>
     <h2 class="q center-t">Hangisini seçerdin?</h2>
     <div class="wyr">${[A,B].map((x,i)=>`<button class="wy ${!gs.reveal&&gs.pick[v.me]===i?'on':''} ${gs.reveal?'rv':''}" data-v="${i}" ${gs.reveal||gs.pick[v.me]!=null?'disabled':''}><span>${esc(x)}</span>${gs.reveal?`<small>${[gs.pick[v.me]===i?'Sen':'',gs.pick[o]===i?esc(v.name(o)):''].filter(Boolean).join(' + ')||'&nbsp;'}</small>`:''}</button>`).join('<b class="or">ya da</b>')}</div>
     ${gs.reveal?`<p class="turn big ${gs.pick.h===gs.pick.g?'mine':''}">${gs.pick.h===gs.pick.g?'Aynı seçim, aşgım! ♥':'Farklı seçtiniz'}</p><div class="center"><button class="btn pri" data-next>Sonraki</button></div>`:
      `<p class="turn">${gs.pick[v.me]!=null?(gs.pick[o]!=null?'':esc(v.name(o))+' bekleniyor…'):(gs.pick[o]!=null?esc(v.name(o))+' seçti, sıra sende':'İkiniz de seçin')}</p>`}`;
    root.querySelectorAll('.wy').forEach(b=>b.onclick=()=>v.act({k:'pick',v:+b.dataset.v}));
    const n=root.querySelector('[data-next]');if(n)n.onclick=()=>v.act({k:'next'})}};

export const GAMES=[xox,c4,rps,draw,chain,about,wyr];
export const GROUPS=[['Klasik oyunlar',['xox','c4','rps']],['Çizim ve kelime',['draw','chain']],['Çift soruları',['about','wyr']]];
