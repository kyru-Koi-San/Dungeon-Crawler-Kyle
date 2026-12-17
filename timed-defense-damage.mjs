// Does not modify HP, ailments, XP, or turn state. Encounter adapter owns those.
export function createDefenseDamageResolver(){
 const consumed=new Set();
 return function resolve({attackToken,defense,directDamage,damaging=true}){
  if(typeof attackToken!=='string'||!attackToken||!Number.isFinite(directDamage)||directDamage<0)throw new TypeError('Invalid attack');
  if(consumed.has(attackToken))return {apply:false,damage:0,counter:false};
  consumed.add(attackToken);
  const valid=defense?.window?.token===attackToken&&defense.window.resolved===true;
  const avoided=damaging&&directDamage>0&&valid&&['dodge','parry'].includes(defense.outcome)&&defense.window.mode===defense.outcome;
  return {apply:true,damage:avoided?0:directDamage,counter:!!(avoided&&defense.outcome==='parry')};
 };
}
