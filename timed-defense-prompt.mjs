import {createDefenseController} from './timed-defense-controller.mjs';
import {mountDefenseView} from './timed-defense-view.mjs';
// Resolve once; stale or detached encounters never receive a successful defense.
export function promptDefense(root,{token,mode,species,attackIndex,valid=()=>true}){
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
  dispose=mountDefenseView(root,controller,{onResult:finish});
  watch=setInterval(()=>{if(!valid()||!root.isConnected)finish(null)},50);
 });
}
