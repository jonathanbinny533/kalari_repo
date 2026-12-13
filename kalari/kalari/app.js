/* Kalari: personal trainer. All data stays in this browser. */
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY = 'kalari.v1';
const blank = () => ({profile:null, logs:{}, sessions:[], weights:[], chat:[], ai:{key:'',model:'gemini-3.8-flash'}, voice:true});
let S = blank();
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Could not save on this device'); } };

/* ---------- dates ---------- */
/* On night shift a "day" rolls over at noon, so a 5 am workout or meal counts for the shift it belongs to. */
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const logicalNow = () => new Date(Date.now() - (S.profile?.shift === 'night' ? 12 : 3) * 36e5);
const today = () => iso(logicalNow());
const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const weekStart = () => { const d = logicalNow(); return addDays(d, -((d.getDay()+6)%7)); };
const DN = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const day = (k = today()) => S.logs[k] || (S.logs[k] = {food:[], water:0, ready:null});

/* ---------- little UI helpers ---------- */
function toast(t){ const e=document.createElement('div'); e.className='toast'; e.role='status'; e.textContent=t; document.body.append(e); setTimeout(()=>e.remove(),2600); }
function confetti(){ for(let i=0;i<70;i++){ const e=document.createElement('i'); e.className='conf'; e.style.cssText=`left:${Math.random()*100}vw;background:${['#dc2626','#fff','#f59e0b','#22c55e'][i%4]};animation-delay:${Math.random()*.6}s`; document.body.append(e); setTimeout(()=>e.remove(),3200);} }
let audio;
function beep(freq=880, ms=160){ try{ audio ||= new AudioContext(); const o=audio.createOscillator(), g=audio.createGain(); o.frequency.value=freq; g.gain.value=.15; o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime+ms/1000);}catch{} navigator.vibrate?.(ms); }
function say(t){ if(!S.voice || !window.speechSynthesis) return; speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(t); u.lang='en-IN'; speechSynthesis.speak(u); }

/* ---------- animated figure ---------- */
const figures = new Set();
function figure(id, cls=''){ return `<svg class="${cls}" viewBox="0 0 200 200" data-fig="${id}" role="img" aria-label="Animation of ${esc(EX[id].name)}"></svg>`; }
function drawFig(svg, t){
  const ex = EX[svg.dataset.fig]; if(!ex) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const speed = ex.id==='climber'||ex.id==='jacks'||ex.id==='walk' ? 160 : ex.unit==='sec' ? 900 : 480;
  const k = still ? .7 : (1 - Math.cos(t/speed))/2;
  const v = ex.a.map((n,i) => n + ((ex.b[i] ?? n) - n)*k);
  const pt = i => [v[i*2], v[i*2+1]];
  const [hd,sh,el,ha,hip,kn,ft] = [0,1,2,3,4,5,6].map(pt);
  const line = (pts,w,c) => `<polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const two = v.length > 14;
  const back = two ? line([hip,pt(7),pt(8)],11,'#71717a') : '';
  let prop = '';
  const plate = (x,y,r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#dc2626"/><circle cx="${x}" cy="${y}" r="3" fill="#fff"/>`;
  if(ex.prop==='bar'||ex.prop==='barbench') prop = plate(...ha, 15);
  if(ex.prop==='db'||ex.prop==='dbbench') prop = plate(...ha, 8);
  if(ex.prop==='bag') prop = `<rect x="${ha[0]-10}" y="${ha[1]-4}" width="20" height="24" rx="6" fill="#dc2626"/>`;
  let scene = '<path d="M8 189H192" stroke="#3f3f46" stroke-width="3"/>';
  if(ex.prop.endsWith('bench') && ex.prop!=='bench') scene += '<path d="M36 142H130M50 142V186M118 142V186" stroke="#52525b" stroke-width="7"/>';
  if(ex.prop==='bench') scene += '<path d="M62 141H92M68 141V186" stroke="#52525b" stroke-width="7"/>';
  if(ex.prop==='pullbar') scene += '<path d="M60 14H150" stroke="#a1a1aa" stroke-width="6"/>';
  if(ex.prop==='cable') scene += `<path d="M116 4L${ha[0]} ${ha[1]}" stroke="#a1a1aa" stroke-width="2"/><path d="M80 146H112" stroke="#52525b" stroke-width="7"/>`;
  svg.innerHTML = scene + back + line([hip,kn,ft],13,'#e4e4e7') + line([sh,hip],19,'#fafafa') +
    line([sh,el,ha],10,'#f87171') + `<circle cx="${hd[0]}" cy="${hd[1]}" r="13" fill="#fafafa"/>` + prop;
}
let lastFrame = 0;
function tick(t){
  if(t-lastFrame > 33){ lastFrame=t; document.querySelectorAll('svg[data-fig]').forEach(s=>{ const r=s.getBoundingClientRect(); if(r.bottom>0 && r.top<innerHeight) drawFig(s,t); }); }
  requestAnimationFrame(tick);
}

