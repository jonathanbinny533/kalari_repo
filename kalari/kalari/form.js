/* Form check. Video is analysed on the device with MediaPipe Pose; nothing is uploaded. */
const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0';
const MODELS = [
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task',
  'https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite/resolve/main/pose_landmarker_lite.task'
];
const MOVES = {
  squat:{name:'Squat', view:'side', joint:['shoulder','hip','knee','ankle'], angle:['hip','knee','ankle'], down:115, up:155, good:100},
  pushup:{name:'Push-up', view:'side', joint:['shoulder','elbow','wrist','hip','ankle'], angle:['shoulder','elbow','wrist'], down:105, up:150, good:95},
  lunge:{name:'Lunge', view:'side', joint:['shoulder','hip','knee','ankle'], angle:['hip','knee','ankle'], down:120, up:155, good:105},
  hinge:{name:'Deadlift / RDL', view:'side', joint:['shoulder','hip','knee','ankle'], angle:['shoulder','hip','knee'], down:120, up:160, good:105},
  curl:{name:'Biceps curl', view:'side', joint:['shoulder','elbow','wrist','hip'], angle:['shoulder','elbow','wrist'], down:80, up:140, good:65},
  press:{name:'Overhead press', view:'side', joint:['shoulder','elbow','wrist','hip'], angle:['shoulder','elbow','wrist'], down:110, up:150, good:160, top:true},
  plank:{name:'Plank', view:'side', joint:['shoulder','hip','ankle'], angle:['shoulder','hip','ankle'], hold:true}
};
const IDX = {shoulder:[11,12], elbow:[13,14], wrist:[15,16], hip:[23,24], knee:[25,26], ankle:[27,28]};

/* angle at b, in degrees */
function angle(a,b,c){ let d=Math.abs((Math.atan2(c.y-b.y,c.x-b.x)-Math.atan2(a.y-b.y,a.x-b.x))*180/Math.PI); return d>180?360-d:d; }
const lean = (top,bottom) => Math.abs(Math.atan2(top.x-bottom.x, bottom.y-top.y)*180/Math.PI); // degrees from vertical

/* Pure analyser: feed it pixel-space landmarks frame by frame */
function makeAnalyser(key){
  const m=MOVES[key];
  const st={reps:[], phase:'up', min:999, max:0, faults:new Set(), frames:0, seen:0, holdGood:0, holdAll:0, last:null};
  function side(lm){ // use whichever side the camera sees better
    const score=s=>m.joint.reduce((a,j)=>a+(lm[IDX[j][s]].visibility??1),0);
    return score(0)>=score(1)?0:1;
  }
  function push(lm, t){
    st.frames++;
    const s=side(lm), p=Object.fromEntries(Object.keys(IDX).map(j=>[j,lm[IDX[j][s]]]));
    if(m.joint.some(j=>(p[j].visibility??1)<.5)) return {ok:false, side:s};
    st.seen++;
    const a=angle(p[m.angle[0]],p[m.angle[1]],p[m.angle[2]]);
    const bad=[];
    if(key==='squat' && lean(p.shoulder,p.hip)>55) bad.push('Chest is falling forward. Brace and keep it up.');
    if(key==='lunge' && lean(p.shoulder,p.hip)>30) bad.push('Keep your torso upright.');
    if((key==='pushup'||key==='plank') && angle(p.shoulder,p.hip,p.ankle)<160){
      const lineY=p.shoulder.y+(p.ankle.y-p.shoulder.y)*((p.hip.x-p.shoulder.x)/((p.ankle.x-p.shoulder.x)||1));
      bad.push(p.hip.y>lineY?'Hips are sagging. Squeeze glutes and abs.':'Hips are too high. Make one straight line.');
    }
    if(key==='curl' && lean(p.elbow,p.shoulder)<150 && angle(p.hip,p.shoulder,p.elbow)>35) bad.push('Elbow is drifting. Pin it to your side.');
    if((key==='curl'||key==='press') && lean(p.shoulder,p.hip)>15) bad.push('You are leaning back. Lighten the weight.');
    if(m.hold){
      if(lean(p.shoulder,p.ankle)>60){ const dt=st.last===null?0:Math.min(.5,t-st.last); st.holdAll+=dt; if(!bad.length) st.holdGood+=dt; bad.forEach(b=>st.faults.add(b)); }
      st.last=t; return {ok:true, side:s, a, bad};
    }
    st.min=Math.min(st.min,a); st.max=Math.max(st.max,a);
    if(m.top){ // press: rep goes from bent to straight overhead
      if(st.phase==='up' && a<m.down){ st.phase='down'; st.faults.clear(); st.max=a; }
      else if(st.phase==='down' && a>m.up){ st.phase='peak'; }
      if(st.phase!=='up') bad.forEach(b=>st.faults.add(b));
      if(st.phase==='peak' && a<m.up-15){ const f=[...st.faults]; if(st.max<m.good) f.push('Lock out fully at the top.'); st.reps.push({faults:f}); st.phase='up'; }
    } else {
      if(st.phase==='up' && a<m.down){ st.phase='down'; st.faults.clear(); st.min=a; }
      if(st.phase==='down'){ bad.forEach(b=>st.faults.add(b));
        if(a>m.up){ const f=[...st.faults]; if(st.min>m.good) f.push(key==='curl'?'Curl higher.':key==='hinge'?'Push your hips further back.':'Go deeper.'); st.reps.push({faults:f}); st.phase='up'; } }
    }
    return {ok:true, side:s, a, bad};
  }
  return {st, push, move:m};
}

