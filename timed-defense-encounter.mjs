import {createDefenseDamageResolver} from './timed-defense-damage.mjs';
// Initial rollout excludes special attacks, groups and multiplayer.
const supported=new Set(['QUICK BITE','SCRATCH','LUNGING BITE','MANDIBLE SNAP','SCUTTLE STRIKE','HEAVY SWING','CLUB SWING','HOOF KICK','SHELL RAM','BODY CHARGE']);
export function canTimeDefense({multiplayer=false,guardian=false,reinforcements=0,intent,guard=false}){
 return !multiplayer&&!guardian&&reinforcements===0&&!guard&&supported.has(intent);
}
export function createEncounterDefense(){
 const resolve=createDefenseDamageResolver();
 return ({context,attackToken,defense,directDamage})=>resolve({attackToken,defense:canTimeDefense(context)?defense:null,directDamage});
}