/* ---------- targets and plan ---------- */
function targets(){
  const p=S.profile, w=S.weights.at(-1)?.kg || p.weight;
  const bmr = 10*w + 6.25*p.height - 5*p.age + (p.sex==='male'?5:-161);
  const tdee = bmr * (1.3 + p.days*0.05 + (p.football?0.05:0));
  const bmi = w / (p.height/100)**2;
  const adj = p.goal==='lose' && bmi>18.5 ? -400 : p.goal==='muscle' ? 250 : 0;
  const kcal = Math.round(Math.max(tdee+adj, p.sex==='male'?1600:1300)/10)*10;
  const protein = Math.round(Math.min(w, 25*(p.height/100)**2) * (p.goal==='fit'?1.4:1.8));
  return {kcal, protein, water: Math.round(w*35/250), bmi, w};
}
/* Which weekdays (0=Mon) are training days */
const SPREAD = {2:[0,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,3,4],6:[0,1,2,3,4,5]};
function weekPlan(){
  const p=S.profile, split=SPLIT[p.days]; let n=0;
  return DN.map((name,i)=>({name, i, key: SPREAD[p.days].includes(i) ? split[n++] : null, date: iso(addDays(weekStart(),i))}));
}
const todayIndex = () => (logicalNow().getDay()+6)%7;
function gearIndex(){ const p=S.profile; return p.place==='gym' ? 0 : p.equipment==='db' ? 1 : 2; }
function workoutFor(key, ready=day().ready){
  const p=S.profile, g=gearIndex(); const [title, slots] = DAYS[key];
  let sets = p.level==='new' ? 2 : p.level==='mid' ? 3 : 4, note='';
  if(ready!==null && ready<=5){ sets=Math.max(2,sets-1); note='You are running low, so I cut a set. Stop 3 reps before failure.'; }
  else if(ready>=8) note='You are fresh. Push the last set to 1 or 2 reps short of failure.';
  const seen=new Set();
  const list = slots.map(s=>{
    let id=SLOT[s][g];
    if(id==='pushup' && p.level==='new') id='kpush';
    if(id==='pike' && p.level==='new') id='kpush';
    if(p.pain==='knee' && ['bsquat','goblet','squat','lunge','jacks'].includes(id)) id='bridge';
    if(p.pain==='back' && ['dlift','rdl','dbrow','bsquat','towelrow'].includes(id)) id = id==='bsquat' ? (p.pain==='knee'?'bridge':'squat') : id==='dbrow'||id==='towelrow' ? (g===0?'pulldown':'plank') : 'bridge';
    if(p.pain==='shoulder' && ['ohp','pike','latraise','dips','pulldown','pullup'].includes(id)) id='plank';
    return id;
  }).filter(id => !seen.has(id) && seen.add(id));
  return {key, title, note, items: list.map(id=>{
    const e=EX[id];
    const reps = e.unit==='sec' ? (id==='walk' ? 600 : p.level==='new'?20:40) : ['bsquat','dlift','bench'].includes(id) && p.goal!=='lose' ? 8 : p.goal==='lose' ? 15 : 12;
    return {id, sets: id==='walk'?1:sets, reps};
  })};
}
function lastLog(id){ for(let i=S.sessions.length-1;i>=0;i--){ const e=S.sessions[i].ex.find(x=>x.id===id); if(e?.sets.length) return e.sets; } return null; }
/* Double progression: add weight only when every set reached the target without grinding */
function suggest(item){
  const prev=lastLog(item.id); if(!prev) return {w:'', note:'First time: pick a weight you could lift 3 more times than asked.'};
  const w=Math.max(...prev.map(s=>s.w||0));
  const all=prev.every(s=>s.r>=item.reps), hard=prev.some(s=>s.rpe>=9.5);
  const step=['bsquat','dlift','rdl'].includes(item.id)?5:2.5;
  if(!w) return {w:'', note: all&&!hard ? 'You hit every rep last time. Add 2 reps or slow each rep down.' : 'Match or beat last time.'};
  if(all&&!hard) return {w:w+step, note:`All reps done last time. Go up to ${w+step} kg.`};
  return {w, note:`Stay at ${w} kg and get every rep.`};
}

/* ---------- streak, XP ---------- */
function streak(){ // weeks in a row with at least (planned days - 1) sessions, rest days never break it
  const need=Math.max(1,S.profile.days-1); let n=0;
  for(let w=0;w<104;w++){
    const from=iso(addDays(weekStart(),-7*w)), to=iso(addDays(weekStart(),-7*w+6));
    const c=new Set(S.sessions.filter(s=>s.date>=from&&s.date<=to).map(s=>s.date)).size;
    if(c>=need) n++; else if(w>0) break;
  }
  return n;
}
const xp = () => S.sessions.reduce((a,s)=>a+100+s.ex.reduce((b,e)=>b+e.sets.length*5,0),0) + Object.values(S.logs).filter(l=>l.food.length>=3).length*20;
const RANKS=['Beginner','Regular','Athlete','Warrior','Gurukkal'];
const level = () => { const x=xp(), l=Math.floor(Math.sqrt(x/150))+1; return {x,l,rank:RANKS[Math.min(RANKS.length-1,Math.floor((l-1)/3))], pct:((x-150*(l-1)**2)/(150*l**2-150*(l-1)**2))*100}; };
function badges(){
  const n=S.sessions.length, reps=S.sessions.reduce((a,s)=>a+s.ex.reduce((b,e)=>b+(EX[e.id]?.unit==='reps'?e.sets.reduce((c,x)=>c+x.r,0):0),0),0);
  return [['First session',n>=1],['5 sessions',n>=5],['25 sessions',n>=25],['100 sessions',n>=100],['1,000 reps',reps>=1000],['10,000 reps',reps>=10000],['4-week streak',streak()>=4],['12-week streak',streak()>=12]];
}

/* ---------- router ---------- */
const ICON={today:'<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',train:'<path d="M3 9v6M7 6v12M17 6v12M21 9v6M7 12h10"/>',food:'<path d="M4 12h16a8 8 0 01-16 0zM9 8V4M13 8V5"/>',form:'<path d="M15 10l6-3v10l-6-3M3 6h12v12H3z"/>',progress:'<path d="M4 19V11M10 19V5M16 19v-6M22 19H2"/>',coach:'<path d="M4 5h16v11H9l-5 4z"/>'};
const NAMES={today:'Today',train:'Train',food:'Food',form:'Form',progress:'Progress',coach:'Coach'};
let tab='today';
function go(t){ tab=t; window.stopForm?.(); render(); scrollTo(0,0); }
function render(){
  $('nav')?.remove();
  if(!S.profile) return onboard();
  ({today:vToday,train:vTrain,food:vFood,form:()=>vForm(),progress:vProgress,coach:vCoach,settings:vSettings}[tab])();
  const n=document.createElement('nav');
  n.innerHTML=Object.keys(NAMES).map(k=>`<button data-go="${k}" class="${k===tab?'on':''}" ${k===tab?'aria-current="page"':''}><svg viewBox="0 0 24 24">${ICON[k]}</svg>${NAMES[k]}</button>`).join('');
  document.body.append(n);
}
document.addEventListener('click',e=>{ const g=e.target.closest('[data-go]'); if(g) go(g.dataset.go); });