/* ---------- screen ---------- */
let landmarker=null, loopOn=false, stream=null;
async function loadModel(){
  if(landmarker) return landmarker;
  const v=await import(MP+'/vision_bundle.mjs');
  const files=await v.FilesetResolver.forVisionTasks(MP+'/wasm');
  let err;
  for(const url of MODELS){
    try{ landmarker=await v.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:url},runningMode:'VIDEO',numPoses:1}); return landmarker; }
    catch(e){ err=e; }
  }
  throw err;
}
window.stopForm=()=>{ loopOn=false; stream?.getTracks().forEach(t=>t.stop()); stream=null; };

function vForm(){
  stopForm();
  let pick=window.formPick||'squat';
  app.innerHTML=`<h1>Form check</h1><p class="mu">Film from the side, whole body in frame, phone still, one person. The video stays on your phone.</p>
  <div class="chips" style="margin:12px 0">${Object.entries(MOVES).map(([k,m])=>`<button data-m="${k}" aria-pressed="${k===pick}">${m.name}</button>`).join('')}</div>
  <div class="row"><button class="btn grow" id="up">Upload a video</button><button class="grow" id="cam">Use camera live</button></div>
  <input type="file" id="vf" accept="video/*" hidden><p id="st" role="status"></p>
  <div class="vid" id="box" hidden><video id="v" playsinline muted></video><canvas id="c"></canvas></div>
  <div id="out"></div>
  <p class="sm mu">This counts reps and flags big, visible faults from joint angles. It cannot see how rounded your spine is or whether your knees cave towards the camera, and it can be wrong. For heavy lifts, have a coach watch you once.</p>`;
  app.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{window.formPick=b.dataset.m; vForm();});
  $('#up').onclick=()=>$('#vf').click();
  $('#vf').onchange=e=>{ const f=e.target.files[0]; if(f) analyse(pick, f); };
  $('#cam').onclick=()=>analyse(pick, null);
}

