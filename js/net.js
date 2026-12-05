// İki cihaz arası bağlantı. Varsayılan: PeerJS (WebRTC, ücretsiz eşleştirme sunucusu).
// ?yerel=1 ile aynı tarayıcıdaki iki sekme arasında BroadcastChannel kullanılır (test ve tek cihaz için).
const PREFIX='ikimiz-oda-';
const handlers={};let status=()=>{};
export const net={role:null,code:null,connected:false,mode:null};
export function on(type,fn){(handlers[type]=handlers[type]||[]).push(fn)}
export function onStatus(fn){status=fn}
function emit(msg){(handlers[msg.t]||[]).forEach(f=>{try{f(msg)}catch(e){console.error(e)}});(handlers['*']||[]).forEach(f=>f(msg))}
let sendFn=()=>false;
export function send(t,data={}){return sendFn({t,...data})}

export const newCode=()=>{const A='ABCDEFGHJKMNPQRSTUVWXYZ23456789';let s='';for(let i=0;i<5;i++)s+=A[Math.floor(Math.random()*A.length)];return s};
const useLocal=()=>new URLSearchParams(location.search).has('yerel');
const noLib=()=>typeof Peer==='undefined';

// Bağlantı kütüphanesi web'de arka planda yüklenir: hazır olana kadar birkaç saniye bekle
const waitLib=()=>new Promise((res,rej)=>{let n=0;const t=setInterval(()=>{if(!noLib()){clearInterval(t);res()}else if(++n>40){clearInterval(t);rej({kod:'lib'})}},150);if(!noLib()){clearInterval(t);res()}});
export function host(code){net.role='host';net.code=code;return useLocal()?localStart():waitLib().then(peerHost)}
export function join(code){net.role='guest';net.code=code.toUpperCase();return useLocal()?localStart():waitLib().then(peerJoin)}

// ---- BroadcastChannel (yerel) ----
let bc=null;
function localStart(){
  net.mode='yerel';bc&&bc.close();bc=new BroadcastChannel(PREFIX+net.code);
  const me=net.role;
  bc.onmessage=e=>{const m=e.data;if(m.__from===me)return;if(m.t==='__ping'){bc.postMessage({t:'__pong',__from:me});if(!net.connected)up()}else if(m.t==='__pong'){if(!net.connected)up()}else emit(m)};
  sendFn=m=>{bc.postMessage({...m,__from:me});return true};
  bc.postMessage({t:'__ping',__from:me});
  status('bekliyor');
  const iv=setInterval(()=>{if(net.connected)return clearInterval(iv);bc.postMessage({t:'__ping',__from:me})},700);
  return Promise.resolve();
}
function up(){net.connected=true;try{status('bagli')}catch(e){console.error(e)}emit({t:'__connected'})}
function down(){if(!net.connected)return;net.connected=false;try{status('koptu')}catch(e){console.error(e)}emit({t:'__disconnected'})}

// ---- PeerJS ----
let peer=null,conn=null;
function wire(c){conn=c;
  c.on('open',()=>{sendFn=m=>{if(!conn||!conn.open)return false;conn.send(m);return true};up()});
  c.on('data',m=>{if(m&&m.t==='__hb')return;emit(m)});
  c.on('close',()=>{if(conn===c)down()});
  c.on('error',e=>{console.warn(e)});
}
function peerHost(){
  net.mode='peer';status('baglaniyor');
  return new Promise((res,rej)=>{
    peer=new Peer(PREFIX+net.code,{debug:1});
    peer.on('open',()=>{status('bekliyor');res()});
    peer.on('connection',c=>{if(conn&&conn.open){c.on('open',()=>{c.send({t:'__full'});setTimeout(()=>c.close(),300)});return}wire(c)});
    peer.on('error',e=>{if(e.type==='unavailable-id')rej({kod:'dolu'});else if(e.type==='network'||e.type==='server-error'||e.type==='socket-error')rej({kod:'ag',msg:e.message});else console.warn(e)});
    peer.on('disconnected',()=>{try{peer.reconnect()}catch(e){}});
  });
}
function peerJoin(){
  net.mode='peer';status('baglaniyor');
  return new Promise((res,rej)=>{
    peer=new Peer({debug:1});
    peer.on('open',()=>{const c=peer.connect(PREFIX+net.code,{reliable:true,serialization:'json'});wire(c);c.on('open',res);
      setTimeout(()=>{if(!net.connected)rej({kod:'yok'})},12000)});
    peer.on('error',e=>{if(e.type==='peer-unavailable')rej({kod:'yok'});else if(e.type==='network'||e.type==='server-error'||e.type==='socket-error')rej({kod:'ag',msg:e.message});else console.warn(e)});
  });
}
export function rejoin(){if(net.mode==='peer'&&net.role==='guest'&&peer){const c=peer.connect(PREFIX+net.code,{reliable:true,serialization:'json'});wire(c)}}
// canlı tutma
setInterval(()=>{if(net.connected&&net.mode==='peer')send('__hb')},5000);