/* ---------- conversational onboarding ---------- */
const Q=[
 ['name','I am your trainer. What should I call you?','text'],
 ['sex','Which body should I calculate for?',[['male','Male'],['female','Female']]],
 ['age','How old are you?','number',16,80],
 ['height','Height in centimetres?','number',120,220],
 ['weight','Weight in kilograms?','number',35,200],
 ['goal','What are we chasing?',[['muscle','Build muscle'],['lose','Lose fat'],['fit','Athletic and fit']]],
 ['level','How much lifting have you done?',[['new','Under 6 months'],['mid','6 months to 2 years'],['adv','Over 2 years']]],
 ['place','Where will you mostly train?',[['gym','Gym'],['home','Home']]],
 ['equipment','What do you have at home, for home days?',[['none','Nothing'],['db','Dumbbells']]],
 ['days','How many strength days a week can you honestly keep?',[[2,'2'],[3,'3'],[4,'4'],[5,'5'],[6,'6']]],
 ['football','Do you also play a sport like football most weeks?',[[1,'Yes'],[0,'No']]],
 ['shift','What are your work hours like now?',[['night','Night shift'],['day','Day shift']]],
 ['diet','What do you eat?',[['veg','Vegetarian'],['egg','Veg and egg'],['nonveg','Everything']]],
 ['pain','Any joint that already hurts? I will train around it.',[['none','No'],['knee','Knee'],['back','Lower back'],['shoulder','Shoulder']]]
];
let ans={}, qi=0;
function onboard(){
  if(qi>=Q.length){ if(ans.age<18) ans.goal = ans.goal==='lose' ? 'fit' : ans.goal; S.profile={...ans}; S.weights=[{date:today(),kg:ans.weight}]; save(); confetti(); return go('today'); }
  const [key,text,type,min,max]=Q[qi];
  const history=Q.slice(0,qi).map(q=>{ const a=ans[q[0]]; const lab=Array.isArray(q[2]) ? q[2].find(o=>o[0]===a)[1] : a; return `<div class="msg bot">${q[1]}</div><div class="msg me">${esc(lab)}</div>`; }).join('');
  app.innerHTML=`<h1>Kalari</h1><p class="mu">Your trainer. A two-minute chat and your plan is ready.</p>
   <div class="bar"><i style="width:${qi/Q.length*100}%"></i></div>${history}<div class="msg bot">${text}</div>
   ${Array.isArray(type) ? `<div class="chips">${type.map((o,i)=>`<button data-a="${i}">${o[1]}</button>`).join('')}</div>`
    : `<form class="row"><input class="grow" name="v" type="${type}" ${min?`min="${min}" max="${max}" step="any"`:'maxlength="30"'} required aria-label="${text}"><button class="btn">Send</button></form>`}
   ${qi?'<p><button class="ghost sm" id="back">Change last answer</button></p>':''}`;
  app.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{ans[key]=type[b.dataset.a][0]; qi++; onboard();});
  const f=app.querySelector('form'); if(f){ f.onsubmit=e=>{e.preventDefault(); const v=f.v.value.trim(); if(!v) return; ans[key]=type==='number'?+v:v; qi++; onboard();}; f.v.focus(); }
  $('#back')?.addEventListener('click',()=>{qi--; onboard();});
  scrollTo(0,document.body.scrollHeight);
}