async function analyse(key, file){
  stopForm();
  const status=t=>{const e=$('#st'); if(e) e.textContent=t;};
  const video=$('#v'), canvas=$('#c');
  $('#out').innerHTML='';
  status('Loading the pose model. The first time needs internet and about 20 MB.');
  let model;
  try{ model=await loadModel(); }catch{ return status('The pose model did not load. Check your internet and try again.'); }
  if(!video.isConnected) return;
  try{
    if(file){ video.src=URL.createObjectURL(file); video.srcObject=null; }
    else{ stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false}); video.srcObject=stream; }
    await video.play();
  }catch{ return status(file?'This video would not play here. Try an MP4.':'Camera blocked. Allow camera access or upload a video.'); }
  $('#box').hidden=false; status(file?'Analysing':'Live. Do your reps, then press Stop.');
  if(!file) $('#out').innerHTML='<button class="wide" id="stop">Stop and see result</button>';
  const an=makeAnalyser(key), g=canvas.getContext('2d');
  let spoken='', spokenAt=0, lastT=-1, count=0;
  loopOn=true;
  const end=()=>{ if(!loopOn) return; stopForm(); video.pause(); report(an); status(''); };
  $('#stop')?.addEventListener('click',end);
  const frame=()=>{
    if(!loopOn||!video.isConnected) return;
    if(file&&video.ended) return end();
    if(video.videoWidth && video.currentTime!==lastT){
      lastT=video.currentTime;
      const W=canvas.width=video.videoWidth, H=canvas.height=video.videoHeight;
      const res=model.detectForVideo(video, performance.now());
      g.clearRect(0,0,W,H);
      const raw=res.landmarks?.[0];
      if(raw){
        const lm=raw.map(p=>({x:p.x*W,y:p.y*H,visibility:p.visibility}));
        const r=an.push(lm, video.currentTime);
        const col=r.bad?.length?'#f87171':'#22c55e', u=Math.max(3,W/130);
        g.strokeStyle=col; g.lineWidth=u; g.fillStyle='#fff';
        const chain=['shoulder','elbow','wrist'], legs=['shoulder','hip','knee','ankle'];
        for(const c of [chain,legs]){ g.beginPath(); c.forEach((j,i)=>{const p=lm[IDX[j][r.side]]; i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y);}); g.stroke(); }
        for(const j in IDX){ const p=lm[IDX[j][r.side]]; g.beginPath(); g.arc(p.x,p.y,u*1.3,0,7); g.fill(); }
        g.font=`bold ${W/14}px sans-serif`; g.fillStyle=col;
        g.fillText(!r.ok?'Get your whole body in frame':an.move.hold?`${an.st.holdGood.toFixed(0)} s good`:`${an.st.reps.length} reps`, u*3, W/12);
        if(!file){
          if(an.st.reps.length>count){ count=an.st.reps.length; beep(880,80); say(String(count)); }
          if(r.bad?.[0] && (r.bad[0]!==spoken || performance.now()-spokenAt>6000) && performance.now()-spokenAt>3000){ spoken=r.bad[0]; spokenAt=performance.now(); say(spoken); }
        }
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function report(an){
  const s=an.st, out=$('#out'); if(!out) return;
  if(!s.seen || s.seen<s.frames*.3) return out.innerHTML='<div class="card">I could not see your whole body clearly enough to judge. Film from the side, further back, in good light.</div>';
  if(an.move.hold){
    const pct=s.holdAll?Math.round(s.holdGood/s.holdAll*100):0;
    out.innerHTML=s.holdAll<1?'<div class="card">I did not catch a plank position.</div>':`<div class="card"><div class="big">${pct}%</div><p>of a ${s.holdAll.toFixed(0)} second hold had a straight body line.</p>${[...s.faults].map(f=>`<p>${f}</p>`).join('')}</div>`;
    return;
  }
  if(!s.reps.length) return out.innerHTML='<div class="card">No full rep detected. Move through the full range, start and finish standing or extended, and film from the side.</div>';
  const clean=s.reps.filter(r=>!r.faults.length).length;
  const tally={}; s.reps.forEach(r=>r.faults.forEach(f=>tally[f]=(tally[f]||0)+1));
  out.innerHTML=`<div class="card"><div class="big">${clean} / ${s.reps.length}</div><p>clean reps</p>${Object.entries(tally).map(([f,n])=>`<p>${f} <span class="mu">(${n} ${n===1?'rep':'reps'})</span></p>`).join('')||'<p>No visible faults. Add a little weight or a few reps next time.</p>'}</div>`;
}
