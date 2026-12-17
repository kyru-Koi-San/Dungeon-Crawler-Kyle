// Proposed tuning values; not wired to encounter species IDs yet.
const profiles=Object.freeze({
 rat:Object.freeze([420,520]),
 goblin:Object.freeze([650,950]),
 grub:Object.freeze([900,1100]),
 dingo:Object.freeze([450,600]),
 'stone-guardian':Object.freeze([1100,1450]),
 boss:Object.freeze([650,1000,1400]),
 default:Object.freeze([600])
});
export function defensePattern(species,attackIndex=0){
 if(!Number.isSafeInteger(attackIndex)||attackIndex<0)throw new TypeError('Invalid attack index');
 const key=typeof species==='string'?species.trim().toLowerCase():'default';
 const values=Object.hasOwn(profiles,key)?profiles[key]:profiles.default;
 return Object.freeze({windupMs:values[attackIndex%values.length],dodgeMs:300,parryMs:150});
}