/* ---------- Today ---------- */
function ring(pct, label, sub){
  const C=2*Math.PI*56;
  return `<svg class="ring" viewBox="0 0 132 132"><circle cx="66" cy="66" r="56" stroke="#27272a"/><circle cx="66" cy="66" r="56" stroke="#dc2626" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-Math.min(1,pct))}" transform="rotate(-90 66 66)"/><text x="66" y="68" text-anchor="middle" fill="#fafafa" style="font:800 34px BC">${label}</text><text x="66" y="88" text-anchor="middle" fill="#a1a1aa" style="font:12px In">${sub}</text></svg>`;
}
const eaten = () => day().food.reduce((a,f)=>({kcal:a.kcal+f.kcal*f.q,p:a.p+f.p*f.q,c:a.c+f.c*f.q,f:a.f+f.f*f.q}),{kcal:0,p:0,c:0,f:0});
function weekStrip(sel){
  return `<div class="week">${weekPlan().map(d=>`<button data-day="${d.i}" class="${S.sessions.some(s=>s.date===d.date)?'done':''} ${d.i===sel?'on':''}">${d.name}<br><span class="mu">${d.key?'Lift':'Rest'}</span></button>`).join('')}</div>`;
}
const RECOVERY={key:null,title:'Recovery day',note:'',items:[{id:'walk',sets:1,reps:1200},{id:'bridge',sets:2,reps:12},{id:'plank',sets:2,reps:30}]};
function vToday(){
  const p=S.profile, plan=weekPlan(), i=todayIndex(), t=targets(), e=eaten(), l=level(), d=day();
  const done=S.sessions.some(s=>s.date===today()), w=plan[i].key?workoutFor(plan[i].key):RECOVERY;
  const sc=streak();
  app.innerHTML=`<div class="row"><div class="grow"><h1>Hi ${esc(p.name)}</h1><p class="mu">Level ${l.l}, ${l.rank}. ${sc?sc+'-week streak':'Start your streak this week'}.</p></div><button data-go="settings" aria-label="Settings">Settings</button></div>
  <div class="bar"><i style="width:${l.pct}%"></i></div>
  <div class="card"><h3>How ready are you today?</h3><div class="chips" style="margin-top:10px">${[[3,'Drained'],[5,'Tired'],[7,'Normal'],[9,'Fresh']].map(r=>`<button data-ready="${r[0]}" aria-pressed="${d.ready===r[0]}">${r[1]}</button>`).join('')}</div>${w.note?`<p class="sm mu">${w.note}</p>`:''}</div>
  <div class="hero">${figure(w.items[0].id,'fig')}<p>${done?'Done for today':'Today’s session'}</p><h1 style="max-width:70%">${w.title}</h1><p>${w.items.length} moves, about ${Math.round(w.items.reduce((a,x)=>a+x.sets*(x.id==='walk'?x.reps/60:2),0))+5} minutes</p><button id="start">${done?'Train again':'Start workout'}</button></div>
  <h2>This week</h2>${weekStrip(i)}
  <h2>Fuel</h2><div class="card row">${ring(e.kcal/t.kcal, Math.round(e.kcal), 'of '+t.kcal+' kcal')}<div class="grow"><p>Protein ${Math.round(e.p)} / ${t.protein} g</p><div class="bar"><i style="width:${Math.min(100,e.p/t.protein*100)}%"></i></div><p>Water ${d.water} / ${t.water} glasses</p><div class="bar"><i style="width:${Math.min(100,d.water/t.water*100)}%;background:#38bdf8"></i></div><button id="water">Add a glass</button> <button data-go="food">Log food</button></div></div>
  <h2>Your timing</h2><div class="card">${timing().map(x=>`<div class="row"><b style="width:86px">${x[0]}</b><span class="grow">${x[1]}</span></div>`).join('')}<p class="sm mu">Sleep is where the muscle is built. Protect 7 hours, in a dark room.</p></div>`;
  app.querySelectorAll('[data-ready]').forEach(b=>b.onclick=()=>{d.ready=+b.dataset.ready; save(); render();});
  app.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{trainDay=+b.dataset.day; go('train');});
  $('#water').onclick=()=>{d.water++; save(); render();};
  $('#start').onclick=()=>startWorkout(w);
}
function timing(){
  return S.profile.shift==='night'
   ? [['1:00 pm','Wake, water, breakfast'],['3:00 pm','Train (or after your light meal)'],['4:30 pm','Lunch-sized meal before work'],['10:30 pm','Main meal on shift'],['1:30 am','Protein snack. Last coffee was before midnight'],['5:30 am','Light dinner'],['6:00 am','Sleep, curtains shut, phone away']]
   : [['6:30 am','Wake, water, light snack'],['7:00 am','Train'],['8:30 am','Breakfast'],['1:00 pm','Lunch'],['5:00 pm','Protein snack, last coffee'],['8:30 pm','Dinner'],['11:00 pm','Sleep']];
}

/* ---------- Train ---------- */
let trainDay=null, placeOverride=null;
function vTrain(){
  const plan=weekPlan(), i=trainDay ?? todayIndex(), d=plan[i], w=d.key?workoutFor(d.key, i===todayIndex()?day().ready:null):RECOVERY;
  const p=S.profile;
  app.innerHTML=`<h1>Train</h1><div class="chips" style="margin:12px 0">${[['gym','Gym'],['db','Home with dumbbells'],['none','Home, no equipment']].map((o,n)=>`<button data-place="${o[0]}" aria-pressed="${gearIndex()===n}">${o[1]}</button>`).join('')}</div>${weekStrip(i)}
  <h2>${w.title}</h2>${w.note?`<p class="mu">${w.note}</p>`:''}
  ${w.items.map(x=>exRow(x.id, `${x.sets} × ${fmtTarget(x)}`)).join('')}
  <button class="btn wide" id="start">Start workout</button>
  ${p.football?'<div class="card sm">Football: keep heavy leg work at least a day before a match. Before playing, do 8 minutes of jogging, leg swings, walking lunges and short sprints.</div>':''}
  <h2>Exercise library</h2>${Object.values(EX).map(e=>exRow(e.id, e.muscle)).join('')}`;
  app.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{trainDay=+b.dataset.day; render();});
  app.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{const v=b.dataset.place; p.place=v==='gym'?'gym':'home'; if(v!=='gym') p.equipment=v; save(); render();});
  app.querySelectorAll('[data-ex]').forEach(b=>b.onclick=()=>showExercise(b.dataset.ex));
  $('#start').onclick=()=>startWorkout(w);
}
const fmtTarget = x => EX[x.id].unit==='sec' ? (x.reps>=60 ? Math.round(x.reps/60)+' min' : x.reps+' sec') : x.reps+' reps';
const exRow = (id,sub) => `<button class="ex card" data-ex="${id}">${figure(id)}<span><b>${EX[id].name}</b><br><span class="mu sm">${sub}</span></span></button>`;
function showExercise(id){
  const e=EX[id];
  $('nav')?.remove();
  app.innerHTML=`<button id="back">Back</button><h1 style="margin:14px 0">${e.name}</h1>${figure(id,'stage')}<h2>How to do it</h2><ol style="padding-left:20px">${e.cues.map(c=>`<li>${c}</li>`).join('')}</ol><div class="card"><b>Most common mistake:</b> ${e.mistake}</div>${e.check?'<button class="btn wide" id="chk">Check my form</button>':''}`;
  $('#back').onclick=()=>go('train');
  $('#chk')?.addEventListener('click',()=>{window.formPick=e.check; go('form');});
  scrollTo(0,0);
}

