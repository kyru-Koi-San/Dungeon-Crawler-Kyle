// Use existing combat damage calculation as input, including armor and weakness.
// Do not award turns, XP, or loot here. One resolver per encounter.
export function createCounterResolver(){
 const used=new Set();
 return ({attackToken,mitigation,weaponDamage})=>{
  if(typeof attackToken!=='string'||!attackToken||!Number.isSafeInteger(weaponDamage)||weaponDamage<0)throw new TypeError('Invalid counter input');
  if(used.has(attackToken)||mitigation?.apply!==true||mitigation.counter!==true)return {apply:false,damage:0};
  used.add(attackToken);
  return {apply:true,damage:Math.floor(weaponDamage*0.75)};
 };
}
