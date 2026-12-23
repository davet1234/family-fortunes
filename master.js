/* Master question lists. Each game's list lives in data/<game>.json in the GitHub repository.
   Games look for a newer list when they open; the admin page and the editors publish new ones. */
(()=>{
const REPO='davet1234/family-fortunes',API='https://api.github.com/repos/'+REPO,PREFIX={showdown:'ff',freeze:'bf',doors:'dd',pub:'rr'};
const NAMES={showdown:'Family Showdown',freeze:'The Big Freeze',doors:'Doors of December',pub:'The Reindeer\u2019s Rest'};
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
/* the publishing key: only ever kept in this browser, and only sent to api.github.com */
const key={get(){try{return sessionStorage.getItem('gm.key')||localStorage.getItem('gm.key')||''}catch(e){return ''}},
 set(v,keep){this.clear();try{(keep?localStorage:sessionStorage).setItem('gm.key',v)}catch(e){}},
 clear(){try{sessionStorage.removeItem('gm.key');localStorage.removeItem('gm.key')}catch(e){}}};
const when=id=>{const d=new Date(id);return isNaN(d)?'':d.toLocaleString('en-GB',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})};
const ok=m=>m&&typeof m==='object'&&typeof m.id==='string'?m:null;
const timed=(u,o)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),9000);return fetch(u,{cache:'no-store',...o,signal:c.signal}).finally(()=>clearTimeout(t))};
/* newest list: straight from GitHub, or the copy on the site if GitHub is busy */
async function read(g){
 let a=null,b=null;
 try{const r=await timed(API+'/contents/data/'+g+'.json?ref=main',{headers:{Accept:'application/vnd.github.raw+json'}});if(r.ok)a=ok(await r.json())}catch(e){}
 if(!a)try{const r=await timed('../data/'+g+'.json?t='+Date.now());if(r.ok)b=ok(await r.json())}catch(e){}
 return a||b;
}
/* remembers what was last published or loaded, to spot changes someone saved here but never published */
const mark=q=>{let h=5381;for(const c of JSON.stringify(q))h=(h*33^c.codePointAt(0))>>>0;return h};
class Fail extends Error{}
const head=k=>({Authorization:'Bearer '+k,Accept:'application/vnd.github+json'});
async function call(u,o){
 let r;try{r=await timed(u,o)}catch(e){throw new Fail('Couldn\u2019t reach GitHub. Check the internet and try again.')}
 if(r.status===401)throw new Fail('GitHub didn\u2019t accept the key. It may have expired. Make a new one on the admin page.');
 return r;
}
async function checkKey(k){const r=await call(API,{headers:head(k)});if(!r.ok)throw new Fail('That key can\u2019t see family-fortunes. Make sure you chose that repository.');return true}
const b64=s=>{const u=new TextEncoder().encode(s);let o='';for(let i=0;i<u.length;i+=8192)o+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(o)};
const un64=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
async function publish(g,quiz,sure){
 const k=key.get();if(!k)throw new Fail('Add your publishing key on the admin page first.');
 const u=API+'/contents/data/'+g+'.json',r=await call(u+'?ref=main',{headers:head(k)});let sha,now=null;
 if(r.ok){const j=await r.json();sha=j.sha;try{now=ok(JSON.parse(un64(j.content)))}catch(e){}}
 else if(r.status!==404)throw new Fail('GitHub said no ('+r.status+'). Try again in a minute.');
 if(now&&now.id&&now.id!==ls.get('gm.m.'+g)&&!sure(now))return null;
 const id=new Date().toISOString(),me={name:'Dave',email:'davet1234@users.noreply.github.com'};
 const w=await call(u,{method:'PUT',headers:head(k),body:JSON.stringify({message:'Questions: '+NAMES[g],branch:'main',sha,committer:me,author:me,content:b64(JSON.stringify({id,game:g,quiz},null,1)+'\n')})});
 if(w.status===403||w.status===404)throw new Fail('That key isn\u2019t allowed to publish. It needs \u201cContents: Read and write\u201d on family-fortunes.');
 if(w.status===409||w.status===422)throw new Fail('Something else was being saved at the same time. Press Publish again.');
 if(!w.ok)throw new Fail('GitHub said no ('+w.status+'). Try again in a minute.');
 ls.set('gm.m.'+g,id);ls.set('gm.h.'+g,mark(quiz));return id;
}
window.Master={PREFIX,NAMES,REPO,ls,key,when,read,publish,checkKey,Fail};