/* ---------- guided workout ---------- */
let run=null, timerId=null;
function startWorkout(w){
  run={w, i:0, set:0, log:w.items.map(x=>({id:x.id, sets:[]})), t0:Date.now()};
  navigator.wakeLock?.request('screen').catch(()=>{});
  say(`Let's go. First, ${EX[w.items[0].id].name}`); playStep();
}
function playStep(){
  clearInterval(timerId); $('nav')?.remove();
  const item=run.w.items[run.i], e=EX[item.id], s=suggest(item), sec=e.unit==='sec';
  const total=run.w.items.reduce((a,x)=>a+x.sets,0), done=run.log.reduce((a,x)=>a+x.sets.length,0);
  const weighted=['gym','db'].includes(e.gear), prevSet=run.log[run.i].sets.at(-1);
  app.innerHTML=`<div class="row"><button id="quit">End</button><div class="grow bar"><i style="width:${done/total*100}%"></i></div></div>
  <h1 style="margin:12px 0 4px">${e.name}</h1><p class="mu">Set ${run.set+1} of ${item.sets}, target ${fmtTarget(item)}</p>${figure(item.id,'stage')}
  <p>${e.cues[run.set % e.cues.length]}</p>${run.set===0&&!sec?`<p class="sm mu">${s.note}</p>`:''}
  ${sec?`<div class="rest" id="clock">${item.reps}</div><button class="wide" id="go">Start timer</button>`:
  `<div class="row">${weighted?`<div class="grow"><label for="kg">Weight (kg)</label><input id="kg" type="number" inputmode="decimal" min="0" step="0.5" value="${prevSet?.w ?? s.w}"></div>`:''}<div class="grow"><label for="rp">Reps done</label><input id="rp" type="number" inputmode="numeric" min="0" value="${item.reps}"></div><div class="grow"><label for="rpe">Effort</label><select id="rpe"><option value="6">Easy</option><option value="8" selected>Solid</option><option value="9">Hard</option><option value="10">All out</option></select></div></div>`}
  <p></p><button class="btn wide" id="done">Set done</button><button class="ghost wide" id="skip">Skip this exercise</button>`;
  $('#quit').onclick=()=>finish();
  $('#skip').onclick=()=>nextExercise();
  $('#go')?.addEventListener('click',ev=>{ ev.target.disabled=true; let n=item.reps; const end=Date.now()+n*1000; say('Go');
    timerId=setInterval(()=>{ n=Math.max(0,Math.ceil((end-Date.now())/1000)); $('#clock').textContent=n; if(!n){clearInterval(timerId); beep(1000,500); say('Time');} },250); });
  $('#done').onclick=()=>{
    const r = sec ? item.reps - (+$('#clock').textContent===item.reps ? 0 : +$('#clock').textContent) : Math.max(0,+$('#rp').value||0);
    run.log[run.i].sets.push({r, w:+($('#kg')?.value||0), rpe:+($('#rpe')?.value||8)});
    beep(660,90); run.set++;
    if(run.set>=item.sets){ if(run.i===run.w.items.length-1) return finish(); run.i++; run.set=0; }
    rest(sec?30:['bsquat','dlift','bench','rdl'].includes(item.id)?150:75);
  };
  scrollTo(0,0);
}
function nextExercise(){ if(run.i===run.w.items.length-1) return finish(); run.i++; run.set=0; playStep(); }
function rest(secs){
  clearInterval(timerId); let end=Date.now()+secs*1000;
  const nx=EX[run.w.items[run.i].id];
  app.innerHTML=`<h2>Rest</h2><div class="rest" id="clock">${secs}</div><p class="mu" style="text-align:center">Next: ${nx.name}, set ${run.set+1}</p>${figure(nx.id,'stage')}<div class="row"><button class="grow" id="more">Add 30 seconds</button><button class="grow btn" id="skip">Skip rest</button></div>`;
  const next=()=>{clearInterval(timerId); beep(1000,350); say(run.set===0?nx.name:'Next set'); playStep();};
  timerId=setInterval(()=>{const n=Math.ceil((end-Date.now())/1000); if(n<=0) return next(); $('#clock').textContent=n;},250);
  $('#more').onclick=()=>end+=30000; $('#skip').onclick=next; scrollTo(0,0);
}
function finish(){
  clearInterval(timerId);
  const ex=run.log.filter(x=>x.sets.length);
  if(!ex.length){ run=null; return go('train'); }
  const sess={date:today(), title:run.w.title, mins:Math.max(1,Math.round((Date.now()-run.t0)/60000)), ex};
  S.sessions.push(sess); save(); run=null;
  const sets=ex.reduce((a,x)=>a+x.sets.length,0), vol=Math.round(ex.reduce((a,x)=>a+x.sets.reduce((b,s)=>b+s.w*s.r,0),0));
  app.innerHTML=`<div class="hero"><h1>Session done</h1><p>${esc(sess.title)}</p></div><div class="card"><div class="row"><div class="grow"><div class="big">${sess.mins}</div>minutes</div><div class="grow"><div class="big">${sets}</div>sets</div><div class="grow"><div class="big">${vol}</div>kg lifted</div></div></div><div class="card">Eat 25 to 40 g of protein in your next meal, drink water, and cool down with 5 minutes of easy walking.</div><button class="btn wide" data-go="today">Back to today</button>`;
  confetti(); say('Session done. Well done.'); scrollTo(0,0);
}

