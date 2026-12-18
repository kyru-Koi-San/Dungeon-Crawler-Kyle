// Standalone view; encounter integration intentionally deferred.
export function mountDefenseView(root,controller,{onResult=()=>{},onPhase=()=>{}}={}){
 root.classList.add('timed-defense');
 const doc=root.ownerDocument;
 const status=doc.createElement('p');status.setAttribute('role','status');
 const meter=doc.createElement('progress');meter.max=1;meter.setAttribute('aria-label','Enemy attack wind-up');
 const button=doc.createElement('button');button.type='button';
 root.replaceChildren(status,meter,button);
 let frame=0,disposed=false,lastPhase='',token=null;
 function finish(result){if(result&&result.outcome!=='ignored'){status.textContent=({dodge:'Dodged!',parry:'Parried!',early:'Too early',late:'Too late',cancelled:'Cancelled'})[result.outcome];button.disabled=true;root.dataset.defensePhase=result.outcome;onPhase(result.outcome);onResult(result)}}
 function tick(){
  if(disposed)return;
  const s=controller.snapshot();
  if(s&&!s.resolved){
   if(token!==s.token){lastPhase='';token=s.token;}
   button.disabled=false;button.textContent=s.mode==='parry'?'Parry':'Dodge';
   if(s.phase!==lastPhase){status.textContent=s.phase==='ready'?'NOW!':s.phase==='windup'?'Enemy winding up…':'Too late';lastPhase=s.phase;onPhase(s.phase);}
   meter.value=s.progress;
   root.dataset.defensePhase=s.phase;
   if(s.phase==='expired')finish(controller.expire());
  }else button.disabled=true;
  if(!disposed)frame=requestAnimationFrame(tick);
 }
 button.addEventListener('click',()=>finish(controller.respond(token)));
 function cancel(){if(token!==null)finish(controller.cancel(token));}
 function visibility(){if(doc.hidden)cancel();}
 doc.addEventListener('visibilitychange',visibility);
 tick();
 return ()=>{disposed=true;cancelAnimationFrame(frame);doc.removeEventListener('visibilitychange',visibility);cancel();root.replaceChildren();root.classList.remove('timed-defense');delete root.dataset.defensePhase;};
}
