// SPDX-License-Identifier: GPL-3.0-only
'use strict'
const $=s=>document.getElementById(s), all=s=>[...document.querySelectorAll(s)]
const post=(type,v=[])=>window.webkit?.messageHandlers.bridge.postMessage({type,v})
const cmd=(...v)=>post('command',v)
const micro=['Mass','Drift','Light','Space'], names=['Solstice','Dirge','Felucca']
const pitches='C2 C♯2 D2 D♯2 E2 F2 F♯2 G2 G♯2 A2 A♯2 B2 C3 C♯3 D3 D♯3 E3 F3 F♯3'.split(' ')
const printed='F3 F♯3 G3 G♯3 A3 A♯3 B3 C4 C♯4 D4 D♯4 E4 F4 F♯4 G4 G♯4 A4 A♯4 B4 C5 C♯5 D5 D♯5 E5 F5 F♯5 G5'.split(' ')
const solarLabels=['I','II','III','IV','Off','−','+ ',...pitches,'All']
const padNames='FX SCL ENV LFO EDIT GLO HOME SAVE ARP SEQ PLAY REC OCT− OCT+'.split(' ')
const padHelp=['Effects and reverb','Scale and key','Amplitude envelope','Modulation','Edit sound','Global settings','Tap for HOME. Hold 0.7 seconds for settings or 3 seconds for the ECLIPSE launcher.','Save projects and presets','Arpeggiator','Step sequencer','Play / stop. In launcher, load selection.','Record','Octave down / back','Octave up / confirm']
const ec=['Select','Algorithm','Presets',...micro]
const bankNames=['Fine','Level','Pan','Orbit','Air','Filter']
const extHints=['Pitch adjustment in cents','Bank level','Stereo position','Orbital modulation speed','Filtered noise level','Cutoff offset from Light']
let d=null, online=false, keys=0, buttons=0, shift=false, pinned=false, focusHint='', gesture=null, toastTimer, frozenSize=100
const angle=[0,0,0,0,0,0,0]
function notice(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
function ask(title,detail,action,input=false){
  $('question').textContent=title;$('detail').textContent=detail;$('scene').hidden=!input;$('scene').value=''
  $('accept').onclick=()=>{if(input&&!$('scene').value.trim())return;$('confirm').close();action($('scene').value.trim())}
  $('cancel').onclick=()=>$('confirm').close()
  $('confirm').showModal()
}
function hint(){
  const show=pinned||shift
  document.body.classList.toggle('hints',show);$('help').classList.toggle('current',show)
  const home=d?.[16],launch=d?.[2]
  $('hint').textContent=show && focusHint ? focusHint : launch?'Turn SELECT to choose an instrument. PLAY loads it. HOME cancels.':home?
  (show?'I–IV select a bank · Off releases it · − / + tune cents · Pitches latch · All releases every bank':'Select a bank, then tap a pitch to latch it. Scroll over knobs to adjust. Hold Shift for the key map.'):'Hold HOME for 3 seconds to open ECLIPSE. Scroll over a knob or drag vertically to turn it.'
  all('#keyboard button').forEach(b=>{
    const i=+b.dataset.n
    b.textContent=show&&home?solarLabels[i]:printed[i]
    b.dataset.tip=printed[i]+'  /  '+(home?(i<4?'Select drone bank '+(i+1):i===4?'Release selected bank':i===5?'Down one cent':i===6?'Up one cent':i===26?'Release all drones':'Latch or release '+pitches[i-7]):'Keyboard')
    b.title=b.dataset.tip
  })
}
document.addEventListener('pointerover',e=>{focusHint=e.target.closest('[data-tip]')?.dataset.tip||'';hint()})
window.addEventListener('keydown',e=>{if(e.key==='Shift'){shift=true;hint()}})
window.addEventListener('keyup',e=>{if(e.key==='Shift'){shift=false;hint()}})
$('help').onclick=()=>{pinned=!pinned;hint()}
function pad(parent,n,label,isKey=false,col){
  const b=document.createElement('button')
  b.dataset.n=n;b.textContent=label;b.style.gridColumn=col||'auto'
  if(!isKey)b.title=b.dataset.tip=padHelp[n]
  const set=down=>{
    const setBit=v=>down?v|(1<<n):v&~(1<<n)
    if(isKey) keys=setBit(keys);else buttons=setBit(buttons)
    b.classList.toggle('pressed',down);post('mask',[buttons,keys])
  }
  let at=0,timeout
  b.onpointerdown=e=>{
    if(!online||e.button!==0)return
    if(isKey && n===26 && d[16]) { post('release');return }
    b.setPointerCapture(e.pointerId);clearTimeout(timeout);at=performance.now();set(true)
  }
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{
    if(!at)return
    const wait=Math.max(0,125-(performance.now()-at));at=0
    timeout=setTimeout(()=>set(false),wait)
  }
  parent.append(b)
}
padNames.forEach((s,i)=>pad($(i<12?'pads':'oct'),i,s))
for(const black of [true,false]){
 const row=document.createElement('div');$('keyboard').append(row)
 let col=0
 printed.forEach((s,i)=>{if(!s.includes('♯'))col++;if(black===s.includes('♯'))pad(row,i,s,true,col)})
}
const targets=micro.map(dialTarget)
let hovered=null
function renderDial(i){
 const v=i===-1?Number($('gain').value):i>=3&&d[16]?targets[i-3].read(d[15+i],performance.now()):null
 const dial=$('dial'+i)
 dial.style.setProperty('--r',(v==null?angle[i]:v*270/(i<0?100:127)-135)+'deg')
 if(i>=3)dial.lastChild.textContent=d[16]?micro[i-3]:'Knob '+(i-2)
 if(i===-1){
   dial.lastChild.textContent='Mac '+v+'%'
   dial.title=dial.dataset.tip='Mac monitoring gain · Physical MASTER '+Math.round(d[14]*100/127)+'%'
 }
}
function turnDial(i,steps){
 if(!online || !steps || $('confirm').open || $('desk').hidden)return
 if(i===-1){
   const gain=$('gain')
   gain.value=Math.max(0,Math.min(100,Number(gain.value)+steps))
   post('gain',[Number(gain.value)])
 }else if(i>=3 && d[16]){
   const t=targets[i-3],now=performance.now()
   cmd(2,i-3,t.write(t.read(d[15+i],now)+steps,now))
 }else{
   const delta=Math.max(-20,Math.min(20,steps))
   cmd(1,i,64+delta);angle[i]+=12*delta
 }
 renderDial(i)
}
function knob(i,label,tip){
 const a=document.createElement('div');a.className='dial';a.id='dial'+i
 a.innerHTML='<i></i><small>'+label+'</small>';a.title=a.dataset.tip=tip
 $(i<3?'leftDials':'knobs').append(a)
 let from,amount
 a.onpointerenter=()=>{
   hovered={index:i,steps:wheelSteps(i)}
   post('hover',[i])
 }
 a.onpointerleave=()=>{
   if(hovered?.index===i){hovered=null;post('hover')}
 }
 // A scroll before the initial hover handshake can still reach WebKit.
 a.addEventListener('wheel',e=>{
   if(!online || e.ctrlKey || !e.deltaY)return
   e.preventDefault()
   const steps=hovered?.index===i?hovered.steps:wheelSteps(i)
   turnDial(i,steps(-e.deltaY,e.deltaMode===0,performance.now()))
 },{passive:false})
 a.onpointerdown=e=>{
   if(!online || e.button!==0)return
   a.setPointerCapture(e.pointerId);from=e.clientY;amount=0
 }
 a.onpointermove=e=>{
   if(!a.hasPointerCapture(e.pointerId))return
   const v=Math.round((from-e.clientY)/(i>=0&&i<3?9:2))
   turnDial(i,v-amount);amount=v
 }
}
knob(0,'Select','Drag vertically to turn SELECT. In the launcher this moves the highlight.')
knob(-1,'Mac gain','Mac speaker monitoring gain')
knob(2,'Presets','Select a track preset')
knob(1,'Algo','Select the active track')
micro.forEach((s,i)=>knob(i+3,s,['Sub octave and upper fifth','Detuning and pitch movement','Filter brightness','Reverb send'][i]))
const control=(j,p,v)=>cmd(3,j,p,v&127,v>>7)
const options=pitches.map(s=>'<option>'+s+'</option>').join('')
for(let j=0;j<4;j++){
 const b=document.createElement('div');b.className='bank';b.id='bank'+j
 b.innerHTML='<div class="banktop"><button class="choose">Bank '+(j+1)+'</button><select aria-label="Pitch">'+options+'</select><button class="led">Off</button></div>'
 b.querySelector('.choose').onclick=()=>cmd(5,j)
 b.querySelector('select').onchange=e=>control(j,1,e.target.selectedIndex)
 b.querySelector('.led').onclick=()=>control(j,0,1-d[22+j*10])
 bankNames.forEach((s,i)=>{
   const l=document.createElement('label');l.dataset.tip=l.title=extHints[i]
   l.innerHTML=s+'<input type="range" max="'+(i?127:198)+'"><output></output>'
   const r=l.querySelector('input')
   r.oninput=()=>{control(j,i+2,+r.value);display(r,+r.value,i)}
   b.append(l)
 })
 $('banks').append(b)
}
function display(r,v,i){
 r.value=v;r.style.setProperty('--fill',100*v/r.max+'%')
 r.nextSibling.textContent=i===0?(v-99)+'¢':i===2?(v===64?'C':(v<64?'L':'R')+Math.abs(v-64)):i===5?v-64:v
}
document.addEventListener('pointerdown',e=>gesture=e.target)
document.addEventListener('pointerup',()=>setTimeout(()=>gesture=null,130))
window.addEventListener('blur',()=>{shift=false;gesture=null;buttons=keys=0;post('mask',[0,0]);hint()})
function paint(f){
 const changed=!d||!online||d[16]!==f[16]||d[2]!==f[2]
 online=true;d=f
 document.body.classList.add('connected');$('offline').hidden=true;$('link').textContent='FM-1 linked'
 $('desk').inert=false
 const [page,engine]=String.fromCharCode(...d.slice(64)).split('\0')
 const mode=d[1], sel=d[17], n=d[22+sel*10],bpm=d[4]+128*d[5]
 const count=[0,1,2,3].filter(j=>d[22+10*j]).length
 $('counter').textContent=count+' sounding'
 $('context').textContent='FM-1   /   '+page+'   ·   Track '+(1+d[7])+'   ·   '+engine
 $('head').textContent='Summary · T'+(d[7]+1)+'   '+(d[15]?'▶':'■')+' '+bpm
 $('lcdValues').textContent=d[16]?d.slice(18,22).join(' '):page
 $('lcdName').textContent=d[2]?'› '+names[d[3]].toUpperCase():d[16]?'SOLSTICE':engine
 if(!$('lcdBanks').childElementCount)for(let j=0;j<4;j++)$('lcdBanks').append(document.createElement('span'))
 $('foot').textContent=d[2]?'PLAY to load':page+'  '+d[6]+'%'
 $('voice').textContent=names[d[2]?d[3]:mode]
 $('eyebrow').textContent=d[2]?'INSTRUMENT LAUNCHER':['01 / DRONE INSTRUMENT','02 / DARK SYNTH','03 / ANALOG SYNTH'][mode]
 $('stat').innerHTML=bpm+' BPM<br>'+d[6]+'% DSP'
 $('telemetry').textContent=d[2]?'PLAY to load · HOME to cancel':mode?'Track '+(1+d[7])+'  /  '+engine:'Bank 0'+(sel+1)+'  ·  '+pitches[d[23+10*sel]]+(n?'   /   sustained':'   /   ready')
 if(gesture!==$('mode')&&!$('confirm').open)$('mode').selectedIndex=mode
 const bs=d[8]+(d[9]<<7),ks=d[10]+(d[11]<<7)+(d[12]<<14)+(d[13]<<21)
 all('#pads button,#oct button').forEach(b=>b.classList.toggle('held',!!(bs&(1<<b.dataset.n))))
 all('#keyboard button').forEach(b=>{
   const i=+b.dataset.n
   b.classList.toggle('held',!!(ks&(1<<i)));b.classList.toggle('sel',!!d[16]&&i===sel)
   b.classList.toggle('lit',!!d[16]&&!!n&&i===7+d[23+10*sel])
 })
 for(let i=-1;i<7;i++)renderDial(i)
 for(let j=0;j<4;j++){
   const off=22+10*j, on=!!d[off],bank=$('bank'+j),led=bank.querySelector('.led'),p=bank.querySelector('select')
   bank.classList.toggle('sel',j===sel);led.classList.toggle('on',on);led.textContent=on?'On':'Off';led.disabled=!!mode
   if(gesture!==p&&p.selectedIndex!==d[off+1])p.selectedIndex=d[off+1]
   bank.querySelectorAll('input').forEach((r,i)=>{if(r!==gesture)display(r,i?d[off+i+3]:d[off+2]+d[off+3]*128,i)})
   const s=$('lcdBanks').children[j];s.textContent=on?pitches[d[off+1]]:'–';s.className=(on?'on ':'')+(j===sel?'sel':'')
 }
 if(gesture!==$('size'))$('size').value=d[63]
 $('sizeV').textContent=d[63];$('freeze').classList.toggle('current',d[62]===3&&d[63]===127)
 if(gesture!==$('reverb'))$('reverb').selectedIndex=d[62]
 if(changed)hint()
}
$('release').onclick=()=>post('release')
$('mode').onchange=e=>{
 const v=e.target.selectedIndex
 if(v===0)cmd(4,0)
 else ask('Load '+names[v]+'?', 'Release the drones and load the starting sound on track '+(1+d[7])+'. The track’s current sound will change.',()=>cmd(4,v))
}
$('reverb').onchange=e=>cmd(7,0,e.target.selectedIndex)
$('size').oninput=e=>cmd(7,1,+e.target.value)
$('freeze').onclick=()=>{
 if(d[62]===3&&d[63]===127)cmd(7,1,frozenSize)
 else {frozenSize=Math.min(126,d[63]);cmd(7,0,3);cmd(7,1,127)}
}
$('audio').onclick=()=>post('audio')
$('gain').oninput=e=>{post('gain',[+e.target.value]);if(d)renderDial(-1)}
for(const x of ['studio','library'])$(x).onclick=()=>{
 if(x==='library')post('refresh');$('desk').hidden=x==='library';$('shelf').hidden=x!=='library'
 $('studio').classList.toggle('current',x==='studio');$('library').classList.toggle('current',x==='library')
}
for(const x of ['folder','backups','import'])$(x).onclick=()=>post(x)
const projects=['hugelton/Felucca','hugelton/Fune','workeffortwaste/JIANT','JazzyRhythmer/Rhythmer','sinscum/DIRGE','fartypants/fm1-nachtfahrt','stephencummins/fm1-aisling','MilesRomney/MValveSolstice']
for(const repo of projects){
 const a=document.createElement('a');a.textContent=repo.split('/')[1]+' ↗';a.href='https://github.com/'+repo;$('catalog').append(a)
}
const scenes=JSON.parse(localStorage.getItem('eclipse-scenes')||'[]')
function listScenes(){
 $('recall').length=1
 scenes.forEach(({name})=>$('recall').add(new Option(name)))
 $('recall').disabled=!scenes.length
}
listScenes()
$('save').onclick=()=>ask('Save SOLSTICE scene','Store tuning, mixer, reverb and latch states on this Mac.',name=>{
 scenes.push({name,frame:d.slice()});localStorage.setItem('eclipse-scenes',JSON.stringify(scenes));listScenes();notice('Scene saved')
},true)
$('recall').onchange=e=>{
 const sc=scenes[e.target.selectedIndex-1];e.target.selectedIndex=0
 if(!sc)return
 ask('Recall '+sc.name+'?','This restores active drones as well as their settings. Lower the volume before continuing.',()=>{
   const f=sc.frame
   cmd(4,0);cmd(6)
   for(let j=0;j<4;j++){
     cmd(2,j,f[18+j]);const o=22+j*10
     control(j,1,f[o+1]);control(j,2,f[o+2]+128*f[o+3])
     for(let k=3;k<8;k++)control(j,k,f[o+k+1])
   }
   cmd(7,0,f[62]);cmd(7,1,f[63]);cmd(5,f[17])
   for(let j=0;j<4;j++)control(j,0,f[22+j*10])
 })
}
const screenLCD=new EclipseLCD()
const smallLCD=$('pixels').getContext('2d'),largeLCD=$('largeLCD').getContext('2d')
const bitmap=smallLCD.createImageData(240,240)
let lcdTimeout,redrawing=false
function hideScreen(){
 clearTimeout(lcdTimeout)
 screenLCD.reset()
 $('zoom').close()
 $('liveLCD').hidden=true
 $('lcd').hidden=false
}
function screenPackets(packets){
 let dirty=false
 for(const packet of packets){
  if(redrawing && packet[1]!==1)continue
  redrawing=false
  if(!screenLCD.packet(packet)){
   redrawing=true
   hideScreen()
   post('redraw')
   return
  }
  dirty ||= packet.length>2 || packet[1]===1
 }
 clearTimeout(lcdTimeout)
 lcdTimeout=setTimeout(()=>{hideScreen();post('redraw')},3800)
 if(!dirty)return
 screenLCD.rgba(bitmap.data)
 smallLCD.putImageData(bitmap,0,0)
 if($('zoom').open)largeLCD.putImageData(bitmap,0,0)
 $('lcd').hidden=true
 $('liveLCD').hidden=false
}
$('liveLCD').onclick=()=>{
 largeLCD.putImageData(bitmap,0,0)
 $('zoom').showModal()
}
$('closeZoom').onclick=()=>$('zoom').close()
window.incoming=(type,v)=>{
 if(type==='lcd')screenPackets(v)
 if(type==='frame')paint(v)
 if(type==='wheel' && hovered?.index===v[0])turnDial(v[0],hovered.steps(v[1],v[2],performance.now()))
 if(type==='shift'){shift=v;hint()}
 if(type==='offline'){
   redrawing=false;hideScreen()
   hovered=null;post('hover')
   online=false;$('desk').inert=true;$('offline').hidden=false
   $('offline').textContent=v?'USB MIDI found. Install ECLIPSE v0.3 for the live panel.':'Connect the FM-1 over USB for live control.'
   document.body.classList.remove('connected');$('link').textContent='Offline';$('audio').textContent='Audio · FM-1';$('gain').hidden=true
 }
 if(type==='notice')notice(v)
 if(type==='audio'){
  $('audio').textContent='Audio · '+({mac:'Mac',device:'FM-1',starting:'Starting…'}[v])
  $('audio').classList.toggle('current',v==='mac');$('gain').hidden=v!=='mac'
 }
 if(type==='install')$('progress').textContent=v
 if(type==='library'){
   $('files').replaceChildren()
   v.forEach((file,i)=>{
     const row=document.createElement('div'),b=document.createElement('button')
     row.className='row';row.textContent=file;b.textContent='Install…';b.onclick=()=>post('install',file);row.append(b);$('files').append(row)
   })
 }
}
let drawnAt=0
function orbit(time){
 if(time-drawnAt<66){requestAnimationFrame(orbit);return}
 drawnAt=time
 const c=$('orbit'),r=c.getBoundingClientRect()
 if(r.width&&r.height){
  const w=r.width,h=r.height
  if(c.width!==Math.round(w*2)||c.height!==Math.round(h*2)){c.width=Math.round(w*2);c.height=Math.round(h*2)}
  const g=c.getContext('2d');g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,w,h)
  for(let i=1;i<100;i++){g.fillStyle=i%5?'#fff0cf39':'#ffdb9d8c';g.fillRect(w*(i*0.618%1),h*((i*i*0.1432)%1),1,1)}
  g.translate(w*.60,h*.52);g.rotate(-.28)
  const z=Math.min(w*.115,h*.22)
  let glow=g.createRadialGradient(0,0,z*.62,0,0,z*1.8)
  glow.addColorStop(0,'#ffbf64');glow.addColorStop(.23,'#fc853535');glow.addColorStop(1,'#e5641600')
  g.fillStyle=glow;g.fillRect(-z*2,-z*2,z*4,z*4)
  function disk(x,y,r,col){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=col;g.fill()}
  disk(0,0,z*.71,'#ffc274');disk(z*.085,-z*.04,z*.68,'#191717')
  for(let j=0;j<4;j++){
   const active=online&&d?.[22+10*j],selected=online&&d?.[17]===j
   const a=z*(1.42+j*.55),b=z*(.92+j*.31)
   g.strokeStyle=selected?'#efb269ae':'#ffdbaf44';g.lineWidth=selected?1.3:.8
   g.beginPath();g.ellipse(0,0,a,b,0,0,Math.PI*2);g.stroke()
   const angle=j*1.8+.45+(active?d[31+10*j]*Math.PI/64:0)
   const x=a*Math.cos(angle),y=b*Math.sin(angle)
   if(active)disk(x,y,10,'#91dbd329')
   disk(x,y,selected?5:3.6,active?'#a7f2e9':selected?'#ffb05d':'#94826c')
  }
 }
 requestAnimationFrame(orbit)
}
$('desk').inert=true;hint();post('ready');requestAnimationFrame(orbit)