/* ---------- Food ---------- */
let shuffle=0;
const byName = Object.fromEntries(FOODS.map(f=>[f.name,f]));
function mealPlan(){
  const p=S.profile, t=targets();
  const share = {b:.27,l:.33,s:.13,d:.27};
  const seed = logicalNow().getDate()+shuffle;
  const pool = m => [...(MEALS[m].veg||[]), ...(p.diet!=='veg'?MEALS[m].egg||[]:[]), ...(p.diet==='nonveg'?MEALS[m].nonveg||[]:[])];
  const order = p.shift==='night' ? [['b','Breakfast, 1 pm'],['l','Before work, 4:30 pm'],['d','On shift, 10:30 pm'],['s','Protein snack, 1:30 am']] : [['b','Breakfast'],['l','Lunch'],['s','Snack'],['d','Dinner']];
  return order.map(([m,label],n)=>{
    const list=pool(m); const names=list[(seed*3+n)%list.length];
    const items=names.map(x=>byName[x]);
    const base=items.reduce((a,f)=>a+f.kcal,0);
    const q=Math.min(1.75,Math.max(.5,Math.round(t.kcal*share[m]/base*4)/4));
    return {label, items:items.map(f=>({...f,q}))};
  });
}
function addFood(f,q=1){ day().food.push({name:f.name,kcal:f.kcal,p:f.p,c:f.c,f:f.f,q}); save(); }
function vFood(){
  const t=targets(), e=eaten(), d=day(), plan=mealPlan();
  const planP=Math.round(plan.flatMap(m=>m.items).reduce((a,f)=>a+f.p*f.q,0));
  app.innerHTML=`<h1>Food</h1><p class="mu">Your daily target: ${t.kcal} kcal and ${t.protein} g protein.</p>
  <div class="card"><p>Eaten ${Math.round(e.kcal)} kcal</p><div class="bar"><i style="width:${Math.min(100,e.kcal/t.kcal*100)}%"></i></div><p>Protein ${Math.round(e.p)} g, carbs ${Math.round(e.c)} g, fat ${Math.round(e.f)} g</p><div class="bar"><i style="width:${Math.min(100,e.p/t.protein*100)}%;background:#22c55e"></i></div></div>
  <h2>Log what you ate</h2><input id="q" placeholder="Search dosa, fish curry, egg" aria-label="Search food" autocomplete="off"><div id="res"></div>
  <details class="card"><summary>Add something not in the list</summary><form id="own"><label for="on">Name</label><input id="on" required maxlength="40"><div class="row"><div><label for="ok">kcal</label><input id="ok" type="number" min="0" required></div><div><label for="op">Protein g</label><input id="op" type="number" min="0" value="0"></div></div><p></p><button class="btn">Add to today</button></form></details>
  ${d.food.length?`<div class="card">${d.food.map((f,i)=>`<div class="row"><span class="grow">${esc(f.name)}${f.q!==1?' × '+f.q:''}<br><span class="mu sm">${Math.round(f.kcal*f.q)} kcal, ${Math.round(f.p*f.q)} g protein</span></span><button data-del="${i}" aria-label="Remove ${esc(f.name)}">Remove</button></div>`).join('')}</div>`:'<p class="mu">Nothing logged yet today.</p>'}
  <div class="row"><h2 class="grow">Suggested today</h2><button id="swap">Swap meals</button></div>
  ${plan.map((m,i)=>`<div class="card"><h3>${m.label}</h3>${m.items.map(f=>`<div class="row"><span class="grow">${f.name}</span><span class="mu sm">${f.q} × ${f.portion}</span></div>`).join('')}<p class="sm mu">${Math.round(m.items.reduce((a,f)=>a+f.kcal*f.q,0))} kcal, ${Math.round(m.items.reduce((a,f)=>a+f.p*f.q,0))} g protein</p><button data-meal="${i}">I ate this</button></div>`).join('')}
  ${planP<t.protein-10?`<div class="card">This menu gives about ${planP} g protein, ${t.protein-planP} g short. Cheap ways to close it: ${S.profile.diet==='veg'?'40 g soya chunks (about 20 g), a cup of curd (7 g), 40 g roasted chana (8 g).':'2 to 3 eggs or egg whites (12 to 18 g), 40 g soya chunks (20 g), 100 g chicken (28 g).'}</div>`:''}
  <p class="sm mu">Numbers are estimates for typical home cooking. Oil, coconut and portion size move them a lot. If you have diabetes, kidney disease or another condition, check this with a doctor or dietitian.</p>`;
  const search=()=>{
    const q=$('#q').value.toLowerCase().trim();
    $('#res').innerHTML=q?FOODS.filter(f=>f.name.toLowerCase().includes(q)).slice(0,8).map(f=>`<button class="ex card" data-food="${FOODS.indexOf(f)}"><span>${f.name}<br><span class="mu sm">${f.portion}, ${f.kcal} kcal, ${f.p} g protein</span></span></button>`).join('')||'<p class="mu">Not in the list. Add it below.</p>':'';
    app.querySelectorAll('[data-food]').forEach(b=>b.onclick=()=>{const f=FOODS[b.dataset.food]; addFood(f); toast(f.name+' added'); render();});
  };
  $('#q').oninput=search;
  $('#own').onsubmit=ev=>{ev.preventDefault(); addFood({name:$('#on').value,kcal:+$('#ok').value,p:+$('#op').value,c:0,f:0}); render();};
  app.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{d.food.splice(+b.dataset.del,1); save(); render();});
  app.querySelectorAll('[data-meal]').forEach(b=>b.onclick=()=>{plan[b.dataset.meal].items.forEach(f=>addFood(f,f.q)); toast('Meal logged'); render();});
  $('#swap').onclick=()=>{shuffle++; const y=scrollY; render(); scrollTo(0,y);};
}

