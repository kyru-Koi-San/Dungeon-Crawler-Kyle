import {beginDefense,resolveDefense} from './timed-defense.mjs';
import {defensePattern} from './timed-defense-patterns.mjs';
// Caller supplies a monotonic clock and unique encounter/attack token.
export function createDefenseController(clock=()=>performance.now()){
 let active=null, startedAt=0;
 return {
  start({token,mode,species,attackIndex=0,windupMs}){
   if(active&&!active.resolved) throw new Error('Defense already active');
   const profile=defensePattern(species,attackIndex);
   windupMs=windupMs??profile.windupMs;
   if(!Number.isFinite(windupMs)||windupMs<0) throw new TypeError('Invalid windup');
   startedAt=clock();
   const opensAt=startedAt+windupMs;
   active=beginDefense({token,mode,opensAt,closesAt:opensAt+(mode==='parry'?profile.parryMs:profile.dodgeMs)});
   return active;
  },
  snapshot(){
   if(!active)return null;
   const now=clock();
   return {...active,progress:Math.max(0,Math.min(1,(now-startedAt)/(active.closesAt-startedAt))),phase:active.resolved?'resolved':now<active.opensAt?'windup':now<=active.closesAt?'ready':'expired'};
  },
  respond(token){const result=resolveDefense(active,{token,now:clock()});active=result.window;return result;},
  cancel(token){const result=resolveDefense(active,{token,now:clock(),cancel:true});active=result.window;return result;},
  expire(){if(!active||active.resolved||clock()<=active.closesAt)return null;const result=resolveDefense(active,{token:active.token,now:clock()});active=result.window;return result;}
 };
}
