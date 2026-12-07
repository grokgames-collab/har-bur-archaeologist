'use strict';
/* ===== Har-Bur Archaeologist — core utilities ===== */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash2(x,y,s=0){let h=(x*374761393+y*668265263+s*982451653)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296}
function noise1(x,s=0){const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return lerp(hash2(i,7,s),hash2(i+1,7,s),u)*2-1}
function noise2(x,y,s=0){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);
  return lerp(lerp(hash2(ix,iy,s),hash2(ix+1,iy,s),ux),lerp(hash2(ix,iy+1,s),hash2(ix+1,iy+1,s),ux),uy)}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function hexRGB(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return[n>>16&255,n>>8&255,n&255]}
function rgbHex(r,g,b){return'#'+[r,g,b].map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('')}
function shade(h,a){const[r,g,b]=hexRGB(h);return a>=0?rgbHex(r+(255-r)*a,g+(255-g)*a,b+(255-b)*a):rgbHex(r*(1+a),g*(1+a),b*(1+a))}
function mix(h1,h2,t){const a=hexRGB(h1),b=hexRGB(h2);return rgbHex(lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t))}
function rgba(h,a){const[r,g,b]=hexRGB(h);return`rgba(${r},${g},${b},${a})`}
function shuffle(a,r=Math.random){for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function fmtTime(s){s=Math.max(0,Math.floor(s));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,ss=s%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(ss).padStart(2,'0')}
const fmtN=n=>Math.round(n).toLocaleString('en-US');
/* ----- assets ----- */
const PIC={};
function imgURL(n){return (window.IMG&&IMG[n])||''}
function loadPics(){const ps=[];for(const k in (window.IMG||{})){const im=new Image();im.decoding='async';PIC[k]=im;ps.push(new Promise(r=>{im.onload=im.onerror=r}));im.src=IMG[k]}return Promise.all(ps)}
const LVIDX={};LEVELS.forEach((l,i)=>LVIDX[l.id]=i);
const heroById=id=>HEROES.find(h=>h.id===id)||HEROES[0];
const artKey=(li,i)=>'a'+String(li*30+i).padStart(3,'0');
/* artifact record accessor */
function ART(li,i){const a=LEVELS[li].arts[i];return{name:a[0],date:a[1],found:a[2],mat:a[3],today:a[4],info:a[5],q:a[6],right:a[7],wrong:[a[8],a[9],a[10]],img:artKey(li,i)}}
/* ----- persistent storage ----- */
const Store={
  ok:(()=>{try{localStorage.setItem('harbur_t','1');localStorage.removeItem('harbur_t');return true}catch(e){return false}})(),
  mem:{},
  get(k){try{return JSON.parse(this.ok?localStorage.getItem(k):this.mem[k]||'null')}catch(e){return null}},
  set(k,v){const s=JSON.stringify(v);if(this.ok){try{localStorage.setItem(k,s)}catch(e){console.warn('save failed',e);return false}}else this.mem[k]=s;return true},
  del(k){if(this.ok)localStorage.removeItem(k);else delete this.mem[k]},
  slot(i){return this.get('harbur_slot'+i)},
  frozen:false, /* curator mode: nothing may be written to save slots or the high-score table */
  saveSlot(i,d){if(this.frozen)return false;d.updated=Date.now();return this.set('harbur_slot'+i,d)},
  delSlot(i){if(this.frozen)return;this.del('harbur_slot'+i)},
  scores(){return this.get('harbur_scores')||{}},
  addScore(lv,e){if(this.frozen)return{list:[],id:'curator'};const all=this.scores();const l=all[lv]||[];e.id=Date.now()+'_'+Math.random().toString(36).slice(2,6);l.push(e);l.sort((a,b)=>b.score-a.score);all[lv]=l.slice(0,10);this.set('harbur_scores',all);return{list:all[lv],id:e.id}}
};
function newProfile(hero){const unlocked={};LEVELS.forEach(l=>unlocked[l.id]=!l.code);return{v:1,hero,created:Date.now(),updated:Date.now(),unlocked,deeds:{},golden:false,seenTut:false,levels:{}}}
/* RLE for tile maps */
function rleEnc(arr){let out='',i=0;while(i<arr.length){const v=arr[i];let n=1;while(i+n<arr.length&&arr[i+n]===v)n++;out+=v+n.toString(36)+'.';i+=n}return out}
function rleDec(s,len){const a=new Uint8Array(len);let p=0;for(const tok of s.split('.')){if(!tok)continue;const v=+tok[0],n=parseInt(tok.slice(1),36);a.fill(v,p,p+n);p+=n}return a}
/* tool SVG icons */
const ICON={
pick:`<svg viewBox="0 0 64 64"><path d="M30 18 L50 58" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round"/><path d="M30 18 L50 58" stroke="#c48a4a" stroke-width="3" stroke-linecap="round"/><path d="M6 22 Q30 2 58 16 Q34 12 8 26Z" fill="#cfd6de" stroke="#5d6670" stroke-width="2"/></svg>`,
shovel:`<svg viewBox="0 0 64 64"><path d="M14 6 L38 40" stroke="#8a5a2b" stroke-width="6" stroke-linecap="round"/><path d="M8 8h14" stroke="#3a2a1a" stroke-width="6" stroke-linecap="round"/><path d="M34 34 L52 46 Q60 60 46 60 Q34 58 30 46Z" fill="#b8c2cc" stroke="#55606a" stroke-width="2"/></svg>`,
trowel:`<svg viewBox="0 0 64 64"><path d="M10 54 L24 40" stroke="#7a3b1a" stroke-width="8" stroke-linecap="round"/><path d="M24 40 L30 34" stroke="#666" stroke-width="3"/><path d="M28 36 L54 8 L58 14 L34 40Z" fill="#dfe5ea" stroke="#5a646e" stroke-width="2"/></svg>`,
brush:`<svg viewBox="0 0 64 64"><path d="M14 54 L34 30" stroke="#b5562a" stroke-width="7" stroke-linecap="round"/><rect x="31" y="22" width="12" height="10" rx="2" transform="rotate(-50 37 27)" fill="#c9a24a"/><path d="M38 24 L58 4 M40 26 L60 8 M36 21 L54 2 M42 29 L62 12" stroke="#f1e2bf" stroke-width="3" stroke-linecap="round"/></svg>`,
survey:`<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="6" fill="#5ee6c8"/><circle cx="32" cy="32" r="15" fill="none" stroke="#5ee6c8" stroke-width="3" opacity=".7"/><circle cx="32" cy="32" r="25" fill="none" stroke="#5ee6c8" stroke-width="3" opacity=".35"/></svg>`,
lamp:`<svg viewBox="0 0 64 64"><path d="M24 14h16v6H24z" fill="#6b4a22"/><path d="M22 20h20l-3 28H25z" fill="#ffd27a" opacity=".9"/><path d="M20 48h24v6H20z" fill="#6b4a22"/><circle cx="32" cy="34" r="6" fill="#fff6c8"/><path d="M32 6v8" stroke="#6b4a22" stroke-width="3"/></svg>`,
trowelGold:`<svg viewBox="0 0 120 120"><defs><linearGradient id="tg" x1="0" x2="1"><stop offset="0" stop-color="#fff2b0"/><stop offset=".5" stop-color="#e3a63c"/><stop offset="1" stop-color="#9a5a12"/></linearGradient></defs><path d="M18 102 L44 76" stroke="#6b2e10" stroke-width="14" stroke-linecap="round"/><path d="M50 70 L104 14 L110 22 L58 78Z" fill="url(#tg)" stroke="#5a3408" stroke-width="3"/><circle cx="96" cy="26" r="4" fill="#fff"/></svg>`
};