/* ---------- Progress ---------- */
function chart(points, unit){
  if(points.length<2) return '<p class="mu">Log at least two entries to see a trend.</p>';
  const v=points.map(p=>p[1]), lo=Math.min(...v), hi=Math.max(...v), r=hi-lo||1;
  const xy=v.map((n,i)=>[10+i*(300/(v.length-1)), 90-((n-lo)/r)*70]);
  return `<svg viewBox="0 0 320 112" width="100%" role="img" aria-label="Trend from ${v[0]} to ${v.at(-1)} ${unit}"><polyline points="${xy.join(' ')}" fill="none" stroke="#dc2626" stroke-width="3" stroke-linejoin="round"/>${xy.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="#fff"/>`).join('')}<text x="10" y="108" fill="#a1a1aa" font-size="11">${points[0][0].slice(5)}: ${v[0]} ${unit}</text><text x="310" y="108" text-anchor="end" fill="#a1a1aa" font-size="11">${points.at(-1)[0].slice(5)}: ${v.at(-1)} ${unit}</text></svg>`;
}
let liftSel=null;
function vProgress(){
  const t=targets();
  const lifts=[...new Set(S.sessions.flatMap(s=>s.ex.map(e=>e.id)))].filter(id=>EX[id]);
  const sel=lifts.includes(liftSel)?liftSel:lifts[0];
  const weighted = sel && S.sessions.some(s=>s.ex.some(e=>e.id===sel&&e.sets.some(x=>x.w)));
  const series = sel ? S.sessions.flatMap(s=>{const e=s.ex.find(x=>x.id===sel); return e?[[s.date, Math.round(Math.max(...e.sets.map(x=>weighted?x.w*(1+x.r/30):x.r)))]]:[];}).slice(-20) : [];
  const dates=new Set(S.sessions.map(s=>s.date));
  const start=addDays(weekStart(),-35);
  app.innerHTML=`<h1>Progress</h1><p class="mu">${S.sessions.length} ${S.sessions.length===1?"session":"sessions"}, ${xp()} XP, ${streak()}-week streak.</p>
  <h2>Last 6 weeks</h2><div class="card"><div class="cells" style="grid-template-columns:repeat(7,1fr)">${Array.from({length:42},(_,i)=>{const k=iso(addDays(start,i)); return `<i class="${dates.has(k)?'d':''}" title="${k}"></i>`;}).join('')}</div></div>
  <h2>Body weight</h2><div class="card">${chart(S.weights.slice(-30).map(w=>[w.date,w.kg]),'kg')}<form id="wf" class="row"><input id="wk" type="number" step="0.1" min="30" max="250" placeholder="Today's weight in kg" required aria-label="Weight in kg" class="grow"><button class="btn">Save</button></form><p class="sm mu">BMI ${t.bmi.toFixed(1)}. It cannot tell muscle from fat, so watch your lifts and waist too. Weigh after waking, same conditions each time.</p></div>
  <h2>Strength</h2><div class="card">${sel?`<select id="lift" aria-label="Exercise">${lifts.map(id=>`<option value="${id}" ${id===sel?'selected':''}>${EX[id].name}</option>`).join('')}</select><p class="sm mu">${weighted?'Estimated one-rep max':EX[sel].unit==='sec'?'Longest hold, seconds':'Best set, reps'}</p>${chart(series, weighted?'kg':'')}`:'<p class="mu">Finish your first workout and your lifts show up here.</p>'}</div>
  <h2>Badges</h2><div class="chips">${badges().map(b=>`<button disabled style="${b[1]?'background:#dc2626;border-color:#dc2626':'opacity:.45'}">${b[0]}</button>`).join('')}</div>`;
  $('#wf').onsubmit=e=>{e.preventDefault(); const kg=+$('#wk').value; S.weights=S.weights.filter(w=>w.date!==today()); S.weights.push({date:today(),kg}); save(); render();};
  $('#lift')?.addEventListener('change',e=>{liftSel=e.target.value; render();});
}

/* ---------- Coach ---------- */
function offlineCoach(q){
  const t=targets(), s=q.toLowerCase(), has=(...w)=>w.some(x=>s.includes(x));
  if(has('chest pain','faint','dizzy','breathless')) return 'Stop training now. Chest pain, fainting or unusual breathlessness needs a doctor today. If it is happening right now, call 112.';
  if(has('pain','hurt','injur')) return 'Sharp or joint pain means stop that movement. Do not train through it. Swap to something pain-free, and see a physiotherapist if it lasts more than a week, swells or wakes you up.';
  if(has('protein')) return `Your target is about ${t.protein} g a day, split over 4 meals. Good picks: eggs, chicken, fish, curd, paneer, soya chunks, green gram, chana. Rice and dal alone will not get you there.`;
  if(has('calorie','diet','eat','food')) return `Aim for about ${t.kcal} kcal with ${t.protein} g protein. The Food tab has a full day of South Indian meals sized to you.`;
  if(has('sleep','night','shift')) return 'Keep one sleep time even on days off where you can. Darken the room, stop caffeine about 6 hours before sleep, and train after waking, not just before bed.';
  if(has('creatine','supplement','whey')) return 'You need no supplement to progress. If money allows later: creatine monohydrate 3 to 5 g a day is well studied; whey is only convenient protein. Ask a doctor first if you have kidney trouble.';
  if(has('belly','fat','weight loss','lose')) return 'You cannot burn fat from one spot. A small calorie deficit, enough protein, strength training and daily walking do it. Expect about 0.25 to 0.5 kg a week.';
  if(has('motivat','lazy','skip','tired')) return 'Do not rely on mood. Fix the time, keep your shoes ready, and on bad days do only the first exercise. That counts, and you will usually continue.';
  if(has('warm')) return 'Warm up 6 minutes: brisk walk or skipping, arm circles, leg swings, 10 squats, then 2 light sets of your first lift.';
  return 'Offline I can answer about protein, calories, sleep and shifts, supplements, fat loss, warm-ups, pain and consistency. Add a free Gemini key in Settings and you can ask me anything.';
}
function context(){
  const p=S.profile, t=targets(), recent=S.sessions.slice(-6).map(s=>`${s.date} ${s.title}: `+s.ex.map(e=>`${EX[e.id]?.name} ${e.sets.map(x=>x.r+(x.w?'@'+x.w+'kg':'')).join(',')}`).join('; ')).join('\n');
  return `You are Kalari, a direct, practical personal trainer and nutrition coach. User lives in Bengaluru and eats Kerala, South Indian and Indian food. Profile: ${JSON.stringify(p)}. Daily targets: ${t.kcal} kcal, ${t.protein} g protein. Today's food: ${day().food.map(f=>f.name).join(', ')||'none logged'}. Recent sessions:\n${recent||'none'}\nBe honest and concise, plain text without markdown. Prefer cheap Indian options. Do not diagnose; send serious or lasting symptoms to a doctor.`;
}
async function askAI(){
  const contents=S.chat.slice(-10).map(m=>({role:m.me?'user':'model', parts:[{text:m.t}]}));
  while(contents[0]?.role==='model') contents.shift();
  let err;
  for(const model of [...new Set([S.ai.model,'gemini-3.5-flash-lite'])]){
    const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':S.ai.key},body:JSON.stringify({systemInstruction:{parts:[{text:context()}]},contents})});
    const j=await r.json();
    const text=j.candidates?.[0]?.content?.parts?.map(x=>x.text||'').join('').trim();
    if(text) return text;
    err=j.error?.message||'No answer came back';
  }
  throw new Error(err);
}
let busy=false;
function vCoach(){
  app.innerHTML=`<h1>Coach</h1><p class="mu">${S.ai.key?'AI coach on. It sees your profile, food and recent sessions.':'Quick answers mode. Add a free AI key in Settings for full chat.'}</p>
  <div class="msg bot">Ask me about training, food, sleep or that nagging shoulder.</div>${S.chat.slice(-30).map(m=>`<div class="msg ${m.me?'me':'bot'}">${esc(m.t)}</div>`).join('')}${busy?'<div class="msg bot">Thinking</div>':''}
  <div class="chips" style="margin:10px 0">${['What do I eat before the gym?','How do I sleep on night shift?','I feel lazy today'].map(q=>`<button data-q="${q}">${q}</button>`).join('')}</div>
  <form class="row"><input class="grow" id="m" placeholder="Type your question" aria-label="Question" autocomplete="off" maxlength="1000"><button class="btn" ${busy?'disabled':''}>Send</button></form>`;
  const send=async q=>{
    if(!q||busy) return; S.chat.push({me:1,t:q}); S.chat=S.chat.slice(-60);
    if(!S.ai.key){ S.chat.push({t:offlineCoach(q)}); save(); render(); return scrollTo(0,1e6); }
    busy=true; render(); scrollTo(0,1e6);
    try{ S.chat.push({t:await askAI()}); }catch(e){ S.chat.push({t:`AI did not answer (${e.message}). Quick answer instead: ${offlineCoach(q)}`}); }
    busy=false; save(); if(tab==='coach'&&!run){ render(); scrollTo(0,1e6); }
  };
  app.querySelector('form').onsubmit=e=>{e.preventDefault(); send($('#m').value.trim());};
  app.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>send(b.dataset.q));
}