/* ---------- inside a game ---------- */
const H=window.MasterGame;if(!H)return;
const css=document.createElement('style');
css.textContent='.ms-bar{position:fixed;left:12px;right:12px;top:12px;z-index:40;max-width:520px;margin:auto;background:#221a2b;color:#fff;border-radius:16px;padding:14px 16px;font:600 16px/1.4 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.4)}.ms-bar p{margin:0}.ms-bar div{display:flex;gap:8px;margin-top:10px}.ms-bar button{flex:1;min-height:46px;border:0;border-radius:12px;font:700 16px/1.2 system-ui,sans-serif;background:#ffd15c;color:#221a2b;cursor:pointer}.ms-bar button+button{background:#4a3d58;color:#fff}.ms-pub{min-height:46px;border:0;border-radius:12px;padding:9px 14px;font:700 16px/1.2 system-ui,sans-serif;background:#1d6b3a;color:#fff;cursor:pointer;flex:none}.ms-pub:disabled{opacity:.6}';
document.head.append(css);
let bar=null,skip='',last=0,busy=false;
function say(t,acts,ms){if(bar)bar.remove();const b=bar=document.createElement('div');b.className='ms-bar';b.setAttribute('role','status');const p=document.createElement('p');p.textContent=t;b.append(p);
 if(acts){const d=document.createElement('div');acts.forEach(([n,f])=>{const x=document.createElement('button');x.textContent=n;x.onclick=()=>{b.remove();f&&f()};d.append(x)});b.append(d)}
 document.body.append(b);if(ms)setTimeout(()=>b.remove(),ms)}
const seen=()=>ls.get('gm.m.'+H.game);
function use(m){if(!H.set(m.quiz))return;ls.set('gm.m.'+H.game,m.id);ls.set('gm.h.'+H.game,mark(H.get()));say('Questions updated to the list published '+when(m.id)+'.',null,4000)}
const own=()=>!!ls.get(PREFIX[H.game]+'.quiz')&&ls.get('gm.h.'+H.game)!==mark(H.get());
async function look(){
 if(busy||!['host','edit'].includes(H.view()))return;last=Date.now();
 const m=await read(H.game);if(!m||!m.id||!m.quiz||m.id===seen()||m.id===skip||busy)return;
 if(!H.playing()&&!H.unsaved()&&!own())return use(m);
 say(H.unsaved()||own()?'There\u2019s a newer question list, published '+when(m.id)+'. Using it will replace the changes made on this device.':'There\u2019s a newer question list, published '+when(m.id)+'. You\u2019re partway through a game, so choose when to switch.',[['Use the new list',()=>use(m)],['Not now',()=>{skip=m.id}]]);
}
/* editor: publish button for whoever holds the key, and a way to the admin page */
const dock=document.querySelector('#v-edit .dock .in,#v-edit .sbar .in'),top=document.querySelector('#v-edit .in a[href="#host"]');
if(top){const a=document.createElement('a');a.href='../admin/';a.textContent='Admin';top.after(a)}
const pb=document.createElement('button');pb.className='ms-pub';pb.textContent='Publish to everyone';if(dock)dock.append(pb);
const showPub=()=>{pb.style.display=key.get()?'':'none'};
pb.onclick=async()=>{
 busy=true;pb.disabled=true;pb.textContent='Publishing\u2026';
 try{await H.save();const id=await publish(H.game,H.get(),m=>confirm('Someone published a different list on '+when(m.id)+', which this device hasn\u2019t loaded. Replace it with this one?'));
  if(id)say('Published. Other devices get it when they next open or refresh the game.',null,6000)}
 catch(e){say(e instanceof Fail?e.message:'That didn\u2019t work. Your questions are still saved on this device.',[['OK']])}
 busy=false;pb.disabled=false;pb.textContent='Publish to everyone';showPub();
};
showPub();look();
addEventListener('hashchange',()=>{showPub();if(Date.now()-last>60000)look()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-last>60000)look()});
setInterval(()=>{if(!document.hidden&&Date.now()-last>295000)look()},30000);
})();
