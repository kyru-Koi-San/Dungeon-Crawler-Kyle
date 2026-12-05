// Original synthesized disaster effects, with no external audio downloads.
function disasterSoundPlan(kind){
 if(kind==='collapse')return [
  ['rumble',0,2.8,70,28,.16],['crash',.45,1.1,380,75,.18],
  ['glass',.65,.24,4700,1500,.09],['crash',1.2,1.4,220,45,.19],
  ['debris',1.55,.7,1100,170,.08],['siren',1.1,2.1,670,420,.045],
  ['glass',2.15,.22,3900,1000,.07],['rumble',2.3,1.5,50,24,.12]
 ];
 if(kind==='aftershock')return [
  ['rumble',0,1.5,65,28,.14],['crash',.16,.85,320,55,.13],
  ['debris',.4,.6,1200,180,.07],['glass',.73,.18,4000,1300,.055]
 ];
 if(kind==='stair')return [['debris',0,.09,550,120,.045],['debris',.13,.12,290,95,.017]];
 return [];
}
// Short, original action cues. Reuse the scene-effects mixer and its mute/visibility cleanup.
function actionSoundPlan(kind){
 switch(kind){
  case 'box-open':return [['debris',0,.13,950,190,.055],['tone',.09,.19,440,660,.045],['tone',.19,.28,660,880,.038]];
  case 'field-loot':return [['debris',0,.11,620,160,.035],['tone',.07,.12,320,470,.026]];
  case 'impact':return [['rumble',0,.15,150,48,.075],['crash',.015,.09,600,90,.035]];
  case 'slash':return [['glass',0,.16,2300,450,.045],['tone',.08,.08,240,110,.024]];
  case 'arrow':return [['debris',0,.1,1800,320,.045],['tone',.16,.075,170,80,.027]];
  case 'spell':return [['tone',0,.25,310,740,.045],['tone',.08,.31,465,1110,.031]];
  case 'heal':return [['tone',0,.24,330,440,.035],['tone',.12,.26,440,660,.032]];
  case 'shield':return [['tone',0,.21,240,360,.04],['tone',.05,.18,480,340,.025]];
  default:return [];
 }
}
function descentMusicCell(pulse){
 const cells=[[26,50,57,61],[24,48,55,59],[22,46,53,58],[21,45,52,56]];
 const cell=cells[Math.floor(pulse/6)%cells.length],i=pulse%6,beat=.52;
 const notes=[];
 if(i===0)notes.push([cell[0],beat*5.5,.065,'sine',0],[cell[1],beat*3,.026,'triangle',0]);
 if(i===1||i===4){const pitch=cell[i===1?2:3];notes.push([pitch,beat*1.8,.057,'sine',0],[pitch,beat*1.3,.014,'sine',.21]);}
 if(i===3)notes.push([cell[1]-12,beat*2,.035,'triangle',0]);
 if(i===5)notes.push([cell[2]+12,beat*.8,.019,'sine',0]);
 return {beat,notes};
}
const HOST_CHATTER_GAP_MS=60_000;
const HOST_STORY_QUIET_MS=15_000;
const HOST_CHATTER_HISTORY=128;
function bindDungeonHostVoice(panel,isActivated,store){
  const enabled=panel.querySelector('#hostVoiceOn'), unavailable=panel.querySelector('#hostVoiceUnavailable');
  const preference='dck-host-voice', speech=window.speechSynthesis;
  const supported=typeof window.SpeechSynthesisUtterance==='function'&&typeof speech?.getVoices==='function'&&
    typeof speech.speak==='function'&&typeof speech.cancel==='function';
  function localVoice(){
    if(!supported)return null;
    try{
      const voices=speech.getVoices().filter(voice=>voice.localService&&/^en(?:-|$)/i.test(voice.lang));
      return voices.find(voice=>voice.default)||voices[0]||null;
    }catch{return null}
  }
  try{enabled.checked=localStorage.getItem(preference)==='on'}catch{}
  enabled.disabled=!supported;
  const showAvailability=()=>{unavailable.hidden=Boolean(localVoice())};
  showAvailability();speech?.addEventListener?.('voiceschanged',showAvailability);
  let current=null,lastChatter=-Infinity,lastPriority=-Infinity;
  const recentChatter=new Set();
  function stop(){
    if(!current)return;
    current=null;
    try{speech.cancel()}catch{}
  }
  function speak(line,kind='priority'){
    if(!enabled.checked||!isActivated()||document.hidden)return;
    const ambient=kind==='ambient',now=performance.now();
    const key=ambient?line.trim().replace(/\s+/g,' ').toLowerCase():'';
    // Skip rather than queue optional chatter; it must never cut off a story beat.
    if(ambient&&(!key||current||now-lastChatter<HOST_CHATTER_GAP_MS||
      now-lastPriority<HOST_STORY_QUIET_MS||recentChatter.has(key)))return;
    const voice=localVoice();
    if(!voice){showAvailability();return}
    stop();
    try{
      const utterance=new window.SpeechSynthesisUtterance(line);
      utterance.voice=voice;utterance.lang=voice.lang;
      utterance.pitch=.65;utterance.rate=.92;
      utterance.onend=utterance.onerror=()=>{if(current===utterance)current=null};
      current=utterance;
      speech.speak(utterance);
      if(ambient){
        lastChatter=now;recentChatter.add(key);
        if(recentChatter.size>HOST_CHATTER_HISTORY)recentChatter.delete(recentChatter.values().next().value);
      }else lastPriority=now;
    }catch{current=null}
  }
  enabled.onchange=()=>{
    store(preference,enabled.checked);
    if(enabled.checked)speak('Underfloor Network online.');else stop();
  };
  return {speak,stop};
}
// Original 6/8 miniature for plucked strings, wooden keys and celesta.
window.startDungeonAudio = function ({context, scene, setEffects}) {
  const bars = [
    // Bass, chord tones, melody (onset in eighth notes, pitch, length).
    [50,[62,65,69],[[0,74,1.7],[2,77,.7],[3,76,1],[4,74,.8],[5,69,.8]]],
    [43,[62,67,70],[[0,70,2.5],[3,67,1.5],[5,69,.7]]],
    [45,[61,64,69],[[0,73,.8],[1,76,.8],[2,79,.7],[3,81,2.4]]],
    [50,[62,65,69],[[0,77,1.6],[2,76,.7],[3,74,2]]],
    [46,[62,65,70],[[1,77,.8],[2,81,.7],[3,82,1.7],[5,81,.7]]],
    [41,[60,65,69],[[0,79,1.5],[2,77,.8],[3,72,2.4]]],
    [43,[62,67,70],[[0,74,.7],[1,70,.8],[2,67,.7],[4,70,1.4]]],
    [45,[61,64,69],[[0,73,2.2],[4,69,.7],[5,73,.75]]],
    [50,[62,65,69],[[0,74,1.7],[2,77,.8],[3,81,2.3]]],
    [48,[60,64,67],[[0,79,1.6],[2,76,.7],[3,72,2]]],
    [46,[62,65,70],[[0,70,.8],[1,74,.8],[2,77,.7],[3,82,1.8]]],
    [45,[61,64,69],[[0,81,2.4],[4,76,1.5]]],
    [43,[62,67,70],[[0,79,1.6],[2,77,.7],[3,74,1.6],[5,70,.8]]],
    [46,[62,65,70],[[0,77,2.1],[3,74,1],[5,70,.75]]],
    [45,[61,64,69],[[0,69,1],[2,73,.8],[3,76,1],[4,73,1.5]]],
    [50,[62,65,69],[[0,74,3.6],[5,69,.65]]]
  ];
  const saved=key=>{try{return localStorage.getItem(key)!=='off'}catch{return true}};
  const store=(key,on)=>{try{localStorage.setItem(key,on?'on':'off')}catch{}};
  const panel=document.querySelector('#audioPanel'), music=panel.querySelector('#musicOn'), effects=panel.querySelector('#effectsOn');
  music.checked=saved('dck-music');effects.checked=saved('dck-effects');setEffects(effects.checked);
  let ctx,bus,timer=null,next=0,pulse=0,activated=false;
  const hostVoice=window.dungeonHostVoice=bindDungeonHostVoice(panel,()=>activated,store);
  const effectVoices=new Set();
  let noiseBuffer=null,noiseContext=null;
  function stopEffects(){for(const v of effectVoices){try{v.stop();}catch{}}effectVoices.clear()}
  function sceneEffect(kind,action=false){
    if(!activated||!effects.checked||document.hidden)return false;
    try{
      const ac=context();if(!ac||ac.state!=='running')return false;
      const plan=action?actionSoundPlan(kind):disasterSoundPlan(kind);if(!plan.length)return false;
      if(action&&effectVoices.size+plan.length>16)return false;
      if(!action&&kind!=='stair')stopEffects();
      const start=ac.currentTime+.015;
      for(const [type,offset,length,from,to,volume] of plan){
        const time=start+offset,gain=ac.createGain();let source,filter=null;
        if(type==='siren'){source=ac.createOscillator();source.type='sine';source.frequency.setValueAtTime(from,time);source.frequency.exponentialRampToValueAtTime(to,time+length*.5);source.frequency.exponentialRampToValueAtTime(from,time+length);}
        else if(type==='tone'||type==='rumble'){source=ac.createOscillator();source.type=type==='tone'?'sine':'triangle';source.frequency.setValueAtTime(from,time);source.frequency.exponentialRampToValueAtTime(to,time+length);}
        else{
          if(!noiseBuffer||noiseContext!==ac){noiseContext=ac;noiseBuffer=ac.createBuffer(1,Math.ceil(ac.sampleRate*2),ac.sampleRate);const samples=noiseBuffer.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;}
          source=ac.createBufferSource();source.buffer=noiseBuffer;filter=ac.createBiquadFilter();filter.type=type==='glass'?'bandpass':'lowpass';filter.Q.value=type==='glass'?2:.7;filter.frequency.setValueAtTime(from,time);filter.frequency.exponentialRampToValueAtTime(to,time+length);source.connect(filter);filter.connect(gain);
        }
        if(!filter)source.connect(gain);gain.connect(ac.destination);
        gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(volume,time+Math.min(.045,length*.25));gain.gain.exponentialRampToValueAtTime(.0001,time+length);
        effectVoices.add(source);source.onended=()=>{effectVoices.delete(source);source.disconnect();filter?.disconnect();gain.disconnect()};source.start(time);source.stop(time+length+.01);
      }
      return true;
    }catch{return false}
  }
  window.dungeonSceneEffect=kind=>sceneEffect(kind);window.dungeonActionEffect=kind=>sceneEffect(kind,true);window.stopDungeonSceneEffects=stopEffects;
  function note(pitch,time,length,volume,type,multiple=1){
    const voice=ctx.createOscillator(), envelope=ctx.createGain();
    voice.type=type;voice.frequency.value=440*2**((pitch-69)/12)*multiple;
    envelope.gain.setValueAtTime(.00001,time);
    envelope.gain.exponentialRampToValueAtTime(volume,time+.012);
    envelope.gain.exponentialRampToValueAtTime(.00001,time+length);
    voice.connect(envelope);envelope.connect(bus);voice.start(time);voice.stop(time+length+.01);
    voice.onended=()=>{voice.disconnect();envelope.disconnect()};
  }
  // Original sparse midnight score; each row is a four-pulse harmonic cell.
  const surfaceScore={
    midnight:[[38,57,62,65],[36,55,60,64],[34,53,58,62],[33,52,57,61]],
    collapse:[[26,45,49,55],[25,44,48,54],[22,41,46,53],[21,40,46,51]],
    entrances:[[38,57,63,69],[35,54,60,66],[34,53,59,65],[33,52,58,64]],
    ruins:[[38,57,62,65],[34,53,58,62],[31,50,55,58],[33,52,57,61]],
    descent:[[26,45,50,53],[24,43,48,51],[22,41,46,49],[21,40,45,48]]
  };
  const cityScore={
    city:[[43,59,62,67],[48,60,64,67],[45,57,60,64],[50,57,62,66]],
    tavern:[[48,60,64,67],[43,59,62,67],[45,60,64,69],[41,57,60,65]],
    forge:[[38,50,57,62],[36,48,55,60],[41,53,60,65],[38,50,57,62]],
    shadow:[[35,54,59,62],[33,52,57,60],[31,50,55,58],[34,53,58,61]],
    pit:[[38,50,57,62],[41,53,60,65],[36,48,55,60],[33,45,52,57]]
  };
  function scoreCity(setting,time){
    const cells=cityScore[setting],i=surfacePulse%6,cell=cells[Math.floor(surfacePulse/6)%cells.length],beat=setting==='pit'?.22:setting==='tavern'?.32:setting==='shadow'?.49:.38;
    if(i===0||i===3)note(cell[0]+(i===3?7:0),time,beat*2.4,.055,'triangle');
    if(i===1||i===4)note(cell[1+(i===4?1:0)],time,beat*1.4,.043,'sine');
    if(i===2||i===5)note(cell[3],time,beat*.9,.035,'sine');
    if(setting==='forge'||setting==='pit')if(i%3===0)note(cell[0]-12,time,.13,.026,'triangle');
    surfacePulse++;return beat;
  }
  let previousSetting='',surfacePulse=0;
  function scoreSurface(setting,time){
    const cells=surfaceScore[setting],i=surfacePulse%4,cell=cells[Math.floor(surfacePulse/4)%cells.length];
    const beat=setting==='collapse'?.30:setting==='descent'?.65:setting==='midnight'?.72:.58;
    if(i===0){note(cell[0],time,beat*3.8,.075,'sine');note(cell[1],time,beat*3.1,.035,'triangle')}
    if(i===2)note(cell[2],time,beat*1.7,.042,'sine');
    if(i===3&&setting!=='collapse')note(cell[3],time,beat*.9,.028,'sine');
    if(setting==='collapse'){note(cell[0]+12,time,.19,.055,'triangle');if(i===1||i===3)note(cell[1],time,.16,.026,'triangle')}
    surfacePulse++;return beat;
  }
  function schedule(){
    if(ctx.state!=='running'||!bus)return;
    next=Math.max(next,ctx.currentTime+.012);
    while(next<ctx.currentTime+.18){
      const setting=scene(),hall=setting==='hall',fight=setting==='fight';
      if(setting!==previousSetting){previousSetting=setting;surfacePulse=0;}
      if(cityScore[setting]){next+=scoreCity(setting,next);continue;}
      if(setting==='descent'){const cell=descentMusicCell(surfacePulse++);for(const [pitch,length,volume,type,offset] of cell.notes)note(pitch,next+offset,length,volume,type);next+=cell.beat;continue;}
      if(surfaceScore[setting]){next+=scoreSurface(setting,next);continue;}
      const beat=hall?.32:fight?.224:.268;
      const [bass,chord,melody]=bars[Math.floor(pulse/6)],i=pulse%6;
      if(i===0||i===3)note(i===0?bass:bass+7,next,beat*(hall?3:2),.065,'triangle');
      if(i===1||i===4||(!hall&&i===5)){
        note(chord[i===1?0:i===4?1:2],next,beat*1.25,.042,'triangle');
      }
      for(const [on,pitch,length] of melody)if(i===on){
        note(pitch,next,beat*length+.13,.115,'sine');
        note(pitch,next,.11,.033,'sine',3);
        if(hall||pulse%12===0)note(pitch+12,next+.014,.34,.023,'sine');
      }
      if(fight&&i%3===2)note(bass+12,next,.085,.045,'triangle');
      pulse=(pulse+1)%(bars.length*6);next+=beat;
    }
  }
  function stop(){
    clearInterval(timer);timer=null;
    if(bus){const old=bus;bus=null;old.gain.setTargetAtTime(0,ctx.currentTime,.014);setTimeout(()=>old.disconnect(),100)}
  }
  function play(){
    if(!activated||!music.checked||document.hidden||timer!==null)return;
    try{
      ctx=context();if(!ctx)return;
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
      bus=ctx.createGain();bus.gain.value=.26;bus.connect(ctx.destination);
      next=ctx.currentTime+.05;schedule();timer=setInterval(schedule,60);
    }catch{stop()}
  }
  function gesture(){
    activated=true;
    if(effects.checked&&!music.checked){
      try{
        const effectsContext=context();
        if(effectsContext?.state==='suspended')effectsContext.resume().catch(()=>{});
      }catch{/* Audio is optional when the browser cannot open a context. */}
      return;
    }
    if(ctx&&music.checked&&ctx.state!=='running')ctx.resume().catch(()=>{});
    play();
  }
  for(const event of ['click','touchend','keydown'])document.addEventListener(event,gesture,{capture:true,passive:true});
  music.onchange=()=>{store('dck-music',music.checked);music.checked?play():stop()};
  effects.onchange=()=>{store('dck-effects',effects.checked);setEffects(effects.checked);if(!effects.checked)stopEffects()};
  document.querySelector('#soundBtn').onclick=()=>panel.showModal();
  panel.querySelector('button').onclick=()=>panel.close();
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();stopEffects();hostVoice.stop()}else play()});
  window.addEventListener('pagehide',()=>{stop();stopEffects();hostVoice.stop()});window.addEventListener('pageshow',play);
};