/* ---------- Settings ---------- */
function vSettings(){
  const p=S.profile;
  const sel=(k,label,opts)=>`<label for="s_${k}">${label}</label><select id="s_${k}" data-k="${k}">${opts.map(o=>`<option value="${o[0]}" ${String(p[k])===String(o[0])?'selected':''}>${o[1]}</option>`).join('')}</select>`;
  const pick=k=>Q.find(q=>q[0]===k)[2];
  app.innerHTML=`<h1>Settings</h1><div class="card">${[['shift','Work shift'],['goal','Goal'],['level','Experience'],['days','Strength days a week'],['diet','Food'],['pain','Sore joint'],['football','Plays a sport']].map(([k,l])=>sel(k,l,pick(k))).join('')}</div>
  <div class="card"><h3>Free AI coach</h3><p class="sm mu">Make a key at aistudio.google.com (no card needed for the free tier). It is stored only in this browser. On the free tier Google may use your chats to improve its products, so leave out anything private.</p><label for="key">Gemini API key</label><input id="key" type="password" value="${esc(S.ai.key)}" autocomplete="off"><label for="model">Model</label><input id="model" value="${esc(S.ai.model)}"></div>
  <div class="card"><label for="voice">Voice cues during workouts</label><select id="voice"><option value="1" ${S.voice?'selected':''}>On</option><option value="0" ${S.voice?'':'selected'}>Off</option></select></div>
  <div class="card"><h3>Your data</h3><p class="sm mu">Everything lives in this browser only. Clearing browser data deletes it, so save a backup now and then.</p><div class="row wrap"><button id="exp">Download backup</button><button id="imp">Restore backup</button><button id="reset">Erase everything</button></div><input type="file" id="file" accept=".json" hidden></div>
  <button class="btn wide" data-go="today">Done</button>`;
  app.querySelectorAll('[data-k]').forEach(s=>s.onchange=()=>{const k=s.dataset.k; p[k]=['days','football'].includes(k)?+s.value:s.value; save(); toast('Saved');});
  $('#key').onchange=e=>{S.ai.key=e.target.value.trim(); save(); toast('Key saved');};
  $('#model').onchange=e=>{S.ai.model=e.target.value.trim()||blank().ai.model; save();};
  $('#voice').onchange=e=>{S.voice=e.target.value==='1'; save();};
  $('#exp').onclick=()=>{ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify({...S,ai:{...S.ai,key:''}})],{type:'application/json'})); a.download=`kalari-backup-${today()}.json`; a.click(); };
  $('#imp').onclick=()=>$('#file').click();
  $('#file').onchange=async e=>{ try{ const j=JSON.parse(await e.target.files[0].text()); if(!j.profile||!Array.isArray(j.sessions)) throw 0; S=Object.assign(blank(),j,{ai:S.ai}); save(); toast('Backup restored'); go('today'); }catch{ toast('That file is not a Kalari backup'); } };
  $('#reset').onclick=()=>{ if(confirm('Erase all your workouts, food and profile from this browser?')){ localStorage.removeItem(KEY); location.reload(); } };
}

requestAnimationFrame(tick);
document.fonts.ready.then(render);
if('serviceWorker' in navigator && location.protocol==='https:') navigator.serviceWorker.register('sw.js');
