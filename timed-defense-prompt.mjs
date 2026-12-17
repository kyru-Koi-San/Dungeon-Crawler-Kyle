import {createDefenseController} from './timed-defense-controller.mjs';
import {mountDefenseView} from './timed-defense-view.mjs';
// Resolve once; stale or detached encounters never receive a successful defense.
export function promptDefense(root,{token,mode,species,attackIndex,onPhase=()=>{},valid=()=>true}){
 return new Promise(resolve=>{
  const controller=createDefenseController();
  controller.start({token,mode,species,attackIndex});
  let dispose,watch,done=false;
  const finish=result=>{
   if(done)return;
   done=true;clearInterval(watch);
   const accepted=valid()&&root.isConnected?result:null;
   dispose?.();resolve(accepted);
  };
  dispose=mountDefenseView(root,controller,{onResult:finish,onPhase});
  watch=setInterval(()=>{if(!valid()||!root.isConnected)finish(null)},50);
 });
}

// Choose before the attack clock starts; leaving the encounter cancels the choice.
export function chooseDefense(root,valid=()=>true){
 return new Promise(resolve=>{
  const doc=root.ownerDocument;let done=false,watch,deadline;
  const label=doc.createElement('p');label.textContent='Choose your defense';root.replaceChildren(label);
  function finish(mode){if(done)return;done=true;clearInterval(watch);clearTimeout(deadline);doc.removeEventListener('visibilitychange',visibility);root.replaceChildren();resolve(valid()&&root.isConnected&&!doc.hidden?mode:null)}
  function visibility(){if(doc.hidden)finish(null)}
  for(const [mode,title] of [['dodge','Dodge · wider window'],['parry','Parry · precise timing'],['skip','Take the hit']]){const button=doc.createElement('button');button.type='button';button.textContent=title;button.onclick=()=>finish(mode);root.append(button)}
  const endsAt=performance.now()+10000;
  const countdown=doc.createElement('p');countdown.textContent='Choose within 10 seconds';root.append(countdown);
  const meter=doc.createElement('progress');meter.max=10000;meter.value=10000;meter.setAttribute('aria-label','Defense selection time remaining');root.append(meter);
  deadline=setTimeout(()=>finish('skip'),10000);
  doc.addEventListener('visibilitychange',visibility);watch=setInterval(()=>{if(!valid()||!root.isConnected){finish(null);return}const remaining=Math.max(0,endsAt-performance.now());meter.value=remaining;const message='Choose within '+Math.ceil(remaining/1000)+' seconds';if(countdown.textContent!==message)countdown.textContent=message;if(remaining===0)finish('skip')},50);
 });
}
