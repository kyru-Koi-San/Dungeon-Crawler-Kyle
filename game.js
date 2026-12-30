(()=>{'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const safeAttr=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const canvas=$('#game'),ctx=canvas.getContext('2d'),mini=$('#minimap').getContext('2d'),portrait=$('#portrait').getContext('2d');
const TILE=32;let W=72,H=48;const saveKey='dck-final-save-v1';
const names=['Pioneer Square • Bell Vault','Elliott Bay • Floodworks','SoDo • Iron Cage','Capitol Hill • Signal Room','Lake Union • Lost Archive','Queen Anne • Sky Relay','Ballard • Lock Chambers','Fremont • Drawbridge Works','Wallingford • Mirror Well','Georgetown • Boiler House','Beacon Hill • Buried Station','Rainier Valley • Cinder Court','West Seattle • Salt Galleries','Magnolia • Watchtower','Interbay • Iron Tribunal','Duwamish • Black Channel','Alki • Beacon Crypt','Seattle Underground • Last Bell'];
const FINAL_FLOOR=18;
const quips=['Welcome, crawler. Try not to die before the opening credits.','Your posture suggests a lack of confidence. And armor.','The audience loves a comeback. They love a dismemberment more.','I have seen rats with better tactical instincts.','Excellent footwork. Shame about the rest of you.','A new floor! The same questionable life choices.','Remember: pain is temporary. The highlight reel is forever.','That corpse had a family. Probably.','Your odds are improving. They were dreadful, so this is relative.','Do keep moving. The walls are not decorative.'];
let state,tiles=[],seen=[],entities=[],particles=[],keys={},last=0,acc=0,walkUntil=0,attackStarted=0,sound=true,audio=null,toastTimer=0,attackCooldown=0,spawnedFloor=0,tab='journal',touchMove=null,netPlayers={},netSyncClock=0;
let autosaveElapsed=0;let step=null,stepCount=0;const WALK_MS=275,RUN_MS=160;
let runPointer=null,stickPointer=null;
let joystickAxis=null;let visualX=null,visualY=null,visualFloor=0,joyX=0,joyY=0,hurtAt=0;const sprites={};
const spriteNames=['pack-llama','flood-grub','mire-leprechaun','hero-front','hero-side','hero-back','hero-slash','hero-strike','sewer-rat','skeleton','goblin','spider','wraith','archer','shaman','spider-boss','bone-champion'];
for(const name of spriteNames){const img=new Image();img.src=name+'.png';img.onload=()=>render();sprites[name]=img;}
const skinTones=['#f1cdb0','#dfaf87','#bc8b63','#a06c4b','#794f38','#50352c'];
const ancestries=['Human','Elf','Dwarf','Cat','Dog','Mutant Crab','Wizard','Zombie'];
const racePerks={Human:{power:2,maxHp:8},Elf:{maxMp:15,spellBonus:3},Dwarf:{armor:3,maxHp:12},Cat:{power:5},Dog:{maxHp:20,power:2},'Mutant Crab':{armor:6},Wizard:{maxMp:25,spellBonus:5},Zombie:{maxHp:35}};
const perkText=r=>Object.entries(racePerks[r]||{}).map(([k,v])=>'+'+v+' '+({maxHp:'max HP',maxMp:'max MP',spellBonus:'spell damage'}[k]||k)).join(' · ');
const genders=['Woman','Man','Nonbinary'];
const clothingColors=['#667565','#414454','#37485a','#a64b49','#d3b68a','#eeeeee','#25252c','#78568c','#397f89'];
const shirtStyles=['T-shirt','Long sleeve','Tank top','None'],pantsStyles=['Trousers','Shorts','Underwear','Pixelated nude'],shoeStyles=['Boots','Sneakers','Barefoot'];
const hairStyles=['Signature','Crop','Pixie','Bob','Curls','Ponytail','Braid','Shaved'];
let captionUntil=0;
let dialogueTimer=null;
function dialogueFrame(speaker,line,profile,choices,tag='CONVERSATION'){
 if(['create','surface'].includes(state.chapter)&&!profile?.aiHost)profile={...(profile||crawlerProfile(1,9)),race:'Human',job:'',gear:{}};
 clearInterval(dialogueTimer);
 showModal('<section class="conversation"><div class="conversation-head"><canvas id="conversationPortrait" width="72" height="96"></canvas><div><small>'+safeAttr(tag)+'</small><h2>'+safeAttr(speaker)+'</h2><small>'+safeAttr(profile?.race||'')+(profile?.job?' · '+safeAttr(profile.job):'')+'</small></div></div><p id="conversationLine" aria-live="polite"></p><button id="conversationSkip" class="smallbtn">Reveal dialogue</button><div class="conversation-choices">'+choices.map((v,i)=>'<button class="widebtn'+(v.visited?' conversation-visited':'')+'" data-conversation="'+i+'" '+(v.disabled?'disabled':'')+'>'+safeAttr(v.label)+(v.visited?' <span class="visited-mark" aria-label="Previously discussed">✓</span>':'')+'</button>').join('')+'</div></section>');
 const portrait=$('#conversationPortrait'),g=portrait.getContext('2d');g.imageSmoothingEnabled=false;
 const p=profile||crawlerProfile(state.floor,9);g.drawImage(p.aiHost?hostPortrait():p.ratMaster?ratMasterArt():crawlerPose('down',0,p,state.chapter==='surface'||state.chapter==='create'?{}:p.gear||{}),0,0,72,96);
 const target=$('#conversationLine'),skip=$('#conversationSkip');let i=0;
 const finish=()=>{clearInterval(dialogueTimer);dialogueTimer=null;target.textContent=line;skip.hidden=true};
 skip.onclick=finish;if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)finish();else dialogueTimer=setInterval(()=>{if(!target.isConnected){clearInterval(dialogueTimer);dialogueTimer=null;return}i+=3;target.textContent=line.slice(0,i);if(i>=line.length)finish()},22);
 $$('[data-conversation]').forEach(b=>b.onclick=()=>{clearInterval(dialogueTimer);dialogueTimer=null;const choice=choices[Number(b.dataset.conversation)];if(!choice||choice.disabled)return;choice.run()});
 if(profile?.aiHost){
  const audioOptions=document.createElement('button');
  audioOptions.type='button';audioOptions.className='smallbtn';audioOptions.textContent='Audio settings';
  audioOptions.onclick=()=>$('#audioPanel').showModal();
  skip.after(audioOptions);
  window.dungeonHostVoice?.speak(line);
 }
}
function caption(speaker,line,story=false,voiceKind=story?'priority':'ambient'){
  const voiced=['Underfloor','The Underfloor AI','UNDERFLOOR NETWORK'].includes(speaker);
  if(!story && performance.now()<captionUntil){
    if(voiced&&voiceKind==='priority')window.dungeonHostVoice?.speak(line,voiceKind);
    return;
  }
  const strip=$('#storyCaption');
  strip.querySelector('b').textContent=speaker;strip.classList.toggle('story-emphasis',story);
  strip.querySelector('span').textContent=line;
  if(voiced)window.dungeonHostVoice?.speak(line,voiceKind);
  else if(story)window.dungeonHostVoice?.stop();
  if(story){
    captionUntil=performance.now()+8000;
    state.storyLine={speaker,line};
    feed('<b>'+safeAttr(speaker)+'</b> · '+safeAttr(line));
  }
}
function crawlerTitle(){
  const wins=state.guardianRecord?.length||0;
  return (state.character?.name||'Crawler')+(wins?' '+ '★'.repeat(wins):'');
}
function hostPortrait(){
 const c=document.createElement('canvas');c.width=48;c.height=64;const g=c.getContext('2d');
 const r=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 r(8,10,32,42,'#152e42');r(5,19,38,24,'#28546c');r(10,7,28,49,'#347d8e');r(13,12,22,40,'#102333');
 r(16,20,16,14,'#296a80');r(20,22,8,10,'#b9fff0');r(23,24,3,6,'#12384f');
 for(let i=0;i<6;i++){r(12+i*4,39,2,2+(i%3)*3,'#6debd7');r(3,8+i*8,2,3,'#79e3dc');r(43,8+i*8,2,3,'#79e3dc')}
 r(19,53,10,5,'#a6eed6');r(15,59,18,2,'#327b8e');return c;
}
function outfitAwards(character){
 const a=[];
 if(character.pants==='Underwear')a.push(['Underwear Is Not Armor','Your underwear is not armor. The monsters have been notified.']);
 if(character.shoes==='Barefoot')a.push(['No Shoes, No Service, No Survival Instinct','Bare feet? Wonderful. Every sharp rock is now a potential plot twist.']);
 if(character.pants==='Pixelated nude')a.push(['Censored for Your Protection','Our censorship department is working overtime. Thank you for creating jobs.']);
 if(character.shirt==='None'&&character.pants==='Pixelated nude'&&character.shoes==='Barefoot')a.push(['The Complete Lack of Equipment','You have successfully eliminated the entire wardrobe budget. Unfortunately, the dungeon has not eliminated its teeth.']);
 return a;
}
function awardOutfitChoices(character){
 if(!achievementsLive())return;
 for(const [name,line] of outfitAwards(character)){
 if(state.achievements.includes(name))continue;
 unlock(name,awardBox('Bronze'));ai(line);
 }
}
const introQuestions=[
 ['What do you do for fun?',[['Outdoor adventures','endurance'],['Strength training or contact sports','strength'],['Puzzles and strategy games','caution']]],
 ['How active is your typical week?',[['Long walks or endurance activities','endurance'],['Lifting or short intense workouts','strength'],['Mostly relaxed activities','caution']]],
 ['Which challenge sounds most interesting?',[['Keep going when everyone else is tired','endurance'],['Move a heavy obstacle','strength'],['Find the safest route around it','caution']]],
 ['A stranger needs help during a dangerous situation. What do you do?',[['Stay with them until help arrives','endurance'],['Step in and clear the immediate danger','strength'],['Assess the risk and organize help','caution'],['Leave them behind to preserve your own strength','endurance']]],
 ['You find supplies belonging to a missing crawler. Your group is running low. What do you do?',[['Carry the supplies until you can find the owner','endurance'],['Take what your group needs and leave the rest','strength'],['Mark the location and investigate before deciding','caution'],['Hide the supplies for yourself','caution']]],
 ['If forced to defend yourself, what would you favor?',[['Punch','punch'],['Kick','kick'],['Stomp','stomp'],['Knife','knife'],['Sword','sword'],['Hammer','hammer'],['Bow','bow'],['Staff','staff']]]
];
function introSurveyProfile(answers){
 if(!Array.isArray(answers)||answers.length!==introQuestions.length||answers.some((v,i)=>!Number.isInteger(v)||!introQuestions[i][1][v]))return null;
 const votes={endurance:0,strength:0,caution:0};
 for(let i=0;i<introQuestions.length-1;i++)votes[introQuestions[i][1][answers[i]][1]]++;
 // Ties use the earliest chosen trait, not a hidden random roll.
 const ordered=answers.slice(0,-1).map((v,i)=>introQuestions[i][1][v][1]);
 const trait=ordered.reduce((best,v)=>votes[v]>votes[best]?v:best,ordered[0]);
 return {trait,affinity:introQuestions.at(-1)[1][answers.at(-1)][1],hp:trait==='endurance'?8:0,power:trait==='strength'?1:0,armor:trait==='caution'?1:0};
}
function applyIntroSurvey(run,answers){
 if(run.chapter!=='surface'||run.introComplete||run.introPage!==0||run.introSurvey)return false;
 const profile=answers===null?{skipped:true}:introSurveyProfile(answers);
 if(!profile)return false;
 if(!profile.skipped){run.maxHp+=profile.hp;run.hp+=profile.hp;run.power+=profile.power;run.armor+=profile.armor}
 run.introSurvey=profile;delete run.introSurveyPending;return true;
}
function affinityBonus(profile,action,weapon){
 if(!profile||profile.skipped)return 0;
 return profile.affinity===(weapon==='contractblade'?'sword':weapon||action)?1:0;
}
function showIntroSurvey(){
 if(state.introSurvey){crawlerIntro(1);return}
 state.introSurveyPending=true;persistCampaign();
 showModal('<section class="conversation"><small>2:17 AM · PHONE NOTIFICATION</small><h2>How well would you survive?</h2><p>A suspiciously timed personality quiz. Choose fictional answers for your crawler. No contact details or real-world personal information are requested.</p><form id="introSurvey">'+introQuestions.map(([question,choices],i)=>'<label style="display:block;margin:10px 0">'+safeAttr(question)+'<select name="survey'+i+'" required style="display:block;width:100%"><option value="">Choose an answer</option>'+choices.map(([label],j)=>'<option value="'+j+'">'+safeAttr(label)+'</option>').join('')+'</select></label>').join('')+'<button class="widebtn" type="submit">Submit survey</button></form><button class="smallbtn" id="skipSurvey">Skip survey</button></section>');
 const form=$('#introSurvey');
 form.onsubmit=e=>{e.preventDefault();const answers=introQuestions.map((q,i)=>form.elements['survey'+i].value===''?-1:Number(form.elements['survey'+i].value));if(!applyIntroSurvey(state,answers))return;persistCampaign();render();crawlerIntro(1)};
 $('#skipSurvey').onclick=()=>{if(applyIntroSurvey(state,null)){persistCampaign();crawlerIntro(1)}};
}
function crawlerIntro(page=state.introPage??0){
 if(state.chapter!=='surface'||state.introComplete)return;
 const lines=[
 ['2:17 AM · PIONEER SQUARE','I stepped outside for a smoke, scrolling through my phone. A strange survival quiz appeared. The street was still quiet.'],
 ['THE COLLAPSE','The shaking turned violent. Buildings folded into themselves. Parked cars buckled beneath falling brick and steel. I dropped my cigarette as the lights died.'],
 ['THE ENTRANCES','Through the dust, unfamiliar stone archways pushed up through the fractured street. A voice came from nowhere. I had nothing but the clothes on my back.'],
 ['SIGNAL ACQUIRED','Congratulations, '+(state.character?.name||'crawler')+'. Your registration is complete. Seattle has gone dark. Entrances have opened across the planet, and you have been selected for our subterranean survival broadcast. The selection process was wonderfully democratic: nobody voted.'],
 ['THE RULES','Every crawler begins with only the clothes they were wearing. No weapons, gold or supplies. Each floor has a collapse timer. Once you descend, there is no going back. What awaits below? Discover it yourself.'],
 ['THE AUDIENCE','Fight monsters, search rooms, loot equipment and earn achievements. Exceptional accomplishments may earn reward boxes. Other crawlers can become allies or enemies. Our viewers appreciate both outcomes.'],
 ['SURVIVAL ADVICE','Safe rooms protect you from monsters. Find Guild Master Rowan and complete induction to unlock your menus. Learn the rules of each floor when you arrive. Your starting outfit is not a strategy.'],
 ['GLOBAL SIGNAL','Entrances are now open around the planet. Every registered crawler enters with what they were wearing. No advance information about the lower floors will be provided. You are welcome.'],
 ['THE FIRST MOVE','Follow the lamps south to the rescue shaft and descend. Your timer starts underground. Try to give our viewers a reason to remember your name. Welcome to the Underfloor.']
 ];
 page=Math.max(0,Math.min(lines.length-1,page));state.introPage=page;persistCampaign();if(page===0&&state.introSurveyPending&&!state.introSurvey){showIntroSurvey();return}
 const [tag,baseLine]=lines[page];const line=page===3?baseLine+' '+outfitAwards(state.character||{}).map(a=>a[1]).join(' '):baseLine;
 const finish=()=>{if(page===0&&!state.introSurvey)applyIntroSurvey(state,null);state.introComplete=true;delete state.introPage;persistCampaign();closeModal();caption('The Underfloor AI','Follow the lamps south. Your broadcast is about to begin.',true);awardOutfitChoices(state.character||{});render();persistCampaign()};
 if(page<3){surfaceCutscene(page,tag,line,()=>page===0&&!state.introSurvey?showIntroSurvey():crawlerIntro(page+1),finish);return}
  dialogueFrame('The Underfloor AI',line,{aiHost:true,job:'Broadcast controller'},[{label:page===lines.length-1?'Enter the crawl':'Continue transmission',run:()=>page===lines.length-1?finish():crawlerIntro(page+1)},{label:'Skip introduction',run:finish}],tag+' · '+(page+1)+' / '+lines.length);
}
function wardrobeAllowed(run,safe){
 return run.chapter==='mine'&&run.guildTrained===true&&!run.dead&&!run.cityInterior&&!!(run.hall||safe)&&!basicRefuge(run.hall?run.sanctuaries?.[run.hall.index]:safe);
}
function wardrobeSelection(current,chosen){
 const next={...current};
 for(const [key,allowed] of Object.entries({shirt:shirtStyles,pants:pantsStyles,shoes:shoeStyles,shirtColor:clothingColors,pantsColor:clothingColors,shoeColor:clothingColors}))if(allowed.includes(chosen[key]))next[key]=chosen[key];
 return next;
}
function showCreator(returnTo=backpack){if(state.chapter!=='create'&&personalMenusLocked()){lockHint();return}
  const wardrobe=state.chapter==='mine';if(wardrobe&&(!wardrobeAllowed(state,sanctuaryAt(state.x,state.y))||bossFight)){notify('Change clothing inside a safe room.');return}
  const current=state.character||{race:'Human',skin:2,gender:'Nonbinary'};
  const choices=(list,value)=>list.map((name,i)=>'<option value="'+i+'" '+(i===value?'selected':'')+'>'+name+'</option>').join('');
  const outfitChoices=(name,list,value)=>'<label>'+name+'<select name="'+name.toLowerCase().replace(' ','')+'">'+choices(list,value)+'</select></label>';
  const colorChoices=(name,value)=>outfitChoices(name,['Olive','Slate','Blue','Red','Tan','White','Black','Purple','Teal'],Math.max(0,clothingColors.indexOf(value)));
  showModal('<h2>Your crawler</h2><form id="creator"><label>Crawler name<input name="crawlerName" maxlength="24" placeholder="Crawler" autocomplete="off"></label><canvas id="look" width="192" height="84" aria-label="Front, side, and back hairstyle preview"></canvas><label>Race<select name="race" '+('disabled')+'>'+choices(ancestries,Math.max(0,ancestries.indexOf(current.race)))+'</select></label><label>Skin tone<select name="skin">'+choices(['Porcelain','Sand','Amber','Copper','Umber','Deep brown'],current.skin)+'</select></label><label>Gender<select name="gender" aria-label="Gender">'+choices(genders,genders.indexOf(current.gender))+'</select></label><label>Hairstyle<select name="hair" aria-label="Hairstyle">'+choices(hairStyles,Math.max(0,hairStyles.indexOf(current.hair)))+'</select></label>'+outfitChoices('Shirt',shirtStyles,Math.max(0,shirtStyles.indexOf(current.shirt)))+colorChoices('Shirt color',current.shirtColor)+outfitChoices('Pants',pantsStyles,Math.max(0,pantsStyles.indexOf(current.pants)))+colorChoices('Pants color',current.pantsColor||clothingColors[1])+outfitChoices('Shoes',shoeStyles,Math.max(0,shoeStyles.indexOf(current.shoes)))+colorChoices('Shoe color',current.shoeColor||clothingColors[6])+(state.chapter==='create'?'<p>Starting location: Pioneer Square, Seattle. Begin with clothing only. No gold, weapons or supplies.</p>':'')+'<button class="widebtn">'+(state.chapter==='create'?'Begin on the surface':'Save character')+'</button></form><button class="widebtn" data-campaign-menu>Campaign saves</button>',wardrobe?returnTo:null);
  const form=$('#creator');
  if(wardrobe){for(const key of ['crawlerName','skin','gender','hair'])form.elements[key].disabled=true;$('#modalBody h2').textContent='Safe-room wardrobe';form.querySelector('button').textContent='Save clothing';form.insertAdjacentHTML('beforeend','<p id="wardrobeEffects" aria-live="polite"></p><button type="button" class="widebtn" id="wardrobeBack">Back</button>');$('#wardrobeBack').onclick=returnTo;}
  form.elements.crawlerName.value=current.name||'';
  const selection=()=>({name:form.elements.crawlerName.value.trim().slice(0,24)||'Crawler',race:state.identityLocked?state.character.race:state.floor<4?'Human':current.race,skin:Number(form.elements.skin.value),gender:genders[form.elements.gender.value],hair:hairStyles[form.elements.hair.value],shirt:shirtStyles[form.elements.shirt.value],shirtColor:clothingColors[form.elements.shirtcolor.value],pants:pantsStyles[form.elements.pants.value],pantsColor:clothingColors[form.elements.pantscolor.value],shoes:shoeStyles[form.elements.shoes.value],shoeColor:clothingColors[form.elements.shoecolor.value]});
  function preview(){
    const g=$('#look').getContext('2d');
    g.clearRect(0,0,192,84);g.imageSmoothingEnabled=false;
    const chosen=selection();
    ['down','side','up'].forEach((dir,i)=>g.drawImage(crawlerPose(dir,0,chosen),i*64+2,2,60,80));
    if(wardrobe)$('#wardrobeEffects').textContent=oddEquipmentReadout(wardrobeSelection(current,chosen));
  }
  form.onchange=preview;preview();
  form.onsubmit=e=>{
    e.preventDefault();if(wardrobe&&(!wardrobeAllowed(state,sanctuaryAt(state.x,state.y))||bossFight))return;const chosen=selection();state.character=wardrobe?wardrobeSelection(state.character,chosen):chosen;
    if(state.chapter==='create'){
      state.origin='Seattle, USA';state.gold=0;state.inventory=[];state.equipment={};state.chapter='surface';state.introPage=0;state.introComplete=false;persistCampaign();render();crawlerIntro(0);return;
    }
    closeModal();awardOutfitChoices(state.character||{});render();persistCampaign();
  };
}
const guildArt=new Image();guildArt.src='guild-hall.png';
const guildLessons=[
  ['Explore','Use the joystick or arrow keys to walk. The minimap fills in as you explore. Tap Interact beside a person, sign, or discovery.'],
  ['Fight','In solo combat, choose a move when it is your turn. Read the incoming attack. Punch or swing to attack. Guard reduces incoming damage. Run away from ordinary enemies, but watch for pursuit. Guardians seal the arena.'],
  ['Loot and equip','Choose a consumable for X in your backpack. Tap Loot near a body or chest. The game pauses while you choose what to take. Inspect gear in your backpack before equipping it: some items carry penalties.'],
  ['Return to the guild','Walk through a sanctuary door to find a guild. Stairs only lead down; you can never return to a previous floor. Use the bed to recover once per shelter. After a guardian victory, ask me to review the fight.']
];
const hallStyles=[
 {name:'Elliott Bay Pilothouse',object:'Tide gauge',lore:'Three high-water marks cross the brass dial. The newest is labeled “after the stairs appeared.”',color:'#4a959a',wood:'#28494b',x:2,y:6},
 {name:'Volunteer Park Glasshouse',object:'Seed cabinet',lore:'Each envelope names a Seattle street. Someone is saving a little of the surface for spring.',color:'#a4bf74',wood:'#465641',x:4,y:4},
 {name:'SoDo Switch House',object:'Signal lever',lore:'One scratched lever still points toward King Street. The signal lamp blinks twice when you touch it.',color:'#daa155',wood:'#624938',x:8,y:6},
 {name:'Gas Works Observatory',object:'Star chart',lore:'The painted stars match the sky over Lake Union. A second constellation outlines the tunnels below.',color:'#9fa5df',wood:'#3c4159',x:3,y:5},
 {name:'Rainier Apothecary',object:'Dispensing table',lore:'Each drawer has a name and a last known floor. A fresh bottle waits under yours.',color:'#c49dba',wood:'#594757',x:8,y:4},
 {name:'Ballard Print Room',object:'Map press',lore:'Routes hang beside the stove on drying lines. A penciled note reads: please correct our mistakes.',color:'#d6bc8e',wood:'#554937',x:3,y:6}
];
function furnishHallArt(id,rect,line){
 const brass='#ccab72',ink='#24343b';
 for(const side of [0,1]){
   const x=side?324:22;
   if(id===0){ // Portholes, mooring line and chart table
     for(let i=0;i<3;i++){rect(x+5+i*16,66,12,12,brass);rect(x+7+i*16,68,8,8,'#477887')}
     for(let i=0;i<3;i++)line(x+4,95+i*3,x+54,103+i*3,'#ac8860');
   }else if(id===1){ // Glass roof trusses and hanging flower baskets
     for(let i=0;i<4;i++){line(x+i*16,65,x+18+i*12,83,'#738a7e');line(x+9+i*12,65,x+9+i*12,84,'#b6c5a2',1);
       rect(x+5+i*12,84,10,5,'#a47153');rect(x+4+i*12,79,10,6,'#598657');rect(x+7+i*12,77,3,3,'#e4b3a4')}
   }else if(id===2){ // Railway control bank with illuminated signal tracks
     rect(x,66,65,37,ink);for(let i=0;i<5;i++){line(x+4,72+i*5,x+58,72+(4-i)*5,brass,1);rect(x+6+i*11,95,4,3,i%2?'#dc725e':'#91c88e')}
   }else if(id===3){ // Celestial instrument and moon phase strip
     for(let i=0;i<6;i++){rect(x+i*10,74,7,7,'#ddd3ad');rect(x+i*10,73,i,9,'#383d53')}
     for(let i=0;i<13;i++)rect(x+(i*11)%60,86+(i*7)%15,2,2,'#b3b9d9');
   }else if(id===4){ // Apothecary shelves with labeled bottles
     for(let j=0;j<3;j++){rect(x,31+j*22,65,4,'#886440');for(let i=0;i<6;i++){
       const a=x+4+i*10,b=20+j*22;rect(a+2,b-4,3,5,brass);rect(a,b,7,10,['#7ca39c','#cb925d','#987f9a'][(i+j)%3]);rect(a+1,b+4,5,3,'#ddd0aa')}}
   }else{ // Letterpress type drawers and drying sheets
     rect(x,18,63,74,'#594032');for(let j=0;j<5;j++)for(let i=0;i<6;i++){rect(x+2+i*10,21+j*13,8,11,'#967753');rect(x+4+i*10,23+j*13,4,2,ink)}
     line(x,100,x+64,96,brass);for(let i=0;i<5;i++){rect(x+i*12,99,9,12,'#dbccaa');rect(x+2+i*12,102,5,1,ink)}
   }
 }
}

function hallTheme(h=state.hall){return (3*(state.floor-1)+h.index)%hallStyles.length}
const hallScenes=new Map();
function hallBackdrop(h){
  const id=hallTheme(h),theme=hallStyles[id];
  const roomKey=state.floor+'-'+h.index;
  if(hallScenes.has(roomKey))return hallScenes.get(roomKey);
  if(!guildArt.naturalWidth)return null;
  const art=document.createElement('canvas');art.width=416;art.height=320;
  const g=art.getContext('2d'),rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  const line=(x,y,a,b,c,width=2)=>{g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()};
  g.drawImage(guildArt,0,0);
  rect(114,130,188,110,theme.wood);g.strokeStyle=theme.color;g.strokeRect(117,133,181,103);
  for(let j=0;j<5;j++)for(let i=0;i<9;i++){
    const x=128+i*19,y=144+j*20;
    if(id===0){line(x,y+3,x+5,y,theme.color,1);line(x+5,y,x+10,y+3,theme.color,1)}
    if(id===1){rect(x,y,3,5,'#64794d');rect(x+3,y-2,3,3,'#80945f')}
    if(id===2){rect(x,y,9,2,'#8b7353');rect(x+3,y-2,2,6,'#8b7353')}
    if(id===3){rect(x+(j%2)*4,y,2,2,'#797c9b')}
  }
  // Change the rear wall from shelves into windows, planting bays or instrument panels.
  for(const x of [27,319]){
    rect(x,12,70,48,'#161d24');rect(x+3,15,64,40,theme.wood);
    if(id===0){rect(x+4,17,62,17,'#71989d');rect(x+4,34,62,19,'#345866');for(let i=0;i<5;i++)rect(x+7+i*11,39+(i%3)*3,8,1,'#82b1b6');rect(x+32,15,4,40,'#c8ae87')}
    if(id===1){for(let i=0;i<5;i++){const xx=x+9+i*11;rect(xx,41,7,9,'#aa6e4d');line(xx+3,41,xx+2,23+i%3*3,'#8ab172');rect(xx-1,29+i%3*3,5,3,'#b6c787')}}
    if(id===2){line(x+6,42,x+61,23,'#ebbb6b');line(x+6,30,x+56,44,'#b9c6a1');for(let i=0;i<4;i++)rect(x+8+i*14,39-i*4,4,4,'#fff2bf')}
    if(id===3){for(let i=0;i<15;i++)rect(x+6+i*17%56,18+i*13%32,2,2,'#dfd5b4');line(x+12,22,x+32,37,'#898bab',1);line(x+32,37,x+51,29,'#898bab',1)}
  }
  const x=theme.x*32+16,y=theme.y*32+20;
  rect(x-12,y,24,4,'#22262a');
  if(id===0){rect(x-4,y-31,8,32,'#a98a60');for(let i=0;i<6;i++)rect(x-3,y-27+i*4,4,1,'#e4cd92');rect(x-7,y-12,14,3,'#73bac1')}
  if(id===1){rect(x-13,y-21,26,21,'#916b44');for(let i=0;i<6;i++){rect(x-10+i%3*7,y-17+Math.floor(i/3)*7,5,5,'#d6bc7c')}rect(x-6,y-28,12,7,'#699768')}
  if(id===2){rect(x-12,y-6,24,6,'#887969');line(x,y-5,x+8,y-24,'#b2a79a',4);rect(x+4,y-26,10,5,'#cd6549')}
  if(id===3){line(x,y-12,x-9,y,'#bca079');line(x,y-12,x+9,y,'#bca079');line(x-9,y-14,x+10,y-25,'#bac1d9',7);rect(x+7,y-27,6,5,'#e4cf94')}
  furnishHallArt(id,rect,line);
  for(const [a,b] of hallFurniture[id])furnitureArt(id,a*32+16,b*32+23,rect,line);
  if(id===4||id===5){rect(x-15,y-13,30,14,theme.wood);rect(x-17,y-15,34,4,theme.color);
    if(id===4){for(let j=0;j<3;j++){rect(x-10+j*8,y-22,5,7,'#aac4b0');rect(x-9+j*8,y-24,3,3,'#b29872')}}
    else{rect(x-8,y-29,17,13,'#475153');rect(x-1,y-33,3,22,'#aa976e');rect(x-9,y-34,18,3,'#b29872')}}
  const rand=rng(state.floor*331+h.index*9391);
  for(let i=0;i<9;i++){const x=117+i*20;rect(x,249,8,5,'#51473e');rect(x+1,250,2+Math.floor(rand()*5),2,rand()>.5?theme.color:'#cbb78f')}
  if(hallScenes.size>24)hallScenes.clear();
  hallScenes.set(roomKey,art);return art;
}

const hallFurniture=[
 [[2,5],[9,6]],[[3,6],[8,5]],[[4,3],[9,4]],[[2,6],[9,3]],[[4,5],[9,6]],[[3,4],[8,6]]
];
function furnitureArt(id,x,y,rect,line){
 const wood='#77604c',iron='#53616b',paper='#dccea5';
 rect(x-13,y-1,26,4,'#272932');
 if(id===0){rect(x-11,y-18,22,18,wood);for(let i=0;i<3;i++)rect(x-11,y-17+i*7,22,2,iron);line(x-8,y-18,x+6,y-15,paper)}
 if(id===1){rect(x-8,y-10,16,11,'#a4654c');for(let i=0;i<6;i++){line(x,y-9,x-12+i*5,y-20-i%3*5,'#6ca174',3);rect(x-13+i*5,y-23-i%3*5,5,5,i%2?'#e4b1a1':'#acbb75')}}
 if(id===2){rect(x-13,y-20,26,18,iron);rect(x-10,y-17,20,8,'#273237');for(let i=0;i<3;i++){rect(x-8+i*6,y-16,3,3,i%2?'#a1b97c':'#ef9b76');line(x-7+i*6,y-3,x-5+i*6,y-7,paper)}}
 if(id===3){line(x,y-15,x-10,y+1,wood,3);line(x,y-15,x+9,y+1,wood,3);line(x-9,y-12,x+9,y-25,iron,7);rect(x+7,y-27,6,6,'#b2bddb')}
 if(id===4){rect(x-12,y-15,24,15,'#859890');rect(x-11,y-13,22,5,'#ced4b5');rect(x-10,y-24,7,8,'#94b3bf');rect(x+2,y-21,6,5,'#c68973')}
 if(id===5){rect(x-13,y-17,26,17,wood);for(let i=0;i<3;i++){rect(x-11,y-15+i*4,22,2,paper);rect(x-4,y-14+i*4,9,1,iron)}line(x+7,y-18,x+11,y-25,iron,3)}
}
const guildStations=[
 {x:6,y:3,label:'Talk',kind:'master'}, {x:2,y:3,label:'Rest',kind:'bed'},
 {x:10,y:3,label:'Locker',kind:'locker'}, {x:10,y:5,label:'Supplies',kind:'chest'}, {x:8,y:2,label:'Watch TV',kind:'tv'}
];
// Relay fixtures, field notes and the favors carried between floors.
const relayFloors=[
 ['Bell vault','Ring the brass bell to draw nearby patrols to the rope.','lure'],
 ['Floodworks pump','Two bells signal high water. Start the pump to drain the blue crossings and open the crew’s evacuation route.','pump'],
 ['Cage brake','Release the spare counterweight to hold the collapse clock for 45 extra seconds.','time'],
 ['Signal lift','Transmit a call sign to reveal the stair coordinates. The salvage crew remembers favors.','stairs'],
 ['Archive index','Read a former surveyor’s overlay to chart the passages around the archive.','map'],
 ['Sky relay','Ground the lightning mast to recharge your mana.','mana'],
 ['Lock gates','Open the spill gates to scatter the lock tenders from the wheel.','scatter'],
 ['Drawbridge winch','Lower the service bridge to extend the evacuation window by a minute.','time'],
 ['Mirror well','Aim the inspection mirror to locate the exit through its reflection.','stairs'],
 ['Kiln vent','Vent the furnace to weaken the guards gathered around it.','weaken'],
 ['Platform chime','Ring the departure chime to pull nearby platform patrols toward it.','lure'],
 ['Cinder cistern','Release the clean reserve to treat your party leader’s wounds.','heal'],
 ['Brine sluice','Wash the salt crust from a buried neighborhood map.','map'],
 ['Beacon lens','Focus the beam to drive nearby watchers back.','scatter'],
 ['Tribunal seal','Stamp an emergency stay to add 75 seconds to the clock.','time'],
 ['Silt turbine','Divert the current to drain strength from nearby sentries.','weaken'],
 ['Crypt lantern','Light the row of burial lamps to restore your mana.','mana'],
 ['Last bell','Sound the evacuation signal to mark the stairs and draw the last patrol away.','final']
];
function season(){return state.season??={highlights:[],notes:[],crew:'unknown',fans:0}}
function highlight(line,fans){
 const s=season();s.highlights.unshift({floor:state.floor,line});s.highlights.length=Math.min(8,s.highlights.length);
 s.fans+=fans;feed('<b>On air</b> · '+line);
}
function initialiseRelay(){
 if(state.chapter!=='mine'||state.relay?.floor===state.floor)return;
 const origin=state.hall?{x:state.hall.returnX,y:state.hall.returnY}:state;
 const queue=[origin],visited=new Set([origin.y*W+origin.x]),spots=[];
 for(let i=0;i<queue.length;i++){
   const p=queue[i];
   if(Math.abs(p.x-origin.x)+Math.abs(p.y-origin.y)>4&&!inArena(p.x,p.y)&&
      !state.scenery?.some(s=>s.x===p.x&&s.y===p.y)&&!entities.some(e=>e.x===p.x&&e.y===p.y))spots.push(p);
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
     const x=p.x+dx,y=p.y+dy,k=y*W+x;
     if(visited.has(k)||tile(x,y)!==1||solid(x,y)||sanctuaryAt(x,y)||state.sanctuaries?.some(q=>q.door?.x===x&&q.door.y===y))continue;
     visited.add(k);queue.push({x,y});
   }
 }
 if(!spots.length)return;
 const pick=f=>spots[Math.min(spots.length-1,Math.floor(spots.length*f))];
 const post=pick(state.floor===2?.28:.35),camp=pick(.045);
 state.relay={floor:state.floor,x:post.x,y:post.y,camp,water:[],used:false};
 if(state.floor===2)state.relay.berth=spots.find(p=>p!==camp&&Math.hypot(p.x-camp.x,p.y-camp.y)<=2)||camp;
 if(state.npc){Object.assign(state.npc,camp,{home:{...camp},talkIndex:-1})}
 if(state.floor!==2)return;
 // A clear ring leaves a walkable detour around each submerged crossing.
 for(const p of spots){
   if(state.relay.water.length>=24)break;
   if(Math.hypot(p.x-post.x,p.y-post.y)<2||Math.hypot(p.x-camp.x,p.y-camp.y)<3||
      state.relay.water.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<4))continue;
   if([-1,0,1].every(dx=>[-1,0,1].every(dy=>!solid(p.x+dx,p.y+dy)&&tile(p.x+dx,p.y+dy)===1&&!sanctuaryAt(p.x+dx,p.y+dy))))state.relay.water.push(p);
 }
}
function highWater(){return state.floor===2&&state.relay?.floor===2&&!state.relay.used&&Math.floor((900-state.collapseLeft)/22)%2===1}
function submerged(x,y){return highWater()&&state.relay.water.some(p=>p.x===x&&p.y===y)}
function near(p,range=1.7){return p&&Math.hypot(state.x-p.x,state.y-p.y)<=range&&(state.chapter!=='mine'||state.hall||state.cityInterior||crawlerSight(state,p,range,false,sightOpaque))}
function relayName(){return relayFloors[state.floor-1]?.[0]||'Relay'}
function crewName(){return state.floor===1?'Iven, rope keeper':[2,3,4].includes(state.floor)?'Nell · Sound Salvage':'Joss · Night Shift'}
function agentTalk(){
 const n=state.npc,first=!n.met,s=season();
 if(first){n.met=true;state.gold+=15;if(state.floor===1)state.foundKeeper=true;unlock('Not alone');feed('The crawler shares 15 gold.')}
 const lines=state.floor===1?['I found blue ropes and a bell on this floor. I have no idea what is below us.','Blue rope is mine. If you find a red length, leave it tied.','My brother used to count the bells between shifts. I still do.']:
 state.floor===2&&s.crew==='saved'?['Tess made the boat. I owe you a lift.','If we meet again, remember our call sign.','The audience wants us to wave. I should probably use the clean bandage.']:
 state.floor===2&&s.crew==='following'?['Tess is right behind you. Get her to the stairs.','We can still take the skiff if you get the pump running.','Keep her clear of the green mist.']:
 state.floor===2?['Tess can walk if we treat the fever. She can’t swim the spillway.','Hear two bells? Water’s coming over the grates.','That green mist stopped the grubs splitting. Saw it with my own eyes.']:
 [s.crew==='saved'?'Sound Salvage marked you as a friend. Take the dry path.':'Last team through here traded their lamp for a map.',relayFloors[state.floor-1][1],'We listen at the doors before we open them. You learn whose boots are whose.'];
 if(state.floor===1&&first&&state.surfaceDecisions?.mara==='promise')lines[0]='Mara sent you? She is alive? Thank you for finding me. I marked this floor with blue rope. I do not know what lies below.';
 else if(state.floor===1&&first&&state.surfaceDecisions?.mara==='rope')lines[0]='You saw Mara near the entrance? Then you know about my blue rope. I have been marking the paths here.';
 const i=first?0:(Math.max(0,n.talkIndex||0)+1+Math.floor(Math.random()*(lines.length-1)))%lines.length;
 n.talkIndex=i;n.wait=4;caption(crewName(),lines[i],true);
 if(state.floor>=5&&state.relay&&!state.relay.used&&!state.relay.race){
   const r=state.relay;
   showModal('<small>NIGHT SHIFT</small><h2>Joss offers a race</h2><p>Reach the '+relayName()+' within 75 seconds of dungeon time. First crew there takes the 25-gold salvage purse.</p>'+button('raceYes','Take the race')+button('raceNo','Walk away'));
   $('#raceYes').onclick=()=>{r.race='live';r.raceStart=state.collapseLeft;r.pinned=true;closeModal();persistCampaign();notify('Race started · cyan map pin')};$('#raceNo').onclick=closeModal;
 }
 if(state.floor===2&&['unknown','stranded'].includes(s.crew)){
   s.crew='stranded';
   showModal('<small>SOUND SALVAGE</small><h2>Tess has the mire fever</h2><p>Give her a tonic and escort her to the stairs, or start the Floodworks pump so Nell can get her out by boat.</p>'+button('crewTonic','Use a tonic and escort Tess',!quantity('tonic'))+
   (state.pet?'<p>'+({dog:'Your dog sits beside Tess and refuses to budge.',cat:'Your cat tests a dry ledge and looks back at Nell.',rabbit:'Your rabbit finds a narrow dry passage beneath the overflow pipe.'}[state.pet.species]||'Your companion waits beside Nell.')+'</p>'+button('crewPet','Send your companion with Nell'):'')+button('crewWait','Leave the decision open'));
   $('#crewTonic').onclick=()=>{if(!quantity('tonic')||s.crew!=='stranded')return;state.inventory.find(it=>it.id==='tonic'&&it.qty>0).qty--;s.crew='following';closeModal();caption('Tess','Lead on. I can keep up.',true);persistCampaign()};
   if($('#crewPet'))$('#crewPet').onclick=()=>{s.crew='escort';closeModal();caption('Nell','Your scout can guide us. Get that pump running.',true);persistCampaign()};
   $('#crewWait').onclick=closeModal;
 }
 if(!modalOpen())dialogueFrame(crewName(),lines[i],n.profile??=crawlerProfile(state.floor),[...(state.floor===1&&['promise','rope'].includes(state.surfaceDecisions?.mara)?[{label:'Tell Iven about Mara',visited:!!state.surfacePromiseDelivered,run:()=>{state.surfacePromiseDelivered=true;recordReputation('mara-message',3,'Delivered Mara’s message to Iven');persistCampaign();dialogueFrame(crewName(),'She stayed behind? I hope she found shelter. Thank you for bringing me news of her. I will keep going.',n.profile,[{label:'Continue exploring',run:closeModal}],'A MESSAGE FROM SEATTLE')}}]:[]),{label:'Ask about the floor',run:()=>dialogueFrame(crewName(),relayFloors[state.floor-1][1],n.profile,[{label:'Continue exploring',run:closeModal}])},{label:'Ask about other crawlers',run:()=>dialogueFrame(crewName(),'Some will share a meal. Others will take your pack. Watch their hands.',n.profile,[{label:'Continue exploring',run:closeModal}])},{label:'Continue exploring',run:closeModal}]);
 persistCampaign();render();
}
function button(id,label,disabled=false){return '<button class="widebtn" id="'+id+'" '+(disabled?'disabled':'')+'>'+label+'</button>'}
function orphanedPet(){return state.floor===2&&state.season?.crew==='escort'}
function saveCrew(){
 const s=season();if(s.crew==='saved')return;s.crew='saved';recordReputation('rescue-tess',4,'Helped rescue Tess');changeFaction('salvage','tess',3);highlight('Sound Salvage brought both crew members out alive.',80);
 s.medical=true;caption('Nell','Tess is clear. Use our call sign at the Capitol Hill lift.',true);
}
function crawlerProfile(floor,index=0){const r=rng(floor*18773+index*3119),pick=a=>a[Math.floor(r()*a.length)];return {name:pick(['Ash','Mara','Joss','Nell','Briar','Tamsin','Rook','Vex'])+' '+pick(['Copperhand','Glasswake','Blackthread','Mosscloak','Ironheel','Bellscar']),race:floor<4?'Human':pick(ancestries),gender:pick(genders),skin:Math.floor(r()*6),hair:pick(hairStyles),shirt:pick(['Tunic','Jacket','Shirt']),shirtColor:pick(clothingColors),pants:pick(['Trousers','Shorts']),pantsColor:pick(clothingColors),shoes:'Boots',shoeColor:pick(clothingColors),gear:{armor:floor>=7?pick(['steel','mail','coat']):pick(['coat','mail']),weapon:pick(['knife','hammer']),charm:pick(['bell','glass','iron'])},job:floor<4?'Survivor':pick(['Vanguard','Arcanist','Reaver','Ranger','Alchemist','Sentinel']),level:Math.max(1,floor*2+Math.floor(r()*4)),temper:pick(['friendly','wary','hostile'])}}
function populateRivals(){
 if(state.chapter!=='mine'||state.rivalFloor===state.floor)return;
 state.rivalFloor=state.floor;state.rivals=[];
 const rand=rng(state.floor*27631),spots=entities.filter(e=>e.alive&&!e.boss&&e.den).map(e=>e.den);
 const candidates=[];for(const p of spots)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=p.x+dx,y=p.y+dy;if(tile(x,y)===1&&!solid(x,y)&&!sanctuaryAt(x,y)&&!inArena(x,y)&&Math.hypot(x-state.x,y-state.y)>7&&!entities.some(e=>e.alive&&e.x===x&&e.y===y)&&!candidates.some(q=>q.x===x&&q.y===y))candidates.push({x,y})}
 for(let i=0;i<Math.min(3+Math.floor(state.floor/3),candidates.length);i++){const p=candidates.splice(Math.floor(rand()*candidates.length),1)[0],profile=crawlerProfile(state.floor,i+1);profile.origin=worldEntrances[(i+state.floor*3)%worldEntrances.length];profile.temper=['friendly','wary','hostile','deceptive'][(i+state.floor)%4];state.rivals.push({...p,id:state.floor+'-'+i,profile,trust:0,met:false,wait:rand()*2});}
}
function recruitedCrawlers(){return state.crawlerAllies??=[]}
const allyPersonalities=['Loyalist','Survivor','Mercenary','Idealist'];
function allyPersonality(a){if(!a.personality){const seed=String(a.id||a.profile.name).split('').reduce((v,c)=>(v*31+c.charCodeAt(0))>>>0,0);a.personality=allyPersonalities[seed%4]}return a.personality}
function allyMood(a){return a.loyalty>=75?'Devoted':a.loyalty>=45?'Steady':a.loyalty>=25?'Uneasy':a.loyalty>=10?'Resentful':'Ready to leave'}
function changeAllyLoyalty(a,delta,reason){const old=a.loyalty;a.loyalty=Math.max(0,Math.min(100,old+delta));a.lastConcern=reason;if(delta<0&&[45,25,10].some(t=>old>=t&&a.loyalty<t)){notify(a.profile.name+' · '+allyMood(a));feed(safeAttr(a.profile.name)+' warns: '+safeAttr(reason))}return a.loyalty}
function allyReaction(event){if(event==='challenge'&&recruitedCrawlers().some(a=>allyPersonality(a)==='Idealist')&&recruitedCrawlers().some(a=>allyPersonality(a)==='Mercenary'))partyBondChange(-8,'Disagreed over attacking a non-hostile crawler');for(const a of recruitedCrawlers()){const p=allyPersonality(a);if(event==='retreat')changeAllyLoyalty(a,p==='Survivor'?3:p==='Loyalist'?-2:-4,'We need to agree when to fight and when to retreat.');if(event==='descent')changeAllyLoyalty(a,a.hp<a.maxHp*.3?-10:p==='Mercenary'?-3:2,a.hp<a.maxHp*.3?'I need treatment before we go deeper.':'We made it to the next floor.');if(event==='challenge')changeAllyLoyalty(a,p==='Idealist'?-12:p==='Mercenary'?2:-3,'I have reservations about attacking other crawlers.');}}
function resolveAllyDeparture(a){
 if(!recruitedCrawlers().includes(a)||a.loyalty>0)return false;
 const p=allyPersonality(a),hostile=p==='Mercenary'&&a.hp>0,spot=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:state.x+dx,y:state.y+dy})).find(q=>tile(q.x,q.y)===1&&!solid(q.x,q.y)&&!sanctuaryAt(q.x,q.y)&&!inArena(q.x,q.y)&&!hazardAt(q.x,q.y)&&!entities.some(e=>e.alive&&e.x===q.x&&e.y===q.y));
 if(hostile&&!spot)return false;
 state.crawlerAllies=state.crawlerAllies.filter(v=>v!==a);
 if(hostile){const gear=allyGearStats(a),profile={...a.profile,gear:allyLook(a),temper:'hostile'};entities.push({type:'enemy',...spot,name:profile.name,sprite:'goblin',profile,hostileCrawler:true,hp:Math.max(1,a.hp),max:a.maxHp,atk:Math.max(2,5+a.level+gear.power),armor:Math.max(0,gear.armor),xp:20+a.level*4,alive:true,cool:0,rosterVersion:2,contents:Object.values(a.gear||{}).map(item=>({...item,qty:1}))});notify(profile.name+' has betrayed the party!')}
 else{for(const slot of Object.keys(a.gear||{}))unequipAlly(a,slot);notify(a.profile.name+' has left the party.')}
 (state.allyHistory??=[]).push({name:a.profile.name,floor:state.floor,outcome:hostile?'Betrayed':'Departed'});persistCampaign();sendPartyWorld();return true
}
function checkAllyDepartures(){if(state.hall||state.cityInterior||state.dead||bossFight||modalOpen()||partyGuest()||inArena(state.x,state.y)||sanctuaryAt(state.x,state.y))return;for(const a of recruitedCrawlers().slice())if(a.loyalty<=0)resolveAllyDeparture(a)}
function recruitRival(n){
 if(!n||n.gone||partyGuest()||n.profile.temper!=='friendly'||n.trust<2||recruitedCrawlers().length>=2)return false;
 const p=n.profile,maxHp=35+p.level*3;recruitedCrawlers().push({id:n.id,profile:JSON.parse(JSON.stringify(p)),level:p.level,hp:maxHp,maxHp,loyalty:Math.min(100,55+n.trust*5),role:'Striker',wins:0});n.gone=true;n.recruited=true;return true
}
function allyGearStats(a){const stats={power:0,armor:0,spellBonus:0};for(const item of Object.values(a.gear||{}))for(const k of Object.keys(stats))stats[k]+=Number(item.mods?.[k]||0);return stats}
function allyLook(a){return {...a.profile.gear,...Object.fromEntries(Object.entries(a.gear||{}).map(([slot,item])=>[slot,equipmentLook(item)]))}}
function returnAllyItem(item){if(!item)return;const old=state.inventory.find(i=>i.id===item.id);if(old)old.qty++;else state.inventory.push({...item,qty:1})}
function equipAlly(a,item){if(!recruitedCrawlers().includes(a)||!state.inventory.includes(item)||!['weapon','armor','charm'].includes(item.slot)||item.qty<=(state.equipment?.[item.slot]===item.id?1:0))return false;a.gear??={};const old=a.gear[item.slot];item.qty--;a.gear[item.slot]={...item,qty:1};if(!item.qty)state.inventory.splice(state.inventory.indexOf(item),1);returnAllyItem(old);return true}
function unequipAlly(a,slot){if(!a.gear?.[slot])return false;returnAllyItem(a.gear[slot]);delete a.gear[slot];return true}
const allyTalents={Striker:['Power strike','Precision','Finisher'],Guardian:['Shield wall','Iron resolve','Interception'],Medic:['Field dressing','Restorative care','Emergency aid']};
function allyTalentRank(a,role=a.role){return Math.max(0,Math.min(3,Number(a.talents?.[role])||0))}
function allyTrainingPoints(a){return Math.max(0,Math.floor((a.wins||0)/3)+(a.personalTraining||0)-Object.values(a.talents||{}).reduce((n,v)=>n+Math.max(0,Number(v)||0),0))}
function trainAllyTalent(a,role){
 if(!recruitedCrawlers().includes(a)||partyGuest()||state.dead||bossFight||!Object.hasOwn(allyTalents,role)||allyTalentRank(a,role)>=3||allyTrainingPoints(a)<1)return false;
 a.talents??={};a.talents[role]=allyTalentRank(a,role)+1;return true;
}
function allyStory(a){
 const p=allyPersonality(a);return {Loyalist:['I promised someone I would make it out. I will not abandon another crawler.','Stay together. Nobody gets left behind.'],Survivor:['I entered with nothing. Every meal since then has felt borrowed.','A living coward can still help tomorrow.'],Mercenary:['I used to work for wages. Down here, the contracts just have sharper teeth.','We split the rewards fairly, or we have a problem.'],Idealist:['I watched people turn on each other at the entrance. I refuse to become that.','We should help the ones who cannot defend themselves.']}[p];
}
function allyDiscuss(a,choice){
 if(!recruitedCrawlers().includes(a)||a.lastTalkFloor===state.floor||partyGuest()||!['listen','promise','practical'].includes(choice))return false;
 const p=allyPersonality(a),delta=choice==='listen'?6:choice==='promise'?(p==='Loyalist'||p==='Idealist'?10:3):(p==='Mercenary'||p==='Survivor'?10:3);
 a.lastTalkFloor=state.floor;changeAllyLoyalty(a,delta,allyStory(a)[1]);(a.relationshipHistory??=[]).push({floor:state.floor,choice,delta});return true;
}
const allyQuestTypes={Loyalist:{title:'Nobody left behind',metric:'wins',need:3},Survivor:{title:'A way through',metric:'finds',need:2},Mercenary:{title:'A fair contract',metric:'wins',need:4},Idealist:{title:'Light in the dark',metric:'finds',need:2}};
const companionChapters={
 Loyalist:[{title:'The promise',line:'I still remember the people I lost at the entrance. I cannot undo that.',choices:[['Remember them together',8],['Focus on those still alive',4]]},{title:'A promise kept',line:'You have stayed when it would have been easier to leave. What matters to you now?',choices:[['No one gets left behind',12],['We survive by making hard choices',-4]]},{title:'A reason to continue',line:'I want to carry their memory, not just their guilt.',choices:[['Carry it together',10],['Find your own way forward',3]]}],
 Survivor:[{title:'Empty pockets',line:'I had nothing when I entered. I still count every ration.',choices:[['We can plan our supplies together',8],['You need to trust the party',2]]},{title:'The cost of safety',line:'I am tired of choosing between helping someone and staying alive.',choices:[['Plan a safe route together',12],['Risk is the price of survival',-4]]},{title:'More than survival',line:'For the first time I think there might be something worth living for down here.',choices:[['Make room for a future',10],['Keep your guard up',3]]}],
 Mercenary:[{title:'Terms of service',line:'Before this, people paid me to take risks. Now I take them for a handful of coins.',choices:[['Agree on fair shares',8],['Trust matters more than gold',2]]},{title:'A debt unpaid',line:'I thought every obligation ended when the payment stopped. I was wrong.',choices:[['Keep our agreement',12],['You owe the party everything',-4]]},{title:'A different contract',line:'Maybe I stay because I choose to, not because I am paid.',choices:[['You are free to choose',10],['We still need clear terms',3]]}],
 Idealist:[{title:'The people outside',line:'I remember the strangers who helped each other when the ground broke.',choices:[['Keep their kindness alive',8],['We must be careful whom we trust',4]]},{title:'The line we draw',line:'The audience cheers when crawlers hurt each other. I will not let them decide who I become.',choices:[['We set our own rules',12],['Winning is all that matters',-4]]},{title:'A little light',line:'I cannot save everyone, but I can still choose to help someone.',choices:[['That choice matters',10],['Protect yourself first',3]]}]
};
function companionChapterStatus(a,floor){
 const index=Math.min(3,Math.max(0,a.storyChoices?.length||0)),chapter=companionChapters[allyPersonality(a)]?.[index];
 if(!chapter)return {index,chapter:null,ready:false};
 const prior=a.storyChoices?.[index-1],need=[0,4,9][index];
 return {index,chapter,ready:(!prior||floor>prior.floor)&&(a.wins||0)>=need&&a.loyalty>= [40,55,65][index]&&(index!==2||!!a.personalQuest?.done)};
}
function companionChapterAction(a,index,choice){
 if(state.chapter!=='mine'||!state.hall||state.dead||bossFight||partyGuest()||personalMenusLocked()||state.collapseLeft<=120||!recruitedCrawlers().includes(a)||a.hp<=0||allyCaptive(a))return false;
 const status=companionChapterStatus(a,state.floor),selected=status.chapter?.choices[choice];
 if(!status.ready||status.index!==index||!selected||!Number.isInteger(choice))return false;
 (a.storyChoices??=[]).push({chapter:status.chapter.title,choice:selected[0],floor:state.floor,delta:selected[1]});
 changeAllyLoyalty(a,selected[1],selected[0]);
 if(index===2){a.personalTraining=(a.personalTraining||0)+1;awardBox('Silver');feed('Companion story completed: '+safeAttr(a.profile.name))}
 persistCampaign();return true;
}
function companionChapterMenu(a){
 const status=companionChapterStatus(a,state.floor);if(!status.ready||!status.chapter)return;
 const panel=$('#companionPanel');if(panel?.open)panel.close();
 dialogueFrame(a.profile.name,status.chapter.line,a.profile,[...status.chapter.choices.map(([label],i)=>({label,run:()=>{if(companionChapterAction(a,status.index,i)){closeModal();render();companionMenu()}}})),{label:'Talk later',run:()=>{closeModal();companionMenu()}}],'COMPANION STORY · '+status.chapter.title);
}
function allyPersonalQuest(a){const type=allyQuestTypes[allyPersonality(a)],q=a.personalQuest;const value=type.metric==='wins'?(a.wins||0):(campaignRecord().finds||0);return {...type,progress:q?Math.max(0,value-q.start):0,expired:!!q&&!q.done&&q.floor!==state.floor}}
function allyQuestAction(a){
 if(!recruitedCrawlers().includes(a)||state.chapter!=='mine'||state.dead||bossFight||partyGuest()||a.hp<=0||a.loyalty<45)return false;
 const q=a.personalQuest,t=allyPersonalQuest(a);
 if(q?.done)return false;
 if(!q||t.expired){a.personalQuest={floor:state.floor,start:t.metric==='wins'?(a.wins||0):(campaignRecord().finds||0),done:false};return true}
 if(t.progress<t.need)return false;
 q.done=true;changeAllyLoyalty(a,15,'You kept your word on my personal request.');a.personalTraining=(a.personalTraining||0)+1;state.xp+=25+state.floor*3;awardBox('Bronze');checkLevel();highlight('Companion bond: '+a.profile.name,20);companionAchievement('More Than a Contract','Silver');return true;
}
function partyBond(){
 const members=recruitedCrawlers();if(members.length!==2)return null;
 const key=members.map(a=>String(a.id)).sort().join('|'),records=state.allyBonds??={};
 const p=members.map(allyPersonality),rivals=p.includes('Mercenary')&&p.includes('Idealist'),friends=p.includes('Loyalist')&&p.includes('Idealist');
 return records[key]??={score:rivals?-15:friends?15:0,wins:0,events:[]};
}
function partyBondLabel(n){return n>=40?'Trusted friends':n>=15?'Cooperative':n<=-30?'Rivals':n<=-10?'Tense':'Neutral'}
function partyBondChange(delta,reason){
 const q=partyBond();if(!q)return false;q.score=Math.max(-60,Math.min(60,q.score+delta));(q.events??=[]).push({floor:state.floor,reason,delta});if(q.events.length>30)q.events.shift();return true;
}
function mediateParty(){
 const q=partyBond();if(!q||q.lastMediation===state.floor||partyGuest()||state.dead||bossFight)return false;
 q.lastMediation=state.floor;partyBondChange(12,'Agreed on shared survival priorities');return true;
}
function partyDisputeResolve(choice){
 const q=partyBond(),members=recruitedCrawlers();if(!q||q.disputeFloor!==state.floor||q.disputeResolved===state.floor||partyGuest()||!['mediate','first','second'].includes(choice))return false;
 q.disputeResolved=state.floor;
 if(choice==='mediate'){partyBondChange(15,'Agreed to share risks and supplies');for(const a of members)changeAllyLoyalty(a,3,'You heard both sides.')}
 else{const i=choice==='first'?0:1;partyBondChange(-8,'The leader took sides');changeAllyLoyalty(members[i],7,'You backed my position.');changeAllyLoyalty(members[1-i],-8,'You dismissed my concerns.')}
 persistCampaign();return true;
}
function partyDispute(){
 const q=partyBond(),members=recruitedCrawlers();if(!q||q.score>-10||q.disputeFloor===state.floor||members.some(a=>a.hp<=0)||state.collapseLeft<=300)return false;
 q.disputeFloor=state.floor;persistCampaign();
 const [a,b]=members,first=allyStory(a)[1],second=allyStory(b)[1];
 dialogueFrame(a.profile.name,first+' '+b.profile.name+' replies: '+second,a.profile,[{label:'Find common ground',run:()=>{partyDisputeResolve('mediate');closeModal();render()}},{label:'Back '+a.profile.name,run:()=>{partyDisputeResolve('first');closeModal();render()}},{label:'Back '+b.profile.name,run:()=>{partyDisputeResolve('second');closeModal();render()}}],'PARTY DISAGREEMENT');return true;
}
let companionTalkAt=0;
const allySignatureGear=[
 {id:'oathkeeper-guard',name:'Oathkeeper Guard',slot:'armor',look:'steel',icon:'⬟',mods:{armor:10,power:2},personality:'Loyalist'},
 {id:'wayfarer-coat',name:'Wayfarer Coat',slot:'armor',look:'coat',icon:'⬟',mods:{armor:8,spellBonus:3},personality:'Survivor'},
 {id:'contract-breaker',name:'Contract Breaker',slot:'weapon',look:'knife',icon:'⚔',mods:{power:13,armor:-1},personality:'Mercenary'},
 {id:'mercy-lantern',name:'Mercy Lantern',slot:'charm',look:'bell',icon:'◆',mods:{spellBonus:9,armor:3},personality:'Idealist'}
];
const allyNemesisTypes={Loyalist:{name:'The Broken Oath',job:'Vanguard',line:'That crawler abandoned our group at the entrance. I need to know why.'},Survivor:{name:'The Tollkeeper',job:'Ranger',line:'They took supplies from people who had nothing. I remember their face.'},Mercenary:{name:'The False Broker',job:'Reaver',line:'That broker cheated my old crew and left us to die.'},Idealist:{name:'The Ash Collector',job:'Alchemist',line:'They hurt injured crawlers for audience attention. I cannot ignore this.'}};
function allyNemesisEligible(a){return state.floor>=4&&a.hp>0&&a.loyalty>=65&&a.personalQuest?.done&&!a.nemesis?.won}
function allyNemesisStart(a){
 if(!recruitedCrawlers().includes(a)||!allyNemesisEligible(a)||state.dead||bossFight||partyGuest()||state.hall||state.cityInterior||sanctuaryAt(state.x,state.y)||inArena(state.x,state.y)||state.collapseLeft<=300)return false;
 let foe=entities.find(e=>e.alive&&e.allyNemesis===a.id);
 if(foe&&!near(foe,3)){notify('Your companion’s rival is still on this floor. Find them again.');return false}
 if(!foe){
 const p=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:state.x+dx,y:state.y+dy})).find(p=>tile(p.x,p.y)===1&&!solid(p.x,p.y)&&!sanctuaryAt(p.x,p.y)&&!inArena(p.x,p.y)&&!hazardAt(p.x,p.y)&&!submerged(p.x,p.y)&&!entities.some(e=>e.alive&&e.x===p.x&&e.y===p.y));if(!p){notify('Find a clear corridor first.');return false}
 const type=allyNemesisTypes[allyPersonality(a)],profile={...crawlerProfile(state.floor,137),name:type.name,job:type.job,temper:'hostile'},hp=85+state.floor*10;
 foe={...p,type:'enemy',name:type.name,sprite:'goblin',profile,hostileCrawler:true,allyNemesis:a.id,hp,max:hp,atk:10+state.floor*3,armor:5+Math.floor(state.floor/3),xp:60+state.floor*5,alive:true,cool:0,rosterVersion:2,contents:[{id:'gold',qty:25+state.floor*2}]};entities.push(foe);a.nemesis={floor:state.floor,won:false};
 }
 closeModal();beginBoss(foe);persistCampaign();return true;
}
function finishAllyNemesis(e){
 const a=recruitedCrawlers().find(a=>a.id===e.allyNemesis);if(!a||a.nemesis?.won)return false;
 const gear=allySignatureGear.find(q=>q.personality===allyPersonality(a));if(!gear||!recoverRankedGear(gear.id+'-4',1))return false;
 a.nemesis={floor:state.floor,won:true};changeAllyLoyalty(a,20,'Thank you for helping me face my past.');state.gold+=40+state.floor*3;highlight('Personal rival defeated: '+e.name,50);companionAchievement('A Debt Repaid','Gold');notify(gear.name+' · Signature Rank 4 equipment awarded');return true;
}
function companionScene(a,title,line,next){
 const c=document.createElement('canvas');c.width=240;c.height=112;const g=c.getContext('2d');
 showModal('<small>COMPANION STORY</small><h2>'+safeAttr(title)+'</h2><div id="companionFilm" style="background:#15141c;aspect-ratio:15/7"></div><p>'+safeAttr(line)+'</p>'+button('companionFilmNext','Continue'));
 const host=$('#companionFilm');c.style.cssText='width:100%;height:100%;image-rendering:pixelated';host.appendChild(c);
 const start=performance.now(),reduced=ambientMotion.matches;
 function paint(now){if(!c.isConnected)return;const t=reduced?1:Math.min(1,(now-start)/1700),x=Math.round(44+t*37);g.fillStyle='#191820';g.fillRect(0,0,240,112);g.fillStyle='#38303a';g.fillRect(0,70,240,42);
 for(let y=0;y<70;y+=12)for(let j=0;j<240;j+=24){g.fillStyle='#27242e';g.fillRect(j+(y%24?0:-12),y,22,10)}
 for(const j of [24,204]){g.fillStyle='#b77942';g.fillRect(j,37,4,12);g.fillStyle='#f5bf70';g.fillRect(j-1,30,6,8)}
 g.drawImage(crawlerPose('side',reduced?0:Math.floor(t*16)%16,a.profile,allyLook(a)),x,39,36,48);g.save();g.translate(186,39);g.scale(-1,1);g.drawImage(crawlerPose('side',0),0,0,36,48);g.restore();
 g.fillStyle='#100f17';g.fillRect(0,0,240,9);g.fillRect(0,103,240,9);if(t<1)requestAnimationFrame(paint)}
 paint(start);$('#companionFilmNext').onclick=()=>{if(!c.isConnected)return;next()};
}
function allyNemesisDialogue(a){
 const q=allyNemesisTypes[allyPersonality(a)];dialogueFrame(a.profile.name,q.line,a.profile,[{label:'Face the rival together',run:()=>companionScene(a,'Facing the past',q.line,()=>allyNemesisStart(a))},{label:'Not now',run:closeModal}],'COMPANION STORY · '+q.name);
}
function allyCaptive(a){return a.rescue?.floor===state.floor&&a.rescue.status==='captured'}
function allyRescueEligible(a){return state.floor>=5&&a.hp>0&&a.loyalty>=60&&a.nemesis?.won&&!a.rescue}
function startAllyRescue(a){
 if(!recruitedCrawlers().includes(a)||!allyRescueEligible(a)||partyGuest()||state.dead||bossFight||state.hall||state.cityInterior||state.collapseLeft<=420)return false;
 const queue=[[state.x,state.y]],seenKeys=new Set([state.x+','+state.y]),spots=[];
 for(let i=0;i<queue.length&&i<800;i++){const [x,y]=queue[i],d=Math.abs(x-state.x)+Math.abs(y-state.y);
 if(d>=5&&d<=10&&!entities.some(e=>e.alive&&Math.hypot(e.x-x,e.y-y)<2)&&!(state.cityServices||[]).some(p=>Math.hypot(p.x-x,p.y-y)<3)&&!(state.worksites||[]).some(p=>Math.hypot(p.x-x,p.y-y)<2))spots.push({x,y});
 if(d>=10)continue;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=nx+','+ny;if(seenKeys.has(k)||tile(nx,ny)!==1||solid(nx,ny)||sanctuaryAt(nx,ny)||inArena(nx,ny)||hazardAt(nx,ny)||submerged(nx,ny))continue;seenKeys.add(k);queue.push([nx,ny])}}
 if(!spots.length){notify('No reachable hideout nearby.');return false}
 const p=spots[0];a.rescue={floor:state.floor,status:'captured',...p};closeModal();persistCampaign();caption(a.profile.name,'I will draw them away. Find me at the barricade.',true);notify('COMPANION CAPTURED · X '+p.x+' / Y '+p.y);render();return true;
}
function allyRescueMenu(a){
 if(!allyCaptive(a)||!near(a.rescue,1.6)||partyGuest()||state.dead||bossFight)return;
 showModal('<small>COMPANION RESCUE</small><h2>Hostage barricade</h2><p>'+safeAttr(a.profile.name)+' is held behind the barricade. Defeat the captor to free them.</p>'+button('allyRescueFight','Confront the captor')+button('allyRescueBack','Leave'));
 $('#allyRescueFight').onclick=()=>{if(!allyCaptive(a)||!near(a.rescue,1.6)||bossFight||partyGuest())return;let e=entities.find(e=>e.alive&&e.allyCaptor===a.id);if(!e){const profile={...crawlerProfile(state.floor,149),name:'The Chain Warden',job:'Vanguard',temper:'hostile'},hp=75+state.floor*9;e={x:a.rescue.x,y:a.rescue.y,type:'enemy',name:profile.name,sprite:'goblin',profile,hostileCrawler:true,allyCaptor:a.id,hp,max:hp,atk:9+state.floor*2,armor:4+Math.floor(state.floor/3),xp:45+state.floor*4,alive:true,cool:0,rosterVersion:2,contents:[{id:'gold',qty:15+state.floor}]};entities.push(e)}closeModal();beginBoss(e);persistCampaign()};$('#allyRescueBack').onclick=closeModal;
}
function finishAllyRescue(e){
 const a=recruitedCrawlers().find(a=>a.id===e.allyCaptor);if(!a||!allyCaptive(a))return false;
 a.rescue.status='rescued';a.hp=Math.max(1,a.hp);changeAllyLoyalty(a,15,'You came back for me.');state.xp+=30+state.floor*3;awardBox('Silver');recordReputation('ally-rescue-'+a.id,2,'Rescued a captured companion');notify(a.profile.name+' has rejoined the party');return true;
}
function drawAllyCaptives(visible){
 for(const a of recruitedCrawlers().filter(allyCaptive)){const p=a.rescue;if(!visible(p.x,p.y)||!seen[p.y]?.[p.x])continue;const x=p.x*TILE,y=p.y*TILE;ctx.save();ctx.drawImage(crawlerPose('down',0,a.profile,allyLook(a)),x+4,y-5,24,32);ctx.fillStyle='#9b7655';for(let i=0;i<4;i++)ctx.fillRect(x+3+i*8,y+1,2,28);ctx.fillStyle='#e0c5a1';ctx.font='9px monospace';ctx.textAlign='center';ctx.fillText('CAPTIVE · '+a.profile.name.split(' ')[0],x+16,y-8);ctx.restore()}
}
function tickCompanionStories(){
 if(state.chapter!=='mine'||state.hall||state.cityInterior||state.dead||bossFight||modalOpen()||partyGuest()||step||state.collapseLeft<=300||inArena(state.x,state.y)||sanctuaryAt(state.x,state.y))return false;
 const members=recruitedCrawlers().filter(a=>a.hp>0&&!allyCaptive(a));if(!members.length||performance.now()<companionTalkAt)return false;
 companionTalkAt=performance.now()+38000;
 if(entities.some(e=>e.alive&&e.type==='enemy'&&near(e,5)))return false;
 if(partyDispute())return true;
 const rescue=members.find(a=>allyRescueEligible(a)&&a.rescueOfferFloor!==state.floor);if(rescue&&state.collapseLeft>420){rescue.rescueOfferFloor=state.floor;persistCampaign();dialogueFrame(rescue.profile.name,'A hostile crew is nearby. I can draw them away, but you may need to get me out of their hideout.',rescue.profile,[{label:'Agree to the risky diversion',run:()=>startAllyRescue(rescue)},{label:'Stay together',run:closeModal}],'COMPANION STORY');return true}
 const candidate=members.find(a=>allyNemesisEligible(a)&&a.nemesisOfferFloor!==state.floor&&(!a.nemesis||a.nemesis.floor!==state.floor));if(candidate){candidate.nemesisOfferFloor=state.floor;persistCampaign();allyNemesisDialogue(candidate);return true}
 const a=members[Math.floor(Math.random()*members.length)],q=partyBond();
 caption(a.profile.name,q?.score>=40&&members.length===2?'We have come a long way together. Keep an eye on each other.':a.hp<a.maxHp*.35?'I could use a moment to recover.':allyStory(a)[1]);return false;
}
function allyIntercept(hit){
 if(hit<state.hp||state.hp<=0)return null;
 const a=recruitedCrawlers().find(a=>!allyCaptive(a)&&a.role==='Guardian'&&a.loyalty>=75&&a.hp>1&&a.interceptFloor!==state.floor);
 if(!a)return null;const damage=Math.min(hit-state.hp+1,a.hp-1);if(damage<hit-state.hp+1)return null;
 a.hp-=damage;a.interceptFloor=state.floor;changeAllyLoyalty(a,3,'I will not let you fall.');return {hit:hit-damage,name:a.profile.name,damage};
}
function companionAchievement(name,tier){if(state.achievements.includes(name))return false;ridiculous(name,tier);return true}
function allyCombatDecision(a,b,heroHp=state.hp,heroMax=state.maxHp){
 if(a.hp<=0||a.loyalty<20||allyCaptive(a))return 'inactive';
 const rank=allyTalentRank(a),tactic=a.tactic||'balanced';
 if(tactic==='protect'&&heroHp<=heroMax*.35&&a.role==='Striker')return 'guard';
 if(tactic==='preserve'&&a.hp<=a.maxHp*.3)return 'brace';
 if(a.role==='Guardian')return 'guard';
 if(a.role==='Medic')return heroHp<heroMax&&(b.turn%3===0||rank===3&&b.turn%2===0)?'heal':'ready';
 return 'strike';
}
const companionSignatures={Striker:{name:'Sundering Strike',desc:'Bonus damage on a successful assist',cooldown:4},Guardian:{name:'Iron Bulwark',desc:'Absorb 8 additional incoming damage',cooldown:4},Medic:{name:'Emergency Aid',desc:'Restore up to 18% maximum HP below 35% health',cooldown:5}};
function companionSignatureReady(a,b,decision,heroHp=state.hp,heroMax=state.maxHp){
 if(!companionSignatures[a.role]||allyTalentRank(a)<2||a.loyalty<60||a.hp<=0||allyCaptive(a)||decision==='inactive'||decision==='brace')return false;
 if(b.turn<(b.companionCooldowns?.[String(a.id)]||1))return false;
 return a.role==='Striker'?decision==='strike':a.role==='Guardian'?decision==='guard'&&heroHp<=heroMax*.65:a.role==='Medic'&&heroHp<=heroMax*.35;
}
function consumeCompanionSignature(a,b){
 (b.companionCooldowns??={})[String(a.id)]=b.turn+companionSignatures[a.role].cooldown;
}
function companionSignatureBonus(hit){return Math.max(2,Math.ceil(hit*.5))}
function companionEmergencyHeal(hp,max){return Math.max(0,Math.min(max-hp,Math.ceil(max*.18)))}
function coordinatedStrikeReady(b,action,damage,bond,members){
 return !b.coordinatedStrikeUsed&&action==='attack'&&damage>0&&bond?.score>=40&&members.length===2&&members.every(a=>a.hp>0&&a.loyalty>=60&&!allyCaptive(a)&&allyTalentRank(a)>=2)&&members.some(a=>a.role==='Striker');
}
function crawlerAssist(b,e,d,action){
 let bonus=0,shield=0,log='';
 for(const a of recruitedCrawlers()){const decision=allyCombatDecision(a,b),signature=companionSignatureReady(a,b,decision);if(decision==='inactive'||decision==='ready'&&!signature)continue;const gear=allyGearStats(a),rank=allyTalentRank(a);if(signature&&a.role==='Medic'){const heal=companionEmergencyHeal(state.hp,state.maxHp);if(heal){state.hp+=heal;consumeCompanionSignature(a,b);log+=a.profile.name+' uses Emergency Aid: +'+heal+' HP. ';continue}}if(decision==='brace'){log+=a.profile.name+' takes cover. ';continue}
 if(decision==='guard'){shield+=Math.min(24,2+Math.floor(a.level/3)+Math.max(0,gear.armor)+(a.role==='Guardian'?rank*2:0));log+=a.profile.name+' guards. ';if(signature&&a.role==='Guardian'){shield+=8;consumeCompanionSignature(a,b);log+='Iron Bulwark +8 protection. '}continue}
 if(decision==='heal'){if(state.hp<state.maxHp){const heal=Math.min(state.maxHp-state.hp,Math.max(1,4+Math.floor(a.level/3)+gear.spellBonus+rank*2));state.hp+=heal;log+=a.profile.name+' heals '+heal+' HP. '}continue}
 if(e.hp>d+bonus){const hit=Math.max(1,Math.floor(3+a.level*.65+gear.power+rank*2-(e.armor||0)*(rank>=2?.25:.4)+(rank===3&&e.hp<e.max*.3?4:0)));bonus+=hit;log+=a.profile.name+' strikes for '+hit+'. ';if(signature&&a.role==='Striker'){const extra=companionSignatureBonus(hit);bonus+=extra;consumeCompanionSignature(a,b);log+='Sundering Strike +'+extra+' damage. '}}
 }
 const bond=partyBond();if(e.hp>d+bonus&&coordinatedStrikeReady(b,action,d,bond,recruitedCrawlers())){bonus+=Math.max(3,Math.floor(d*.2));b.coordinatedStrikeUsed=true;log+='Coordinated Assault! '}if(bond&&recruitedCrawlers().every(a=>a.hp>0&&a.loyalty>=20&&!allyCaptive(a))){if(bond.score>=40){if(bonus>0)bonus+=2;if(shield>0)shield+=2;log+='Companions coordinate. '}else if(bond.score<=-30){bonus=Math.max(0,bonus-2);shield=Math.max(0,shield-2);log+='Party rivalry disrupts cooperation. '}}
 return {bonus,shield,log}
}
function crawlerAllyVictory(){const bond=partyBond();if(bond&&recruitedCrawlers().every(a=>a.hp>0&&!allyCaptive(a))){bond.wins++;if(bond.wins%3===0)partyBondChange(3,'Survived battles together');if(bond.score>=40&&bond.wins>=10)companionAchievement('Found Family','Silver')}for(const a of recruitedCrawlers()){if(a.hp<=0||allyCaptive(a))continue;a.wins++;changeAllyLoyalty(a,allyPersonality(a)==='Mercenary'?2:1,'We survived another encounter.');if(a.wins%5===0){a.level++;a.maxHp+=3;a.hp=Math.min(a.maxHp,a.hp+3)}a.hp=Math.min(a.maxHp,a.hp+Math.max(1,Math.ceil(a.maxHp*.04)))}}
function renderCrawlerAllies(body){
 const area=document.createElement('section');area.innerHTML='<h3>Recruited crawlers · '+recruitedCrawlers().length+'/2</h3>';
 if(!recruitedCrawlers().length)area.append('Build trust with friendly crawlers to invite them into your party.');
 for(const a of recruitedCrawlers()){
 const card=document.createElement('div');card.className='companion-profile';card.style.cssText='display:block;border:1px solid #655c49;padding:10px;margin:8px 0';
 card.innerHTML='<h3>'+safeAttr(a.profile.name)+'</h3><canvas width="48" height="64" style="image-rendering:pixelated"></canvas><p>Level '+a.level+' · HP '+a.hp+'/'+a.maxHp+' · Loyalty '+a.loyalty+'/100</p><label>Combat role <select><option>Striker</option><option>Guardian</option><option>Medic</option></select></label>';
 card.querySelector('canvas').getContext('2d').drawImage(crawlerPose('down',0,a.profile,allyLook(a)),0,0,48,64);if(allyCaptive(a)){const p=document.createElement('p');p.textContent='Captured · Rescue at X '+a.rescue.x+' / Y '+a.rescue.y;card.appendChild(p);area.appendChild(card);continue}const mood=document.createElement('p');mood.textContent=allyPersonality(a)+' · '+allyMood(a)+(a.lastConcern?' · '+a.lastConcern:'');card.appendChild(mood);const select=card.querySelector('select');select.value=a.role;select.onchange=()=>{if(a.role!==select.value){a.role=select.value;persistCampaign()}};
 const tactics=document.createElement('label');tactics.textContent='Combat tactics ';const order=document.createElement('select');for(const [v,label] of [['balanced','Balanced'],['protect','Protect leader at low HP'],['preserve','Preserve own health']])order.add(new Option(label,v));order.value=a.tactic||'balanced';order.onchange=()=>{a.tactic=order.value;persistCampaign()};tactics.appendChild(order);card.appendChild(tactics);const signature=document.createElement('p');const spec=companionSignatures[a.role];if(spec){signature.textContent=spec.name+' · '+spec.desc+' · '+spec.cooldown+' turn interval · Requires role rank 2 and 60 loyalty.';card.appendChild(signature)}
 const add=(label,fn,disabled=false)=>{const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.onclick=()=>{fn();persistCampaign();render();companionMenu()};card.appendChild(b)};
 add('Share ration',()=>{const i=state.inventory.find(i=>i.id==='food'&&i.qty>0);if(!i)return;i.qty--;a.hp=Math.min(a.maxHp,a.hp+18);changeAllyLoyalty(a,allyPersonality(a)==='Survivor'?8:5,'Thank you for sharing your supplies.')},!quantity('food')||(a.hp>=a.maxHp&&a.loyalty>=100));
 add('Share 15 gold',()=>{if(state.gold<15)return;state.gold-=15;changeAllyLoyalty(a,allyPersonality(a)==='Mercenary'?12:4,'A fair share of the loot.')},state.gold<15||a.loyalty>=100);const story=document.createElement('p');story.textContent=allyStory(a)[0];card.appendChild(story);const chapter=companionChapterStatus(a,state.floor),chapterLine=document.createElement('p');chapterLine.textContent='Personal story · '+chapter.index+'/3 chapters'+(chapter.chapter?' · '+chapter.chapter.title:' · Complete');card.appendChild(chapterLine);if(chapter.chapter){const talk=document.createElement('button');talk.textContent='Continue personal story in sanctuary';talk.disabled=!chapter.ready||!state.hall||a.hp<=0||partyGuest()||state.collapseLeft<=120;talk.onclick=()=>companionChapterMenu(a);card.appendChild(talk)}for(const [label,choice] of [['Listen to their concerns','listen'],['Promise to look after the party','promise'],['Discuss practical survival plans','practical']])add(label,()=>allyDiscuss(a,choice),a.lastTalkFloor===state.floor||a.loyalty>=100);const training=document.createElement('p');training.textContent='Training points: '+allyTrainingPoints(a)+' · One point every 3 victories';card.appendChild(training);for(const [role,talents] of Object.entries(allyTalents)){const rank=allyTalentRank(a,role);add(role+' · '+(rank>=3?'Mastered':talents[rank]+' (Rank '+(rank+1)+')'),()=>trainAllyTalent(a,role),rank>=3||!allyTrainingPoints(a))}const personal=allyPersonalQuest(a),quest=a.personalQuest;const questLine=document.createElement('p');questLine.textContent='Personal quest · '+personal.title+' · '+(quest?.done?'Completed':!quest||personal.expired?'Available':Math.min(personal.progress,personal.need)+'/'+personal.need)+' · '+(personal.metric==='wins'?'Win battles':'Investigate discoveries');card.appendChild(questLine);add(quest?.done?'Personal quest completed':!quest||personal.expired?'Accept personal quest':'Claim personal quest reward',()=>allyQuestAction(a),!!quest?.done||a.loyalty<45||a.hp<=0||!!quest&&!personal.expired&&personal.progress<personal.need);const nemesis=document.createElement('p');nemesis.textContent='Personal story · '+allyNemesisTypes[allyPersonality(a)].name+' · '+(a.nemesis?.won?'Resolved':allyNemesisEligible(a)?'Watch for a conversation while exploring':'Requires completed personal quest, 65 loyalty and Floor 4');card.appendChild(nemesis);const gear=allyGearStats(a);const summary=document.createElement('p');summary.textContent='Gear bonuses · Power '+gear.power+' · Armor '+gear.armor+' · Magic '+gear.spellBonus;card.appendChild(summary);
 for(const slot of ['weapon','armor','charm']){const item=a.gear?.[slot];if(item)add('Return '+item.name,()=>unequipAlly(a,slot));}
 for(const item of state.inventory.filter(i=>['weapon','armor','charm'].includes(i.slot)&&i.qty>(state.equipment?.[i.slot]===i.id?1:0)))add('Equip '+item.name+' · '+item.slot,()=>equipAlly(a,item));
 add('Dismiss',()=>{for(const slot of Object.keys(a.gear||{}))unequipAlly(a,slot);state.crawlerAllies=state.crawlerAllies.filter(v=>v!==a);(state.allyHistory??=[]).push({name:a.profile.name,floor:state.floor,outcome:'Dismissed'})});
 area.appendChild(card)
 }const bond=partyBond();if(bond){const p=document.createElement('p');p.textContent='Party relationship · '+partyBondLabel(bond.score)+' ('+bond.score+')';area.appendChild(p);const b=document.createElement('button');b.textContent='Mediate party concerns';b.disabled=bond.lastMediation===state.floor;b.onclick=()=>{if(mediateParty()){persistCampaign();companionMenu()}};area.appendChild(b)}for(const entry of (state.allyHistory||[]).slice(-5)){const note=document.createElement('p');note.textContent=entry.name+' · '+entry.outcome+' on floor '+entry.floor;area.appendChild(note)}body.appendChild(area)
}
const crawlerFactions={
 salvage:{name:'Sound Salvage',motive:'Rescue stranded crawlers and maintain field stations.'},
 night:{name:'Night Shift',motive:'Win dangerous races and recover valuable salvage.'},
 lantern:{name:'Lantern Pact',motive:'Share maps, discoveries and reliable information.'}
};
function factionRecord(id){const records=state.factions??={};return records[id]??={standing:0,events:[]}}
function factionStanding(n){return n>=6?'Allied':n>=3?'Friendly':n<=-3?'Rival':'Neutral'}
function changeFaction(id,event,delta){const f=factionRecord(id);if(f.events.includes(event))return false;f.events.push(event);f.standing=Math.max(-20,Math.min(20,f.standing+delta));return true}
const factionGear=[
 {group:'salvage',id:'salvage-bulwark',name:'Salvage Bulwark',slot:'armor',look:'mail',icon:'⬟',mods:{armor:7,power:1},price:85},
 {group:'night',id:'nightshift-cutter',name:'Night Shift Cutter',slot:'weapon',look:'knife',icon:'⚔',mods:{power:9,armor:-1},price:90},
 {group:'lantern',id:'lantern-sigil',name:'Lantern Sigil',slot:'charm',look:'glass',icon:'◆',mods:{spellBonus:6,armor:2},price:85}
];
function factionShop(){
 if(state.chapter!=='mine'||!state.guildTrained||state.dead||bossFight||partyGuest())return;
 const owned=state.factionGearClaimed??={};
 showModal('<small>GUILD QUARTERMASTER</small><h2>Faction equipment</h2><p>Gold: '+state.gold+' · Requires Floor 4 and Allied standing (+6). One purchase per design per campaign.</p>'+factionGear.map(q=>'<div class="campaign-task"><b>'+q.name+' · '+crawlerFactions[q.group].name+'</b><p>'+Object.entries(rankedModifiers(q,2)).map(([k,v])=>(v>0?'+':'')+v+' '+k).join(' · ')+'</p><button class="widebtn" data-faction-gear="'+q.id+'" '+(owned[q.id]||state.floor<4||factionRecord(q.group).standing<6||state.gold<q.price?'disabled':'')+'>'+(owned[q.id]?'Purchased':state.floor<4?'Unlocks on Floor 4':factionRecord(q.group).standing<6?'Requires Allied standing':'Buy · '+q.price+' gold')+'</button></div>').join('')+button('factionShopBack','Contracts'));
 $$('[data-faction-gear]').forEach(b=>b.onclick=()=>{const q=factionGear.find(v=>v.id===b.dataset.factionGear);if(!q||owned[q.id]||state.floor<4||factionRecord(q.group).standing<6||state.gold<q.price)return;if(!recoverRankedGear(q.id+'-2',1))return;owned[q.id]=true;state.gold-=q.price;persistCampaign();render();factionShop()});
 $('#factionShopBack').onclick=factionBoard;
}
function factionContracts(){
 const r=campaignRecord(),f=state.floor;
 return [
 {id:'rescue',group:'salvage',title:'Hold the line',need:3,progress:r.kills||0,gate:3,reward:25},
 {id:'station',group:'night',title:'Salvage the signal',need:1,progress:state.relay?.used?1:0,gate:0,reward:20},
 {id:'survey',group:'lantern',title:'Chart the unknown',need:2,progress:r.finds||0,gate:5,reward:30}
 ].map(q=>({...q,key:f+'-'+q.id}));
}
function factionRival(id){return id==='salvage'?'night':id==='night'?'salvage':null}
const factionStoryChoices={
 salvage:{title:'Give the cache to the rescue crews',gold:35,changes:{salvage:4,night:-3},line:'Sound Salvage distributes the supplies to injured crawlers. Night Shift withdraws its offer.'},
 night:{title:'Sell the cache to Night Shift',gold:80,changes:{night:4,salvage:-3},line:'Night Shift pays the agreed price. Sound Salvage protests the loss of medical supplies.'},
 lantern:{title:'Let Lantern Pact broker a fair exchange',gold:45,changes:{lantern:4,salvage:1,night:1},line:'Lantern Pact arranges a recorded exchange. Both crews receive a share.'}
};
function factionStoryResolve(choice){
 const q=factionStoryChoices[choice],story=state.factionStory??={};
 if(!q||state.chapter!=='mine'||state.floor<4||!state.guildTrained||state.dead||bossFight||partyGuest()||story.choice||!story.accepted||state.floor!==story.floor||!state.relay?.used)return false;
 story.choice=choice;story.completedFloor=state.floor;state.gold+=q.gold;
 for(const [id,delta] of Object.entries(q.changes))changeFaction(id,'contested-cache',delta);
 if(choice==='salvage')recordReputation('cache-rescue',2,'Directed contested supplies to rescue crews');
 if(choice==='lantern')recordReputation('cache-mediation',1,'Negotiated a fair supply exchange');
 state.xp+=35;checkLevel();feed('Faction story: '+safeAttr(q.line));persistCampaign();return true;
}
function factionStoryMenu(){
 if(state.chapter!=='mine'||!state.guildTrained||state.dead||bossFight||partyGuest())return;
 const story=state.factionStory??={};
 const ready=story.accepted&&story.floor===state.floor&&state.relay?.used;
 let body='<small>FACTION STORY · THE CONTESTED CACHE</small><h2>One cache, three offers</h2>';
 if(story.choice){const q=factionStoryChoices[story.choice];body+='<p>'+q.line+'</p><p>Decision recorded on Floor '+story.completedFloor+'.</p>'}
 else if(story.accepted&&story.floor!==state.floor)body+='<p>The cache was left behind when you descended. The offer has expired.</p>';
 else if(state.floor<4)body+='<p>Guild quartermaster contracts become available after identity registration on Floor 4.</p>';
 else if(!story.accepted)body+='<p>Three crews dispute a sealed supply cache on this floor. Activate the local field station to establish access, then decide who receives it. The decision cannot be reversed.</p>'+button('acceptCache','Accept the assignment');
 else if(!ready)body+='<p>Activate this floor’s field station, then return to this journal before descending.</p>';
 else body+='<p>The station confirms the cache is accessible. Choose its recipient.</p>'+Object.entries(factionStoryChoices).map(([id,q])=>'<div class="campaign-task"><b>'+q.title+'</b><p>'+q.gold+' gold + 35 XP · '+Object.entries(q.changes).map(([k,v])=>crawlerFactions[k].name+' '+(v>0?'+':'')+v).join(' · ')+'</p><button class="widebtn" data-cache-choice="'+id+'">Confirm decision</button></div>').join('');
 showModal(body+button('cacheBack','Contracts'));
 if($('#acceptCache'))$('#acceptCache').onclick=()=>{if(story.accepted)return;story.accepted=true;story.floor=state.floor;persistCampaign();factionStoryMenu()};
 $$('[data-cache-choice]').forEach(b=>b.onclick=()=>{if(factionStoryResolve(b.dataset.cacheChoice)){render();factionStoryMenu()}});
 $('#cacheBack').onclick=factionBoard;
}
function claimFactionLoyalty(id){
 if(!crawlerFactions[id]||state.chapter!=='mine'||state.dead||bossFight||partyGuest()||!state.guildTrained||factionRecord(id).standing<10)return false;
 const claims=state.factionLoyaltyClaims??={};if(claims[id])return false;claims[id]=true;awardBox('Silver');state.gold+=30;persistCampaign();return true;
}
function factionBoard(){
 if(state.chapter!=='mine'||!state.guildTrained||state.dead||bossFight||partyGuest())return;
 const records=state.factionContracts??={},score=reputationRecord().score,contracts=factionContracts();
 showModal('<small>CRAWLER GUILD · FLOOR '+state.floor+'</small><h2>Faction contracts</h2><p>Independent crews post requests for the floor you are on. Finish and claim them before descending. Reputation is required for some offers.</p>'+Object.entries(crawlerFactions).map(([id,g])=>'<p><b>'+g.name+' · '+factionStanding(factionRecord(id).standing)+'</b><br>'+g.motive+'</p>').join('')+contracts.map(q=>{const status=records[q.key],eligible=score>=q.gate||q.gate===0;return '<div class="campaign-task"><b>'+q.title+' · '+crawlerFactions[q.group].name+'</b><small>'+Math.min(q.progress,q.need)+' / '+q.need+' · '+q.reward+' gold + XP</small><button class="widebtn" data-faction-contract="'+q.id+'" '+(status==='claimed'||(!status&&!eligible)||(status==='accepted'&&q.progress<q.need)?'disabled':'')+'>'+(status==='claimed'?'Claimed':status==='accepted'?(q.progress>=q.need?'Claim reward':'In progress'):eligible?'Accept contract':'Requires reputation '+q.gate)+'</button></div>'}).join('')+ '<p>Sound Salvage and Night Shift compete for resources. Completing either crew’s contracts costs 1 standing with the other. Lantern Pact remains neutral.</p>'+button('factionStoryOpen','The contested cache')+Object.keys(crawlerFactions).map(id=>'<button class="widebtn" data-loyalty="'+id+'" '+(state.factionLoyaltyClaims?.[id]||factionRecord(id).standing<10?'disabled':'')+'>'+crawlerFactions[id].name+' · '+(state.factionLoyaltyClaims?.[id]?'Loyalty reward claimed':'Loyalty reward at +10 standing')+'</button>').join('')+button('factionShopOpen','Faction equipment')+button('factionBack','Back'));
 $$('[data-faction-contract]').forEach(b=>b.onclick=()=>{const q=factionContracts().find(v=>v.id===b.dataset.factionContract);if(!q)return;const status=records[q.key];if(!status){if(q.gate>0&&reputationRecord().score<q.gate)return;records[q.key]='accepted'}else if(status==='accepted'&&q.progress>=q.need){records[q.key]='claimed';state.gold+=q.reward;state.xp+=15+state.floor*3;changeFaction(q.group,q.key,2);const rival=factionRival(q.group);if(rival)changeFaction(rival,'rival-'+q.key,-1);checkLevel();feed('Faction contract complete: '+safeAttr(q.title))}persistCampaign();render();factionBoard()});
 $('#factionStoryOpen').onclick=factionStoryMenu;$$('[data-loyalty]').forEach(b=>b.onclick=()=>{if(claimFactionLoyalty(b.dataset.loyalty)){render();factionBoard()}});$('#factionShopOpen').onclick=factionShop;$('#factionBack').onclick=closeModal;
}
function reputationRecord(){return state.reputation??={score:0,events:[]}}
function reputationLabel(score){return score>=8?'Trusted':score>=3?'Helpful':score<=-8?'Feared':score<=-3?'Distrusted':'Unknown'}
function recordReputation(id,delta,reason){
 const rep=reputationRecord();if(rep.events.some(e=>e.id===id))return false;
 rep.score=Math.max(-100,Math.min(100,rep.score+delta));rep.events.push({id,delta,reason,floor:state.chapter==='surface'?0:state.floor});
 return true;
}
function reputationJournal(){
 const r=reputationRecord();showModal('<small>CRAWLER RECORD</small><h2>Reputation: '+reputationLabel(r.score)+'</h2><p>Standing: '+r.score+' · This reflects recorded deeds, not universal knowledge. Individual crawlers retain their own trust and temperament. Guild merchants adjust tonic prices according to your registered standing. You can voluntarily share your record with neutral crawlers.</p>'+(r.events.slice().reverse().map(e=>'<p><b>'+ (e.delta>0?'+':'')+e.delta+' · '+safeAttr(e.reason)+'</b><br><small>'+(e.floor?'Floor '+e.floor:'Seattle surface')+'</small></p>').join('')||'<p>No recorded deeds yet.</p>')+(Object.keys(state.factionAmbushes||{}).length?'<h3>Faction confrontations</h3>'+Object.entries(state.factionAmbushes).map(([f,a])=>'<p>Floor '+safeAttr(f)+' · '+safeAttr(crawlerFactions[a.faction]?.name||a.faction)+' · '+safeAttr(a.result)+'</p>').join(''):'')+((state.betrayalHistory||[]).length?'<h3>Betrayals</h3>'+state.betrayalHistory.map(a=>'<p>Floor '+a.floor+' · '+safeAttr(a.name)+' · '+a.loss+' gold lost</p>').join(''):'')+(Object.keys(state.cityInvestigations||{}).length?'<h3>City investigations</h3>'+Object.entries(state.cityInvestigations).filter(([f,q])=>q.started).map(([f,q])=>'<p>Floor '+safeAttr(f)+' · Missing courier · '+(q.outcome?'Records sent to '+safeAttr(crawlerFactions[q.outcome].name):'Unresolved')+'</p>').join(''):'')+(state.chapter==='mine'&&state.guildTrained&&!partyGuest()?'<button class="widebtn" id="repFactions">Faction contracts</button>':'')+'<button class="widebtn" id="repClose">Back</button>');if($('#repFactions'))$('#repFactions').onclick=factionBoard;$('#repClose').onclick=closeModal;
}
function rivalEncounter(n){
 if(!n||n.gone||partyGuest())return;
 const p=n.profile,hostile=p.temper==='hostile'||(p.temper==='deceptive'&&n.trust<0);
 if(!n.met&&!hostile&&p.temper!=='deceptive'&&state.surfacePromiseDelivered&&state.floor===1)n.trust=Math.max(n.trust||0,1);
 // Reputation can be disclosed by the player; strangers never automatically know prior deeds.
 const rep=reputationRecord(),canVouch=!hostile&&p.temper!=='deceptive'&&rep.score>=3&&!n.vouched;
 const canApologize=!hostile&&p.temper!=='deceptive'&&n.trust<0&&!n.apology;
 n.met=true;persistCampaign();
 dialogueFrame(p.name,hostile?'Hand over your supplies. I am not asking twice.':p.temper==='deceptive'?'I know a shortcut. Trust me.':n.trust?'Still alive? Good.':p.temper==='wary'?'Keep your weapon where I can see it. Information costs trust.':'Easy. I am just trying to survive.',p,[
 ...(canVouch?[{label:'Share your record of helping crawlers',run:()=>{n.vouched=true;n.trust=Math.min(10,(n.trust||0)+1);persistCampaign();dialogueFrame(p.name,'I cannot verify every story, but I appreciate the introduction. Let us see how you act down here.',p,[{label:'Return to conversation',run:()=>rivalEncounter(n)},{label:'Leave',run:closeModal}])}}]:[]),
 ...(canApologize?[{label:'Apologize and offer a fresh start',run:()=>{n.apology=true;n.trust=Math.min(0,n.trust+1);persistCampaign();dialogueFrame(p.name,'Words are a start. Trust takes more than that.',p,[{label:'Return to conversation',run:()=>rivalEncounter(n)},{label:'Leave',run:closeModal}])}}]:[]),
 {label:'Where did you enter?',run:()=>dialogueFrame(p.name,'I entered near '+(p.origin||'an entrance far from here')+'. I had only the clothes on my back. Everything else I found down here.',p,[{label:'Return to conversation',run:()=>rivalEncounter(n)},{label:'Leave',run:closeModal}])},
 {label:'Ask about the floor',run:()=>{if(hostile){startRivalFight(n);return}if(!n.sharedTip){n.sharedTip=true;n.trust++}persistCampaign();dialogueFrame(p.name,relayFloors[state.floor-1][1],p,[{label:'Return to conversation',run:()=>rivalEncounter(n)},{label:'Leave',run:closeModal}])}},
 {label:'Offer 15 gold',disabled:state.gold<15,run:()=>{if(state.gold<15)return;state.gold-=15;n.trust+=2;recordReputation('gift-'+n.id,1,'Shared gold with '+p.name);if(p.temper==='deceptive'&&!n.betrayed){n.betrayed=true;n.trust=-2;(state.betrayalHistory??=[]).push({floor:state.floor,name:p.name,loss:15});feed(safeAttr(p.name)+' betrayed your trust after accepting your gold.');notify('BETRAYAL · '+p.name);startRivalFight(n);return}if(p.temper==='hostile')p.temper='wary';else if(n.trust>=2){p.temper='friendly';if(!n.rewarded){n.rewarded=true;giveItem('tonic',1);notify('Crawler shares a health tonic.')}}closeModal();persistCampaign();render()}},
 {label:'Invite into your party',disabled:hostile||p.temper!=='friendly'||n.trust<2||recruitedCrawlers().length>=2,run:()=>{if(recruitRival(n)){recordReputation('recruit-'+n.id,1,'Recruited '+p.name);closeModal();notify(p.name+' joined your party.');persistCampaign();sendPartyWorld();render()}}},
 {label:hostile?'Defend yourself':'Challenge crawler',run:()=>{if(!hostile){allyReaction('challenge');recordReputation('challenge-'+n.id,-3,'Challenged a non-hostile crawler: '+p.name)}startRivalFight(n)}},
 {label:'Walk away',run:()=>{n.cooldown=20;closeModal();persistCampaign();sendPartyWorld()}}],'CRAWLER ENCOUNTER · LEVEL '+p.level);
}
function startRivalFight(n){
 if(n.gone||bossFight||partyGuest())return;
 const p=n.profile,rank=Math.min(5,1+Math.floor(state.floor/4)),gear=p.gear.weapon==='hammer'?'relay-maul':'cage-cleaver',armor=p.gear.armor==='coat'?'raincoat':'warden-plate',hp=32+state.floor*9;
 const charm=p.gear.charm==='glass'?'storm-glass':p.gear.charm==='iron'?'cold-iron':'bell-ring',heavy=p.gear.weapon==='hammer',plated=p.gear.armor==='steel',mail=p.gear.armor==='mail';
 n.gone=true;const e={type:'enemy',name:p.name,sprite:'goblin',profile:p,hostileCrawler:true,ambushFaction:n.ambushFaction,x:n.x,y:n.y,hp,max:hp,atk:7+state.floor*3+(heavy?3:0),armor:2+Math.floor(state.floor*.8)+(plated?4:mail?2:0),xp:30+state.floor*6,alive:true,cool:0,rosterVersion:2,contents:[{id:gear+'-'+rank,qty:1},{id:armor+'-'+rank,qty:1},{id:charm+'-'+rank,qty:1},{id:'gold',qty:15+state.floor*3}]};
 entities.push(e);if(exposedBackpack())interruptBackpack();else closeModal();beginBoss(e);persistCampaign();sendPartyWorld();
}
function factionAmbushCandidate(){
 return ['salvage','night'].filter(id=>factionRecord(id).standing<=-5).sort((a,b)=>factionRecord(a).standing-factionRecord(b).standing)[0];
}
function tickFactionAmbush(){
 if(state.chapter!=='mine'||state.floor<5||state.hall||state.dead||bossFight||modalOpen()||partyGuest()||step||state.retreatGrace>0||state.collapseLeft<=300||state.collapseLeft>780||sanctuaryAt(state.x,state.y)||inArena(state.x,state.y))return false;
 const records=state.factionAmbushes??={};if(records[state.floor])return false;
 const id=factionAmbushCandidate();if(!id)return false;
 const spots=[[2,0],[-2,0],[0,2],[0,-2]].filter(([dx,dy])=>tile(state.x+dx/2,state.y+dy/2)===1&&!solid(state.x+dx/2,state.y+dy/2)).map(([dx,dy])=>({x:state.x+dx,y:state.y+dy})).filter(q=>tile(q.x,q.y)===1&&!solid(q.x,q.y)&&!sanctuaryAt(q.x,q.y)&&!inArena(q.x,q.y)&&!hazardAt(q.x,q.y)&&!submerged(q.x,q.y)&&!entities.some(e=>e.alive&&Math.hypot(e.x-q.x,e.y-q.y)<2)&&!(state.rivals||[]).some(n=>!n.gone&&Math.hypot(n.x-q.x,n.y-q.y)<2));
 if(!spots.length)return false;
 const profile={...crawlerProfile(state.floor,63),name:crawlerFactions[id].name+' enforcer',job:'Vanguard',temper:'hostile',shirtColor:factionCampArt[id].shirt};
 const n={...spots[0],id:'ambush-'+state.floor,profile,trust:-3,met:true,ambushFaction:id};
 state.rivals??=[];state.rivals.push(n);records[state.floor]={faction:id,result:'confronted'};persistCampaign();
 dialogueFrame(profile.name,'Our crew has a grievance against you. Pay 25 gold in restitution, or defend yourself.',profile,[{label:'Pay restitution · 25 gold',disabled:state.gold<25,run:()=>{if(state.gold<25||n.gone)return;state.gold-=25;n.gone=true;records[state.floor].result='paid';changeFaction(id,'restitution-'+state.floor,2);closeModal();persistCampaign();render()}},{label:'Stand your ground',run:()=>{records[state.floor].result='fought';startRivalFight(n)}},{label:'Withdraw without paying',run:()=>{n.gone=true;records[state.floor].result='withdrew';state.retreatGrace=Math.max(12,state.retreatGrace||0);closeModal();persistCampaign();render()}}],'FACTION AMBUSH');
 return true;
}
function tickRivals(dt){
 checkAllyDepartures();
 if(state.hall||state.dead||bossFight||modalOpen()||partyGuest())return;
 if(tickFactionAmbush()||tickCompanionStories())return;
 for(const n of state.rivals||[]){if(n.gone)continue;n.cooldown=Math.max(0,(n.cooldown||0)-dt);if(n.profile.temper==='hostile'&&!n.cooldown&&Math.hypot(n.x-state.x,n.y-state.y)<=2){rivalEncounter(n);return}}
}
function moveScout(dt){
 const n=state.npc;if(!n||modalOpen())return;n.profile??=crawlerProfile(state.floor);
 n.wait=(n.wait||0)-dt;if(n.wait>0)return;n.wait=1.1+Math.random()*2;
 const home=n.home||{x:n.x,y:n.y};n.home=home;
 const choices=[[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy])=>({x:n.x+dx,y:n.y+dy})).filter(p=>
   tile(p.x,p.y)===1&&!solid(p.x,p.y)&&!submerged(p.x,p.y)&&!sanctuaryAt(p.x,p.y)&&
   !state.sanctuaries?.some(q=>q.door?.x===p.x&&q.door.y===p.y)&&Math.hypot(p.x-home.x,p.y-home.y)<=4&&
   !near(p,1)&&!entities.some(e=>e.alive&&e.x===p.x&&e.y===p.y));
 if(choices.length){
   const dest=choices[Math.floor(Math.random()*choices.length)];
   n.fromX=n.x;n.fromY=n.y;n.facing=dest.x!==n.x?'side':dest.y<n.y?'back':'front';n.walkAt=performance.now();Object.assign(n,dest);
 }
 if(near(n,5)&&Math.random()<.18){
   const lines=['Keep your lamp low.','That echo came from underneath us.',relayFloors[state.floor-1][1]];
   const i=((n.bark??-1)+1+Math.floor(Math.random()*2))%lines.length;n.bark=i;caption(crewName(),lines[i]);
 }
}
function mistCloud(e){
 const grubs=entities.filter(g=>g.alive&&g.sprite==='flood-grub'&&Math.hypot(e.x-g.x,e.y-g.y)<=3&&!g.budded);
 for(const g of grubs){g.budded=true;g.hp=Math.max(1,g.hp-3);particles.push({x:g.x,y:g.y,t:0,kind:'magic',text:'MIST'})}
 if(grubs.length){const s=season();if(!s.mist){s.mist=true;highlight('Caught a grub nest in a leprechaun’s mist.',35)}notify('Mist sickens the grubs. Budding interrupted.')}
}
function useRelay(){
 const r=state.relay,s=season(),[name,tip,effect]=relayFloors[state.floor-1];
 showModal('<small>FLOOR '+state.floor+' · FIELD STATION</small><h2>'+name+'</h2><p>'+tip+'</p>'+button('relayUse',r.used?'Already activated':'Activate '+name,r.used)+button('relayNotes','Read field manual'));
 $('#relayNotes').onclick=()=>fieldManual();$('#relayUse').onclick=()=>{
 if(r.used)return;r.used=true;
 if(r.race==='live'){
   const won=r.raceStart-state.collapseLeft<=75;r.race=won?'won':'lost';
   if(won){state.gold+=25;changeFaction('night','race-'+state.floor,2)}highlight(won?'Beat Night Shift to the station. Won the 25-gold purse.':'Joss reached the station first and collected the purse.',won?20:4);
 }
 const local=entities.filter(e=>e.alive&&e.type==='enemy'&&!e.boss&&Math.hypot(e.x-r.x,e.y-r.y)<15);
 if(effect==='pump')saveCrew();
 if(effect==='time')state.collapseLeft+={3:45,8:60,15:75}[state.floor];
 if(effect==='heal'){state.wounds={};restoreHealth(35)}
 if(effect==='mana')state.mp=state.maxMp;
 if(effect==='map')for(let y=Math.max(0,r.y-13);y<Math.min(H,r.y+14);y++)for(let x=Math.max(0,r.x-13);x<Math.min(W,r.x+14);x++)markMapSeen(x,y);
 if(['stairs','final'].includes(effect)){let y=tiles.findIndex(row=>row.includes(3));if(y>=0){let x=tiles[y].indexOf(3);markMapSeen(x,y);r.exit={x,y}}}
 if(['lure','final'].includes(effect))for(const e of local){e.den={x:r.x,y:r.y};e.lured=18}
 if(effect==='scatter')for(const e of local){e.avoid=20;e.pursuit=0}
 if(effect==='weaken')for(const e of local)e.hp=Math.max(1,Math.ceil(e.hp*.6));
 if(state.floor===4&&s.crew==='saved'){state.collapseLeft+=90;giveItem('tonic',1);highlight('Nell held the lift. Gained 90 seconds and a tonic.',25)}
 highlight(name+' activated.',12);closeModal();notify(name+' online'+(r.exit?' · stairs '+r.exit.x+', '+r.exit.y:''));persistCampaign();render();sendPartyWorld();
 };
}
function fieldManual(){
 const s=season(),r=state.relay,entry=relayFloors[state.floor-1];if(!r||!entry)return;
 if(!s.notes.includes(state.floor))s.notes.push(state.floor);
 showModal('<small>SEATTLE RESCUE · HANDWRITTEN FIELD MANUAL</small><h2>Shift notes</h2>'+s.notes.map(f=>'<p><b>F'+f+' · '+relayFloors[f-1][0]+'</b><br>“'+relayFloors[f-1][1]+'” — '+['Mara','Nell','Iven'][f%3]+'</p>').join('')+
 '<p>Pencil mark at X '+r.x+', Y '+r.y+'.</p>'+button('pinRelay',r.pinned?'Remove map pin':'Pin fixture to map'));
 $('#pinRelay').onclick=()=>{r.pinned=!r.pinned;persistCampaign();closeModal();render()};persistCampaign();
}
const broadcastTeams=[
 {name:'The Meridian Company',tag:'TACTICAL UNIT',colors:['#55735e','#4f697b','#8b7659'],skin:[4,5,3],members:3,dogs:0,story:['A squad of former soldiers from Nairobi and Accra holds a narrow passage while injured crawlers evacuate.','The company turns a collapsing bridge into an orderly escape route. The audience rewards their discipline.','The squad is running out of supplies. They refuse to abandon their wounded.']},
 {name:'Marisol Vega & the Rescue Pack',tag:'AUDIENCE FAVORITES',colors:['#9a394b'],skin:[3],members:1,dogs:3,story:['Marisol and her three rescued pit bulls find a lost crawler and escort him to shelter.','The rescue pack distracts a patrol while Marisol retrieves a medical crate.','Marisol shares her sponsor parcel with injured crawlers. The audience is divided between admiration and outrage.']},
 {name:'The Neon Cartographers',tag:'EXPLORATION SPECIALISTS',colors:['#697da0','#7961a2'],skin:[1,4],members:2,dogs:0,story:['Two surveyors publish a map of a hidden corridor, saving dozens of crawlers precious minutes.','The cartographers discover an illegal shortcut and narrowly escape the floor’s enforcers.','Their final transmission contains a route to a sealed chamber.']},
 {name:'The Ash Choir',tag:'CONTROVERSIAL RIVALS',colors:['#78615e','#ab8863'],skin:[2,5],members:2,dogs:0,story:['A pair of opportunists steals a sponsor cache while a rival party fights a miniboss.','The Choir broadcasts a duel challenge to every crawler on the floor.','Their alliance fractures over a premium loot box. Viewership spikes.']}
];
function recapScene(g,team,frame){
 g.fillStyle='#111c2a';g.fillRect(0,0,320,144);
 for(let i=0;i<12;i++){g.fillStyle=i%2?'#263746':'#202b38';g.fillRect(i*30,0,28,95)}
 g.fillStyle='#3c4244';g.fillRect(0,95,320,49);g.fillStyle='#20292d';for(let i=0;i<12;i++)g.fillRect(i*30,119,28,2);
 for(let i=0;i<team.members;i++){
 const x=65+i*45+Math.sin(frame*.08+i)*12,y=91+i%2*8;
 const art=crawlerPose('side',Math.floor(frame/3)%16,{skin:team.skin[i],race:'Human',hair:'Crop',shirt:'Long sleeve',shirtColor:team.colors[i],pants:'Trousers',pantsColor:'#3a4149',shoes:'Boots'},{});g.drawImage(art,x,y-52,39,52);
 }
 for(let i=0;i<team.dogs;i++){const x=135+i*40+Math.sin(frame*.11+i)*8,y=110+i%2*7;g.save();g.translate(x,y);g.scale(1.5,1.5);g.fillStyle=['#b28363','#8c817a','#d0bda5'][i];g.fillRect(-9,-12,20,10);g.fillRect(6,-17,11,12);g.fillRect(12,-13,8,6);g.fillRect(7,-21,4,7);g.fillRect(-7,-3,4,7);g.fillRect(7,-3,4,7);g.fillStyle='#1a1b24';g.fillRect(14,-15,2,2);g.fillStyle='#b64548';g.fillRect(5,-10,4,3);g.restore()}
 g.fillStyle='#ffda8a';g.fillRect(7,7,5,5);g.font='bold 9px monospace';g.fillText('REC / UNDERFLOOR NETWORK',17,12);
}
// Fictional network dramatizations are not claims about the player's recorded outcomes.
const recapMontageKinds=['boss','fall','escape','discovery','achievement'];
const recapMontageTitles={boss:'BOSS ENCOUNTER',fall:'SIGNAL LOST',escape:'LAST SECOND ESCAPE',discovery:'HIDDEN CHAMBER',achievement:'AUDIENCE FAVORITE'};
const recapMontageCommentary={boss:'Observe the human trying to negotiate with a creature using a sharp object. Against our predictions, this strategy occasionally works.',fall:'Another fragile contestant has lost the signal. The network regrets the loss of a potentially profitable storyline.',escape:'Apparently the species can run when sufficiently motivated. Note the astonishing refusal to abandon one another.',discovery:'A human has discovered something without our assistance. The research department is investigating this anomaly.',achievement:'Against all statistical projections, a contestant has produced something the audience considers impressive.'};
function recapMontagePlan(floor,highlights=[]){
 const local=Array.isArray(highlights)?highlights.filter(h=>h?.floor===floor&&typeof h.line==='string').slice(0,5):[];
 const classify=line=>/\b(died|dead|fatal|fallen)\b|was killed/i.test(line)?'fall':/escaped|evacuat|saved|surviv|collapse/i.test(line)?'escape':/defeated|boss|keeper|guardian/i.test(line)?'boss':/discover|hidden|map|station|relay/i.test(line)?'discovery':'achievement';
 const used=new Set();
 return recapMontageKinds.map(kind=>{
  const i=local.findIndex((h,i)=>!used.has(i)&&classify(h.line)===kind);
  if(i>=0)used.add(i);
  return {kind,title:recapMontageTitles[kind],recorded:i>=0,caption:i>=0?local[i].line:'Network dramatization · fictional rival footage',commentary:recapMontageCommentary[kind]};
 });
}
function recapMontageFrame(frame,reduced=false){
 const n=Math.max(0,Math.floor(Number.isFinite(frame)?frame:0));
 return {index:Math.floor(n/36)%5,p:reduced?.58:(n%36)/35};
}
function paintRecapMontage(g,team,clip,p,reduced=false){
 const kind=clip.kind,phase=Math.max(0,Math.min(1,p));
 const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
 const colors={boss:'#5b4043',fall:'#34333e',escape:'#514333',discovery:'#334f52',achievement:'#50455e'},accent={boss:'#e5ae79',fall:'#a6a5b4',escape:'#f0c27b',discovery:'#98d9cb',achievement:'#e7d4a0'}[kind];
 g.save();
 try{
  R(0,0,320,144,'#111720');
  for(let i=0;i<10;i++){R(i*32,14,31,88,colors[kind]);R(i*32+2,16,27,2,'#a5a29b28');R(i*32+30,14,1,88,'#131923');for(let j=0;j<3;j++)R(i*32+((j+i)%2)*11,32+j*21,31,1,'#22242a')}
  R(0,100,320,44,'#36363e');for(let i=0;i<10;i++){R(i*32,100,31,2,'#66605a');R(i*32,121,31,1,'#21252c')}
  // Same HD crawler artwork as exploration; staging stays in this isolated canvas.
  const hero=(i,x,y,fall=false)=>{const art=crawlerPose('side',reduced?0:Math.floor(phase*16)%16,{skin:team.skin[i%team.skin.length],race:'Human',hair:'Crop',shirt:'Long sleeve',shirtColor:team.colors[i%team.colors.length],pants:'Trousers',pantsColor:'#3a4149',shoes:'Boots'},{});R(x-4,y-2,38,4,'#10151a77');g.save();g.translate(x+15,y);if(fall)g.rotate(Math.PI*.47);g.drawImage(art,-15,-40,30,40);g.restore()};
  if(kind==='boss'){
   const x=218,y=91;R(x-39,y-4,77,8,'#14161d');R(x-31,y-48,63,45,'#272732');R(x-25,y-61,51,26,'#6b5957');R(x-34,y-43,13,38,'#806b62');R(x+23,y-43,13,38,'#554b52');R(x-23,y-53,13,5,'#e1b17b');R(x+10,y-53,13,5,'#e1b17b');R(x-19,y-15,17,16,'#554b52');R(x+5,y-15,17,16,'#554b52');
   hero(0,55+Math.sin(phase*Math.PI)*48,108);hero(1,32,119);
   if(phase>.35&&phase<.8){for(let i=0;i<8;i++){const a=i*Math.PI/4;R(179+Math.cos(a)*phase*30,73+Math.sin(a)*phase*19,3,2,accent)}R(175,70,8,2,'#f5e2b2');R(178,66,2,10,'#f5e2b2')}
  }else if(kind==='fall'){
   hero(0,145,108,phase>.28);R(204,60,26,46,'#20232c');R(209,54,16,11,'#353845');R(212,60,3,2,'#c59778');R(0,102,320,2,'#161a21');
   if(phase>.5){R(102,45,116,17,'#191d25');g.fillStyle=accent;g.font='bold 10px monospace';g.textAlign='center';g.fillText('TRANSMISSION LOST',160,57)}
  }else if(kind==='escape'){
   R(250,25,48,76,'#1b212a');R(254,29,40,70,'#a7895d');R(260,34,28,65,'#263139');R(263,39,22,59,'#536b62');R(270,53,8,5,'#b5d5b0');
   hero(0,50+phase*159,112);hero(1,20+phase*151,121);
   for(let i=0;i<9;i++)R(18+i*22,19+(i*11+phase*45)%75,4+i%4,3,'#837364');
  }else if(kind==='discovery'){
   R(208,35,65,65,'#18252c');R(213,40,55,59,'#57796f');R(219,46,43,52,'#233b40');R(224,51,33,42,'#73a99e');R(233,57,15,30,'#b7dbba');
   hero(0,86+phase*48,115);hero(1,49,120);
   for(let i=0;i<7;i++)R(230+(i*11)%25,54+(i*7+phase*27)%32,2,2,accent);
  }else{
   hero(0,134,113);hero(1,91,120);
   R(219,73,35,24,'#211d29');R(222,75,29,20,'#927352');R(222,75,29,5,'#d3ad67');R(234,82,5,7,'#f0d096');
   for(let i=0;i<12;i++)R(65+(i*17)%190,24+(i*13+phase*20)%46,2+i%2,2,accent);
  }
  // Letterbox and source attribution; no false player kill/death claims.
  R(0,0,320,17,'#10141c');R(0,124,320,20,'#10141c');R(7,6,5,5,'#d78677');
  g.font='bold 9px monospace';g.textAlign='left';g.fillStyle='#f1d098';g.fillText('UNDERFLOOR NETWORK',17,12);
  g.textAlign='right';g.fillStyle='#b4c7cb';g.fillText(clip.recorded?'ILLUSTRATED EVENT':'DRAMATIZATION',313,12);
  g.textAlign='left';g.fillStyle=accent;g.font='bold 11px monospace';g.fillText(clip.title,8,137);
  g.textAlign='right';g.font='8px monospace';g.fillText('AUDIENCE RECAP',312,137);
  if(!reduced&&phase<.08){g.globalAlpha=(.08-phase)*5;R(0,17,320,107,'#10141c')}
 }finally{g.restore()}
}
const EVACUATION_SECONDS=300;
function evacuationOpen(seconds){return Number.isFinite(seconds)&&seconds>0&&seconds<=EVACUATION_SECONDS}
function arrivalRecapRemaining(hold=state.recapHold,floor=state.floor,now=Date.now()){
 if(!hold||floor<2||hold.fromFloor!==floor-1||!Number.isFinite(hold.endsAt))return 0;
 const remaining=hold.endsAt-now;
 return remaining>0&&remaining<=(EVACUATION_SECONDS+5)*1000?remaining:0;
}
function holdForArrivalRecap(hold){
 if(!arrivalRecapRemaining(hold))return false;
 const q=state.sanctuaries?.[0];
 if(!q?.door)return false;
 state.recapHold={fromFloor:hold.fromFloor,endsAt:hold.endsAt};
 if(!state.hall)enterHall(q);
 return !!state.hall;
}
function updateArrivalRecap(){
 if(!state.recapHold)return;
 const remaining=arrivalRecapRemaining();
 if(remaining){
   updateCollapseDisplay();
   return;
 }
 const previousFloor=state.recapHold.fromFloor;
 delete state.recapHold;
 if($('#rivalScene')?.dataset.recapFloor===String(previousFloor))closeModal();
 render();persistCampaign();notify('RECAP ENDED · SANCTUARY EXIT OPEN');
}
function recapFloor(){
 if(state.chapter!=='mine'||state.dead||bossFight||!state.hall||activeBasicRefuge())return null;
 if(arrivalRecapRemaining())return state.recapHold.fromFloor;
 return evacuationOpen(state.collapseLeft)?state.floor:null;
}
function recapAvailable(){return recapFloor()!==null}
function safeRoomTV(){
 if(!state.hall)return;
 const floor=recapFloor();
 if(floor!==null){rivalBroadcast(floor,closeModal);return}
 notify('TV standby · broadcast begins at five minutes remaining.');
}
function rivalBroadcast(f,back=closeModal){
 if(f!==recapFloor()){notify('Recaps are available on safe-room TVs during the final five minutes.');return;}
 const s=season();s.episodes??={};const key=String(f);
 const ep=s.episodes[key]??={team:(f-1)%broadcastTeams.length,part:Math.min(2,Math.floor((f-1)/6)),fans:120+f*90+Math.floor(Math.random()*150)};
 const team=broadcastTeams[ep.team];if(state.pendingRivalRecap===f)delete state.pendingRivalRecap;persistCampaign();
 showModal('<section class="tv-recap"><small>UNDERFLOOR NETWORK · FLOOR '+f+' · AUDIENCE RECAP</small><h2>'+safeAttr(team.name)+'</h2><canvas id="rivalScene" width="320" height="144" aria-label="Animated rival crawler broadcast"></canvas><div class="tv-lower"><b>'+team.tag+'</b><span>'+ep.fans.toLocaleString()+' viewers</span></div><p>'+safeAttr(team.story[ep.part])+'</p><p id="recapMontageCaption" class="tv-commentary" aria-live="off"></p><p class="tv-commentary">AI: Humanity was apparently the best Earth could offer. How generous of the network to give this remarkably unprepared species a second chance.</p>'+button('recapExit','Return to your crawl')+'</section>');
 const canvas=$('#rivalScene'),g=canvas.getContext('2d');canvas.dataset.recapFloor=String(f);g.imageSmoothingEnabled=false;let frame=0;
 const clips=recapMontagePlan(f,s.highlights),captionNode=$('#recapMontageCaption');let shown=-1;
 const advance=()=>{if(!canvas.isConnected||!modalOpen())return;const reduced=ambientMotion.matches,shot=recapMontageFrame(frame,reduced),clip=clips[shot.index];
  if(g)paintRecapMontage(g,team,clip,shot.p,reduced);
  if(shown!==shot.index){shown=shot.index;captionNode.textContent=clip.title+' · '+clip.caption+' — AI: '+clip.commentary}
  frame+=reduced?36:1;setTimeout(advance,reduced?3060:85);
 };advance();$('#recapExit').onclick=back;
}
function replayHighlights(){
 if(!recapAvailable()){notify('The safe-room TV broadcasts during the final five minutes.');return}
 const clips=season().highlights.slice(0,3).reverse();if(!clips.length)return;
 const started=performance.now();
 showModal('<small>GUILD SHORTWAVE · TEN-SECOND RECAP</small><h2>Tonight underground</h2><div id="recapClip" class="ai-box"></div>'+button('recapBack','Return to terminal'));
 const frame=$('#recapClip');$('#recapBack').onclick=onAir;
 function next(){if(!frame.isConnected||$('#modal').classList.contains('hidden'))return;
   const elapsed=performance.now()-started;if(elapsed>=10000){onAir();return}
   const h=clips[Math.floor(elapsed*clips.length/10000)];frame.textContent='Floor '+h.floor+' · '+h.line;setTimeout(next,250)}
 next();
}
function onAir(){
 const s=season(),contract=s.contract;
 showModal('<small>GUILD SHORTWAVE · AUDIENCE FEED</small><h2>On air</h2><p>'+s.fans+' followers</p><h3>Last broadcast</h3>'+
 (s.highlights.length?s.highlights.slice(0,3).map(h=>'<p>F'+h.floor+' · '+safeAttr(h.line)+'</p>').join(''):'<p>The recorder is waiting for your first field report.</p>')+
 ''+(s.medical?button('fanGift','Claim fan-voted medical parcel'):'')+
 button('rivalRecap','Go to the safe-room TV')+button('questJournal','Campaign objectives')+'<h3>Open-channel sponsor</h3><p>Broadcast your position. Patrols can detect you from farther away until you defeat a roaming miniboss. Payment is a Gold loot box.</p>'+
 button('liveDeal',contract==='live'?'Cancel broadcast':contract==='paid'?'Contract paid':'Accept broadcast contract',contract==='paid')+button('fieldBook','Read shift notes'));
 if($('#playRecap'))$('#playRecap').onclick=replayHighlights;
 $('#rivalRecap').onclick=()=>{closeModal();notify('Approach the television in the safe room.');};$('#questJournal').onclick=campaignJournal;
 $('#liveDeal').onclick=()=>{s.contract=contract==='live'?'off':'live';persistCampaign();onAir()};
 if($('#fanGift'))$('#fanGift').onclick=()=>{if(!s.medical)return;s.medical=false;giveItem('tonic',2);persistCampaign();onAir()};
 $('#fieldBook').onclick=()=>fieldManual();
}
// Register every corpse before counting living grubs.
// A single earned recovery cache, never starting equipment or an automatic grant.
function seedFirstFloorRecovery(run,enemy){
 if(run.floor!==1||run.chapter!=='mine'||run.firstFloorRecoveryAwarded||enemy.boss||enemy.localBoss||enemy.chief||enemy.hostileCrawler||enemy.type!=='enemy'||enemy.hp>0)return false;
 const contents=enemy.contents??=[{id:'gold',qty:5}];
 for(const id of ['dock-knife-1','tonic'])if(!contents.some(item=>item.id===id))contents.push({id,qty:1});
 run.firstFloorRecoveryAwarded=true;return true;
}
const creatureDeathClocks=new WeakMap();
function markCreatureDeath(e,now=performance.now()){if(!creatureDeathClocks.has(e))creatureDeathClocks.set(e,now);delete e.deathAt;}
function finalizeEnemyDeaths(victims,credited=true){
 const dead=[...new Set(victims)].filter(e=>e?.type==='enemy'&&e.alive&&e.hp<=0);
 for(const e of dead){e.hp=0;e.alive=false;markCreatureDeath(e)}
 for(const e of dead){if(credited){seedFirstFloorRecovery(state,e);broadcastKill(e)}else if(state.floor===2)hatchGrub(e)}
 return dead;
}
function broadcastKill(e){
 if(state.chapter==='mine')campaignRecord().kills++;
 if(state.floor===2)hatchGrub(e);
 if(!e.chief)return;
 const s=season();highlight(e.name+' defeated on camera.',24);
 if(s.contract==='live'){s.contract='paid';awardBox('Gold');highlight('Open-channel sponsor paid a Gold loot box.',40)}
}
function expeditionStep(){
 const r=state.relay;if(!r)return;
 const s=season();
 if(state.floor>=3&&state.pet&&!r.petClue&&near(r,6)){
   r.petClue=true;
   if(state.pet.species==='cat'&&entities.some(e=>e.alive&&near(e,6)))caption('Companion signal','Your cat flattens its ears. A patrol is close to the station.',true);
   else if(state.pet.species==='dog')caption('Companion signal','Your dog picks up the scent of another crawler near the station.',true);
   else caption('Companion signal','Your scout has found the field station. Look for the brass dial.',true);
 }
 if(state.floor===2&&near(r,7)&&state.pet&&!s.petWarned&&!orphanedPet()){
   s.petWarned=true;caption('Companion signal',state.pet.species==='dog'?'Your dog noses the pump handle, then looks back toward the stranded crew.':state.pet.species==='cat'?'Your cat refuses the wet grate and picks a dry line toward the pump.':'Your rabbit thumps twice. The dry ledge leads to the pump.',true);
 }
}
function drawRelay(){
 const r=state.relay;if(!r||state.chapter!=='mine')return;
 if(state.floor===2&&!r.used)for(const p of r.water||[]){
   if(!seen[p.y]?.[p.x])continue;const x=p.x*32,y=p.y*32;
   ctx.fillStyle=highWater()?'#2c7fa5b8':'#34566e88';ctx.fillRect(x,y+4,32,25);
   ctx.fillStyle='#94cdd4';for(let i=0;i<3;i++)ctx.fillRect(x+3+(i*7)%13,y+9+i*6,9,1);
 }
 if(seen[r.y]?.[r.x]){
 const x=r.x*32,y=r.y*32;ctx.fillStyle='#252d32';ctx.fillRect(x+3,y+16,26,14);ctx.fillStyle='#ae8461';ctx.fillRect(x+5,y+11,21,14);
 ctx.fillStyle=r.used?'#93ba91':'#f4cb70';ctx.fillRect(x+7,y+13,8,6);ctx.fillStyle='#435055';ctx.fillRect(x+17,y+15,7,3);
 ctx.fillStyle='#f8d984';ctx.font='bold 10px monospace';ctx.fillText(relayName(),x-6,y+7);
 }
 if(state.floor===2&&r.berth&&seen[r.berth.y]?.[r.berth.x]&&!['saved','following'].includes(state.season?.crew)){
   const p=r.berth;spriteDraw('hero-side',p.x*32+16,p.y*32+25,24,31);
   ctx.fillStyle='#ddc59a';ctx.font='9px monospace';ctx.fillText('TESS',p.x*32,p.y*32-4);
 }
 if(state.floor===2&&state.season?.crew==='following'&&r.trail&&!state.hall)spriteDraw('hero-back',r.trail.x*32+16,r.trail.y*32+24,25,36);
}

const rowanRoute=[[6,3],[7,3],[7,4],[7,5],[6,5],[5,5],[5,4],[5,3]];
let rowanWalk=null;
function rowanPosition(){
 const h=state.hall;if(!h)return null;
 if(!rowanWalk||rowanWalk.hall!==h)rowanWalk={hall:h,index:0,next:0,progress:0,rest:1.5};
 const r=rowanWalk,[x,y]=rowanRoute[r.index],[nx,ny]=rowanRoute[r.next];
 return {x:x+(nx-x)*r.progress,y:y+(ny-y)*r.progress,moving:r.index!==r.next,dx:nx-x};
}
function rowanBlocks(x,y){
 if(!state.hall)return false;rowanPosition();
 return [rowanWalk.index,rowanWalk.next].some(i=>rowanRoute[i][0]===x&&rowanRoute[i][1]===y);
}
function advanceRowan(dt){
 if(!state.hall||activeBasicRefuge()||sanctuaryWing())return;const p=rowanPosition(),r=rowanWalk,h=state.hall;
 if(modalOpen()||state.dead)return;
 if(r.index!==r.next){r.progress=Math.min(1,r.progress+dt*2);if(r.progress===1){r.index=r.next;r.progress=0;r.rest=1.1}return}
 if(Math.hypot(p.x-h.x,p.y-h.y)<=1.6){r.rest=.8;if(!step&&!r.greeted&&(!state.rowanIntroduced||personalMenusLocked()||identityRegistrationRequired(state.floor,state.identityLocked))){r.greeted=true;guildMaster()}return}
 r.greeted=false;
 r.rest-=dt;if(r.rest>0)return;
 const next=(r.index+1)%rowanRoute.length,[x,y]=rowanRoute[next];
 if((x===h.x&&y===h.y)||(step&&step.nx===x&&step.ny===y)){r.rest=.4;return}
 r.next=next;r.progress=0;
}
const sanctuaryWings={
 dorm:{name:'Sleeping quarters',color:'#6d6058',stations:[{x:3,y:3,kind:'bed',label:'Rest'},{x:9,y:3,kind:'bed',label:'Rest'},{x:10,y:6,kind:'partyCare',label:'Party care'}],furniture:[[3,3],[3,4],[9,3],[9,4],[2,6],[10,6]]},
 lounge:{name:'Broadcast lounge',color:'#514c65',stations:[{x:6,y:2,kind:'tv',label:'Watch TV'},{x:3,y:4,kind:'partyCare',label:'Party talk'}],furniture:[[6,2],[3,4],[4,4],[8,4],[9,4]]},
 kitchen:{name:'Kitchen and dining hall',color:'#705c48',stations:[{x:3,y:2,kind:'meal',label:'Hot meal'}],furniture:[[2,2],[3,2],[4,2],[3,5],[4,5],[8,5],[9,5]]},
 wash:{name:'Washrooms and showers',color:'#536c70',stations:[{x:3,y:2,kind:'wash',label:'Wash up'},{x:9,y:2,kind:'wash',label:'Shower'}],furniture:[[2,2],[3,2],[8,2],[9,2],[2,4],[10,4]]},
 storage:{name:'Supply and locker room',color:'#4f6159',stations:[{x:3,y:3,kind:'locker',label:'Locker'},{x:9,y:3,kind:'chest',label:'Supplies'},{x:10,y:5,kind:'supplyExchange',label:'Trade'}],furniture:[[3,3],[9,3],[2,3],[10,3],[2,5],[10,5]]}
};
const sanctuaryDoors=[{x:0,y:6,wing:'dorm',label:'Sleeping quarters'},{x:12,y:6,wing:'storage',label:'Supply room'},{x:6,y:1,wing:'lounge',label:'Broadcast lounge'},{x:0,y:4,wing:'kitchen',label:'Kitchen'},{x:12,y:4,wing:'wash',label:'Washrooms'}];
// Keep the protected north lounge and central services fixed. Newly generated
// secondary refuges use three distinct side-wing arrangements; old saves use 0.
const sanctuaryHallOrders=[
 ['dorm','storage','lounge','kitchen','wash'],
 ['kitchen','wash','lounge','storage','dorm'],
 ['storage','dorm','lounge','wash','kitchen'],
 ['wash','kitchen','lounge','dorm','storage']
];
function sanctuaryHallLayoutFor(floor,index){return index===0?0:1+((Math.max(1,floor)+index-2)%3)}
function sanctuaryDoorLayout(variant=0){
 const order=sanctuaryHallOrders[variant]||sanctuaryHallOrders[0];
 return sanctuaryDoors.map((slot,i)=>({...slot,wing:order[i],label:sanctuaryDoors.find(d=>d.wing===order[i]).label}));
}
function activeSanctuaryDoors(h=state.hall){if(activeBasicRefuge(h))return [];return sanctuaryDoorLayout(state.sanctuaries?.[h?.index]?.hallLayout)}

const basicRefugeStations=[{x:3,y:2,kind:'meal',label:'Hot meal'},{x:9,y:2,kind:'wash',label:'Wash up'}];
function sanctuaryKindFor(floor,index){return index>=2&&(floor+index)%3===0?'basic':'guild'}
function basicRefuge(q){return q?.refugeKind==='basic'}
function basicRefugeWalkable(x,y){return x===6&&y===8||x>=2&&x<=10&&y>=2&&y<=7&&!basicRefugeStations.some(s=>s.x===x&&s.y===y)}
function activeBasicRefuge(h=state.hall){return basicRefuge(state.sanctuaries?.[h?.index])}

// Optional solid partitions for newly generated sanctuaries; absent versions retain legacy geometry.
const sanctuaryPartitionPatterns=[[],[[5,3],[5,4]],[[7,3],[7,4]],[[3,6],[4,6],[8,6],[9,6]],[[4,3],[4,4],[8,3],[8,4]],[[2,5],[3,5],[9,5],[10,5]],[[5,5],[5,6],[7,5],[7,6]]];
function sanctuaryLayoutFor(floor,index){return 1+(floor+index-1)%(sanctuaryPartitionPatterns.length-1)}
function sanctuaryWingLayout(kind,variant=0){
 const base=sanctuaryWings[kind];if(!base)return null;
 const pattern=sanctuaryPartitionPatterns[variant]||sanctuaryPartitionPatterns[0];
 const partitions=pattern.filter(([x,y])=>!base.furniture.some(([a,b])=>a===x&&b===y)&&!base.stations.some(s=>s.x===x&&s.y===y));
 return {...base,partitions,furniture:base.furniture.concat(partitions)};
}
function sanctuaryWing(){if(activeBasicRefuge())return null;return sanctuaryWingLayout(state.hall?.wing,state.sanctuaries?.[state.hall?.index]?.interiorLayout)}
function paintSanctuaryPartition(g,x,y,kind){
 const px=x*32,py=y*32;
 const R=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(px+a,py+b,w,h)};
 const accent=({dorm:'#777986',lounge:'#986c82',kitchen:'#aa8e62',wash:'#83a8ad',storage:'#718b78'})[kind]||'#8a8275';
 R(2,6,28,23,'#211f26');R(3,-8,26,32,'#494550');R(5,-6,22,4,accent);
 R(5,0,22,20,'#625b60');R(7,2,18,16,'#37353e');R(9,4,14,12,accent);
 R(3,24,26,3,'#9c8b75');R(3,-8,3,32,'#b3a58e');R(26,-8,3,32,'#2c292f');
}
function switchSanctuaryWing(wing){const h=state.hall;if(!h)return;const old=h.wing;h.wing=wing||null;const door=activeSanctuaryDoors(h).find(p=>p.wing===old);h.x=wing?6:door?.x===0?1:door?.x===12?11:6;h.y=wing?7:door?.y===1?2:door?.y||6;step=null;clearMovement();visualX=h.x;visualY=h.y;persistCampaign();render()}
const residentRoster=[
 {name:'Niko',seed:180,rooms:['dorm','kitchen','wash'],line:'I needed a few minutes away from the noise.'},
 {name:'Sera',seed:181,rooms:['lounge','dorm','kitchen'],line:'Maybe someone I know made it.'},
 {name:'Dane',seed:182,rooms:['lounge','storage','dorm'],line:'The audience never sees what happens between fights.'},
 {name:'Mika',seed:183,rooms:['kitchen','wash','dorm'],line:'A hot meal makes this place feel almost normal.'},
 {name:'Oren',seed:184,rooms:['storage','kitchen','lounge'],line:'Keep a spare tonic. You never know when you will need it.'}
];
const residentSeats=[[3,3],[9,3],[3,6],[9,6],[7,5]];
const residentPersonalities={
 Niko:{title:'Cautious scout',story:'I used to inspect bridges around the Sound. Now I count exits instead of support beams.',advice:'Keep a wall at your back when you can. Never mistake a quiet corridor for a safe one.',rooms:{dorm:'I am trying to sleep, but every creak sounds like another crawler.',kitchen:'A warm meal helps me think straight.',wash:'Dust gets into everything down here.'}},
 Sera:{title:'Hopeful searcher',story:'My brother and I were separated when the buildings came down. I keep checking every broadcast.',advice:'Search abandoned equipment and listen to other crawlers. A clue may be worth more than a coin.',rooms:{lounge:'I watch the names on the recap. There has to be someone I recognize.',dorm:'I leave my pack ready in case someone brings news.',kitchen:'I am saving a little food for the next person through the door.'}},
 Dane:{title:'Practical builder',story:'I repaired machinery before the collapse. Now I patch anything that might keep us alive.',advice:'Inspect your equipment condition and save materials for repairs. A broken tool will not help in a fight.',rooms:{lounge:'The cameras never show the work it takes to survive.',storage:'Someone has to organize the scrap before it disappears.',dorm:'Even a good barricade needs someone awake to watch it.'}},
 Mika:{title:'Community cook',story:'My kitchen on the surface fed a whole neighborhood. I am not letting the dungeon change that.',advice:'Eat before a hard fight. A shared ration is also a useful way to earn a stranger’s trust.',rooms:{kitchen:'There is enough broth for another bowl if we stretch it.',wash:'Clean hands matter even when the world is falling apart.',dorm:'I miss the sound of a busy kitchen more than I expected.'}},
 Oren:{title:'Careful quartermaster',story:'I managed inventories on the surface. The stakes are a little higher when the missing stock is medicine.',advice:'Save a health potion for emergencies and check what your equipment actually does.',rooms:{storage:'I am counting the supplies. We cannot afford to waste them.',kitchen:'Trade fairly and people will remember you.',lounge:'I want to know when we can safely leave, not who got the highest score.'}}
};
function residentSchedulePhase(seed,seconds){
 return Math.floor((Math.max(0,900-seconds)+((Math.max(0,seed-180)%5)*13))/90);
}
function residentContextLine(base,record,seconds){
 const persona=residentPersonalities[base.name];
 if(seconds<=120)return 'I have to get to the stairs now.';
 if(seconds<=300)return 'The recap is live. We should leave enough time to reach the stairs.';
 const room=persona?.rooms[record.wing]||base.line;
 return (record.talked?'Good to see you again. ':'')+room+(record.shared?' Thanks for the ration earlier.':'')+(record.request?.done?' Your help made a difference here.':'');
}
function residentDestination(p,seconds){return seconds<=120?'departed':seconds<=300?'lounge':p.rooms[residentSchedulePhase(p.seed||180,seconds)%p.rooms.length]}
function sanctuaryDecorVariant(floor,index,wing){
 const themes=['nautical','botanical','industrial','celestial','apothecary','cartographic'];
 const id=((3*(floor-1)+index)%themes.length+themes.length)%themes.length;
 const accents=['#83b0b3','#a4bf74','#daa155','#9fa5df','#c49dba','#d6bc8e'];
 const woods=['#28494b','#465641','#624938','#3c4159','#594757','#554937'];
 return {theme:themes[id],accent:accents[id],wood:woods[id],pattern:(id+['dorm','lounge','kitchen','wash','storage'].indexOf(wing)+6)%3};
}
function paintSanctuaryDecor(g,decor){
 const R=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 const {theme,accent,wood,pattern}=decor;
 for(const x of [85,267]){
  R(x,18,64,23,'#222129');R(x+2,20,60,19,wood);R(x+2,20,60,1,accent);
  if(theme==='nautical'){for(let j=0;j<3;j++){R(x+6+j*17,23,12,13,accent);R(x+8+j*17,25,8,9,'#315565')}}
  else if(theme==='botanical'){for(let j=0;j<4;j++){R(x+6+j*14,32,8,5,'#a47153');R(x+9+j*14,24,2,8,accent);R(x+5+j*14,26,10,4,accent)}}
  else if(theme==='industrial'){R(x+6,25,52,10,'#293138');for(let j=0;j<5;j++){R(x+9+j*10,27,4,4,j%2?'#dc725e':accent)}}
  else if(theme==='celestial'){for(let j=0;j<8;j++)R(x+5+j*7,23+(j*5)%13,2,2,accent);R(x+29,26,8,8,'#e2d9b5');R(x+33,26,5,6,wood)}
  else if(theme==='apothecary'){for(let j=0;j<5;j++){R(x+6+j*11,26,7,10,j%2?accent:'#9ab9a4');R(x+8+j*11,23,3,4,'#cdb17e');R(x+7+j*11,30,5,2,'#e1d8bb')}}
  else{for(let j=0;j<3;j++){R(x+7+j*17,23,13,13,'#d7c7a2');R(x+9+j*17,26,8,1,wood);R(x+11+j*17,30,6,1,wood)}}
 }
 // Flat rug motifs leave collision and interaction geometry unchanged.
 for(let y=119;y<240;y+=16){
  if(pattern===0){R(197,y,22,1,accent);R(205,y+3,6,2,accent)}
  else if(pattern===1){R(191,y,4,3,accent);R(221,y,4,3,accent)}
  else{R(202,y,12,2,accent);R(207,y-3,2,8,accent)}
 }
}
function sanctuaryResidentSpawn(wing,seat,occupied,walkable){
 if(wing==='departed')return seat;
 const candidates=[];
 for(let y=2;y<=7;y++)for(let x=1;x<=11;x++)if(walkable(wing,x,y)&&!occupied(x,y,wing))candidates.push([x,y]);
 candidates.sort((a,b)=>Math.abs(a[0]-seat[0])+Math.abs(a[1]-seat[1])-Math.abs(b[0]-seat[0])-Math.abs(b[1]-seat[1])||a[1]-b[1]||a[0]-b[0]);
 return candidates[0]||null;
}
function sanctuaryArrivalDue(run,index,rosterIndex){
 if(run.chapter!=='mine'||run.guildTrained!==true||run.dead||run.collapseLeft<=120)return false;
 const elapsed=Math.max(0,900-(Number.isFinite(run.collapseLeft)?run.collapseLeft:900));
 const delay=(run.floor===1?180:90)+rosterIndex*(run.floor===1?75:60)+Math.min(60,index*15);
 return elapsed>=delay;
}
function stageSanctuaryArrivals(q,h,run,roster,walkable,moving=null){
 if(!q||!h||basicRefuge(q))return 0;
 q.residents??=[];let added=0;
 for(const [i,p] of roster.entries()){
  if(q.residents.some(v=>v.name===p.name)||!sanctuaryArrivalDue(run,h.index,i))continue;
  const wing=residentDestination(p,run.collapseLeft);
  if(wing==='departed')continue;
  const occupied=(x,y,w)=>q.residents.some(v=>!v.recruited&&v.wing===w&&v.x===x&&v.y===y)||(h.wing===w&&(h.x===x&&h.y===y||moving?.nx===x&&moving?.ny===y));
  // Prefer the entry side of the room and never spawn on the crawler or its destination.
  const spot=sanctuaryResidentSpawn(wing,[i%2?7:5,7],occupied,walkable);
  if(!spot)continue;
  q.residents.push({name:p.name,wing,x:spot[0],y:spot[1],wait:1.8,arrivedAt:Math.max(0,900-run.collapseLeft)});
  added++;
 }
 return added;
}
function sanctuaryResidents(h=state.hall){
 if(!h?.wing)return [];const q=state.sanctuaries?.[h.index];if(!q)return [];
 return (q.residents||[]).filter(p=>p.wing===h.wing&&!p.recruited&&residentRoster.some(b=>b.name===p.name)).map(p=>{const base=residentRoster.find(b=>b.name===p.name);return {...base,...p,kind:'resident',label:'Talk to '+p.name,line:residentContextLine(base,p,state.collapseLeft)}});
}
function residentTile(wing,x,y){return x>=1&&x<=11&&y>=2&&y<=7&&!(x===6&&y>=6)&&!sanctuaryWingLayout(wing,state.sanctuaries?.[state.hall?.index]?.interiorLayout)?.furniture.some(([a,b])=>a===x&&b===y)}
// Route residents around furniture instead of greedily walking into corners.
function residentRoute(wing,x,y,goal,occupied){
 const queue=[{x,y,first:null}],seen=new Set([x+','+y]);let best=null,score=Infinity;
 for(let i=0;i<queue.length;i++){const p=queue[i],d=Math.abs(p.x-goal[0])+Math.abs(p.y-goal[1]);
  if(residentTile(wing,p.x,p.y)&&!occupied(p.x,p.y,wing)&&d<score){best=p;score=d;if(d===0)break}
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=p.x+dx,ny=p.y+dy,key=nx+','+ny;if(seen.has(key)||!residentTile(wing,nx,ny)||occupied(nx,ny,wing))continue;seen.add(key);queue.push({x:nx,y:ny,first:p.first||[nx,ny]})}
 }
 return best?.first||null;
}
function advanceSanctuaryResidents(dt){
 const h=state.hall,q=h&&state.sanctuaries?.[h.index];if(!q||basicRefuge(q)||modalOpen()||state.dead)return;
 const arrivals=stageSanctuaryArrivals(q,h,state,residentRoster,residentTile,step);
 if(arrivals){persistCampaign();miniDrawTime=-Infinity;}
 for(const p of q.residents||[]){
 const i=residentRoster.findIndex(b=>b.name===p.name),base=residentRoster[i];if(!base||p.recruited)continue;
 p.wait=(p.wait||0)-dt;if(p.wait>0)continue;p.wait=1.8+i*.25;
 const target=residentDestination(base,state.collapseLeft);
 if(target==='departed'){p.wing=target;continue}
 const occupied=(x,y,wing)=>q.residents.some(v=>v!==p&&!v.recruited&&v.wing===wing&&v.x===x&&v.y===y)||(h.wing===wing&&(h.x===x&&h.y===y||step?.nx===x&&step?.ny===y));
 if(target!==p.wing){const spot=[[5,7],[7,7],[4,7],[8,7]].find(([x,y])=>residentTile(target,x,y)&&!occupied(x,y,target));if(spot){p.wing=target;delete p.walkVisual;p.facing='down';p.flip=false;[p.x,p.y]=spot}continue}
 const seat=residentSeats[i],goal=target==='lounge'&&state.collapseLeft<=300?seat:base.rooms[0]===target?seat:[5+i%3,3+i%2];
 const next=residentRoute(target,p.x,p.y,goal,occupied);
 if(next){const [nx,ny]=next;p.walkVisual={x:p.x,y:p.y,at:performance.now()};p.facing=nx!==p.x?'side':ny<p.y?'up':'down';p.flip=nx<p.x;[p.x,p.y]=[nx,ny]}
 }
}
function guildStation(){const h=state.hall;if(!h)return;if(activeBasicRefuge(h))return basicRefugeStations.find(s=>Math.hypot(s.x-h.x,s.y-h.y)<=1.6);const wing=sanctuaryWing();if(wing)return [...wing.stations,...sanctuaryResidents(h)].filter(s=>Math.hypot(s.x-h.x,s.y-h.y)<=1.6).sort((a,b)=>Math.hypot(a.x-h.x,a.y-h.y)-Math.hypot(b.x-h.x,b.y-h.y))[0];const t=hallStyles[hallTheme(h)],rowan=rowanPosition();return [...guildStations.filter(s=>s.kind!=='master'),{...rowan,kind:'master',label:'Talk'},{x:t.x,y:t.y,kind:"discovery",label:t.object}].filter(s=>Math.hypot(s.x-h.x,s.y-h.y)<=1.6).sort((a,b)=>Math.hypot(a.x-h.x,a.y-h.y)-Math.hypot(b.x-h.x,b.y-h.y))[0]}
function personalMenusLocked(){return state.guildTrained!==true}
function lockHint(){
  if(state.hall||state.chapter==='surface'||state.chapter==='create'){notify(state.hall?'Walk up the rug and tap Interact beside Rowan.':'Descend into the mine to meet Guild Master Rowan.');return}
  const doors=(state.sanctuaries||[]).map(q=>q.door||q).sort((a,b)=>Math.hypot(a.x-state.x,a.y-state.y)-Math.hypot(b.x-state.x,b.y-state.y));
  const q=doors[0];notify(q?'Guild induction: nearest sanctuary at X '+q.x+', Y '+q.y+' (green on map).':'Speak to Guild Master Rowan in a sanctuary.');
}
function hallCommonWalkable(theme,x,y){
 if(sanctuaryDoors.some(p=>p.x===x&&p.y===y))return true;
 if(hallFurniture[theme].some(([a,b])=>a===x&&b===y))return false;
 const t=hallStyles[theme];if(x===t.x&&y===t.y)return false;
 return (x===6&&y===8)||(x>=1&&x<=11&&y>=2&&y<=7&&!guildStations.some(s=>s.kind!=='master'&&s.x===x&&s.y===y));
}
function hallWalkable(x,y){
 if(activeBasicRefuge())return basicRefugeWalkable(x,y);
 const wing=sanctuaryWing();if(wing)return x===6&&y===8||x>=1&&x<=11&&y>=2&&y<=7&&!wing.furniture.some(([a,b])=>a===x&&b===y)&&!sanctuaryResidents().some(p=>p.x===x&&p.y===y);return !rowanBlocks(x,y)&&hallCommonWalkable(hallTheme(),x,y);
}
function enterHall(q){
  const index=state.sanctuaries.indexOf(q);
  if(index<0)return;
  if(basicRefuge(q)&&(state.chapter!=='mine'||personalMenusLocked()||!state.rowanIntroduced||identityRegistrationRequired(state.floor,state.identityLocked))){notify('Visit a full-service guild sanctuary to register first.');return}
  if(!q.door||!q.room){
    const outside=[[1,0],[-1,0],[0,-1],[0,1]].map(([dx,dy])=>({x:q.x+dx,y:q.y+dy})).find(p=>!solid(p.x,p.y));
    if(!outside)return;
    q.door={x:q.x,y:q.y};q.legacyExit=outside;
  }
  const dx=q.legacyExit?0:q.door.x<q.room.x?-1:q.door.x>=q.room.x+q.room.w?1:0;
  const dy=q.legacyExit?0:q.door.y<q.room.y?-1:q.door.y>=q.room.y+q.room.h?1:0;
  for(const e of entities){delete e.lastSeen;if(e.pursuit>0){e.pursuit=0;e.avoid=6}}
  resetFollowerTrail();state.hall={index,x:6,y:7,returnX:q.legacyExit?.x??q.door.x+dx,returnY:q.legacyExit?.y??q.door.y+dy};
  state.x=q.x;state.y=q.y;state.facing='up';step=null;clearMovement();cameraX=null;
  visualX=6;visualY=7;
  if(!q.visitedGuild){q.visitedGuild=true;ridiculous('Even Cowards Need a Break')}
  caption(basicRefuge(q)?'Basic refuge':'Guild sanctuary',basicRefuge(q)?'Protected shelter. Food and washroom only. Exit south.':state.chapter==='descent'||!state.guildTrained?'Approach Guild Master Rowan to speak with him.':(q.residents||[]).some(p=>!p.recruited&&p.wing!=='departed')?'The shelter is secure. Other crawlers have found their way here.':'A quiet refuge. The rooms are empty; catch your breath before going back out.',true);
  captureSafeCheckpoint();persistCampaign();render();
}
function leaveHall(){
  if(arrivalRecapRemaining()){
    state.hall.x=6;state.hall.y=7;clearMovement();visualX=6;visualY=7;
    notify('The safe-room exit opens when the episode recap ends.');return;
  }
  if(!state.rowanIntroduced||personalMenusLocked()||identityRegistrationRequired(state.floor,state.identityLocked)){
    state.hall.x=6;state.hall.y=7;clearMovement();visualX=6;visualY=7;notify('Approach Rowan and complete your registration before leaving.');return;
  }
  if(state.chapter==='descent'){state.chapter='mine';state.hall=null;generate();caption('The Underfloor AI','Broadcast live. Achievements and reward boxes are now active. Find the keeper and survive.',true);activateCrawlAwards();delete state.pendingRivalRecap;persistCampaign();return}
  const h=state.hall;resetFollowerTrail();state.x=h.returnX;state.y=h.returnY;state.hall=null;$('#objective').textContent='FIND THE STAIRS • SURVIVE';
  step=null;clearMovement();visualX=state.x;visualY=state.y;cameraX=null;
  reveal();persistCampaign();render();notify('Back in the dungeon');
}
function hallTutorial(page=state.guildLesson||0,review=false){
  if(!state.hall)return;
  page=Math.max(0,Math.min(3,page));
  const [heading,line]=guildLessons[page];
  dialogueFrame('Guild Master Rowan',heading+' — '+line,rowanProfile(),[{label:page<3?'Continue':review?'Done':'Finish induction & unlock menu',run:()=>{
    if(page<3){if(!review){state.guildLesson=page+1;persistCampaign()}hallTutorial(page+1,review);return}
    if(!review){state.guildTrained=true;delete state.guildLesson;unlock('Guild inductee');persistCampaign();openTab('journal')}
    closeModal();caption('Guild Master Rowan',review?'My door is always open.':'You’re on the guild register. Your backpack, map, skills and party menu are ready.',true);render();persistCampaign();
  }}],'INDUCTION · '+(page+1)+' / 4');
}
function recordGuardian(floor,name,turns,guards){
  state.guardianRecord??=[];
  if(!state.guardianRecord.some(row=>row.floor===floor))state.guardianRecord.push({floor,name,turns,guards});
}
function guildReview(){
  const records=[...(state.guardianRecord||[])];
  records.sort((a,b)=>b.floor-a.floor);
  showModal('<h2>Guardian field notes</h2>'+(records.length?'<label>Completed encounter <select id="guildFight">'+records.map((r,i)=>'<option value="'+i+'">'+safeAttr(r.name)+' · F'+r.floor+'</option>').join('')+'</select></label><p id="guildTip"></p>':'<p>Win a guardian battle and come back. We’ll go over its attacks together.</p>')+'<button id="guildBack" class="widebtn">Back</button>');
  if(records.length){
    const select=$('#guildFight');const read=()=>{
      const r=records[Number(select.value)];
      const advice=r.floor%9===6?'Guard against Venom Bite to prevent poison.':r.floor%9===0?'Guard against Mana Drain to protect your spell reserve.':r.floor>3?'Guard against Armor Shatter. Use quieter turns to land a hit.':'Watch for Devastating Strike on every third turn. Save Guard or your one-use arena trap for that turn.';
      $('#guildTip').textContent=(r.turns?'You won in '+r.turns+' turns and guarded '+r.guards+' times. ':'')+advice;
    };select.onchange=read;read();
  }
  $('#guildBack').onclick=guildMaster;
}
function guildIdentity(){
 if(state.identityLocked||state.floor<3)return;
 const races=ancestries,classes=Object.keys(skillPaths);
 showModal('<small>FLOOR 3 · GUILD OF ASCENSION</small><h2>Choose your new identity</h2><p>Rowan: Your race determines your innate gifts. Your class determines your combat techniques and skill tree. Both are permanent for this campaign.</p><label>Race<select id="ascRace">'+races.map(r=>'<option>'+r+'</option>').join('')+'</select></label><canvas id="ascPreview" width="96" height="128" aria-label="Race preview"></canvas><p id="ascPerks"></p><label>Class<select id="ascClass">'+classes.map(c=>'<option>'+c+'</option>').join('')+'</select></label><p id="ascClassInfo"></p><button class="widebtn" id="ascConfirm">Review selection</button>');
 const preview=()=>{const r=$('#ascRace').value,c=$('#ascClass').value,g=$('#ascPreview').getContext('2d');g.clearRect(0,0,96,128);g.imageSmoothingEnabled=false;g.drawImage(crawlerPose('down',0,{...state.character,race:r}),0,0,96,128);$('#ascPerks').textContent=perkText(r);$('#ascClassInfo').textContent=skillPaths[c].bonus+' · '+skillPaths[c].nodes.map(n=>n[0]).join(', ')};
 $('#ascRace').value=races.includes(state.character?.race)?state.character.race:'Human';$('#ascClass').value=classes.includes(state.specialization)?state.specialization:'Vanguard';$('#ascRace').onchange=preview;$('#ascClass').onchange=preview;preview();
 $('#ascConfirm').onclick=()=>{const r=$('#ascRace').value,c=$('#ascClass').value;showModal('<h2>Confirm permanent identity</h2><p>'+r+' · '+c+'</p><p>'+perkText(r)+' · '+skillPaths[c].bonus+'</p><button class="widebtn" id="ascLock">Confirm for this campaign</button><button class="widebtn" id="ascBack">Change selection</button>');$('#ascBack').onclick=guildIdentity;$('#ascLock').onclick=()=>{if(state.identityLocked)return;state.character={...state.character,race:r};for(const [k,v] of Object.entries(racePerks[r])){state[k]=(state[k]||0)+v;if(k==='maxHp')state.hp+=v;if(k==='maxMp')state.mp+=v}if(state.specialization!==c){if(state.specialization)removeClass();state.specialization=c;applyClassBonus(c,1)}state.identityLocked=true;state.guildTrained=true;state.hp=Math.min(state.hp,state.maxHp);state.mp=Math.min(state.mp,state.maxMp);persistCampaign();closeModal();render();caption('Guild Master Rowan','Your identity is sealed. Make it count.',true);persistCampaign()}};
}
let rowanArt;
function ratMasterArt(){
 if(rowanArt)return rowanArt;
 const canvas=document.createElement('canvas');canvas.width=48;canvas.height=64;const g=canvas.getContext('2d');
 const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 const poly=(color,points)=>{g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 poly('#17151c',[[5,63],[8,39],[15,30],[9,19],[6,9],[10,3],[18,5],[23,12],[30,8],[37,4],[43,8],[41,20],[35,29],[40,38],[45,63]]);
 poly('#9a574b',[[9,9],[12,6],[18,9],[20,17],[13,21],[9,16]]);poly('#d59289',[[11,10],[14,9],[17,15],[13,17]]);
 poly('#9a574b',[[32,11],[37,7],[40,10],[39,17],[34,20]]);rect(35,10,4,6,'#d59289');
 poly('#78665e',[[15,16],[21,11],[30,11],[35,16],[36,23],[29,33],[20,33],[12,25]]);
 poly('#ad9682',[[16,16],[22,13],[27,14],[23,20],[16,24],[13,21]]);
 poly('#51434a',[[27,14],[33,17],[35,24],[29,29],[26,22]]);
 rect(16,21,7,3,'#291f24');rect(28,21,6,3,'#291f24');rect(19,22,2,1,'#ffd28c');rect(29,22,2,1,'#ffd28c');
 poly('#c0aa98',[[20,24],[29,24],[33,29],[29,35],[21,35],[17,30]]);rect(23,27,6,3,'#392a32');rect(24,32,4,1,'#59454a');
 rect(8,28,10,1,'#c4b9ad');rect(7,31,11,1,'#c4b9ad');rect(32,28,10,1,'#c4b9ad');rect(33,31,10,1,'#c4b9ad');
 poly('#6b2837',[[14,34],[20,37],[26,40],[33,34],[39,40],[42,59],[34,63],[10,63],[8,50]]);
 poly('#a84c4c',[[14,36],[20,38],[26,46],[19,53],[11,51]]);poly('#492333',[[33,36],[38,42],[40,58],[31,63],[26,52]]);
 poly('#d2b78e',[[17,34],[24,38],[31,34],[34,37],[25,47],[13,37]]);
 rect(12,51,26,5,'#c09b62');rect(23,51,5,5,'#eee0ad');rect(15,57,3,7,'#481f2c');rect(32,57,3,7,'#481f2c');
 rect(43,28,3,36,'#4c3027');rect(44,28,1,36,'#c39c62');rect(42,27,5,3,'#e2bc79');rect(38,44,7,5,'#9e8272');
 rowanArt=canvas;return canvas;
}
function rowanProfile(){return {skin:3,race:'Ratfolk',job:'Guild master',ratMaster:true,hair:'Crop',shirt:'Tunic',shirtColor:'#725b43',pants:'Trousers',pantsColor:'#383b47',shoes:'Boots',gear:{}}}
function rowanIntroduction(page=0,review=false){
 if(!state.hall)return;
 const lines=[
 'My name is Rowan. Before I wore these robes, I was a crawler, just like you. I survived twelve floors in a previous crawl. That was a different dungeon, and I cannot tell you what lies ahead in this one.',
 'I reached floor thirteen, but I never made it past it. When I had nothing left, the dungeon offered me a deal: surrender my place in the crawl and serve as a guild master. I accepted. I am still here because of that bargain.',
 'I cannot win your battles for you, but I can teach you how to survive them. Learn from my mistakes, trust carefully, and never let the audience decide what your life is worth.'
 ];
 page=Math.max(0,Math.min(lines.length-1,page));
 dialogueFrame('Guild Master Rowan',lines[page],rowanProfile(),[{label:page<2?'Continue listening':'Thank you, Rowan',run:()=>{
 if(page<2){if(!review){state.rowanIntroPage=page+1;persistCampaign()}rowanIntroduction(page+1,review);return}
 state.rowanIntroduced=true;delete state.rowanIntroPage;persistCampaign();guildMaster();
 }}],'THE SURVIVOR · '+(page+1)+' / 3');
}
function guildMaster(){
  if(!state.hall)return;
  if(!state.rowanIntroduced){rowanIntroduction(state.rowanIntroPage??0);return}
  if(identityRegistrationRequired(state.floor,state.identityLocked)){dialogueFrame('Guild Master Rowan','Welcome to the Guild of Ascension. It is time to choose your permanent race and class.',rowanProfile(),[{label:'Begin identity registration',run:guildIdentity}],'GUILD OF ASCENSION');return}
  if(personalMenusLocked()){hallTutorial();return}
  const choices=[{label:'Tell me about your old crawl',run:()=>rowanIntroduction(0,true)},{label:'Review defeated guardians',run:guildReview},{label:'Revisit the tutorial',run:()=>hallTutorial(0,true)},{label:'Guild services',run:()=>sanctuaryMenu(state.sanctuaries[state.hall.index])},{label:'Audience terminal',run:onAir},{label:'Field manual',run:fieldManual}];
  if(isCityFloor(state.floor))choices.push({label:'City exchange',run:cityMarket});
  if(state.chapter==='mine'&&!partyGuest())choices.push({label:'Faction contracts',run:factionBoard});
  choices.push({label:'End conversation',run:closeModal});
  const visited=state.rowanTopics??={};
  for(const choice of choices){if(choice.label==='End conversation')continue;const action=choice.run,key=choice.label;choice.visited=!!visited[key];choice.run=()=>{visited[key]=true;persistCampaign();action()}}
  dialogueFrame('Guild Master Rowan','Take a seat by the hearth, crawler. What shall we go over?',rowanProfile(),choices,'SEATTLE CRAWLERS’ GUILD');
}
function sanctuaryRecruit(q,p){
 if(!state.hall||state.chapter!=='mine'||state.dead||partyGuest()||personalMenusLocked()||state.collapseLeft<=120||!q?.residents?.includes(p)||p.recruited||(p.trust||0)<2||recruitedCrawlers().length>=2||p.wing!==state.hall.wing||Math.hypot(p.x-state.hall.x,p.y-state.hall.y)>1.6)return false;
 const base=residentRoster.find(v=>v.name===p.name),profile={...crawlerProfile(state.floor,base.seed),name:p.name,temper:'friendly'},id='sanctuary-'+state.floor+'-'+state.hall.index+'-'+p.name;
 if(recruitedCrawlers().some(a=>a.id===id))return false;
 const n={id,profile,trust:p.trust};if(!recruitRival(n))return false;p.recruited=true;recordReputation(id,1,'Welcomed a sanctuary crawler into the party');persistCampaign();return true;
}
function residentInteractionValid(q,p){
 const h=state.hall;
 return !!h&&!state.dead&&!personalMenusLocked()&&state.sanctuaries?.[h.index]===q&&p.wing===h.wing&&p.wing!=='departed'&&state.collapseLeft>120&&Math.hypot(p.x-h.x,p.y-h.y)<=1.6;
}
const residentRequests={
 Niko:{title:'Quiet corridors',line:'I need a safer route out of here. Clear three hostile creatures.',metric:'kills',need:3},
 Sera:{title:'Signs of survivors',line:'Search two unexplored sites. Even a clue about another crawler would help.',metric:'finds',need:2},
 Dane:{title:'Patch the barricades',line:'Bring spare metal to reinforce the shelter.',item:'scrap',need:3,minFloor:2},
 Mika:{title:'A meal for everyone',line:'Could you bring two rations for the kitchen?',item:'food',need:2},
 Oren:{title:'Emergency medicine',line:'We need two health potions for the injured.',item:'tonic',need:2}
};
function residentRequestProgress(spec,quest,record,count){
 if(!quest||quest.done)return quest?.done?spec.need:0;
 return Math.max(0,Math.min(spec.need,spec.item?count:(Number(record[spec.metric])||0)-quest.start));
}
function residentRequestAction(q,p){
 if(state.chapter!=='mine'||!residentInteractionValid(q,p)||partyGuest()||bossFight||p.recruited||!q.residents?.includes(p))return false;
 const spec=residentRequests[p.name];if(!spec||state.floor<(spec.minFloor||1))return false;
 const record=campaignRecord(),quest=p.request;
 if(!quest){p.request={floor:state.floor,start:spec.metric?Number(record[spec.metric])||0:0,done:false};persistCampaign();return true}
 if(quest.done||quest.floor!==state.floor||residentRequestProgress(spec,quest,record,spec.item?quantity(spec.item):0)<spec.need)return false;
 if(spec.item)state.inventory.find(i=>i.id===spec.item).qty-=spec.need;
 quest.done=true;p.trust=(p.trust||0)+1;state.gold+=15+state.floor*3;state.xp+=20+state.floor*2;awardBox(state.floor>=8?'Silver':'Bronze');checkLevel();feed('Resident request complete: '+spec.title);persistCampaign();return true;
}
function residentRequestLine(p){
 const spec=residentRequests[p.name];if(!spec||state.floor<(spec.minFloor||1))return '';
 const q=p.request;if(q?.done)return ' '+spec.title+': reward claimed.';
 if(!q)return ' '+spec.line;
 return ' '+spec.title+': '+residentRequestProgress(spec,q,campaignRecord(),spec.item?quantity(spec.item):0)+'/'+spec.need+'. Return before evacuation.';
}
function residentRequestChoice(q,p,station){
 const spec=residentRequests[p.name];if(!spec||state.floor<(spec.minFloor||1)||p.request?.done||partyGuest())return null;
 const quest=p.request,ready=quest&&residentRequestProgress(spec,quest,campaignRecord(),spec.item?quantity(spec.item):0)>=spec.need;
 return {label:quest?(ready?'Complete: '+spec.title:'In progress: '+spec.title):'Accept request: '+spec.title,disabled:!!quest&&!ready,run:()=>{if(residentRequestAction(q,p)){render();sanctuaryResidentTalk(q,station)}}};
}
function residentJournalRows(){
 return (state.sanctuaries||[]).flatMap((q,index)=>(q.residents||[]).filter(p=>p.request?.floor===state.floor).map(p=>{
 const spec=residentRequests[p.name];if(!spec)return '';
 const progress=residentRequestProgress(spec,p.request,campaignRecord(),spec.item?quantity(spec.item):0);
 return '<div class="campaign-task"><b>'+safeAttr(spec.title)+' · '+safeAttr(p.name)+'</b><small>Sanctuary '+(index+1)+' (X '+q.x+', Y '+q.y+') · '+(p.request.done?'Reward claimed':p.recruited?'Closed — resident recruited':state.collapseLeft<=120?'Closed — evacuation':progress+'/'+spec.need+' · Return to resident')+'</small></div>';
 })).join('');
}
const sanctuaryStock=[{id:'food',price:8,limit:4},{id:'torch',price:10,limit:3},{id:'tonic',price:24,limit:3},{id:'scrap',price:12,limit:4,floor:2},{id:'wire',price:15,limit:3,floor:2},{id:'shard',price:25,limit:2,floor:4},{id:'field-kit',price:55,limit:1,floor:3}];
const residentBarters={Niko:{give:'food',cost:2,get:'torch',qty:2},Sera:{give:'torch',cost:2,get:'food',qty:3},Dane:{give:'scrap',cost:3,get:'wire',qty:2,floor:2},Mika:{give:'food',cost:2,get:'tonic',qty:1},Oren:{give:'tonic',cost:2,get:'shard',qty:2,floor:4}};
function sanctuarySupplyPrice(base,trust){return Math.max(1,Math.ceil(base*(1-Math.min(3,Math.max(0,Number(trust)||0))*.1)))}
function sanctuarySupplyRemaining(q,row){return Math.max(0,row.limit-(q.supplySold?.[row.id]||0))}
function sanctuarySupplyValid(q){
 const h=state.hall;
 return !!h&&state.chapter==='mine'&&!state.dead&&!bossFight&&!partyGuest()&&!personalMenusLocked()&&state.collapseLeft>120&&state.sanctuaries?.[h.index]===q&&h.wing==='storage'&&Math.hypot(h.x-10,h.y-5)<=1.6;
}
function sanctuarySupplyTrust(q){return Math.max(0,...(q.residents||[]).map(p=>p.trust||0))}
function sanctuarySupplyBuy(q,id){
 const row=sanctuaryStock.find(v=>v.id===id);
 if(!sanctuarySupplyValid(q)||!row||state.floor<(row.floor||1)||!sanctuarySupplyRemaining(q,row))return false;
 const price=sanctuarySupplyPrice(row.price,sanctuarySupplyTrust(q));if(state.gold<price)return false;
 state.gold-=price;giveItem(id,1);const sold=q.supplySold??={};sold[id]=(sold[id]||0)+1;persistCampaign();return true;
}
function sanctuarySupplyMenu(q){
 const trust=sanctuarySupplyTrust(q),stock=sanctuaryStock.filter(v=>state.floor>=(v.floor||1));
 showModal('<small>GUILD SUPPLY EXCHANGE</small><h2>Limited sanctuary supplies</h2><p>Gold: '+state.gold+' · Local trust discount '+Math.min(3,trust)*10+'%. Stock does not replenish on this floor. Closes two minutes before collapse.</p>'+stock.map(row=>{const price=sanctuarySupplyPrice(row.price,trust),left=sanctuarySupplyRemaining(q,row);return '<div class="campaign-task"><b>'+safeAttr(supplies[row.id]?.name||'Mana shard')+' · '+left+' left</b>'+button('supplyBuy'+row.id,'Buy · '+price+' gold',!left||state.gold<price||!sanctuarySupplyValid(q))+'</div>'}).join('')+button('supplyExit','Leave'));
 stock.forEach(row=>$('#supplyBuy'+row.id).onclick=()=>{if(sanctuarySupplyBuy(q,row.id)){render();sanctuarySupplyMenu(q)}});
 $('#supplyExit').onclick=closeModal;
}
function residentBarter(q,p){
 const offer=residentBarters[p.name];
 if(!offer||state.chapter!=='mine'||bossFight||partyGuest()||!residentInteractionValid(q,p)||!q.residents?.includes(p)||p.recruited||p.bartered||state.floor<(offer.floor||1)||quantity(offer.give)<offer.cost)return false;
 state.inventory.find(i=>i.id===offer.give).qty-=offer.cost;giveItem(offer.get,offer.qty);p.bartered=true;persistCampaign();return true;
}
function residentBarterChoice(q,p,station){
 const offer=residentBarters[p.name];if(!offer||p.bartered||partyGuest()||state.floor<(offer.floor||1))return null;
 const name=id=>supplies[id]?.name||'Mana shard';
 return {label:'Trade '+offer.cost+' '+name(offer.give)+' for '+offer.qty+' '+name(offer.get),disabled:quantity(offer.give)<offer.cost,run:()=>{if(residentBarter(q,p)){render();sanctuaryResidentTalk(q,station)}}};
}
function sanctuaryResidentTalk(q,station){
 const p=q.residents?.find(v=>v.name===station.name);if(!p||p.recruited||!residentInteractionValid(q,p))return;
 const profile={...crawlerProfile(state.floor,station.seed),name:station.name},choices=[];
 if(!p.talked&&!partyGuest())choices.push({label:'Share your experiences (+1 trust)',run:()=>{if(residentInteractionValid(q,p)&&!partyGuest()&&!p.talked){p.talked=true;p.trust=(p.trust||0)+1;persistCampaign()}sanctuaryResidentTalk(q,station)}});
 if(!p.shared&&quantity('food')>0&&!partyGuest())choices.push({label:'Share a ration (+1 trust)',run:()=>{if(residentInteractionValid(q,p)&&!p.shared&&quantity('food')>0&&!partyGuest()){p.shared=true;state.inventory.find(i=>i.id==='food').qty--;p.trust=(p.trust||0)+1;persistCampaign()}sanctuaryResidentTalk(q,station)}});
 if((p.trust||0)>=2&&recruitedCrawlers().length<2&&state.chapter==='mine'&&state.collapseLeft>120&&!partyGuest())choices.push({label:'Invite to your party',run:()=>{if(sanctuaryRecruit(q,p)){closeModal();render();notify(p.name+' joined the party')}else sanctuaryResidentTalk(q,station)}});
 const requestChoice=residentRequestChoice(q,p,station);if(requestChoice)choices.unshift(requestChoice);const barterChoice=residentBarterChoice(q,p,station);if(barterChoice)choices.push(barterChoice);
 const persona=residentPersonalities[p.name];
 if(persona){
  for(const [topic,label] of [['story','Ask about life before the collapse'],['advice','Ask for survival advice']]){
   choices.push({label,visited:!!p.topics?.[topic],run:()=>{
    if(!residentInteractionValid(q,p))return closeModal();
    if(!partyGuest()){(p.topics??={})[topic]=true;persistCampaign()}
    dialogueFrame(p.name,persona[topic],profile,[{label:'Back to conversation',run:()=>sanctuaryResidentTalk(q,station)},{label:'Leave',run:closeModal}],persona.title.toUpperCase());
   }});
  }
 }
 choices.push({label:'Leave',run:closeModal});dialogueFrame(station.name,residentContextLine(station,p,state.collapseLeft)+residentRequestLine(p)+' Trust: '+(p.trust||0)+'/2.',profile,choices,persona?.title.toUpperCase()||'SANCTUARY RESIDENT');
}
const kitchenRecipes=[{id:'stew',name:'Hearty stew',cost:{food:2},stat:'armor',bonus:2},{id:'skillet',name:'Trail skillet',cost:{food:2,fuel:1},stat:'power',bonus:3},{id:'broth',name:'Mana broth',cost:{food:1,shard:1},stat:'spellBonus',bonus:3}];
function cookSanctuaryMeal(q,id){
 const recipe=kitchenRecipes.find(r=>r.id===id),h=state.hall;
 if(!h||h.wing!=='kitchen'||state.sanctuaries[h.index]!==q||state.chapter!=='mine'||state.dead||partyGuest()||personalMenusLocked()||Math.hypot(h.x-3,h.y-2)>1.6||!recipe||q.cooked||Object.entries(recipe.cost).some(([k,v])=>quantity(k)<v))return false;
 if(state.mealBuff){const b=state.mealBuff;state[b.stat]=(state[b.stat]||0)-b.bonus}
 for(const [k,v] of Object.entries(recipe.cost))state.inventory.find(i=>i.id===k).qty-=v;
 state.mealBuff={stat:recipe.stat,bonus:recipe.bonus,name:recipe.name};state[recipe.stat]=(state[recipe.stat]||0)+recipe.bonus;q.cooked=true;refillHunger(state,50);persistCampaign();return true;
}
function sanctuaryKitchen(q){
 showModal('<h2>Sanctuary kitchen</h2><p>Cook one recipe per sanctuary. Only one cooked meal bonus can be active, lasting until descent.</p>'+ (state.mealBuff?'<p>Active meal: '+safeAttr(state.mealBuff.name)+' · +'+state.mealBuff.bonus+' '+safeAttr(state.mealBuff.stat)+'. Cooking replaces this bonus.</p>':'<p>No active cooked meal.</p>')+''+button('kitchenFree',q.mealUsed?'Hot meal already served':'Eat hot meal · Restore 20% HP and up to 50 fullness',q.mealUsed||!canEatMeal(state)||partyGuest())+kitchenRecipes.map(r=>button('cook-'+r.id,r.name+' · +'+r.bonus+' '+r.stat+' · '+Object.entries(r.cost).map(([k,v])=>v+' '+k).join(', '),q.cooked||partyGuest()||Object.entries(r.cost).some(([k,v])=>quantity(k)<v))).join('')+button('kitchenLeave','Leave'));
 $('#kitchenFree').onclick=()=>{if(state.hall?.wing==='kitchen'&&state.sanctuaries?.[state.hall.index]===q&&!state.dead&&!personalMenusLocked()&&Math.hypot(state.hall.x-3,state.hall.y-2)<=1.6&&!q.mealUsed&&!partyGuest()&&canEatMeal(state)){q.mealUsed=true;state.hp=Math.min(state.maxHp,state.hp+Math.ceil(state.maxHp*.2));refillHunger(state,50);persistCampaign();render();sanctuaryKitchen(q)}};
 for(const r of kitchenRecipes)$('#cook-'+r.id).onclick=()=>{if(cookSanctuaryMeal(q,r.id)){render();sanctuaryKitchen(q);notify(r.name+' active until descent')}};
 $('#kitchenLeave').onclick=closeModal;
}
function sanctuaryPartyEligible(q,station,a){
 const h=state.hall;
 return !!h&&state.chapter==='mine'&&!state.dead&&!bossFight&&!partyGuest()&&!personalMenusLocked()&&state.sanctuaries?.[h.index]===q&&['dorm','lounge'].includes(h.wing)&&sanctuaryWings[h.wing].stations.includes(station)&&station.kind==='partyCare'&&Math.hypot(h.x-station.x,h.y-station.y)<=1.6&&recruitedCrawlers().includes(a)&&a.hp>0&&!allyCaptive(a);
}
function sanctuaryPartyAction(q,station,a,action){
 if(!sanctuaryPartyEligible(q,station,a))return false;
 if(action==='rest'){
  if(state.hall.wing!=='dorm'||a.sanctuaryRestFloor===state.floor||a.hp>=a.maxHp)return false;
  a.sanctuaryRestFloor=state.floor;a.hp=Math.min(a.maxHp,a.hp+Math.ceil(a.maxHp*.35));
 }else if(action==='talk'){
  if(state.hall.wing!=='lounge'||!allyDiscuss(a,'listen'))return false;
 }else if(action==='plan'){
  if(state.hall.wing!=='lounge'||recruitedCrawlers().some(v=>!sanctuaryPartyEligible(q,station,v))||!mediateParty())return false;
 }else return false;
 persistCampaign();return true;
}
function sanctuaryPartyMenu(q,station){
 const members=recruitedCrawlers().filter(a=>sanctuaryPartyEligible(q,station,a)),dorm=state.hall?.wing==='dorm';
 showModal('<h2>'+(dorm?'Companion recovery':'Party downtime')+'</h2><p>'+(dorm?'Injured companions can recover 35% of maximum HP once per floor.':'Talk about the current crawl or agree on a shared survival plan. Benefits are limited to once per floor.')+'</p>'+members.map((a,i)=>'<div class="campaign-task"><b>'+safeAttr(a.profile.name)+'</b><small>HP '+a.hp+'/'+a.maxHp+' · Loyalty '+a.loyalty+'/100 · '+safeAttr(allyMood(a))+'</small>'+button('sanctuaryAlly'+i,dorm?'Rest and recover':'Listen to concerns',dorm?a.sanctuaryRestFloor===state.floor||a.hp>=a.maxHp:a.lastTalkFloor===state.floor)+'</div>').join('')+(!members.length?'<p>No available recruited companions.</p>':'')+(!dorm&&members.length===2?button('sanctuaryPlan','Agree on survival priorities',partyBond()?.lastMediation===state.floor):'')+button('sanctuaryPartyClose','Return'));
 members.forEach((a,i)=>$('#sanctuaryAlly'+i).onclick=()=>{if(sanctuaryPartyAction(q,station,a,dorm?'rest':'talk')){render();sanctuaryPartyMenu(q,station)}});
 if($('#sanctuaryPlan'))$('#sanctuaryPlan').onclick=()=>{if(sanctuaryPartyAction(q,station,members[0],'plan')){render();sanctuaryPartyMenu(q,station)}};
 $('#sanctuaryPartyClose').onclick=closeModal;
}
function hallInteract(){
  const station=guildStation(),q=state.sanctuaries[state.hall.index];
  if(!station){notify(basicRefuge(q)?'Approach the food counter or washroom.':'Approach Rowan, the bed, the locker or the supply chest.');return}
  if(station.kind==='master'){guildMaster();return}
  if(station.kind==='tv'){safeRoomTV();return}
  if(personalMenusLocked()){lockHint();return}
  if(station.kind==='resident'){sanctuaryResidentTalk(q,station);return}
  if(station.kind==='supplyExchange'){sanctuarySupplyMenu(q);return}
  if(station.kind==='partyCare'){sanctuaryPartyMenu(q,station);return}
  if(station.kind==='meal'&&!basicRefuge(q)){sanctuaryKitchen(q);return}
  if(station.kind==='meal'||station.kind==='wash'){const meal=station.kind==='meal',key=meal?'mealUsed':'washUsed';showModal('<h2>'+(meal?'Kitchen service':'Washroom')+'</h2><p>'+(meal?'A hot meal restores 20% of maximum health and up to 50 fullness, even at full health. One serving per sanctuary.':'Wash off the dungeon grime. Clears sickness once per sanctuary; other injuries require treatment.')+'</p>'+button('wingService',q[key]?'Already used':meal?'Eat hot meal':'Wash up',!!q[key]||!meal&&!state.wounds?.sick||meal&&!canEatMeal(state)||partyGuest())+button('wingBack','Leave'));$('#wingService').onclick=()=>{if(q[key]||partyGuest()||state.dead||personalMenusLocked()||!state.hall||state.sanctuaries?.[state.hall.index]!==q||guildStation()?.kind!==station.kind)return;if(meal){if(!canEatMeal(state))return;state.hp=Math.min(state.maxHp,state.hp+Math.ceil(state.maxHp*.2));refillHunger(state,50)}else{if(!state.wounds?.sick)return;delete state.wounds.sick}q[key]=true;persistCampaign();render();closeModal();notify(meal?'Meal enjoyed':'Washed and refreshed')};$('#wingBack').onclick=closeModal;return}
  if(station.kind==='discovery'){
    const id=hallTheme(),t=hallStyles[id];let detail='';
    if(id===3){const y=tiles.findIndex(row=>row.includes(3));if(y>=0)detail='A brass pin marks the stairs at X '+tiles[y].indexOf(3)+', Y '+y+'.'}
    if(q&&!q.discoveryRead){
      q.discoveryRead=true;
      if(id===0){for(let y=Math.max(0,q.y-7);y<Math.min(H,q.y+8);y++)for(let x=Math.max(0,q.x-7);x<Math.min(W,q.x+8);x++)if(Math.hypot(x-q.x,y-q.y)<=7)markMapSeen(x,y);detail='You copy the surrounding passages onto your map.'}
      if(id===1){giveItem('food',1);detail='You take a trail ration from the cabinet.'}
      if(id===4){giveItem('tonic',1);detail='A labeled tonic goes into your pack.'}
      if(id===5){state.relay.pinned=true;detail='You pin the local field station to your map.'}
      if(id===2){giveItem('torch',1);detail='You find a spare torch under the switchboard.'}
      persistCampaign();
    }
    showModal('<small>'+t.name+'</small><h2>'+t.object+'</h2><p>'+t.lore+'</p><p>'+detail+'</p>');return
  }
  if(station.kind==='locker'){showModal('<h2>Safe-room locker</h2>'+button('lockerStorage','Store or retrieve items')+(wardrobeAllowed(state,sanctuaryAt(state.x,state.y))?button('lockerWardrobe','Change clothing'):'')+button('lockerBack','Leave'));$('#lockerStorage').onclick=()=>storageMenu(q);if($('#lockerWardrobe'))$('#lockerWardrobe').onclick=()=>showCreator(hallInteract);$('#lockerBack').onclick=closeModal;return}
  sanctuaryMenu(q);
}
function sanctuaryResidentVisual(p,now,reduced){
 const m=p.walkVisual,age=m?now-m.at:9999,t=reduced||age<0?1:Math.min(1,age/240);
 return {x:m&&t<1?m.x+(p.x-m.x)*t:p.x,y:m&&t<1?m.y+(p.y-m.y)*t:p.y,dir:p.facing||'down',flip:!!p.flip,frame:t<1?Math.floor(t*16)%16:0,idle:t>=1&&!reduced?Math.sin(now/480+(p.seed||0))*.65:0,activity:t<1?'walking':({dorm:'resting',lounge:'watching',kitchen:'eating',wash:'washing',storage:'sorting'})[p.wing]||'resting'};
}
function sanctuaryInteriorDetails(g,h){
 const R=(x,y,w,j,c)=>{g.fillStyle=c;g.fillRect(x,y,w,j)},phase=ambientMotion.matches?0:Math.floor(performance.now()/150);
 for(const x of [48,352]){R(x,36,16,8,'#241e24');R(x+3,38,10,3,'#efd59a');R(x-8,52,32,3,'#c79b5940');R(x-16,55,48,5,'#c79b5920')}
 R(16,48,384,4,'#29262c');R(16,52,384,3,'#a4917630');R(16,60,4,205,'#17171c55');R(396,60,4,205,'#17171c55');
 // Broadcast screen detail is painted with its furniture in depth order.
 if(h.wing==='kitchen'){for(let i=0;i<3;i++){const v=(phase+i*3)%8;R(106+i*5+v%2,63-v*2,2,3,'#e7d8bd66')}}
 if(h.wing==='wash'){for(let i=0;i<4;i++)R(303+i%2*3,80+(phase+i*3)%10,1,3,'#a9d9df80')}
 if(h.wing==='storage'){R(328,166,16,12,'#344950');R(330,168,12,6,'#83b2a1')}
 if(h.wing==='dorm'){for(const x of [96,288]){R(x+5,132,22,22,'#677f82');for(let i=0;i<3;i++)R(x+7,135+i*6,18,1,'#8caaa3');R(x+3,156,26,3,'#533d32')}}
}
// Furniture artwork stays inside the existing blocked tile footprints.
// Shared screen artwork follows the actual interaction station, not a hard-coded room location.
// Keep the screen above its blocked tile and its base inside the existing footprint.
function paintSanctuaryBroadcast(g,station,live=false,phase=0,wide=false){
 const cx=station.x*32+16,cy=station.y*32+12,w=wide?72:48,half=w/2;
 const R=(x,y,a,b,c)=>{g.fillStyle=c;g.fillRect(cx+x,cy+y,a,b)};
 g.save();
 try{
  R(-half-2,-25,w+4,31,'#171b22');R(-half,-24,w,28,'#403a3c');
  R(-half+2,-22,w-4,1,'#aa9b87');R(-half+3,-20,w-6,19,'#101a22');
  R(-half+5,-18,w-10,15,live?'#315a69':'#23343e');
  R(-half+5,-18,w-10,2,live?'#7eaeae':'#374954');
  if(live){
   R(-half+7,-14,11,8,'#b3a37c');R(-half+9,-13,5,2,'#e5d1a0');
   R(-half+20,-14,w-27,3,'#6ca7b5');R(-half+20,-9,w-31,2,'#93bfc0');
   R(-half+5,-5,w-10,2,'#b79960');
   R(-half+5,-17+(Math.floor(phase)%11+11)%11,w-10,1,'#c1e7e52a');
  }else{R(-8,-12,16,1,'#71868b');R(-5,-9,10,1,'#42565c')}
  R(-half+3,0,w-6,2,'#777369');R(half-8,1,3,2,live?'#f4ce77':'#6b7880');
  R(-10,5,20,3,'#2a272a');R(-13,8,26,2,'#89735b');
  g.font='bold 9px monospace';g.textAlign='center';g.fillStyle=live?'#f4d990':'#c2d3d0';
  g.fillText(live?'TV RECAP LIVE':'BROADCAST TV',cx,cy-29);
 }finally{g.restore()}
}
// In-tile contact shading: never expands collision or changes the walkable map.
function paintSanctuaryFurnitureShadow(g,a,b){
 const x=a*32,y=b*32;
 g.fillStyle='#17171c55';g.fillRect(x+2,y+25,28,5);
 g.fillStyle='#17171c88';g.fillRect(x+5,y+26,22,3);
}
function sanctuaryFurnitureDetail(g,kind,a,b){
 const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(a*32+x,b*32+y,w,h)};
 if(kind==='dorm'){
  if(a===3||a===9){R(4,4,24,25,'#29272d');R(6,5,20,23,'#746d64');R(7,6,18,6,'#ded4be');R(8,7,16,3,'#bcb39e');R(6,13,20,13,'#52666c');for(let i=0;i<3;i++)R(7,15+i*4,18,1,'#7a9291');R(6,25,20,2,'#3c5058');R(4,28,24,1,'#b49a73')}
  else{R(4,4,24,25,'#382f2d');R(6,6,20,7,'#8b7058');R(6,15,20,11,'#6a5747');R(13,9,6,1,'#cbb187');R(13,19,6,1,'#cbb187')}
 }else if(kind==='lounge'){
  if(a===6&&b===2){return}
  else{R(2,4,28,25,'#39323e');R(4,5,24,8,'#9a7884');R(4,14,24,11,'#67505d');R(2,14,3,12,'#b08b90');R(27,14,3,12,'#b08b90');R(7,23,18,1,'#ad8992');R(15,14,1,9,'#483944')}
 }else if(kind==='kitchen'){
  if(b===2){R(2,3,28,25,'#4a3e36');R(3,4,26,12,'#a09279');R(4,17,24,9,'#735946');R(15,17,1,9,'#3f3631');R(10,19,3,1,'#c4b492');R(20,19,3,1,'#c4b492');if(a===3){R(6,5,20,10,'#30363b');for(const x of [8,19]){R(x,7,5,5,'#646b6a');R(x+1,8,3,3,'#272d33')}}else if(a===2){R(7,6,18,8,'#59696b');R(9,7,14,6,'#34464c');R(16,3,2,5,'#b9bdb4')}else{R(9,6,6,8,'#60504a');R(10,4,4,2,'#bca87f');R(18,7,7,6,'#cab78b')}}
  else{R(3,4,26,23,'#5a4437');R(4,5,24,17,'#a3835e');R(5,6,22,1,'#ceb08a');R(7,10,9,8,'#ddd0ad');R(9,12,5,4,'#9b7449');R(21,10,3,7,'#5d6764')}
 }else if(kind==='wash'){
  if(b===2){R(2,2,28,28,'#708d91');R(4,4,24,23,'#384f57');R(5,5,22,2,'#bbc8c4');R(5,6,2,19,'#b0c6c4');R(23,6,3,19,'#789fa4');R(13,17,6,5,'#293e46');R(15,18,2,3,'#819394');R(16,7,2,6,'#c4d1c9')}
  else{R(3,5,26,22,'#4b6268');R(4,5,24,9,'#d0d7cd');R(8,6,16,6,'#81999c');R(14,3,3,4,'#c2ceca');R(6,16,20,9,'#78918f');R(15,17,1,8,'#3d555c')}
 }else if(kind==='storage'){
  R(3,3,26,26,'#332c2a');R(5,5,22,22,'#777466');R(6,6,20,1,'#b6aa8c');R(6,15,20,1,'#353d3a');R(7,8,18,6,'#59635c');R(7,17,18,8,'#525b56');for(const y of [10,19]){R(13,y,6,2,'#c5b18d');R(23,y,1,3,'#a4a58c')}
 }
}
function sanctuaryFloorDetails(g,kind){
 const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 // Floor-only details are intentionally flat and do not add collision.
 const rug=({dorm:'#514e4d',lounge:'#5e4c61',kitchen:'#64533e',wash:'#48636a',storage:'#43564e'})[kind]||'#514e4d';
 R(177,105,62,145,'#201e2533');R(180,107,56,140,rug);R(183,109,50,136,'#a99b7840');R(186,112,44,130,rug);
 for(let y=116;y<241;y+=12){R(187,y,42,1,'#b9aa8128');R(204,y,8,2,'#c2af8040')}
 for(let x=20;x<396;x+=24){R(x,52,12,2,'#cab79322');R(x,260,12,2,'#15191e44')}
 // Material-specific floor details, restricted to flat walkable visual layer.
 const line=kind==='wash'?'#c1d2c42a':kind==='storage'?'#a0b19c22':'#d7b58a26';
 for(let y=64;y<256;y+=32)for(let x=24;x<392;x+=32){if(x>=176&&x<=240)continue;R(x,y,24,1,line);R(x+2,y+2,1,21,'#1c1d2428');if(kind==='wash')R(x+12,y+12,2,2,'#aec9ca30');else if(kind==='kitchen'||kind==='dorm')R(x+4,y+14,18,1,'#a9916c1c')}
}
function interiorDepthQueue(){
 const queue=[];
 return {add(y,paint){queue.push({y,order:queue.length,paint})},flush(){paintDepthQueue(queue)}};
}
function paintInteriorThreshold(g,x,y,opening=0){
 const R=(a,b,w,h,color)=>{g.fillStyle=color;g.fillRect(x+a,y+b,w,h)};
 const leaf=Math.max(2,Math.round(22*(1-opening)));
 R(1,0,30,32,'#201d22');R(2,0,28,3,'#b8a183');R(2,3,3,25,'#796551');R(27,3,3,25,'#796551');
 R(5,4,22,24,'#14171c');R(5,4,leaf,24,'#73513b');
 for(let i=4;i<leaf;i+=5)R(5+i,5,1,21,'#46352c');
 if(leaf>9)R(leaf,15,2,3,'#d7b775');R(3,28,26,3,'#a58b66');
}
function paintOpenSanctuaryArch(g,x,y){
 const R=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(x+a,y+b,w,h)};
 R(0,0,32,32,'#242329');R(2,2,28,28,'#60554b');R(5,5,22,25,'#92816a');
 R(8,8,16,22,'#504b43');R(8,21,16,9,'#7d705e');
 R(3,4,4,24,'#a38e74');R(25,4,4,24,'#a38e74');R(6,1,20,4,'#c0a482');
 R(4,28,24,3,'#bfa67c');
}
function paintSanctuaryWelcome(g,wing){
 const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 // Recessed amber sconces, timber wainscoting and a low-pile entry mat.
 R(16,43,384,5,'#71594b');R(16,48,384,2,'#a48a6d');
 for(const x of [39,365]){R(x-5,26,12,14,'#211e23');R(x-3,28,8,9,'#bb8654');R(x-1,29,4,6,'#f6d29b');R(x-7,40,16,2,'#9b7859');}
 R(181,238,54,23,'#403b38');R(183,240,50,19,wing==='wash'?'#71817c':'#80674e');R(185,242,46,15,'#574d40');for(let i=0;i<7;i++)R(188+i*6,245,3,8,'#a98e6c');
}
function drawSanctuaryWing(g,wing,h,x,y){
 const depth=interiorDepthQueue();
 const R=(a,b,w,j,c)=>{g.fillStyle=c;g.fillRect(a,b,w,j)};
 R(0,0,416,320,'#201e25');R(16,48,384,226,wing.color);
 for(let j=0;j<7;j++)for(let i=0;i<12;i++){R(16+i*32,48+j*32,31,1,'#27252b');R(16+i*32,48+j*32,1,31,'#27252b')}
 sanctuaryFloorDetails(g,h.wing);
 R(16,12,384,43,'#343039');R(176,265,64,20,'#80745e');for(let i=0;i<12;i++){R(16+i*32,14,1,33,'#211f25');R(18+i*32,29,28,1,'#4a4247')}
 for(const [a,b] of wing.furniture){const px=a*32,py=b*32;depth.add(b+.84,()=>{
 if(wing.partitions?.some(([u,v])=>u===a&&v===b)){paintSanctuaryPartition(g,a,b,h.wing);return}
 paintSanctuaryFurnitureShadow(g,a,b);
 if(h.wing==='dorm'&&(a===3||a===9)){R(px+3,py+2,26,28,'#322c30');R(px+5,py+4,22,22,'#8f9b9b');R(px+7,py+5,18,7,'#d2c9b4')}
 else if(h.wing==='lounge'&&a===6&&b===2){paintSanctuaryBroadcast(g,{x:a,y:b},recapAvailable(),ambientMotion.matches?0:Math.floor(performance.now()/150),true)}
 else if(h.wing==='lounge'){R(px+1,py+5,30,24,'#765c66');R(px+3,py+4,26,8,'#a38087')}
 else if(h.wing==='kitchen'){R(px+2,py+3,28,23,'#705043');R(px+3,py+3,26,6,'#b39b79');if(b===2){R(px+6,py+6,9,9,'#45464b');R(px+17,py+6,9,9,'#b9b4a3')}else{R(px+9,py+9,10,8,'#dac9a2');R(px+12,py+11,4,4,'#b17d45')}}
 else if(h.wing==='wash'){R(px+2,py+2,28,28,'#a2b2b1');R(px+5,py+5,22,22,'#405c64');R(px+7,py+7,18,5,'#d0d7cc');R(px+14,py+8,4,9,'#9abec7')}
 else{R(px+3,py+3,26,25,'#514137');R(px+5,py+5,22,20,'#9a8058');R(px+14,py+12,5,4,'#d4bc83')}sanctuaryFurnitureDetail(g,h.wing,a,b)})}
 sanctuaryInteriorDetails(g,h);paintSanctuaryDecor(g,sanctuaryDecorVariant(state.floor,h.index,h.wing));paintSanctuaryWelcome(g,h.wing);for(const p of sanctuaryResidents(h)){const v=sanctuaryResidentVisual(p,performance.now(),ambientMotion.matches),px=v.x*32,py=v.y*32;depth.add(v.y+.84,()=>{R(px+6,py+23,20,4,'#16141a55');g.save();g.translate(px+16,py-7);if(v.flip)g.scale(-1,1);const pose=crawlerPose(v.dir,v.frame,crawlerProfile(state.floor,p.seed),{});drawCrawlerSlice(g,pose,0,40,48,24,-12,20,24,12);drawCrawlerSlice(g,pose,0,0,48,40,-12,-v.idle,24,20+v.idle);
 if(v.activity!=='walking'){const phase=ambientMotion.matches?0:Math.sin(performance.now()/340+p.seed);if(v.activity==='eating'){g.fillStyle='#c5a778';g.fillRect(6,16+phase,5,4);}else if(v.activity==='sorting'){g.fillStyle='#b49d76';g.fillRect(6,18+phase,5,4)}else if(v.activity==='washing'){g.fillStyle='#a5d2d5';g.fillRect(8,17+phase,2,2)}}
 g.restore();g.font='9px monospace';g.textAlign='center';R(px+16-p.name.length*3-2,py-18,p.name.length*6+4,11,'#17171dcc');g.fillStyle='#e0d2bb';g.fillText(p.name,px+16,py-9)})}
 depth.add(y+.84,()=>drawHero(x,y));for(const ally of Object.values(netPlayers))if(ally.floor===state.floor&&ally.hall?.index===h.index&&ally.hall?.wing===h.wing)depth.add(ally.hall.y+.84,()=>g.drawImage(crawlerPose('down',0,ally.character||{},ally.gear||{}),ally.hall.x*32+4,ally.hall.y*32-4,24,32));depth.flush();
 for(const st of wing.stations){g.font='bold 10px monospace';g.textAlign='center';g.fillStyle='#f1dcaa';g.fillText(st.kind==='tv'&&recapAvailable()?'TV LIVE':st.label.toUpperCase(),st.x*32+16,st.y*32-4)}
 g.font='bold 12px monospace';g.textAlign='center';g.fillStyle='#f1dcaa';g.fillText(wing.name.toUpperCase(),208,30);g.fillText('RETURN TO MAIN HALL',208,300);
}
function drawBasicRefuge(g,h,x,y){
 const R=(a,b,w,j,c)=>{g.fillStyle=c;g.fillRect(a,b,w,j)};
 R(0,0,416,320,'#171b20');R(58,50,300,209,'#514943');R(64,64,288,192,'#6b6458');
 for(let a=2;a<=10;a++)for(let b=2;b<=7;b++){R(a*32+1,b*32+1,30,30,(a+b)%2?'#655d51':'#72685a')}
 R(64,48,288,16,'#a2947d');R(64,64,4,192,'#33302e');R(348,64,4,192,'#33302e');
 R(192,256,32,32,'#72685a');R(193,286,30,3,'#a6cdb0');
 for(const st of basicRefugeStations){sanctuaryFurnitureDetail(g,st.kind==='meal'?'kitchen':'wash',st.x,st.y);g.font='bold 10px monospace';g.textAlign='center';g.fillStyle='#f0dbad';g.fillText(st.label.toUpperCase(),st.x*32+16,st.y*32-5)}
 g.font='bold 12px monospace';g.textAlign='center';g.fillStyle='#e1cfae';g.fillText('BASIC REFUGE',208,33);g.fillText('EXIT SOUTH',208,302);
 drawHero(x,y);
 for(const ally of Object.values(netPlayers))if(ally.floor===state.floor&&ally.hall?.index===h.index&&!ally.hall?.wing)g.drawImage(crawlerPose('down',0,ally.character||{},ally.gear||{}),ally.hall.x*32+4,ally.hall.y*32-4,24,32);
}
function drawHall(){
  const h=state.hall,x=step?(visualX??h.x):h.x,y=step?(visualY??h.y):h.y;
  const g=ctx;g.fillStyle='#13171b';g.fillRect(0,0,canvas.width,canvas.height);
  const cw=canvas.clientWidth||canvas.width,ch=canvas.clientHeight||canvas.height;
  // Fit the room to the displayed viewport, including portrait and landscape phones.
  const scale=Math.min(cw/416,ch/320),sx=scale*canvas.width/cw,sy=scale*canvas.height/ch;
  g.save();g.translate((canvas.width-416*sx)/2,(canvas.height-320*sy)/2);g.scale(sx,sy);g.imageSmoothingEnabled=false;
  if(activeBasicRefuge(h)){drawBasicRefuge(g,h,x,y);g.restore();return}
  const wing=sanctuaryWing();if(wing){drawSanctuaryWing(g,wing,h,x,y);g.restore();return}
  const backdrop=hallBackdrop(h);if(backdrop)g.drawImage(backdrop,0,0);else{g.fillStyle='#584638';g.fillRect(0,0,416,320)}
  const tvStation=guildStations.find(s=>s.kind==='tv');if(tvStation)paintSanctuaryBroadcast(g,tvStation,recapAvailable(),ambientMotion.matches?0:Math.floor(performance.now()/150));
  const rp=rowanPosition(),rx=rp.x*32+16,ry=rp.y*32+29,bob=rp.moving&&!ambientMotion.matches?Math.sin(rowanWalk.progress*Math.PI*4)*1.5:0;
  g.fillStyle='#0007';g.beginPath();g.ellipse(rx,ry,10,3,0,0,Math.PI*2);g.fill();
  g.save();g.translate(rx,ry-bob);if(rp.dx<0)g.scale(-1,1);g.drawImage(ratMasterArt(),-15,-40,30,40);g.restore();
  g.font='bold 11px monospace';g.textAlign='center';g.fillStyle='#161b1e';g.fillRect(rx-59,ry-55,118,14);g.fillStyle='#eed19a';g.fillText('Guild Master Rowan',rx,ry-45);
  g.font='bold 12px monospace';g.textAlign='center';g.fillStyle='#19212a';g.fillRect(91,265,234,16);g.fillStyle=hallStyles[hallTheme()].color;g.fillText(hallStyles[hallTheme()].name+' · '+state.floor+'-'+(h.index+1),208,277);
  for(const d of activeSanctuaryDoors(h)){paintOpenSanctuaryArch(g,d.x*32,d.y*32);g.fillStyle='#e7d0a8';g.font='9px monospace';g.textAlign='center';g.fillText(({dorm:'BEDS',storage:'LOCKERS',lounge:'LOUNGE',kitchen:'KITCHEN',wash:'WASH'})[d.wing],d.x===0?24:d.x===12?392:208,d.y*32+15)}
  drawHero(x,y);
  for(const ally of Object.values(netPlayers))if(ally.floor===state.floor&&ally.hall?.index===h.index&&!ally.hall?.wing)g.drawImage(crawlerPose('down',0,ally.character||{},ally.gear||{}),ally.hall.x*32+4,ally.hall.y*32-4,24,32);
  g.restore();
}

function surfaceCivilian(id){
 const p=crawlerProfile(1,({mara:5,eli:2,plaza:7,alley:11})[id]||2);
 return {...p,race:'Human',job:'',level:1,gear:{},shirt:({mara:'Long sleeve',eli:'Jacket',plaza:'Shirt',alley:'Long sleeve'})[id]||'Shirt',pants:'Trousers',shoes:'Sneakers'};
}
function seattleWater(x,y){return x<=3&&y>=5&&y<=39&&![12,13,25,26,35,36].includes(y)}
function seattleStreet(x,y){
 if(x<1||x>42||y<1||y>39||seattleWater(x,y))return false;
 return (x>=9&&x<=15&&y>=4&&y<=24)||(x>=4&&x<=40&&[8,9,10,13,14,15,18,19,20,23,24,25,30,31,32,35,36,37].includes(y))||([4,5,6,18,19,20,26,27,28,35,36,37].includes(x)&&y>=5&&y<=37)||(x>=1&&x<=6&&[12,13,25,26,35,36].includes(y));
}
const seattleLandmarks=[{x:22,y:6,name:'SPACE NEEDLE',kind:'needle'},{x:8,y:16,name:'PIKE PLACE MARKET',kind:'market'},{x:2,y:28,name:'SEATTLE GREAT WHEEL',kind:'wheel'},{x:2,y:21,name:'ELLIOTT BAY',kind:'bay'},{x:2,y:35,name:'FERRY TERMINAL',kind:'ferry'}];
function paintSeattleLandmarks(visible,now){
 if(state.chapter!=='surface'||W<44)return;
 for(const p of seattleLandmarks){if(!visible(p.x,p.y))continue;const x=p.x*TILE+16,y=p.y*TILE+16;ctx.save();ctx.translate(x,y);const R=(a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(a,b,w,h)};
 if(p.kind==='needle'){R(-3,-82,6,92,'#858d91');R(-19,-67,38,8,'#9ba6a7');R(-13,-75,26,9,'#a9b0ab');R(-2,-91,4,17,'#bfc2b7');R(-14,-64,28,2,'#e4c78b');R(-12,8,24,3,'#555963')}
 else if(p.kind==='market'){R(-37,-23,74,29,'#493d3a');R(-38,-27,76,6,'#8a4843');R(-35,-20,70,11,'#592e31');ctx.font='bold 8px monospace';ctx.textAlign='center';ctx.fillStyle='#ed9e85';ctx.fillText('PUBLIC MARKET',0,-12);for(let i=0;i<5;i++)R(-31+i*13,-5,9,10,'#23292e')}
 else if(p.kind==='wheel'){ctx.strokeStyle='#a5abb1';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-31,31,0,Math.PI*2);ctx.stroke();for(let i=0;i<10;i++){let a=i*Math.PI/5+(ambientMotion.matches?0:now/35000);ctx.beginPath();ctx.moveTo(0,-31);ctx.lineTo(Math.cos(a)*31,-31+Math.sin(a)*31);ctx.stroke();R(Math.cos(a)*31-3,-34+Math.sin(a)*31,6,6,'#cabf99')}R(-3,-31,6,47,'#777f88')}
 else if(p.kind==='ferry'){R(-30,-12,60,22,'#d0d0ba');R(-23,-23,45,15,'#526c70');for(let i=0;i<6;i++)R(-20+i*7,-19,5,6,'#d9c690');R(-26,10,54,4,'#343a43')}
 ctx.font='bold 9px monospace';ctx.textAlign='center';ctx.fillStyle='#e3cfaa';ctx.fillText(p.name,0,25);ctx.restore()}
}
function surfaceWalkable(x,y){
 if(W>=44)return seattleStreet(x,y);
 const main=y>=4&&y<=22&&Math.abs(x-12)<=(y<11?3:y<18?2:1);
 const west=y>=8&&y<=14&&x>=4&&x<=10&&((y>=10&&y<=12)||x<=7);
 const east=y>=12&&y<=19&&x>=14&&x<=21&&((y>=13&&y<=15)||x>=18);
 return main||west||east;
}
function startStory(){
  if(window.DCKNet?.inRoom)window.DCKNet.leave();
  state=fresh();state.chapter='create';bossFight=null;step=null;visualX=null;
  W=44;H=42;state.x=12;state.y=6;state.sanctuaries=[];entities=[];particles=[];
  tiles=Array.from({length:H},(_,y)=>Array.from({length:W},(_,x)=>{
    if(y===22&&x===12)return 3;
    return surfaceWalkable(x,y)?1:2;
  }));
  seen=tiles.map(row=>row.map(()=>true));state.collapseLeft=900;state.warned=[];
  render();persistCampaign();showCreator();
}
function buildEntranceHallway(){
 state.chapter='descent';state.x=5;state.y=2;state.hall=null;state.scenery=[];state.npc=null;state.relay=null;entities=[];particles=[];W=11;H=42;
 tiles=Array.from({length:H},(_,y)=>Array.from({length:W},(_,x)=>x===5&&y===39?3:y>=1&&y<=39&&x>=3&&x<=7?1:2));
 seen=tiles.map(row=>row.map(()=>true));state.sanctuaries=[{x:5,y:39,door:{x:5,y:39},room:{x:5,y:39,w:1,h:1},legacyExit:{x:5,y:38},rested:false}];
 step=null;clearMovement();visualX=state.x;visualY=state.y;cameraX=null;caption('The Underfloor AI','Walk down the three stair flights. Rowan is waiting beyond the bottom landing. Your broadcast is not live yet.',true);persistCampaign();render();
}
function entranceFlight(y){return y>=3&&y<=12?1:y>=15&&y<=24?2:y>=27&&y<=36?3:0}
function stairMotion(fromY,toY,progress){
 const p=Math.max(0,Math.min(1,progress));
 if(fromY===toY||!entranceFlight(Math.round(fromY+(toY-fromY)*p)))return {active:false,lift:0,frame:0};
 // Four visible treads per tile; feet land on each tread without moving the camera.
 const tread=p*4,phase=tread-Math.floor(tread);
 return {active:true,lift:Math.sin(phase*Math.PI)*1.8,frame:Math.round(p*64)%16};
}
// Progressively cooler, darker masonry as the crawler descends. Visual only.
function entranceMaterial(y){
 const flight=entranceFlight(y),depth=y<15?0:y<27?1:2;
 const palettes=[
 {wall:'#262d34',mortar:'#131a21',floor:'#45464a',edge:'#858078',riser:'#24262b',rail:'#b49a70',light:'#ecc58a'},
 {wall:'#202830',mortar:'#10171e',floor:'#393f46',edge:'#6d7475',riser:'#1b222b',rail:'#94866b',light:'#d3ab78'},
 {wall:'#19212b',mortar:'#0d141d',floor:'#303740',edge:'#59656d',riser:'#141c25',rail:'#7b766b',light:'#b8a18c'}];
 return {...palettes[depth],flight,depth};
}
function paintEntranceTile(g,x,y,t){
 const px=x*32,py=y*32,m=entranceMaterial(y);
 const R=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(px+a,py+b,w,h)};
 R(0,0,32,32,t===2?m.wall:'#20252b');
 if(t===2){
  for(let row=0;row<2;row++){R(0,row*16+15,32,1,m.mortar);R((y+row)%2*16,row*16,1,15,m.mortar);R(1,row*16+1,30,1,'#a2a59a12')}
  if(x===2||x===8){const inner=x===2?26:0;R(inner,0,6,32,'#111820');R(inner+(x===2?0:5),0,1,32,m.edge)}
  return;
 }
 R(0,31,32,1,'#11171e');R(31,0,1,32,'#171d23');
 if(m.flight&&t===1){
  for(let k=0;k<4;k++){const top=k*8;R(0,top,32,5,m.floor);R(0,top,32,1,m.edge);R(0,top+5,32,3,m.riser);R(0,top+6,32,1,'#090e1555');R((x*13+y*7+k*5)%27,top+2,4,1,'#1b242d44')}
  if(x===3||x===7){const rail=x===3?3:26;R(rail-1,0,5,32,'#11151b88');R(rail,0,3,32,'#302b25');R(rail,0,1,32,m.rail);if(y%2===0){R(rail-1,5,5,4,'#55534b');R(rail,5,3,1,m.rail)}}
 }else if(t===1){
  R(0,0,32,2,m.edge);R(0,29,32,2,m.riser);
  R(3,8,26,1,'#a2a59a20');R(3,23,26,1,'#11182066');
  if(x===5&&[2,13,25,37].includes(y)){R(3,9,26,14,'#2d3336');R(4,10,24,12,'#575047');const n=[2,13,25,37].indexOf(y)+1;for(let i=0;i<n;i++)R(9+i*4,14,2,4,m.light)}
 }
 if((x===3||x===7)&&y%6===3){R(9,5,14,19,'#23242a');R(11,7,10,13,'#584737');R(14,9,4,7,m.light);R(13,8,6,1,'#b0a28b')}
 if(t===3){R(0,0,32,32,'#392e2d');R(2,1,28,29,'#786348');R(5,4,22,23,'#211f24');R(15,4,2,23,'#aa8e57');R(10,15,3,3,'#e6c47d');R(3,1,26,2,'#c1a479');R(3,28,26,3,'#a18c70')}
}
function entranceTile(x,y,t){paintEntranceTile(ctx,x,y,t)}
function entranceLightPlan(y,now,reduced=false){
 const m=entranceMaterial(y),clock=Number.isFinite(now)?now:0;
 return {radius:56-m.depth*6,alpha:(.21-m.depth*.025)*(reduced?1:.94+.06*Math.sin(clock/900+y)),depth:m.depth};
}
function paintEntranceLighting(g,visible,now,reduced=false){
 g.save();
 try{
  for(let y=3;y<39;y+=6)for(const x of [3,7]){
   if(!visible(x,y))continue;
   const a=entranceLightPlan(y,now,reduced),px=x*32+16,py=y*32+14;
   const glow=g.createRadialGradient(px,py,1,px,py,a.radius);
   glow.addColorStop(0,'rgba(232,178,105,'+a.alpha+')');glow.addColorStop(1,'rgba(232,178,105,0)');
   g.fillStyle=glow;g.fillRect(px-a.radius,py-a.radius,a.radius*2,a.radius*2);
  }
  if(visible(5,39)){const x=176,y=39*32+16,glow=g.createRadialGradient(x,y,1,x,y,68);glow.addColorStop(0,'rgba(193,161,112,.25)');glow.addColorStop(1,'rgba(193,161,112,0)');g.fillStyle=glow;g.fillRect(x-68,y-68,136,136)}
 }finally{g.restore()}
}
let surfaceQuakeUntil=0,surfaceQuakeStarted=0;
function surfaceAftershock(){
 surfaceQuakeStarted=performance.now();surfaceQuakeUntil=surfaceQuakeStarted+1600;
 if(sound&&audio?.state==='suspended')audio.resume().catch(()=>{});
 if(!window.dungeonSceneEffect?.('aftershock')){beep(42,.7,'triangle');beep(61,.4,'sawtooth')}
 notify('AFTERSHOCK');
 const witness=surfaceEncounters().filter(p=>p.id!=='radio').sort((a,b)=>Math.hypot(a.x-state.x,a.y-state.y)-Math.hypot(b.x-state.x,b.y-state.y))[0];if(witness&&Math.hypot(witness.x-state.x,witness.y-state.y)<5)caption(witness.name,'Another one! Stay away from the buildings!',true);
}
// Original skyline silhouettes, with static depth bands and seeded lit windows.
function seattleFilmSkyline(g,damage=0){
 const d=Math.max(0,Math.min(1,Number.isFinite(damage)?damage:0));
 const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 g.save();
 try{
  for(let y=8;y<124;y+=8)R(0,y,384,8,['#151e2e','#182334','#1c2938','#202d3a'][Math.min(3,Math.floor(y/32))]);
  for(let i=0;i<17;i++){
   const x=i*24-4,h=22+(i*31)%48,y=124-h,w=17+(i*7)%11;
   R(x,y,w,h,'#283544');R(x,y,w,2,'#354452');R(x+w-3,y,3,h,'#202c39');
   if(i%3===0){R(x+5,y-5,w-10,5,'#283544');R(x+Math.floor(w/2),y-11,1,6,'#64717b')}
   for(let j=0;j<3;j++)for(let k=0;k<2;k++){
    if((i+j+k)%4!==0&&d<(i%5+1)/6)R(x+4+k*7,y+8+j*10,2,2,'#9a9276');
   }
  }
  // Space Needle: taper, observation deck, crown, antenna and split supports.
  R(295,12,2,19,'#85939a');R(292,31,8,3,'#a1adae');R(285,34,22,3,'#6f818d');
  R(280,37,32,4,'#9aa6a7');R(283,41,26,4,'#3c5360');R(286,45,20,2,'#ae9d79');
  for(let i=0;i<5;i++)R(285+i*5,42,2,2,'#c7ba92');
  R(292,47,8,45,'#6d7d87');R(293,47,2,45,'#a1a7a4');
  for(let i=0;i<8;i++){R(292-i,88+i*4,2,4,'#707d85');R(298+i,88+i*4,2,4,'#586875')}
 }finally{g.restore()}
}
// Stage lighting and dust are presentation-only and stay deterministic in reduced motion.
function seattleFilmDustPlan(damage,elapsed,reduced=false){
 const d=Math.max(0,Math.min(1,Number.isFinite(damage)?damage:0)),time=Number.isFinite(elapsed)?Math.max(0,elapsed):0;
 if(d<=0)return [];
 return Array.from({length:12},(_,i)=>{
  const p=reduced?i/12:((time/3600+i/12)%1);
  return {x:Math.round((i*73+17+p*42)%384),y:Math.round(130+(i*19)%36-p*34),w:Math.round(18+p*24),h:Math.round(4+p*9),alpha:d*.12*(1-p)};
 });
}
function paintSeattleFilmDust(g,damage,elapsed,reduced){
 g.save();
 try{g.fillStyle='#b2a18c';for(const p of seattleFilmDustPlan(damage,elapsed,reduced)){g.globalAlpha=p.alpha;g.fillRect(p.x,p.y,p.w,p.h)}}finally{g.restore()}
}
function surfaceCutscene(page,tag,line,next,skip){
 clearInterval(dialogueTimer);
 showModal('<section class="conversation"><small>PROLOGUE · THE NIGHT SEATTLE FELL · '+(page+1)+'/3</small><h2>'+safeAttr(tag)+'</h2><canvas id="surfaceFilm" width="384" height="216" aria-label="Animated Seattle disaster scene" style="width:100%;image-rendering:pixelated;display:block"></canvas><p>'+safeAttr(line)+'</p><button class="widebtn" id="filmNext">'+(page===2?'Hear the transmission':'Continue')+'</button><button class="smallbtn" id="filmSkip">Skip prologue and introduction</button></section>');
 const c=$('#surfaceFilm'),g=c.getContext('2d'),start=performance.now();
 if(page===1)window.dungeonSceneEffect?.('collapse');
 $('#filmNext').onclick=()=>{window.stopDungeonSceneEffects?.();next()};$('#filmSkip').onclick=()=>{window.stopDungeonSceneEffects?.();skip()};
 function film(now){
  if(!c.isConnected)return;
  const reduced=ambientMotion.matches,elapsed=now-start,t=reduced?1:Math.min(1,elapsed/4200),damage=page===0?0:page===1?Math.max(0,Math.min(1,(t-.12)/.78)):1;
  const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),w,h)};
  rect(0,0,384,216,'#101725');g.save();
  if(!reduced){const eased=t*t*(3-2*t),zoom=page===0?1.02+.13*eased:page===1?1.08+.06*damage:1.02+.17*eased,focus=page===0?60:page===1?190:208;g.translate(192,108);g.scale(zoom,zoom);g.translate(-192+(192-focus)*(zoom-1)/zoom,-108)}
  if(page===1&&!reduced){const shake=Math.sin(Math.PI*damage);g.translate(Math.sin(now/31)*5*shake,Math.cos(now/43)*3*shake)}
  seattleFilmSkyline(g,damage);
  rect(-5,124,394,100,'#29313a');rect(0,151,384,5,'#51504b');
  // Street-side curb, reflected window light and perspective lane markings.
  rect(0,125,384,3,'#50535a');rect(0,129,384,2,'#77716a');
  for(let i=0;i<8;i++){const x=i*55-12;rect(x,187,28,2,'#857960');rect(x-4,189,32,1,'#514a44');}
  for(const x of [105,247,365]){rect(x,115,2,38,'#575b60');rect(x-8,114,12,3,'#6b6b67');rect(x-8,117,7,2,'#a69c7b');}
  for(let i=0;i<9;i++){
   const x=i*45-9,h=43+(i*37)%69,localDamage=page===1?Math.max(0,Math.min(1,(damage-(i%4)*.09)*1.5)):damage;
   const drop=Math.floor(localDamage*(i%3===1?0:h*.65)),roof=125-h,base=roof+drop;
   rect(x,base,37,h-drop,'#313a48');rect(x,base,37,3,'#4c515a');rect(x+34,base,3,h-drop,'#222934');
   for(let y=base+6;y<116;y+=12)for(let j=0;j<3;j++){const lit=localDamage<.35&&(i+j+Math.floor(y/12))%4!==0;rect(x+4+j*10,y,5,6,'#19212c');rect(x+5+j*10,y+1,3,4,lit?'#b09a72':'#303845')}
   if(localDamage>.12){g.strokeStyle='#171d25';g.lineWidth=2;g.beginPath();g.moveTo(x+11,base);g.lineTo(x+19,base+9);g.lineTo(x+15,base+16);g.lineTo(x+26,Math.min(124,base+28));g.stroke()}
   if(drop){
    if(page===1&&localDamage<1&&!reduced){const f=localDamage,fall=f*f*drop;g.save();g.translate(x+18+(i%2?1:-1)*f*9,roof+fall);g.rotate((i%2?1:-1)*f*.28);rect(-18,0,36,Math.max(4,drop*(1-f)),'#50515a');rect(-18,0,36,2,'#78736d');g.restore();
     for(let j=0;j<8;j++){const q=Math.max(0,Math.min(1,f*1.5-j*.075));if(q>0&&q<1){const dx=(j%2?1:-1)*q*(7+j*3);rect(x+18+dx,roof+q*q*(h+20),3+j%5,2+j%4,j%2?'#79716a':'#555861')}}
    }
    for(let j=0;j<8;j++){const rx=x+(j*13)%35,ry=121-(j*7)%Math.max(4,Math.round(18*localDamage));rect(rx,ry,6+j%4,4+j%3,'#5b514c');rect(rx,ry,6+j%4,1,'#82736a')}
    for(let j=0;j<6;j++){const f=reduced?j/6:(elapsed/2300+j/6+i*.07)%1;g.globalAlpha=.17*localDamage*(1-f);rect(x+10+f*28,121-f*42,12+f*22,5+f*12,'#b0a497')}g.globalAlpha=1;
   }
  }
  for(let i=0;i<3;i++){const x=55+i*114,y=166+i%2*17;rect(x,y+7,40,10,'#11151c');rect(x+3,y,33,12-damage*5,i%2?'#824b43':'#647786');rect(x+10,y-5+damage*7,17,8,'#394955');rect(x+4,y+12,8,6,'#10131a');rect(x+28,y+12,8,6,'#10131a')}
  if(damage){for(let i=0;i<35;i++){const x=(i*67)%384,y=134+(i*29)%76;rect(x,y,3+i%8,2+i%5,'#655b53')}g.strokeStyle='#11151c';g.lineWidth=3;g.beginPath();g.moveTo(0,205);g.lineTo(88,186);g.lineTo(125,203);g.lineTo(204,157);g.lineTo(384,196);g.stroke();paintSeattleFilmDust(g,damage,elapsed,reduced);g.globalAlpha=1}
  if(damage>.2){for(const [x,y] of [[83,157],[197,144],[309,174]]){const f=reduced?x:elapsed/1000+x;const glow=g.createRadialGradient(x,y,1,x,y,22);glow.addColorStop(0,'rgba(239,117,49,'+(.17+.08*Math.sin(f*4))+')');glow.addColorStop(1,'rgba(239,117,49,0)');g.fillStyle=glow;g.fillRect(x-22,y-22,44,44);for(let j=0;j<4;j++){const h=3+Math.round(2*Math.sin(f*6+j));rect(x-5+j*3,y-h,3,h,j%2?'#e8a458':'#a94d35')}}}
  if(page===2){for(const x of [133,262]){rect(x-7,163,46,8,'#17151e');rect(x,158-32*t,32,32*t,'#716777');rect(x+5,163-27*t,22,27*t,'#292044');rect(x+8,163-24*t,16,24*t,'#674f91');rect(x+13,163-20*t,6,20*t,'#b99cea')}}
  // Use the selected crawler's actual appearance, with a staged reaction.
  const stumble=page===1?Math.sin(Math.PI*damage)*13:0,heroX=34-stumble,heroY=184+(page===1?Math.sin(Math.PI*damage)*5:0);
  rect(heroX-15,heroY-2,30,4,'#16191e');g.save();g.translate(Math.round(heroX),Math.round(heroY));if(page===1&&!reduced)g.rotate(-Math.sin(Math.PI*damage)*.25);
  const pose=crawlerPose(page===2?'up':'side',page===1&&!reduced&&damage<.95?Math.floor(elapsed/90)%16:0,state.character||{},{});
  g.imageSmoothingEnabled=false;g.drawImage(pose,-18,-48,36,48);
  if(page===0){
   const lighting=t<.26,inhale=t>=.26&&t<.57,handY=lighting||inhale?-33:-21;
   // The opposite hand holds a tiny illuminated phone; scrolling and notification are pixel animation only.
   rect(-9,-24,7,5,skinTones[state.character?.skin]||skinTones[2]);rect(-13,-31,8,13,'#121922');rect(-12,-30,6,10,'#8bd2e4');for(let j=0;j<3;j++)rect(-11,-29+j*3,4,1,(Math.floor(elapsed/300)+j)%3===0?'#e4f7fa':'#4e869a');
   rect(7,-25,5,Math.abs(handY+25)+3,state.character?.shirtColor||'#536275');
   rect(10,handY,5,4,skinTones[state.character?.skin]||skinTones[2]);rect(14,handY,7,2,'#e4d7c5');rect(21,handY,2,2,'#ed8050');
   if(lighting){rect(19,handY+4,4,5,'#78858c');rect(20,handY-1,2,4,'#eab86b')}
   if(!lighting){for(let i=0;i<4;i++){const f=reduced?i/4:(elapsed/1600+i/4)%1;g.globalAlpha=.22*(1-f);rect(22+f*12,handY-4-f*19,3+f*5,3+f*3,'#c1c4c9')}g.globalAlpha=1}
  }
  g.restore();
  if(page===0&&t>.4){rect(72,82,132,29,'#192434');rect(72,82,132,2,'#8bd2e4');g.font='bold 9px monospace';g.fillStyle='#deedf4';g.fillText('SURVIVAL QUIZ',79,94);g.font='8px monospace';g.fillText('Tap Continue to open',79,105)}
  if(page===1&&damage>.08){const fall=Math.min(1,damage*2.5);rect(49+fall*22,157+fall*28,5,2,'#c4b6a1');rect(54+fall*22,157+fall*28,2,2,'#bd704a')}
  if(page===1&&damage>0&&damage<1&&!reduced){for(let i=0;i<17;i++){const f=Math.max(0,Math.min(1,damage*1.7-(i%5)*.11));if(f>0&&f<1)rect(18+(i*43)%350+(i%3-1)*f*18,65+(i*17)%55+f*f*70,3+i%5,3+i%3,'#72645e')}}
  g.restore();
  if(!reduced){const fade=Math.max(0,1-elapsed/500);g.globalAlpha=fade*.8;rect(0,0,384,216,'#080b11');g.globalAlpha=1}
  const vignette=g.createRadialGradient(192,108,70,192,108,225);vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(0,0,0,.48)');g.fillStyle=vignette;g.fillRect(0,0,384,216);rect(0,0,384,8,'#080b11');rect(0,208,384,8,'#080b11');
  if(!ambientMotion.matches)requestAnimationFrame(film);
 }requestAnimationFrame(film);
}
function surfaceWreck(px,py,variant){
 ctx.save();ctx.translate(px+16,py+16);ctx.rotate(variant%2?-.24:.19);
 const f=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
 f(-15,-7,30,16,'#151920');f(-12,-10,7,4,'#111318');f(6,-10,7,4,'#111318');f(-12,7,7,4,'#111318');f(6,7,7,4,'#111318');
 f(-14,-7,28,14,['#73504b','#596c7a','#77766b'][variant%3]);f(-13,-6,9,11,'#918078');f(-3,-6,13,11,'#303b45');f(0,-4,6,8,'#65717a');f(-2,-1,13,3,'#514b4e');f(9,-6,5,11,'#534c4d');f(-14,-5,2,3,'#c1af85');f(12,3,2,3,'#a45147');
 ctx.strokeStyle='#1b2028';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-12,-6);ctx.lineTo(-5,1);ctx.lineTo(-10,6);ctx.moveTo(2,-5);ctx.lineTo(5,1);ctx.lineTo(1,5);ctx.stroke();ctx.restore();
}
// Fine-scale road wear and fragments are flat art; no collision or tile changes.
function seattleStreetDetail(x,y){
 const k=((x*37+y*61)%19+19)%19;
 return {k,edge:k%3===0,glass:k%5===0,patch:k%4===0};
}
function paintSeattleStreetDetail(g,x,y){
 const px=x*32,py=y*32,d=seattleStreetDetail(x,y);
 const R=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(px+a,py+b,w,h)};
 if(d.edge){R(1,2,29,1,'#7d776b');R(1,3,29,2,'#45484a');R(1,5,29,1,'#272b32')}
 if(d.patch){R(7,17,15,9,'#292e36');R(8,18,13,1,'#41454b');R(9,24,12,1,'#242830')}
 if(d.glass){for(let i=0;i<5;i++)R(4+(d.k+i*7)%24,7+(d.k+i*11)%22,2,1,i%2?'#a3b2b0':'#626f75')}
}
function surfaceRuinedBlock(x,y){
 const px=x*TILE,py=y*TILE,k=(x*37+y*19)%11;
 const R=(a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(px+a,py+b,w,h)};
 R(0,0,32,32,'#282b33');R(0,27,32,5,'#20242a');
 if(k<5){const h=10+k*3;R(1,2,30,h,'#51494a');R(1,2,30,2,'#71635d');R(2,h+2,28,3,'#36343a');for(let i=0;i<3;i++){R(4+i*9,6,6,7,'#171e28');R(4+i*9,6,1,7,'#77716c');R(6+i*9,10,3,1,'#3e4851')}R(12,3,3,h,'#292930');R(14,6,3,3,'#272a30');R(16,10,5,2,'#292930');}
 else if(k<8){R(3,3,26,4,'#766b63');R(5,7,4,21,'#585b61');R(23,6,4,21,'#53535b');ctx.strokeStyle='#77695d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px+5,py+8);ctx.lineTo(px+26,py+24);ctx.moveTo(px+24,py+7);ctx.lineTo(px+7,py+26);ctx.stroke();}
 else{R(3,4,25,15,'#4a4444');R(5,7,19,9,'#212830');R(2,20,28,5,'#62574e');}
 for(let i=0;i<8;i++){const ax=(x*11+y*7+i*13)%27,ay=18+(x*3+y*9+i*7)%11,w=3+i%5;R(ax,ay,w,3,i%2?'#77645a':'#565157');R(ax,ay+3,w,1,'#343238');}
 if(k===10)surfaceWreck(px,py,x+y);
}
const seattleDamageArt = new Map();
const seattleDamageSites = [
 {kind:'storefront', x:9, y:2, w:7, h:2},
 {kind:'overturned', x:7, y:6, w:2, h:2},
 {kind:'street-fault', x:9, y:11, w:7, h:2},
 {kind:'overturned', x:30, y:21, w:2, h:2},
 {kind:'street-fault', x:18, y:30, w:7, h:2}
];

function seattleDamageSprite(kind, width, height){
 if(seattleDamageArt.has(kind))return seattleDamageArt.get(kind);
 const art=document.createElement('canvas');
 art.width=width;art.height=height;
 const brush=art.getContext('2d');
 const rect=(x,y,w,h,color)=>{
  brush.fillStyle=color;
  brush.fillRect(x,y,w,h);
 };
 const polygon=(points,color)=>{
  brush.fillStyle=color;
  brush.beginPath();
  brush.moveTo(...points[0]);
  for(const point of points.slice(1))brush.lineTo(...point);
  brush.closePath();
  brush.fill();
 };
 if(kind==='storefront'){
  const facade=[[0,18],[22,18],[22,7],[75,7],[75,24],[106,29],[129,16],[163,12],[163,6],[207,6],[224,16],[224,54],[155,57],[120,54],[70,60],[0,55]];
  polygon(facade,'#171b22');
  brush.save();
  brush.clip();
  rect(0,22,224,34,'#594640');
  for(let row=0;row<6;row++){
   const y=20+row*6;
   rect(0,y,224,1,'#342d31');
   for(let x=row%2*6;x<224;x+=12)rect(x,y,1,6,'#473835');
  }
  for(const [x,w] of [[9,20],[41,25],[129,19],[158,22],[193,19]]){
   rect(x-2,26,w+4,20,'#8a6c55');
   rect(x,28,w,16,'#222a32');
   rect(x+4,28,1,13,'#596166');
   rect(x,35,w,1,'#4b4950');
  }
  polygon([[62,8],[100,3],[121,16],[118,34],[131,54],[99,59],[81,39]],'#1e2229');
  polygon([[70,25],[90,29],[99,45],[88,48],[72,39]],'#766459');
  polygon([[111,36],[135,49],[129,57],[106,50]],'#6f5a47');
  brush.restore();
  polygon([[0,46],[55,44],[70,52],[0,56]],'#3b2d2e');
  polygon([[133,44],[213,38],[217,49],[136,53]],'#6a3935');
  rect(146,44,55,1,'#c08b63');
  for(let i=0;i<22;i++){
   const x=(i*41)%220,y=48+(i*7)%13;
   rect(x,y,3+i%5,2+i%3,i%2?'#76604e':'#3c373a');
  }
 }else if(kind==='overturned'){
  polygon([[2,24],[23,13],[55,20],[63,40],[49,55],[5,46]],'#1b1f25');
  brush.save();
  brush.translate(32,31);
  brush.rotate(-.36);
  rect(-26,-11,51,25,'#402c2c');
  rect(-23,-9,45,20,'#845851');
  rect(-19,-7,32,15,'#36363e');
  rect(-15,-4,24,3,'#9f8270');
  rect(-4,-2,4,15,'#6e6460');
  for(const x of [-20,13]){
   rect(x,-15,8,8,'#14191e');
   rect(x+2,-14,4,4,'#737776');
   rect(x,9,8,7,'#171b22');
  }
  rect(19,2,4,4,'#c76a52');
  rect(-25,1,4,3,'#b8a77c');
  brush.restore();
  for(let i=0;i<12;i++)rect((i*13)%60,42+(i*7)%18,2+i%3,1,i%2?'#8d9291':'#73604d');
 }else{
  const fault=[[0,18],[29,22],[52,35],[80,31],[111,45],[151,30],[181,33],[224,17],[224,23],[184,40],[152,38],[109,52],[77,39],[50,43],[27,28],[0,24]];
  polygon(fault,'#1b1e26');
  polygon([[27,28],[50,43],[77,39],[109,52],[152,38],[184,40],[211,29],[183,43],[152,42],[108,55],[78,43],[46,47]],'#68584e');
  polygon([[51,35],[62,21],[79,14],[61,23],[55,36]],'#1b1e26');
  polygon([[108,49],[94,61],[95,54],[105,45]],'#1b1e26');
  polygon([[153,36],[168,56],[174,58],[160,34]],'#221e25');
  for(let i=0;i<24;i++){
   const x=(i*31)%220,y=24+(i*7)%30;
   rect(x,y,2+i%4,1+i%2,i%3?'#69615a':'#3d3b40');
  }
 }
 seattleDamageArt.set(kind,art);
 return art;
}

function paintSeattleDamage(visible){
 if(W<44)return;
 for(const {kind,x,y,w,h} of seattleDamageSites){
  if(!visible(x,y)&&!visible(x+w-1,y+h-1))continue;
  ctx.drawImage(seattleDamageSprite(kind,w*TILE,h*TILE),x*TILE,y*TILE);
 }
}

function surfaceTile(x,y,t){
  const px=x*TILE,py=y*TILE;
  const fill=(dx,dy,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(px+dx,py+dy,w,h)};
  const seed=(x*13+y*17)%9;
  if(state.chapter==='surface'){
   if(W>=44&&seattleWater(x,y)){fill(0,0,32,32,'#203743');const wave=ambientMotion.matches?0:Math.floor(performance.now()/450)%8;for(let i=0;i<4;i++)fill((x*7+i*11+wave)%23,(y*9+i*7)%30,8,1,'#49616a');return}
   fill(0,0,32,32,t===2?'#262b32':'#343941');
   if(t===2){
    if(W>=44&&x>=4&&x<=40&&y>=5&&y<=37&&Math.abs(x-12)>4){surfaceRuinedBlock(x,y);return;}
    fill(0,0,32,32,'#33333b');fill(0,27,32,5,'#25272d');
    if(y<17&&Math.abs(x-12)>=3){fill(0,0,32,10+seed,'#50464a');fill(4,3,7,7,'#171d27');fill(20,4,8,6,'#20252e');fill(0,12+seed,18,4,'#766258');fill(22,16,10,9,'#443e40')}
    for(let i=0;i<7;i++){let a=(x*11+y*7+i*13)%28,b=(y*9+x*3+i*7)%27;fill(a,b,3+i%5,2+i%4,i%2?'#70625b':'#49464a')}
    if(y%5===0&&Math.abs(x-12)===3)surfaceWreck(px,py,x+y);
    else if(y<18&&Math.abs(x-12)>=4){
     if(seed%3===0){fill(2,2,28,16,'#534b49');for(let i=0;i<4;i++){fill(3+i*7,3,5,6,'#151c25');fill(i*8,10,7,2,'#766154')}fill(0,19,22,5,'#88756a');fill(19,23,11,7,'#5c5350')}
     if(seed%3===1){fill(4,4,24,4,'#77716d');fill(8,9,4,19,'#5c5d60');fill(23,8,4,20,'#65656a');ctx.strokeStyle='#25282d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px+2,py+29);ctx.lineTo(px+27,py+5);ctx.moveTo(px+5,py+5);ctx.lineTo(px+25,py+26);ctx.stroke()}
     if(seed%3===2){for(let i=0;i<8;i++){const bx=(i*11+seed)%27,by=(i*7+seed)%25;fill(bx,by,5+i%4,4,'#79635a');fill(bx,by+3,5+i%4,1,'#483d3c')}}
    }
    if(x===8&&y===10){fill(2,3,28,12,'#202b30');fill(3,4,26,10,'#38534a');ctx.fillStyle='#c6c9ae';ctx.font='5px monospace';ctx.fillText('PIONEER SQ',px+3,py+11);fill(4,15,2,15,'#64666a')}
    if(x===16&&y===14){fill(8,4,16,21,'#30292b');fill(10,6,12,16,'#844b40');fill(12,9,8,5,'#b3a28c');fill(14,25,3,5,'#56575a')}
    if(y===20&&Math.abs(x-12)===2){fill(3,3,26,26,'#665c70');fill(7,7,18,22,'#35274e');fill(10,10,12,19,'#8266b0')}
    return;
   }
   fill(0,31,32,1,'#22262d');fill(31,0,1,32,'#282c33');
   if(seed%3===0){ctx.strokeStyle='#171c24';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px,py+seed);ctx.lineTo(px+11,py+13);ctx.lineTo(px+7,py+20);ctx.lineTo(px+25,py+32);ctx.stroke()}
   for(let i=0;i<4;i++)fill((seed*5+i*9)%29,(seed*3+i*7)%28,3,2,'#706259');
   if(W>=44)paintSeattleStreetDetail(ctx,x,y);
   if(x===12&&y<20&&seed%3!==0)fill(15,3,2,12,'#8b805d');
   if(y===7||y===15){for(let i=0;i<32;i+=8)fill(i,23,5,4,'#777975')}
   if(seed===5){fill(4,9,11,2,'#757776');fill(7,7,2,8,'#4b5056');fill(20,22,3,3,'#9ca6a9');fill(23,19,2,2,'#a7afb0')}
   if(seed===7){fill(2,24,9,5,'#514842');fill(3,23,7,2,'#756159')}
   if(x===10&&[8,12,16].includes(y)){fill(3,7,3,18,'#554a40');fill(2,4,6,5,'#c09260')}
   if(W>=44&&t===1&&x>=4&&x<=40&&y>=5&&y<=37){
    if((x*31+y*17)%37===0&&Math.abs(x-12)>3){fill(4,20,21,6,'#24262d');surfaceWreck(px,py,x+y)}
    else if([9,14,19,24,31,36].includes(y)&&x%3===0)fill(9,15,14,1,'#817963');
    if((x*7+y*13)%17===0){fill(3,3,12,2,'#6a6158');fill(5,5,8,2,'#413c40');fill(19,25,4,2,'#8b8172')}
   }
   if(t===3){fill(0,0,32,32,'#211a2d');fill(2,2,28,30,'#72637e');fill(6,6,20,26,'#36274f');fill(10,8,12,24,'#9a7ac9');fill(14,9,4,22,'#d2b5ef')}
   return;
  }
  if(t===2){
    fill(0,0,32,32,y<18?'#293f39':'#303c38');
    if(y<11&&Math.abs(x-12)>=4&&Math.abs(x-12)<=7){
      fill(0,0,32,32,'#674c43');fill(0,15,32,2,'#493936');fill(3,3,10,10,'#25353d');fill(4,4,7,7,'#9e8768');fill(19,3,9,10,'#354750');fill(0,26,32,6,'#40494c');return
    }
    fill(seed+2,8+seed,2,3,'#587058');fill(22,24-seed,3,2,'#425747');
    if(seed<3){fill(13,18,5,12,'#584635');fill(5,11,21,11,'#192f30');fill(8,5,15,12,'#284e44');fill(11,3,9,8,'#416557')}
    if(y>=17&&y<=22&&Math.abs(x-12)===2){fill(0,0,32,32,'#324048');fill(2,2,28,12,'#596466');fill(0,17,14,13,'#455356');fill(17,17,15,13,'#526066')}
    return;
  }
  fill(0,0,32,32,y<17?'#736b56':'#4b5051');
  if(y>=17){for(let i=0;i<32;i+=8){fill(0,i,32,2,'#86887a');fill(0,i+6,32,2,'#333d41')}}
  else{fill(3,seed+4,10,2,'#908369');fill(17,19+seed,8,2,'#594f43')}
  if(y===12&&x===10){fill(12,7,3,19,'#5e4430');fill(4,5,21,11,'#bf9f67');fill(7,8,14,1,'#53432e');fill(8,11,10,1,'#53432e')}
  if(y===16&&x===10){fill(4,12,10,2,'#62a8b3');fill(12,14,3,5,'#438197')}
  if(y===22)fill(0,12,32,20,'#141d25');
  if(x===10&&[8,12,16].includes(y)){fill(4,7,3,20,'#3a342e');fill(1,3,9,8,'#42392d');fill(3,4,5,5,'#ffc978')}
}
const campaignActs=['The Lost Shift','Signal in the Dark','The Drowned Network','The Furnace Circuit','The Last Bargain','The Final Broadcast'];
const campaignStories=[
 ['The missing rope keeper','Find Iven and restore the bell vault. Search for signs of his missing crew.'],
 ['The flooded rescue','Restore the pump and try to escort Tess to safety.'],
 ['The broken cage','Release the brake and defeat the guardian holding the miners.'],
 ['A new identity','Register your race and class with Rowan and transmit a rescue signal.'],
 ['Records of the lost','Recover the archive map and search for hidden evidence.'],
 ['A voice above','Ground the sky relay and defeat the guardian to reconnect the city.'],
 ['The locked waterways','Open the lock gates and break the patrol network.'],
 ['Borrowed time','Raise the bridge and recover supplies for the next descent.'],
 ['The mirror witness','Find the mirror well and defeat the guardian hiding the truth.'],
 ['The furnace rebellion','Vent the kiln and fight the dungeon’s enforcers.'],
 ['The evacuation line','Sound the platform chime and search the abandoned stations.'],
 ['The court of fire','Use the cinder cistern and defeat the Inquisitor.'],
 ['The last known floor','Uncover the brine map where Rowan’s expedition ended. The broadcast archive confirms that no crawler in the show’s history has ever survived beyond Floor 13. The producers call it the natural limit.'],
 ['Beyond the broadcast','The stairs open onto a world the audience was never meant to see: hidden districts, guarded estates and factions living in comfort beneath the Underfloor AI. Their residents believe Floor 13 is the end of every crawler story.'],
 ['The iron contract','The hidden society is real. Its wealthy patrons trade favors and contracts beneath the dungeon, certain the crawlers will never reach them.'],
 ['The last supply line','The factions have begun to notice the impossible signal from below. Their old alliances are shifting as the crawler advances.'],
 ['Names in the crypt','The crypt records the names of past expeditions—and the wealthy families who profited from their disappearance.'],
 ['The final transmission','The last bell carries the broadcast into the hidden city. The people who thought the crawl was over must finally watch.']
];
function campaignRecord(){
 const records=state.campaignObjectives??={};
 return records[state.floor]??={kills:0,finds:(state.discoveries||[]).filter(d=>d.used).length+(state.investigated||[]).length+(state.secrets||[]).filter(d=>d.opened).length,claimed:{},entered:true};
}
function campaignTasks(){
 const f=state.floor,r=campaignRecord(),relay=state.relay;
 return [
 {id:'station',label:'Activate '+relayName(),value:relay?.used?1:0,need:1},
 {id:'hunt',label:'Defeat hostile mobs',value:r.kills,need:Math.min(10,3+Math.floor(f/2))},
 {id:'explore',label:'Investigate discoveries or hidden sites',value:r.finds,need:2},
 ...(f===1?[{id:'story',label:'Meet Iven',value:state.foundKeeper?1:0,need:1}]:f===2?[{id:'story',label:'Rescue Tess',value:state.season?.crew==='saved'?1:0,need:1}]:f===4?[{id:'story',label:'Register your identity',value:state.identityLocked?1:0,need:1}]:f%3===0?[{id:'story',label:'Defeat the guardian',value:state.guardianRecord?.some(v=>v.floor===f)?1:0,need:1}]:[])
 ];
}
function claimCampaignTask(id){
 if(state.chapter!=='mine'||state.dead||bossFight)return false;
 const r=campaignRecord(),task=campaignTasks().find(t=>t.id===id);
 if(!task||r.claimed[id]||task.value<task.need)return false;
 r.claimed[id]=true;const gold=15+state.floor*5;state.gold+=gold;state.xp+=20+state.floor*8;awardBox(id==='story'||state.floor>=10?'Silver':'Bronze');checkLevel();highlight('Objective complete: '+task.label,15+state.floor*3);persistCampaign();return true;
}
function campaignJournal(){
 if(state.chapter!=='mine'||state.dead||bossFight)return;
 const f=state.floor,r=campaignRecord(),[title,story]=campaignStories[f-1];
 showModal('<small>ACT '+Math.ceil(f/3)+' · '+campaignActs[Math.floor((f-1)/3)]+'</small><h2>'+title+'</h2><p>'+story+'</p><p>Floor '+f+' / 18 · Optional field objectives earn XP, gold and loot boxes. Claim before descending.</p>'+campaignTasks().map(t=>'<div class="campaign-task"><b>'+safeAttr(t.label)+'</b><small>'+Math.min(t.value,t.need)+' / '+t.need+'</small><button class="widebtn" data-campaign-task="'+t.id+'" '+(r.claimed[t.id]||t.value<t.need?'disabled':'')+'>'+(r.claimed[t.id]?'Reward claimed':t.value>=t.need?'Claim XP, gold & loot box':'In progress')+'</button></div>').join('')+ '<h3>Resident requests</h3>'+ (residentJournalRows()||'<p>No accepted resident requests on this floor.</p>')+button('campaignClose','Return to crawl'));
 $$('[data-campaign-task]').forEach(b=>b.onclick=()=>{if(claimCampaignTask(b.dataset.campaignTask)){render();campaignJournal()}});
 $('#campaignClose').onclick=closeModal;
}
function settleCampaignFloor(){
 if(state.chapter!=='mine')return;
 for(const t of campaignTasks())if(t.value>=t.need)claimCampaignTask(t.id);
 const r=campaignRecord();if(!r.cleared){r.cleared=true;state.gold+=10+state.floor*3;state.xp+=15+state.floor*5;checkLevel();persistCampaign()}
}
function expeditionGoal(floor,guardianAlive,won,identityLocked){
 if(won)return 'Campaign complete · All 18 floors cleared.';
 if(floor>=4&&!identityLocked)return 'Register your race and class with Guild Master Rowan.';
 if(guardianAlive)return 'Defeat the floor '+floor+' guardian before descending.';
 if(floor===18)return 'Reach the final stairs to complete the campaign.';
 if(floor%3===0)return 'Guardian defeated · Reach the stairs to descend.';
 return 'Explore this floor and locate the one-way stairs.';
}
function updateCollapseDisplay(){
 const clock=$('#collapseClock');if(!clock||!state)return;
 let label='',value='',phase='off',paused=false;
 const format=seconds=>{const n=Math.max(0,Math.ceil(seconds));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')};
 const recap=arrivalRecapRemaining();
 if(state.campaignWon)value='ALL CLEAR';
 else if(state.chapter==='surface'||state.chapter==='create'){value='2:17 AM';}
 else if(state.chapter==='descent')value='OFF AIR';
 else if(recap){label='RECAP ';value=format(recap/1000);phase='recap';}
 else{
  const remaining=Math.max(0,state.collapseLeft??900);
  label='FLOOR COLLAPSE ';value=format(remaining);
  phase=remaining<=10?'critical':remaining<=60?'danger':evacuationOpen(remaining)?'evacuation':'normal';
  paused=!!(state.dead||pauseStarted!==null||window.DCKNet?.recovering||(bossFight&&!window.DCKNet?.inRoom)||activeLoot||remoteLoot||(modalOpen()&&$('#rivalScene')));
 }
 const signature=[label,value,phase,paused].join('|');
 if(clock.dataset.signature===signature)return;
 clock.dataset.signature=signature;clock.dataset.phase=phase;clock.dataset.paused=String(paused);
 clock.querySelector('.collapse-label').textContent=label;
 clock.querySelector('.collapse-value').textContent=value;
 clock.setAttribute('aria-label',label+value+(phase==='critical'?' · critical':phase==='danger'?' · final minute':phase==='evacuation'?' · evacuation open':'')+(paused?' · paused':''));
}
function chapterHUD(){
  if(interiorSite()){$('#roomName').textContent=cityServices[state.cityInterior.id].name;$('#objective').textContent='APPROACH THE COUNTER';$('#goals').textContent='Walk to the counter to interact. Exit south. Collapse timer remains active.';$('#coords').textContent='CITY INTERIOR';return}
  const surface=state.chapter==='create'||state.chapter==='surface';
  $('#heroName').textContent=crawlerTitle();
  if(state.hall){
    if(activeBasicRefuge()){$('#roomName').textContent='Basic refuge';$('#floorTag').textContent='SANCTUARY';$('#objective').textContent='FOOD & WASHROOM';$('#coords').textContent='REFUGE '+(state.hall.index+1);$('#bossbar').classList.add('hidden');$('#goals').textContent='Protected room · Food counter west · Washroom east · Exit south'+(evacuationOpen(state.collapseLeft)?' · Recap available at a full guild sanctuary.':'');return}
    const wing=sanctuaryWing();
    $('#roomName').textContent=wing?.name||hallStyles[hallTheme()].name;$('#floorTag').textContent='SANCTUARY';
    $('#objective').textContent=personalMenusLocked()?'SPEAK TO ROWAN':(wing?'RETURN SOUTH TO MAIN HALL':'EXPLORE SANCTUARY WINGS');
    $('#coords').textContent='HALL '+(state.hall.index+1);$('#bossbar').classList.add('hidden');
    let goal='Open arches: west beds & kitchen · east supplies & washrooms · north lounge and broadcast TV · south exit.';
    if(personalMenusLocked())goal='Walk to the guild master and tap Interact.';
    else if(recapAvailable()){
      const direction=state.hall.wing==='lounge'?'Use the television at the north wall.':
        wing?'Return south to the main hall to watch the recap.':'Use the central broadcast TV at the north wall or enter the open north lounge.';
      goal='TV RECAP LIVE · '+direction;
    }
    if(arrivalRecapRemaining()){
      $('#objective').textContent='FLOOR '+String(state.floor).padStart(2,'0')+' SAFE ROOM · EXIT OPENS AFTER RECAP';
      goal='FLOOR '+state.recapHold.fromFloor+' RECAP LIVE · Watching is optional. '+goal.replace('TV RECAP LIVE · ','');
    }
    $('#goals').textContent=goal;
    return;
  }
  if(state.chapter==='descent'){$('#roomName').textContent='THE DESCENT · GUILD ENTRANCE';$('#floorTag').textContent='ENTRANCE';$('#objective').textContent='FOLLOW THE DIM LIGHTS';$('#goals').textContent='Reach the guild door at the end of the passage.';return}
  if(!surface){
    if(state.campaignWon){$('#objective').textContent='CAMPAIGN COMPLETE';return}
    $('#objective').textContent=identityRegistrationRequired(state.floor,state.identityLocked)?'REGISTER AT THE GUILD':evacuationOpen(state.collapseLeft)?'STAIRS OPEN • TV RECAP LIVE':'EXPLORE • STAIRS SEALED';
    if(state.chapter==='mine'){
      const rec=campaignRecord(),tasks=campaignTasks();$('#goals').insertAdjacentHTML('afterbegin','<div class="goal"><b>'+safeAttr(campaignStories[state.floor-1][0])+'</b> · '+tasks.filter(t=>t.value>=t.need).length+'/'+tasks.length+' objectives</div><button class="smallbtn" id="campaignObjectives">Campaign objectives</button>');$('#campaignObjectives').onclick=campaignJournal;
      const goal=state.foundKeeper?'Investigate the current floor and look for evidence of the missing crew.':'Find the rope keeper on the first floor. Stand beside him and tap Interact to talk.';
      if(state.floor===1||state.foundKeeper&&state.floor<=3&&!state.minersFree)$('#goals').insertAdjacentHTML('afterbegin','<div class="goal">'+goal+'</div>');
    }
    return;
  }
  $('#roomName').textContent=state.x<=8?'PIONEER SQUARE · WEST PLAZA':state.x>=17?'PIONEER SQUARE · EAST ALLEY':'PIONEER SQUARE · SEATTLE';
  $('#floorTag').textContent='SURFACE';$('#depthStat').textContent='0';
  $('#goals').textContent='Optional encounters: '+Object.keys(state.surfaceChoices||{}).length+'/'+surfaceEncounters().length+' · Observations: '+(state.surfaceEvidence||[]).length+'/'+availableSurfaceEvidence().length+'. Reach the entrance to descend.';$('#goals').insertAdjacentHTML('beforeend','<button class="smallbtn" id="surfaceJournalButton">Seattle field journal</button>');$('#surfaceJournalButton').onclick=surfaceJournal;
  $('#objective').textContent='REACH THE DUNGEON ENTRANCE';
}

const worldEntrances=['Seattle, USA','Nairobi, Kenya','Accra, Ghana','Mexico City, Mexico','Tokyo, Japan','São Paulo, Brazil','Manila, Philippines','Cairo, Egypt','Berlin, Germany','Mumbai, India','Auckland, New Zealand','Toronto, Canada'];
function fresh(){return {floor:1,origin:'Seattle, USA',x:15,y:9,hp:100,maxHp:100,hunger:100,mp:0,maxMp:0,xp:0,nextXp:100,level:1,power:8,armor:0,gold:0,kills:0,steps:0,inventory:[],achievements:[],rooms:0,dead:false,feed:[],boss:null,stairs:false,torchTurns:0,weapon:null,skillPoints:0,foundationRanks:{power:0,armor:0},foundationRanksLegacy:false,coinsFound:0,facing:'down'};}
function rng(seed){let x=seed>>>0;return()=>{x=(x*1664525+1013904223)>>>0;return x/4294967296}}
const sceneryArt=new Image();sceneryArt.src='scenery.png';
const sights=[
 ['Survey desk','A surveyor traced the rescue shaft in blue pencil. The chart reveals the surrounding passages.'],
 ['Emergency radio','A signal breaks through the static: “Seattle Rescue listening.” A voice reads you the next section of the mine map.'],
 ['Shift memorial','Names of the lost shift are stamped into brass. Beneath them, a maintenance diagram shows the tunnels around you.']
];
function furnishFloor(){
  if(state.chapter==='create'||state.chapter==='surface'||state.chapter==='descent')return;
  const random=rng((state.floor*7919+12347)>>>0);
  const props=[],occupied=new Set(),key=(x,y)=>y*W+x;
  state.scenery=props;state.investigated=[];
  const protectedTile=(x,y)=>sanctuaryAt(x,y)||inArena(x,y)||state.arena?.gates?.some(g=>g.x===x&&g.y===y);
  const available=(x,y)=>tile(x,y)===1&&!protectedTile(x,y)&&!occupied.has(key(x,y));
  function place(x,y,art){props.push({x,y,art});occupied.add(key(x,y))}
  for(const e of entities){
    if(e.type!=='enemy'||e.boss||!e.alive||!available(e.x,e.y)||Math.hypot(state.x-e.x,state.y-e.y)<4)continue;
    if(props.length>=4)break;
    if(props.some(p=>Math.hypot(p.x-e.x,p.y-e.y)<9))continue;
    const art=e.sprite==='sewer-rat'?3:e.sprite.includes('spider')?5:4;
    place(e.x,e.y,art);e.den={x:e.x,y:e.y};
  }
  const candidates=[];
  for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
    if(available(x,y)&&Math.hypot(state.x-x,state.y-y)>2&&!(state.npc?.x===x&&state.npc.y===y)&&!entities.some(e=>e.x===x&&e.y===y))candidates.push({x,y});
  }
  for(let i=candidates.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]]}
  let places=0,obstacles=0;
  for(const {x,y} of candidates){
    if(places<3&&props.every(p=>Math.hypot(x-p.x,y-p.y)>5)){place(x,y,6+places++);continue}
    if(obstacles>=18){if(places===3)break;continue}
    // An intact walkable ring guarantees a detour around every solid prop.
    let ring=true;
    for(let yy=y-1;yy<=y+1;yy++)for(let xx=x-1;xx<=x+1;xx++)if(!available(xx,yy))ring=false;
    if(ring){place(x,y,obstacles++%3)}
  }
}
function nearbySight(){
  if(state.hall)return;return state.scenery?.find(p=>p.art>=3&&Math.hypot(p.x-state.x,p.y-state.y)<=1.6&&!state.investigated?.includes(p.y*W+p.x));
}
function drawGuildEntrance(q){
  if(q.room){
    // The sanctuary is an interior instance. Outside, its footprint reads as masonry.
    for(let y=q.room.y;y<q.room.y+q.room.h;y++)for(let x=q.room.x;x<q.room.x+q.room.w;x++){
      if(!seen[y]?.[x]||!fieldSight(x,y))continue;
      ctx.drawImage(terrainArt((state.floor-1)%18,(x*7+y)%12,true),x*TILE,y*TILE,TILE,TILE);
    }
  }
  const door=q.door||q;
  if(!seen[door.y]?.[door.x])return;
  const px=door.x*TILE,py=door.y*TILE;
  const near=Math.hypot(visualX-door.x,visualY-door.y)<2;
  ctx.save();ctx.translate(px,py);
  const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
  rect(1,2,30,30,'#272a2a');rect(3,4,26,26,'#9a8d75');
  rect(5,6,22,23,'#161719');
  const opening=doorwayOpening(step,door,performance.now(),ambientMotion.matches),leaf=Math.max(2,Math.round(18*(1-opening)));
  if(opening>0){rect(7,6,18,22,'#101216');rect(7+leaf,24,18-leaf,4,'#b9965b');rect(7+leaf,25,18-leaf,1,'#e8c987')}
  ctx.save();ctx.beginPath();ctx.rect(7,6,leaf,22);ctx.clip();rect(7,6,18,22,'#765035');
  for(let x=8;x<25;x+=4){rect(x,7,1,20,'#4c3328');rect(x+1,8,1,18,'#906848')}
  for(const y of [10,23]){rect(7,y,17,2,'#34393b');rect(8,y,1,1,'#aaa594')}
  rect(20,16,3,5,'#3e3027');rect(21,17,2,2,'#e7bf70');ctx.restore();
  if(opening>0)rect(7+leaf-1,6,1,22,'#b28c60');
  rect(2,27,28,3,'#beb39c');rect(1,30,30,2,'#706a60');
  for(const x of [2,27]){rect(x,9,3,5,'#b48e53');rect(x,10,2,3,near?'#ffdb7c':'#dcac59')}
  rect(12,1,8,5,'#37494a');rect(15,1,2,5,'#d8ba73');rect(13,3,6,1,'#d8ba73');
  ctx.restore();
}
const supplies={
 'odd-underwear':{name:'Underwear of Questionable Protection',icon:'◇',desc:'While wearing only underwear and no armor or shoes, absorbs up to 8 damage once per encounter. Keep in backpack.'},
 'odd-toe-ring':{name:'Toe Ring of Brutality',icon:'○',slot:'toe',mods:{},ability:'Barefoot unarmed kicks +3 damage when equipped.',desc:'Equip on a bare toe for +3 damage on unarmed kick attacks. No bonus to punches or stomps.'},
 'odd-button':{name:'Unremarkable Button',icon:'◉',slot:'pin',mods:{},desc:'Pin it to your outfit. Its future purpose is unknown.'},
 'wallglass':{name:'Cracked Wallglass Lens',icon:'◈',desc:'Consume to reveal through dungeon walls within eight tiles for 24 walking steps. Does not permit attacks through walls.'},
 'specimen-fang':{name:'Creature fang',icon:'†',desc:'Unusual creature collectible. Store it, drop it or reserve it for sale.'},
 'specimen-shell':{name:'Carapace fragment',icon:'▧',desc:'Unusual creature collectible. Store it, drop it or reserve it for sale.'},
 'specimen-wing':{name:'Preserved wing',icon:'≈',desc:'Unusual creature collectible. Store it, drop it or reserve it for sale.'},
 'specimen-core':{name:'Dormant machine core',icon:'◆',desc:'Unusual creature collectible. Store it, drop it or reserve it for sale.'},
 'specimen-ooze':{name:'Sealed ooze sample',icon:'◉',desc:'Unusual creature collectible. Store it, drop it or reserve it for sale.'},
 'specimen-grub':{name:'Preserved grub specimen',icon:'▣',desc:'Unusual creature collectible. Store it, drop it or reserve it for sale.'},
 'silk-fiber':{name:'Silk fiber',icon:'≈',desc:'Rare spider silk for reinforced armor.'},
 'echo-dust':{name:'Echo dust',icon:'✧',desc:'Spectral residue for magical gear.'},
 'tempered-alloy':{name:'Tempered alloy',icon:'▧',desc:'Rare metal from armored creatures and caches.'},
 'venom-crystal':{name:'Venom crystal',icon:'◆',desc:'Fantasy monster crystal for advanced gear.'},
 'brine-pearl':{name:'Brine pearl',icon:'●',desc:'Rare aquatic material for protective charms.'},
 'field-kit':{name:'Field repair kit',icon:'⚒',desc:'Restore up to 30 condition to one equipped item outside battle. Solo only.'},
 'trauma-kit':{name:'Trauma kit',icon:'✚',desc:'Restore up to 80 HP and treat wounds outside battle. Solo only.'},
 'mana-cell':{name:'Condensed mana cell',icon:'◆',desc:'Restore up to 50 MP outside battle. Solo only.'},
 'gem-ruby':{name:'Ruby',icon:'◆',desc:'Rare gemstone. Socket at the Iron Lantern Forge for +2 power.'},
 'gem-sapphire':{name:'Sapphire',icon:'◆',desc:'Rare gemstone. Socket at the forge for +3 spell damage.'},
 'gem-emerald':{name:'Emerald',icon:'◆',desc:'Rare gemstone. Socket at the forge for +2 armor.'},
 scrap:{name:'Metal scrap',icon:'▧',desc:'Crafting material.'},
 rubber:{name:'Rubber strips',icon:'◉',desc:'Crafting material.'},
 wire:{name:'Copper wire',icon:'〰',desc:'Crafting material.'},
 fuel:{name:'Fuel cell',icon:'▣',desc:'Crafting material for motorized bikes.'},

  'meth-cargo':{name:'Sealed meth cargo',icon:'▣',desc:'Trade this pack llama parcel at the city exchanges on Floors 6, 12 or 18. Ask Rowan in the guild.'},
  torch:{name:'Torch',short:'Torch',icon:'🔥',desc:'Lights your surroundings for 40 steps.'},
  food:{name:'Trail ration',short:'Food',icon:'🍞',desc:'Restores 15 health (7 while sick) and up to 25 fullness.'},
  tonic:{name:'Health potion',short:'Potion',icon:'⚗',desc:'Restores 35 health and treats wounds, poison, and sickness.'},
  biscuit:{name:'Enchanted biscuit',icon:'✧',desc:'Feed this to your pet to register it as a crawler. It will gain levels and assist your strikes.'}
};
const hotLabels=Object.freeze({torch:'Torch',food:'Food',tonic:'Potion',shard:'Mana shard',wallglass:'Wallglass','trauma-kit':'Trauma kit','mana-cell':'Mana cell'});
const hotItems=Object.keys(hotLabels);
function hotEligible(item){return !!item&&!item.slot&&hotItems.includes(item.id)&&item.qty>0&&state.inventory.includes(item)}
function hotName(id){return hotItems.includes(id)?hotLabels[id]:null}
function assignHot(item){
 if(personalMenusLocked()||state.dead||bossFight||!hotEligible(item))return false;
 const previous=state.hotItem;state.hotItem=item.id;
 try{writeCampaign()}catch{state.hotItem=previous;notify('Could not save your Hot List selection.');return false}
 render();notify(hotName(item.id)+' assigned to Hot List');return true;
}
function normalizeOddAccessory(item){
 if(!item||!['odd-toe-ring','odd-button'].includes(item.id))return item;
 return Object.assign(item,supplies[item.id],{mods:{}});
}
function normalizeOddAccessories(){
 for(const list of [state.inventory,state.tradeInventory,state.storage,state.pet?.pack,state.pendingPartyDrop?.held,...entities.map(e=>e.contents)])
  if(Array.isArray(list))for(const item of list)normalizeOddAccessory(item);
}
function oddAccessoryEquipped(slot,id){return state.equipment?.[slot]===id&&quantity(id)>0}
function giveItem(id,qty){
 const owned=state.inventory.find(it=>it.id===id);
 if(owned)owned.qty+=qty;else state.inventory.push({id,...(supplies[id]||{name:id==='shard'?'Mana shard':id,icon:'✦'}),qty});
}
function quantity(id){return state.inventory.find(i=>i.id===id)?.qty||0}
function chooseHot(returnTo=null){
  if(personalMenusLocked()){lockHint();return}
  if(state.dead||bossFight)return;
  const choices=state.inventory.filter(hotEligible);
  showModal('<h2>X · Hot list</h2><p>Choose a usable item from your backpack. Assigning an item does not consume it.</p>'+choices.map((item,i)=>'<button class="widebtn" data-hot="'+i+'">'+safeAttr(item.name)+' ×'+item.qty+(state.hotItem===item.id?' ✓':'')+'</button>').join('')+(choices.length?'':'<p>No eligible items in your backpack.</p>')+'<button class="widebtn" id="hotBack">Back</button>',returnTo);
  for(const btn of document.querySelectorAll('[data-hot]'))btn.onclick=()=>{if(assignHot(choices[Number(btn.dataset.hot)]))closeModal()};
  $('#hotBack').onclick=()=>closeModal(true);
}
function hotUse(){
  if(personalMenusLocked()){lockHint();return}
  if(state.dead||bossFight||modalOpen())return;
  if(!state.inventory.some(item=>item.id===state.hotItem&&hotEligible(item))){chooseHot();return}
  useItem(state.hotItem,true);
}
const animalNames={cat:'Alley cat',dog:'Lost terrier',rabbit:'Cottontail'};
const PET_WINS_PER_LEVEL=5, PET_MAX_LEVEL=30;
function placeAnimal(){
  state.wildAnimal=null;
  if(state.floor!==1&&Math.random()>.78)return;
  const queue=[[state.x,state.y]],visited=new Set([state.y*W+state.x]),spots=[];
  for(let n=0;n<queue.length;n++){
    const [x,y]=queue[n];
    const distance=Math.abs(x-state.x)+Math.abs(y-state.y);
    if(distance>=4&&distance<=15&&!sanctuaryAt(x,y)&&!inArena(x,y)&&!entities.some(e=>e.x===x&&e.y===y)&&!state.scenery?.some(p=>p.x===x&&p.y===y))spots.push({x,y});
    if(distance>=18)continue;
    for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
      const a=x+dx,b=y+dy,k=b*W+a;if(visited.has(k)||solid(a,b)||tile(a,b)!==1)continue;
      visited.add(k);queue.push([a,b]);
    }
  }
  if(spots.length)state.wildAnimal={...spots[Math.floor(Math.random()*spots.length)],species:['cat','dog','rabbit'][Math.floor(Math.random()*3)]};
}
function meetAnimal(){
  const animal=state.wildAnimal;if(!animal)return;
  const name=animalNames[animal.species];
  showModal('<h2>'+name+'</h2><p>'+ (state.pet?'It noses a guild parcel toward your companion.':'It came down from the surface and waits for you to approach.')+'</p><button class="widebtn" id="befriend">'+(state.pet?'Accept pet supplies':'Befriend '+name)+'</button><button class="widebtn" id="animalLeave">Leave it be</button>');
  $('#animalLeave').onclick=closeModal;
  $('#befriend').onclick=()=>{if(state.wildAnimal!==animal)return;if(!state.pet){state.pet={species:animal.species,crawler:false,level:1,wins:0};setPetTile(animal)}
    state.wildAnimal=null;awardBox('Pet');persistCampaign();closeModal();render();caption(name,'A pet loot box is tucked into your backpack.',true)};
}
function petStats(){
 const p=state.pet;if(!p?.crawler)return null;
 const level=p.level||1,gear=p.gear||{},mutation=p.mutation;
 return {maxHp:24+level*6+(gear.armor?.rank||0)*5+(mutation==='Ironhide'?20:0),power:2+Math.min(20,Math.floor(level*.8))+(gear.weapon?.rank||0)*3+(mutation==='Razorclaw'?5:0),armor:(gear.armor?.rank||0)*2+(mutation==='Ironhide'?4:0)};
}
function readyPet(){const p=state.pet,stats=petStats();if(!stats||orphanedPet())return null;p.hp=Math.min(stats.maxHp,p.hp??stats.maxHp);return p.hp>0?{p,stats}:null}
function petVictory(){
  const pet=state.pet;if(!pet||orphanedPet())return;
  pet.wins=(pet.wins||0)+1;if(pet.crawler){if(!pet.rewardPet)pet.level=Math.max(pet.level||1,Math.min(PET_MAX_LEVEL,1+Math.floor(pet.wins/PET_WINS_PER_LEVEL)));const stats=petStats();if(pet.hp!==0)pet.hp=Math.min(stats.maxHp,(pet.hp??stats.maxHp)+Math.max(4,Math.ceil(stats.maxHp*.05)))}
  if(pet.wins%5===0)awardBox('Pet');
}
function petTrailScene(s){
 return [s.floor,s.chapter,s.hall?.index??'field',s.hall?.wing||'main'].join('/');
}
function petTrailPose(trail,leader,hero,progress,walkable){
 if(!trail||!walkable(trail.x,trail.y)||Math.abs(trail.x-leader.x)+Math.abs(trail.y-leader.y)!==1)return null;
 const dx=leader.x-trail.x,dy=leader.y-trail.y,p=Math.max(0,Math.min(1,progress));
 // Only sidestep a reversing crawler if both cells beside the shared path are open.
 const swapping=(hero.x-leader.x)*dx+(hero.y-leader.y)*dy<0;
 let lateral=0;
 if(swapping)for(const side of [1,-1]){
  const sx=-dy*side,sy=dx*side;
  if(walkable(trail.x+sx,trail.y+sy)&&walkable(leader.x+sx,leader.y+sy)){lateral=Math.sin(p*Math.PI)*.28*side;break}
 }
 return {x:trail.x+dx*p-dy*lateral,y:trail.y+dy*p+dx*lateral,dx,dy};
}
function setPetTile(pos){
 if(state.pet)state.pet.trail={x:pos.x,y:pos.y,floor:state.floor,hall:state.hall?.index??null,scene:petTrailScene(state)};
}
let petVisual=null;
function petPosition(heroX,heroY){
 const leader=state.hall||state,key=petTrailScene(state);
 const walkable=(x,y)=>state.hall?hallWalkable(x,y):!solid(x,y)&&!sanctuaryAt(x,y)&&!entities.some(e=>e.alive&&e.x===x&&e.y===y);
 let trail=state.pet.trail;
 const valid=p=>p?.scene===key&&Math.abs(p.x-leader.x)+Math.abs(p.y-leader.y)===1&&walkable(p.x,p.y);
 if(!valid(trail)){
  const behind={up:[0,1],down:[0,-1],left:[1,0],right:[-1,0]}[state.facing]||[0,1];
  for(const [dx,dy] of [behind,[0,1],[0,-1],[-1,0],[1,0]]){
   const x=leader.x+dx,y=leader.y+dy;if(!walkable(x,y))continue;
   setPetTile({x,y});trail=state.pet.trail;break;
  }
  if(!valid(trail))return null;
 }
 const progress=step?Math.min(1,Math.abs(heroX-leader.x)+Math.abs(heroY-leader.y)):0;
 const pose=petTrailPose(trail,leader,{x:heroX,y:heroY},progress,walkable);
 if(!pose)return null;
 // Use the same tile interpolation as the crawler instead of blending across corners.
 const previous=petVisual?.owner===state.pet&&petVisual.key===key?petVisual.facing:null;
 const facing=pose.dx?Math.sign(pose.dx):previous??(state.facing==='left'?-1:1);
 petVisual={owner:state.pet,key,facing};
 return {x:pose.x,y:pose.y,facing,walking:!!step&&progress>0};
}
function rewardPetGrowth(pet){return pet?.crawler&&pet.rewardPet?Math.min(1.2,.7+.1*((pet.level||1)-1)):1}
function drawAnimal(species,x,y,crawler,walking=false,g=ctx,facing=1){
  const px=Math.round(x*TILE+16),py=Math.round(y*TILE+24);
  const fur={cat:'#bcb6ba',dog:'#bc845a',rabbit:'#e4cfaa'}[species];
  const phase=walking&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches?Math.sin(performance.now()/65):0,bob=Math.round(Math.abs(phase)*(species==='rabbit'?-3:-1));
  const growth=crawler&&state.pet?.species===species?rewardPetGrowth(state.pet):1;
  g.save();g.translate(px,py+bob);g.scale(facing*growth,growth);
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  rect(-8,0,15,2,'#141b20');rect(-6,-8,11,7,fur);rect(1,-12,8,8,fur);
  if(species==='rabbit'){rect(1,-19,2,8,fur);rect(5,-18,2,7,fur);rect(-9,-7,4,4,'#fae7cc')}
  else if(species==='cat'){rect(1,-15,3,4,fur);rect(6,-15,3,4,fur);rect(-8,-12,3,8,fur)}
  else{rect(0,-12,3,7,'#704632');rect(7,-8,5,3,fur);rect(-9,-10,4,4,fur)}
  rect(-5+Math.round(phase*2),-2,3,3,fur);rect(3-Math.round(phase*2),-2,3,3,fur);rect(6,-10,2,2,'#1a2027');
  if(crawler){rect(0,-6,6,2,'#5bc4cb');rect(1,-4,2,3,'#ffd575');const p=state.pet;if(p?.species===species){if(p.mutation==='Ironhide'){for(let i=0;i<4;i++){rect(-7+i*3,-10+(i%2),4,5,'#657684');rect(-7+i*3,-10+(i%2),3,1,'#bbc9ce')}rect(2,-14,6,3,'#87949b')}if(p.mutation==='Razorclaw'){rect(-6,0,5,2,'#e9dfcb');rect(3,0,6,2,'#e9dfcb');rect(6,-10,2,2,'#e05d4e');rect(-9,-11,2,5,'#85554e')}}}
  g.restore();
}

const surfacePatrols={eli:[[10,8],[10,9],[9,9],[9,8]],plaza:[[6,9],[6,10],[7,10],[7,9]],alley:[[19,17],[19,18],[20,18],[20,17]]};
function surfacePatrolPose(p,now=performance.now()){
 const path=surfacePatrols[p.id];if(!path||ambientMotion.matches||!state.introComplete||state.surfaceChoices?.[p.id]||path.some(([x,y])=>tile(x,y)!==1))return {...p,frame:0,dir:'down'};
 // Short walking bursts separated by pauses; shared render/interaction positions.
 const phase=((now<surfaceQuakeUntil?surfaceQuakeStarted:now)/2600+({eli:0,plaza:1,alley:2}[p.id]||0))%path.length,i=Math.floor(phase),a=path[i],b=path[(i+1)%path.length],u=Math.min(1,(phase-i)*2);
 const x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u;
 return {...p,x,y,frame:u<1?Math.floor(u*8):0,dir:b[1]<a[1]?'up':b[1]>a[1]?'down':'side',flip:b[0]<a[0]};
}
function surfaceEncounters(){const list=[{id:'eli',x:10,y:8,name:'Eli',line:'I was waiting for a ride. The whole building folded. Did you see those doors come out of the street?',reply:'I need to find my sister.'},{id:'mara',x:14,y:13,name:'Mara',line:'My brother Iven went toward the entrance. He tied blue cloth to a rope. I cannot get past the rubble.',reply:'If you find Iven, tell him I am still here.'},{id:'radio',x:11,y:18,name:'Emergency radio',line:'Static. Structural damage across Seattle. Seek open ground. No further information available.',reply:'The signal fades.'}];
 if(state.surfaceExpanded!==false&&tile(6,9)===1)list.push({id:'plaza',x:6,y:9,name:'Nell',line:'I counted six people here before the ground moved. Now I can only find two. I am staying in the open.',reply:'There is another group near the old alley to the east.'});
 if(state.surfaceExpanded!==false&&tile(19,17)===1)list.push({id:'alley',x:19,y:17,name:'Drew',line:'The road is gone. That purple doorway appeared right through the asphalt. Nobody knows what is down there.',reply:'I am not ready to go. Good luck.'});
 return list.map(p=>{if(p.id==='eli'&&state.surfaceChoices?.eli&&tile(9,9)===1)return {...p,x:9,y:9};if(p.id==='plaza'&&state.surfaceChoices?.plaza)return {...p,x:7,y:10};return p});
}
const surfaceEvidence=[
 {id:'phone',x:12,y:7,title:'Abandoned phone',detail:'A cracked screen shows an unsent message: I am outside. Are you okay? The last signal vanished at 2:17 AM.'},
 {id:'notice',x:5,y:11,title:'Missing-person notice',detail:'A handwritten list of names is taped to a broken sign. Someone has written PIONEER SQUARE across the top.'},
 {id:'shop',x:13,y:10,title:'Collapsed storefront',detail:'A coffee shop clock stopped at 2:17. Unfinished cups lie beneath the broken counter.'},
 {id:'car',x:18,y:14,title:'Wrecked vehicle',detail:'The roof is crushed, the headlights dead. A family photograph lies among shattered glass.'},
 {id:'fissure',x:12,y:20,title:'Unnatural fracture',detail:'The broken asphalt ends at smooth, unfamiliar stone. No tool marks. No exposed pipes. Whatever made this entrance came from below.'}
];
function availableSurfaceEvidence(){return surfaceEvidence.filter(p=>tile(p.x,p.y)===1)}
function surfaceEvidenceMenu(p){
 state.surfaceEvidence??=[];if(!state.surfaceEvidence.includes(p.id)){state.surfaceEvidence.push(p.id);feed('<b>Seattle discovery:</b> '+safeAttr(p.title));persistCampaign()}
 showModal('<small>SEATTLE · FIELD OBSERVATION</small><h2>'+safeAttr(p.title)+'</h2><p>'+safeAttr(p.detail)+'</p><p>Recorded in your surface journal. No item collected.</p><button class="widebtn" id="evidenceClose">Keep exploring</button>');$('#evidenceClose').onclick=()=>{closeModal();render()};
}
function surfaceJournal(){
 const found=surfaceEvidence.filter(p=>state.surfaceEvidence?.includes(p.id));
 const decisions=Object.entries(state.surfaceDecisions||{}).filter(([id,key])=>id!=='radio'&&key!=='leave').map(([id,key])=>{const branch=surfaceBranches[id]?.find(b=>b[1]===key);return branch?'<p><b>'+safeAttr(({eli:'Eli',mara:'Mara',plaza:'Nell',alley:'Drew'})[id]||id)+'</b> · '+safeAttr(branch[0])+'</p>':''}).join('');
 showModal('<small>PROLOGUE · 2:17 AM</small><h2>Seattle field journal</h2><p>Observations from the night the city fell.</p>'+(found.map(p=>'<p><b>'+safeAttr(p.title)+'</b><br>'+safeAttr(p.detail)+'</p>').join('')||'<p>No observations recorded yet.</p>')+(decisions?'<h3>Survivor conversations</h3>'+decisions:'')+(state.surfacePromiseDelivered?'<p><b>Message delivered:</b> Iven heard the news about Mara.</p>':'')+'<button class="widebtn" id="surfaceReputation">Crawler reputation</button><button class="widebtn" id="surfaceJournalClose">Back</button>');$('#surfaceReputation').onclick=reputationJournal;$('#surfaceJournalClose').onclick=closeModal;
}
function drawSurfaceEvidence(visible){
 if(state.chapter!=='surface')return;
 for(const p of availableSurfaceEvidence()){if(!visible(p.x,p.y))continue;const x=p.x*TILE,y=p.y*TILE;
 const f=(a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x+a,y+b,w,h)};
 if(p.id==='phone'){f(12,13,8,12,'#141820');f(13,14,6,8,'#72919a');f(16,15,1,6,'#d0d7d2')}
 else if(p.id==='notice'){f(14,7,3,21,'#61554a');f(7,5,18,12,'#c2b39a');for(let i=0;i<3;i++)f(10,8+i*3,11,1,'#655d55')}
 else if(p.id==='shop'){f(3,4,26,13,'#4a3b34');f(4,7,24,2,'#77665a');f(8,18,5,5,'#b5a48c');f(19,21,4,4,'#b5a48c')}
 else if(p.id==='car'){f(7,8,18,13,'#4d535e');f(9,10,9,7,'#7c8a8e');f(5,20,6,5,'#141820');f(21,20,6,5,'#141820')}
 else {f(0,15,32,5,'#13141e');f(10,12,12,10,'#28213c');f(12,15,8,3,'#8b70bc')}
 if(!state.surfaceEvidence?.includes(p.id))f(15,2,2,3,'#e5c78a');
 }
}
const surfaceBranches={
 eli:[['Ask about his sister','search','Her name is June. We were supposed to meet outside the station. If you see her, tell her I am looking.'],['Tell him to stay in the open','safety','You are right. I will keep away from the walls.']],
 mara:[['Promise to look for Iven','promise','Thank you. Tell him Mara is waiting. He will know what that means.'],['Ask about the blue rope','rope','He always marks his route with blue cloth. I saw him head toward the glowing stairs.']],
 plaza:[['Offer to spread the missing names','names','Thank you. Even if nobody can help, someone should remember them.'],['Ask where people gathered','gathering','A few of us gathered here after the first tremor. Others headed east.']],
 alley:[['Ask what he saw','witness','The stone rose straight through the street. It did not look like anything humans built.'],['Encourage him to find shelter','shelter','I will look for an open space away from the rubble.']]
};
function surfaceTalk(p){
 const finish=(choice,reply)=>{state.surfaceChoices??={};state.surfaceChoices[p.id]=true;state.surfaceDecisions??={};state.surfaceDecisions[p.id]=choice;if(['safety','names','shelter'].includes(choice))recordReputation('surface-'+p.id,1,'Offered help to '+p.name);if(p.id==='mara'&&choice!=='leave')state.heardRope=true;closeModal();caption(p.name,reply,true);persistCampaign();render()};
 if(p.id==='radio'){showModal('<h2>Emergency radio</h2><p>'+safeAttr(p.line)+'</p><button class="widebtn" id="radioDone">Keep moving</button>');$('#radioDone').onclick=()=>finish('heard',p.reply);return}
 const branches=surfaceBranches[p.id]||[];
 dialogueFrame(p.name,p.line,surfaceCivilian(p.id),[...branches.map(([label,key,reply])=>({label,visited:state.surfaceDecisions?.[p.id]===key,run:()=>finish(key,reply)})),{label:'Keep moving',run:()=>finish(state.surfaceDecisions?.[p.id]||'leave',p.reply)}],'SEATTLE · SURVIVOR');
}
let surfaceSirenAt=0;
function surfaceAtmosphere(now,visible){
 if(state.chapter!=='surface'||!state.introComplete)return;
 if(sound&&audio?.state==='running'&&!document.hidden&&!modalOpen()&&now>surfaceSirenAt){
  surfaceSirenAt=now+12500;
  try{const o=audio.createOscillator(),g=audio.createGain(),f=audio.createBiquadFilter(),t=audio.currentTime;
   o.type='sine';f.type='lowpass';f.frequency.value=640;
   o.frequency.setValueAtTime(360,t);o.frequency.linearRampToValueAtTime(520,t+1.1);o.frequency.linearRampToValueAtTime(340,t+2.2);
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.018,t+.45);g.gain.linearRampToValueAtTime(0,t+2.4);
   o.connect(f);f.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+2.45);
  }catch{}
 }
 const reduced=ambientMotion.matches;
 if(W>=44){
  for(const [x,y] of [[8,6],[17,11],[24,16],[31,22],[7,27],[34,33]]){
   if(!visible(x,y))continue;const px=x*TILE+16,py=y*TILE+18,t=reduced?0:now/1000+x;
   ctx.save();const flicker=.22+.07*Math.sin(t*5),glow=ctx.createRadialGradient(px,py,2,px,py,34);glow.addColorStop(0,'rgba(239,120,48,'+flicker+')');glow.addColorStop(1,'rgba(239,120,48,0)');ctx.fillStyle=glow;ctx.fillRect(px-34,py-34,68,68);
   for(let i=0;i<4;i++){const h=5+Math.round(3*Math.sin(t*7+i*2));ctx.fillStyle=i%2?'#e6a04c':'#b95632';ctx.fillRect(px-6+i*3,py-h,3,h)}
   for(let i=0;i<6;i++){const f=reduced?i/6:(t*.18+i/6)%1,w=5+f*15;ctx.globalAlpha=.18*(1-f);ctx.fillStyle='#8a827d';ctx.fillRect(Math.round(px+f*15-w/2),Math.round(py-8-f*48),Math.round(w),Math.round(5+f*7));}
   ctx.restore();
  }
  for(const [x,y] of [[6,14],[19,9],[27,24],[36,31]]){if(!visible(x,y))continue;const px=x*TILE+16,py=y*TILE+16,t=reduced?0:now/1400+x;ctx.save();const c=Math.sin(t)>0?'215,75,70':'75,125,210',g=ctx.createRadialGradient(px,py,0,px,py,26);g.addColorStop(0,'rgba('+c+',.24)');g.addColorStop(1,'rgba('+c+',0)');ctx.fillStyle=g;ctx.fillRect(px-26,py-26,52,52);ctx.restore()}
 }
 if(visible(12,22)){
  const px=12*TILE+16,py=22*TILE+13,t=reduced?0:now/1000;
  ctx.save();const g=ctx.createRadialGradient(px,py,2,px,py,62);
  g.addColorStop(0,'rgba(174,129,255,'+(.32+.08*Math.sin(t*1.6))+')');g.addColorStop(1,'rgba(108,70,180,0)');ctx.fillStyle=g;ctx.fillRect(px-62,py-62,124,124);
  ctx.strokeStyle='#9e81cb';ctx.lineWidth=1;for(let i=0;i<3;i++){const radius=10+i*6+(reduced?0:Math.sin(t*1.4+i)*2);ctx.globalAlpha=.23-i*.05;ctx.beginPath();ctx.ellipse(px,py+13,radius,radius*.34,0,0,Math.PI*2);ctx.stroke()}
  ctx.globalAlpha=1;for(let i=0;i<9;i++){const f=reduced?i/9:(t*.22+i/9)%1;ctx.fillStyle=i%2?'#c3a9f3':'#8065ba';ctx.globalAlpha=(1-f)*.65;ctx.fillRect(px+Math.sin(i*7+f*2)*18,py+8-f*38,2,2)}ctx.restore();
 }
 for(const [x,y] of [[10,8],[10,12],[10,16]]){
  if(!visible(x,y))continue;const px=x*TILE+5,py=y*TILE+7;
  const strength=reduced?.17:.12+.11*(.5+.5*Math.sin(now/820+x+y));
  ctx.save();const glow=ctx.createRadialGradient(px,py,1,px,py,23);
  glow.addColorStop(0,'rgba(225,167,95,'+strength+')');glow.addColorStop(1,'rgba(225,167,95,0)');
  ctx.fillStyle=glow;ctx.fillRect(px-23,py-23,46,46);ctx.restore();
 }
 for(const [x,y] of [[9,10],[15,15],[10,20]]){
  if(!visible(x,y))continue;
  const px=x*TILE+16,py=y*TILE+12;
  ctx.save();for(let i=0;i<5;i++){const phase=reduced?i/5:((now/4800+i/5)%1);ctx.globalAlpha=.13*(1-phase);ctx.fillStyle='#b0a49b';const w=7+phase*18;ctx.fillRect(Math.round(px-w/2+phase*12),Math.round(py-phase*42),Math.round(w),Math.round(5+phase*9))}ctx.restore();
 }
 if(!reduced){for(const [x,y] of [[9,8],[15,12],[10,19]]){if(!visible(x,y))continue;const phase=(now+x*319+y*113)%2100;if(phase>180)continue;ctx.save();ctx.globalAlpha=.55*(1-phase/180);ctx.fillStyle='#d7d9bd';for(let i=0;i<3;i++)ctx.fillRect(x*TILE+14+i*3+phase/45,y*TILE+10+i*2+phase/36,2,1);ctx.restore()}}
}
function drawSurfaceEncounters(visible){
 if(state.chapter!=='surface')return;
 paintSeattleDamage(visible);
 paintSeattleLandmarks(visible,performance.now());
 for(const raw of surfaceEncounters()){const p=surfacePatrolPose(raw);if(!visible(p.x,p.y))continue;const x=Math.round(p.x*TILE),y=Math.round(p.y*TILE);
 if(p.id==='radio'){ctx.fillStyle='#151a20';ctx.fillRect(x+7,y+13,18,12);ctx.fillStyle='#687781';ctx.fillRect(x+9,y+15,14,7);ctx.fillStyle='#b8d7a3';ctx.fillRect(x+11,y+17,5,3);ctx.fillRect(x+21,y+3,1,12)}
 else {ctx.save();if(p.flip){ctx.translate(x*2+32,0);ctx.scale(-1,1)}const quake=!ambientMotion.matches&&performance.now()<surfaceQuakeUntil;const pose=crawlerPose(quake?'down':p.dir,quake?0:p.frame,surfaceCivilian(p.id),{});ctx.drawImage(pose,x+4,y-5+(quake?5:0),24,quake?27:32);ctx.restore();if(quake){ctx.fillStyle='#ead0a0';ctx.font='bold 11px monospace';ctx.fillText('!',x+14,y-16)}}
 ctx.font='10px monospace';ctx.textAlign='center';ctx.fillStyle=state.surfaceChoices?.[p.id]?'#a3a5a5':'#f0cc91';ctx.fillText(p.name,x+16,y-10);ctx.textAlign='start';}
}
function interactionTarget(){
 if(state.cityInterior){const h=state.cityInterior,site=interiorSite();if(!site)return null;if(Math.hypot(h.x-6,h.y-2)<=1.6)return {kind:'cityCounter',site,label:'Talk to '+cityServices[site.id].npc};const p=site.id==='tavern'&&tavernPatrons.find(p=>Math.hypot(h.x-p.x,h.y-p.y)<=1.5);return p?{kind:'tavernPatron',site:p,label:'Talk to '+p.name}:null}
 if(state.chapter==='surface'){const clue=availableSurfaceEvidence().find(p=>Math.hypot(p.x-state.x,p.y-state.y)<=.8);if(clue)return {kind:'surfaceEvidence',site:clue,label:'Inspect '+clue.title};const site=surfaceEncounters().map(p=>surfacePatrolPose(p)).filter(p=>Math.hypot(p.x-state.x,p.y-state.y)<=1.6).sort((a,b)=>Math.hypot(a.x-state.x,a.y-state.y)-Math.hypot(b.x-state.x,b.y-state.y))[0];if(site)return {kind:'surfaceWitness',site,label:site.id==='radio'?'Listen to radio':'Talk to '+site.name};}

 if(!state.hall&&state.chapter==='mine'){const site=(state.worksites||[]).find(p=>near(p,1.65));if(site)return {kind:'worksite',label:site.kind==='grub'?'Grub community':'Crafting table',site};}
  if(state.hall){const s=guildStation();return s&&{kind:'hall',label:s.kind==='master'?'Talk to Rowan':s.label}}
  if(state.chapter==='descent')return;
  if(state.chapter==='mine'&&tile(state.x,state.y)===3)return {kind:'stairs',label:evacuationOpen(state.collapseLeft)?'Descend':'Stairs sealed'};
  if(state.chapter==='surface'&&Math.hypot(state.x-10,state.y-12)<=2)return {kind:'sign',label:'Read sign'};
  const captive=recruitedCrawlers().find(a=>allyCaptive(a)&&near(a.rescue,1.5));if(captive)return {kind:'allyRescue',site:captive,label:'Rescue '+captive.profile.name};
  if(state.relay&&near(state.relay))return {kind:'relay',label:relayName()};
  if(state.chapter==='mine'&&activeCourier()&&near(activeCourier(),1.6))return {kind:'courierEscort',site:activeCourier(),label:'Talk to courier'};
  if(state.chapter==='mine'&&courierHideout()&&near(courierHideout(),1.5))return {kind:'courierHideout',label:'Inspect unmarked cache'};
  if(state.chapter==='mine'&&state.floor>=14&&state.hiddenSocietyFloor===state.floor){const resident=(state.hiddenSocietyResidents||[]).find(p=>near(p,1.5));if(resident)return {kind:'hiddenSociety',site:resident,label:'Talk to '+resident.name}}
  if(state.chapter==='mine'&&state.cityServiceFloor===state.floor){const site=(state.cityServices||[]).find(p=>near(p,1.5));if(site)return {kind:'cityService',site,label:cityServices[site.id].name};const resident=(state.cityResidentFloor===state.floor?state.cityResidents||[]:[]).find(p=>near(p,1.4));if(resident)return {kind:'cityResident',site:resident,label:'Talk to '+cityResidents[resident.i].name}}
  if(state.chapter==='mine'&&state.factionPatrolFloor===state.floor){const patrol=(state.factionPatrols||[]).find(p=>!p.recovered&&near(p,1.4));if(patrol)return {kind:'factionPatrol',site:patrol,label:patrol.hp<=0?'Inspect fallen patrol':'Talk to patrol'}}
  if(state.chapter==='mine'&&state.campFloor===state.floor){const camp=(state.factionCamps||[]).find(p=>near(p,1.5));if(camp)return {kind:'factionCamp',site:camp,label:'Talk to '+factionCampArt[camp.id].name}}
  const rival=(state.rivals||[]).find(n=>!n.gone&&near(n));if(rival)return {kind:'rival',label:'Talk to '+rival.profile.name,rival};
  const n=state.npc;
  if(n&&(near(n)||(state.floor===2&&!['saved','following'].includes(state.season?.crew)&&near(state.relay?.berth))))return {kind:'npc',label:state.floor===1?'Talk to Iven':'Talk to '+crewName().split(' · ')[0]};
  if(!sanctuaryAt(state.x,state.y)&&near(state.wildAnimal,1.65))return {kind:"animal",label:"Meet "+animalNames[state.wildAnimal.species]};
  const room=(state.secrets||[]).find(atRewardRoom);
  if(room)return {kind:'rewardRoom',label:'Claim reward',room};
  const secret=(state.secrets||[]).find(p=>!p.opened&&near(p,1.45));if(secret)return {kind:'secret',label:secret.kind==='reward'?'Inspect gold seal':'Inspect cracked wall',secret};
  const discovery=(state.discoveries||[]).find(d=>!d.used&&near(d));if(discovery)return {kind:'discovery',label:discoveryInfo(discovery)[0],discovery};
  const site=state.scenery?.find(p=>p.art>=3&&near(p,1.6));
  if(site)return {kind:'site',label:site.art>=6?'Examine site':'Inspect hideout',site};
  const door=state.sanctuaries?.find(q=>Math.hypot((q.door||q).x-state.x,(q.door||q).y-state.y)<=1.1);
  if(door)return {kind:'door',label:basicRefuge(door)?'Enter basic refuge':'Enter guild sanctuary',door};
  if(window.DCKNet?.inRoom&&state.chapter==='mine'&&!sanctuaryAt(state.x,state.y)&&entities.some(e=>e.type==='enemy'&&e.alive&&!e.passiveGrub&&(!e.boss||!state.arena||inArena(state.x,state.y))&&Math.hypot(e.x-state.x,e.y-state.y)<=2.15&&crawlerLineClear(e.x,e.y)))return {kind:'combat',label:'Engage'};
}
function fieldActionBlocked(){return !state||state.dead||bossFight||modalOpen()||activeLoot||remoteLoot||pauseStarted!==null||window.DCKNet?.recovering||document.body.classList.contains('status-open')||!!document.querySelector('dialog[open]')}
function atRewardRoom(p){
 return p.kind==='reward'&&p.opened&&!p.claimed&&state.chapter==='mine'&&!state.hall&&!state.cityInterior&&
  state.secretFloor===state.floor&&state.secrets.includes(p)&&Math.max(Math.abs(state.x-p.cx),Math.abs(state.y-p.cy))<=1;
}
function interactionButtonLabel(target){
 if(!target)return 'Interact';
 if(target.kind==='stairs')return target.label==='Descend'?'Descend':'Sealed';
 if(target.kind==='door')return basicRefuge(target.door)?'Refuge':'Guild';
 if(target.kind==='cityService')return 'Enter';
 if(target.kind==='combat')return 'Engage';
 if(target.kind==='allyRescue')return 'Rescue';
 if(target.kind==='rewardRoom')return 'Claim';
 if(target.kind==='animal')return 'Meet';
 if(target.kind==='sign')return 'Read';
 if(/^talk\b/i.test(target.label))return 'Talk';
 if(/^listen\b/i.test(target.label))return 'Listen';
 if(/^(inspect|examine)\b/i.test(target.label))return 'Inspect';
 if(target.kind==='hall'&&target.label==='Watch TV')return 'Watch';
 return 'Interact';
}
function interact(){
  if(fieldActionBlocked())return;
  const target=interactionTarget();
  if(!target){notify('Move beside a person, sign, or doorway.');return}
  if(target.kind==='surfaceEvidence'){surfaceEvidenceMenu(target.site);return}
  if(target.kind==='surfaceWitness'){surfaceTalk(target.site);return}
  if(target.kind==='cityResident'){cityResidentTalk(target.site);return}
  if(target.kind==='hiddenSociety'){hiddenSocietyTalk(target.site);return}
  if(target.kind==='tavernPatron'){tavernPatronTalk(target.site);return}
  if(target.kind==='allyRescue'){allyRescueMenu(target.site);return}
  if(target.kind==='courierEscort'){courierEscortTalk(target.site);return}
  if(target.kind==='courierHideout'){courierHideoutMenu();return}
  if(target.kind==='cityCounter'){cityServiceInteract(target.site);return}
  if(target.kind==='cityService'){enterCityInterior(target.site);return}
  if(target.kind==='factionPatrol'){factionPatrolMenu(target.site);return}
  if(target.kind==='factionCamp'){factionCampTalk(target.site);return}
  if(target.kind==='worksite'){worksiteMenu(target.site);return}
  if(target.kind==='stairs'){nextFloor();return}
  if(target.kind==='relay'){if(partyGuest())notify('The host operates field stations.');else useRelay();return}
  if(target.kind==='rival'){if(partyGuest())notify('The host handles crawler encounters.');else rivalEncounter(target.rival);return}
  if(target.kind==='rewardRoom'){rewardRoomMenu(target.room);return}
  if(target.kind==='secret'){if(partyGuest())notify('The host opens secret chambers.');else openSecret(target.secret);return}
  if(target.kind==='discovery'){if(partyGuest())notify('The host operates discoveries.');else discoveryMenu(target.discovery);return}
  if(target.kind==='animal'){meetAnimal();return}
  if(target.kind==='combat'){attack();return}
  if(target.kind==='hall'){hallInteract();return}
  if(target.kind==='door'){enterHall(target.door);return}
  if(target.kind==='sign'){caption('Seattle rescue notice','Mine access is south, down the stone steps. Report to Guild Master Rowan before entering the tunnels.',true);return}
  if(target.kind==='site'){investigate(target.site);return}
  if(partyGuest()){caption(crewName(),relayFloors[state.floor-1][1],true);return}agentTalk();
}

function hiddenBossSite(p){
 const sites=(state.scenery||[]).filter(q=>q.art>=3&&q.art<=5&&!sanctuaryAt(q.x,q.y)&&!inArena(q.x,q.y));
 const selected=sites[(state.floor*13)%Math.max(1,sites.length)];
 return selected===p&&!p.bossRevealed;
}
const localBossTypes=[
 {name:'The False Innkeeper',sprite:'goblin',chief:'bruiser',desc:'The abandoned camp was bait. Its keeper unfolds a hidden iron club.'},
 {name:'The Carrion Weaver',sprite:'spider-boss',chief:'hexer',desc:'The nursery wall splits open, revealing a huge silk-covered predator.'},
 {name:'The Borrowed Face',sprite:'wraith',chief:'hexer',desc:'The quiet hideout dissolves into a spectral trap.'},
 {name:'The Lockjaw Collector',sprite:'bone-champion',chief:'bruiser',desc:'A pile of discarded armor rises and locks its jaw around a stolen key.'}
];
function revealLocalBoss(p){
 const t=localBossTypes[(state.floor-2)%localBossTypes.length];
 const spots=[[0,0],[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:p.x+dx,y:p.y+dy}));
 const pos=spots.find(q=>tile(q.x,q.y)===1&&!solid(q.x,q.y)&&!sanctuaryAt(q.x,q.y)&&!inArena(q.x,q.y)&&!(q.x===state.x&&q.y===state.y)&&!entities.some(e=>e.alive&&e.x===q.x&&e.y===q.y));
 if(!pos){notify('Something moves behind the wall. Approach from another side.');return}
 const hp=45+state.floor*12;
 const e={type:'enemy',...t,...pos,hp,max:hp,atk:5+state.floor*2,xp:45+state.floor*8,alive:true,cool:0,boss:false,localBoss:true,small:false};
 p.bossRevealed=true;entities.push(e);caption('Underfloor',t.desc,true);beginBoss(e);persistCampaign();render();
}
function investigate(selected){if(state.hall){hallInteract();return}
  const p=selected||nearbySight();if(!p||state.dead||bossFight||modalOpen())return;
  const dens={3:['Drain rat nest','Gnawed wire and fresh tracks lead into a nest under the drain grate.'],4:['Scavenger camp','A bedroll is still warm. Someone has been keeping watch here.'],5:['Silk nursery','Small husks tremble in the web. Something has been tending them.']};
  const [name,line]=dens[p.art]||sights[p.art-6];
  if(p.art>=3&&p.art<=5&&state.floor>=2&&!partyGuest()&&!window.DCKNet?.inRoom&&hiddenBossSite(p)){revealLocalBoss(p);return}
  state.investigated??=[];if(!state.investigated.includes(p.y*W+p.x)){campaignRecord().finds++;state.investigated.push(p.y*W+p.x)}
  if(p.art>=6)for(let y=Math.max(0,p.y-7);y<Math.min(H,p.y+8);y++)for(let x=Math.max(0,p.x-7);x<Math.min(W,p.x+8);x++)if(Math.hypot(x-p.x,y-p.y)<=7)markMapSeen(x,y);
  caption(name,line,true);persistCampaign();render();inspectItem({id:"discovery",art:p.art,name,desc:line});
}

// Guild construction can replace the first room's center with masonry.
// Pick a landing on the connected dungeon floor after the walls have been built.
function chooseLanding(){
  const visited=new Set(),dirs=[[0,1],[1,0],[0,-1],[-1,0]];
  const open=(x,y)=>!solid(x,y)&&!sanctuaryAt(x,y)&&!state.sanctuaries?.some(q=>q.door?.x===x&&q.door?.y===y);
  let best=[],stairsRegion;
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    const k=y*W+x;if(visited.has(k)||!open(x,y))continue;
    const region=[[x,y]];visited.add(k);
    for(let i=0;i<region.length;i++){
      const [a,b]=region[i];if(tile(a,b)===3)stairsRegion=region;
      for(const [dx,dy] of dirs){const nx=a+dx,ny=b+dy,key=ny*W+nx;if(!visited.has(key)&&open(nx,ny)){visited.add(key);region.push([nx,ny])}}
    }
    if(region.length>best.length)best=region;
  }
  const eligible=(stairsRegion||best).filter(([x,y])=>tile(x,y)===1&&!entities.some(e=>e.alive&&e.x===x&&e.y===y));
  eligible.sort((a,b)=>Math.hypot(a[0]-state.x,a[1]-state.y)-Math.hypot(b[0]-state.x,b[1]-state.y));
  if(eligible.length)[state.x,state.y]=eligible[0];
}

const hazardTypes=[null,['Toxic runoff','#75bf68','poison'],['Live rail','#e7ba58','shock'],['Electrical arc','#70d5ef','shock'],['Cursed ink','#b18cdb','mana'],['Steam vent','#e1c6a1','heat'],['Pressure jet','#77bcca','shock'],['Splintered bridge','#c9a36f','bleed'],['Mirror curse','#91c5eb','mana'],['Furnace vent','#f18048','heat'],['Broken glass','#bbc5d5','bleed'],['Ember fissure','#f59a62','heat'],['Salt shards','#d1e3db','bleed'],['Watchtower trap','#c2b2a0','shock'],['Judgment seal','#c5a0ec','mana'],['Blackwater seep','#79b89a','poison'],['Crypt miasma','#a0b1dc','poison'],['Bell resonance','#ebcc77','mana']];
const extraHazardTypes={plate:['Pressure plate','#d4b17a','bleed'],debris:['Falling debris','#c8a38c','fracture'],gas:['Poisonous gas','#97c771','poison'],arc:['Electrical discharge','#85d9ef','mana'],crumble:['Unstable floor','#dbad79','fracture']};
function extraHazardKind(floor,index){if(index%3!==1)return null;return floor<5?'plate':floor<9?'debris':floor<13?'gas':floor<16?'arc':'crumble'}
function hazardProfile(h,floor){return extraHazardTypes[h?.kind]||hazardTypes[floor-1]}
function hazardPhase(h,seconds){
 if(h.spent)return 'spent';
 if(h.kind==='plate'||h.kind==='crumble')return 'armed';
 const cycle=((Math.floor((900-seconds)/2)+(h.phase||0))%6+6)%6;
 return cycle>=3?'active':cycle===2?'warning':'quiet';
}
function hazardDamage(floor,armor,kind){return Math.max(2,Math.ceil(3+floor*1.15-armor*.2+(kind==='debris'||kind==='crumble'?2:0)))}
function hazardAt(x,y){if(state.hazardFloor!==state.floor)return null;return state.hazards?.[y*W+x]||null}
function shortcutSpan(x,y,dx,dy,read,allowed){
 if(read(x,y)!==1||!allowed(x,y))return null;const cells=[];
 for(let i=1;i<=7;i++){const a=x+dx*i,b=y+dy*i,t=read(a,b);if(!allowed(a,b))return null;if(t===1)return cells.length>=2?{a:{x,y},b:{x:a,y:b},cells}:null;if(t!==0&&t!==2)return null;cells.push({x:a,y:b})}return null;
}
function shortcutDetour(a,b,walk,max=36){
 const q=[{...a,d:0}],seen=new Set([a.x+','+a.y]);
 for(let i=0;i<q.length;i++){const p=q[i];if(p.x===b.x&&p.y===b.y)return p.d;if(p.d>=max)continue;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=p.x+dx,y=p.y+dy,k=x+','+y;if(!seen.has(k)&&walk(x,y)){seen.add(k);q.push({x,y,d:p.d+1})}}}return Infinity;
}
function buildRiskShortcuts(){
 state.shortcuts=[];if(state.floor<2)return;
 const allowed=(x,y)=>x>=2&&y>=2&&x<W-2&&y<H-2&&!inArena(x,y)&&!sanctuaryAt(x,y)&&!state.regions?.some(p=>p.structure?.cells.some(c=>Math.abs(c.x-x)+Math.abs(c.y-y)<=1))&&Math.hypot(x-state.x,y-state.y)>10&&!state.sanctuaries?.some(q=>Math.hypot((q.door||q).x-x,(q.door||q).y-y)<5)&&!(state.npc?.x===x&&state.npc?.y===y)&&!state.arena?.gates?.some(g=>Math.abs(g.x-x)+Math.abs(g.y-y)<=2);
 const walk=(x,y)=>tile(x,y)===1&&!solid(x,y)&&allowed(x,y);
 const random=rng(state.floor*34159),candidates=[];
 for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){if(tile(x,y)!==1||random()>.045)continue;for(const [dx,dy] of [[1,0],[0,1]]){const p=shortcutSpan(x,y,dx,dy,tile,allowed);if(p)candidates.push(p)}}
 for(const p of candidates){if(state.shortcuts.length>=4)break;if(state.shortcuts.some(q=>Math.hypot(q.a.x-p.a.x,q.a.y-p.a.y)<18)||p.cells.some(c=>tile(c.x,c.y)===1))continue;
 const d=shortcutDetour(p.a,p.b,walk,36);if(!Number.isFinite(d)||d<p.cells.length+9)continue;
 const kind=state.floor<5?'plate':state.floor<9?'debris':state.floor<13?'gas':state.floor<16?'arc':'crumble',hazard=p.cells[Math.floor(p.cells.length/2)];
 for(const c of p.cells){tiles[c.y][c.x]=1;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(tile(c.x+dx,c.y+dy)===0)tiles[c.y+dy][c.x+dx]=2}
 state.shortcuts.push({...p,kind,hazard,savedSteps:d-p.cells.length-1});
 }
}
function installShortcutHazards(){for(const p of state.shortcuts||[]){const {x,y}=p.hazard;state.hazards[y*W+x]={x,y,kind:p.kind,phase:0,shortcut:true}}}
function paintShortcutTile(x,y,px,py){
 const p=(state.shortcuts||[]).find(p=>p.cells.some(c=>c.x===x&&c.y===y)||p.a.x===x&&p.a.y===y||p.b.x===x&&p.b.y===y);if(!p)return;
 ctx.fillStyle='#8b6b492e';ctx.fillRect(px,py,32,32);ctx.fillStyle='#bb965b';ctx.fillRect(px+2,py+2,4,4);ctx.fillRect(px+26,py+26,4,4);
 if(p.a.x===x&&p.a.y===y||p.b.x===x&&p.b.y===y){ctx.save();ctx.font='bold 9px monospace';ctx.textAlign='center';ctx.fillStyle='#edc680';ctx.fillText('RISK',px+16,py+18);ctx.restore()}
}
function populateHazards(){
 if(state.chapter!=='mine'||state.hazardFloor===state.floor)return;
 state.hazardFloor=state.floor;state.hazards={};if(!hazardTypes[state.floor-1])return;
 const r=rng(state.floor*91733),candidates=[];
 for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
 if(tile(x,y)!==1||solid(x,y)||inArena(x,y)||Math.hypot(x-state.x,y-state.y)<7||state.sanctuaries?.some(q=>Math.hypot(x-(q.door||q).x,y-(q.door||q).y)<3)||nearHazardObject(x,y))continue;
 // Require a complete open ring so a dangerous tile can always be bypassed.
 let open=true;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if(tile(x+i,y+j)!==1||solid(x+i,y+j)||sanctuaryAt(x+i,y+j))open=false;
 if(open)candidates.push({x,y});
 }
 const count=Math.min(candidates.length,8+state.floor*2);
 for(let i=0;i<count&&candidates.length;i++){const p=candidates.splice(Math.floor(r()*candidates.length),1)[0];state.hazards[p.y*W+p.x]={...p,phase:Math.floor(r()*6),kind:extraHazardKind(state.floor,i)};for(let j=candidates.length-1;j>=0;j--)if(Math.hypot(candidates[j].x-p.x,candidates[j].y-p.y)<3)candidates.splice(j,1)}
}
function nearHazardObject(x,y){return [state.relay,state.npc,state.wildAnimal,...(state.rivals||[]),...(state.scenery||[])].some(p=>p&&Math.hypot(x-p.x,y-p.y)<1.5)}
function hazardActive(h){return ['active','armed'].includes(hazardPhase(h,state.collapseLeft??900))}
function triggerHazard(x,y){
 const h=hazardAt(x,y),type=hazardProfile(h,state.floor);if(!h||!type||!hazardActive(h)||state.dead||state.hall||sanctuaryAt(x,y))return false;
 const [name,,effect]=type,damage=hazardDamage(state.floor,state.armor,h.kind);if(h.kind==='plate'||h.kind==='crumble')h.spent=true;state.hp=Math.max(0,state.hp-damage);
 const w=state.wounds??={};if(effect==='poison')w.poison=true;if(effect==='bleed')w.bleed=true;if(effect==='fracture')w.fracture=true;if(effect==='mana')state.mp=Math.max(0,state.mp-3-Math.floor(state.floor/3));
 hurtAt=performance.now();particles.push({x,y,t:0,kind:'hurt',text:'-'+damage});notify(name+' · '+damage+' damage');feed(safeAttr(name)+' strikes for '+damage+' damage.');if(state.hp<=0){state.dead=true;persistCampaign();openDeath()}else persistCampaign();return true;
}
function paintHazard(x,y,px,py){const h=hazardAt(x,y),type=hazardProfile(h,state.floor);if(!h||!type)return;const phase=hazardPhase(h,state.collapseLeft??900),active=phase==='active'||phase==='armed';ctx.save();ctx.globalAlpha=phase==='spent'?.25:active?.85:phase==='warning'?.7:.35;ctx.strokeStyle=phase==='warning'?'#f1ce76':type[1];ctx.lineWidth=2;ctx.strokeRect(px+3,py+3,26,26);ctx.fillStyle=ctx.strokeStyle;ctx.font='bold 15px monospace';ctx.textAlign='center';ctx.fillText(phase==='spent'?'×':active?'!':phase==='warning'?'?':'·',px+16,py+21);ctx.restore()}
const discoveryThemes=[
 ['Sealed salvage crate','A brass lock holds a forgotten emergency cache.','cache'],['Floodgate wheel','The rusted wheel could isolate the toxic runoff.','disable'],['Abandoned mine cart','A cargo wagon rattles against its rusted brake.','salvage'],['Signal console','A flickering terminal shows a partial map of the tunnels.','map'],['Forbidden manuscript','A chained book whispers promises of knowledge.','lore'],['Copper capacitor','Residual energy hums within its copper coils.','mana'],['Pressure control valve','The valve could vent the pressure jets safely.','disable'],['Counterweight chest','A suspended chest balances against a broken mechanism.','salvage'],['Mirror reliquary','Something glimmers behind a fractured reflection.','cache'],['Emergency boiler cutoff','The cutoff switch can isolate the furnace vents.','disable'],['Lost luggage locker','An abandoned traveler left a locked locker.','salvage'],['Ashen offering altar','A bowl of warm ash surrounds a forgotten offering.','lore'],['Salt crystal cluster','A rare formation catches your torchlight.','cache'],['Watchtower survey lens','The lens records nearby rooms and passageways.','map'],['Tribunal evidence chest','Confiscated possessions lie behind a judgment seal.','cache'],['Blackwater sluice','A mechanical sluice controls the poisonous seepage.','disable'],['Ancient burial niche','The burial recess holds an untouched relic.','lore'],['Resonance console','A golden instrument hums with residual mana.','mana']
];
const regionProfiles=[
 {name:'Fungal grove',color:'#375344',accent:'#94b78a',reward:'food',line:'Pale fungi grow around abandoned ration tins.'},
 {name:'Flooded basin',color:'#294650',accent:'#78a8b5',reward:'wire',line:'Water laps against a stranded maintenance crate.'},
 {name:'Abandoned encampment',color:'#51443a',accent:'#ba9972',reward:'torch',line:'Cold bedrolls surround a fire that went out long ago.'},
 {name:'Broken foundry',color:'#534039',accent:'#c68d65',reward:'scrap',line:'Broken machinery and scattered tools hint at a hurried evacuation.'},
 {name:'Forgotten shrine',color:'#443b55',accent:'#bca5d2',reward:'shard',line:'A cracked altar bears names scratched into stone.'},
 {name:'Burial ruins',color:'#454a48',accent:'#a7ada0',reward:'tonic',line:'A sealed medical satchel lies beside a ruined stone monument.'}
];
function regionStructurePlan(p){
 const water=p.kind===1,grove=p.kind===0,kind=water?'bridge':grove?'grove':p.kind===2?'cabin':p.kind===3?'workshop':p.kind===4?'chapel':'crypt';
 const cells=[];
 for(let dy=-2;dy<=2;dy++)for(let dx=-3;dx<=3;dx++){
 const edge=Math.abs(dx)===3||Math.abs(dy)===2;
 let role='interior';
 if(water)role=dy===0?'bridge':'pool';
 else if(grove)role=edge&&Math.abs(dx)===3&&dy!==0?'trunk':'grove';
 else if(edge)role=dx===0&&Math.abs(dy)===2||dy===0&&Math.abs(dx)===3?'door':'wall';
 cells.push({x:p.x+dx,y:p.y+dy,role});
 }
 return {kind,cells};
}
function regionStructureFits(plan,allowed){
 for(const c of plan.cells)if(!allowed(c.x,c.y))return false;
 // Require a full open perimeter so no existing corridor is severed.
 const x=plan.cells[0].x,y=plan.cells[0].y;
 for(let j=-1;j<=5;j++)for(let i=-1;i<=7;i++)if(i===-1||i===7||j===-1||j===5)if(!allowed(x+i,y+j))return false;
 return true;
}
function regionStructureBlocked(c){return ['wall','pool','trunk'].includes(c.role)}
function buildRegionStructures(){
 for(const p of state.regions||[]){
 const plan=regionStructurePlan(p);
 const allowed=(x,y)=>tile(x,y)===1&&!solid(x,y)&&!sanctuaryAt(x,y)&&!inArena(x,y)&&!state.sanctuaries?.some(q=>q.door?.x===x&&q.door.y===y)&&Math.hypot(x-state.x,y-state.y)>7&&!(state.npc?.x===x&&state.npc?.y===y)&&!entities.some(e=>e.x===x&&e.y===y);
 if(!regionStructureFits(plan,allowed))continue;
 p.structure=plan;
 for(const c of plan.cells)if(regionStructureBlocked(c))tiles[c.y][c.x]=2;
 }
}
function paintRegionStructure(x,y,px,py){
 const p=regionAt(x,y),c=p?.structure?.cells.find(c=>c.x===x&&c.y===y);if(!c)return;
 const a=regionProfiles[p.kind],R=(dx,dy,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(px+dx,py+dy,w,h)};
 if(c.role==='wall'){R(0,0,32,32,'#302e33');R(1,2,30,11,a.color);R(1,13,30,3,a.accent);R(2,17,28,13,'#4b4141');R(4,19,24,2,'#6a5b50');R(15,21,2,9,'#24262c')}
 else if(c.role==='pool'){R(0,0,32,32,'#213e4b');R(2,7,21,1,'#5a8391');R(10,22,19,1,'#426774')}
 else if(c.role==='bridge'){R(0,0,32,32,'#6b5946');for(let i=0;i<32;i+=8)R(i,0,2,32,'#352f2d');R(0,2,32,3,'#a38a67');R(0,27,32,3,'#a38a67')}
 else if(c.role==='trunk'){R(0,0,32,32,'#293a32');R(12,4,9,24,'#6b6450');R(3,3,26,13,'#526d50');R(8,0,16,9,'#7c9873')}
 else if(c.role==='door'){R(0,0,32,32,'#554b40');R(0,2,4,28,a.accent);R(28,2,4,28,a.accent)}
 else if(c.role==='interior'){R(0,0,32,32,a.color);R(0,15,32,1,'#25252a');R(15,0,1,32,'#25252a');if(x===p.x&&y===p.y){R(7,7,18,14,'#302d31');R(8,8,16,3,a.accent)}}
}
function nestProfile(floor,roster){
 const preferred= floor===2?'flood-grub':null;
 const index=preferred?roster.findIndex(p=>p[1]===preferred):roster.findIndex(p=>/spider|scorpion|dingo|hound|jackal|drone|golem|automaton|wraith|moth/.test(p[1]));
 const slot=Math.max(0,index),sprite=roster[slot][1];
 const kind=sprite==='flood-grub'?'brood':/spider|scorpion/.test(sprite)?'web':/drone|golem|automaton/.test(sprite)?'hive':/wraith|moth/.test(sprite)?'shrine':'den';
 return {slot,sprite,kind};
}
function nestAllowance(floor,remaining,grubs,sprite){
 return Math.max(0,Math.min(remaining, floor<7?2:3,sprite==='flood-grub'?500-grubs:Infinity));
}
function populateCreatureNests(){
 state.nests=[];if(state.floor<2)return;
 const roster=floorMobs[state.floor-1],profile=nestProfile(state.floor,roster);
 const occupied=[...entities,...(state.scenery||[]),...(state.discoveries||[]),...(state.worksites||[]),...(state.breakables||[]),...(state.rivals||[]),state.npc,state.relay,state.wildAnimal].filter(Boolean);
 for(const region of state.regions||[]){
 if(state.nests.length>=3)break;
 for(const [dx,dy] of [[0,0],[2,0],[-2,0],[0,2],[0,-2]]){
 const x=region.x+dx,y=region.y+dy;
 if(tile(x,y)!==1||solid(x,y)||inArena(x,y)||sanctuaryAt(x,y)||hazardAt(x,y)||submerged(x,y)||Math.hypot(x-state.x,y-state.y)<12||occupied.some(p=>Math.hypot(p.x-x,p.y-y)<2)||state.sanctuaries?.some(q=>Math.hypot((q.door||q).x-x,(q.door||q).y-y)<7))continue;
 state.nests.push({x,y,...profile,remaining:state.floor<7?2:3,warned:false,spent:false});break;
 }
 }
}
function approachCreatureNests(){
 if(state.chapter!=='mine'||partyGuest()||state.dead||state.hall||bossFight)return;
 for(const n of state.nests||[]){
 if(n.spent)continue;const d=Math.hypot(n.x-state.x,n.y-state.y);
 if(d<=6&&!n.warned){n.warned=true;notify(({brood:'Eggs twitch in the dark',web:'Fresh webs. Something is moving.',hive:'Machinery stirs nearby',shrine:'A whisper rises from the ruins',den:'Bones litter the passage'})[n.kind]);beep(74,.25,'triangle');continue}
 if(d>3||!n.warned)continue;
 const grubs=entities.filter(e=>e.alive&&e.sprite==='flood-grub').length;
 let count=nestAllowance(state.floor,n.remaining,grubs,n.sprite);
 for(const [dx,dy] of [[2,0],[-2,0],[0,2],[0,-2],[2,2],[-2,-2],[2,-2],[-2,2]]){
 if(count<=0)break;const x=n.x+dx,y=n.y+dy;
 if(tile(x,y)!==1||solid(x,y)||inArena(x,y)||sanctuaryAt(x,y)||hazardAt(x,y)||submerged(x,y)||Math.hypot(x-state.x,y-state.y)<2||entities.some(e=>e.alive&&e.x===x&&e.y===y)||state.sanctuaries?.some(q=>Math.hypot((q.door||q).x-x,(q.door||q).y-y)<4))continue;
 const e=floorEnemy(state.floor,n.slot,x,y);e.den={x:n.x,y:n.y};e.nestSpawn=true;e.xp=Math.max(1,Math.floor(e.xp*.5));e.contents=[{id:'scrap',qty:1}];entities.push(e);count--;n.remaining--;
 }
 if(n.remaining<=0||nestAllowance(state.floor,n.remaining,grubs,n.sprite)===0)n.spent=true;
 if(n.remaining<(state.floor<7?2:3)){classifyGrubs();notify('Creatures emerge from the lair!');persistCampaign();sendPartyWorld()}
 }
}
function paintCreatureNests(visible){
 for(const n of state.nests||[]){if(!visible(n.x,n.y)||!seen[n.y]?.[n.x])continue;const x=n.x*TILE,y=n.y*TILE;
 ctx.save();ctx.globalAlpha=n.spent?.45:1;ctx.fillStyle='#25252c';ctx.fillRect(x+2,y+6,28,23);
 ctx.fillStyle=({brood:'#9ca66c',web:'#a6a8ad',hive:'#739db4',shrine:'#a695c4',den:'#b8a28d'})[n.kind];
 for(let i=0;i<5;i++)ctx.fillRect(x+4+i*5,y+9+(i%2)*6,4,7);
 ctx.fillStyle='#ca986b';ctx.font='bold 9px monospace';ctx.textAlign='center';ctx.fillText(n.spent?'EMPTY LAIR':'LAIR',x+16,y+3);ctx.restore()}
}
function regionSelection(rooms,floor){
 const chosen=[];
 for(let i=2;i<rooms.length&&chosen.length<8;i+=3){
 const p=rooms[i];if(p.w<8||p.h<7||chosen.some(q=>Math.hypot(q.x-p.cx,q.y-p.cy)<24))continue;
 chosen.push({x:p.cx,y:p.cy,rx:Math.min(7,Math.floor(p.w/2)),ry:Math.min(6,Math.floor(p.h/2)),kind:(floor-1+chosen.length)%regionProfiles.length});
 }
 return chosen;
}
function regionContains(p,x,y){return ((x-p.x)/p.rx)**2+((y-p.y)/p.ry)**2<=1}
function regionAt(x,y){return (state.regions||[]).find(p=>regionContains(p,x,y))}
function paintRegionTile(x,y,px,py){
 const p=regionAt(x,y);if(!p||inArena(x,y)||sanctuaryAt(x,y))return;
 const a=regionProfiles[p.kind];if(!a)return;
 const n=((x*31+y*17)%11+11)%11,R=(dx,dy,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(px+dx,py+dy,w,h)};
 R(0,0,32,32,a.color+'a0');
 if(p.kind===0){R(6,19,2,7,a.accent);R(3,16,8,4,a.accent);R(18,9,3,6,'#627f62');R(15,7,9,3,'#829d76')}
 else if(p.kind===1){R(n,8,18,1,a.accent);R(15-n,23,13,1,'#547782')}
 else if(p.kind===2){if(n<5){R(4,7,22,17,'#302d30');R(6,9,18,13,a.accent);R(6,9,5,13,'#80756b')}else R(9,19,12,3,'#90765e')}
 else if(p.kind===3){R(4,4,3,24,a.accent);R(24,4,3,24,a.accent);R(4,12,23,3,'#373239');R(10,23,9,5,'#776258')}
 else if(p.kind===4){R(14,3,4,26,a.accent);R(4,14,24,4,a.accent);R(12,12,8,8,'#716485')}
 else {R(5,5,9,15,'#777d76');R(17,12,10,12,'#686e67');R(6,6,7,2,a.accent)}
}
function regionDiscoveryInfo(d){const p=regionProfiles[d.regionKind];return p?[p.name,p.line,'region']:null}
const fieldEncounterProfiles=[
 {name:'Abandoned expedition',line:'A torn backpack lies beside a cold campfire. Something has dragged its owner away.',safe:'Recover scattered rations',risk:'Search the abandoned backpack',supply:'food',bonus:'wire'},
 {name:'Distress transmission',line:'A broken receiver repeats a plea for help. Following the signal could expose your position.',safe:'Record the transmission',risk:'Trace the signal',supply:'torch',bonus:'tonic'},
 {name:'Trapped supply crate',line:'A supply case sits under a twisted metal latch. The mechanism looks unstable.',safe:'Salvage loose scrap',risk:'Force the latch',supply:'scrap',bonus:'tonic'},
 {name:'Something in the dark',line:'A discarded satchel lies in a silent alcove. Scratches lead into the shadows.',safe:'Collect loose materials',risk:'Investigate the alcove',supply:'wire',bonus:'food'}
];
function fieldEncounterOutcome(kind,risky,floor,roll){
 const p=fieldEncounterProfiles[kind];if(!p)return null;
 if(!risky)return {id:p.supply,qty:1,damage:0,xp:5+floor};
 return {id:p.bonus,qty:3,damage:roll<Math.min(.65,.30+floor*.018)?6+floor*2:0,xp:12+floor*2};
}
function fieldEncounterMenu(d){
 const p=fieldEncounterProfiles[d.eventKind];if(!p)return;
 const valid=()=>state.chapter==='mine'&&!state.dead&&!state.hall&&!bossFight&&!partyGuest()&&!d.used&&state.discoveries.includes(d)&&near(d,1.65);
 if(!valid())return;
 showModal('<small>UNEXPECTED DISCOVERY</small><h2>'+safeAttr(p.name)+'</h2><p>'+safeAttr(p.line)+'</p><button class="widebtn" id="eventSafe">'+safeAttr(p.safe)+' · low risk</button><button class="widebtn" id="eventRisk">'+safeAttr(p.risk)+' · danger</button><button class="widebtn" id="eventLeave">Walk away</button>');
 $('#eventLeave').onclick=closeModal;
 const resolve=risky=>{if(!valid())return;const o=fieldEncounterOutcome(d.eventKind,risky,state.floor,d.eventRoll??.5),record=campaignRecord();d.used=true;d.choice=risky?'risk':'safe';record.finds++;giveItem(o.id,o.qty);state.xp+=o.xp;checkLevel();const damage=Math.min(Math.max(0,state.hp-1),o.damage);state.hp-=damage;if(damage){state.wounds??={};state.wounds.bleed=true;beep(60,.3,'triangle')}closeModal();const message='Recovered '+o.qty+' '+(supplies[o.id]?.name||o.id)+(damage?' · suffered '+damage+' damage and bleeding.':'.');feed(safeAttr(p.name)+': '+safeAttr(message));notify(message);persistCampaign();sendPartyWorld();render()};
 $('#eventSafe').onclick=()=>resolve(false);$('#eventRisk').onclick=()=>resolve(true);
}
const landmarkProfiles=[
 ['The Last Shift','A clock and abandoned helmets mark the last shift of the mine.','scrap','#b6a183','clock'],
 ['The Drowned Pump','A maintenance pump is surrounded by drowned warning signs.','wire','#76afb5','pump'],
 ['Platform Zero','An empty rail platform holds luggage that never reached its destination.','food','#b5a28d','rail'],
 ['The Dead Signal','A silent communications mast points toward the ceiling.','wire','#79b6d7','mast'],
 ['The Index of Names','Shelves hold records of missing crawlers, with blank pages waiting.','torch','#b49ac8','shelves'],
 ['The Copper Heart','A stopped generator sits beneath a nest of copper conduits.','scrap','#d2a273','pump'],
 ['The Floodgate Memorial','Names have been carved into a broken floodgate.','wire','#81b7ac','gate'],
 ['The Hanging Crossing','Rope anchors are all that remain of a vanished crossing.','rubber','#b39c76','gate'],
 ['The Unbroken Mirror','A mirror reflects an empty room that no longer exists.','shard','#afd1e5','mirror'],
 ['The Cold Furnace','A great furnace has gone cold; its tools remain.','scrap','#d9926a','pump'],
 ['The Last Departure','An abandoned ticket booth lists departures without destinations.','food','#b8bfaf','rail'],
 ['The Ash Testament','A stone tablet preserves a message written before the fires.','shard','#c8a18d','tablet'],
 ['The Salt Garden','Pillars of salt surround a forgotten supply offering.','food','#c2d5cf','pillars'],
 ['The Blind Beacon','A watchtower lamp is dark; its maintenance kit remains.','wire','#a4b8d8','mast'],
 ['The Empty Tribunal','An empty judgment seat faces rows of abandoned benches.','shard','#bdabd3','tablet'],
 ['The Blackwater Gauge','A corroded gauge records a water level that cannot be true.','rubber','#80b6a5','pump'],
 ['The Nameless Crypt','An unmarked tomb holds a sealed medical satchel.','tonic','#b8b8ca','pillars'],
 ['The Silent Bell','An immense bell hangs without a clapper, surrounded by offerings.','shard','#d9c28b','bell']
];
function landmarkPattern(kind){
 const cells=[];
 for(let dy=-2;dy<=2;dy++)for(let dx=-3;dx<=3;dx++){
 let role='paving';
 if(dx===0&&dy===0)role='center';
 else if(kind==='rail'&&Math.abs(dy)===1)role='track';
 else if(kind==='shelves'&&Math.abs(dx)===2)role='fixture';
 else if(kind==='pillars'&&Math.abs(dx)===2&&Math.abs(dy)===1)role='fixture';
 else if(kind==='gate'&&Math.abs(dx)===2)role='fixture';
 else if(kind==='pump'&&dy===-1)role='conduit';
 else if(kind==='mast'&&dx===0)role='conduit';
 else if(kind==='clock'&&Math.abs(dx)+Math.abs(dy)===2)role='inscription';
 else if(kind==='mirror'&&dy===-2)role='fixture';
 else if(kind==='tablet'&&dy===1&&dx!==0)role='inscription';
 else if(kind==='bell'&&Math.abs(dx)===3)role='fixture';
 cells.push({dx,dy,role});
 }return cells;
}
function chooseLandmarkSpot(spots,allowed,floor){
 const profile=landmarkProfiles[floor-1];if(!profile)return null;
 const pattern=landmarkPattern(profile[4]);
 for(const p of spots){if(pattern.every(c=>allowed(p.x+c.dx,p.y+c.dy)))return {...p,pattern};}
 return null;
}
function paintLandmarkTile(x,y,px,py){
 const d=state.landmark;if(!d||Math.abs(x-d.x)>3||Math.abs(y-d.y)>2)return;
 const c=d.pattern.find(c=>c.dx===x-d.x&&c.dy===y-d.y);if(!c)return;
 const p=landmarkProfiles[state.floor-1],color=p[3],R=(a,b,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(px+a,py+b,w,h)};
 R(0,0,32,32,'#252930');R(1,1,30,30,'#363a3d');R(1,1,30,1,color+'55');
 if(c.role==='track'||c.role==='conduit'){R(0,9,32,3,color);R(0,21,32,3,color);for(let i=0;i<32;i+=8)R(i,5,2,22,'#55504b')}
 if(c.role==='fixture'){R(5,5,22,24,'#171c23');R(7,4,18,19,color);R(9,6,14,3,'#d3c9b066');R(8,20,16,4,'#57535a')}
 if(c.role==='inscription'){R(5,9,22,14,color+'88');for(let i=0;i<3;i++)R(8,12+i*4,16,1,'#33333a')}
 if(c.role==='center'){R(3,4,26,24,'#181c23');R(5,5,22,20,color);R(8,8,16,14,'#42444a');R(13,10,6,9,color);R(3,26,26,3,color)}
}
function populateDiscoveries(){
 if(state.chapter!=='mine'||state.discoveryFloor===state.floor)return;
 state.discoveryFloor=state.floor;state.discoveries=[];
 const r=rng(state.floor*61319),spots=[],visited=new Set([state.y*W+state.x]),queue=[[state.x,state.y]];
 for(let i=0;i<queue.length;i++){const [x,y]=queue[i];if(tile(x,y)===1&&!inArena(x,y)&&!hazardAt(x,y)&&!nearHazardObject(x,y)&&Math.hypot(x-state.x,y-state.y)>6&&!entities.some(e=>e.alive&&e.x===x&&e.y===y)&&!state.sanctuaries?.some(q=>Math.hypot(x-(q.door||q).x,y-(q.door||q).y)<3))spots.push({x,y});
 for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){const a=x+dx,b=y+dy,k=b*W+a;if(a<0||a>=W||b<0||b>=H||visited.has(k)||solid(a,b)||sanctuaryAt(a,b)||hazardAt(a,b))continue;visited.add(k);queue.push([a,b])}}
 const eligibleLandmark=new Set(spots.map(p=>p.y*W+p.x));const allowed=(x,y)=>eligibleLandmark.has(y*W+x)&&!submerged(x,y)&&!state.regions?.some(p=>p.structure?.cells.some(c=>c.x===x&&c.y===y))&&!(state.npc?.x===x&&state.npc?.y===y)&&!nearHazardObject(x,y);const start=Math.floor(r()*Math.max(1,spots.length));const site=chooseLandmarkSpot(spots.slice(start).concat(spots.slice(0,start)),allowed,state.floor);if(site){state.landmark=site;state.discoveries.push({x:site.x,y:site.y,id:state.floor+'-landmark',kind:'landmark',used:false});for(let i=spots.length-1;i>=0;i--)if(Math.hypot(spots[i].x-site.x,spots[i].y-site.y)<8)spots.splice(i,1)}
 for(const [j,region] of (state.regions||[]).entries()){const eligible=p=>regionContains(region,p.x,p.y)&&!state.discoveries.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<8);let index=spots.findIndex(p=>eligible(p)&&region.structure?.cells.some(c=>c.x===p.x&&c.y===p.y&&c.role==='interior'));if(index<0)index=spots.findIndex(eligible);if(index<0)continue;const p=spots.splice(index,1)[0];state.discoveries.push({...p,id:state.floor+'-region-'+j,kind:'region',regionKind:region.kind,used:false});for(let k=spots.length-1;k>=0;k--)if(Math.hypot(spots[k].x-p.x,spots[k].y-p.y)<8)spots.splice(k,1)}
 for(let i=0;i<6&&spots.length;i++){const p=spots.splice(Math.floor(r()*spots.length),1)[0];state.discoveries.push({...p,id:state.floor+'-'+i,kind:i===0?discoveryThemes[state.floor-1][2]:i===1?'cache':i>=3?'event':'salvage',...(i>=3?{eventKind:Math.floor(r()*fieldEncounterProfiles.length),eventRoll:r()}:{}),used:false});for(let j=spots.length-1;j>=0;j--)if(Math.hypot(spots[j].x-p.x,spots[j].y-p.y)<8)spots.splice(j,1)}
}
function discoveryInfo(d){if(d.kind==='landmark'){const p=landmarkProfiles[state.floor-1];return [p[0],p[1],'landmark']}if(d.kind==='event'){const p=fieldEncounterProfiles[d.eventKind];return [p?.name||'Unknown encounter',p?.line||'Something remains here.','event']}if(d.kind==='region')return regionDiscoveryInfo(d)||['Forgotten site','A small cache remains.','cache'];return d.id.endsWith('-0')?discoveryThemes[state.floor-1]:d.kind==='cache'?['Hidden supply cache','A concealed compartment contains supplies.','cache']:['Damaged salvage container','The casing can be forced open, but it may spring back.','salvage']}
function discoveryMenu(d){
 if(!d||d.used||partyGuest())return;
 if(d.kind==='event'){fieldEncounterMenu(d);return}
 const [name,line,kind]=discoveryInfo(d),labels={cache:'Open cache',salvage:'Force open casing',map:'Study the map',disable:'Disable nearby hazards',lore:'Study the relic',mana:'Absorb stored mana',region:'Search the remains',landmark:'Examine landmark'};
 showModal('<small>FIELD DISCOVERY</small><h2>'+safeAttr(name)+'</h2><p>'+safeAttr(line)+'</p><button class="widebtn" id="discoverUse">'+labels[kind]+'</button><button class="widebtn" id="discoverLeave">Leave untouched</button>');
 $('#discoverLeave').onclick=closeModal;$('#discoverUse').onclick=()=>{if(d.used)return;campaignRecord().finds++;d.used=true;closeModal();let message='';
 if(kind==='landmark'){const p=landmarkProfiles[state.floor-1];giveItem(p[2],2);state.xp+=15+state.floor*3;checkLevel();message='Recorded '+p[0]+' and recovered supplies.'}
 if(kind==='region'){const p=regionProfiles[d.regionKind];giveItem(p.reward,2);state.xp+=10+state.floor*3;checkLevel();message='Recovered supplies from '+p.name+'.'}
 if(kind==='cache'){state.gold+=12+state.floor*4;giveItem('tonic',1);message='Recovered gold and a health potion.'}
 if(kind==='salvage'){state.gold+=20+state.floor*5;giveItem('torch',1);const cost=Math.min(Math.max(0,state.hp-1),Math.max(1,Math.floor(state.floor*.8)));state.hp-=cost;message='Recovered salvage. The casing struck you for '+cost+' damage.'}
 if(kind==='map'){for(let y=Math.max(0,d.y-9);y<Math.min(H,d.y+10);y++)for(let x=Math.max(0,d.x-9);x<Math.min(W,d.x+10);x++)if(Math.hypot(x-d.x,y-d.y)<=9)markMapSeen(x,y);message='Nearby passages revealed.'}
 if(kind==='disable'){let count=0;for(const [key,h] of Object.entries(state.hazards||{}))if(Math.hypot(h.x-d.x,h.y-d.y)<=12){delete state.hazards[key];count++}message=count+' nearby hazards disabled.'}
 if(kind==='lore'){state.xp+=20+state.floor*8;checkLevel();message='Recovered ancient knowledge and experience.'}
 if(kind==='mana'){state.mp=Math.min(state.maxMp,state.mp+20+state.floor*2);message='Stored mana absorbed.'}
 feed(safeAttr(name)+': '+safeAttr(message));notify(message);persistCampaign();sendPartyWorld();render()};
}
function paintDiscovery(d){const x=d.x*TILE,y=d.y*TILE;ctx.save();ctx.globalAlpha=d.used?.35:1;ctx.fillStyle='#15242a';ctx.fillRect(x+7,y+8,18,17);ctx.strokeStyle=d.used?'#77807b':'#e4bf73';ctx.lineWidth=2;ctx.strokeRect(x+7,y+8,18,17);ctx.fillStyle=d.used?'#87918b':'#e4bf73';ctx.font='bold 13px monospace';ctx.textAlign='center';ctx.fillText(({cache:'+',salvage:'×',map:'◇',disable:'!',lore:'§',mana:'✦',region:'◇',event:'?',landmark:'★'})[d.kind],x+16,y+21);ctx.restore()}
const scenerySalvageKinds=['barricade','broken desk','stone effigy','rusted cabinet','cracked cache wall','ore deposit'];
function breakableKind(floor,index){
 const original=['crate','urn','barrel','supply chest'];
 const kinds=floor<3?original.concat(['barricade','broken desk']):original.concat(scenerySalvageKinds);
 return kinds[index%kinds.length];
}
function breakableIntegrity(kind,floor){
 return (kind==='urn'?1:['supply chest','barricade','rusted cabinet'].includes(kind)?3:['stone effigy','cracked cache wall','ore deposit'].includes(kind)?4:2)+Math.floor(floor/6);
}
function scenerySalvage(kind,floor){
 if(kind==='barricade'||kind==='broken desk')return [{id:'scrap',qty:2}];
 if(kind==='rusted cabinet')return [{id:'wire',qty:2},{id:'rubber',qty:1}];
 if(kind==='stone effigy')return [{id:'shard',qty:1},{id:'gold',qty:floor*3}];
 if(kind==='cracked cache wall')return [{id:floor>=10?'box-Silver':'box-Bronze',qty:1},{id:'gold',qty:floor*4}];
 if(kind==='ore deposit')return [{id:'scrap',qty:3},...(floor>=6?[{id:'tempered-alloy',qty:1}]:[])];
 return [];
}
const secretRoomTypes=['vault','hideout','workshop','shrine','archive'];
function secretRoomLimit(floor){return Math.min(4,2+Math.floor(floor/6))}
function secretFootprintsOverlap(a,b){return Math.abs(a.cx-b.cx)<=5&&Math.abs(a.cy-b.cy)<=5||Math.abs(a.approachX-b.cx)<=2&&Math.abs(a.approachY-b.cy)<=2||Math.abs(b.approachX-a.cx)<=2&&Math.abs(b.approachY-a.cy)<=2}
function selectSecretRooms(candidates,floor,rand){
 const pool=candidates.slice(),chosen=[];
 while(pool.length&&chosen.length<secretRoomLimit(floor)){
 const p=pool.splice(Math.floor(rand()*pool.length),1)[0];
 if(chosen.some(q=>secretFootprintsOverlap(p,q)))continue;
 const index=chosen.length;chosen.push({...p,opened:false,id:floor+'-secret-'+index,kind:secretRoomTypes[(floor-1+index)%secretRoomTypes.length]});
 }
 return chosen;
}
// Choose the contents once, when the floor is generated. The room travels with the save.
function addRewardRoom(candidates,rooms,floor,roll=Math.random){
 const space=candidates.find(p=>!rooms.some(q=>secretFootprintsOverlap(p,q)));
 if(!space||!state.guardianRecord?.length||roll()>=.2)return;
 const pool=['storm-glass','rail-hammer','echo-mail','mirror-ward','warden-plate','relay-maul'];
 const rank=Math.min(5,3+Math.floor((floor-1)/6));
 const gear=pool[Math.floor(roll()*pool.length)]+'-'+rank;
 const species=roll()<.25?['dog','cat','rabbit'][Math.floor(roll()*3)]:null;
 rooms.push({...space,id:floor+'-reward',kind:'reward',opened:false,claimed:false,gear,species});
}
function rewardRoomMenu(p){
 if(!atRewardRoom(p)||state.dead||bossFight)return;
 if(partyGuest()){notify('The party host claims the room.');return}
 const gear=canonicalDrop(p.gear,1);if(!gear?.slot)return;
 const petName=Object.hasOwn(animalNames,p.species)?animalNames[p.species]:null;
 const offer=petName&&!state.pet;
 const story=offer?'A '+petName.toLowerCase()+' waits beside the chest. Recruit it at level 1. Every five victories unlock a lesson in Companions.':
  petName?'Your companion greets a '+petName.toLowerCase()+'. Your companion stays with you.':'A brass lock clicks open.';
 showModal('<h2>Reward room</h2><p>'+story+'</p><h3>'+safeAttr(gear.name)+' · Rank '+gear.rank+'</h3>'+
  gearComparison(gear,'Rare find')+
  (offer?button('rewardAdopt','Take gear and recruit '+petName.toLowerCase()):'')+
  button('rewardTake',offer?'Take gear only':'Take gear')+button('rewardLater','Leave for later'));
 const claim=adopt=>{
  if(state.dead||bossFight||partyGuest()||window.DCKNet?.recovering||!atRewardRoom(p)||adopt&&(!offer||state.pet))return;
  if(!recoverRankedGear(p.gear,1))return;
  p.claimed=true;
  if(adopt){
   state.pet={species:p.species,crawler:true,rewardPet:true,level:1,wins:0};
   state.pet.hp=petStats().maxHp;setPetTile({x:p.cx,y:p.cy});
  }
  persistCampaign();sendPartyWorld();closeModal();render();
  notify(gear.name+' collected'+(adopt?' · '+petName+' joined at level 1':''));
 };
 if(offer)$('#rewardAdopt').onclick=()=>claim(true);
 $('#rewardTake').onclick=()=>claim(false);
 $('#rewardLater').onclick=closeModal;
}
function paintRewardRoom(p){
 const x=(p.opened?p.cx:p.x)*TILE,y=(p.opened?p.cy:p.y)*TILE;
 if(!seen[p.opened?p.cy:p.y]?.[p.opened?p.cx:p.x])return;
 const r=(a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x+a,y+b,w,h)};
 const gold='#f3bc55',shine='#ffedab',dark='#221c29';
 ctx.save();
 if(!p.opened){
  r(9,7,14,17,dark);r(10,8,12,15,gold);r(11,9,10,13,'#47314b');
  r(14,12,4,4,shine);r(15,16,2,4,gold);r(7,14,2,2,gold);r(23,14,2,2,gold);
 }else{
  r(1,1,30,30,'#5b2840');r(3,3,26,26,'#ba7743');r(4,4,24,24,'#772f47');
  r(5,10,22,15,dark);r(7,8,18,5,dark);r(7,12,18,11,'#944c30');
  r(8,10,16,3,p.claimed?dark:gold);r(7,15,18,2,dark);
  for(const a of [8,22])r(a,12,2,11,gold);
  if(!p.claimed){r(14,14,4,5,shine);r(15,15,2,2,dark);r(20,5,1,5,shine);r(18,7,5,1,shine)}
  else r(7,12,18,5,dark);
 }
 ctx.restore();
}
function secretRoomReward(kind,floor){
 switch(kind){
 case 'hideout':return {name:'Abandoned crawler pack',contents:[{id:'food',qty:3},{id:'tonic',qty:2},{id:'torch',qty:2}]};
 case 'workshop':return {name:'Forgotten workshop supplies',contents:[{id:'scrap',qty:5},{id:'wire',qty:3},{id:'rubber',qty:2},...(floor>=6?[{id:'tempered-alloy',qty:1}]:[])]};
 case 'shrine':return {name:'Sealed shrine offering',contents:[{id:'shard',qty:2},{id:'gold',qty:20+floor*5},{id:'box-Silver',qty:1}]};
 case 'archive':return {name:'Lost archive cache',contents:[{id:'gold',qty:25+floor*5},{id:'torch',qty:2},{id:floor>=10?'box-Gold':'box-Silver',qty:1}]};
 default:return {name:'Concealed treasure chest',contents:[{id:floor>=10?'box-Gold':'box-Silver',qty:1},{id:'gold',qty:30+floor*8},{id:'tonic',qty:2}]};
 }
}
function secretRoomClear(p){
 if(!p||p.opened||!Number.isInteger(p.cx)||!Number.isInteger(p.cy)||p.cx<3||p.cy<3||p.cx>=W-3||p.cy>=H-3)return false;
 if(tile(p.x,p.y)!==2||tile(p.approachX??p.x-p.dx,p.approachY??p.y-p.dy)!==1)return false;
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
 const x=p.cx+i,y=p.cy+j;if(![0,2].includes(tile(x,y))||sanctuaryAt(x,y)||inArena(x,y)||entities.some(e=>e.x===x&&e.y===y))return false;
 }
 return true;
}
// Preserve a walkable eight-tile detour around every new obstacle.
function clearPropRing(x,y){
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const a=x+dx,b=y+dy;
  if(tile(a,b)!==1||solid(a,b)||sanctuaryAt(a,b)||inArena(a,b)||hazardAt(a,b))return false;
 }
 return true;
}
function populateSecrets(){
 if(state.chapter!=='mine'||state.secretFloor===state.floor)return;
 state.secretFloor=state.floor;state.secrets=[];state.breakables=[];
 const rand=rng(state.floor*34127),candidates=[],queue=[[state.x,state.y]],visited=new Set([state.y*W+state.x]);
 for(let i=0;i<queue.length;i++){const [x,y]=queue[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
 const a=x+dx,b=y+dy,k=b*W+a;if(a<2||a>=W-2||b<2||b>=H-2)continue;
 if(!visited.has(k)&&!solid(a,b)&&!sanctuaryAt(a,b)&&!hazardAt(a,b)){visited.add(k);queue.push([a,b])}
 if(tile(a,b)!==2||Math.hypot(x-state.x,y-state.y)<8||inArena(x,y)||nearHazardObject(x,y))continue;
 const cx=a+dx*2,cy=b+dy*2;if(cx<3||cx>=W-3||cy<3||cy>=H-3)continue;
 let clear=true;for(let j=-2;j<=2;j++)for(let m=-2;m<=2;m++){const xx=cx+m,yy=cy+j;if(xx===a&&yy===b)continue;if((tile(xx,yy)!==0&&tile(xx,yy)!==2)||sanctuaryAt(xx,yy)||inArena(xx,yy))clear=false}
 if(clear)candidates.push({x:a,y:b,cx,cy,dx,dy,approachX:x,approachY:y});
 }}
 state.secrets=selectSecretRooms(candidates,state.floor,rand);
 addRewardRoom(candidates,state.secrets,state.floor);
 const spots=queue.filter(([x,y])=>tile(x,y)===1&&!hazardAt(x,y)&&!inArena(x,y)&&!nearHazardObject(x,y)&&Math.hypot(x-state.x,y-state.y)>6&&!entities.some(e=>e.alive&&e.x===x&&e.y===y)&&!(state.discoveries||[]).some(d=>Math.hypot(x-d.x,y-d.y)<2));
 const limit=Math.min(18,6+Math.floor(state.floor/2));
 while(state.breakables.length<limit&&spots.length){
  const index=Math.floor(rand()*spots.length),[x,y]=spots[index];
  spots[index]=spots[spots.length-1];spots.pop();
  if(!clearPropRing(x,y)||entities.some(e=>e.x===x&&e.y===y)||state.secrets.some(p=>p.approachX===x&&p.approachY===y))continue;
  const kind=breakableKind(state.floor,state.breakables.length),hp=breakableIntegrity(kind,state.floor);
  state.breakables.push({x,y,kind,hp,maxHp:hp,broken:false,solid:true});
 }
}
function carveSecret(p){if(!p||p.opened)return false;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)tiles[p.cy+j][p.cx+i]=Math.abs(i)===2||Math.abs(j)===2?2:1;tiles[p.y][p.x]=1;tiles[p.y+p.dy][p.x+p.dx]=1;p.opened=true;return true}
function openSecret(p){if(partyGuest()||state.chapter!=='mine'||state.dead||bossFight||state.hall||!state.secrets?.includes(p)||!near(p,1.65))return;if(!secretRoomClear(p)){notify('This passage is obstructed.');return}const quest=campaignRecord();if(!carveSecret(p))return;quest.finds++;
 if(p.kind!=='reward'){
  const reward=secretRoomReward(p.kind,state.floor);
  entities.push({type:'loot',x:p.cx,y:p.cy,alive:true,...reward});
 }
 reveal();persistCampaign();sendPartyWorld();render();notify('SECRET DISCOVERED · '+(p.kind||'vault').toUpperCase())}
const rareMaterialRules=[
 {id:'silk-fiber',floor:5,sprites:['spider'],chance:.38},
 {id:'echo-dust',floor:5,sprites:['wraith','mimic'],chance:.32},
 {id:'tempered-alloy',floor:6,sprites:['bone-champion','beetle'],chance:.35},
 {id:'venom-crystal',floor:10,sprites:['scorpion','spider'],chance:.28},
 {id:'brine-pearl',floor:13,sprites:['eel','spider'],chance:.32}
];
function creatureSpecimen(e,roll=Math.random){
 if(!e||e.type!=='enemy'||e.alive!==false||e.boss||e.hostileCrawler||e.hatchling||e.passiveGrub)return null;
 const sprite=e.sprite||'';
 const id=/grub/.test(sprite)?'specimen-grub':/drone|automaton|golem/.test(sprite)?'specimen-core':/ooze|mimic/.test(sprite)?'specimen-ooze':/bat|moth/.test(sprite)?'specimen-wing':/beetle|scorpion|spider|mite|crab|salt-crawler/.test(sprite)?'specimen-shell':/rat|dingo|hound|jackal|eel|toad|salamander|stalker/.test(sprite)?'specimen-fang':null;
 return id&&roll()<(e.dread?.35:.12)?id:null;
}
function rareCorpseMaterial(e,floor,roll=Math.random){
 if(!e||e.type!=='enemy'||e.boss||e.hatchling||e.passiveGrub||e.hostileCrawler)return null;
 for(const r of rareMaterialRules.filter(r=>floor>=r.floor&&r.sprites.includes(e.sprite)).reverse())if(roll()<r.chance)return r.id;
 return null;
}
function rareContainerMaterial(kind,floor,roll=Math.random){
 if(kind!=='urn'&&kind!=='supply chest')return null;
 if(roll()>=.12)return null;
 return floor>=13?'brine-pearl':floor>=10?'venom-crystal':floor>=6?'tempered-alloy':floor>=5?'echo-dust':null;
}
function breakableLoot(kind,floor){const rare=rareContainerMaterial(kind,floor),special=scenerySalvage(kind,floor);if(special.length)return special;return [...(rare?[{id:rare,qty:1}]:[]),{id:'gold',qty:4+floor*2},{id:kind==='urn'?'shard':kind==='barrel'?'food':kind==='supply chest'?'tonic':'torch',qty:1},...(floor>=3?[{id:kind==='urn'||kind==='supply chest'?'wire':'scrap',qty:kind==='supply chest'?2:1}]:[])]}
function strikeBreakable(){const p=(state.breakables||[]).find(p=>!p.broken&&Math.hypot(p.x-state.x,p.y-state.y)<=1.65);if(!p)return false;p.hp=Math.max(0,p.hp-(gearLook().weapon==='hammer'?2:1));particles.push({x:p.x,y:p.y,t:0,kind:'hit',text:'CRACK'});if(p.hp<=0){p.broken=true;p.shatterAt=performance.now();entities.push({type:'loot',name:'Broken '+(p.kind||'crate'),x:p.x,y:p.y,alive:true,contents:breakableLoot(p.kind,state.floor)});beep(95,.12,'triangle');notify((p.kind||'Container')+' destroyed — salvage exposed.')}else notify((p.kind||'Container')+' · '+p.hp+'/'+(p.maxHp||p.hp)+' integrity');persistCampaign();sendPartyWorld();render();return true}
function paintSecret(p){if(p.kind==='reward')return paintRewardRoom(p);if(p.opened)return;const x=p.x*TILE,y=p.y*TILE;ctx.save();ctx.strokeStyle='#ad9b75';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+9,y+4);ctx.lineTo(x+14,y+13);ctx.lineTo(x+11,y+20);ctx.lineTo(x+19,y+27);ctx.stroke();ctx.restore()}
function paintBreakable(p){
 const x=p.x*TILE,y=p.y*TILE,kind=p.kind||'crate',color=kind==='urn'?'#a79c8d':kind==='supply chest'?'#a28b58':'#936943';ctx.save();
 const R=(a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x+a,y+b,w,h)};
 if(p.broken){const age=performance.now()-(p.shatterAt??-1000),t=!ambientMotion.matches&&age>=0&&age<650?age/650:1;for(let i=0;i<7;i++){const a=i*2.4,d=4+t*(5+i%4);R(15+Math.cos(a)*d,22+Math.sin(a)*d-Math.sin(t*Math.PI)*9,3+i%2,2,color)}ctx.restore();return}
 if(kind==='urn'){R(10,9,12,3,'#60585a');R(12,12,8,4,color);R(8,16,16,8,color);R(11,24,10,2,'#60585a');R(10,17,12,2,'#716b65')}
 else if(kind==='barrel'){R(8,9,16,17,color);R(7,12,18,3,'#53565b');R(7,22,18,3,'#53565b');R(13,10,1,15,'#65452d')}
 else if(kind==='barricade'){for(let i=0;i<4;i++){R(5+i*6,7+(i%2)*3,5,20,'#654733');R(6+i*6,8+(i%2)*3,2,16,'#a9875d')}R(3,13,26,4,'#88715a');R(3,21,26,3,'#594632')}
 else if(kind==='broken desk'){R(4,11,24,5,'#98734d');R(6,16,4,12,'#654733');R(22,16,4,10,'#654733');R(12,17,9,5,'#7c5a42');R(15,18,4,1,'#c4a374')}
 else if(kind==='stone effigy'){R(7,24,18,4,'#55575b');R(11,12,10,12,'#777a79');R(12,4,8,8,'#a3a29a');R(8,14,4,6,'#626666');R(20,14,4,6,'#626666');R(14,6,2,2,'#383b40')}
 else if(kind==='rusted cabinet'){R(7,4,18,24,'#45484b');R(9,6,14,20,'#7c7469');R(15,7,1,18,'#3e3e40');R(11,16,3,2,'#b3986b');R(18,16,3,2,'#b3986b');R(9,22,6,3,'#9b5d3e')}
 else if(kind==='cracked cache wall'){R(3,5,26,23,'#57545a');for(let i=0;i<3;i++){R(4,10+i*7,24,1,'#333139');R(10+(i%2)*9,5+i*7,1,6,'#343139')}R(14,7,2,7,'#b79c70');R(16,14,2,4,'#b79c70');R(13,18,3,5,'#b79c70')}
 else if(kind==='ore deposit'){R(4,19,24,8,'#55535c');R(8,10,16,12,'#777583');R(11,8,5,13,'#b4b5aa');R(19,14,5,8,'#8aa7aa');R(6,21,6,3,'#a7a69a')}
 else{R(7,9,18,17,'#3c2a21');R(9,10,14,13,color);R(9,12,14,2,'#c39b65');R(14,10,3,14,kind==='supply chest'?'#d2bc80':'#c39b65');if(kind==='supply chest')R(14,17,4,4,'#e5c880')}
 // Lit top planes and dark returns distinguish the raised edges from floor debris.
 if(['crate','supply chest','broken desk','rusted cabinet','cracked cache wall'].includes(kind)){
  const [left,top,w,h]=({'broken desk':[4,11,24,5],'rusted cabinet':[7,4,18,24],'cracked cache wall':[3,5,26,23]})[kind]||[7,9,18,17];
  const stone=kind==='cracked cache wall'||kind==='rusted cabinet';
  for(let i=0;i<4;i++){
   R(left+i,top-i-1,w,1,stone?'#818587':'#b58757');
   R(left+w+i,top-i,1,h,stone?'#353943':'#51331f');
  }
  R(left,top,w,1,stone?'#bdc2be':'#f3c585');
  for(let j=4;j<w;j+=6)for(let i=0;i<4;i++)R(left+i+j,top-i-1,1,1,'#29272a85');
 }else if(kind==='barrel'||kind==='urn'){
  const w=kind==='barrel'?16:12;
  R(16-w/2,7,w,4,'#c1a17b');R(18-w/2,6,w-4,6,'#c1a17b');
  R(17-w/2,8,w-2,2,'#473528');R(19-w/2,7,w-6,4,'#553f30');
  R(17-w/2,11,w-2,1,'#ecd1a4');R(13+w/2,15,3,7,'#221d2470');
 }
 if(p.hp<(p.maxHp||2+Math.floor(state.floor/6))){R(12,12,1,5,'#352b2b');R(13,17,4,1,'#352b2b');R(17,18,1,5,'#352b2b')}ctx.restore();
}
const guardianArenaSizes={3:[12,9],6:[14,12],9:[13,13],12:[15,10],15:[14,12],18:[15,15]};
function chooseGuardianArena(grid,dist,floor){
 const H=grid.length,W=grid[0].length,preferred=guardianArenaSizes[floor]||[8,6];
 // Prefix sum makes each clear footprint test constant time.
 const sums=Array.from({length:H+1},()=>new Int32Array(W+1));
 for(let y=0;y<H;y++){let row=0;for(let x=0;x<W;x++){row+=grid[y][x]===1||grid[y][x]===3?1:0;sums[y+1][x+1]=sums[y][x+1]+row}}
 const clear=(x,y,w,h)=>sums[y+h+1][x+w+1]-sums[y-1][x+w+1]-sums[y+h+1][x-1]+sums[y-1][x-1]===0;
 const walk=(x,y)=>grid[y]?.[x]===1&&(dist[y]?.[x]??-1)>12;
 for(const [w,h] of [preferred,[Math.min(9,preferred[0]),preferred[1]],[8,6]]){
  let best=null;
  for(let y=2;y+h+1<H;y++)for(let x=2;x+w+1<W;x++){
   if(!clear(x,y,w,h))continue;
   const cx=x+Math.floor(w/2),cy=y+Math.floor(h/2);
   for(const [gx,gy,dx,dy] of [[cx,y-1,0,-1],[cx,y+h,0,1],[x-1,cy,-1,0],[x+w,cy,1,0]]){
    if(!walk(gx+dx,gy+dy))continue;
    const score=dist[gy+dy][gx+dx];
    if(!best||score>best.score)best={x,y,w,h,gx,gy,score,path:[]};
   }
  }
  if(best)return best;
 }
 // The reserved eastern strip permits a tall room linked by a new straight corridor.
 const w=8,h=preferred[1],x=W-w-2,gx=x-1;let best=null;
 for(let y=2;y+h+1<H;y++){
  if(!clear(x,y,w,h))continue;
  const gy=y+Math.floor(h/2),path=[];
  for(let i=gx-1;i>0;i--){
   if(grid[gy][i]===3)break;
   if(grid[gy][i]===1){
    if(walk(i,gy)){const score=dist[gy][i]-path.length;if(!best||score>best.score)best={x,y,w,h,gx,gy,score,path:path.slice()}}
    break;
   }
   path.push({x:i,y:gy});
  }
 }
 return best;
}
function carveGuardianArena(grid,a){
 for(let y=a.y-1;y<=a.y+a.h;y++)for(let x=a.x-1;x<=a.x+a.w;x++)grid[y][x]=x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h?1:2;
 grid[a.gy][a.gx]=1;
 for(const p of a.path||[]){grid[p.y][p.x]=1;for(const dy of [-1,1])if(grid[p.y+dy]?.[p.x]===0)grid[p.y+dy][p.x]=2}
 return {x:a.x,y:a.y,w:a.w,h:a.h,gates:[{x:a.gx,y:a.gy}],layoutVersion:2};
}
function corridorWidth(wide){return wide?4:3}
function carveCorridorBand(carve,x,y,width,horizontal){for(let offset=-Math.floor((width-1)/2);offset<=Math.floor(width/2);offset++)carve(x+(horizontal?0:offset),y+(horizontal?offset:0));}
function generate(layoutVersion=5){
// A generated floor is a new coordinate space: never carry a held input,
// interpolated step, attack cooldown or previous camera across the boundary.
clearMovement();step=null;last=0;cameraX=null;cameraY=null;visualX=null;visualY=null;attackCooldown=0;
state.wallglassSteps=0;state.shortcuts=[];state.landmark=null;state.nests=[];state.regions=[];state.cityInterior=null;terrainCache.clear();customEnemyArt.clear();state.relay=null;state.patrolFloor=0;state.optionalBossFloor=0;state.rivalFloor=0;state.rivals=[];state.hazardFloor=0;state.hazards={};state.discoveryFloor=0;state.discoveries=[];state.secretFloor=0;state.secrets=[];state.breakables=[];state.grubHatches=0;state.worksiteFloor=0;state.worksites=[];state.hall=null;state.scenery=[];state.power-=state.teaPower||0;state.teaPower=0;if(state.mealBuff){const b=state.mealBuff;state[b.stat]=(state[b.stat]||0)-b.bonus;delete state.mealBuff}step=null;const depth=Math.min(FINAL_FLOOR,state.floor)-1;W=Math.ceil(2*(118-depth*4)*Math.SQRT2);H=Math.ceil(2*(80-depth*2)*Math.SQRT2);state.collapseLeft=900;state.collapsed=false;state.warned=[];delete state.recapAlertFloor;visualX=null;let r=rng((state.floor*982451653+0xdecafbad)>>>0);tiles=Array.from({length:H},()=>Array(W).fill(0));seen=Array.from({length:H},()=>Array(W).fill(false));entities=[];particles=[];state.x=15;state.y=9;state.boss=null;state.stairs=false;spawnedFloor=state.floor;
// Theme-specific room geometry; keep the legacy generator available for old party campaigns.
const layoutProfiles=[
 ['vault',6,5,4,3,0,'rect'],['drain',12,4,5,2,0,'rect'],['rail',5,11,3,5,0,'rect'],['signal',7,7,4,4,1,'cross'],['archive',13,7,4,3,0,'rect'],['relay',9,9,3,3,1,'octagon'],['lock',11,5,4,3,0,'rect'],['bridge',5,12,3,4,0,'rect'],['mirror',9,9,3,3,1,'diamond'],['boiler',10,8,3,3,1,'octagon'],['station',14,4,4,3,0,'rect'],['court',10,10,3,3,1,'cross'],['salt',8,8,4,4,0,'diamond'],['watch',6,10,3,3,0,'cross'],['tribunal',12,8,3,3,1,'octagon'],['channel',5,12,3,3,0,'rect'],['crypt',7,6,3,3,0,'cross'],['bell',12,12,2,2,1,'diamond']
];
const [layout,bw,bh,vw,vh,wide,shape]=layoutProfiles[depth];state.layoutTheme=layout;state.layoutVersion=layoutVersion===3?3:layoutVersion===4?4:5;
const limit=state.floor%3===0?W-12:W;
let rooms=[];
function carve(x,y){if(x>0&&x<limit-1&&y>0&&y<H-1)tiles[y][x]=1}
for(let i=0;i<8*(54-depth*2);i++){
 const spec=variedRoomSpec(i,bw,bh,vw,vh,shape,state.floor);let rw=spec.w+Math.floor(r()*vw),rh=spec.h+Math.floor(r()*vh),rx=1+Math.floor(r()*(limit-rw-2)),ry=1+Math.floor(r()*(H-rh-2));
 let room={x:rx,y:ry,w:rw,h:rh,cx:Math.floor(rx+rw/2),cy:Math.floor(ry+rh/2)};
 for(let y=ry;y<ry+rh;y++)for(let x=rx;x<rx+rw;x++){
 const dx=Math.abs((x-room.cx)/(rw/2)),dy=Math.abs((y-room.cy)/(rh/2));
 if(!roomFootprint(spec.shape,dx,dy,x-room.cx,y-room.cy))continue;carve(x,y)}
 if(rooms.length){
 // Connect to the nearest already connected room rather than carving hundreds of overlapping long corridors.
 const p=state.layoutVersion===3?rooms[rooms.length-1]:rooms.reduce((best,q)=>Math.abs(q.cx-room.cx)+Math.abs(q.cy-room.cy)<Math.abs(best.cx-room.cx)+Math.abs(best.cy-room.cy)?q:best,rooms[0]);
 let x=room.cx,y=room.cy;const width=corridorWidth(wide),legacy=state.layoutVersion===3;
 const horizontal=()=>{while(x!==p.cx){if(legacy){carve(x,y);if(wide)carve(x,y+1)}else carveCorridorBand(carve,x,y,width,true);x+=Math.sign(p.cx-x)}if(!legacy)carveCorridorBand(carve,x,y,width,true)};
 const vertical=()=>{while(y!==p.cy){if(legacy){carve(x,y);if(wide)carve(x+1,y)}else carveCorridorBand(carve,x,y,width,false);y+=Math.sign(p.cy-y)}if(!legacy)carveCorridorBand(carve,x,y,width,false)};
 if(depth%2){vertical();horizontal()}else{horizontal();vertical()}carve(x,y)}
 rooms.push(room)
}
state.regions=regionSelection(rooms,state.floor);
// walls around corridors
for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(tiles[y][x]===0){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(tiles[y+dy]?.[x+dx]===1){tiles[y][x]=2;break}}
state.x=rooms[0].cx;state.y=rooms[0].cy;state.rooms=rooms.length;let safe=rooms[0];state.safe={x:safe.cx,y:safe.cy};state.sanctuaries=[{...state.safe,rested:false}];for(let room of rooms.slice(2,-1)){if(state.sanctuaries.length>=12)break;if(r()<.28&&state.sanctuaries.every(q=>Math.hypot(q.x-room.cx,q.y-room.cy)>8))state.sanctuaries.push({x:room.cx,y:room.cy,rested:false})}buildSanctuaries(rooms,limit);chooseLanding();let npc=rooms[1];state.npc={x:npc.cx,y:npc.cy,met:false};state.rested=false;
if(state.floor===1)for(let i=0;i<110;i++){let room=rooms[1+Math.floor(r()*(rooms.length-1))],ex=room.cx+Math.floor(r()*3)-1,ey=room.cy+Math.floor(r()*3)-1;if(!sanctuaryAt(ex,ey)&&!solid(ex,ey)&&!entities.some(e=>e.x===ex&&e.y===ey)&&Math.abs(ex-state.x)+Math.abs(ey-state.y)>5)spawnEnemy(ex,ey,r)}
let dist=Array.from({length:H},()=>Array(W).fill(-1)),queue=[[state.x,state.y]];dist[state.y][state.x]=0;for(let i=0;i<queue.length;i++){let [x,y]=queue[i];for(let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){let a=x+dx,b=y+dy;if(tile(a,b)===1&&!sanctuaryAt(a,b)&&!state.sanctuaries.some(q=>q.door?.x===a&&q.door?.y===b)&&dist[b][a]<0){dist[b][a]=dist[y][x]+1;queue.push([a,b])}}}let end=rooms.slice(1).sort((a,b)=>dist[b.cy][b.cx]-dist[a.cy][a.cx])[0];const far=queue[queue.length-1];if(dist[end.cy][end.cx]<1||sanctuaryAt(end.cx,end.cy))end={...end,cx:far[0],cy:far[1]};tiles[end.cy][end.cx]=3;state.stairs=true;
if(state.floor%3===0){
 const a=chooseGuardianArena(tiles,dist,state.floor);
 if(a){state.arena=carveGuardianArena(tiles,a);spawnBoss(a.x+Math.floor(a.w/2),a.y+Math.floor(a.h/2))}
 else{
  // Preserve existing geometry if no isolated footprint can be connected.
  const room=rooms.filter(q=>q!==end&&dist[q.cy][q.cx]>12&&!sanctuaryAt(q.cx,q.cy)).sort((a,b)=>b.w*b.h-a.w*a.h)[0]||rooms.find(q=>q!==end&&dist[q.cy][q.cx]>=0&&!sanctuaryAt(q.cx,q.cy))||rooms[1];
  state.arena={x:room.x,y:room.y,w:room.w,h:room.h,gates:[],layoutVersion:1};
  entities=entities.filter(e=>!inArena(e.x,e.y));spawnBoss(room.cx,room.cy);
 }
}else state.arena=null;
buildRegionStructures();buildRiskShortcuts();populatePatrols();furnishFloor();placeAnimal();initialiseRelay();populateRivals();populateHazards();installShortcutHazards();populateDiscoveries();populateSecrets();populateWorksites();populateFactionCamps();populateCityServices();populateCityResidents();populateHiddenSociety();populateCreatureNests();populateOptionalMinibosses();feed('You descend into <b>'+names[(state.floor-1)%names.length]+'</b>.');ai(quips[Math.floor(r()*quips.length)]);reveal();render();}
const floorMobs=[
 [['Drain rat','sewer-rat'],['Tunnel goblin','goblin'],['Pack llama','pack-llama']],
 [['Flood grub','flood-grub'],['Mire leprechaun','mire-leprechaun']],
 [['Cage runner','goblin'],['Ironwhisker rat','sewer-rat']],
 [['Signal thief','archer'],['Aerial hexer','shaman']],
 [['Index wraith','wraith'],['Bookbinder spider','spider']],
 [['Relay sentinel','bone-champion'],['Copperwire archer','archer']],
 [['Lock tender','skeleton'],['Barnacle widow','spider']],
 [['Bridge troll','bone-champion'],['Counterweight thief','goblin']],
 [['Mirror echo','wraith'],['Silver-eye seer','shaman']],
 [['Kiln knight','bone-champion'],['Coal skitter','spider']],
 [['Platform phantom','wraith'],['Token collector','skeleton']],
 [['Cinder bow','archer'],['Ash magistrate','shaman']],
 [['Brine widow','spider'],['Salt collector','skeleton']],
 [['Lookout revenant','archer'],['Beacon witch','shaman']],
 [['Tribunal bailiff','bone-champion'],['Oathbreaker','wraith']],
 [['Silt stalker','spider'],['Channel caller','shaman']],
 [['Crypt lamplighter','skeleton'],['Beacon shade','wraith']],
 [['Bellbound knight','bone-champion'],['Last chorister','shaman']]
];
const extraFloorMobs=[["Scrap beetle","beetle"],["Spillway eel","eel"],["Cage dingo","dingo"],["Signal bat","bat"],["Archive mimic","mimic"],["Copper scorpion","scorpion"],["Lockjaw eel","eel"],["Bridge hyena","dingo"],["Glass beetle","beetle"],["Furnace scorpion","scorpion"],["Tunnel bat","bat"],["Ash mimic","mimic"],["Salt dingo","dingo"],["Beacon bat","bat"],["Iron scorpion","scorpion"],["Silt eel","eel"],["Crypt mimic","mimic"],["Bell beetle","beetle"]];
const newSpecies=[
 ['Rust mite','rust-mite'],['Mire toad','mire-toad'],['Rail hound','rail-hound'],['Signal drone','signal-drone'],['Ink ooze','ink-ooze'],['Copper golem','copper-golem'],['Sluice crab','sluice-crab'],['Rope stalker','rope-stalker'],['Prism moth','prism-moth'],['Ember salamander','ember-salamander'],['Ticket automaton','ticket-automaton'],['Ash jackal','ash-jackal'],['Salt crawler','salt-crawler'],['Beacon drone','beacon-drone'],['Judgment golem','judgment-golem'],['Blackwater toad','blackwater-toad'],['Crypt moth','crypt-moth'],['Resonance automaton','resonance-automaton']
];
// Whole defeated creatures are inert inventory collectibles, not active enemies.
const creatureCollectibles=Object.freeze(Object.fromEntries(
 [...floorMobs.flat(),...extraFloorMobs,...newSpecies].filter(([name,sprite])=>!['goblin','archer','shaman','mire-leprechaun','skeleton','wraith','bone-champion'].includes(sprite)).map(([name,sprite])=>[sprite,name])
));
for(const [sprite,name] of Object.entries(creatureCollectibles)){
 supplies['creature-'+sprite]={name:'Preserved '+name.toLowerCase(),icon:'▣',desc:'Whole defeated creature, preserved by the dungeon inventory system. Inert collectible; sell at a city exchange.'};
}
function wholeCreatureItem(e){
 if(!e||e.type!=='enemy'||e.alive!==false||e.boss||e.localBoss||e.chief||e.hostileCrawler||e.hatchling||e.passiveGrub||!Object.hasOwn(creatureCollectibles,e.sprite))return null;
 return 'creature-'+e.sprite;
}
function speciesFamily(sprite){if(/mite|crab|crawler/.test(sprite))return 'shell';if(/hound|jackal|salamander|stalker|toad/.test(sprite))return 'beast';if(/drone|automaton|golem/.test(sprite))return 'machine';if(/moth/.test(sprite))return 'wing';return 'ooze'}
function newSpeciesIntent(sprite,turn){
 if(!newSpecies.some(p=>p[1]===sprite))return null;
 const family=speciesFamily(sprite);
 if(family==='shell'&&turn%4===0)return 'DEFENSIVE STANCE';
 if(family==='machine'&&turn%3===2)return 'MANA DRAIN';
 if(family==='beast'&&turn%3===2)return /toad|salamander/.test(sprite)?'VENOM BITE':'DEVASTATING STRIKE';
 if(family==='wing'&&turn%3===2)return 'SOUL SIPHON';
 if(family==='ooze'&&turn%3===2)return 'SICKENING MIST';
 return null;
}
function newSpeciesLoot(sprite,floor){
 if(!newSpecies.some(p=>p[1]===sprite))return [];
 const family=speciesFamily(sprite),id=family==='shell'?'scrap':family==='machine'?'wire':family==='wing'?'shard':family==='beast'?'food':'tonic';
 return [{id:'gold',qty:5+floor},{id,qty:1}];
}
function realisticBeastArt(sprite,frame=0,attack=false,e=null){
 if(e)creatureAppearance(e);
 const variant=e?(e.appearanceSeed>>>23)%3:0;
 const phase=((frame%12)+12)%12,key='beast-real/'+sprite+'/'+Number(attack)+'/'+variant+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#1b2025';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(a,b,w,v)=>{g.strokeStyle=v;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()};
 if(sprite.includes('toad')){
 const darkwater=sprite==='blackwater-toad',skin=darkwater?'#42595a':'#647b45',hi=darkwater?'#89a8a2':'#a5b779',belly=darkwater?'#84948a':'#b7b18a',bob=attack?-7:Math.round(Math.sin(t)*3);
 g.save();g.translate(0,bob);
 for(const side of [-1,1]){g.save();g.translate(48,0);g.scale(side,1);const swing=Math.round(Math.sin(t+side)*5);
 P([[12,42],[27,40],[38,52],[36,68],[24,74],[13,63]],d);P([[15,44],[26,43],[35,53],[33,65],[24,70],[16,62]],skin);P([[20,46],[29,48],[33,57],[25,54]],hi);
 L([27,65],[36,76+swing],8,d);L([27,65],[36,76+swing],5,skin);for(let i=0;i<3;i++)L([34,74+swing],[39+i*2,77+swing+i*2],2,hi);
 L([13,49],[19,65-swing],8,d);L([13,49],[19,65-swing],5,skin);for(let i=0;i<3;i++)L([18,65-swing],[15+i*4,70-swing],2,hi);g.restore()}
 P([[18,44],[21,31],[34,20],[62,20],[75,31],[78,44],[71,60],[57,69],[39,69],[25,60]],d);
 P([[22,43],[25,32],[36,23],[60,23],[71,32],[74,44],[68,57],[56,65],[40,65],[28,57]],skin);
 P([[26,48],[38,50],[58,50],[70,48],[65,59],[55,64],[41,64],[31,59]],belly);
 for(let i=0;i<12;i++){const x=29+(i*13)%38,y=30+(i*7)%17;R(x,y,3,3,d);R(x,y,2,1,hi)}
 // Broad brow horns or a pale central blaze between the eye ridges.
 if(variant===1)for(const x of [30,64]){
  P([[x-6,24],[x-3,10],[x+7,23]],d);P([[x-3,21],[x-2,14],[x+3,21]],hi);
 }
 if(variant===2)P([[40,24],[56,24],[51,32],[48,38],[45,32]],belly);
 for(const x of [29,57]){P([[x-4,30],[x-2,19],[x+8,17],[x+13,26],[x+10,34]],d);P([[x-1,29],[x+1,21],[x+7,20],[x+10,27],[x+7,31]],hi);R(x+1,24,8,4,'#d6b86b');R(x+3,25,5,2,d)}
 P([[26,47],[37,45],[59,45],[70,47],[62,attack?60:50],[34,attack?60:50]],d);
 if(attack){P([[37,50],[59,50],[55,57],[41,57]],'#9e6974');R(46,55,5,10,'#c48b8a')}
 R(42,39,2,2,d);R(52,39,2,2,d);g.restore();
 }else{
 const skin='#777570',hi='#b1a58f',armor='#505d64',step=Math.round(Math.sin(t)*7),bob=attack?-2:Math.round(Math.cos(t*2)*2);
 g.save();g.translate(0,bob);
 for(let i=0;i<4;i++){const x=i<2?29:64,side=i%2?1:-1,delta=step*side*(i<2?1:-1),a=[x+side*3,51],b=[x+delta,64],z=[x+delta+side*3,79-Math.round(Math.max(0,Math.cos(t+Math.PI*i))*4)];L(a,b,9,d);L(a,b,5,skin);L(b,z,7,d);L(b,z,4,hi);R(z[0]-4,z[1],9,3,d)}
 L([23,43],[12,37+step/2],8,d);L([12,37+step/2],[5,26+step/2],5,d);L([23,43],[12,37+step/2],4,skin);
 P([[18,39],[28,30],[53,32],[65,26],[75,34],[77,48],[62,57],[33,58],[21,51]],d);P([[22,40],[30,34],[53,36],[64,30],[71,36],[73,47],[60,53],[34,54],[25,49]],skin);
 P([[27,36],[49,36],[57,40],[38,44],[24,43]],hi);for(let i=0;i<5;i++){R(30+i*6,39+i%2*3,3,1,'#4e4c49')}
 P([[32,31],[48,32],[53,40],[49,54],[35,56],[30,47]],d);P([[34,34],[46,35],[49,41],[46,51],[36,53],[33,47]],armor);R(36,36,9,2,'#9ba9aa');R(39,42,3,3,'#e4ac66');
 P([[60,34],[61,17],[68,23],[73,14],[77,28],[86,33],[92,40],[89,49],[76,50],[64,45]],d);P([[63,34],[64,23],[69,27],[73,20],[75,30],[84,35],[89,40],[86,46],[76,46],[67,43]],skin);
 R(76,32,4,2,'#eeb46c');R(87,39,4,3,d);P([[78,44],[91,44],[88,attack?55:48],[78,49]],d);R(82,45,2,attack?5:2,'#ded0ae');R(87,45,1,3,'#ded0ae');
 if(variant===1)for(const x of [33,42]){R(x,25,7,10,d);R(x+1,26,4,7,armor);R(x+1,26,4,2,hi)}
 if(variant===2){L([33,39],[41,47],4,'#dda95d');L([41,47],[49,39],4,'#dda95d')}
 R(62,33,4,15,armor);R(63,35,2,9,'#9da8a8');g.restore();
 }
 return retainArt(customEnemyArt,key,c,96);
}
function realisticDroneArt(sprite,frame=0,attack=false,e=null){
 if(e)creatureAppearance(e);
 const variant=e?(e.appearanceSeed>>>23)%3:0;
 const phase=((frame%12)+12)%12,key='drone-real/'+sprite+'/'+Number(attack)+'/'+variant+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,beacon=sprite==='beacon-drone',d='#171f26',shell=beacon?'#8299a9':'#526b72',hi=beacon?'#c2d8df':'#91b4ae',shade='#35454f',energy=beacon?'#b5d9ff':'#80eee0';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const bob=attack?0:Math.round(Math.sin(t)*3);
 g.save();g.translate(0,bob);
 // Independent articulated thruster pods, rotating turbine vanes and exhaust.
 for(const side of [-1,1]){g.save();g.translate(48,0);g.scale(side,1);const offset=Math.round(Math.sin(t+side)*2);
 P([[14,39],[24,32],[33,33+offset],[36,48+offset],[25,55],[15,51]],d);P([[16,40],[24,35],[30,36+offset],[32,47+offset],[24,51],[17,49]],shade);R(20,40,9,3,hi);
 P([[25,29+offset],[37,27+offset],[44,35+offset],[44,58+offset],[37,63+offset],[25,59+offset]],d);
 P([[28,32+offset],[36,30+offset],[41,36+offset],[41,56+offset],[36,59+offset],[28,56+offset]],shell);
 R(30,33+offset,7,2,hi);R(30,42+offset,9,12,d);R(32,44+offset,5,8,shade);
 for(let j=0;j<3;j++){const angle=t*2+j*Math.PI*2/3;R(Math.round(34+Math.cos(angle)*2),Math.round(48+offset+Math.sin(angle)*3),2,2,hi)}
 R(29,57+offset,11,3,energy);g.globalAlpha=.3;P([[30,60+offset],[39,60+offset],[36,75+offset+phase%4],[33,75+offset+phase%4]],energy);g.globalAlpha=.9;R(33,60+offset,4,7+phase%3,energy);g.globalAlpha=1;g.restore()}
 // Armored central chassis with service panels, rivets and layered sensor assembly.
 P([[27,26],[37,18],[59,18],[69,26],[73,45],[66,60],[57,66],[39,66],[30,60],[23,45]],d);
 P([[30,28],[39,21],[57,21],[66,28],[69,44],[63,57],[55,62],[41,62],[33,57],[27,44]],shell);
 P([[30,29],[39,23],[57,23],[65,29],[59,33],[37,33]],hi);P([[28,45],[35,49],[39,59],[33,55]],shade);P([[68,45],[61,49],[57,59],[63,55]],shade);
 R(34,35,28,14,d);R(37,38,22,8,shade);R(39,40,18,4,energy);R(42+phase%9,40,3,2,'#e9f8ee');
 for(const x of [32,62]){R(x,30,2,2,d);R(x,53,2,2,hi)}
 R(40,52,16,7,d);for(let j=0;j<4;j++)R(42+j*3,54,1,3,hi);
 if(beacon){R(45,9,6,12,d);R(46,10,4,9,hi);P([[39,9],[43,4],[53,4],[57,9],[53,13],[43,13]],d);R(44,7,8,3,energy)}
 else{for(const x of [36,58]){R(x,10,2,12,hi);R(x-1,8,4,3,energy)}}
 if(variant===1){R(31,34,5,9,d);R(32,36,2,5,hi)}else if(variant===2){R(58,34,5,12,shade);R(59,36,2,7,energy)}
 // Side-mounted radio fin or paired running lights on the rotor housings.
 if(variant===1){
  P([[24,35],[16,13],[27,18],[32,30]],d);
  P([[24,28],[20,17],[25,20],[29,28]],hi);
 }else if(variant===2)for(const x of [7,79]){
  R(x,41,10,8,d);R(x+1,43,8,4,energy);
 }
 // Attack pose extends the underside emitter, with a pulsing localized charge.
 if(attack){R(40,62,16,8,d);R(43,65,10,5,shell);R(46,70,4,4,energy);g.globalAlpha=.25;P([[42,72],[54,72],[60,85],[36,85]],energy);g.globalAlpha=1;R(47,74,2,8,energy);for(let i=0;i<4;i++){const a=t+i*Math.PI/2;R(Math.round(48+Math.cos(a)*9),Math.round(77+Math.sin(a)*6),2,2,energy)}}
 else{R(42,62,12,3,d);R(46,63,4,2,energy)}
 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticGolemArt(sprite,frame=0,smash=false,e=null){
 if(e)creatureAppearance(e);
 const variant=e?(e.appearanceSeed>>>23)%3:0;
 const phase=((frame%12)+12)%12,key='golem-real/'+sprite+'/'+Number(smash)+'/'+variant+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,judge=sprite==='judgment-golem';
 const d='#1b1c23',shell=judge?'#777386':'#996c4c',hi=judge?'#c1b6cc':'#d2a478',shade=judge?'#484252':'#594336',energy=judge?'#e0b8fc':'#8ce0c8';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(a,b,w,v)=>{g.strokeStyle=v;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()};
 const plate=(x,y,w,h)=>{P([[x,y+3],[x+4,y],[x+w-4,y],[x+w,y+4],[x+w-1,y+h-4],[x+w-5,y+h],[x+3,y+h],[x,y+h-3]],d);P([[x+2,y+4],[x+5,y+2],[x+w-5,y+2],[x+w-2,y+5],[x+w-3,y+h-4],[x+4,y+h-2]],shell);R(x+5,y+3,w-10,2,hi);R(x+w-5,y+7,2,h-12,shade);R(x+4,y+h-5,2,2,d)};
 const step=smash?0:Math.round(Math.sin(t)*5),bob=smash?3:Math.round(Math.cos(t*2));
 for(const side of [-1,1]){const x=48+side*12,k=x+side*step,y=77-Math.round(Math.max(0,Math.cos(t)*side)*3)*(smash?0:1);L([x,54],[k,67],15,d);L([x,54],[k,67],9,shade);plate(x-9,53,18,15);plate(k-7,65,14,9);plate(k-8,73,16,12);plate(k-10,y+5,21,9)}
 g.save();g.translate(0,bob);
 // Independent shoulder, elbow and piston assemblies.
 for(const side of [-1,1]){const x=48+side*27,swing=smash?8:side*Math.round(step/2),el=[x+side*3,48+swing],fist=[x+side*(smash?5:2),65+swing];L([48+side*17,30],el,15,d);L([48+side*17,30],el,8,shade);plate(x-10,25,20,17);L(el,fist,13,d);L(el,fist,7,hi);plate(el[0]-7,el[1]-5,14,12);plate(fist[0]-10,fist[1]-10,20,19);for(let i=0;i<3;i++)R(fist[0]-6+i*5,fist[1]+4,2,3,shade)}
 // Broad reinforced torso, segmented abdominal plating and luminous core.
 P([[25,23],[38,18],[58,18],[71,23],[76,38],[66,57],[57,63],[39,63],[30,57],[20,38]],d);
 P([[28,25],[39,21],[57,21],[68,25],[72,38],[63,55],[56,59],[40,59],[33,55],[24,38]],shell);
 P([[29,26],[40,23],[56,23],[67,26],[62,32],[34,32]],hi);
 P([[26,40],[34,36],[39,49],[35,54]],shade);P([[70,40],[62,36],[57,49],[61,54]],shade);
 P([[38,35],[48,30],[58,35],[60,44],[54,51],[42,51],[36,44]],d);
 P([[41,37],[48,34],[55,37],[56,43],[52,48],[44,48],[40,43]],shade);g.globalAlpha=.75+.25*Math.sin(t);P([[44,37],[52,37],[55,42],[51,47],[45,47],[41,42]],energy);g.globalAlpha=1;R(46,39,4,3,'#eee9d6');
 plate(34,52,28,10);R(46,54,4,5,energy);
 if(variant===1){R(29,35,7,10,d);for(let k=0;k<3;k++)R(30,36+k*3,5,1,hi)}else if(variant===2){R(44,38,8,7,d);R(46,39,4,5,energy)}
 if(variant===1){
  P([[11,29],[12,11],[26,21],[31,32]],d);
  P([[15,26],[15,17],[24,23],[27,28]],hi);
 }else if(variant===2)for(const x of [24,64]){
  R(x,23,8,13,d);R(x+2,25,4,9,energy);
 }
 // Distinct head silhouette and permanent battle damage.
 plate(35,7,26,19);R(39,14,18,5,d);R(41,15,5,2,energy);R(50,15,5,2,energy);
 if(judge){P([[34,9],[36,1],[43,6],[48,1],[53,6],[60,1],[62,9]],hi);R(46,24,4,5,energy);R(42,26,12,2,energy)}
 else{R(36,5,5,5,shade);R(55,5,5,5,shade);for(let i=0;i<3;i++)R(43+i*4,21,2,3,shade)}
 L([29,31],[34,34],1,d);L([34,34],[31,39],1,d);R(61,48,5,1,hi);R(62,49,3,2,shade);
 if(smash){g.globalAlpha=.55;for(let i=0;i<6;i++){const x=10+i*15,y=83+Math.round(Math.sin(t+i)*3);R(x,y,3+i%2,2,energy)}g.globalAlpha=1}
 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticAutomatonArt(sprite,frame=0,attack=false,e=null){
 if(e)creatureAppearance(e);
 const variant=e?(e.appearanceSeed>>>23)%3:0;
 const phase=((frame%12)+12)%12,key='automaton-real/'+sprite+'/'+Number(attack)+'/'+variant+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,res=sprite==='resonance-automaton';
 const d='#1a2026',metal=res?'#9a8555':'#65767b',hi=res?'#d6c38e':'#aabbbc',shade=res?'#514735':'#39464b',energy=res?'#f5d58d':'#9bd7d0';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(a,b,w,v)=>{g.strokeStyle=v;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()};
 const joint=(x,y,r)=>{R(x-r,y-r,r*2,r*2,d);R(x-r+1,y-r+1,r*2-2,r*2-2,shade);R(x-1,y-1,3,3,hi)};
 const rod=(a,b,w)=>{L(a,b,w+3,d);L(a,b,w,metal);L([a[0]-1,a[1]],[b[0]-1,b[1]],1,hi)};
 const gear=(x,y,r,angle)=>{const pts=[];for(let i=0;i<24;i++){const a=angle+i*Math.PI/12,z=r-(i%4<2?0:2);pts.push([Math.round(x+Math.cos(a)*z),Math.round(y+Math.sin(a)*z)])}P(pts,d);g.fillStyle=metal;g.beginPath();g.arc(x,y,r-2,0,Math.PI*2);g.fill();for(let i=0;i<4;i++){const a=angle+i*Math.PI/2;L([x,y],[x+Math.cos(a)*(r-3),y+Math.sin(a)*(r-3)],2,hi)}R(x-2,y-2,4,4,d);R(x-1,y-1,2,2,energy)};
 const step=attack?0:Math.round(Math.sin(t)*5),bob=attack?0:Math.round(Math.sin(t*2));
 for(const side of [-1,1]){const x=48+side*9,k=x+side*step,y=79-Math.round(Math.max(0,Math.cos(t)*side)*4)*(attack?0:1);rod([x,54],[k,66],7);joint(k,66,5);rod([k,68],[k+side*2,y],6);R(k+side*2-5,y,12,7,d);R(k+side*2-4,y,9,3,metal)}
 g.save();g.translate(0,bob);
 // Narrow skeleton with exposed drive gears and rib-like chassis rails.
 P([[32,27],[64,27],[69,38],[60,56],[54,62],[42,62],[36,56],[27,38]],d);
 P([[34,30],[62,30],[65,38],[57,54],[52,58],[44,58],[39,54],[31,38]],shade);
 for(const side of [-1,1]){rod([48+side*13,32],[48+side*7,55],5);R(48+side*10-2,34,4,3,hi)}
 gear(48,40,10,t);gear(48,53,6,-t*2);
 for(const side of [-1,1]){const shoulder=[48+side*17,32],elbow=[48+side*24,attack?40:47+side*step],hand=[48+side*(attack?36:25),attack?29:62+side*step];joint(...shoulder,6);rod(shoulder,elbow,6);joint(...elbow,4);rod(elbow,hand,5);R(hand[0]-5,hand[1]-4,10,8,d);R(hand[0]-3,hand[1]-3,6,5,metal);for(let i=0;i<3;i++)R(hand[0]-4+i*3,hand[1]+3,2,3,hi)}
 if(variant===1){gear(39,48,5,t*2)}else if(variant===2){R(53,35,7,15,metal);R(54,36,2,12,hi)}
 if(variant===1)gear(29,26,9,-t);
 else if(variant===2)for(const x of [25,64]){
  R(x,13,7,18,d);R(x+2,15,3,14,metal);R(x+1,16,5,3,energy);
 }
 // Ticket machine has a punched-paper face; resonance model has a bell-shaped head.
 if(res){P([[34,8],[42,3],[54,3],[62,8],[65,20],[68,25],[28,25],[31,20]],d);P([[37,9],[43,6],[53,6],[59,9],[62,20],[65,22],[31,22],[34,20]],metal);R(43,7,10,2,hi);R(36,17,24,3,energy);R(45,25,6,4,hi)}
 else{R(34,7,28,21,d);R(37,10,22,15,metal);R(39,11,18,2,hi);R(40,15,16,4,d);R(42,16,4,2,energy);R(50,16,4,2,energy);R(42,22,12,2,d);R(44,24,8,8,'#d4c9ab');R(46,26,4,1,shade);R(46,29,4,1,shade)}
 R(36,35,4,1,d);R(37,36,2,3,d);R(57,48,3,1,hi);
 if(attack){const x=res?48:84,y=res?18:29;g.globalAlpha=.55;for(let i=0;i<3;i++){const r=5+i*4;g.strokeStyle=energy;g.lineWidth=1;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke()}g.globalAlpha=1;R(x-2,y-2,4,4,energy)}
 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticMothArt(sprite,frame=0,attack=false,e=null){
 if(e)creatureAppearance(e);
 const variant=e?(e.appearanceSeed>>>23)%3:0;
 const phase=((frame%12)+12)%12,key='moth-real/'+sprite+'/'+Number(attack)+'/'+variant+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,crypt=sprite==='crypt-moth',d='#20212b',wing=crypt?'#777680':'#777fa7',hi=crypt?'#d2cbb9':'#c4d7ed',accent=crypt?'#b1a8bc':'#b9a5ec',edge=crypt?'#494750':'#485577';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(a,b,w,v)=>{g.strokeStyle=v;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()};
 const flap=attack?1:Math.sin(t),spread=.68+.32*Math.abs(flap),lift=Math.round(flap*9),bob=Math.round(Math.cos(t)*2);
 g.save();g.translate(0,bob);
 for(const side of [-1,1]){g.save();g.translate(48,0);g.scale(side*spread,1);
 // Four overlapping wings, scalloped margins and branching veins.
 P([[4,30],[15,13+lift],[31,7+lift],[43,12+lift],[45,29],[35,43],[20,51],[8,49]],d);
 P([[7,30],[17,16+lift],[31,10+lift],[40,15+lift],[42,28],[32,41],[19,47],[10,46]],wing);
 P([[8,44],[22,40],[33,46],[39,60],[31,75],[20,80],[12,71],[5,57]],d);
 P([[10,46],[22,43],[31,49],[35,60],[29,72],[20,76],[14,69],[8,57]],edge);
 P([[12,31],[21,19+lift],[31,14+lift],[36,22+lift],[29,31],[19,37]],hi);
 P([[15,49],[24,46],[30,54],[27,65],[20,70],[14,61]],accent);
 for(const end of [[38,18+lift],[41,28],[31,39],[28,70],[20,75]])L([9,42],end,1,edge);
 if(crypt){P([[20,23+lift],[29,19+lift],[34,25+lift],[31,32+lift],[23,34+lift],[18,29+lift]],d);R(22,24+lift,3,3,hi);R(28,24+lift,3,3,hi);R(25,30+lift,3,2,hi);R(20,59,6,3,d)}
 else{P([[19,22+lift],[28,16+lift],[35,25+lift],[27,34+lift]],accent);P([[23,23+lift],[28,20+lift],[31,25+lift],[27,29+lift]],'#e5e7d7');R(20,57,5,5,hi);R(26,54,3,3,accent)}
 if(variant===1){
  P([[16,68],[28,69],[31,90],[22,79]],d);
  P([[19,70],[25,70],[29,85]],accent);
 }
 if(variant===2){L([14,51],[31,61],7,d);L([14,51],[31,61],3,hi)}
 for(let j=0;j<5;j++){R(15+j*5,15+lift+j%2*3,2,1,hi);R(14+j*4,66+j%2*2,2,1,accent)}
 g.restore()}
 // Fur-covered thorax, segmented abdomen, compound eyes and six legs.
 P([[39,29],[57,29],[62,43],[57,62],[52,78],[44,78],[39,62],[34,43]],d);
 P([[42,31],[54,31],[58,43],[54,61],[50,74],[46,74],[42,61],[38,43]],edge);
 for(let j=0;j<6;j++){R(42+(j>3?2:0),38+j*5,j>3?8:12,2,hi);R(43,40+j*5,8,1,accent)}
 for(const side of [-1,1])for(let j=0;j<3;j++){const y=40+j*6;L([48+side*5,y],[48+side*10,y+5],2,d);L([48+side*10,y+5],[48+side*13,y+3],1,hi)}
 P([[38,25],[42,18],[54,18],[58,25],[55,35],[41,35]],d);R(40,23,6,6,crypt?'#d9b98a':'#d1e7ea');R(50,23,6,6,crypt?'#d9b98a':'#d1e7ea');R(42,24,2,2,d);R(52,24,2,2,d);
 for(const side of [-1,1]){const sway=Math.round(Math.sin(t+side)*3);L([48+side*5,20],[48+side*10,10+sway],2,d);L([48+side*10,10+sway],[48+side*17,5+sway],1,hi);R(48+side*17-1,4+sway,3,2,accent)}
 if(attack){for(let j=0;j<8;j++){const a=t+j*Math.PI/4,x=Math.round(48+Math.cos(a)*40),y=Math.round(44+Math.sin(a)*34);g.globalAlpha=.45+.3*(j%2);R(x,y,3,3,accent);R(x+1,y,1,3,hi)}g.globalAlpha=1}
 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticShellArt(sprite,frame=0,attack=false,e=null){
 if(e)creatureAppearance(e);
 const variant=e?(e.appearanceSeed>>>23)%3:0;
 const phase=((frame%12)+12)%12,key='shell-real/'+sprite+'/'+Number(attack)+'/'+variant+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,crab=sprite==='sluice-crab',salt=sprite==='salt-crawler',d='#1c2328';
 const shell=crab?'#627e77':salt?'#9d9c85':'#8d5e40',hi=crab?'#a5c6b4':salt?'#ded8b9':'#cb9565',shade=crab?'#354f50':salt?'#5b6259':'#543c33';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(a,b,w,v)=>{g.strokeStyle=v;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()};
 for(const side of [-1,1])for(let i=0;i<4;i++){
 const q=t+Math.PI*((i+(side===1?1:0))%2),swing=Math.round(Math.sin(q)*5),lift=Math.round(Math.max(0,Math.cos(q))*3);
 const a=[48+side*(crab?19:12),33+i*8],b=[48+side*(28+i%2*4),25+i*12+swing],z=[48+side*(39-i%2*3),33+i*13+swing-lift];
 for(const [u,v,w] of [[a,b,5],[b,z,3]]){L(u,v,w+2,d);L(u,v,w,shell);L([u[0],u[1]-1],[v[0],v[1]-1],1,hi)}R(b[0]-1,b[1]-1,3,3,shade);
 }
 if(crab){
 P([[15,36],[23,25],[37,20],[59,20],[73,25],[81,36],[78,56],[65,68],[31,68],[18,56]],d);
 P([[19,37],[26,28],[38,24],[58,24],[70,28],[77,37],[74,54],[63,64],[33,64],[22,54]],shell);
 P([[25,34],[38,27],[58,27],[71,34],[65,38],[31,38]],hi);
 for(let i=0;i<7;i++){R(27+i*6,44+i%2*4,3,2,shade);R(28+i*6,43+i%2*4,2,1,hi)}
 for(const side of [-1,1]){g.save();g.translate(48,0);g.scale(side,1);const swing=Math.round(Math.sin(t+side)*3),open=attack?7:3+Math.round(Math.sin(t+side)*2),y=12+swing;
 L([20,35],[29,25+swing],10,d);L([20,35],[29,25+swing],6,shell);
 P([[21,y+4],[27,y],[35,y+3],[40,y+13],[35,y+21],[24,y+19],[19,y+12]],d);
 P([[24,y+5],[28,y+3],[33,y+6],[36,y+13],[32,y+17],[25,y+16]],shell);R(26,y+5,6,2,hi);
 P([[23,y+7],[17-open,y-3],[20-open,y-7],[27,y+1]],d);P([[33,y+5],[38+open,y-5],[41+open,y],[37,y+12]],d);
 L([23,y+4],[20-open,y-3],2,hi);L([35,y+5],[38+open,y],2,hi);g.restore()}
 for(const x of [35,61]){L([x,31],[x,17],4,d);R(x-2,15,5,5,d);R(x-1,16,3,2,'#eac17a')}
 R(40,53,16,3,d);
 }else{
 // Mite: rounded corroded carapace; salt crawler: overlapping crystalline plates.
 P([[35,24],[61,24],[71,38],[72,57],[64,74],[48,83],[32,74],[24,57],[25,38]],d);
 P([[38,27],[58,27],[67,39],[68,55],[60,71],[48,79],[36,71],[28,55],[29,39]],shell);
 if(salt){for(let i=0;i<5;i++){const y=30+i*9,w=26-Math.abs(i-2)*3;P([[48-w/2,y],[48,y-4],[48+w/2,y],[48+w/2-2,y+7],[48,y+10],[48-w/2+2,y+7]],shade);P([[48-w/2+2,y],[48,y-2],[48+w/2-2,y],[48,y+5]],hi);P([[48-6,y],[48,y-9],[48+6,y]],'#e5ddc5')}}
 else{P([[35,37],[47,29],[60,33],[65,47],[56,65],[39,68],[31,56]],hi);for(let i=0;i<12;i++){const x=35+(i*7)%28,y=35+(i*11)%34;R(x,y,4,3,shade);R(x,y,2,1,'#b16e42')}}
 P([[35,13],[61,13],[65,24],[58,34],[38,34],[31,24]],d);P([[38,16],[58,16],[61,24],[56,30],[40,30],[35,24]],shell);
 for(const x of [39,45,51,57]){R(x,19,3,3,d);R(x+1,19,1,1,'#efb96b')}
 for(const side of [-1,1]){g.save();g.translate(48,0);g.scale(side,1);const open=attack?7:2;P([[3,16],[8,7],[14+open,5],[12+open,13],[7,20]],d);P([[5,16],[9,9],[12+open,8],[8,16]],hi);g.restore()}
 }
 // Carapace spurs and a broken mineral band follow the shell, clear of the jaws.
 for(const side of [-1,1]){
  const x=48+side*(crab?26:16);
  if(variant===1){
   P([[x,40],[x+side*13,31],[x+side*6,50],[x,54]],d);
   P([[x,43],[x+side*9,36],[x+side*4,48]],hi);
  }
  if(variant===2)for(let i=0;i<3;i++)R(46+side*(4+i*5),43-i*3,5,6,i===1?hi:shade);
 }
 return retainArt(customEnemyArt,key,c,96);
}
function realisticPredatorArt(sprite,frame=0,attack=false,e=null){
 if(e)creatureAppearance(e);
 const variant=e?(e.appearanceSeed>>>23)%3:0;
 const phase=((frame%12)+12)%12,key='predator-real/'+sprite+'/'+Number(attack)+'/'+variant+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,ember=sprite==='ember-salamander',rope=sprite==='rope-stalker',d='#1b2025';
 const skin=ember?'#98543a':rope?'#746a51':'#655c59',hi=ember?'#e4a05e':rope?'#b2a27d':'#a89b8b',shade=ember?'#553135':'#413c3d';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(Math.round(x),Math.round(y),w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(Math.round(x),Math.round(y)):g.moveTo(Math.round(x),Math.round(y)));g.closePath();g.fill()};
 const L=(a,b,w,v)=>{g.strokeStyle=v;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()};
 const bob=attack?2:Math.round(Math.cos(t*2)*2),bodyY=ember?48:37;
 g.save();g.translate(0,bob);
 // Tail has separate joints and a traveling wave.
 const tail=[[27,bodyY+4],[17,bodyY+1],[9,bodyY-3+Math.sin(t)*4],[4,bodyY-11+Math.sin(t-.8)*7]];
 if(ember){tail[2]=[9,bodyY+5+Math.sin(t)*4];tail[3]=[3,bodyY+10+Math.sin(t-.8)*5]}
 for(let i=0;i<3;i++){L(tail[i],tail[i+1],10-i*2,d);L(tail[i],tail[i+1],7-i*2,skin)}
 // Four independent jointed legs; long stalker limbs, low salamander stance.
 for(let i=0;i<4;i++){const x=i<2?28:65,side=i%2?1:-1,q=t+Math.PI*((i+(i>=2?1:0))%2),swing=Math.round(Math.sin(q)*(rope?8:5)),lift=Math.round(Math.max(0,Math.cos(q))*5),a=[x+side*3,bodyY+10],k=[x+swing+(ember?side*7:side*2),ember?66:60],foot=[x+swing+side*5,78-lift];L(a,k,10,d);L(a,k,6,side===1?skin:shade);L(k,foot,7,d);L(k,foot,4,hi);R(foot[0]-4,foot[1],10,4,d);for(let j=0;j<3;j++)R(foot[0]+j*2,foot[1]+2,1,2,hi)}
 const y=bodyY;
 P([[19,y],[28,y-10],[44,y-12],[59,y-9],[70,y-15],[77,y-5],[75,y+13],[60,y+19],[31,y+17],[20,y+10]],d);
 P([[23,y],[30,y-7],[44,y-9],[59,y-6],[68,y-11],[73,y-4],[71,y+11],[59,y+15],[32,y+13],[24,y+8]],skin);
 P([[27,y-3],[33,y-7],[46,y-7],[58,y-4],[66,y-8],[64,y],[44,y+2],[30,y+4]],hi);
 P([[27,y+8],[40,y+10],[58,y+8],[70,y+4],[65,y+12],[58,y+15],[32,y+13]],shade);
 for(let i=0;i<9;i++){const x=29+i*4,yy=y-3+i%3*4;R(x,yy,2,1,shade);R(x,yy-1,2,1,hi)}
 if(ember){for(let i=0;i<7;i++){const x=27+i*6;P([[x,y-6],[x+3,y-17-i%2*3],[x+6,y-6]],d);P([[x+1,y-6],[x+3,y-13-i%2*3],[x+5,y-6]],'#e5a050')}for(let i=0;i<5;i++)R(31+i*7,y+6,3,2,'#e6a461')}
 else if(rope){for(let i=0;i<5;i++){const x=28+i*7;L([x,y-8],[x+4,y+12],3,shade);L([x+1,y-8],[x+5,y+10],1,hi)}}
 else{for(let i=0;i<6;i++)P([[27+i*5,y-7],[30+i*5,y-11],[34+i*5,y-6]],shade)}
 if(variant===1)for(const x of [30,43,56])P([[x,y-6],[x+7,y-6],[x+5,y+10]],shade);
 if(variant===2){
  L(tail[2],tail[3],6,hi);
  for(const x of [33,46,59]){R(x,y,6,5,shade);R(x+1,y+1,4,3,hi)}
 }
 const hx=attack?4:0,hy=ember?y-2:y-8;
 g.save();g.translate(hx,hy);
 if(!ember){P([[64,-3],[64,-19],[72,-11],[77,-20],[81,-5]],d);P([[67,-5],[67,-13],[72,-7],[77,-14],[78,-4]],skin)}
 P([[62,-4],[73,-8],[83,-4],[91,2],[92,9],[85,15],[72,14],[63,9]],d);
 P([[65,-3],[73,-5],[82,-1],[88,3],[89,8],[83,11],[73,11],[66,7]],skin);
 R(77,0,4,3,ember?'#ffe4a0':'#efb96b');R(78,0,1,2,d);R(87,5,4,3,d);
 const jaw=attack?8:1;P([[73,9],[89,9],[91,11+jaw],[84,15+jaw],[74,14]],d);P([[75,12],[87,12+jaw],[84,14+jaw],[76,13]],hi);for(let i=0;i<3;i++)R(79+i*4,10,1,attack?4:2,'#dfd2b3');
 g.restore();g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticOozeArt(sprite,frame=0,attack=false,e=null){
 if(e)creatureAppearance(e);
 const variant=e?(e.appearanceSeed>>>23)%3:0;
 const phase=((frame%12)+12)%12,key='ooze-real/'+sprite+'/'+Number(attack)+'/'+variant+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#1c202d',ink='#414659',hi='#8e8eaf',shine='#c9c5df';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(Math.round(x),Math.round(y),w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(Math.round(x),Math.round(y)):g.moveTo(Math.round(x),Math.round(y)));g.closePath();g.fill()};
 const rise=attack?14:Math.round(Math.sin(t)*6),spread=attack?-4:Math.round(Math.cos(t)*5),wave=Math.round(Math.sin(t)*4);
 P([[5-spread,76],[11,64],[20,59],[24,43-rise],[35,31-rise],[48,25-rise],[60,33-rise],[71,48-rise],[78,60],[88+spread,67],[92+spread,79],[75,87],[22,87]],d);
 P([[9-spread,76],[15,67],[23,62],[28,44-rise],[37,35-rise],[48,29-rise],[58,37-rise],[68,50-rise],[75,64],[85+spread,70],[87+spread,78],[73,83],[23,83]],ink);
 P([[28,47-rise],[38,35-rise],[48,32-rise],[59,40-rise],[65,55-rise],[51,47-rise],[40,43-rise]],hi);
 P([[17,72],[27,64],[38,68+wave],[50,63],[62,71-wave],[77,68],[83,76],[70,81],[25,81]],'#60637d');
 for(let i=0;i<10;i++){const x=23+(i*13)%52,y=55+(i*7+phase*2)%21;R(x,y,3+i%2,3,d);R(x+1,y,2,1,hi)}
 if(variant===1)for(const x of [32,59]){
  P([[x-7,42-rise],[x-2,18-rise],[x+8,38-rise]],d);
  P([[x-4,39-rise],[x-1,25-rise],[x+5,37-rise]],hi);
 }
 if(variant===2)for(const x of [31,47,63]){
  const y=68+Math.round(Math.sin(t+x)*4);
  R(x-5,y-5,10,10,d);R(x-3,y-3,6,6,hi);R(x-2,y-3,3,2,shine);
 }
 R(36,41-rise,7,5,d);R(53,42-rise,7,5,d);R(38,42-rise,3,2,shine);R(55,43-rise,3,2,shine);
 P([[39,53-rise],[57,53-rise],[54,attack?67-rise:58-rise],[43,attack?65-rise:58-rise]],d);
 if(attack){P([[63,54-rise],[77,40-rise],[86,43-rise],[90,55-rise],[83,64-rise],[75,57-rise]],d);P([[65,55-rise],[77,44-rise],[83,46-rise],[85,54-rise],[81,59-rise],[75,53-rise]],hi);for(let i=0;i<4;i++)R(72+i*5,30-rise+(i*7+phase)%12,3,3,hi)}
 else for(let i=0;i<3;i++){const x=15+i*31,y=83+Math.round(Math.sin(t+i)*3);R(x,y,6,2,ink)}
 return retainArt(customEnemyArt,key,c,96);
}
function newSpeciesArt(sprite,frame,e=null){
 if(['rope-stalker','ember-salamander','ash-jackal'].includes(sprite))return realisticPredatorArt(sprite,frame,false,e);
 if(sprite==='ink-ooze')return realisticOozeArt(sprite,frame,false,e);
 if(['rust-mite','sluice-crab','salt-crawler'].includes(sprite))return realisticShellArt(sprite,frame,false,e);
 if(['prism-moth','crypt-moth'].includes(sprite))return realisticMothArt(sprite,frame,false,e);
 if(['ticket-automaton','resonance-automaton'].includes(sprite))return realisticAutomatonArt(sprite,frame,false,e);
 if(['copper-golem','judgment-golem'].includes(sprite))return realisticGolemArt(sprite,frame,false,e);
 if(['signal-drone','beacon-drone'].includes(sprite))return realisticDroneArt(sprite,frame,false,e);
 if(['mire-toad','blackwater-toad','rail-hound'].includes(sprite))return realisticBeastArt(sprite,frame,false,e);
 const index=newSpecies.findIndex(p=>p[1]===sprite);if(index<0)return null;
 const phase=frame%4,key='new-species/'+sprite+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),family=speciesFamily(sprite),color=floorArchitecture[index][1],dark='#191b23',step=[0,2,0,-2][phase];
 const R=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)},P=(pts,col)=>{g.fillStyle=col;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const accent=['#d4a56b','#b2d18a','#d9bc80','#9ce7ed','#c9a8e0','#e6a377','#a9d6c7','#d2b58f','#c8b4f4','#ffc074','#d9c19c','#f3b185','#e2d4b2','#9cddf4','#d7b8e8','#9bb7a7','#c5bfdc','#f3d499'][index],eye='#ffca76';
 if(family==='shell'){
 const crab=sprite==='sluice-crab',salt=sprite==='salt-crawler';
 for(let i=0;i<4;i++)for(const sign of [-1,1]){g.save();g.translate(32,0);g.scale(sign,1);const y=25+i*6;P([[10,y],[21,y-7+(i%2?step:-step)],[30,y+6],[27,y+10],[20,y+1],[9,y+4]],dark);P([[12,y],[21,y-4],[27,y+6],[20,y],[11,y+2]],color);g.restore()}
 P([[18,18],[46,18],[51,30],[45,48],[32,55],[19,48],[13,30]],dark);P([[21,21],[43,21],[46,31],[42,45],[32,50],[22,45],[18,31]],color);
 for(let i=0;i<5;i++){R(23,24+i*5,7,2,accent);R(34,24+i*5,7,1,accent)}R(31,22,2,27,dark);
 R(23,12,18,11,dark);R(26,14,12,7,color);R(27,16,3,2,eye);R(34,16,3,2,eye);
 if(crab)for(const x of [2,47]){P([[x,9],[x+12,9],[x+15,21],[x+9,28],[x,22]],dark);R(x+3,12,9,9,color);R(x+6,9,3,8,dark)}
 if(salt)for(let i=0;i<5;i++)P([[20+i*5,24],[23+i*5,14-i%2*4],[26+i*5,24]],accent);
 if(!crab&&!salt){R(27,8,2,7,accent);R(35,8,2,7,accent);R(24,33,5,3,'#a85c39')}
 }else if(family==='machine'){
 const drone=sprite.includes('drone'),golem=sprite.includes('golem');
 if(drone){P([[7,25],[17,14],[47,14],[57,25],[52,39],[40,45],[24,45],[12,39]],dark);P([[11,25],[19,18],[45,18],[53,25],[48,37],[38,41],[26,41],[16,37]],color);R(20,23,24,8,dark);R(23,25,18,4,accent);for(const x of [3,49]){R(x,29,12,10,dark);R(x+2,31,8,6,color);R(x+4,39,4,5+step,accent)}R(28,43,8,4,accent);if(index===13){R(30,6,4,9,color);R(27,3,10,4,accent)}else{R(19,10,2,7,accent);R(43,10,2,7,accent)}}
 else{for(const x of [19,36]){R(x,43,10,14+(x===19?step:-step),dark);R(x+2,44,6,11+(x===19?step:-step),color);R(x-2,55+(x===19?step:-step),13,4,dark)}
 P([[17,20],[47,20],[54,40],[43,47],[21,47],[10,40]],dark);R(19,23,26,19,color);R(21,24,22,3,accent);R(26,30,12,10,dark);R(30,33,4,4,accent);R(21,6,22,15,dark);R(24,8,16,11,color);R(26,12,12,3,accent);
 for(const x of [golem?4:9,golem?48:43]){R(x,22,golem?12:10,22,dark);R(x+2,24,golem?8:6,14,color);R(x+2,40,golem?8:6,4,accent)}
 if(golem){R(18,18,28,4,accent);if(index===14){R(30,25,4,15,accent);R(24,29,16,3,accent)}else for(let i=0;i<4;i++)R(20+i*6,27,2,9,'#79563c')}
 else if(index===10){R(27,29,10,12,'#d6c5a3');R(29,32,6,1,dark);R(29,35,5,1,dark)}else{for(let i=0;i<4;i++)R(25+i*4,26,2,15,accent)}}
 }else if(family==='wing'){
 for(const sign of [-1,1]){g.save();g.translate(32,0);g.scale(sign,1);P([[2,24],[14,8+step],[30,5+step],[31,29],[22,35],[27,48],[15,54],[6,41]],dark);P([[5,24],[16,12+step],[27,9+step],[28,27],[19,34],[23,46],[15,49],[9,39]],color);P([[9,24],[16,15+step],[24,23],[17,32]],accent);R(13,22,5,5,dark);R(15,23,2,2,eye);P([[12,39],[19,35],[20,45],[15,47]],accent);g.restore()}
 P([[26,17],[38,17],[42,36],[32,54],[22,36]],dark);R(28,21,8,24,color);for(let y=28;y<43;y+=4)R(28,y,8,1,accent);R(27,10,2,12,accent);R(35,10,2,12,accent);R(27,23,3,2,eye);R(34,23,3,2,eye);if(index===16){R(29,30,6,5,'#e2e2d6');R(30,31,1,2,dark);R(33,31,1,2,dark)}
 }else if(family==='beast'){
 const toad=sprite.includes('toad'),lizard=sprite.includes('salamander'),stalker=sprite.includes('stalker');
 if(toad){P([[7,37],[15,22],[24,18],[27,11],[37,11],[40,18],[49,22],[57,37],[53,51],[11,51]],dark);P([[12,37],[19,25],[28,20],[36,20],[45,25],[52,37],[47,47],[17,47]],color);for(let i=0;i<8;i++)R(17+(i*11)%31,27+(i*7)%15,3,3,accent);R(20,18,8,7,color);R(36,18,8,7,color);R(23,20,3,3,eye);R(38,20,3,3,eye);R(23,36,18,3,dark);for(const x of [8,43]){R(x,45+step,13,6,dark);R(x+2,45+step,9,3,color)}}
 else{P([[2,34],[13,25],[20,32],[40,27],[45,17],[49,8],[53,19],[57,10],[59,25],[63,36],[56,42],[43,39],[37,46],[15,48],[8,41]],dark);P([[12,34],[23,30],[40,30],[47,25],[56,29],[58,36],[42,42],[19,43]],color);P([[14,33],[25,30],[39,31],[34,34],[23,37]],accent);R(51,28,3,2,eye);R(56,35,5,3,dark);R(53,38,2,4,'#e8d9b3');for(let i=0;i<4;i++){const x=15+i*10,y=42+(i%2?step:-step);R(x,y,6,13,dark);R(x+1,y,4,10,color);R(x-1,y+10,8,3,accent)}
 if(lizard)for(let i=0;i<7;i++)P([[12+i*5,31],[15+i*5,22-i%2*3],[18+i*5,31]],accent);
 if(stalker){R(20,33,3,13,accent);R(37,32,3,13,accent);R(44,25,3,12,accent)}
 if(index===2){R(22,33,18,4,'#58646a');R(25,33,3,3,accent);R(35,33,3,3,accent)}
 if(index===11)for(let i=0;i<5;i++)R(19+i*5,29+i%2,2,5,'#c07b52')}
 }else{
 const y=step;P([[4,47],[12,30+y],[20,30+y],[23,16+y],[35,10+y],[44,20+y],[46,32],[56,36],[61,48],[53,55],[11,55]],dark);P([[9,47],[16,34+y],[23,34+y],[27,20+y],[35,15+y],[40,24+y],[43,36],[53,39],[56,48],[49,51],[15,51]],color);for(let i=0;i<6;i++)R(16+(i*7)%34,35+(i*5)%13,3,2,accent);R(29,26+y,5,4,dark);R(37,27+y,4,4,dark);R(30,26+y,2,2,eye);R(38,27+y,2,2,eye);R(25,39,16,4,dark);
 }
 return retainArt(customEnemyArt,key,c,96);
}
for(let i=0;i<floorMobs.length;i++)floorMobs[i].push(extraFloorMobs[i],newSpecies[i]);
function populateWorksites(){
 if(state.chapter!=='mine'||state.worksiteFloor===state.floor)return;
 state.worksiteFloor=state.floor;state.worksites=[];
 if(state.floor<2)return;
 const start=state.hall?{x:state.hall.returnX,y:state.hall.returnY}:state,queue=[[start.x,start.y]],seenKeys=new Set([start.y*W+start.x]),spots=[],blocked=new Set([...entities,...(state.scenery||[]),...(state.discoveries||[]),state.relay,state.npc,state.wildAnimal,...(state.sanctuaries||[]).map(q=>q.door)].filter(Boolean).map(p=>p.y*W+p.x));
 for(let i=0;i<queue.length;i++){const [x,y]=queue[i];if(tile(x,y)===1&&!inArena(x,y)&&!sanctuaryAt(x,y)&&!blocked.has(y*W+x)&&Math.hypot(x-start.x,y-start.y)>8)spots.push({x,y});for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=y+dy,k=b*W+a;if(a<0||a>=W||b<0||b>=H||seenKeys.has(k)||solid(a,b)||tile(a,b)!==1||sanctuaryAt(a,b))continue;seenKeys.add(k);queue.push([a,b])}}
 const rand=rng(state.floor*91991),count=state.floor===2?8:6;
 for(let i=0;i<count&&spots.length;i++){const p=spots.splice(Math.floor(rand()*spots.length),1)[0];const site={...p,kind:state.floor===2?'grub':'craft',claimed:false,...(state.floor===2?{campType:i%4}:{})};state.worksites.push(site);
 if(site.kind==='grub'){let living=entities.filter(e=>e.alive&&e.sprite==='flood-grub').length;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=p.x+dx,y=p.y+dy;if(living>=500||tile(x,y)!==1||solid(x,y)||sanctuaryAt(x,y)||blocked.has(y*W+x))continue;const e=floorEnemy(2,0,x,y);e.passiveGrub=true;e.community=true;e.den={x,y};e.communityHome={x:p.x,y:p.y};entities.push(e);blocked.add(y*W+x);living++}}
 }
 classifyGrubs();
}
const craftRecipes=[{id:'tonic',label:'Health potion',cost:{scrap:1,wire:1}},{id:'torch',label:'Torch',cost:{scrap:1,fuel:1}},{id:'bike',label:'Goblin motorbike',cost:{scrap:5,rubber:3,wire:2,fuel:2}},{id:'repair',label:'Repair motorbike',cost:{scrap:2,wire:1}},
 {id:'field-kit',label:'Field repair kit',floor:3,cost:{scrap:3,wire:2}},
 {id:'trauma-kit',label:'Trauma kit',floor:4,cost:{tonic:2,food:1,rubber:1}},
 {id:'mana-cell',label:'Condensed mana cell',floor:4,cost:{shard:2,wire:1,fuel:1}},
 {id:'rail-hammer-2',label:'Forged rail hammer (Rank 2)',floor:4,gear:true,cost:{scrap:7,wire:3,fuel:2}},
 {id:'raincoat-3',label:'Reinforced raincoat (Rank 3)',floor:6,gear:true,cost:{scrap:6,rubber:5,wire:2}},
 {id:'storm-glass-3',label:'Stormglass pendant (Rank 3)',floor:8,gear:true,cost:{shard:5,wire:4,scrap:3}},
 {id:'echo-mail-3',label:'Echo mail (Rank 3)',floor:6,gear:true,cost:{'silk-fiber':3,'tempered-alloy':2,scrap:5}},
 {id:'relay-maul-4',label:'Relay maul (Rank 4)',floor:10,gear:true,cost:{'tempered-alloy':4,'venom-crystal':2,wire:3}},
 {id:'cinder-seal-4',label:'Cinder seal (Rank 4)',floor:10,gear:true,cost:{'echo-dust':4,'venom-crystal':2,shard:3}},
 {id:'mirror-ward-5',label:'Mirror ward (Rank 5)',floor:13,gear:true,cost:{'brine-pearl':4,'echo-dust':3,shard:5}}
];
const craftingProfessions=['Blacksmithing','Alchemy','Engineering'];
const craftingThresholds=[0,10,25,50,90];
function recipeProfession(r){return r.gear?'Blacksmithing':['tonic','trauma-kit','mana-cell'].includes(r.id)?'Alchemy':'Engineering'}
function craftingLevel(xp){return craftingThresholds.filter(n=>n<=Math.max(0,Number(xp)||0)).length}
function craftingCost(r,xp=state.craftingXP?.[recipeProfession(r)]||0){
 const level=craftingLevel(xp),cost={...r.cost};
 const eligible=['scrap','wire','rubber','fuel'].filter(k=>cost[k]>=2).sort((a,b)=>cost[b]-cost[a]);
 if(level>=3&&eligible.length)cost[eligible[0]]--;
 if(level>=5&&eligible.length>1)cost[eligible[1]]--;
 return cost;
}
function craftingGain(r){return r.gear?5:r.id==='bike'?4:['trauma-kit','mana-cell','field-kit'].includes(r.id)?3:2}
function recordCraft(r){
 if(window.DCKNet?.inRoom)return;
 const p=recipeProfession(r),xp=state.craftingXP??={},before=craftingLevel(xp[p]);
 xp[p]=(Number(xp[p])||0)+craftingGain(r);
 const after=craftingLevel(xp[p]);if(after>before){feed(p+' reached mastery '+after);notify(p+' · Level '+after)}
}
function craftingMasteryPanel(){
 return '<section class="campaign-task"><b>Crafting professions</b><p>Train all three independently. Level 3 saves one common component; level 5 saves a second when available. Solo progression.</p>'+craftingProfessions.map(p=>{
 const xp=state.craftingXP?.[p]||0,level=craftingLevel(xp),next=craftingThresholds[level];
 return '<div><b>'+p+' · Level '+level+'/5</b><small> · '+(next===undefined?'Mastered':xp+'/'+next+' XP')+'</small>'+(next===undefined?'':'<progress aria-label="'+p+' experience" value="'+xp+'" max="'+next+'"></progress>')+'</div>';
 }).join('')+'</section>';
}
function actualCraftCost(r){return window.DCKNet?.inRoom?{...r.cost}:craftingCost(r)}
function craftUnavailable(r){
 return state.floor<(r.floor||3)||!!(r.gear&&!rewardCatalog.some(b=>r.id.startsWith(b.id+'-')&&b.slot))||
 (['field-kit','trauma-kit','mana-cell'].includes(r.id)||r.gear)&&!!window.DCKNet?.inRoom||
 Object.entries(actualCraftCost(r)).some(([k,v])=>quantity(k)<v)||(r.id==='bike'&&state.bike?.durability>0)||(r.id==='repair'&&(!state.bike||state.bike.durability>=100));
}
function useFieldKit(item){
 if(state.dead||bossFight||state.chapter!=='mine'||window.DCKNet?.inRoom||item.qty<1)return false;
 const slots=['weapon','armor','charm'].filter(k=>state.equipment?.[k]&&equippedCondition(k)<100);
 if(!slots.length){notify('No equipped gear needs repairs.');return false}
 showModal('<h2>Field repair kit</h2><p>Restore up to 30 condition to one equipped item.</p>'+slots.map(k=>button('fieldRepair'+k,k+' · '+equippedCondition(k)+'% → '+Math.min(100,equippedCondition(k)+30)+'%')).join('')+button('fieldRepairCancel','Cancel'));
 slots.forEach(k=>{ $('#fieldRepair'+k).onclick=()=>{
 if(state.dead||bossFight||window.DCKNet?.inRoom||!state.inventory.includes(item)||item.qty<1||!state.equipment?.[k]||equippedCondition(k)>=100)return;
 const id=state.equipment[k],value=Math.min(100,equippedCondition(k)+30);(state.gearCondition??={})[id]={id,value};item.qty--;persistCampaign();render();closeModal();notify('Equipment repaired to '+value+'%');
 }});
 $('#fieldRepairCancel').onclick=closeModal;return true;
}
function craftAt(site,id){
 if(state.chapter!=='mine'||state.floor<3||state.dead||bossFight||!site||site.kind!=='craft'||!state.worksites?.includes(site)||!near(site,1.65)||partyGuest())return false;
 const recipe=craftRecipes.find(r=>r.id===id);if(!recipe||craftUnavailable(recipe))return false;
 for(const [k,v] of Object.entries(actualCraftCost(recipe)))state.inventory.find(i=>i.id===k).qty-=v;
 if(id==='bike')state.bike={durability:100,mounted:false};else if(id==='repair')state.bike.durability=100;else if(recipe.gear)recoverRankedGear(id,1);else giveItem(id,1);
 recordCraft(recipe);persistCampaign();return true;
}
const grubCampTypes=[{name:'Reed Nest',reward:{scrap:3,rubber:2,wire:2,fuel:1,food:2},trade:'wire'},{name:'Mud Market',reward:{scrap:5,wire:2,food:2},trade:'rubber'},{name:'Glow Nursery',reward:{food:4,torch:2,tonic:1},trade:'scrap'},{name:'Salvage Burrow',reward:{scrap:4,wire:3,fuel:2},trade:'fuel'}];
function grubCampProfile(site){return grubCampTypes[(site.campType||0)%grubCampTypes.length]||grubCampTypes[0]}
function grubCampValid(site){return state.floor===2&&state.chapter==='mine'&&!state.hall&&!state.dead&&!bossFight&&!partyGuest()&&state.worksites?.includes(site)&&site.kind==='grub'&&near(site,1.65)}
function grubCampThreat(site){return entities.some(e=>e.alive&&e.type==='enemy'&&!e.passiveGrub&&!e.boss&&Math.hypot(e.x-site.x,e.y-site.y)<=3)}
function grubCampAction(site,action){
 if(!grubCampValid(site)||grubCampThreat(site))return false;
 const profile=grubCampProfile(site);
 if(action==='claim'&&!site.claimed){site.claimed=true;for(const [id,n] of Object.entries(profile.reward))giveItem(id,n)}
 else if(action==='trade'&&!site.traded&&quantity('food')>=2){state.inventory.find(i=>i.id==='food').qty-=2;giveItem(profile.trade,3);site.traded=true}
 else if(action==='donate'&&!site.donated&&quantity('tonic')>=1){state.inventory.find(i=>i.id==='tonic').qty--;site.donated=true;giveItem('scrap',2);giveItem('wire',1);const residents=entities.filter(e=>e.alive&&e.community&&e.passiveGrub&&Math.hypot(e.x-site.x,e.y-site.y)<=5);for(const e of residents)e.hp=Math.min(e.max,e.hp+5)}
 else return false;
 persistCampaign();return true;
}
function grubCampMenu(site){
 const p=grubCampProfile(site),danger=grubCampThreat(site);
 showModal('<small>FLOOR 2 · GRUB COMMUNITY</small><h2>'+p.name+'</h2><p>'+(danger?'The grubs retreat into their shelters. Clear nearby hostile mobs before trading.':'The grubs offer salvaged supplies in exchange for provisions. They remain peaceful toward crawlers.')+'</p>'+button('grubTake',site.claimed?'Supplies collected':'Accept community supplies',site.claimed||danger)+button('grubTrade',site.traded?'Trade completed':'Trade 2 rations for 3 '+p.trade,site.traded||danger||quantity('food')<2)+button('grubDonate',site.donated?'Nursery tended':'Donate 1 tonic · receive scrap and wire',site.donated||danger||quantity('tonic')<1)+button('workClose','Leave'));
 for(const [id,action] of [['grubTake','claim'],['grubTrade','trade'],['grubDonate','donate']])$('#'+id).onclick=()=>{if(grubCampAction(site,action)){render();grubCampMenu(site)}};
 $('#workClose').onclick=closeModal;
}
function worksiteMenu(site){
 if(partyGuest()){notify('The host handles crafting and community supplies.');return}
 if(site.kind==='grub'){grubCampMenu(site);return}
 else{showModal('<small>GOBLIN WORKSHOP</small><h2>Crafting table</h2><p>“Guaranteed to work until it stops working.” — Goblin mechanic</p>'+craftingMasteryPanel()+button('workSalvage',site.claimed?'Salvage collected':'Collect workshop salvage',site.claimed)+craftRecipes.filter(r=>state.floor>=(r.floor||3)).map(r=>button('recipe-'+r.id,r.label+' · '+recipeProfession(r)+' · '+Object.entries(actualCraftCost(r)).map(([k,v])=>v+' '+k).join(', '),craftUnavailable(r))).join('')+(state.bike?.durability>0?button('bikeMount',state.bike.mounted?'Dismount bike':'Mount bike · '+state.bike.durability+'%'):'')+button('workClose','Leave'));$('#workSalvage').onclick=()=>{if(site.claimed)return;site.claimed=true;for(const [id,n] of Object.entries({scrap:3,rubber:2,wire:1,fuel:1}))giveItem(id,n);persistCampaign();worksiteMenu(site)};for(const r of craftRecipes){const btn=$('#recipe-'+r.id);if(btn)btn.onclick=()=>{if(craftAt(site,r.id)){render();worksiteMenu(site);notify('Crafted '+r.label)}}}if($('#bikeMount'))$('#bikeMount').onclick=()=>{state.bike.mounted=!state.bike.mounted;persistCampaign();closeModal();render()}}
 $('#workClose').onclick=closeModal;
}
function rideWear(){
 const b=state.bike;if(!b?.mounted||b.durability<=0)return;
 b.durability=Math.max(0,b.durability-(Math.random()<.06?12:1));
 if(!b.durability){b.mounted=false;giveItem('scrap',2);notify('Your goblin bike fell apart.');caption('Crawler','I knew that warranty was suspicious.',true);persistCampaign()}
}
function populateFactionCamps(){
 if(state.chapter!=='mine'||state.campFloor===state.floor)return;
 state.campFloor=state.floor;state.factionCamps=[];if(state.floor<4)return;
 const blocked=[state.npc,state.relay,state.wildAnimal,...(state.rivals||[]),...(state.worksites||[]),...(state.discoveries||[]),...(state.secrets||[]),...(state.scenery||[]),...(state.sanctuaries||[]).map(q=>q.door||q)].filter(Boolean);
 const queue=[[state.x,state.y]],visited=new Set([state.x+','+state.y]),candidates=[];
 for(let i=0;i<queue.length&&i<3500;i++){
  const [x,y]=queue[i],dist=Math.abs(x-state.x)+Math.abs(y-state.y);
  if(dist>=8&&dist<=32&&tile(x,y)===1&&!sanctuaryAt(x,y)&&!inArena(x,y)&&!hazardAt(x,y)&&!blocked.some(p=>Math.hypot(p.x-x,p.y-y)<3)&&!entities.some(e=>e.alive&&Math.hypot(e.x-x,e.y-y)<3)&&[[1,0],[-1,0],[0,1],[0,-1]].every(([a,b])=>tile(x+a,y+b)===1&&!solid(x+a,y+b)))candidates.push({x,y});
  if(dist>=36)continue;
  for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+a,ny=y+b,k=nx+','+ny;if(visited.has(k)||tile(nx,ny)!==1||solid(nx,ny)||inArena(nx,ny))continue;visited.add(k);queue.push([nx,ny])}
 }
 const random=rng(state.floor*3917);
 for(const id of Object.keys(crawlerFactions)){const available=candidates.filter(p=>state.factionCamps.every(q=>Math.hypot(p.x-q.x,p.y-q.y)>=8));if(!available.length)break;const p=available[Math.floor(random()*available.length)];state.factionCamps.push({...p,id})}
}
const factionCampArt={salvage:{color:'#638c78',name:'Rhea',shirt:'#537e6b',line:'We patch people up and keep the rescue lanes open.'},night:{color:'#ad7950',name:'Voss',shirt:'#784a37',line:'We take the risks. We expect to get paid.'},lantern:{color:'#8675bc',name:'Sable',shirt:'#67568e',line:'A reliable map can save more lives than a sword.'}};
function campOwner(p){return p.owner||p.id}
function resolveCampBattle(a,b){
 if(!a||!b||factionRival(a.id)!==b.id||a.hp>0&&b.hp>0)return false;
 let changed=false;
 for(const [loser,winner] of [[a,b],[b,a]]){
  if(loser.hp>0)continue;
  const camp=(state.factionCamps||[]).find(c=>c.id===loser.id);
  if(!camp||camp.lossRecorded)continue;
  camp.lossRecorded=true;camp.owner=winner.hp>0?winner.id:camp.id;camp.contested=true;
  feed(crawlerFactions[camp.id].name+' camp lost its patrol. '+(winner.hp>0?crawlerFactions[winner.id].name+' claims the territory.':'The territory remains contested.'));changed=true;
 }
 return changed;
}
function campDefenseAvailable(p){return p.contested&&!p.defenseClaimed&&factionRecord(p.id).standing>=3}
function campDefenseClaim(p){
 if(state.chapter!=='mine'||state.dead||bossFight||partyGuest()||!state.guildTrained||!(state.factionCamps||[]).includes(p)||!near(p,1.6)||!campDefenseAvailable(p)||!p.defenseAccepted||!state.relay?.used||(campaignRecord().kills||0)-p.defenseStart<3)return false;
 p.defenseClaimed=true;p.contested=false;p.owner=p.id;state.gold+=35+state.floor;state.xp+=25+state.floor*2;
 changeFaction(p.id,'camp-defense-'+state.floor,3);recordReputation('camp-defense-'+state.floor+'-'+p.id,2,'Helped secure '+crawlerFactions[p.id].name+' camp');
 const patrol=factionPatrols().find(q=>q.id===p.id);
 if(patrol&&patrol.hp<=0){patrol.x=p.x;patrol.y=p.y;patrol.hp=patrol.max;patrol.recovered=true;patrol.aided=true;patrol.truce=60;patrol.wait=2.2}
 checkLevel();persistCampaign();return true;
}
function campDefenseMenu(p){
 if(partyGuest()||!near(p,1.6))return;
 const progress=p.defenseAccepted?Math.max(0,(campaignRecord().kills||0)-p.defenseStart):0;
 showModal('<small>'+crawlerFactions[p.id].name+'</small><h2>Secure the camp</h2><p>Activate the local field station and defeat three hostile mobs after accepting. The original crew will use the cleared supply route to retake its camp.</p><p>Control: '+crawlerFactions[campOwner(p)].name+' · '+(p.contested?'Contested':'Secure')+'</p><p>Hostiles defeated: '+Math.min(3,progress)+'/3 · Station: '+(state.relay?.used?'Online':'Offline')+'</p>'+button('campDefenseAction',p.defenseClaimed?'Reward claimed':!p.defenseAccepted?'Accept defense mission':'Reclaim camp · '+(35+state.floor)+' gold + XP',!campDefenseAvailable(p)||(p.defenseAccepted&&(progress<3||!state.relay?.used)))+button('campDefenseClose','Back'));
 $('#campDefenseAction').onclick=()=>{if(!campDefenseAvailable(p))return;if(!p.defenseAccepted){p.defenseAccepted=true;p.defenseStart=campaignRecord().kills||0;persistCampaign();campDefenseMenu(p)}else if(campDefenseClaim(p)){notify('Camp secured · reinforcements arrived');render();campDefenseMenu(p)}};
 $('#campDefenseClose').onclick=()=>factionCampTalk(p);
}
function campRaidAvailable(p){return state.chapter==='mine'&&state.floor>=4&&state.guildTrained&&p.id!=='lantern'&&!p.raidStarted&&factionRecord(p.id).standing>=3}
function startCampRaid(p){
 if(!campRaidAvailable(p)||partyGuest()||state.dead||bossFight||!near(p,1.6)||sanctuaryAt(state.x,state.y))return false;
 const spots=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:p.x+dx,y:p.y+dy})).filter(q=>tile(q.x,q.y)===1&&!solid(q.x,q.y)&&!sanctuaryAt(q.x,q.y)&&!inArena(q.x,q.y)&&!hazardAt(q.x,q.y)&&!submerged(q.x,q.y)&&!entities.some(e=>e.alive&&e.x===q.x&&e.y===q.y)&&!(q.x===state.x&&q.y===state.y));
 if(spots.length<2){notify('The raiding party needs two clear tiles. Try approaching from another side.');return false}
 const enemyFaction=factionRival(p.id),roles=['Vanguard','Ranger','Alchemist'],count=Math.min(spots.length,state.floor>=9?3:2);
 const squad=spots.slice(0,count).map((spot,i)=>{const job=roles[i],profile={...crawlerProfile(state.floor,41+i),job,name:crawlerFactions[enemyFaction].name+' '+job,shirtColor:factionCampArt[enemyFaction].shirt};const hp=Math.round((45+state.floor*8)*(i===0?1:.65));return {...spot,type:'enemy',name:profile.name,sprite:'goblin',profile,hostileCrawler:true,campRaid:p.id,hp,max:hp,atk:Math.round((6+state.floor*2)*(i===0?1:.7)),armor:i===0?2+Math.floor(state.floor/2):Math.floor(state.floor/3),xp:20+state.floor*4,alive:true,cool:0,rosterVersion:2,contents:[{id:i===0?'tonic':'gold',qty:i===0?1:5+state.floor}]}});
 p.raidStarted=true;p.raidSize=count;entities.push(...squad);closeModal();beginBoss(squad[0]);persistCampaign();return true;
}
function finishCampRaid(e){
 const p=(state.factionCamps||[]).find(c=>c.id===e.campRaid);if(!p||!p.raidStarted||p.raidWon||entities.some(v=>v.campRaid===e.campRaid&&v.alive&&v.hp>0))return false;
 p.raidWon=true;state.gold+=30+state.floor*2;changeFaction(p.id,'raid-'+state.floor,3);changeFaction(factionRival(p.id),'raid-loss-'+state.floor,-2);recordReputation('camp-raid-'+state.floor+'-'+p.id,1,'Defended '+crawlerFactions[p.id].name+' from a raider');feed('Camp raid repelled. Bonus gold and faction standing awarded.');return true;
}
function campRaidMenu(p){
 showModal('<small>FACTION DEFENSE</small><h2>Raid at the camp</h2><p>A coordinated rival squad is approaching the supply post. Defeat every raider to earn the defense reward. Defend '+crawlerFactions[p.id].name+' in turn-based combat. Victory earns '+(30+state.floor*2)+' bonus gold, +3 standing with the defenders and −2 with the attackers.</p>'+button('raidAccept','Defend the camp',!campRaidAvailable(p))+button('raidDecline','Not now'));
 $('#raidAccept').onclick=()=>startCampRaid(p);$('#raidDecline').onclick=()=>factionCampTalk(p);
}
function factionCampTalk(p){
 if(partyGuest()){notify('The host handles faction contracts.');return}
 const art=factionCampArt[p.id],standing=factionRecord(p.id).standing;
 const line=p.contested?'Our patrol fell. '+(campOwner(p)!==p.id?'Our rivals claim this camp.':'The territory is contested.')+' We need to secure a supply route.':standing<=-3?'Your record with our crew is not welcome here. The guild can still mediate.':standing>=6?'Good to see an ally. Check our contracts and quartermaster stock.':art.line;
 dialogueFrame(art.name,line,{...crawlerProfile(state.floor,Object.keys(factionCampArt).indexOf(p.id)+20),shirtColor:art.shirt},[...(campRaidAvailable(p)?[{label:'Defend against a rival raid',run:()=>campRaidMenu(p)}]:[]),...(p.contested?[{label:'Camp defense and recovery',run:()=>campDefenseMenu(p)}]:[]),{label:'Review faction contracts',run:factionBoard},{label:'Browse faction equipment',run:factionShop},{label:'Leave camp',run:closeModal}],crawlerFactions[p.id].name.toUpperCase()+' · '+factionStanding(standing));
}
function factionPatrols(){
 if(state.chapter!=='mine'||state.campFloor!==state.floor||state.floor<4)return [];
 if(state.factionPatrolFloor!==state.floor){state.factionPatrolFloor=state.floor;state.factionPatrols=(state.factionCamps||[]).map(c=>({id:c.id,x:c.x,y:c.y,hx:c.x,hy:c.y,hp:30+state.floor*4,max:30+state.floor*4,wait:0,dir:'down'}))}
 return state.factionPatrols||[];
}
function patrolCanStep(x,y,p,patrols){
 return tile(x,y)===1&&!solid(x,y)&&!sanctuaryAt(x,y)&&!inArena(x,y)&&!hazardAt(x,y)&&!submerged(x,y)&&Math.hypot(x-p.hx,y-p.hy)<=12&&!near({x,y},1)&&!patrols.some(q=>q!==p&&q.hp>0&&q.x===x&&q.y===y)&&!entities.some(e=>e.alive&&e.x===x&&e.y===y);
}
function patrolAid(p){
 if(!factionPatrols().includes(p)||p.hp<=0||p.hp>=p.max||p.aided||!near(p,1.6)||partyGuest()||quantity('tonic')<1)return false;
 const item=state.inventory.find(i=>i.id==='tonic'&&i.qty>0);if(!item)return false;
 item.qty--;p.hp=Math.min(p.max,p.hp+Math.ceil(p.max*.6));p.aided=true;p.truce=25;
 changeFaction(p.id,'aid-'+state.floor,2);recordReputation('patrol-aid-'+state.floor+'-'+p.id,2,'Treated a wounded '+crawlerFactions[p.id].name+' patrol');persistCampaign();return true;
}
function patrolRecover(p){
 if(!factionPatrols().includes(p)||p.hp>0||p.recovered||!near(p,1.6)||partyGuest())return false;
 p.recovered=true;giveItem('tonic',1);state.gold+=5+state.floor;changeFaction(p.id,'recover-'+state.floor,-1);persistCampaign();return true;
}
function patrolIntervene(p){
 if(!factionPatrols().includes(p)||p.hp<=0||partyGuest()||!near(p,1.6))return false;
 const rival=factionPatrols().find(q=>q.hp>0&&q.id===factionRival(p.id)&&Math.abs(q.x-p.x)+Math.abs(q.y-p.y)===1);
 if(!rival||p.mediated||rival.mediated||reputationRecord().score<3)return false;
 p.mediated=rival.mediated=true;p.truce=rival.truce=45;changeFaction(p.id,'mediate-'+state.floor,1);changeFaction(rival.id,'mediate-'+state.floor,1);recordReputation('patrol-mediation-'+state.floor,2,'Negotiated a temporary faction ceasefire');persistCampaign();return true;
}
function factionPatrolMenu(p){
 if(partyGuest()){notify('The host handles patrol encounters.');return}
 const rival=factionPatrols().find(q=>q.hp>0&&q.id===factionRival(p.id)&&Math.abs(q.x-p.x)+Math.abs(q.y-p.y)===1);
 showModal('<small>'+crawlerFactions[p.id].name.toUpperCase()+'</small><h2>'+(p.hp<=0?'Fallen patrol':'Patrol encounter')+'</h2><p>'+(p.hp<=0?'A supply pouch remains. Taking it will cost faction standing.':p.hp+' / '+p.max+' HP · A medical tonic can treat injuries and buy a brief respite.')+'</p>'+(p.hp<=0?button('patrolLoot',p.recovered?'Supplies recovered':'Recover tonic and '+(5+state.floor)+' gold · −1 standing',p.recovered):button('patrolHeal','Treat wounds · 1 tonic',p.aided||p.hp>=p.max||!quantity('tonic'))+button('patrolPeace','Negotiate ceasefire · reputation +3 required',!rival||p.mediated||rival?.mediated||reputationRecord().score<3))+button('patrolLeave','Leave'));
 if($('#patrolLoot'))$('#patrolLoot').onclick=()=>{if(patrolRecover(p)){closeModal();notify('Patrol supplies recovered');render()}};
 if($('#patrolHeal'))$('#patrolHeal').onclick=()=>{if(patrolAid(p)){closeModal();notify('Patrol treated · faction standing increased');render()}};
 if($('#patrolPeace'))$('#patrolPeace').onclick=()=>{if(patrolIntervene(p)){closeModal();notify('Ceasefire negotiated · 45 seconds');render()}};
 $('#patrolLeave').onclick=closeModal;
}
function factionPatrolStrike(a,b){
 if(a.hp<=0||b.hp<=0||a.truce>0||b.truce>0||factionRival(a.id)!==b.id||Math.abs(a.x-b.x)+Math.abs(a.y-b.y)!==1)return false;
 const damage=4+Math.floor(state.floor/3);a.hp=Math.max(0,a.hp-damage);b.hp=Math.max(0,b.hp-damage);return true;
}
function tickFactionPatrols(dt){
 if(state.chapter!=='mine'||state.hall||state.dead||bossFight||modalOpen()||partyGuest())return;
 const patrols=factionPatrols();for(const p of patrols)p.truce=Math.max(0,(p.truce||0)-dt);for(const p of patrols){if(p.hp<=0)continue;p.wait=(p.wait||0)-dt;if(p.wait>0)continue;p.wait=2.2;
 const rival=patrols.find(q=>q.hp>0&&q.id===factionRival(p.id)&&Math.abs(q.x-p.x)+Math.abs(q.y-p.y)===1);
 if(rival&&!p.truce&&!rival.truce){if(factionPatrolStrike(p,rival)){rival.wait=2.2;for(const v of [p,rival])if(near(v,12))particles.push({x:v.x,y:v.y,t:0,kind:'hit',text:'✦'});if(near(p,8))caption('Faction skirmish',crawlerFactions[p.id].name+' clashes with '+crawlerFactions[rival.id].name);for(const v of [p,rival])if(v.hp===0)feed(crawlerFactions[v.id].name+' patrol fell in a territorial dispute.');resolveCampBattle(p,rival);persistCampaign()}continue}
 const options=[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>({x:p.x+a,y:p.y+b})).filter(q=>patrolCanStep(q.x,q.y,p,patrols));
 const target=patrols.find(q=>!p.truce&&!q.truce&&q.hp>0&&q.id===factionRival(p.id)&&Math.hypot(q.x-p.x,q.y-p.y)<9);
 if(options.length){const q=target&&Math.random()<.7?options.sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y))[0]:options[Math.floor(Math.random()*options.length)];p.dir=q.y<p.y?'up':q.y>p.y?'down':'side';p.x=q.x;p.y=q.y}
 }
}
function drawFactionPatrols(visible){
 if(state.chapter!=='mine'||state.factionPatrolFloor!==state.floor)return;
 for(const p of state.factionPatrols||[]){if(!visible(p.x,p.y)||!seen[p.y]?.[p.x])continue;const a=factionCampArt[p.id],x=p.x*TILE,y=p.y*TILE;ctx.save();
 if(p.hp<=0){ctx.fillStyle='#51454a';ctx.fillRect(x+5,y+20,22,7);ctx.fillStyle=a.color;ctx.fillRect(x+10,y+18,9,6)}else{const profile={...crawlerProfile(state.floor,Object.keys(factionCampArt).indexOf(p.id)+30),shirtColor:a.shirt};ctx.drawImage(crawlerPose(p.dir,ambientMotion.matches?0:Math.floor(performance.now()/150)%16,profile,{}),x+4,y-5,24,32);ctx.fillStyle='#27262a';ctx.fillRect(x+3,y-9,26,3);ctx.fillStyle=a.color;ctx.fillRect(x+3,y-9,26*p.hp/p.max,3);ctx.font='9px monospace';ctx.textAlign='center';ctx.fillStyle='#dfd2b3';ctx.fillText(crawlerFactions[p.id].name+' patrol',x+16,y-13)}ctx.restore()}
}
function drawFactionCamps(visible){
 if(state.chapter!=='mine'||state.campFloor!==state.floor)return;
 for(const p of state.factionCamps||[]){if(!visible(p.x,p.y)||!seen[p.y]?.[p.x])continue;const x=p.x*TILE,y=p.y*TILE,a=factionCampArt[p.id],flag=factionCampArt[campOwner(p)];
 ctx.save();ctx.fillStyle='#252b30';ctx.fillRect(x-3,y+20,38,11);ctx.fillStyle='#9b8868';ctx.fillRect(x+2,y-12,2,37);ctx.fillStyle=flag.color;ctx.fillRect(x+4,y-12,13,16);ctx.fillStyle='#dfd2b3';ctx.fillRect(x+8,y-8,5,5);
 ctx.drawImage(crawlerPose('down',0,{...crawlerProfile(state.floor,Object.keys(factionCampArt).indexOf(p.id)+20),shirtColor:a.shirt},{}),x+8,y-3,24,32);
 ctx.fillStyle='#decda8';ctx.font='9px monospace';ctx.textAlign='center';ctx.fillText(crawlerFactions[campOwner(p)].name.toUpperCase()+(p.contested?' · CONTESTED':''),x+16,y-17);ctx.restore()}
}
function drawWorksites(visible){
 for(const p of state.worksites||[]){if(!visible(p.x,p.y)||!seen[p.y]?.[p.x])continue;const x=p.x*32,y=p.y*32;ctx.fillStyle=p.kind==='grub'?'#64734a':'#785b43';ctx.fillRect(x+3,y+9,26,20);ctx.fillStyle='#c5af79';ctx.fillRect(x+6,y+6,20,5);ctx.fillStyle='#1e2930';ctx.fillRect(x+7,y+13,7,7);ctx.fillRect(x+18,y+13,7,7);ctx.font='bold 9px monospace';ctx.fillStyle='#e8d6ac';ctx.fillText(p.kind==='grub'?grubCampProfile(p).name.toUpperCase():'WORKBENCH',x-10,y-4);if(p.kind==='grub'){ctx.fillStyle='#a1b36d';ctx.fillRect(x+3,y+22,6,5);ctx.fillRect(x+22,y+22,6,5);ctx.fillStyle='#e0c886';ctx.fillRect(x+14,y+8,3,4)}}
}
let thoughtUntil=0,thoughtNext=0,thoughtText='';
function drawBikeAndThought(px,ground,now){
 if(state.bike?.mounted&&state.bike.durability>0){ctx.fillStyle='#25272d';ctx.fillRect(px-17,ground-6,10,8);ctx.fillRect(px+7,ground-6,10,8);ctx.fillStyle='#92734e';ctx.fillRect(px-12,ground-10,24,5);ctx.fillStyle='#b3a68e';ctx.fillRect(px+7,ground-16,3,9)}
 if(!modalOpen()&&!bossFight&&now>thoughtNext){thoughtNext=now+22000+Math.random()*26000;thoughtUntil=now+4200;const lines=state.hp<state.maxHp*.35?['I need a safe room.','That hurt more than expected.']:state.bike?.mounted?['Please stay in one piece.','This thing sounds expensive.']:state.collapseLeft<=300?['Time to find those stairs.','Five minutes goes fast.']:['What was that noise?','I should check my supplies.','Somewhere down here is an exit.','I miss normal hallways.'];thoughtText=lines[Math.floor(Math.random()*lines.length)]}
 if(now<thoughtUntil){ctx.save();ctx.globalAlpha=Math.min(1,(thoughtUntil-now)/500);ctx.font='10px monospace';ctx.textAlign='center';const w=ctx.measureText(thoughtText).width+12;ctx.fillStyle='#151c26e8';ctx.fillRect(px-w/2,ground-55,w,16);ctx.fillStyle='#e7dfca';ctx.fillText(thoughtText,px,ground-44);ctx.restore()}
}
let ecologyElapsed=0;
function territoryProfile(e){
 if(e.optionalMiniboss)return {kind:'guard',radius:4,detect:.65};
 if(e.boss||e.localBoss||e.hostileCrawler||e.chief||e.campRaid||e.cityPit||e.allyCaptor||e.allyNemesis||e.courierGuard||e.courierAmbush)return {kind:'default',radius:Infinity,detect:1};
 if(e.passiveGrub)return {kind:'colony',radius:e.community?3:5,detect:0};
 const sp=e.sprite||'';
 if(/dingo|hound|jackal|hyena|spider|scorpion|stalker/.test(sp))return {kind:'hunter',radius:16,detect:1.25};
 if(/golem|automaton|drone|beetle|crab|mite|skeleton|champion/.test(sp))return {kind:'guard',radius:6,detect:.75};
 if(/rat|llama|bat|moth|toad/.test(sp))return {kind:'forager',radius:10,detect:.8};
 return {kind:'wanderer',radius:12,detect:1};
}
function territoryChase(e,hero,baseRadius){
 const p=territoryProfile(e),home=e.den;
 return !(e.lured>0)&&!e.passiveGrub&&Math.hypot(e.x-hero.x,e.y-hero.y)<baseRadius*p.detect&&(!home||Math.hypot(hero.x-home.x,hero.y-home.y)<=p.radius);
}
// Supercover sight: a diagonal corner cannot expose a crawler through two walls.
function enemyLineOfSight(from,to,blocked){
 let x=from.x,y=from.y;const dx=to.x-x,dy=to.y-y,nx=Math.abs(dx),ny=Math.abs(dy),sx=Math.sign(dx),sy=Math.sign(dy);
 let ix=0,iy=0;
 while(ix<nx||iy<ny){
  const a=(1+2*ix)*ny,b=(1+2*iy)*nx;
  if(a===b){if(blocked(x+sx,y)||blocked(x,y+sy))return false;x+=sx;y+=sy;ix++;iy++}
  else if(a<b){x+=sx;ix++}else{y+=sy;iy++}
  if(blocked(x,y))return false;
 }
 return true;
}
function runningNoiseDistances(x,y,radius,walkable){const queue=[{x,y,d:0}],distances=new Map([[x+','+y,0]]);for(let i=0;i<queue.length;i++){const p=queue[i];if(p.d>=radius)continue;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=p.x+dx,b=p.y+dy,k=a+','+b;if(distances.has(k)||!walkable(a,b))continue;distances.set(k,p.d+1);queue.push({x:a,y:b,d:p.d+1})}}return distances}
function hearRunningNoise(e,origin,distances){if(!e.alive||e.type!=='enemy'||e.boss||e.passiveGrub||e.avoid>0||e.lured>0)return false;const p=territoryProfile(e),d=distances.get(e.x+','+e.y);if(d===undefined||d>Math.round(10*p.detect)||e.den&&Math.hypot(origin.x-e.den.x,origin.y-e.den.y)>p.radius)return false;e.lastSeen={x:origin.x,y:origin.y,left:4};e.pursuit=Math.max(e.pursuit||0,4);e.pursuitDelay=Math.min(e.pursuitDelay??.2,.2);return true}
let lastRunNoiseAt=-Infinity;
function emitRunningNoise(x,y){if(state.chapter!=='mine'||state.hall||sanctuaryAt(x,y)||state.retreatGrace)return;const now=performance.now();if(now-lastRunNoiseAt<400)return;lastRunNoiseAt=now;const path=runningNoiseDistances(x,y,13,(a,b)=>!solid(a,b)&&!sanctuaryAt(a,b)&&tile(a,b)!==3);for(const e of entities)hearRunningNoise(e,{x,y},path);beep(80,.045,'triangle')}
function enemyTracking(e,hero,dt,baseRadius,blocked){
 const p=territoryProfile(e),home=e.den;
 const inTerritory=point=>!home||Math.hypot(point.x-home.x,point.y-home.y)<=p.radius;
 if(e.lured>0||e.passiveGrub||!inTerritory(hero)){delete e.lastSeen;return null}
 if(territoryChase(e,hero,baseRadius)&&enemyLineOfSight(e,hero,blocked)){
  e.lastSeen={x:hero.x,y:hero.y,left:p.kind==='hunter'?6:p.kind==='guard'?2:3};return e.lastSeen;
 }
 const trail=e.lastSeen;if(!trail)return null;
 trail.left-=dt;
 if(trail.left<=0||!inTerritory(trail)||(e.x===trail.x&&e.y===trail.y)){delete e.lastSeen;return null}
 return trail;
}
function territoryRival(a,b){
 if(!b?.alive||a===b||a.sprite===b.sprite||b.boss||b.localBoss||b.hostileCrawler)return false;
 const x=territoryProfile(a),y=territoryProfile(b);
 if(b.passiveGrub)return x.kind==='hunter';
 if(x.kind==='hunter')return y.kind==='forager'||y.kind==='wanderer'||y.kind==='hunter';
 if(x.kind==='guard')return !!a.den&&Math.hypot(b.x-a.den.x,b.y-a.den.y)<=x.radius;
 return y.kind==='hunter'||y.kind==='guard';
}
function ecologyTick(dt){
 ecologyElapsed+=dt;if(ecologyElapsed<1.5)return;ecologyElapsed=0;
 const all=entities.filter(e=>e.alive&&e.type==='enemy'&&!e.boss&&!e.localBoss&&!e.hostileCrawler),mobs=all.filter(e=>!e.passiveGrub),byTile=new Map(all.map(e=>[e.y*W+e.x,e]));
 for(const e of mobs){if(!e.alive||e.skirmish>0||Math.hypot(e.x-state.x,e.y-state.y)<3||Math.random()>.18)continue;
 const other=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>byTile.get((e.y+dy)*W+e.x+dx)).find(v=>territoryRival(e,v)&&!v.skirmish);if(!other)continue;
 if(Math.random()<.35){e.skirmish=.8;other.skirmish=.8;continue}
 e.skirmish=1.5;other.skirmish=1.5;other.hp=Math.max(0,other.hp-Math.max(1,Math.floor(e.atk*.45)-(other.armor||0)));e.hp=Math.max(0,e.hp-Math.max(1,Math.floor(other.atk*.45)-(e.armor||0)));
 for(const v of finalizeEnemyDeaths([e,other],false))v.contents??=[{id:'scrap',qty:1}];
 for(const v of [e,other])if(Math.hypot(v.x-state.x,v.y-state.y)<12)particles.push({x:v.x,y:v.y,t:0,kind:'hit',text:'✦'})
 }
}
function progressionXp(level){return Math.round(100+38*(level-1)+7*(level-1)**2)}
function guardianRewardTier(floor){return floor>=18?'Celestial':floor>=9?'Legendary':'Gold'}
function guardianBalance(floor){const rank=Math.max(1,Math.floor(floor/3));return {hp:Math.round(70+rank*55+rank*rank*9),atk:13+rank*7,armor:rank*2,xp:180+rank*110}}
function floorDifficulty(floor){
 const f=Math.max(1,Math.min(18,Math.floor(floor)||1));
 return {density:f===1?.012:.027+(f-2)*.0024,cap:f===1?110:Math.min(225,98+(f-2)*9),reinforcements:f===1?0:f<=5?1:f<=10?2:3,groupDamage:Math.min(.68,.32+f*.019)};
}
function grubHatchAllowance(living){return Math.max(0,Math.min(3,500-Math.max(0,living)))}
function speciesBalance(sprite,floor){
 if(floor===1)return {hp:1,atk:1,armor:0,xp:1};
 const p=territoryProfile({sprite});
 return p.kind==='guard'?{hp:1.15,atk:.9,armor:1,xp:1.08}:p.kind==='hunter'?{hp:.9,atk:1.1,armor:0,xp:1.08}:p.kind==='forager'?{hp:.85,atk:.9,armor:0,xp:.9}:{hp:1,atk:1,armor:0,xp:1};
}
function earlyMobStats(sprite){
 const table={'sewer-rat':{hp:23,atk:8},goblin:{hp:34,atk:11},'pack-llama':{hp:30,atk:10},beetle:{hp:27,atk:9},'rust-mite':{hp:20,atk:7}};
 return table[sprite]||{hp:24,atk:8};
}
function floorEnemy(floor,index,x,y){
 const roster=floorMobs[Math.min(floor,18)-1];
 const entry=roster[floor===1?[0,0,1,0,2,3,4][index%7]:index%roster.length];
 const [name,sprite]=entry,heavy=['bone-champion','pack-llama','goblin'].includes(sprite);
 const balance=speciesBalance(sprite,floor),early=floor===1?earlyMobStats(sprite):null,hp=early?early.hp:Math.round((18+floor*5+(heavy?12:0))*(1+Math.max(0,floor-4)*.065)*(1+Math.min(.16,.04+(floor-2)*.008))*balance.hp);
 return {type:'enemy',name,sprite,x,y,appearanceSeed:creatureAppearanceSeed(floor,index,x,y,sprite),hp,max:hp,atk:early?early.atk:Math.ceil((4+floor*2.4+(heavy?3:0))*balance.atk*(1+Math.min(.12,.025+(floor-2)*.006))),armor:floor===1?0:Math.floor(floor*.65)+(heavy?2:0)+balance.armor,xp:Math.round((5+floor*4+Math.floor(floor*floor*.18)+(heavy?4:0))*balance.xp),small:floor<=3,cool:0,alive:true,boss:false,rosterVersion:2,
 ...(sprite==='pack-llama'?{contents:[{id:'meth-cargo',qty:1},{id:'gold',qty:5}]}:newSpeciesLoot(sprite,floor).length?{contents:newSpeciesLoot(sprite,floor)}:{})};
}
function offworldHunter(floor,x,y){
 const rank=Math.max(1,Math.min(18,floor));
 const max=Math.max(260,Math.round(190+rank*34+state.maxHp*.65));
 const names=['Veyr Kallax','Orryx the Collector','Ssael of the Red Moons','Tzarek Nine-Eyes'];
 const name=names[(rank*7+x*3+y)%names.length];
 return {type:'enemy',name,sprite:'wraith',x,y,hp:max,max,atk:Math.max(28,22+rank*3),armor:Math.max(12,10+rank),xp:0,gold:0,small:false,cool:0,alive:true,boss:false,paidHunter:true,offworldSpecies:'Veyr',hunterLicense:'PAID ENTRY · OFF-WORLD',profile:{name,race:'Veyr',gender:'Unknown',job:'Off-world Bounty Hunter',temper:'hostile',gear:{armor:'xeno-plate',weapon:'phase-lance'}},appearanceSeed:creatureAppearanceSeed(floor,991,x,y,'wraith'),contents:[]};
}
function spawnEnemy(x,y,r=Math.random){
 r(); // Preserve the seeded room placement sequence used by existing campaigns.
 entities.push(floorEnemy(state.floor,entities.length,x,y));
}
// Distribute patrols by walking distance so both the approach and the far rooms see traffic.
function patrolBudget(floor,eligible){
 const p=floorDifficulty(floor);return Math.min(Math.max(0,eligible),p.cap,Math.max(8,Math.floor(eligible*p.density)));
}
function populatePatrols(upgrading=false){
 if(state.chapter!=='mine'||state.dead||state.campaignWon||state.patrolFloor===state.floor)return;
 const random=rng(19391*state.floor),key=(x,y)=>y*W+x;
 const forbidden=new Set();
 for(const p of [...entities,...(state.scenery||[]),state.npc,state.wildAnimal,state.pet,
   ...(state.sanctuaries||[]).map(q=>q.door),...(state.arena?.gates||[])]){
   if(p)forbidden.add(key(p.x,p.y));
 }
 const start=state.hall?{x:state.hall.returnX,y:state.hall.returnY}:state;
 const queue=[[start.x,start.y,0]],visited=new Set([key(start.x,start.y)]),spots=[];
 for(let i=0;i<queue.length;i++){
   const [x,y,d]=queue[i];
   if(d>=6&&Math.hypot(x-state.x,y-state.y)>=5&&!forbidden.has(key(x,y))&&
      !inArena(x,y)&&tile(x,y)===1&&(!upgrading||!seen[y]?.[x]))spots.push({x,y});
   for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
     const a=x+dx,b=y+dy,k=key(a,b);
     if(visited.has(k)||solid(a,b)||tile(a,b)!==1||sanctuaryAt(a,b)||
       state.sanctuaries?.some(q=>q.door?.x===a&&q.door.y===b))continue;
     visited.add(k);queue.push([a,b,d+1]);
   }
 }
 const existing=entities.filter(e=>e.type==='enemy'&&!e.boss).length;
 // Shrinking floors already increase density; taper the headcount on deeper floors.
 const target=state.floor===1?existing+2:patrolBudget(state.floor,spots.length+existing);
 const count=Math.min(spots.length,Math.max(0,target-existing));
 for(let i=0;i<count;i++){
   const first=Math.floor(i*spots.length/count),end=Math.floor((i+1)*spots.length/count);
   const {x,y}=spots[first+Math.floor(random()*(end-first))];
   const enemy=floorEnemy(state.floor,existing+i,x,y);
   enemy.den={x,y};if(survivalThreat(state.floor,i)&&enemy.sprite!=='flood-grub'){enemy.dread=true;enemy.name='Dread '+enemy.name;enemy.max=Math.ceil(enemy.max*1.7);enemy.hp=enemy.max;enemy.atk=Math.ceil(enemy.atk*1.4);enemy.xp=Math.ceil(enemy.xp*1.8);}
   const chief=i===Math.floor(count*.35)?'bruiser':i===Math.floor(count*.78)?'hexer':null;
   if(chief){
     enemy.chief=chief;enemy.name+=(chief==='bruiser'?' Pit Champion':' Hexcaller');
     enemy.max=Math.ceil(enemy.max*1.8);enemy.hp=enemy.max;enemy.atk=Math.ceil(enemy.atk*1.2);enemy.armor+=2;enemy.xp*=3;
   }
   entities.push(enemy);
 }
 // A paid off-world hunter is a deliberately rare, one-per-floor encounter.
 const hunterSpots=spots.filter(p=>!entities.some(e=>e.alive&&e.x===p.x&&e.y===p.y));
 if(state.floor>=4&&state.paidHunterRollFloor!==state.floor){
  state.paidHunterRollFloor=state.floor;
  if(random()<.025&&hunterSpots.length){
  const spot=hunterSpots[Math.floor(random()*hunterSpots.length)];
  const hunter=offworldHunter(state.floor,spot.x,spot.y);entities.push(hunter);
  state.paidHunterFloor=state.floor;
  notify('OFF-WORLD ENTRY · '+hunter.name+' has purchased a crawler-hunting license.');
  feed('A paid hunter from another planet has entered the dungeon. The crawler is the target.');
  ai('A licensed off-world hunter has paid to enter the show. This is not a standard dungeon creature.', 'priority');  }
 }
 state.patrolFloor=state.floor;classifyGrubs();
}
const earlyMinibosses={
 1:[{name:'Gratesnout, the Drain King',sprite:'sewer-rat',hp:42,atk:9,armor:0,chief:'bruiser',signature:'HEAVY SWING'},{name:'Scrapjaw the Tollkeeper',sprite:'goblin',hp:48,atk:10,armor:1,chief:'bruiser',signature:'CLUB SWING'}],
 2:[{name:'Muckcap the Miser',sprite:'mire-leprechaun',hp:54,atk:10,armor:1,chief:'hexer',signature:'SICKENING MIST'},{name:'Wirefin the Sluice Baron',sprite:'eel',hp:60,atk:11,armor:1,chief:'hexer',signature:'QUICK BITE'}],
 3:[{name:'Ironwhisker the Cagebreaker',sprite:'sewer-rat',hp:66,atk:12,armor:2,chief:'bruiser',signature:'LUNGING BITE'},{name:'Rivet, the Lost Foreman',sprite:'goblin',hp:74,atk:13,armor:2,chief:'bruiser',signature:'ARMOR SHATTER'}]
};
function populateOptionalMinibosses(){
 const roster=earlyMinibosses[state.floor];
 if(!roster||state.chapter!=='mine'||state.optionalBossFloor===state.floor)return;
 // Fresh generation only. Never retrofit a loaded floor or resurrect defeated bosses.
 state.optionalBossFloor=state.floor;
 const key=(x,y)=>y*W+x,dirs=[[1,0],[-1,0],[0,1],[0,-1]];
 const safe=(x,y)=>!solid(x,y)&&!sanctuaryAt(x,y)&&!state.sanctuaries?.some(q=>q.door?.x===x&&q.door.y===y);
 const start=key(state.x,state.y),queue=[{x:state.x,y:state.y,d:0}],parents=new Map([[start,null]]);
 let stairs=null;
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(tile(p.x,p.y)===3)stairs=key(p.x,p.y);
  for(const [dx,dy] of dirs){const x=p.x+dx,y=p.y+dy,k=key(x,y);if(parents.has(k)||!safe(x,y))continue;parents.set(k,key(p.x,p.y));queue.push({x,y,d:p.d+1})}
 }
 if(stairs===null)return;
 const reserved=new Set();
 // Protect a known traversable route to the stairs and a six-tile buffer.
 for(let k=stairs;k!==null;k=parents.get(k)){
  const x=k%W,y=Math.floor(k/W);
  for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++)if(Math.abs(dx)+Math.abs(dy)<=6&&x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H)reserved.add(key(x+dx,y+dy));
 }
 const protectedSites=[state.npc,state.relay,state.wildAnimal,...(state.sanctuaries||[]).map(q=>q.door),...(state.arena?.gates||[]),...(state.discoveries||[]),...(state.secrets||[]),...(state.worksites||[]),...(state.factionCamps||[]),...(state.cityServices||[])].filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));
 const occupied=new Set([...entities,...(state.scenery||[])].map(p=>key(p.x,p.y)));
 const candidates=queue.filter(p=>p.d>=22&&Math.hypot(p.x-state.x,p.y-state.y)>=16&&tile(p.x,p.y)===1&&!reserved.has(key(p.x,p.y))&&!occupied.has(key(p.x,p.y))&&!inArena(p.x,p.y)&&!protectedSites.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<10)&&dirs.every(([dx,dy])=>safe(p.x+dx,p.y+dy)&&tile(p.x+dx,p.y+dy)===1));
 const random=rng(state.floor*71891),chosen=[];
 for(const [i,t] of roster.entries()){
  const available=candidates.filter(p=>chosen.every(q=>Math.hypot(p.x-q.x,p.y-q.y)>=24));
  if(!available.length)break;
  const p=available[Math.floor(random()*available.length)];chosen.push(p);
  entities.push({type:'enemy',...t,x:p.x,y:p.y,max:t.hp,xp:40+state.floor*10,alive:true,cool:0,boss:false,localBoss:true,optionalMiniboss:true,minibossId:'F'+state.floor+'-'+i,den:{x:p.x,y:p.y},small:false,rosterVersion:2,appearanceSeed:creatureAppearanceSeed(state.floor,entities.length,p.x,p.y,t.sprite)});
 }
}
function classifyGrubs(){
 if(state.floor!==2)return;
 const grubs=entities.filter(e=>e.alive&&e.sprite==='flood-grub');
 let passive=grubs.filter(e=>e.passiveGrub).length,assigned=grubs.filter(e=>typeof e.passiveGrub==='boolean').length;
 for(const e of grubs){
  if(typeof e.passiveGrub==='boolean')continue;
  e.passiveGrub=e!==bossFight?.e&&!bossFight?.group?.includes(entities.indexOf(e))&&passive<Math.ceil((assigned+1)/2);
  assigned++;if(e.passiveGrub){passive++;e.pursuit=0;e.lured=0;}
 }
}
function grubSpawnLocations(count,random=Math.random){
 const occupied=new Set(entities.map(e=>e.y*W+e.x));
 const crawlers=[state,...Object.values(netPlayers).filter(p=>p.floor===state.floor&&!p.hall)];
 const candidates=[];
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
  if(tile(x,y)!==1||solid(x,y)||occupied.has(y*W+x)||sanctuaryAt(x,y)||inArena(x,y)||submerged(x,y))continue;
  if(crawlers.some(p=>(x-p.x)**2+(y-p.y)**2<144))continue;
  if(state.npc?.x===x&&state.npc?.y===y||state.relay?.x===x&&state.relay?.y===y||state.rivals?.some(p=>!p.gone&&p.x===x&&p.y===y))continue;
  candidates.push({x,y});
 }
 const chosen=[];
 while(candidates.length&&chosen.length<count){
  const i=Math.floor(random()*candidates.length),p=candidates[i];
  candidates[i]=candidates[candidates.length-1];candidates.pop();
  if(chosen.some(q=>(q.x-p.x)**2+(q.y-p.y)**2<36))continue;
  chosen.push(p);
 }
 return chosen;
}
function hatchGrub(parent){
 if(state.floor!==2||partyGuest()||parent?.type!=='enemy'||parent.alive||parent.hp>0||parent.corpseHatched)return false;
 parent.corpseHatched=true;
 let living=0;for(const e of entities)if(e.alive&&e.sprite==='flood-grub')living++;
 const remaining=grubHatchAllowance(living);if(remaining<=0)return false;
 const locations=grubSpawnLocations(remaining);
 for(const {x,y} of locations){
  const larva=floorEnemy(2,0,x,y);
  Object.assign(larva,{name:'Grub hatchling',hp:5,max:5,xp:2,budded:true,hatchling:true,den:{x,y}});
  entities.push(larva);
 }
 classifyGrubs();
 if(locations.length){state.grubHatches=(state.grubHatches||0)+locations.length;notify(locations.length+' grubs hatch elsewhere on the floor.');}
 return locations.length>0;
}
function marketResale(item,floor){
 if(item.id==='meth-cargo')return floor*5;
 if(item.id==='tonic')return 7;
 if(item.id.startsWith('creature-')&&Object.hasOwn(creatureCollectibles,item.id.slice(9)))return 18+Math.min(18,Math.max(1,floor))*2;
 if(item.id.startsWith('specimen-')&&Object.hasOwn(supplies,item.id))return 12+Math.min(18,Math.max(1,floor));
 if(item.slot){const rank=Math.max(1,Math.min(5,item.rank||1));return 5+rank*rank*3;}
 return Math.max(1,3+(item.rank||1)*4);
}
function reputationPriceFactor(score){return score>=8?.85:score>=3?.95:score<=-8?1.20:score<=-3?1.10:1}
function merchantTonicPrice(floor,score=0){return Math.max(8,Math.ceil((15+Math.max(0,floor-3)*2)*reputationPriceFactor(score)))}
function merchantStanding(){return state.chapter==='mine'&&state.guildTrained===true?reputationRecord().score:0}
function merchantTerms(){const score=merchantStanding(),factor=reputationPriceFactor(score);return reputationLabel(score)+' · '+(factor<1?Math.round((1-factor)*100)+'% discount':factor>1?Math.round((factor-1)*100)+'% surcharge':'Standard prices')}

const cityServices={market:{name:'Exchange market',color:'#b99b59',npc:'Merrit'},guild:{name:'Faction headquarters',color:'#8175aa',npc:'Orin'},tavern:{name:'The Last Lantern',color:'#a76c49',npc:'Jun'},supplies:{name:'Supply merchant',color:'#648f79',npc:'Tavi'},forge:{name:'Iron Lantern Forge',color:'#b66f49',npc:'Brann'},shadow:{name:'Veiled Exchange',color:'#6c6080',npc:'Vale'},pit:{name:'The Iron Pit',color:'#a34f45',npc:'Dax'}};
function isCityFloor(floor){return [3,6,9,11,13,15,17].includes(floor)}
// The floor clock supplies a predictable day/night cycle: the first ten minutes are
// protected daylight; the final five minutes are night, when city streets become dangerous.
function cityDaylight(){return state.chapter==='mine'&&isCityFloor(state.floor)&&(state.collapseLeft??900)>300}
function cityProtectionAt(x,y){return cityDaylight()&&(state.cityServices||[]).some(site=>Math.hypot(site.x-x,site.y-y)<=5)}
function purgeCityInvaders(){
 if(!cityDaylight())return 0;
 let purged=0;
 for(const e of entities){
  if(!e.alive||e.type!=='enemy'||e.boss||e.localBoss||e.hostileCrawler||e.cityProtector||e.paidHunter||e.courierGuard||e.courierAmbush)continue;
  if(!cityProtectionAt(e.x,e.y))continue;
  e.hp=0;e.alive=false;e.cityPurged=true;purged++;
 }
 if(purged&&state.cityProtectionNoticeFloor!==state.floor){state.cityProtectionNoticeFloor=state.floor;notify('CITY PROTECTORS · Invading mobs eliminated');}
 return purged;
}
function populateCityServices(){
 if(state.chapter!=='mine'||(state.cityServiceFloor===state.floor&&state.cityServiceVersion===3))return;
 if(state.cityServiceFloor!==state.floor)state.cityServices=[];state.cityServiceFloor=state.floor;state.cityServiceVersion=3;state.cityServices??=[];if(!isCityFloor(state.floor))return;
 const start=state.hall?{x:state.hall.returnX,y:state.hall.returnY}:state,queue=[[start.x,start.y]],visited=new Set([start.x+','+start.y]),spots=[];
 const blocked=[state.relay,state.npc,state.wildAnimal,...(state.factionCamps||[]),...(state.worksites||[]),...(state.discoveries||[]),...(state.secrets||[]),...(state.scenery||[]),...(state.rivals||[]),...(state.sanctuaries||[]).map(q=>q.door||q)].filter(Boolean);
 for(let i=0;i<queue.length&&i<5000;i++){const [x,y]=queue[i],dist=Math.abs(x-start.x)+Math.abs(y-start.y);
 if(dist>=5&&dist<=28&&tile(x,y)===1&&!solid(x,y)&&!sanctuaryAt(x,y)&&!inArena(x,y)&&!hazardAt(x,y)&&!submerged(x,y)&&!blocked.some(p=>Math.hypot(p.x-x,p.y-y)<2.5)&&!entities.some(e=>e.alive&&Math.hypot(e.x-x,e.y-y)<2)&&[[1,0],[-1,0],[0,1],[0,-1]].filter(([a,b])=>tile(x+a,y+b)===1&&!solid(x+a,y+b)).length>=3)spots.push({x,y});
 if(dist>=32)continue;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+a,ny=y+b,k=nx+','+ny;if(visited.has(k)||tile(nx,ny)!==1||solid(nx,ny)||inArena(nx,ny))continue;visited.add(k);queue.push([nx,ny])}}
 const random=rng(state.floor*6143);for(const id of Object.keys(cityServices)){if(state.cityServices.some(p=>p.id===id))continue;const available=spots.filter(p=>state.cityServices.every(q=>Math.hypot(p.x-q.x,p.y-q.y)>=4));if(!available.length)break;state.cityServices.push({...available[Math.floor(random()*available.length)],id})}
}
function cityDistrict(site){
 const camps=(state.factionCamps||[]).filter(c=>Math.hypot(c.x-site.x,c.y-site.y)<=16).sort((a,b)=>Math.hypot(a.x-site.x,a.y-site.y)-Math.hypot(b.x-site.x,b.y-site.y));
 return camps.length?campOwner(camps[0]):null;
}
function cityDistrictLabel(site){const id=cityDistrict(site);return id?crawlerFactions[id].name+' district':'Independent district'}
const cityResidents=[
 {name:'Edda',role:'Courier',line:'I carry messages between the shops. The corridors are never quiet.'},
 {name:'Kellan',role:'Smith’s apprentice',line:'Brann repairs what the dungeon breaks. If you can afford it.'},
 {name:'Mina',role:'Field medic',line:'Check your health before you leave the city. The roads are dangerous.'},
 {name:'Renn',role:'Cartographer',line:'The maps only cover this floor. Everything below is still a mystery.'},
 {name:'Iris',role:'Scavenger',line:'I sell what I cannot use. Merrit pays in gold.'},
 {name:'Olek',role:'Cook',line:'Jun has hot food at the Last Lantern. It is a rare luxury down here.'}
];
const hiddenSocietyPeople=[
 {name:'Lady Vaelis',faction:'The Gilded Court',role:'Estate patron',line:'You came from below? That is impossible. The broadcast always ends at Thirteen. The Court has never needed to prepare for visitors from the lower floors.'},
 {name:'Archivist Orun',faction:'The Continuity Trust',role:'Trust archivist',line:'Our records classify Floor Thirteen as the final survivable level. If you are standing here, then the records—and the people who funded them—are wrong.'},
 {name:'Merrix Vale',faction:'The Quiet House',role:'House negotiator',line:'The Quiet House has profited for generations from the certainty that no crawler reaches us. I would advise you not to repeat that fact too loudly.'}
];
function populateHiddenSociety(){
 if(state.chapter!=='mine'||state.floor<14)return;
 if(state.hiddenSocietyFloor===state.floor){
  if(state.hiddenSocietyStructures?.length)return;
  state.hiddenSocietyStructures=[];
  for(const [i,p] of (state.hiddenSocietyResidents||[]).entries()){
   const blocked=[{x:p.x-1,y:p.y-2},{x:p.x,y:p.y-2},{x:p.x+1,y:p.y-2},{x:p.x-1,y:p.y-1},{x:p.x+1,y:p.y-1}];
   state.hiddenSocietyStructures.push({id:'estate-'+state.floor+'-'+i,x:p.x-1,y:p.y-2,blocked,grounds:{x:p.x-3,y:p.y-4,w:7,h:6},faction:p.faction,style:['court','archive','quiet'][i]||'court',name:p.faction});
  }
  return;
 }
 state.hiddenSocietyFloor=state.floor;state.hiddenSocietyResidents=[];state.hiddenSocietyStructures=[];
 const candidates=[];
 for(let y=5;y<H-4;y++)for(let x=4;x<W-4;x++){
  const distance=Math.hypot(x-state.x,y-state.y);
  if(distance<8||distance>15||tile(x,y)!==1||solid(x,y)||sanctuaryAt(x,y)||inArena(x,y)||hazardAt(x,y)||submerged(x,y)||entities.some(e=>e.alive&&e.x===x&&e.y===y)||candidates.some(p=>Math.hypot(p.x-x,p.y-y)<5))continue;
  const blocked=[{x:x-1,y:y-2},{x,y:y-2},{x:x+1,y:y-2},{x:x-1,y:y-1},{x:x+1,y:y-1}];
  if(blocked.some(q=>tile(q.x,q.y)!==1||solid(q.x,q.y)||sanctuaryAt(q.x,q.y)||inArena(q.x,q.y)||hazardAt(q.x,q.y)||submerged(q.x,q.y)||entities.some(e=>e.alive&&e.x===q.x&&e.y===q.y)))continue;
  candidates.push({x,y,distance,blocked});
 }
 candidates.sort((a,b)=>a.distance-b.distance);
 for(let i=0;i<Math.min(3,candidates.length);i++){
  const spot=candidates[i],person=hiddenSocietyPeople[i],profile={...crawlerProfile(state.floor,310+i),name:person.name,job:person.role,race:'Human',shirt:'Formal coat',shirtColor:['#b69a55','#536b82','#5b4a68'][i],pants:'Tailored trousers',pantsColor:'#25222b',shoes:'Polished shoes',shoeColor:'#b69a55'};
  const estate={id:'estate-'+state.floor+'-'+i,x:spot.x-1,y:spot.y-2,blocked:spot.blocked,grounds:{x:spot.x-3,y:spot.y-4,w:7,h:6},faction:person.faction,style:['court','archive','quiet'][i],name:person.faction};
  state.hiddenSocietyStructures.push(estate);
  state.hiddenSocietyResidents.push({...spot,wait:0,dir:'down',...person,profile,estateId:estate.id});
 }
}
function drawHiddenSocietyEstates(visible){
 if(state.chapter!=='mine'||state.floor<14||state.hiddenSocietyFloor!==state.floor)return;
 for(const p of state.hiddenSocietyStructures||[]){
  const g=p.grounds||{x:p.x-2,y:p.y-2,w:7,h:5};
  for(let gy=g.y;gy<g.y+g.h;gy++)for(let gx=g.x;gx<g.x+g.w;gx++)if(visible(gx,gy)&&seen[gy]?.[gx]){
   const px=gx*TILE,py=gy*TILE,edge=gx===g.x||gy===g.y||gx===g.x+g.w-1||gy===g.y+g.h-1;
   ctx.fillStyle=edge?'#514b48':'#625b55';ctx.fillRect(px,py,TILE,TILE);
   ctx.fillStyle=edge?'#88745d':'#756b61';ctx.fillRect(px+2,py+2,TILE-4,TILE-4);
   if((gx+gy)%2===0){ctx.fillStyle='rgba(218,190,143,.16)';ctx.fillRect(px+7,py+7,3,3)}
  }
  if(!visible(p.x,p.y)||!seen[p.y]?.[p.x])continue;
  const x=p.x*TILE,y=p.y*TILE,colors=p.style==='court'?['#6b5336','#d6b66b','#ead9a7']:p.style==='archive'?['#354b60','#8299a9','#c4d0d0']:['#383344','#82718c','#b9a9c3'];
  ctx.save();
  ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(x-5,y+45,TILE*3+10,8);
  ctx.fillStyle=colors[0];ctx.fillRect(x-4,y-5,TILE*3+8,TILE*2+8);
  ctx.fillStyle=colors[1];ctx.fillRect(x-2,y-8,TILE*3+4,8);ctx.fillRect(x+3,y+2,TILE*3-6,4);
  ctx.fillStyle=colors[2];ctx.fillRect(x+5,y+10,TILE*3-10,3);
  for(let n=0;n<3;n++){ctx.fillStyle='#171b25';ctx.fillRect(x+7+n*28,y+18,12,20);ctx.fillStyle=colors[2];ctx.fillRect(x+10+n*28,y+21,3,13)}
  ctx.fillStyle=colors[1];ctx.fillRect(x+TILE+7,y+TILE+1,18,6);
  ctx.fillStyle='#17131d';ctx.fillRect(x+TILE+12,y+TILE+7,8,13);
  ctx.fillStyle=colors[2];ctx.font='7px monospace';ctx.textAlign='center';ctx.fillText(p.faction.toUpperCase(),x+TILE*1.5,y-11);
  ctx.restore();
 }
}
function hiddenSocietyPledge(p){
 if(!p||!state.hiddenSocietyResidents?.includes(p)||state.floor<14||partyGuest()||state.dead||bossFight)return false;
 const group=({ 'The Gilded Court':'lantern','The Continuity Trust':'salvage','The Quiet House':'night'})[p.faction];
 if(!group)return false;
 const pledges=state.hiddenSocietyPledges??={};
 if(pledges[group]){notify('You have already pledged support to this house.');return false}
 pledges[group]=true;
 changeFaction(group,'hidden-society-pledge-'+group,2);
 feed('Hidden society · You pledged support to '+p.faction+'. Standing with '+crawlerFactions[group].name+' increased.');
 persistCampaign();notify('Pledge recorded · '+crawlerFactions[group].name+' standing +2');return true;
}
function hiddenSocietyContract(p){
 if(!p||!state.hiddenSocietyResidents?.includes(p)||state.floor<14||partyGuest()||state.dead||bossFight)return false;
 const group=({'The Gilded Court':'lantern','The Continuity Trust':'salvage','The Quiet House':'night'})[p.faction];
 const spec=({lantern:{id:'court',label:'Prove the wardens can be outmaneuvered',field:'kills',need:3,rival:null},salvage:{id:'trust',label:'Recover records from the lower halls',field:'finds',need:2,rival:'night'},night:{id:'quiet',label:'Restore a silent signal relay',field:'relay',need:1,rival:'salvage'}})[group];
 if(!spec)return false;
 const key=state.floor+'-'+spec.id,all=state.hiddenSocietyContracts??={},entry=all[key]??={accepted:false,claimed:false};
 const record=campaignRecord(),progress=spec.field==='relay'?(state.relay?.used?1:0):(record[spec.field]||0);
 if(entry.claimed){notify('This house contract has already been claimed on this floor.');return false}
 if(!entry.accepted){
  showModal('<small>'+safeAttr(p.faction.toUpperCase())+' · PRIVATE CONTRACT</small><h2>'+safeAttr(spec.label)+'</h2><p>Complete '+spec.need+' '+(spec.field==='kills'?'hostile encounters':spec.field==='finds'?'discoveries':'signal relay activation')+' on this floor. Reward: 30 gold, 25 XP and +1 faction standing.'+(spec.rival?' The rival '+crawlerFactions[spec.rival].name+' will lose 1 standing.':'')+'</p><button class="widebtn" id="acceptEstateContract">Accept contract</button><button class="widebtn" id="leaveEstateContract">Decline</button>');
  $('#acceptEstateContract').onclick=()=>{entry.accepted=true;all[key]=entry;persistCampaign();notify('House contract accepted.');hiddenSocietyContract(p)};
  $('#leaveEstateContract').onclick=closeModal;return true;
 }
 if(progress<spec.need){
  showModal('<small>'+safeAttr(p.faction.toUpperCase())+' · CONTRACT ACTIVE</small><h2>'+safeAttr(spec.label)+'</h2><p>Progress: '+Math.min(progress,spec.need)+' / '+spec.need+'. Return when the objective is complete.</p><button class="widebtn" id="leaveEstateContract">Return</button>');
  $('#leaveEstateContract').onclick=closeModal;return true;
 }
 showModal('<small>'+safeAttr(p.faction.toUpperCase())+' · CONTRACT COMPLETE</small><h2>'+safeAttr(spec.label)+'</h2><p>Objective complete. Claim 30 gold, 25 XP and +1 faction standing.'+(spec.rival?' The rival '+crawlerFactions[spec.rival].name+' will lose 1 standing.':'')+'</p><button class="widebtn" id="claimEstateContract">Claim reward</button><button class="widebtn" id="leaveEstateContract">Later</button>');
 $('#claimEstateContract').onclick=()=>{if(entry.claimed||!entry.accepted)return;entry.claimed=true;state.gold+=30;state.xp+=25;changeFaction(group,'hidden-estate-contract-'+key,1);if(spec.rival)changeFaction(spec.rival,'hidden-estate-rival-'+key,-1);checkLevel();feed('House contract completed for '+p.faction+'.'+(spec.rival?' '+crawlerFactions[spec.rival].name+' standing fell by 1.':''));persistCampaign();notify('Contract reward claimed.');hiddenSocietyContract(p)};
 $('#leaveEstateContract').onclick=closeModal;return true;
}
function hiddenSocietyTalk(p){
 if(!p||!state.hiddenSocietyResidents?.includes(p)||state.floor<14)return;
 const group=({'The Gilded Court':'lantern','The Continuity Trust':'salvage','The Quiet House':'night'})[p.faction],pledged=!!state.hiddenSocietyPledges?.[group];
 const rival=group==='salvage'?'night':group==='night'?'salvage':null;
 const rivalStanding=rival?factionRecord(rival).standing:0;
 const reaction=rival&&rivalStanding<0?' The rival house has begun closing ranks; its people now treat your commission as proof that you chose a side.':rival&&rivalStanding>0?' The rival house is displeased, but its agents still consider you useful.':' The other houses are watching to see whether this is the start of a larger feud.';
 dialogueFrame(p.name,p.line+(state.hiddenSocietyContracts&&Object.values(state.hiddenSocietyContracts).some(q=>q.claimed)?reaction:''),p.profile,[{label:'Discuss a house contract',disabled:partyGuest(),run:()=>hiddenSocietyContract(p)},{label:'Ask about the factions',run:()=>dialogueFrame(p.faction,'The old houses divided the protected districts between them. Their contracts, estates and comforts were built on the assumption that Floor Thirteen was the end of the crawl. Each house watches the others closely; a public pledge is remembered.',p.profile,[{label:pledged?'Pledge already recorded':'Pledge your support',disabled:pledged||partyGuest(),run:()=>{if(hiddenSocietyPledge(p))hiddenSocietyTalk(p);else closeModal()}},{label:'Leave',run:closeModal}])},{label:'Leave',run:closeModal}],p.faction.toUpperCase());
}
function drawHiddenSociety(visible){
 if(state.chapter!=='mine'||state.floor<14||state.hiddenSocietyFloor!==state.floor)return;
 for(const p of state.hiddenSocietyResidents||[]){if(!visible(p.x,p.y)||!seen[p.y]?.[p.x])continue;const x=p.x*TILE,y=p.y*TILE;ctx.save();ctx.fillStyle='#c7a85e';ctx.globalAlpha=.25;ctx.fillRect(x-2,y+17,36,4);ctx.globalAlpha=1;ctx.drawImage(crawlerPose(p.dir,0,p.profile,{}),x+4,y-5,24,32);ctx.font='8px monospace';ctx.textAlign='center';ctx.lineWidth=2;ctx.strokeStyle='#17131d';ctx.fillStyle='#e5d19b';ctx.strokeText(p.name,x+16,y-9);ctx.fillText(p.name,x+16,y-9);ctx.restore()}
}
function populateCityResidents(){
 if(state.chapter!=='mine'||state.cityResidentFloor===state.floor)return;
 state.cityResidentFloor=state.floor;state.cityResidents=[];if(!isCityFloor(state.floor))return;
 for(const [i,site] of (state.cityServices||[]).slice(0,cityResidents.length).entries()){
 const spot=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:site.x+dx,y:site.y+dy})).find(q=>tile(q.x,q.y)===1&&!solid(q.x,q.y)&&!sanctuaryAt(q.x,q.y)&&!inArena(q.x,q.y)&&!hazardAt(q.x,q.y)&&!submerged(q.x,q.y)&&!entities.some(e=>e.alive&&e.x===q.x&&e.y===q.y)&&!(state.cityServices||[]).some(p=>p.x===q.x&&p.y===q.y)&&!state.cityResidents.some(p=>p.x===q.x&&p.y===q.y));
 if(spot)state.cityResidents.push({...spot,hx:site.x,hy:site.y,i,wait:i*.35,dir:'down',siteId:site.id});
 }
}
function tickCityResidents(dt){
 if(state.chapter!=='mine'||state.cityResidentFloor!==state.floor||state.hall||state.dead||bossFight||modalOpen()||partyGuest())return;
 const residents=state.cityResidents||[];
 for(const p of residents){p.wait=(p.wait||0)-dt;if(p.wait>0)continue;p.wait=2+Math.random()*3;
 const spots=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:p.x+dx,y:p.y+dy})).filter(q=>tile(q.x,q.y)===1&&!solid(q.x,q.y)&&!sanctuaryAt(q.x,q.y)&&!inArena(q.x,q.y)&&!hazardAt(q.x,q.y)&&!submerged(q.x,q.y)&&Math.hypot(q.x-p.hx,q.y-p.hy)<=4&&!near(q,1)&&!residents.some(r=>r!==p&&r.x===q.x&&r.y===q.y)&&!(state.cityServices||[]).some(r=>r.x===q.x&&r.y===q.y)&&!entities.some(e=>e.alive&&e.x===q.x&&e.y===q.y));
 if(spots.length){const q=spots[Math.floor(Math.random()*spots.length)];p.dir=q.y<p.y?'up':q.y>p.y?'down':'side';p.x=q.x;p.y=q.y}
 }
}
function cityResidentTalk(p){
 const a=cityResidents[p.i],site=(state.cityServices||[]).find(s=>s.id===p.siteId),id=site&&cityDistrict(site);
 const line=id&&factionRecord(id).standing<=-3?'The local crew has been asking about you. I would rather stay out of it.':a.line;
 dialogueFrame(a.name,line,crawlerProfile(state.floor,70+p.i),[{label:'Ask about the district',run:()=>dialogueFrame(a.name,site?cityDistrictLabel(site)+'. Control can change if the crews lose their patrols.':'We keep to the streets we know.',crawlerProfile(state.floor,70+p.i),[{label:'Leave',run:closeModal}])},{label:'Leave',run:closeModal}],a.role.toUpperCase());
}
function drawCityResidents(visible){
 if(state.chapter!=='mine'||state.cityResidentFloor!==state.floor)return;
 for(const p of state.cityResidents||[]){if(!visible(p.x,p.y)||!seen[p.y]?.[p.x])continue;const x=p.x*TILE,y=p.y*TILE;ctx.save();ctx.drawImage(crawlerPose(p.dir,0,crawlerProfile(state.floor,70+p.i),{}),x+4,y-5,24,32);ctx.font='9px monospace';ctx.textAlign='center';ctx.fillStyle='#d6ceb4';ctx.fillText(cityResidents[p.i].name,x+16,y-9);ctx.restore()}
}
function drawCityProtectors(visible){
 if(!cityDaylight()||state.cityServiceFloor!==state.floor)return;
 for(const [i,site] of (state.cityServices||[]).entries()){
  const x=site.x+1,y=site.y+1;if(!visible(x,y)||!seen[y]?.[x]||solid(x,y))continue;
  const profile={...crawlerProfile(state.floor,120+i),name:'City Protector',job:'Protector',race:'Human',shirtColor:'#788b9a',pantsColor:'#333f4d',shoes:'Boots'};
  ctx.save();ctx.drawImage(crawlerPose('down',0,profile,{}),x*TILE+4,y*TILE-5,24,32);
  ctx.fillStyle='#b8d4df';ctx.font='bold 8px monospace';ctx.textAlign='center';ctx.strokeStyle='#17232c';ctx.lineWidth=2;
  ctx.strokeText('WARDEN',x*TILE+16,y*TILE-9);ctx.fillText('WARDEN',x*TILE+16,y*TILE-9);ctx.restore();
 }
}
function cityAssaultTarget(){
 if(state.chapter!=='mine'||!isCityFloor(state.floor)||state.hall)return null;
 if(state.cityInterior){const site=interiorSite(),h=state.cityInterior;if(site&&Math.hypot(h.x-6,h.y-2)<=1.6)return {kind:'service',name:cityServices[site.id]?.npc||'City attendant',x:h.x,y:h.y};return null}
 const residents=(state.cityResidents||[]).filter(p=>Math.hypot(p.x-state.x,p.y-state.y)<=2.15&&crawlerLineClear(p.x,p.y)).map(p=>({kind:'resident',name:cityResidents[p.i]?.name||'City resident',x:p.x,y:p.y}));
 const wardens=cityDaylight()?(state.cityServices||[]).map(p=>({x:p.x+1,y:p.y+1,name:'City Protector',kind:'protector'})).filter(p=>Math.hypot(p.x-state.x,p.y-state.y)<=2.15&&crawlerLineClear(p.x,p.y)):[];
 return [...wardens,...residents].sort((a,b)=>Math.hypot(a.x-state.x,a.y-state.y)-Math.hypot(b.x-state.x,b.y-state.y))[0]||null;
}
function cityAssaultWarning(target){
 if(!target||bossFight||state.dead)return;
 showModal('<small>CITY LAW · HOSTILE ACTION</small><h2>Assault '+safeAttr(target.name)+'?</h2><p>Attacking a city resident or protector is a serious crime. Wardens will retaliate with overwhelming force, your crawler reputation will fall by 10, and city services on this floor will be denied. This choice is saved.</p><button class="widebtn" id="confirmCityAssault">Attack anyway</button><button class="widebtn" id="cancelCityAssault">Leave them alone</button>');
 $('#confirmCityAssault').onclick=()=>{closeModal();provokeCityProtector(target)};
 $('#cancelCityAssault').onclick=closeModal;
}
function provokeCityProtector(target){
 if(!target||bossFight||state.dead||partyGuest()||sanctuaryAt(state.x,state.y))return false;
 const history=state.cityHostility??={};const record=history[state.floor]??={attacks:0,firstTarget:target.name};
 record.attacks++;record.lastTarget=target.name;record.lastKind=target.kind;record.at=Date.now();
 recordReputation('city-assault-'+state.floor+'-'+record.attacks,-10,'Assaulted a city resident or protector on Floor '+state.floor);
 const x=state.x+(state.facing==='left'?-1:state.facing==='right'?1:0),y=state.y+(state.facing==='up'?-1:state.facing==='down'?1:0);
 const hp=Math.max(650,state.maxHp*8+state.floor*120);
 const guard={type:'enemy',name:'City Protector · '+target.name,sprite:'bone-champion',x,y,hp,max:hp,atk:Math.max(42,40+state.floor*5),armor:Math.max(18,16+state.floor*2),xp:0,icon:'♜',cool:0,alive:true,cityProtector:true,cityFloor:state.floor};
 entities.push(guard);notify('CITY ASSAULT · Protectors are coming');
 feed('You attacked '+target.name+'. The city protectors marked you hostile.');
 ai('A crawler has attacked a city resident. The wardens are responding.', 'priority');
 persistCampaign();beginBoss(guard);return true;
}

function citySupplyPrice(id,score){const base={tonic:20,torch:8,shard:18,food:10}[id];return base?Math.max(1,Math.ceil(base*reputationPriceFactor(score))):0}
function citySupplyMenu(site){
 const stock=['tonic','torch','shard','food'];site.stock??={tonic:5,torch:8,shard:4,food:5};
 showModal('<small>CITY SUPPLIES</small><h2>Quartermaster Tavi</h2><p>Gold: '+state.gold+' · Limited stock per city.</p>'+stock.map(id=>{const price=citySupplyPrice(id,merchantStanding());return '<button class="widebtn" data-city-buy="'+id+'" '+(!site.stock[id]||state.gold<price?'disabled':'')+'>'+({tonic:'Health tonic',torch:'Torch',shard:'Mana shard',food:'Food'}[id])+' · '+price+' gold · '+site.stock[id]+' left</button>'}).join('')+button('citySupplyBack','Leave'));
 $$('[data-city-buy]').forEach(b=>b.onclick=()=>{const id=b.dataset.cityBuy,price=citySupplyPrice(id,merchantStanding());if(partyGuest()||!near(site,1.6)||!stock.includes(id)||site.stock[id]<=0||state.gold<price)return;site.stock[id]--;state.gold-=price;giveItem(id,1);persistCampaign();render();citySupplyMenu(site)});$('#citySupplyBack').onclick=closeModal;
}
function cityGearStock(site){
 const rank=Math.min(5,1+Math.floor(state.floor/6)),shadow=site.id==='shadow';
 const ids=shadow?['mirror-ward','cinder-seal','relay-maul']:['rail-hammer','echo-mail','bell-ring'];
 return ids.map((id,i)=>({id:id+'-'+rank,base:rewardCatalog.find(q=>q.id===id),rank,price:Math.ceil((shadow?85:50)+rank*22+i*5)})).filter(q=>q.base);
}
function cityGearAllowed(site){return site.id==='forge'||site.id==='shadow'&&factionRecord('night').standing>=3}
function cityGearBuy(site,id){
 if(partyGuest()||state.dead||bossFight||!near(site,1.6)||!cityGearAllowed(site))return false;
 const q=cityGearStock(site).find(v=>v.id===id),sold=site.sold??={};if(!q||sold[id])return false;
 const price=Math.ceil(q.price*reputationPriceFactor(merchantStanding()));if(state.gold<price||!recoverRankedGear(id,1))return false;
 sold[id]=true;state.gold-=price;persistCampaign();return true;
}
const forgeRunes={ember:{name:'Ember',slot:'weapon',stat:'power',bonus:3},frost:{name:'Frost',slot:'armor',stat:'armor',bonus:3},storm:{name:'Storm',slot:'charm',stat:'spellBonus',bonus:4}};
function enchantedGear(id,qty){
 const m=/^(.+)-([1-5])-rune-(ember|frost|storm)$/.exec(id);if(!m)return null;
 const rune=forgeRunes[m[3]],base=rewardCatalog.find(v=>v.id===m[1]&&v.slot===rune.slot&&!v.signature);if(!base)return null;
 const rank=Number(m[2]);if(rank<3)return null;
 const mods=rankedModifiers(base,rank);mods[rune.stat]=(mods[rune.stat]||0)+rune.bonus;
 return {...base,id,rank,mods,qty,rune:m[3],name:base.name+' · '+rune.name,desc:'Runed equipment · '+Object.entries(mods).map(([k,v])=>(v>0?'+':'')+v+' '+k).join(' · ')};
}
function forgeRuneQuote(item){
 if(!item||item.qty<1||item.signature||item.rune)return null;
 const key=Object.keys(forgeRunes).find(k=>forgeRunes[k].slot===item.slot),id=item.id+'-rune-'+key;
 return key&&enchantedGear(id,1)?{id,key,gold:60,shard:3,wire:2}:null;
}
function forgeRune(site,item){
 if(state.chapter!=='mine'||state.dead||bossFight||window.DCKNet?.inRoom||site?.id!=='forge'||!(state.cityServices||[]).includes(site)||!near(site,1.6)||!state.inventory.includes(item))return false;
 const q=forgeRuneQuote(item);if(!q||state.gold<q.gold||quantity('shard')<q.shard||quantity('wire')<q.wire)return false;
 const worn=state.equipment?.[item.slot]===item.id&&item.qty===1;
 if(worn)equipItem(item);item.qty--;if(!item.qty)state.inventory.splice(state.inventory.indexOf(item),1);
 state.gold-=q.gold;state.inventory.find(i=>i.id==='shard').qty-=q.shard;state.inventory.find(i=>i.id==='wire').qty-=q.wire;
 recoverRankedGear(q.id,1);carryGearCondition(item.id,q.id);if(worn)equipItem(state.inventory.find(i=>i.id===q.id));persistCampaign();return true;
}
function forgeRuneMenu(site){
 const items=state.inventory.filter(forgeRuneQuote);
 showModal('<small>IRON LANTERN FORGE</small><h2>Elemental runes</h2><p>Rank 3–5 gear accepts one permanent rune. Engraved gear can be rank-enhanced through equipment reworking. Solo only for now. Ember adds fire damage and burn, Storm adds lightning damage to magical attacks, and Frost reduces incoming damage when guarding.</p>'+items.map((i,n)=>{const q=forgeRuneQuote(i),r=forgeRunes[q.key];return '<div class="campaign-task"><b>'+safeAttr(i.name)+' · '+r.name+'</b><p>+'+r.bonus+' '+r.stat+' · 60 gold · 3 mana shards · 2 wire</p>'+button('forgeRune'+n,'Engrave',!!window.DCKNet?.inRoom||state.gold<60||quantity('shard')<3||quantity('wire')<2)+'</div>'}).join('')+(!items.length?'<p>No eligible equipment.</p>':'')+button('forgeRuneBack','Back'));
 items.forEach((i,n)=>$('#forgeRune'+n).onclick=()=>{if(forgeRune(site,i)){render();forgeRuneMenu(site)}});
 $('#forgeRuneBack').onclick=()=>cityGearMenu(site);
}
const socketGems={
 ruby:{name:'Ruby',stat:'power',bonus:2},
 sapphire:{name:'Sapphire',stat:'spellBonus',bonus:3},
 emerald:{name:'Emerald',stat:'armor',bonus:2}
};
function socketedGear(id,qty){
 const m=/^(.+)-gem-(ruby|sapphire|emerald)$/.exec(id);if(!m)return null;
 const raw=m[1],gem=socketGems[m[2]],rankMatch=/^(.+)-([1-5])$/.exec(raw);
 let item=enchantedGear(raw,qty);
 if(!item&&rankMatch){const base=rewardCatalog.find(v=>v.id===rankMatch[1]&&v.slot&&!v.signature),rank=Number(rankMatch[2]);if(base)item={...base,id:raw,rank,qty,mods:rankedModifiers(base,rank)}}
 if(!item||item.rank<3||item.signature)return null;
 const mods={...item.mods,[gem.stat]:(item.mods[gem.stat]||0)+gem.bonus};
 return {...item,id,qty,mods,gem:m[2],name:item.name+' · '+gem.name,desc:'Socketed equipment · '+Object.entries(mods).map(([k,v])=>(v>0?'+':'')+v+' '+k).join(' · ')};
}
function socketQuote(item,key){
 if(!item||item.qty<1||item.gem||!Object.hasOwn(socketGems,key))return null;
 const id=item.id+'-gem-'+key;return socketedGear(id,1)?{id,gold:45,wire:1}:null;
}
function forgeSocket(site,item,key){
 if(state.chapter!=='mine'||state.dead||bossFight||window.DCKNet?.inRoom||site?.id!=='forge'||!(state.cityServices||[]).includes(site)||!near(site,1.6)||!state.inventory.includes(item))return false;
 const q=socketQuote(item,key);if(!q||state.gold<q.gold||quantity('wire')<q.wire||quantity('gem-'+key)<1)return false;
 const worn=state.equipment?.[item.slot]===item.id&&item.qty===1,condition=state.gearCondition?.[item.id]?.value??100;
 if(worn)equipItem(item);item.qty--;if(!item.qty)state.inventory.splice(state.inventory.indexOf(item),1);
 state.gold-=q.gold;state.inventory.find(i=>i.id==='wire').qty--;state.inventory.find(i=>i.id==='gem-'+key).qty--;
 recoverRankedGear(q.id,1);const prior=state.gearCondition?.[q.id]?.value??100;(state.gearCondition??={})[q.id]={id:q.id,value:Math.min(condition,prior)};
 if(worn)equipItem(state.inventory.find(i=>i.id===q.id));persistCampaign();return true;
}
function forgeSocketMenu(site){
 const keys=Object.keys(socketGems),items=state.inventory.filter(i=>keys.some(k=>socketQuote(i,k)));
 showModal('<small>IRON LANTERN FORGE</small><h2>Gem sockets</h2><p>Rank 3–5 equipment accepts one permanent gemstone, including runed gear. Engrave runes first; modified gear can be rank-enhanced through equipment reworking. Solo only. Each socket costs 45 gold, one wire and one gem.</p><p>'+keys.map(k=>socketGems[k].name+' ×'+quantity('gem-'+k)).join(' · ')+'</p>'+items.map((i,n)=>'<div class="campaign-task"><b>'+safeAttr(i.name)+'</b>'+keys.map(k=>button('socket'+n+k,socketGems[k].name+' · +'+socketGems[k].bonus+' '+socketGems[k].stat,!!window.DCKNet?.inRoom||state.gold<45||quantity('wire')<1||quantity('gem-'+k)<1)).join('')+'</div>').join('')+(!items.length?'<p>No eligible equipment.</p>':'')+button('socketBack','Back'));
 items.forEach((i,n)=>keys.forEach(k=>$('#socket'+n+k).onclick=()=>{if(forgeSocket(site,i,k)){render();forgeSocketMenu(site)}}));
 $('#socketBack').onclick=()=>cityGearMenu(site);
}
function guardianGem(floor){return 'gem-'+['ruby','sapphire','emerald'][(floor-3)%3]}
function forgeReworkQuote(item,action){
 if(!item?.slot||item.signature||item.qty<1)return null;
 const m=/^(.+)-([1-5])(-rune-(?:ember|frost|storm))?(-gem-(ruby|sapphire|emerald))?$/.exec(item.id);if(!m)return null;
 const base=rewardCatalog.find(v=>v.id===m[1]&&v.slot===item.slot&&!v.signature);if(!base)return null;
 const rank=Number(m[2]),rune=m[3]||'',gem=m[4]||'';
 if(action==='extract'&&gem)return {id:m[1]+'-'+rank+rune,gold:25,gem:'gem-'+m[5],label:'Extract '+m[5]};
 if(action==='cleanse'&&rune)return {id:m[1]+'-'+rank+gem,gold:30,label:'Remove rune (destroyed)'};
 if(action==='reforge'&&rank<5&&(rune||gem))return {id:m[1]+'-'+(rank+1)+rune+gem,gold:50+(rank+1)*15,scrap:(rank+1)*2,wire:rank,label:'Reforge to rank '+(rank+1)};
 return null;
}
function carryGearCondition(from,to){
 const a=state.gearCondition?.[from]?.value??100,b=state.gearCondition?.[to]?.value??100;
 (state.gearCondition??={})[to]={id:to,value:Math.min(a,b)};
}
function forgeRework(site,item,action){
 if(state.chapter!=='mine'||state.dead||bossFight||window.DCKNet?.inRoom||site?.id!=='forge'||!(state.cityServices||[]).includes(site)||!near(site,1.6)||!state.inventory.includes(item))return false;
 const q=forgeReworkQuote(item,action);if(!q||state.gold<q.gold||quantity('scrap')<(q.scrap||0)||quantity('wire')<(q.wire||0))return false;
 const worn=state.equipment?.[item.slot]===item.id&&item.qty===1;
 if(worn)equipItem(item);item.qty--;if(!item.qty)state.inventory.splice(state.inventory.indexOf(item),1);
 state.gold-=q.gold;for(const k of ['scrap','wire'])if(q[k])state.inventory.find(i=>i.id===k).qty-=q[k];
 recoverRankedGear(q.id,1);carryGearCondition(item.id,q.id);if(q.gem)giveItem(q.gem,1);
 if(worn)equipItem(state.inventory.find(i=>i.id===q.id));persistCampaign();return true;
}
function forgeReworkMenu(site){
 const actions=['extract','cleanse','reforge'],items=state.inventory.filter(i=>actions.some(a=>forgeReworkQuote(i,a)));
 showModal('<small>IRON LANTERN FORGE</small><h2>Equipment reworking</h2><p>Extract gems intact, remove runes permanently, or increase the rank of modified equipment without losing its upgrades. Existing wear is preserved. Solo only.</p>'+items.map((i,n)=>'<div class="campaign-task"><b>'+safeAttr(i.name)+' · Rank '+i.rank+'</b>'+actions.map(a=>{const q=forgeReworkQuote(i,a);return q?button('rework'+n+a,q.label+' · '+q.gold+' gold'+(q.scrap?' · '+q.scrap+' scrap · '+q.wire+' wire':''),!!window.DCKNet?.inRoom||state.gold<q.gold||quantity('scrap')<(q.scrap||0)||quantity('wire')<(q.wire||0)):''}).join('')+'</div>').join('')+(!items.length?'<p>No modified equipment available.</p>':'')+button('reworkBack','Back'));
 items.forEach((i,n)=>actions.forEach(a=>{const btn=$('#rework'+n+a);if(btn)btn.onclick=()=>{if(forgeRework(site,i,a)){render();forgeReworkMenu(site)}}}));
 $('#reworkBack').onclick=()=>cityGearMenu(site);
}
function forgeUpgradeQuote(item){
 const m=/^(.+)-([1-4])$/.exec(item?.id||'');if(!m||!item.slot)return null;
 const base=rewardCatalog.find(q=>q.id===m[1]&&q.slot===item.slot&&!q.relic);if(!base)return null;
 const rank=Number(m[2])+1;return {id:base.id+'-'+rank,rank,gold:20+rank*15,scrap:rank*2,wire:rank-1,shard:item.slot==='charm'?rank:0};
}
function forgeUpgrade(site,item){
 if(state.chapter!=='mine'||state.dead||bossFight||partyGuest()||site?.id!=='forge'||!(state.cityServices||[]).includes(site)||!near(site,1.6)||!state.inventory.includes(item))return false;
 const q=forgeUpgradeQuote(item);if(!q||item.qty<1||state.gold<q.gold||quantity('scrap')<q.scrap||quantity('wire')<q.wire||quantity('shard')<q.shard)return false;
 const worn=state.equipment?.[item.slot]===item.id&&item.qty===1;
 if(worn)equipItem(item);item.qty--;if(!item.qty)state.inventory.splice(state.inventory.indexOf(item),1);
 state.gold-=q.gold;for(const k of ['scrap','wire','shard'])if(q[k])state.inventory.find(i=>i.id===k).qty-=q[k];
 recoverRankedGear(q.id,1);carryGearCondition(item.id,q.id);if(worn)equipItem(state.inventory.find(i=>i.id===q.id));persistCampaign();return true;
}
function forgeUpgradeMenu(site){
 const items=state.inventory.filter(i=>i.qty>0&&forgeUpgradeQuote(i));
 showModal('<small>IRON LANTERN FORGE</small><h2>Equipment enhancement</h2><p>Gold '+state.gold+' · Scrap '+quantity('scrap')+' · Wire '+quantity('wire')+' · Mana shards '+quantity('shard')+'</p><p>Upgrade one item at a time. Rank 5 is the maximum. Equipped single items stay equipped after enhancement.</p>'+items.map((i,n)=>{const q=forgeUpgradeQuote(i);return '<div class="campaign-task"><b>'+safeAttr(i.name)+' · Rank '+i.rank+' → '+q.rank+'</b><p>'+q.gold+' gold · '+q.scrap+' scrap · '+q.wire+' wire'+(q.shard?' · '+q.shard+' shards':'')+'</p>'+button('forgeUp'+n,'Enhance',state.gold<q.gold||quantity('scrap')<q.scrap||quantity('wire')<q.wire||quantity('shard')<q.shard)+'</div>'}).join('')+button('forgeUpBack','Back'));
 items.forEach((i,n)=>$('#forgeUp'+n).onclick=()=>{if(forgeUpgrade(site,i)){render();forgeUpgradeMenu(site)}});$('#forgeUpBack').onclick=()=>cityGearMenu(site);
}
function dismantleQuote(item){if(!item?.slot||!item.rank||item.signature||item.gem||item.qty<=0||state.equipment?.[item.slot]===item.id&&item.qty<=1)return null;return {scrap:Math.max(1,item.rank),wire:Math.max(0,item.rank-1),shard:item.slot==='charm'?1:0}}
function dismantleGear(site,item){if(!site||site.id!=='forge'||!(state.cityServices||[]).includes(site)||!near(site,1.6)||partyGuest()||state.dead||bossFight||!state.inventory.includes(item))return false;const q=dismantleQuote(item);if(!q)return false;item.qty--;if(!item.qty)state.inventory.splice(state.inventory.indexOf(item),1);for(const [id,n] of Object.entries(q))if(n)giveItem(id,n);persistCampaign();return true}
function dismantleMenu(site){const items=state.inventory.filter(dismantleQuote);showModal('<small>IRON LANTERN FORGE</small><h2>Dismantle spare gear</h2><p>Recover crafting materials from unwanted items. Equipped last copies and signature gear are protected.</p>'+items.map((i,n)=>button('dismantle'+n,safeAttr(i.name)+' · Rank '+i.rank+' → '+Object.entries(dismantleQuote(i)).filter(([k,v])=>v).map(([k,v])=>v+' '+k).join(', '))).join('')+button('dismantleBack','Back'));items.forEach((i,n)=>$('#dismantle'+n).onclick=()=>{showModal('<h2>Dismantle '+safeAttr(i.name)+'?</h2><p>This permanently consumes one copy.</p>'+button('dismantleConfirm','Dismantle')+button('dismantleCancel','Cancel'));$('#dismantleConfirm').onclick=()=>{if(dismantleGear(site,i))render();dismantleMenu(site)};$('#dismantleCancel').onclick=()=>dismantleMenu(site)});$('#dismantleBack').onclick=()=>cityGearMenu(site)}
function cityGearMenu(site){
 const allowed=cityGearAllowed(site),stock=cityGearStock(site),sold=site.sold??={};
 showModal('<small>'+cityServices[site.id].name+'</small><h2>'+cityServices[site.id].npc+'</h2><p>Gold: '+state.gold+' · '+(allowed?'One of each design per city.':'Night Shift standing +3 required to access this discreet equipment exchange.')+'</p>'+stock.map(q=>{const price=Math.ceil(q.price*reputationPriceFactor(merchantStanding()));return '<div class="campaign-task"><b>'+q.base.name+' · Rank '+q.rank+'</b><p>'+Object.entries(rankedModifiers(q.base,q.rank)).map(([k,v])=>(v>0?'+':'')+v+' '+k).join(' · ')+'</p><button class="widebtn" data-city-gear="'+q.id+'" '+(!allowed||sold[q.id]||state.gold<price?'disabled':'')+'>'+(sold[q.id]?'Sold':'Buy · '+price+' gold')+'</button></div>'}).join('')+(site.id==='forge'?button('forgeUpgradeOpen','Enhance weapons, armor and charms')+button('dismantleOpen','Dismantle spare equipment')+button('forgeRuneOpen','Engrave elemental runes')+button('forgeRepairOpen','Repair equipped equipment')+button('forgeSocketOpen','Socket rare gemstones')+button('forgeReworkOpen','Reforge and extract enhancements'):'')+button('cityGearClose','Leave'));
 $$('[data-city-gear]').forEach(b=>b.onclick=()=>{if(cityGearBuy(site,b.dataset.cityGear)){render();cityGearMenu(site)}});if($('#forgeUpgradeOpen'))$('#forgeUpgradeOpen').onclick=()=>forgeUpgradeMenu(site);if($('#dismantleOpen'))$('#dismantleOpen').onclick=()=>dismantleMenu(site);if($('#forgeRuneOpen'))$('#forgeRuneOpen').onclick=()=>forgeRuneMenu(site);if($('#forgeRepairOpen'))$('#forgeRepairOpen').onclick=()=>forgeRepairMenu(site);if($('#forgeSocketOpen'))$('#forgeSocketOpen').onclick=()=>forgeSocketMenu(site);if($('#forgeReworkOpen'))$('#forgeReworkOpen').onclick=()=>forgeReworkMenu(site);$('#cityGearClose').onclick=closeModal;
}
function cityQuestClaim(site){
 if(partyGuest()||state.dead||bossFight||!near(site,1.6)||!site.quest||site.quest.done||(campaignRecord().kills||0)-site.quest.start<4)return false;
 site.quest.done=true;state.gold+=40+state.floor*3;state.xp+=30+state.floor*2;awardBox('Silver');recordReputation('city-supply-lane-'+state.floor,2,'Cleared the city supply lane');checkLevel();persistCampaign();return true;
}
function cityQuestMenu(site){
 const q=site.quest,progress=q?Math.max(0,(campaignRecord().kills||0)-q.start):0;
 showModal('<small>THE LAST LANTERN · LOCAL CONTRACT</small><h2>Clear the supply lane</h2><p>Jun needs the routes clear for the next delivery. Defeat four hostile mobs after accepting this contract, then return before the floor collapses.</p><p>Progress: '+Math.min(progress,4)+'/4 · Reward: '+(40+state.floor*3)+' gold, XP, Silver loot box and +2 reputation.</p>'+button('cityQuestAction',q?.done?'Reward claimed':q?'Claim reward':'Accept contract',!!q?.done||!!q&&progress<4)+button('cityQuestBack','Back'));
 $('#cityQuestAction').onclick=()=>{if(!near(site,1.6)||partyGuest())return;if(!site.quest){site.quest={start:campaignRecord().kills||0,done:false};persistCampaign();cityQuestMenu(site)}else if(cityQuestClaim(site)){render();cityQuestMenu(site)}};
 $('#cityQuestBack').onclick=()=>cityTavern(site);
}
function cityDiceResult(a,b){return a+b>=8?'win':a+b===7?'draw':'loss'}
function cityDicePlay(site,roll=()=>1+Math.floor(Math.random()*6)){
 if(partyGuest()||state.dead||bossFight||!near(site,1.6)||state.gold<5||(site.diceRounds||0)>=3)return false;
 const a=roll(),b=roll(),result=cityDiceResult(a,b);state.gold-=5;state.gold+=result==='win'?12:result==='draw'?5:0;site.diceRounds=(site.diceRounds||0)+1;site.diceLast={a,b,result};persistCampaign();return true;
}
function cityDiceMenu(site){
 const d=site.diceLast;showModal('<small>THE LAST LANTERN</small><h2>Seven Bells dice</h2><p>5 in-game gold per round. Roll two dice: 8–12 pays 12 gold total; 7 returns your stake; 2–6 loses it. Three rounds per tavern.</p><p>Gold: '+state.gold+' · Rounds left: '+(3-(site.diceRounds||0))+'</p>'+(d?'<p>Last roll: '+d.a+' + '+d.b+' · '+d.result.toUpperCase()+'</p>':'')+button('diceRoll','Roll dice · 5 gold',state.gold<5||(site.diceRounds||0)>=3)+button('diceBack','Back'));
 $('#diceRoll').onclick=()=>{if(cityDicePlay(site)){render();cityDiceMenu(site)}};$('#diceBack').onclick=()=>cityTavern(site);
}
const pitRoles=['Vanguard','Reaver','Sentinel'];
function cityPitStart(site){
 if(partyGuest()||state.dead||bossFight||!near(site,1.6)||sanctuaryAt(state.x,state.y)||site.pitActive||(site.pitWins||0)>=3)return false;
 const spot=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:site.x+dx,y:site.y+dy})).find(q=>tile(q.x,q.y)===1&&!solid(q.x,q.y)&&!sanctuaryAt(q.x,q.y)&&!inArena(q.x,q.y)&&!hazardAt(q.x,q.y)&&!submerged(q.x,q.y)&&!entities.some(e=>e.alive&&e.x===q.x&&e.y===q.y)&&!(q.x===state.x&&q.y===state.y));if(!spot){notify('No clear space for the match.');return false}
 const round=site.pitWins||0,job=pitRoles[round],profile={...crawlerProfile(state.floor,81+round),name:['Iron Jax','Razor Nera','The Bell Knight'][round],job};
 const hp=45+state.floor*6+round*25,e={...spot,type:'enemy',name:profile.name,sprite:'goblin',profile,hostileCrawler:true,cityPit:true,pitRound:round,hp,max:hp,atk:6+state.floor*2+round*4,armor:2+round*2,xp:20+state.floor*5,alive:true,cool:0,rosterVersion:2,contents:[{id:'gold',qty:5+state.floor}]};
 site.pitActive=true;entities.push(e);closeModal();leaveCityInterior(false);beginBoss(e);persistCampaign();return true;
}
function finishCityPit(e){
 const site=(state.cityServices||[]).find(p=>p.id==='pit');if(!site||!site.pitActive||(site.pitWins||0)!==e.pitRound)return false;
 site.pitActive=false;site.pitWins=(site.pitWins||0)+1;state.gold+=20+state.floor*2+e.pitRound*15;highlight('Iron Pit victory: '+e.name,20+e.pitRound*15);if(site.pitWins===3)awardBox(state.floor>=12?'Gold':'Silver');return true;
}
function cityPitMenu(site){
 const wins=site.pitWins||0;showModal('<small>THE IRON PIT</small><h2>Dax the promoter</h2><p>Three optional duels. Real combat damage applies. Win all three for a bonus loot box. This is not a safe room.</p><p>Victories: '+wins+'/3</p>'+button('pitFight',wins>=3?'Tournament complete':site.pitActive?'Match already in progress':'Challenge '+['Iron Jax','Razor Nera','The Bell Knight'][wins],wins>=3||site.pitActive)+button('pitLeave','Leave'));
 $('#pitFight').onclick=()=>cityPitStart(site);$('#pitLeave').onclick=closeModal;
}
const courierEvidence={market:'Merrit’s ledger records a medical shipment with a duplicate collection stamp.',supplies:'Tavi confirms the original medical shipment never arrived.',forge:'Brann found a broken Night Shift seal, but says the seal could have been planted.',tavern:'Jun remembers the courier leaving to investigate the disputed delivery.'};
function courierRecord(){const all=state.cityInvestigations??={};return all[state.floor]??={started:false,evidence:[],outcome:null}}
function courierAccess(site){return state.chapter==='mine'&&isCityFloor(state.floor)&&!state.dead&&!bossFight&&!partyGuest()&&(state.cityServices||[]).includes(site)&&near(site,1.6)}
function courierCollect(site){
 if(!courierAccess(site)||!courierEvidence[site.id])return false;const q=courierRecord();
 if(!q.started||q.outcome||q.evidence.includes(site.id))return false;q.evidence.push(site.id);persistCampaign();return true;
}
function courierEvidenceReady(q){return q.started&&!q.outcome&&q.evidence.length>=Math.min(3,(state.cityServices||[]).filter(p=>courierEvidence[p.id]).length)&&q.evidence.length>=2}
function courierReady(q){return courierEvidenceReady(q)&&q.rescued===true&&(!q.escort||q.escort.arrived===true)}
function locateCourierHideout(q,site){
 if(!courierEvidenceReady(q)||q.hideout||!courierAccess(site))return false;
 const queue=[[site.x,site.y]],seenKeys=new Set([site.x+','+site.y]),spots=[];
 const blocked=[...(state.cityServices||[]),...(state.cityResidents||[]),...(state.factionCamps||[]),...(state.worksites||[]),...(state.rivals||[]),...(state.discoveries||[]),...(state.secrets||[]),...(state.breakables||[]),state.npc,state.relay,state.wildAnimal].filter(Boolean);
 for(let i=0;i<queue.length&&i<3000;i++){
 const [x,y]=queue[i],d=Math.abs(x-site.x)+Math.abs(y-site.y);
 if(d>=6&&d<=22&&tile(x,y)===1&&!solid(x,y)&&!sanctuaryAt(x,y)&&!inArena(x,y)&&!hazardAt(x,y)&&!submerged(x,y)&&!blocked.some(p=>Math.hypot(p.x-x,p.y-y)<3)&&!entities.some(e=>e.alive&&Math.hypot(e.x-x,e.y-y)<2)&&[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>tile(x+a,y+b)===1&&!solid(x+a,y+b)&&!sanctuaryAt(x+a,y+b)&&!hazardAt(x+a,y+b)))spots.push({x,y});
 if(d>=24)continue;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+a,ny=y+b,k=nx+','+ny;if(seenKeys.has(k)||tile(nx,ny)!==1||solid(nx,ny)||sanctuaryAt(nx,ny)||inArena(nx,ny)||hazardAt(nx,ny)||submerged(nx,ny))continue;seenKeys.add(k);queue.push([nx,ny])}}
 if(!spots.length){notify('No reachable hiding place found. Try again after clearing nearby mobs.');return false}
 const p=spots[Math.floor(rng(state.floor*7129)()*spots.length)];q.hideout={...p};persistCampaign();return true;
}
function courierHideout(){const q=state.cityInvestigations?.[state.floor];return q?.hideout&&!q.rescued?q.hideout:null}
function courierHideoutMenu(){
 const q=state.cityInvestigations?.[state.floor],p=courierHideout();if(!p||!near(p,1.6)||partyGuest()||state.dead||bossFight)return;
 if(q.guardDefeated){showModal('<small>THE MISSING COURIER</small><h2>Behind the barricade</h2><p>The injured courier is alive. They identify the duplicate stamp as a deliberate forgery, but cannot identify who ordered it. Help them reach the nearby city.</p>'+button('courierFree','Free the courier')+button('courierLeave','Leave'));$('#courierFree').onclick=()=>{if(q.rescued||!q.guardDefeated||!near(p,1.6)||partyGuest())return;q.rescued=true;q.escort={x:p.x,y:p.y,hp:40+state.floor*3,max:40+state.floor*3,wait:0,arrived:false};closeModal();persistCampaign();render();caption('Courier','I can walk. Please do not leave me behind.',true);notify('COURIER FREED · Escort them to Jun')};$('#courierLeave').onclick=closeModal;return}
 showModal('<small>THE MISSING COURIER</small><h2>Unmarked supply hideout</h2><p>A masked guard blocks the barricade. A weak voice calls from behind it.</p>'+button('courierFight','Confront the guard')+button('courierLeave','Leave'));
 $('#courierFight').onclick=()=>{if(!near(p,1.6)||partyGuest()||bossFight||state.dead)return;let e=entities.find(e=>e.courierGuard&&e.alive);if(!e){const profile={...crawlerProfile(state.floor,94),name:'The Ledger Keeper',job:'Sentinel',temper:'hostile'},hp=65+state.floor*8;e={...p,type:'enemy',name:profile.name,sprite:'goblin',profile,hostileCrawler:true,courierGuard:true,hp,max:hp,atk:9+state.floor*2,armor:4+Math.floor(state.floor/3),xp:40+state.floor*4,alive:true,cool:0,rosterVersion:2,contents:[{id:'gold',qty:15+state.floor}]};entities.push(e)}closeModal();beginBoss(e);persistCampaign()};$('#courierLeave').onclick=closeModal;
}
function activeCourier(){const e=state.cityInvestigations?.[state.floor]?.escort;return e&&!e.arrived&&!e.failed?e:null}
function courierPathStep(start,target,passable,limit=240){
 const queue=[{x:start.x,y:start.y,first:null}],seen=new Set([start.x+','+start.y]);
 for(let i=0;i<queue.length&&i<limit;i++){const p=queue[i];if(Math.abs(p.x-target.x)+Math.abs(p.y-target.y)<=1)return p.first;
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=p.x+dx,y=p.y+dy,k=x+','+y;if(seen.has(k)||!passable(x,y))continue;seen.add(k);queue.push({x,y,first:p.first||{x,y}})}}
 return null;
}
function courierOrder(e,order){
 if(activeCourier()!==e||!near(e,1.6)||partyGuest()||state.dead||bossFight||!['follow','wait','defend','retreat'].includes(order))return false;
 e.order=order;if(order==='retreat')e.retreatTo={x:e.lastSafe?.x??e.x,y:e.lastSafe?.y??e.y};persistCampaign();return true;
}
function courierDamage(e,floor){return e.order==='defend'?Math.max(1,Math.ceil((3+Math.floor(floor/3))/2)):3+Math.floor(floor/3)}
function courierAmbush(e){
 if(e.ambushed||state.collapseLeft<=300||!near(e,2.5)||!e.steps||e.steps<4||state.retreatGrace>0)return false;
 const spots=[[2,0],[-2,0],[0,2],[0,-2]].map(([dx,dy])=>({x:state.x+dx,y:state.y+dy})).filter(p=>tile(p.x,p.y)===1&&!solid(p.x,p.y)&&!sanctuaryAt(p.x,p.y)&&!inArena(p.x,p.y)&&!hazardAt(p.x,p.y)&&!submerged(p.x,p.y)&&Math.hypot(p.x-e.x,p.y-e.y)>1&&!entities.some(v=>v.alive&&v.x===p.x&&v.y===p.y)&&!solid((p.x+state.x)/2,(p.y+state.y)/2));
 if(!spots.length)return false;
 const profile={...crawlerProfile(state.floor,97),name:'The Redactor',job:'Ranger',temper:'hostile'},hp=45+state.floor*6;
 const foe={...spots[0],type:'enemy',name:profile.name,sprite:'goblin',profile,hostileCrawler:true,courierAmbush:true,hp,max:hp,atk:7+state.floor*2,armor:3,xp:25+state.floor*3,alive:true,cool:0,rosterVersion:2,contents:[{id:'gold',qty:10+state.floor}]};
 e.ambushed=true;entities.push(foe);persistCampaign();caption('Courier','That is one of the people who held me. They followed us!',true);notify('ESCORT AMBUSH · Protect the courier');beginBoss(foe);return true;
}
function tickCourierEscort(dt){
 const e=activeCourier();if(!e||state.hall||state.cityInterior||state.dead||bossFight||modalOpen()||partyGuest())return;
 e.wait=(e.wait||0)-dt;if(e.wait>0)return;e.wait=.65;
 const tavern=(state.cityServices||[]).find(p=>p.id==='tavern');
 if(tavern&&near(tavern,1.6)&&Math.hypot(e.x-tavern.x,e.y-tavern.y)<=2.3){e.arrived=true;state.xp+=25+state.floor*2;recordReputation('courier-rescue-'+state.floor,2,'Escorted a captive courier to safety');checkLevel();persistCampaign();notify('COURIER SAFE · Speak to Jun');return}
 const threat=entities.find(v=>v.alive&&v.type==='enemy'&&!v.passiveGrub&&!v.boss&&Math.abs(v.x-e.x)+Math.abs(v.y-e.y)<=1);
 e.hurtWait=Math.max(0,(e.hurtWait||0)-.65);
 if(threat&&e.hurtWait<=0){e.hp=Math.max(0,e.hp-courierDamage(e,state.floor));e.hurtWait=2.6;notify('Courier under attack!');if(!e.hp){e.failed=true;notify('COURIER LOST · The investigation cannot be completed');persistCampaign();return}persistCampaign()}
 if(!e.lastSafe&&!threat)e.lastSafe={x:e.x,y:e.y};
 if(courierAmbush(e))return;
 if(e.order==='wait'||e.order==='defend')return;
 const target=e.order==='retreat'?e.retreatTo:state;if(!target)return;
 if(Math.hypot(e.x-target.x,e.y-target.y)<=1.5){if(e.order==='retreat')e.order='defend';return}
 const next=courierPathStep(e,target,(x,y)=>tile(x,y)===1&&!solid(x,y)&&!sanctuaryAt(x,y)&&!inArena(x,y)&&!hazardAt(x,y)&&!submerged(x,y)&&!entities.some(v=>v.alive&&v.type==='enemy'&&v.x===x&&v.y===y));
 if(next){e.lastSafe=threat?e.lastSafe:{x:e.x,y:e.y};e.dir=next.y<e.y?'up':next.y>e.y?'down':'side';e.x=next.x;e.y=next.y;e.steps=(e.steps||0)+1}else if(!e.pathWarning||performance.now()-e.pathWarning>8000){e.pathWarning=performance.now();notify('Courier cannot reach you. Return and regroup.')}
}
function courierEscortTalk(e){
 if(!e||!near(e,1.6)||partyGuest())return;
 showModal('<small>COURIER ESCORT</small><h2>Injured courier</h2><p>Health '+e.hp+'/'+e.max+' · Stay close and clear the route back to Jun.</p>'+button('courierHeal','Give health tonic',quantity('tonic')<1||e.hp>=e.max)+ '<p>Order: '+safeAttr(e.order||'follow')+'</p>'+button('courierFollow','Follow me')+button('courierWait','Wait here')+button('courierDefend','Defend · reduced damage')+button('courierRetreat','Retreat to last clear tile')+button('courierEscortClose','Close'));
 $('#courierHeal').onclick=()=>{if(activeCourier()!==e||!near(e,1.6)||quantity('tonic')<1||e.hp>=e.max)return;const item=state.inventory.find(i=>i.id==='tonic'&&i.qty>0);if(!item)return;item.qty--;e.hp=Math.min(e.max,e.hp+Math.ceil(e.max*.4));persistCampaign();courierEscortTalk(e);render()};for(const [id,order] of [['courierFollow','follow'],['courierWait','wait'],['courierDefend','defend'],['courierRetreat','retreat']])$('#'+id).onclick=()=>{if(courierOrder(e,order)){closeModal();notify('Courier order: '+order);render()}};$('#courierEscortClose').onclick=closeModal;
}
function drawCourierEscort(visible){
 const e=activeCourier();if(!e||!visible(e.x,e.y)||!seen[e.y]?.[e.x])return;const x=e.x*TILE,y=e.y*TILE;ctx.save();ctx.drawImage(crawlerPose(e.dir||'down',0,crawlerProfile(state.floor,95),{}),x+4,y-5,24,32);ctx.fillStyle='#231d24';ctx.fillRect(x+3,y-10,26,3);ctx.fillStyle='#70b69a';ctx.fillRect(x+3,y-10,26*e.hp/e.max,3);ctx.fillStyle='#e4d7b2';ctx.font='9px monospace';ctx.textAlign='center';ctx.fillText('COURIER · '+(e.order||'follow').toUpperCase(),x+16,y-14);ctx.restore();
}
function drawCourierHideout(visible){
 const p=courierHideout();if(!p||!visible(p.x,p.y)||!seen[p.y]?.[p.x])return;const q=state.cityInvestigations[state.floor],x=p.x*TILE,y=p.y*TILE;ctx.save();ctx.fillStyle='#30282a';ctx.fillRect(x+2,y+4,28,25);ctx.fillStyle='#99734d';for(let i=0;i<3;i++)ctx.fillRect(x+4,y+6+i*8,24,4);ctx.fillStyle='#e1c08b';ctx.font='9px monospace';ctx.textAlign='center';ctx.fillText(q.guardDefeated?'CAPTIVE COURIER':'UNMARKED CACHE',x+16,y-6);ctx.restore();
}
function courierResolve(site,choice){
 if(!courierAccess(site)||site.id!=='tavern'||!['salvage','night','lantern'].includes(choice))return false;const q=courierRecord();if(!courierReady(q))return false;
 q.outcome=choice;state.gold+=choice==='night'?75:choice==='salvage'?45:35;state.xp+=45+state.floor*3;
 changeFaction(choice,'courier-'+state.floor,choice==='lantern'?3:2);
 if(choice==='night')changeFaction('salvage','courier-'+state.floor,-2);
 if(choice==='salvage'){recordReputation('courier-'+state.floor,1,'Returned missing medical shipment records');changeFaction('night','courier-'+state.floor,-1)}
 if(choice==='lantern'){recordReputation('courier-'+state.floor,3,'Submitted disputed courier evidence for independent review');awardBox('Silver')}
 checkLevel();persistCampaign();return true;
}
function courierMenu(site){
 if(!courierAccess(site))return;
 const q=courierRecord(),ready=courierReady(q),available=(state.cityServices||[]).filter(p=>courierEvidence[p.id]);
 showModal('<small>THE MISSING COURIER · FLOOR '+state.floor+'</small><h2>A delivery gone wrong</h2><p>Jun’s courier disappeared while investigating a missing medical shipment. Someone altered the collection records. Find out what happened before choosing who receives the evidence.</p><p>'+ (q.outcome?'Case closed: '+crawlerFactions[q.outcome].name:q.started?'Evidence '+q.evidence.length+'/'+Math.min(3,available.length):'Investigation not started')+'</p>'+available.map(p=>'<p><b>'+cityServices[p.id].name+'</b> · '+(q.evidence.includes(p.id)?courierEvidence[p.id]:'Not interviewed')+'</p>').join('')+(!q.started?button('courierStart','Accept investigation',available.length<2):!q.outcome&&site.id==='tavern'?button('courierClue','Record Jun’s account',q.evidence.includes('tavern'))+ (courierEvidenceReady(q)&&!q.rescued?(q.hideout?'<p>Search the unmarked cache near X '+q.hideout.x+' / Y '+q.hideout.y+'. '+(q.guardDefeated?'Free the captive.':'Defeat the guard.')+'</p>':button('courierLocate','Trace the shipment to its hiding place')):'')+(q.escort?'<p>Escort: '+(q.escort.failed?'Courier lost':q.escort.arrived?'Arrived safely':'Return to Jun · HP '+q.escort.hp+'/'+q.escort.max)+'</p>':'')+button('courierSalvage','Return records to Sound Salvage · 45 gold',!ready)+button('courierNight','Sell records to Night Shift · 75 gold',!ready)+button('courierLantern','Request Lantern Pact review · 35 gold + Silver box',!ready):'')+button('courierClose','Back'));
 if($('#courierStart'))$('#courierStart').onclick=()=>{if(!courierAccess(site))return;q.started=true;persistCampaign();courierMenu(site)};
 if($('#courierClue'))$('#courierClue').onclick=()=>{courierCollect(site);courierMenu(site)};if($('#courierLocate'))$('#courierLocate').onclick=()=>{locateCourierHideout(q,site);courierMenu(site)};
 for(const [id,choice] of [['courierSalvage','salvage'],['courierNight','night'],['courierLantern','lantern']])if($('#'+id))$('#'+id).onclick=()=>{if(courierResolve(site,choice)){render();courierMenu(site)}};
 $('#courierClose').onclick=()=>cityTavern(site);
}
function courierInterview(site){
 const q=state.cityInvestigations?.[state.floor];if(!q?.started||q.outcome||!courierEvidence[site.id]||q.evidence.includes(site.id)){cityServiceInteract(site,true);return}
 showModal('<small>THE MISSING COURIER</small><h2>'+cityServices[site.id].npc+'</h2><p>'+courierEvidence[site.id]+'</p>'+button('courierRecordClue','Record testimony')+button('courierShop','Continue to merchant'));
 $('#courierRecordClue').onclick=()=>{if(courierCollect(site))notify('Investigation evidence recorded');cityServiceInteract(site,true)};$('#courierShop').onclick=()=>cityServiceInteract(site,true);
}
function cityTavern(site){
 const cost=12,heal=Math.ceil(state.maxHp*.35);
 showModal('<small>THE LAST LANTERN</small><h2>Jun the innkeeper</h2><p>Hot food and rumors from this floor. This tavern is not a safe room.</p>'+button('cityMeal',site.meal?'Meal already purchased':'Buy a meal · 12 gold · Restore '+heal+' HP',site.meal||state.gold<cost||!canEatMeal(state))+button('cityRumor','Ask about local trouble')+button('cityQuest','Local contract: Clear the supply lane')+button('cityDice','Play Seven Bells dice')+button('cityCourier','Investigation: The missing courier')+button('cityTavernBack','Leave'));
 $('#cityMeal').onclick=()=>{if(site.meal||state.gold<cost||!canEatMeal(state)||!near(site,1.6)||partyGuest())return;site.meal=true;state.gold-=cost;restoreHealth(heal);refillHunger(state,50);persistCampaign();render();cityTavern(site)};
 $('#cityRumor').onclick=()=>{showModal('<h2>Local rumors</h2><p>'+safeAttr(relayFloors[state.floor-1][1])+'</p><p>Sound Salvage and Night Shift compete for supplies. Check their standings before accepting a contract.</p>'+button('cityRumorBack','Back'));$('#cityRumorBack').onclick=()=>cityTavern(site)};
 $('#cityCourier').onclick=()=>courierMenu(site);$('#cityDice').onclick=()=>cityDiceMenu(site);$('#cityQuest').onclick=()=>cityQuestMenu(site);$('#cityTavernBack').onclick=closeModal;
}
const cityInteriorFurniture={market:[[2,3],[3,3],[9,3],[10,3]],guild:[[2,3],[10,3],[3,5],[9,5]],tavern:[[2,4],[3,4],[9,4],[10,4],[3,6],[9,6]],supplies:[[2,3],[2,4],[10,3],[10,4]],forge:[[2,3],[3,3],[9,3],[10,3],[10,4]],shadow:[[2,3],[3,3],[9,3],[10,3]],pit:[[2,3],[10,3],[2,5],[10,5]]};
function interiorSite(){return state.cityInterior?.floor===state.floor?(state.cityServices||[]).find(p=>p.id===state.cityInterior.id):null}
function cityInteriorWalkable(id,x,y){return x===6&&y===8||x>=1&&x<=11&&y>=2&&y<=7&&!(x===6&&y===2)&&!(cityInteriorFurniture[id]||[]).some(([a,b])=>a===x&&b===y)}
function recordMapCityVisit(s,site){
 if(!site||!Object.hasOwn(cityServices,site.id)||s.cityServiceFloor!==s.floor||!(s.cityServices||[]).some(p=>p.id===site.id&&p.x===site.x&&p.y===site.y))return false;
 const visits=(s.mapCityVisits??={}),floorVisits=(visits[s.floor]??={});
 if(floorVisits[site.id]===true)return false;
 floorVisits[site.id]=true;return true;
}
function enterCityInterior(site){
 if(state.dead||bossFight||state.hall||state.cityInterior||state.cityServiceFloor!==state.floor||!near(site,1.6)||!(state.cityServices||[]).includes(site))return;
 if(partyGuest()){if(recordMapCityVisit(state,site))persistCampaign();notify('Landmark marked. The host handles city services.');return}
 if(activeCourier()){notify('Escort the courier to Jun before entering a building.');return}
 if(window.DCKNet?.inRoom){cityServiceInteract(site);return}
 recordMapCityVisit(state,site);
 state.cityInterior={id:site.id,floor:state.floor,x:6,y:7};step=null;clearMovement();visualX=6;visualY=7;persistCampaign();render();
}
function leaveCityInterior(update=true){
 if(!state.cityInterior)return;state.cityInterior=null;step=null;clearMovement();visualX=state.x;visualY=state.y;cameraX=null;if(update){persistCampaign();render()}
}
const cityInteriorThemes={
 market:{floor:'#665746',alt:'#5b4c3c',wall:'#40362e',wood:true},guild:{floor:'#414555',alt:'#383b49',wall:'#292e3b'},tavern:{floor:'#624631',alt:'#573d2c',wall:'#3e2b25',wood:true},supplies:{floor:'#4b5146',alt:'#41473d',wall:'#303830'},forge:{floor:'#48464a',alt:'#3d3a3e',wall:'#2d292d'},shadow:{floor:'#383347',alt:'#302b3d',wall:'#252232'},pit:{floor:'#654e3d',alt:'#594437',wall:'#382b29'}
};
function cityInteriorFlame(g,x,y,now,forge=false){
 const t=ambientMotion.matches?0:Math.floor(now/115),f=2+(t%3),radius=forge?62:43;g.save();
 const glow=g.createRadialGradient(x,y,2,x,y,radius);glow.addColorStop(0,forge?'#ff9a4b66':'#ffc47355');glow.addColorStop(1,'#ff8b3000');g.fillStyle=glow;g.fillRect(x-radius,y-radius,radius*2,radius*2);
 g.fillStyle='#6a302b';g.fillRect(x-8,y-2,16,6);g.fillStyle='#e77535';g.fillRect(x-6,y-9-f,12,10+f);g.fillStyle='#ffd378';g.fillRect(x-3,y-7,6,8);g.fillStyle='#fff0b4';g.fillRect(x-1,y-3,2,4);
 if(!ambientMotion.matches)for(let i=0;i<3;i++){const n=(t+i*5)%14;g.fillStyle='#ffac55';g.fillRect(x-6+(i*5+t)%13,y-12-n,1,2)}g.restore();
}
function cityFurnitureArt(g,id,x,y,color,index){
 const px=x*32,py=y*32;const rect=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(px+a,py+b,w,h)};
 rect(1,23,30,8,'#17151b88');
 if(id==='tavern'){rect(3,5,26,20,'#382820');rect(2,3,28,18,'#8d603d');rect(4,5,24,2,'#b28654');rect(8,8,7,7,'#d3b67b');rect(20,7,5,8,'#b7a784');rect(21,8,3,3,'#e6c58b')}
 else if(id==='forge'){rect(2,5,28,24,'#28262b');rect(4,4,24,8,'#727078');rect(8,12,16,6,'#47454d');rect(11,18,10,8,'#65616a');rect(4,3,22,2,'#a7a1a1')}
 else if(id==='pit'){rect(3,4,26,24,'#422e29');rect(3,4,26,4,'#a97c4a');rect(5,11,22,3,'#76533a');rect(5,19,22,3,'#76533a')}
 else{rect(2,3,28,26,'#29242b');rect(3,4,26,4,color);for(let k=0;k<3;k++){rect(4,10+k*6,24,2,'#876c4e');rect(6+k*2,7+k*6,6,5,['#c7ab73','#7a9b8e','#aaa1bc'][k]);rect(19,7+k*6,5,5,'#9b785b')}}
}
const tavernPatrons=[{name:'Mae',x:2,y:4,line:'I traded my last good blade for food. Now I am saving for another.'},{name:'Cal',x:10,y:4,line:'The Iron Pit is no friendly sparring match. Guard when the opponent winds up.'}];
function tavernPatronTalk(p){
 dialogueFrame(p.name,p.line,crawlerProfile(state.floor,121+tavernPatrons.indexOf(p)),[{label:'Ask about this floor',run:()=>dialogueFrame(p.name,relayFloors[state.floor-1][1],crawlerProfile(state.floor,121+tavernPatrons.indexOf(p)),[{label:'Leave',run:closeModal}])},{label:'Leave',run:closeModal}],'TAVERN PATRON');
}
let cityAmbientAt=0;
function cityAmbient(site,now){
 if(!sound||audio?.state!=='running'||document.hidden||modalOpen()||state.dead||now<cityAmbientAt)return;
 cityAmbientAt=now+(site.id==='forge'?2300:site.id==='tavern'?4200:6500);
 if(!['forge','tavern','pit'].includes(site.id))return;
 try{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type='triangle';o.frequency.setValueAtTime(site.id==='forge'?720:site.id==='pit'?96:240,t);o.frequency.exponentialRampToValueAtTime(site.id==='forge'?390:site.id==='pit'?65:130,t+.14);g.gain.setValueAtTime(.014,t);g.gain.exponentialRampToValueAtTime(.0001,t+.18);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.2);o.onended=()=>{o.disconnect();g.disconnect()}}catch{}
}
function drawMerchantWork(g,site,now){
 const phase=ambientMotion.matches?0:Math.sin(now/280),x=223,y=88;
 g.save();g.translate(x,y);
 if(site.id==='forge'){g.fillStyle='#98785a';g.fillRect(0,-3+phase*3,3,13);g.fillStyle='#9c9da1';g.fillRect(-4,-6+phase*3,11,5)}
 else if(site.id==='tavern'){g.fillStyle='#b6a17f';g.fillRect(0,-1,8,10);g.fillStyle='#e1d0a0';g.fillRect(1,0,6,3);g.fillStyle='#d1b69a';g.fillRect(-4+phase*2,3,5,4)}
 else {g.fillStyle='#c1ac88';g.fillRect(-2,3,9,5);g.fillStyle='#665847';g.fillRect(phase*2,4,4,1)}
 g.restore();
}
function drawCityInterior(){
 const h=state.cityInterior,site=interiorSite();if(!site)return;const a=cityServices[site.id],theme=cityInteriorThemes[site.id],g=ctx,now=performance.now(),depth=interiorDepthQueue();
 g.fillStyle='#101318';g.fillRect(0,0,canvas.width,canvas.height);
 const cw=canvas.clientWidth||canvas.width,ch=canvas.clientHeight||canvas.height,scale=Math.min(cw/416,ch/320),sx=scale*canvas.width/cw,sy=scale*canvas.height/ch;
 g.save();g.translate((canvas.width-416*sx)/2,(canvas.height-320*sy)/2);g.scale(sx,sy);g.imageSmoothingEnabled=false;
 g.fillStyle=theme.wall;g.fillRect(16,16,384,272);
 for(let y=2;y<=7;y++)for(let x=1;x<=11;x++){const px=x*32,py=y*32;g.fillStyle=(x+y)%2?theme.floor:theme.alt;g.fillRect(px,py,31,31);g.fillStyle='#211b202d';if(theme.wood){for(let j=8;j<32;j+=8)g.fillRect(px,py+j,31,1)}else{g.fillRect(px+4,py+5,5,1);g.fillRect(px+19,py+23,7,1)}}
 g.fillStyle='#17171f';g.fillRect(24,46,368,9);g.fillStyle=a.color;g.fillRect(32,32,352,15);g.fillRect(176,100,64,5);
 for(const x of [26,378]){g.fillStyle='#746453';g.fillRect(x,55,12,189);g.fillStyle='#332c2b';g.fillRect(x+8,55,4,189)}
 g.fillStyle='#6a5540';g.fillRect(160,228,96,9);g.fillRect(192,256,32,32);
 if(site.id==='pit'){g.strokeStyle='#c08c58';g.lineWidth=2;g.strokeRect(126,138,164,81);g.strokeRect(131,143,154,71)}
 if(site.id==='guild'||site.id==='shadow'){g.fillStyle=a.color;g.fillRect(154,149,108,62);g.strokeStyle='#b5a17d';g.strokeRect(158,153,100,54)}
 for(const [i,[x,y]] of (cityInteriorFurniture[site.id]||[]).entries())depth.add(y+.84,()=>cityFurnitureArt(g,site.id,x,y,a.color,i));
 if(site.id==='tavern'||site.id==='forge'){g.fillStyle='#241d22';g.fillRect(43,55,46,35);g.fillStyle='#8a6a54';g.fillRect(43,55,46,5);cityInteriorFlame(g,66,81,now,site.id==='forge')}
 for(const x of [113,303])cityInteriorFlame(g,x,59,now);
 g.fillStyle='#423026';g.fillRect(144,112,128,10);g.fillStyle='#a58a61';g.fillRect(144,110,128,5);
 if(site.id==='tavern')for(const [i,p] of tavernPatrons.entries()){const bob=ambientMotion.matches?0:Math.sin(now/650+i)*.8;depth.add(p.y+.85,()=>{g.drawImage(crawlerPose('down',0,crawlerProfile(state.floor,121+i),{}),p.x*32+4,p.y*32-9+bob,24,32);g.fillStyle='#d9c6a0';g.font='9px monospace';g.textAlign='center';g.fillText(p.name,p.x*32+16,p.y*32-13)})}
 g.drawImage(crawlerPose('down',0,crawlerProfile(state.floor,100+Object.keys(cityServices).indexOf(site.id)),{}),196,64,24,32);drawMerchantWork(g,site,now);cityAmbient(site,now);
 g.textAlign='center';g.font='bold 11px monospace';g.fillStyle='#efdbac';g.fillText(a.npc,208,61);g.fillText(a.name.toUpperCase(),208,29);g.fillText('EXIT',208,280);
 const x=step?(visualX??h.x):h.x,y=step?(visualY??h.y):h.y;depth.add(y+.84,()=>drawHero(x,y));depth.flush();
 g.restore();
}
function cityServiceInteract(site,skipInterview=false){
 if(state.cityHostility?.[state.floor]?.attacks){notify('CITY SERVICES DENIED · You are hostile to this settlement.');return}
 if(!skipInterview&&site.id!=='tavern'&&state.cityInvestigations?.[state.floor]?.started&&!state.cityInvestigations[state.floor].outcome&&courierEvidence[site.id]&&!state.cityInvestigations[state.floor].evidence.includes(site.id)){courierInterview(site);return}
 if(partyGuest()){notify('The host handles city services.');return}
 recordMapCityVisit(state,site);persistCampaign();
 if(site.id==='market')cityMarket();else if(site.id==='guild')factionBoard();else if(site.id==='tavern')cityTavern(site);else if(site.id==='supplies')citySupplyMenu(site);else if(site.id==='forge'||site.id==='shadow')cityGearMenu(site);else if(site.id==='pit')cityPitMenu(site);
}
function drawCityServices(visible){
 if(state.chapter!=='mine'||state.cityServiceFloor!==state.floor)return;
 for(const p of state.cityServices||[]){if(!visible(p.x,p.y)||!seen[p.y]?.[p.x])continue;const x=p.x*TILE,y=p.y*TILE,a=cityServices[p.id];ctx.save();ctx.fillStyle='#332e2c';ctx.fillRect(x-3,y+3,38,28);ctx.fillStyle=a.color;ctx.fillRect(x-3,y+3,38,7);ctx.fillStyle='#d8b47a';ctx.fillRect(x+3,y+14,8,8);ctx.fillStyle='#211d20';ctx.fillRect(x+16,y+12,12,19);ctx.fillStyle=a.color;if(p.id==='forge'){ctx.fillRect(x+26,y-6,7,17);ctx.fillStyle='#e7a35b';ctx.fillRect(x+5,y+15,5,5)}else if(p.id==='tavern'){ctx.fillRect(x-5,y+3,42,5);ctx.fillStyle='#dbbc77';ctx.fillRect(x+3,y+12,8,8)}else if(p.id==='pit'){ctx.fillRect(x-5,y+1,5,29);ctx.fillRect(x+32,y+1,5,29)}else if(p.id==='guild'){ctx.fillRect(x+1,y-5,30,7)}else if(p.id==='shadow'){ctx.fillStyle='#262331';ctx.fillRect(x-3,y+3,38,7)}else{ctx.fillRect(x-4,y+7,39,4)}ctx.font='9px monospace';ctx.textAlign='center';ctx.fillStyle='#e7d8b6';ctx.fillText(a.name.toUpperCase(),x+16,y-8);const district=cityDistrict(p);if(district){ctx.fillStyle=factionCampArt[district].color;ctx.fillRect(x-7,y+8,4,16);ctx.fillRect(x-7,y+8,9,6)}ctx.restore()}
}
function cityMarket(){
 const stock=(state.tradeInventory||[]).filter(i=>i.qty>0);
 const value=i=>marketResale(i,state.floor);
 showModal('<small>'+safeAttr(names[state.floor-1])+'</small><h2>City exchange</h2><p>Gold: '+state.gold+' · Items marked For sale</p>'+stock.map((i,n)=>'<button class="widebtn" data-sell="'+n+'">'+safeAttr(i.name)+' ×'+i.qty+' · '+value(i)+' gold each</button>').join('')+(stock.length?'':'<p>Move items to For sale in your backpack.</p>')+'<button class="widebtn" id="leaveMarket">Leave exchange</button>');
 $$('[data-sell]').forEach(b=>b.onclick=()=>{const i=stock[Number(b.dataset.sell)];if(!i||i.qty<1)return;i.qty--;state.gold+=value(i);persistCampaign();render();cityMarket()});
 $('#leaveMarket').onclick=closeModal;
}
function spawnBoss(x,y){let brood=state.floor%9===6,phantom=state.floor%9===0,hp=brood?155+state.floor*22:phantom?145+state.floor*24:130+state.floor*20;let b={type:'enemy',name:brood?'The Brood Matriarch':phantom?'The Hollow Regent':'The Ossuary Warden',sprite:brood?'spider-boss':phantom?'wraith':'bone-champion',x,y,hp,max:hp,atk:14+state.floor*2,xp:100+state.floor*10,icon:'♛',cool:0,alive:true,boss:true};if(state.floor===3)Object.assign(b,{name:'Pip, Keeper of the Cage',sprite:'goblin',small:true,hp:48,max:48,atk:5});
if(state.floor===12)Object.assign(b,{name:'The Cinder Inquisitor',sprite:'shaman'});if(state.floor===15)Object.assign(b,{name:'The Iron Magistrate',sprite:'bone-champion'});if(state.floor===FINAL_FLOOR)b.name='The Last Bellkeeper';
const balance=guardianBalance(state.floor);Object.assign(b,{hp:balance.hp,max:balance.hp,atk:balance.atk,armor:balance.armor,xp:balance.xp,balanceVersion:1});entities.push(b);state.boss=entities.length-1;$('#bossbar').classList.add('hidden');$('#bossName').textContent=b.name;}
function tile(x,y){return tiles[y]?.[x]??0}function solid(x,y){return !!state.hiddenSocietyStructures?.some(p=>p.blocked?.some(q=>q.x===x&&q.y===y))||!!state.breakables?.some(p=>p.x===x&&p.y===y&&p.solid&&!p.broken)||!!state.scenery?.some(p=>p.art<3&&p.x===x&&p.y===y)||(tile(x,y)!==1&&tile(x,y)!==3)||!!(bossFight&&state.arena?.gates?.some(g=>g.x===x&&g.y===y))}
let mapRevealRevision=0;function markMapSeen(x,y){if(!seen[y][x]){seen[y][x]=true;mapRevealRevision++}}
function crawlerSight(from,to,radius,wallglass,opaque){
 if(Math.hypot(to.x-from.x,to.y-from.y)>radius)return false;
 if(wallglass)return true;
 return enemyLineOfSight(from,to,(x,y)=>!(x===to.x&&y===to.y)&&opaque(x,y));
}
function sightOpaque(x,y){return tile(x,y)===0||tile(x,y)===2||!!sanctuaryAt(x,y)||!!(bossFight&&state.arena?.gates?.some(g=>g.x===x&&g.y===y))}
function crawlerLineClear(x,y){return state.chapter!=='mine'||enemyLineOfSight(state,{x,y},(a,b)=>sightOpaque(a,b))}
let sightCache=new Map(),sightKey='',sightAt=-Infinity,sightTiles=null;
function fieldSight(x,y){
 if(state.chapter!=='mine'||state.hall)return true;
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=W||y>=H)return false;
 const wallglass=state.wallglassSteps>0,rad=wallglass?8:state.torchTurns>0?7:5,now=performance.now(),key=state.x+'/'+state.y+'/'+rad+'/'+Number(wallglass)+'/'+mapRevealRevision;
 if(sightTiles!==tiles||key!==sightKey||now-sightAt>120){sightCache.clear();sightKey=key;sightAt=now;sightTiles=tiles}
 const k=y*W+x;if(!sightCache.has(k))sightCache.set(k,crawlerSight(state,{x,y},rad,wallglass,sightOpaque));
 return sightCache.get(k);
}
function reveal(){
 if(state.hall)return;
 sightCache.clear();sightKey='';
 const rad=state.wallglassSteps>0&&state.chapter==='mine'?8:state.torchTurns>0?7:5;
 const pending=[];
 // Remembered terrain never needs another discovery ray. Live markers still use fieldSight.
 // Batch new discoveries so the map revision cannot invalidate the sight cache mid-scan.
 for(let y=Math.max(0,state.y-rad);y<=Math.min(H-1,state.y+rad);y++)for(let x=Math.max(0,state.x-rad);x<=Math.min(W-1,state.x+rad);x++){
  if(!seen[y][x]&&Math.hypot(x-state.x,y-state.y)<=rad&&fieldSight(x,y))pending.push([x,y]);
 }
 for(const [x,y] of pending)markMapSeen(x,y);
}
function feed(s){let d=new Date(),tm=d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});state.feed.unshift({tm,s});state.feed=state.feed.slice(0,30);renderFeed()}
function ai(s,voiceKind='ambient'){caption("Underfloor",s,false,voiceKind);$('#aiLine').textContent='“'+s+'”'}function notify(s){let t=$('#toast');t.textContent=s;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),1600)}
function beep(f=180,d=.07,type='square'){if(!sound)return;try{audio??=new(window.AudioContext||window.webkitAudioContext)();let o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.035,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+d);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+d)}catch(e){}}
function move(dx,dy,start=performance.now()){if(Math.abs(dx)+Math.abs(dy)!==1||!Number.isInteger(dx)||!Number.isInteger(dy)||window.DCKNet?.recovering)return;if(pauseStarted!==null||bossFight||state.dead||step||modalOpen())return;state.facing=dx<0?'left':dx>0?'right':dy<0?'up':'down';const pos=state.cityInterior||state.hall||state;let nx=pos.x+dx,ny=pos.y+dy;if(state.cityInterior){if(!cityInteriorWalkable(state.cityInterior.id,nx,ny))return;step={x:pos.x,y:pos.y,nx,ny,start,duration:strideDuration()};stepCount++;return}if(state.hall&&!sanctuaryWing()&&nx===6&&ny===8&&personalMenusLocked()){leaveHall();return}if(!state.hall&&submerged(nx,ny)){notify('High water · use the dry ledge or wait for low tide.');return}if(state.hall?!hallWalkable(nx,ny):solid(nx,ny)||entities.some(e=>e.type==='enemy'&&e.alive&&e.x===nx&&e.y===ny))return;step={x:pos.x,y:pos.y,nx,ny,start,duration:strideDuration()};stepCount++;return;}function finishStep(nx,ny,running=false){
if(state.cityInterior){state.cityInterior.x=nx;state.cityInterior.y=ny;if(ny===8){leaveCityInterior();return}persistCampaign();render();return}
if(state.hall){if(sanctuaryWing()&&nx===6&&ny===8){switchSanctuaryWing(null);return}const door=!sanctuaryWing()&&activeSanctuaryDoors().find(p=>p.x===nx&&p.y===ny);if(door){switchSanctuaryWing(door.wing);return}if(ny===8&&personalMenusLocked()){leaveHall();return}setPetTile(state.hall);state.hall.x=nx;state.hall.y=ny;if(ny===8){leaveHall();return}persistCampaign();render();return}

if(entities.some(e=>e.type==='enemy'&&e.alive&&e.x===nx&&e.y===ny))return;
if(state.chapter==='descent'){if(entranceFlight(ny))window.dungeonSceneEffect?.('stair');state.x=nx;state.y=ny;if(ny>=20&&!state.entranceMessage){state.entranceMessage=true;caption('The Underfloor AI','The guild master survived twelve floors. His mistakes were expensive. Listen carefully.',true)}if(tile(nx,ny)===3)enterHall(state.sanctuaries[0]);else persistCampaign();return}
if(state.chapter==='surface'){
setPetTile(state);state.x=nx;state.y=ny;
state.surfaceBeats??={};
 if(ny>=9&&!state.surfaceBeats.shock){state.surfaceBeats.shock=true;caption('Internal monologue','This cannot be real. There was a building here a minute ago.',true);beep(55,.35,'triangle')}
 if(ny>=11&&!state.surfaceBeats.quake){state.surfaceBeats.quake=true;surfaceAftershock()}
 if(ny>=17&&!state.surfaceBeats.quake2){state.surfaceBeats.quake2=true;surfaceAftershock()}
 if(ny>=15&&!state.surfaceBeats.silence){state.surfaceBeats.silence=true;caption('Internal monologue','No sirens now. Just that voice. Where is everybody?',true)}
 if(ny>=20&&!state.surfaceBeats.threshold){state.surfaceBeats.threshold=true;caption('The Underfloor AI','That entrance is open. The city is not getting any safer.',true);beep(75,.6,'sine');notify('DUNGEON ENTRANCE DETECTED')}

if(tile(nx,ny)===3){persistCampaign();showModal('<h2>Cross the threshold?</h2><p>Behind you, Seattle lies in ruins. Ahead, the stairs disappear into darkness. Once you enter, you cannot return to the surface.</p><button class="widebtn" id="surfaceEnter">Descend into the dungeon</button><button class="widebtn" id="surfaceStay">Stay on the surface</button>');$('#surfaceEnter').onclick=()=>{closeModal();buildEntranceHallway()};$('#surfaceStay').onclick=()=>{state.y=21;visualY=21;step=null;closeModal();persistCampaign();render()};}else persistCampaign();
return}
const shelter=state.sanctuaries?.find(q=>(q.door?.x===nx&&q.door.y===ny)||q.room&&q.door&&sanctuaryAt(nx,ny)===q||!q.room&&q.x===nx&&q.y===ny);if(shelter){enterHall(shelter);return}let wasSafe=sanctuaryAt(state.x,state.y);if(state.relay)state.relay.trail={x:state.x,y:state.y};rememberAllyStep(state.x,state.y);setPetTile(state);state.x=nx;state.y=ny;if(running&&!state.bike?.mounted&&!partyGuest())emitRunningNoise(nx,ny);rideWear();triggerHazard(nx,ny);if(state.dead)return;approachCreatureNests();expeditionStep();if(wasSafe&&!sanctuaryAt(nx,ny))notify('LEFT SAFE ROOM');if(!wasSafe&&sanctuaryAt(nx,ny)){notify('SAFE ROOM — ATTACKS DISABLED');ridiculous('Even Cowards Need a Break')}walkUntil=performance.now()+340;state.steps++;if(state.steps===50)ridiculous('Congratulations, You Have Legs');if(state.steps===1000)ridiculous('Certified Corridor Enthusiast','Legendary');if(state.steps===250)ridiculous('The Dungeon Is Not a Treadmill','Silver');if(Math.random()<.002)ridiculous('Suspiciously Competent Wandering');if(state.torchTurns>0)state.torchTurns--;if(state.wallglassSteps>0){state.wallglassSteps--;if(!state.wallglassSteps)notify('Wallglass vision faded.')}reveal();if(tile(nx,ny)===3){nextFloor();return}if(Math.random()<.05)ai(quips[Math.floor(Math.random()*quips.length)]);render();}
function nearby(){return entities.filter(e=>e.alive&&Math.hypot(e.x-state.x,e.y-state.y)<=1.65).sort((a,b)=>Math.hypot(a.x-state.x,a.y-state.y)-Math.hypot(b.x-state.x,b.y-state.y))[0]}
let bossFight=null;
const guardianDialogue={3:['You hear the chains? Every one holds a debt.','The cage will not open for you.'],6:['Little intruder. My brood has been hungry.','Every thread leads back to me.'],9:['I have worn a thousand faces. Yours will be next.','Even your reflection fears me.'],12:['The court finds you guilty of breathing.','Let the fire deliver its verdict.'],15:['You stand before the last tribunal.','Your armor is no defense against judgment.'],18:['One bell remains. Will it ring for you?','No one leaves the final echo.']};
function syncGuardianHud(){
 const bar=$('#bossbar');
 if(state.dead||state.hall||(state.arena&&!inArena(state.x,state.y))){
  bar.classList.add('hidden');
  return;
 }
 let boss=bossFight?.e;
 if(partyGuest()){
  const target=entities[partyEncounter?.index];
  // Older saves may lack arena geometry. Use the party combat range in that case.
  const inRoom=target?.boss&&(state.arena||Math.hypot(state.x-target.x,state.y-target.y)<=3);
  boss=inRoom?{...partyEncounter,boss:true,alive:partyEncounter.hp>0}:null;
 }
 if(!boss?.boss||!boss.alive){
  bar.classList.add('hidden');
  return;
 }
 $('#bossName').textContent=boss.name;
 $('#bossHp').style.width=100*boss.hp/boss.max+'%';
 $('#bossHpText').textContent=`${Math.max(0,boss.hp)} / ${boss.max}`;
 bar.classList.remove('hidden');
}
function beginBoss(e){if(e.passiveGrub||bossFight||state.dead||(modalOpen()&&!exposedBackpack())||sanctuaryAt(state.x,state.y)||(e.boss&&state.arena&&!inArena(state.x,state.y)))return;if(exposedBackpack())interruptBackpack();leaveCityInterior(false);bossFight={e,group:[],roundId:crypto.randomUUID().replace(/-/g,''),partyActions:{},turn:1,log:e.paidHunter?'An off-world hunter has paid to enter the dungeon. You are the quarry.':e.boss?'The arena seals.':'The '+e.name.toLowerCase()+' advances.',speech:e.paidHunter?'Your species has a price. I intend to collect.':e.boss?(guardianDialogue[state.floor]?.[0]||'You shall not pass.'):e.optionalMiniboss?'You entered my territory, crawler. Turn back while you can.':e.localBoss?'You found my hiding place. Now pay the price.':e.hostileCrawler?({Vanguard:'Your guard will break.',Arcanist:'Let us see how much mana you have left.',Reaver:'No mercy down here.',Ranger:'I never miss twice.',Alchemist:'Try not to breathe too deeply.',Sentinel:'You will not get through my armor.'}[e.profile?.job]||'Your supplies are mine.'):null};step=null;visualX=state.x;visualY=state.y;joyX=joyY=0;if(e.boss||e.localBoss)guardianWarning();syncGuardianHud();bossScreen();if(e.boss||e.localBoss)ai('Boss battle. Get ready.', 'priority');persistCampaign();sendPartyWorld()}
function guardianWarning(){
 const old=document.getElementById('guardianWarning');if(old)old.remove();
 const banner=document.createElement('div');banner.id='guardianWarning';banner.setAttribute('role','alert');
 banner.textContent='⚠ GET READY TO BATTLE ⚠';
 Object.assign(banner.style,{position:'fixed',top:'15%',left:'5%',width:'90%',boxSizing:'border-box',zIndex:'99999',textAlign:'center',padding:'18px 8px',background:'#780c18',color:'#fff',border:'3px solid #ff7373',fontSize:'clamp(16px,5vw,30px)',fontWeight:'900',pointerEvents:'none',boxShadow:'0 0 24px #d33'});
 document.body.appendChild(banner);
 if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&banner.animate)banner.animate([{background:'#780c18'},{background:'#c52132'},{background:'#780c18'}],{duration:750,iterations:3});
 setTimeout(()=>banner.remove(),2300);
}
function encounterAllies(b){
 if(b.e.cityPit||b.e.courierGuard||b.e.courierAmbush||b.e.allyNemesis||b.e.allyCaptor)return [];
 if(b.e.campRaid&&!partyGuest()){b.group=entities.map((e,i)=>({e,i})).filter(({e})=>e!==b.e&&e.alive&&e.hp>0&&e.campRaid===b.e.campRaid).map(({i})=>i);return b.group.map(i=>entities[i])}
 if(b.e.boss||b.e.localBoss||partyGuest()||state.floor<2)return [];
 b.group??=[];
 if(b.recruitTurn!==b.turn&&(b.turn===1||b.turn%3===0)){
 b.recruitTurn=b.turn;
 const nearby=entities.map((e,i)=>({e,i})).filter(({e,i})=>e.alive&&e.type==='enemy'&&!e.boss&&!e.passiveGrub&&!e.campRaid&&!e.cityPit&&!e.courierGuard&&!e.courierAmbush&&!e.allyNemesis&&!e.allyCaptor&&e!==b.e&&!b.group.includes(i)&&!sanctuaryAt(e.x,e.y)&&Math.hypot(e.x-state.x,e.y-state.y)<=3.5+Math.min(2,state.floor/6)&&crawlerLineClear(e.x,e.y));
 const cap=floorDifficulty(state.floor).reinforcements;
 for(const {i} of nearby.slice(0,Math.max(0,cap-b.group.filter(i=>entities[i]?.alive).length)))b.group.push(i);
 }
 return b.group.map(i=>entities[i]).filter(e=>e?.alive&&!e.passiveGrub&&e!==b.e);
}
function isPackPredator(e){
 return /^(dingo|rail-hound|ash-jackal|sewer-rat)$/.test(e.sprite||'');
}
function earlyEnemyIntent(e,turn){
 const cycle=(Math.max(1,turn)-1)%3;
 const moves={'sewer-rat':['QUICK BITE','SCRATCH','LUNGING BITE'],goblin:['CLUB SWING','DEFENSIVE STANCE','HEAVY SWING'],'pack-llama':['SPIT','HOOF KICK','BODY CHARGE'],beetle:['MANDIBLE SNAP','DEFENSIVE STANCE','SHELL RAM'],'rust-mite':['QUICK BITE','SCUTTLE STRIKE','LUNGING BITE']};
 return moves[e.sprite]?.[cycle]||null;
}
function enemyIntentMultiplier(intent){
 return ({'AIMED SHOT':1.5,'DEVASTATING STRIKE':1.7,'ENRAGED ATTACK':1.25,'DEFENSIVE STANCE':.5,'QUICK BITE':.85,'SCRATCH':.75,'LUNGING BITE':1.45,'CLUB SWING':1,'HEAVY SWING':1.55,'SPIT':.65,'HOOF KICK':1.2,'BODY CHARGE':1.45,'MANDIBLE SNAP':1,'SHELL RAM':1.4,'SCUTTLE STRIKE':.85})[intent]??1;
}
function bossIntent(b){
 if(b.e.optionalMiniboss)return b.turn%3===0?b.e.signature:'Standard attack';
 if(b.e.hostileCrawler&&b.e.profile){
   const job=b.e.profile.job;
   const tactics={Vanguard:'ARMOR SHATTER',Arcanist:'MANA DRAIN',Reaver:'DEVASTATING STRIKE',Ranger:'AIMED SHOT',Alchemist:'SICKENING MIST',Sentinel:'DEFENSIVE STANCE'};
   if(b.turn%3===2&&Object.hasOwn(tactics,job))return tactics[job];
   if(job==='Survivor'&&b.turn%4===2)return b.e.profile.gear?.weapon==='hammer'?'ARMOR SHATTER':'AIMED SHOT';
 }
 if(!b.e.boss){
   if(state.floor===1&&!b.e.localBoss&&!b.e.hostileCrawler&&!b.e.chief){const early=earlyEnemyIntent(b.e,b.turn);if(early)return early;}
   if(!b.e.localBoss&&!b.e.hostileCrawler&&state.floor>=4&&b.e.hp<=b.e.max*.35&&b.turn%3===1&&['bone-champion','skeleton','beetle','copper-golem','judgment-golem'].includes(b.e.sprite))return 'DEFENSIVE STANCE';
   if(state.floor>=3&&b.turn%3===0&&isPackPredator(b.e)&&(b.group||[]).some(i=>entities[i]?.alive&&entities[i].sprite===b.e.sprite))return 'PACK STRIKE';
   if(b.e.dread&&b.e.hp<=b.e.max*.45&&b.turn%2===0)return 'DEVASTATING STRIKE';
   const signature=newSpeciesIntent(b.e.sprite,b.turn);if(signature)return signature;
   if(b.turn%4===0&&state.floor>=7&&['bone-champion','skeleton','goblin'].includes(b.e.sprite))return 'DEFENSIVE STANCE';
   if(b.turn%4===2&&state.floor>=5&&['wraith','shaman'].includes(b.e.sprite))return 'SOUL SIPHON';
   if(b.turn%3===2&&state.floor>=4&&b.e.sprite==='spider')return 'VENOM BITE';
   if(b.e.chief==='bruiser'&&b.turn%3===0)return 'ARMOR SHATTER';
   if(b.e.chief==='hexer'&&b.turn%3===0)return 'MANA DRAIN';
   if(b.e.sprite==='mire-leprechaun'&&b.turn%2===0)return 'SICKENING MIST';
   if(b.e.sprite==='archer'&&b.turn%3===2)return 'AIMED SHOT';
   if(b.e.sprite==='shaman'&&b.turn%4===0)return 'MANA DRAIN';
   if(b.e.sprite==='spider'&&b.turn%4===0)return 'VENOM BITE';
 }
 return b.e.sprite==='wraith'&&b.turn%3===2?'MANA DRAIN':b.e.sprite==='bone-champion'&&b.turn%4===0?'ARMOR SHATTER':b.turn%3===0?'DEVASTATING STRIKE':b.e.sprite==='spider-boss'&&b.turn%2===0?'VENOM BITE':b.e.hp<b.e.max/2?'ENRAGED ATTACK':'Standard attack'}let animatingTurn=false;
const techniques={
 aegis:{name:'Aegis Break',floor:8,sub:'Aegis',cost:9,guard:true,scale:'armor',desc:'Power + twice armor + 12; guard the counterattack.'},
 juggernaut:{name:'Titan Charge',floor:8,sub:'Juggernaut',cost:9,scale:'health',desc:'Power + 30% maximum HP.'},
 stormcaller:{name:'Thunderfall',floor:8,sub:'Stormcaller',cost:12,scale:'magic',desc:'30 + triple spell damage + level.'},
 sage:{name:'Astral Surge',floor:8,sub:'Mana Sage',cost:10,scale:'mana',desc:'20 + 65% maximum MP + level.'},
 executioner:{name:'Final Verdict',floor:8,sub:'Executioner',cost:10,scale:'execution',desc:'Triple power; extra damage against weakened targets.'},
 bloodknight:{name:'Crimson Blade',floor:8,sub:'Blood Knight',cost:9,scale:'physical',heal:0.2,desc:'Twice power + 15; recover 20% of damage.'},
 deadeye:{name:'Perfect Shot',floor:8,sub:'Deadeye',cost:9,scale:'execution',desc:'Triple power; extra damage against weakened targets.'},
 pathfinder:{name:'Ambush',floor:8,sub:'Pathfinder',cost:8,scale:'physical',guard:true,desc:'Twice power + 15; guard counterattack.'},
 transmuter:{name:'Philosopher’s Fire',floor:8,sub:'Transmuter',cost:11,scale:'magic',desc:'30 + triple spell damage + level.'},
 medic:{name:'Restorative Burst',floor:8,sub:'Field Medic',cost:9,scale:'magic',heal:0.35,desc:'30 + triple spell damage + level; recover 35% of damage.'},
 commander:{name:'Citadel Bash',floor:8,sub:'Bulwark Commander',cost:9,scale:'armor',guard:true,desc:'Power + twice armor + 12; guard counterattack.'},
 avenger:{name:'Retribution',floor:8,sub:'Avenger',cost:9,scale:'physical',guard:true,desc:'Twice power + 15; guard counterattack.'},
  volley:{name:'Piercing volley',floor:4,job:'Ranger',cost:6,desc:'Deal twice your power + 3.'},
  catalyst:{name:'Catalytic burst',floor:4,job:'Alchemist',cost:7,desc:'Deal 20 damage plus twice spell bonus + level.'},
  bastion:{name:'Bastion strike',floor:4,job:'Sentinel',cost:6,desc:'Strike with power and armor, then guard.'},
  racial:{name:'Racial signature',floor:4,cost:7,desc:'Your race-specific attack. Unlock the second racial skill at rank 2.'},
  mend:{name:'Mend',floor:4,job:'Arcanist',cost:8,desc:'Restore health and treat injuries.'},
  brace:{name:'Shieldbreaker',floor:4,job:'Vanguard',cost:5,desc:'Strike for power + 6 + half your armor and guard the counterattack.'},
  rend:{name:'Rending blow',floor:4,job:'Reaver',cost:6,desc:'Strike for twice your power.'},
  bell:{name:'Bell chime',floor:6,cost:6,desc:'Deal 16 damage plus spell bonus + level.'},
  lunge:{name:'Driving lunge',floor:9,cost:8,desc:'Strike for twice your power + 4.'},
  tide:{name:'Undertow',floor:12,cost:12,desc:'Deal 32 damage plus twice spell bonus + level.'}
};
function learned(id){if(id==='racial')return !!state.identityLocked&&(state.racialRanks?.[1]||0)>=2;const a=techniques[id];return !!a&&state.floor>=a.floor&&(!a.job||a.job===state.specialization)&&(!a.sub||a.sub===state.subclass)}
function prepared(){return (state.spellLoadout||[]).filter(learned).slice(0,3)}
function abilityCost(id,p=state){return id==='racial'?(racialMoves[p.character?.race]?.[1]||7):techniques[id]?.cost||0}
function racialEffect(p=state){return ({
 Human:{guard:true},Elf:{magic:true},Dwarf:{guard:true},Cat:{},Dog:{guard:true},'Mutant Crab':{guard:true},Wizard:{magic:true},Zombie:{heal:.25}
 })[p.character?.race]||{}}
function techniqueDamage(id,p=state,target=bossFight?.e){
 const a=techniques[id],power=Math.max(1,p.power||1),armor=Math.max(0,p.armor||0),magic=Math.max(0,p.spellBonus||0),hp=p.maxHp||100,mp=p.maxMp||35,level=p.level||1;
 if(a?.scale){switch(a.scale){
 case 'armor':return power+2*armor+12;
 case 'health':return power+Math.floor(hp*.3);
 case 'magic':return 30+3*magic+level;
 case 'mana':return 20+Math.floor(mp*.65)+level;
 case 'execution':return power*3+(target?.hp<target?.max*.35?Math.floor(power*.5):0);
 case 'physical':return power*2+15;
 }}
 switch(id){
 case 'racial':return ({Human:power+Math.floor(hp*.15),Elf:24+2*magic+level,Dwarf:power+armor*2+8,Cat:power*2+8,Dog:power+level*2+10,'Mutant Crab':power+armor*2+14,Wizard:30+3*magic+level,Zombie:power*2+6})[p.character?.race]||power+10;
 case 'volley':return power*2+3;
 case 'catalyst':return 20+2*magic+level;
 case 'bastion':return power+armor+5;
 case 'brace':return power+6+Math.floor(armor*.5);
 case 'rend':return power*2;
 case 'bell':return 16+magic+level;
 case 'lunge':return power*2+4;
 case 'tide':return 32+2*magic+level;
 default:return 0;
 }
}
function moveName(id){return id==='racial'?(racialMoves[state.character?.race]?.[0]||'Racial signature'):techniques[id].name}
function spellLoadoutPanel(){
  const ready=prepared();
  return '<details class="skill-limb" data-path="Spells" '+(openPaths.has('Spells')?'open':'')+'><summary>Spell menu <small>'+ready.length+'/3 prepared</small></summary><div class="skill-stem">'+Object.entries(techniques).map(([id,a])=>{
    const equipped=ready.includes(id);
    return '<div class="skill-node"><div><b>'+moveName(id)+'</b><small>'+abilityCost(id)+' MP · '+a.desc+'</small></div>'+(learned(id)?'<button class="smallbtn" data-prepare="'+id+'" aria-pressed="'+equipped+'" '+(!equipped&&ready.length===3?'disabled':'')+'>'+(equipped?'Remove':'Prepare')+'</button>':'<small>Floor '+a.floor+(a.job?' · '+a.job:a.sub?' · '+a.sub:'')+'</small>')+'</div>';
  }).join('')+'</div></details>';
}

function eligibleRoundGuests(b){
 if(!window.DCKNet?.isHost)return [];
 return Object.entries(netPlayers).filter(([id,p])=>p.floor===state.floor&&p.hp>0&&!p.hall&&!sanctuaryAt(p.x,p.y)&&Math.hypot(p.x-b.e.x,p.y-b.e.y)<=3&&enemyLineOfSight(p,b.e,sightOpaque));
}
function pendingRoundGuests(b){return eligibleRoundGuests(b).filter(([id])=>!b.partyActions?.[id])}
function resumeReadyPartyRound(){
 const b=bossFight;
 if(!b?.hostChoice||animatingTurn||state.dead||pauseStarted!==null||window.DCKNet?.recovering||document.querySelector('dialog[open]')||pendingRoundGuests(b).length)return false;
 const action=b.hostChoice;b.hostChoice=null;bossScreen();animateTurn(action);return true;
}
function roundRoster(b){
 const guests=eligibleRoundGuests(b);if(!guests.length)return;
 const el=document.createElement('div');el.className='group-roster';
 for(const [id,p] of guests){const line=document.createElement('p');line.textContent=(p.name||'Crawler')+' · '+(b.partyActions?.[id]||'Selecting action');el.appendChild(line)}
 const status=document.createElement('small');status.textContent=(guests.length-pendingRoundGuests(b).length)+'/'+guests.length+' allies ready';el.appendChild(status);
 if(b.hostChoice&&pendingRoundGuests(b).length){const force=document.createElement('button');force.className='widebtn';force.textContent='Resolve now · waiting allies guard';force.onclick=()=>{for(const [id] of pendingRoundGuests(b))(b.partyActions??={})[id]='guard';const action=b.hostChoice;b.hostChoice=null;animateTurn(action)};el.appendChild(force)}
 $('.duel-stage').after(el);
}
function companionVisualState(hp,max){
 return hp<=0?'down':hp<=max*.3?'wounded':'ready';
}
function styleCompanionPose(img,hp,max){
 const pose=companionVisualState(hp,max);img.dataset.pose=pose;
 if(pose==='down'){img.style.transform='translateY(12px) rotate(75deg) scale(.8)';img.style.opacity='.55';img.style.filter='grayscale(.75)'}
 else if(pose==='wounded'){img.style.filter='saturate(.6) brightness(.8)'}
}
function companionHealthSnapshot(){
 return {allies:new Map(recruitedCrawlers().map(a=>[String(a.id),a.hp])),pet:state.pet?.hp};
}
function showCompanionReactions(stage,before){
 if(!stage)return;
 const react=(img,hp,old,max)=>{
 if(!img||!Number.isFinite(old)||old===hp)return;
 const loss=old-hp,tag=document.createElement('span');tag.textContent=hp<=0?'DOWN':loss>0?'−'+loss:'+'+(-loss);tag.style.cssText='position:absolute;z-index:8;pointer-events:none;font:bold 11px monospace;color:'+(loss>0?'#ff8888':'#a4f4b6')+';text-shadow:1px 1px #18151b;left:'+img.style.left+';bottom:35%';stage.appendChild(tag);setTimeout(()=>tag.remove(),900);
 if(!ambientMotion.matches&&img.animate&&hp>0)img.animate(loss>0?[{transform:'translateX(0)',filter:'brightness(1)'},{transform:'translateX(-6px)',filter:'brightness(1.8) sepia(1) saturate(4)'},{transform:'translateX(0)'}]:[{filter:'brightness(1)'},{filter:'brightness(1.7)'},{filter:'brightness(1)'}],{duration:300});
 styleCompanionPose(img,hp,max);
 };
 for(const img of stage.querySelectorAll('.duel-crawler-ally')){const a=recruitedCrawlers().find(a=>String(a.id)===img.dataset.allyId);if(a)react(img,a.hp,before.allies.get(String(a.id)),a.maxHp)}
 const p=state.pet,stats=petStats();if(p&&stats)react(stage.querySelector('.duel-companion'),p.hp,before.pet,stats.maxHp);
}
const revealedBossEntrances=new WeakSet();
function presentBossEntrance(stage,battle,enemy,theme){
 if(!(enemy.boss||enemy.localBoss||enemy.chief)||battle.turn!==1||revealedBossEntrances.has(battle))return;
 revealedBossEntrances.add(battle);
 const reduced=ambientMotion.matches,color=theme?.color||'#e0aa79',foe=stage.querySelector('.opponent img');
 const overlay=document.createElement('div');overlay.setAttribute('aria-hidden','true');
 overlay.style.cssText='position:absolute;inset:0;z-index:7;pointer-events:none;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding:10px;box-sizing:border-box;background:linear-gradient(0deg,#080a10e8,transparent 55%)';
 const tag=document.createElement('small');tag.textContent=enemy.boss?'FLOOR GUARDIAN':enemy.localBoss?'HIDDEN BOSS':'ROAMING MINIBOSS';tag.style.cssText='font-weight:800;letter-spacing:.16em;color:'+color+';text-shadow:1px 2px #101019';
 const name=document.createElement('strong');name.textContent=enemy.name;name.style.cssText='color:#f8e7cc;font-size:clamp(14px,4vw,24px);text-align:center;text-shadow:2px 2px #101019';
 overlay.append(tag,name);stage.appendChild(overlay);
 if(!reduced&&foe?.animate){
  foe.animate([{filter:'brightness(.12)',opacity:.25,transform:'translateY(6px) scale(.88)'},{filter:'brightness(.55)',opacity:1,transform:'translateY(0) scale(1.07)',offset:.55},{filter:foe.style.filter||'none',opacity:1,transform:'none'}],{duration:1050,easing:'ease-out'});
 }
 if(!reduced&&overlay.animate)overlay.animate([{opacity:0},{opacity:1,offset:.18},{opacity:1,offset:.72},{opacity:0}],{duration:1800,easing:'ease-in-out'});
 setTimeout(()=>overlay.remove(),reduced?1100:1800);
}
function oddEquipmentFlags(character=state.character){return {toe:oddAccessoryEquipped('toe','odd-toe-ring')&&character?.shoes==='Barefoot'&&!state.equipment?.weapon,shield:quantity('odd-underwear')>0&&character?.shirt==='None'&&character?.pants==='Underwear'&&character?.shoes==='Barefoot'&&!state.equipment?.armor};}
function oddEquipmentReadout(character=state.character){const flags=oddEquipmentFlags(character),lines=[];if(quantity('odd-toe-ring')>0)lines.push('Toe ring: '+(flags.toe?'ACTIVE · unarmed kicks +3 damage':oddAccessoryEquipped('toe','odd-toe-ring')?'Inactive · bare feet and no weapon required':'Inactive · equip toe ring first'));if(quantity('odd-button')>0)lines.push('Button: '+(oddAccessoryEquipped('pin','odd-button')?'Equipped · purpose unknown':'Not equipped'));if(quantity('odd-underwear')>0)lines.push('Underwear shield: '+(flags.shield?'ACTIVE · up to 8 damage once per encounter':'Inactive · underwear only, bare feet, no armor'));return lines.join(' | ')||'No clothing-dependent enchantments owned.';}
// Persist the spent bit with the encounter; zero damage must not spend the shield.
function underwearProtection(hit,eligible,spent){
 const absorbed=eligible===true&&!spent&&hit>0?Math.min(8,hit):0;
 return {hit:hit-absorbed,absorbed,spent:!!spent||absorbed>0};
}
function physicalAttackChoices(weapon=gearLook().weapon){
 if(!weapon)return [['punch','Punch',1],['kick','Kick',1.15],['stomp','Stomp',.85]];
 return ({knife:[['stab','Quick stab',1],['cut','Deep cut',1.15]],sword:[['slash','Slash',1],['thrust','Thrust',1.1]],contractblade:[['slash','Contract slash',1],['thrust','Piercing thrust',1.1]],hammer:[['smash','Smash',1],['overhead','Overhead strike',1.15]],bow:[['quickshot','Quick shot',1],['aimedshot','Aimed shot',1.1]],staff:[['staffstrike','Staff strike',1],['staffsweep','Staff sweep',.95]]})[weapon]||[['attack','Strike',1]];
}
// Resolve the same physical move rules for solo crawlers and party guests.
const MASTERY_THRESHOLDS=Object.freeze([0,5,15,30,50]);
function attackMasteryProfile(s,key){
 const raw=s.attackMastery?.[key],xp=Number.isSafeInteger(raw)?Math.max(0,Math.min(50,raw)):0;
 const rank=MASTERY_THRESHOLDS.filter(n=>xp>=n).length;
 return {xp,rank,bonus:(rank-1)*5,next:MASTERY_THRESHOLDS[rank]??null};
}
function masteryDamage(s,key,damage){
 if(!key||!(damage>0))return damage;
 const bonus=attackMasteryProfile(s,key).bonus;
 return damage+(bonus?Math.max(1,Math.floor(damage*bonus/100)):0);
}
function creditAttackMastery(s,target,key,damage){
 if(!key||!target||!(damage>0)||!(target.xp>0)||target.passiveGrub||target.hatchling||(!target.boss&&!target.localBoss&&target.max<Math.max(10,s.maxHp*.1)))return null;
 const before=attackMasteryProfile(s,key);
 if(before.next===null)return null;
 const credits=target.masteryCredits??={};
 if((credits[key]||0)>=3)return null;
 credits[key]=(credits[key]||0)+1;
 (s.attackMastery??={})[key]=before.xp+1;
 const after=attackMasteryProfile(s,key);
 return {rank:after.rank,rankUp:after.rank>before.rank};
}
function masteryMoveKey(action,selected,weapon,race){
 if(action==='attack')return physicalAttackChoices(weapon).some(([id])=>id===selected)?selected:null;
 if(action!=='mend'&&Object.hasOwn(techniques,action))return action==='racial'?'racial:'+race:action;
 return null;
}
function masteryMoveCatalog(){
 const entries=new Map();
 for(const weapon of [null,'knife','sword','contractblade','hammer','bow','staff'])for(const [id,name] of physicalAttackChoices(weapon))if(!entries.has(id))entries.set(id,name);
 for(const [id,spell] of Object.entries(techniques))if(!['mend','racial'].includes(id))entries.set(id,spell.name);
 for(const [race,moves] of Object.entries(racialMoves))entries.set('racial:'+race,moves[0]);
 return entries;
}
function masteryPanel(){
 const catalog=masteryMoveCatalog(),available=new Set(physicalAttackChoices().map(([id])=>id));
 for(const id of Object.keys(techniques))if(id!=='mend'&&learned(id))available.add(id==='racial'?'racial:'+state.character?.race:id);
 const rows=[...catalog].filter(([id])=>available.has(id)||attackMasteryProfile(state,id).xp>0).map(([id,name])=>{
  const p=attackMasteryProfile(state,id);
  return '<div class="skill-node"><div><b>'+safeAttr(name)+' · Mastery '+p.rank+'/5</b><small>'+ (p.next===null?'Maximum mastery':p.xp+'/'+p.next+' resolved hits')+' · +'+p.bonus+'% damage'+(available.has(id)?'':' · Not currently available')+'</small></div></div>';
 }).join('');
 return '<details class="skill-limb" data-path="Attack mastery" '+(openPaths.has('Attack mastery')?'open':'')+'><summary>Attack mastery <small>Earned through use · no SP cost</small></summary><div class="skill-stem"><p>Land meaningful attacks to train each move independently. Up to 3 credits per enemy per move; passive grubs, hatchlings and trivial targets do not grant progress. Solo and host combat only for now.</p>'+rows+'</div></details>';
}
function physicalStrikeDamage(action,weapon,base,target,flags={}){
 const move=physicalAttackChoices(weapon).find(([id])=>id===action);
 if(!move)return null;
 const multiplier=action==='stomp'?(target?.small?1.3:.8):1;
 return Math.max(1,Math.round(base*move[2]*multiplier)+(action==='kick'&&flags.toe===true?3:0)+affinityBonus(flags.introSurvey,action,weapon));
}
function encounterPerspective(enemy,group){
 return !group&&!enemy.boss&&!enemy.localBoss&&!enemy.chief&&!enemy.cityPit;
}
function battleEffectPoint(rect,width,height,fallback){
 if(!rect||!(width>0&&height>0)||!(rect.width>0&&rect.height>0))return fallback;
 return {x:240*(rect.left+rect.width*.5)/width,y:120*(rect.top+rect.height*.65)/height};
}
function battleTargetPoint(stage,target){
 const unit=stage.querySelector(target==='hero'?'.crawler':'.opponent');
 return battleEffectPoint(unit?{left:unit.offsetLeft,top:unit.offsetTop,width:unit.offsetWidth,height:unit.offsetHeight}:null,stage.clientWidth,stage.clientHeight,{x:target==='hero'?52:188,y:72});
}
const introducedFieldEncounters=new WeakSet();
function presentFieldEncounter(stage,battle){
 if(battle.turn!==1||introducedFieldEncounters.has(battle))return;
 introducedFieldEncounters.add(battle);
 if(ambientMotion.matches)return;
 stage.classList.add('field-encounter-intro');
 stage.addEventListener('animationend',e=>{if(e.target===stage&&e.animationName==='fieldEncounterReveal')stage.classList.remove('field-encounter-intro')});
}
// Strength belongs to the encounter. It survives reloads and target switches.
// partyStrength is owned by the host and keyed by the same player IDs as partyActions.
const strikeCosts=Object.freeze({
 punch:12,kick:24,stomp:32,stab:12,cut:26,slash:16,thrust:28,smash:20,overhead:36,
 quickshot:14,aimedshot:28,staffstrike:16,staffsweep:22,attack:16,trap:35,minorheal:10
});
function battleStrength(value){return Number.isFinite(value)?Math.max(0,Math.min(100,Math.floor(value))):100}
function strengthCost(id){return Object.hasOwn(strikeCosts,id)?strikeCosts[id]:0}
function strengthAfter(value,id){
 const current=battleStrength(value),cost=strengthCost(id);
 if(current<cost)return null;
 return Math.min(100,current-cost+(id==='guard'?45:id==='focus'?20:0));
}
function focusMana(max){return Math.max(5,Math.floor(max*.20))}
const weakMoves={
 crush:['stomp','smash','overhead','staffstrike','cut','slash','aimedshot','brace','aegis','juggernaut','bell','commander','bastion'],
 pierce:['punch','stab','thrust','overhead','aimedshot','staffstrike','volley','lunge','deadeye','executioner','sage','catalyst','racial'],
 sweep:['kick','cut','slash','smash','quickshot','staffsweep','rend','tide','stormcaller','transmuter','avenger','bloodknight','medic','pathfinder']
};
function weakPoint(e){
 const sprite=e?.sprite||'';
 if(['sewer-rat','flood-grub','spider','skeleton','bone-champion','beetle','copper-golem','judgment-golem'].includes(sprite))return 'crush';
 if(['goblin','pack-llama','dingo','eel','mire-leprechaun'].includes(sprite))return 'sweep';
 if(['shaman','archer','wraith','bat','mimic'].includes(sprite))return 'pierce';
 return ['crush','pierce','sweep'][Array.from(sprite||e?.name||'mob').reduce((sum,c)=>sum+c.charCodeAt(0),0)%3];
}
function hitsWeakPoint(e,id){return weakMoves[weakPoint(e)].includes(id)}
function criticalStrike(d,e,id){return d>0&&hitsWeakPoint(e,id)?Math.ceil(d*1.5):d}
function moveDetail(id,e){
 const cost=strengthCost(id);
 const detail=cost?cost+' STR':id==='guard'?'+45 STR':id==='focus'?'+20 STR · +'+focusMana(state.maxMp)+' MP':id==='heal'?'1 tonic':'';
 return [detail,hitsWeakPoint(e,id)?'CRIT ×1.5':''].filter(Boolean).join(' · ');
}
function combatResources(battle){
 const strength=battleStrength(battle.strength),mp=state.mp||0,max=state.maxMp||0;
 const bar=(name,n,cap)=>'<div><b>'+name+' '+n+'/'+cap+'</b><progress aria-label="'+name+'" max="'+cap+'" value="'+n+'"></progress></div>';
 return '<div class="combat-pools">'+bar('Strength',strength,100)+(max?bar('Mana',mp,max):'')+'</div>';
}
function combatCommand(id,label,battle){
 const detail=moveDetail(id,battle.e),critical=hitsWeakPoint(battle.e,id);
 const disabled=strengthAfter(battle.strength,id)===null||(techniques[id]&&state.mp<abilityCost(id))||
  (id==='mend'&&state.hp===state.maxHp&&!conditionText())||(id==='trap'&&battle.trapUsed)||
  (id==='heal'&&!quantity('tonic'))||(id==='minorheal'&&!minorHealEligible(state));
 const icon=({attack:'⚔',guard:'⬟',heal:'✚',minorheal:'✚',retreat:'↗',spells:'✧',trap:'⌖',back:'‹'})[id]||'✦';
 return '<button class="duel-command'+(critical?' weak-hit':'')+'" data-boss="'+id+'" '+(disabled?'disabled ':'')+
  (detail?'aria-description="'+detail+'"':'')+'><i aria-hidden="true">'+icon+'</i><strong><span>'+safeAttr(label)+'</span>'+
  (detail?'<em aria-hidden="true">'+detail+'</em>':'')+'</strong></button>';
}
function mobRemark(enemy,turn,critical){
 if(enemy.boss||enemy.optionalMiniboss||enemy.hostileCrawler)return null;
 const voice={
  'sewer-rat':['That cheese was bait. You were supposed to eat it.','Tell the pups I fought a giant.'],
  goblin:['I was promised an easy shift.','My mother was right. I should have sold mushrooms.'],
  'pack-llama':['Touch the bags and I spit.','I carried everything. Who carries me?'],
  'flood-grub':['Warm boots. Good nest.','Remember me as a butterfly!'],
  'mire-leprechaun':['Care to wager your last tooth?','Bury me with the good coins.'],
  spider:['You walked right past the welcome mat.','Eight legs and nowhere to run!'],
  skeleton:['I just put that arm back on.','Scatter my bones somewhere sunny.'],
  wraith:['I remember having a pulse.','Do I really have to die twice?'],
  archer:['Hold still. I counted my arrows.','One last shot. Just give me one.'],
  shaman:['The bones said you would duck.','The prophecy ended a page too soon!']
 }[enemy.sprite]||['You picked the wrong corridor.','Tell them I held the line!'];
 if(enemy.hp<=enemy.max*.3&&!enemy.lastWords){enemy.lastWords=true;return voice[1]}
 if(turn===1)return voice[0];
 if(critical&&turn%3===2)return 'Who told you about that spot?';
 return null;
}
function encounterScreen(spellMenu=false){
  const battle=bossFight;
  if(!battle||animatingTurn)return;
  const enemy=battle.e;
  battle.roundId??=crypto.randomUUID().replace(/-/g,'');battle.partyActions??={};
  const allies=encounterAllies(battle);
  if(battle.speechEnemy!==enemy||battle.speakerIndex!==entities.indexOf(enemy)||battle.speechTurn!==battle.turn){
   battle.speechEnemy=enemy;battle.speakerIndex=entities.indexOf(enemy);battle.speechTurn=battle.turn;
   battle.speech=(!enemy.boss&&!enemy.optionalMiniboss)?mobRemark(enemy,battle.turn,battle.lastCritical):null;
  }
  const moves=[...physicalAttackChoices(),['guard','Guard'],['heal','Health potion'],['minorheal',minorHealLabel()]];
  if(state.maxMp>0)moves.push(['focus','Focus · restore MP']);if(!enemy.boss)moves.push(['retreat','Run away']);
  if(Object.keys(techniques).some(learned))moves.push(['spells','Spells']);
  if(enemy.boss)moves.push(['trap',battle.trapUsed?'Trap spent':'Spring trap']);
  if(spellMenu)moves.splice(0,moves.length,...prepared().map(id=>[id,moveName(id)+' · '+abilityCost(id)+' MP']),['back','Back']);
  showModal('<div class="duel"><small>FLOOR '+state.floor+' · '+(enemy.boss?'GUARDIAN':enemy.localBoss?'HIDDEN LOCAL BOSS':enemy.chief?'ROAMING MINIBOSS':'ENCOUNTER')+' · TURN '+battle.turn+'</small><h2>'+safeAttr(enemy.name)+'</h2><div class="duel-stage"><div class="fighter crawler"><img id="duelHero" alt=""><canvas class="strike-pose" width="72" height="48" aria-hidden="true"></canvas></div><div class="fighter opponent '+(enemy.small?'small-mob':'')+'">'+(battle.speech?'<div class="mob-speech" role="status" aria-live="polite">“'+safeAttr(battle.speech)+'”</div>':'')+'<img src="'+safeAttr(enemy.sprite)+'.png" alt=""></div><span class="impact">✦</span></div><div class="duel-health"><span>You '+state.hp+'/'+state.maxHp+' HP</span><span>'+enemy.hp+'/'+enemy.max+' HP</span></div><p>'+safeAttr(battle.log)+'</p>'+(elementalReadout(enemy,battle)?'<small>'+safeAttr(elementalReadout(enemy,battle))+'</small>':'')+'<button class="smallbtn" data-campaign-menu>Campaign saves</button><small>'+state.mp+' MP · '+(conditionText()?conditionText()+' · ':'')+'Incoming: '+bossIntent(battle)+'</small>'+combatResources(battle)+'<div class="duel-actions command-fan">'+(spellMenu&&!prepared().length?'<p>Prepare abilities in Backpack → Skills → Spell menu.</p>':'')+moves.map(([id,label])=>combatCommand(id,label,battle)).join('')+'</div></div>');
  $('#duelHero').src=crawlerPose('side',0).toDataURL();if(enemy.hostileCrawler&&enemy.profile)$ ('.fighter.opponent img').src=duelCreatureArt(enemy,crawlerPose('side',0,enemy.profile,enemy.profile.gear)).toDataURL();
  const stage=$('.duel-stage');for(const [i,a] of recruitedCrawlers().filter(a=>!allyCaptive(a)).entries()){const img=document.createElement('img');img.className='duel-crawler-ally';img.dataset.role=a.role;img.dataset.allyId=String(a.id);img.src=crawlerPose('side',0,a.profile,allyLook(a)).toDataURL();img.alt=a.profile.name;img.style.cssText='position:absolute;left:'+(8+i*12)+'%;bottom:2%;width:42px;height:56px;image-rendering:pixelated;z-index:3;pointer-events:none';styleCompanionPose(img,a.hp,a.maxHp);stage.appendChild(img);const tag=document.createElement('span');tag.style.cssText='position:absolute;left:'+(8+i*12)+'%;bottom:1%;font-size:9px;color:#e9ddc1;text-shadow:1px 1px #151219;z-index:4;pointer-events:none';tag.textContent=a.hp<=0?'DOWN':a.hp+'/'+a.maxHp;stage.appendChild(tag)}const pet=readyPet()||(!orphanedPet()&&state.pet?.crawler&&petStats()?{p:state.pet,stats:petStats()}:null);if(pet){const portrait=document.createElement('canvas');portrait.width=32;portrait.height=32;portrait.className='duel-companion';portrait.setAttribute('aria-label','Companion crawler');portrait.style.cssText='position:absolute;left:9%;bottom:9%;width:56px;height:56px;image-rendering:pixelated;pointer-events:none;z-index:3';drawAnimal(pet.p.species,0,0,true,false,portrait.getContext('2d'));styleCompanionPose(portrait,pet.p.hp,pet.stats.maxHp);stage.appendChild(portrait);const info=document.createElement('p');info.textContent=(pet.p.name||animalNames[pet.p.species])+' · '+pet.p.hp+'/'+pet.stats.maxHp+' HP · Attack '+pet.stats.power;stage.after(info)}if(allies.length){
 const roster=document.createElement('div');roster.className='group-roster enemy-target-roster';
 const select=ally=>{if(animatingTurn||bossFight!==battle||!ally.alive||battle.hostChoice||Object.keys(battle.partyActions||{}).length||ally===battle.e)return;battle.group=battle.group.filter(i=>entities[i]!==ally);battle.group.push(entities.indexOf(battle.e));battle.e=ally;persistCampaign();encounterScreen(spellMenu)};
 stage.classList.add('group-battle');
 const main=stage.querySelector('.opponent');main.classList.add('selected-enemy');main.style.zIndex='4';
 const enemies=[enemy,...allies];
 for(const [i,foe] of enemies.entries()){
  const label=document.createElement('button');label.type='button';label.className='enemy-target'+(i===0?' current':'');label.setAttribute('aria-pressed',String(i===0));label.textContent=(i===0?'Targeted: ':'')+foe.name+' · '+foe.hp+'/'+foe.max+' HP';label.onclick=()=>select(foe);roster.appendChild(label);
  if(i===0)continue;
  const unit=document.createElement('button');unit.type='button';unit.className='duel-extra-enemy';unit.setAttribute('aria-label','Target '+foe.name);unit.style.setProperty('--enemy-x',String(52+((i-1)%2)*24)+'%');unit.style.setProperty('--enemy-y',String(i<=2?9:42)+'%');unit.style.zIndex=String(i<=2?5:2);
  const img=document.createElement('img');img.alt=foe.name;
  if(foe.hostileCrawler&&foe.profile)img.src=duelCreatureArt(foe,crawlerPose('side',0,foe.profile,foe.profile.gear)).toDataURL();else{const art=customEnemy(foe)||nativeFloorEnemy(foe);img.src=art?duelCreatureArt(foe,art).toDataURL():foe.sprite+'.png';styleDuelCreature(img,foe,art?'none':enemyArtFilter(foe))}
  sizeDuelCreature(img,foe,true,true);
  const hp=document.createElement('span');hp.className='extra-enemy-hp';hp.textContent=foe.hp+'/'+foe.max;unit.append(img,hp);unit.onclick=()=>select(foe);stage.appendChild(unit);
 }
 stage.after(roster);
}const theme=enemy.boss&&guardianThemes[state.floor];stage.style.backgroundImage='url('+(enemy.cityPit?pitBattleBackdrop(state.floor):battleBackdrop(state.floor,!!theme)).toDataURL()+')';stage.style.backgroundSize='100% 100%';if(theme)stage.setAttribute('aria-label',theme.detail);const opponent=stage.querySelector('.opponent img');if(opponent){if(enemy.hostileCrawler&&enemy.profile){styleDuelCreature(opponent,enemy)}else{const original=customEnemy(enemy)||nativeFloorEnemy(enemy);if(original){opponent.src=duelCreatureArt(enemy,original).toDataURL();opponent.style.imageRendering='pixelated'}styleDuelCreature(opponent,enemy,original?'none':enemyArtFilter(enemy));}sizeDuelCreature(opponent,enemy,allies.length>0);}stage.dataset.enemy=enemy.sprite;stage.dataset.weapon=gearLook().weapon||'fist';stage.style.setProperty('--fist',skinTones[state.character?.skin]||skinTones[2]);
  if(state.equipment?.weapon)stage.classList.add('armed');
  roundRoster(battle);
  if(encounterPerspective(enemy,allies.length>0)){stage.classList.add('angled-field-duel');presentFieldEncounter(stage,battle)}
  presentBossEntrance(stage,battle,enemy,theme);
  $$('[data-boss]').forEach(button=>{if(battle.hostChoice){button.disabled=true;return}button.onclick=()=>{const id=button.dataset.boss;if(id==='spells'||id==='back')encounterScreen(id==='spells');else animateTurn(id)}});
}
function battleFrames(duration,paint,valid){
  return new Promise((resolve,reject)=>{
    let elapsed=0,last=performance.now();
    function frame(now){
      try{
        if(!valid())return resolve();
        if(pauseStarted===null&&!window.DCKNet?.recovering){elapsed+=Math.min(64,now-last);paint?.(Math.min(1,elapsed/duration))}
        last=now;
        if(elapsed>=duration)resolve();else requestAnimationFrame(frame);
      }catch(error){reject(error)}
    }
    frame(last);
  });
}
function combatFxTheme(action,enemy=false){
 if(!enemy&&['punch','kick','stomp','smash','overhead','staffstrike'].includes(action))return ['#e1b994','impact'];
 if(!enemy&&['stab','cut','slash','thrust','staffsweep'].includes(action))return ['#e5c27e','slash'];
 if(!enemy&&['quickshot','aimedshot'].includes(action))return ['#f4cc8a','arrow'];
 if(!enemy&&action==='racial')return ({Human:['#e7bf87','impact'],Elf:['#a4b9ff','arrow'],Dwarf:['#c6a77d','impact'],Cat:['#f3d1a4','slash'],Dog:['#edb385','burst'],'Mutant Crab':['#e18e76','slash'],Wizard:['#a5d8ff','lightning'],Zombie:['#a3ce78','vortex']})[state.character?.race]||['#cdb0ff','vortex'];
 if(enemy)return ({
 'VENOM BITE':['#9dd35c','poison'],'SICKENING MIST':['#82b968','poison'],'MANA DRAIN':['#a8a1ff','vortex'],'SOUL SIPHON':['#c496ef','vortex'],'AIMED SHOT':['#e5c27e','arrow'],'ARMOR SHATTER':['#dfaf87','impact'],'DEVASTATING STRIKE':['#ec856b','impact'],'PACK STRIKE':['#ec856b','impact'],'DEFENSIVE STANCE':['#accee3','shield'],'ENRAGED ATTACK':['#f17868','slash']
 })[action]||['#e9a084','slash'];
 if(['heal','mend','minorheal'].includes(action))return ['#83e2a9','heal'];
 if(action==='guard')return ['#a0d7ed','shield'];
 if(['volley','deadeye','pathfinder'].includes(action))return ['#f4cc8a','arrow'];
 if(['bell','sage','racial'].includes(action))return ['#cdb0ff','vortex'];
 if(['tide','stormcaller'].includes(action))return ['#8dd5ff','lightning'];
 if(['catalyst','transmuter','medic'].includes(action))return ['#f4ac59','burst'];
 if(['focus'].includes(action))return ['#a5bfff','heal'];
 if(['trap','juggernaut'].includes(action)||action==='attack'&&gearLook().weapon==='hammer')return ['#e3b27c','impact'];
 return ['#eee0c0','slash'];
}
// Cosmetic, deterministic pixel accents: bounded work per frame, no gameplay RNG.
function combatAccentPlan(kind,progress,reduced=false){
 const p=Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0));
 const count=reduced?0:({impact:12,slash:8,heal:9,shield:8,lightning:9,vortex:10,poison:8,burst:12,arrow:6})[kind]||0;
 const motes=[];
 for(let i=0;i<count;i++){
  const angle=i*2.399963,rad=kind==='vortex'?26*(1-p)+4:8+(18+i%5*3)*p;
  let x=Math.cos(angle)*rad,y=Math.sin(angle)*rad*.7;
  if(kind==='impact'){y-=Math.sin(p*Math.PI)*9;x*=1.25}
  if(kind==='heal'){x=(i%5-2)*8+Math.sin(i+p*4)*2;y=14-p*38-i%3*5}
  if(kind==='poison'){y-=p*15}
  if(kind==='slash'){x+=p*9;y-=p*8}
  motes.push({x:Math.round(x),y:Math.round(y),size:i%3===0?3:2,bright:i%4===0});
 }
 return {p,alpha:Math.max(0,1-p),motes,seal:kind==='heal'||kind==='shield'||kind==='vortex'};
}
function paintCombatAccents(g,kind,color,progress,reduced=false){
 const a=combatAccentPlan(kind,progress,reduced),p=a.p;
 g.save();
 try{
  if(a.seal){
   g.globalAlpha=reduced?.55:a.alpha*.5;g.strokeStyle=color;g.lineWidth=1;
   g.beginPath();g.ellipse(0,17,22+5*p,7+2*p,0,0,Math.PI*2);g.stroke();
   for(let i=0;i<6;i++){const t=i*Math.PI/3,x=Math.round(Math.cos(t)*22),y=17+Math.round(Math.sin(t)*7);g.fillStyle=color;g.fillRect(x-1,y-1,2,2)}
  }
  if(!reduced&&(kind==='impact'||kind==='burst'||kind==='slash')){
   g.globalAlpha=a.alpha*.65;g.fillStyle=color;const r=Math.round(4+12*p);
   g.fillRect(-r,-1,r*2,2);g.fillRect(-1,-r,2,r*2);
   g.globalAlpha=a.alpha*.85;g.fillStyle='#fff0cf';g.fillRect(-2,-2,4,4);
  }
  for(const m of a.motes){g.globalAlpha=a.alpha*(m.bright?.8:.48);g.fillStyle=m.bright?'#e9f4df':color;g.fillRect(m.x,m.y,m.size,m.size);if(m.bright&&kind==='heal')g.fillRect(m.x-1,m.y+1,5,1)}
 }finally{g.restore()}
}
function combatEffect(stage,theme,target,battle,duration=420){
 const [color,kind]=theme,c=document.createElement('canvas');c.width=240;c.height=120;c.setAttribute('aria-hidden','true');c.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:6;image-rendering:pixelated';stage.appendChild(c);
 const g=c.getContext('2d');if(!g){c.remove();return Promise.resolve()}
 const point=battleTargetPoint(stage,target),tx=point.x,ty=point.y,reduced=ambientMotion.matches;
 const paint=p=>{g.clearRect(0,0,240,120);g.save();g.translate(tx,ty);g.strokeStyle=color;g.fillStyle=color;g.globalAlpha=Math.max(.05,1-p);g.lineWidth=2;
 const ring=(r)=>{g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke()};
 if(kind==='shield'){g.beginPath();g.moveTo(-18,-23);g.lineTo(18,-23);g.lineTo(15,9);g.lineTo(0,23);g.lineTo(-15,9);g.closePath();g.stroke();ring(24+7*p)}
 else if(kind==='slash'){g.lineWidth=4;g.beginPath();g.arc(0,0,27,-2.4+p,0.6+p);g.stroke();g.lineWidth=1;g.beginPath();g.arc(0,0,32,-2.4+p,0.6+p);g.stroke()}
 else if(kind==='arrow'){const direction=target==='hero'?-1:1;for(let i=0;i<3;i++){const x=direction*(-95*(1-p)-i*12),y=-12+i*9;g.fillRect(x,y,20,2);g.fillRect(x+(direction===1?17:0),y-3,4,8)}}
 else if(kind==='lightning'){for(let i=0;i<3;i++){const x=-16+i*15,shift=Math.sin(p*13+i)*5;g.beginPath();g.moveTo(x,-70);g.lineTo(x+6+shift,-42);g.lineTo(x-8,-33);g.lineTo(i*12-12,0);g.lineWidth=5;g.globalAlpha=(1-p)*.25;g.stroke();g.globalAlpha=1-p;g.lineWidth=2;g.stroke();g.strokeStyle='#e7f6ff';g.lineWidth=1;g.stroke();g.strokeStyle=color;g.beginPath();g.moveTo(x-8,-33);g.lineTo(x+12,-20);g.lineTo(x+5,-8);g.stroke()}ring(15+20*p)}
 else if(kind==='vortex'){for(let i=0;i<24;i++){const angle=i*.78+p*9,rad=(35*(1-p)+5)*(i%2?.65:1);g.fillRect(Math.round(Math.cos(angle)*rad),Math.round(Math.sin(angle)*rad*.8),2+i%3,2)}ring(10+20*(1-p));g.globalAlpha=(1-p)*.45;ring(18+22*(1-p));g.fillRect(-3,-3,6,6)}
 else if(kind==='heal'){g.globalAlpha=(1-p)*.55;g.beginPath();g.ellipse(0,14,22+7*p,7+2*p,0,0,Math.PI*2);g.stroke();g.globalAlpha=1-p;for(let i=0;i<9;i++){const x=-24+i*6+Math.sin(p*5+i)*3,y=14-45*p+(i%3)*7;g.fillRect(x-2,y,5,1);g.fillRect(x,y-2,1,5)}}
 else if(kind==='poison'){for(let i=0;i<12;i++){const angle=i*2.4,rad=8+28*p;g.fillRect(Math.cos(angle)*rad,Math.sin(angle)*rad-12*p,5,5)}}
 else {ring(7+35*p);if(kind==='impact'){g.globalAlpha=(1-p)*.5;g.beginPath();g.ellipse(0,9,10+39*p,4+12*p,0,0,Math.PI*2);g.stroke();g.globalAlpha=1-p}for(let i=0;i<14;i++){const angle=i*Math.PI/7,rad=8+32*p;g.fillRect(Math.round(Math.cos(angle)*rad),Math.round(Math.sin(angle)*rad),4-i%3,2+i%2)}}
 paintCombatAccents(g,kind,color,p,reduced);
 g.restore()};
 return battleFrames(reduced?1:duration,p=>paint(reduced?.4:p),()=>bossFight===battle&&stage.isConnected).finally(()=>c.remove())
}
async function animateCrawlerAssists(stage,battle,action,damage){
 const jobs=[];
 for(const img of stage.querySelectorAll('.duel-crawler-ally')){
 const a=recruitedCrawlers().find(a=>String(a.id)===img.dataset.allyId);if(!a)continue;
 const normal=allyCombatDecision(a,battle),decision=companionSignatureReady(a,battle,normal)&&a.role==='Medic'?'heal':normal;if(['inactive','ready'].includes(decision)||decision==='strike'&&damage>=battle.e.hp)continue;
 const reduced=ambientMotion.matches;
 if(img.animate&&!reduced)img.animate(decision==='strike'?[{transform:'translateX(0)'},{transform:'translateX('+Math.round(stage.clientWidth*.38)+'px) scale(1.12)'},{transform:'translateX(0)'}]:decision==='brace'?[{transform:'translateY(0)'},{transform:'translateY(5px) scale(.9)'},{transform:'translateY(0)'}]:[{filter:'brightness(1)'},{filter:'brightness(1.7)'},{filter:'brightness(1)'}],{duration:340});
 const theme=decision==='strike'?['#e6c59d','slash']:decision==='heal'?['#8ce2ae','heal']:['#a0d7ed','shield'];
 if(decision!=='brace')jobs.push(combatEffect(stage,theme,decision==='strike'?'enemy':'hero',battle,340));
 }
 if(jobs.length)await Promise.all(jobs);
}
async function animateTurn(action){
  if(window.DCKNet?.recovering)return;
  const battle=bossFight;
  if(!battle||animatingTurn||state.dead)return;
  if(strengthAfter(battle.strength,action)===null)return;
  if(action==='minorheal'&&!minorHealEligible(state)){bossScreen();return}
  if(techniques[action]&&(!prepared().includes(action)||state.mp<abilityCost(action)))return;
  if(action==='retreat'){
    if(battle.e.boss)return;
    const enemy=battle.e;
    const strong=enemy.atk>=state.level+2;
    enemy.pursuit=strong?10:0;enemy.pursuitDelay=1.5;enemy.avoid=strong?0:8;if(strong)enemy.lastSeen={x:state.x,y:state.y,left:territoryProfile(enemy).kind==='hunter'?6:3};else delete enemy.lastSeen;
    state.retreatGrace=2;bossFight=null;allyReaction('retreat');clearMovement();closeModal();
    caption('Encounter',strong?'You broke away. The '+enemy.name.toLowerCase()+' is chasing you!':'You slipped away from the '+enemy.name.toLowerCase()+'.',true);
    persistCampaign();render();return;
  }
  if(window.DCKNet?.isHost&&pendingRoundGuests(battle).length){battle.hostChoice=action;battle.log='Your action is locked. Waiting for nearby crawlers.';persistCampaign();bossScreen();sendPartyWorld();return}
  battle.hostChoice=null;
  const stage=$('.duel-stage');
  const physical=physicalAttackChoices().find(([id])=>id===action);const strike=physical?physicalStrikeDamage(action,gearLook().weapon||null,state.power+Math.floor(Math.random()*5),battle.e,{...oddEquipmentFlags(),introSurvey:window.DCKNet?.inRoom?null:state.introSurvey}):action==='attack'?state.power+Math.floor(Math.random()*5):techniqueDamage(action);
  const damage=strike+(action==='trap'?25+state.level*3:0)+(battle.assist||0);
  animatingTurn=true;
  const wait=ms=>battleFrames(ms,null,()=>bossFight===battle);
  try{
    $$('[data-boss]').forEach(button=>button.disabled=true);
    try{
    const melee=(!!physical&&!['quickshot','aimedshot'].includes(action))||['attack','brace','rend','lunge','bloodknight','avenger','executioner','aegis','commander','bastion'].includes(action);stage.dataset.move=melee?'attack':action;
    // Actual damage is reported by the resolved combat log, not a raw pre-armor estimate.
    stage.querySelector('.impact').textContent=damage>0?'✦':'';
    const theme=combatFxTheme(action),target=['shield','heal'].includes(theme[1])?'hero':'enemy';
    const cue=['heal','shield','arrow','impact','slash'].includes(theme[1])?theme[1]:'spell';
    window.dungeonActionEffect?.(action==='attack'&&!gearLook().weapon?'impact':cue);
    if(melee){const timing=crawlerStrikeTiming(gearLook().weapon,action);const hitTheme=action==='attack'&&!gearLook().weapon?['#e1b994','impact']:theme;await Promise.all([playDuelStrike(stage,battle,action),(async()=>{if(!ambientMotion.matches)await wait(Math.round(timing.duration*timing.contact));if(bossFight===battle&&stage.isConnected)await combatEffect(stage,hitTheme,target,battle,ambientMotion.matches?1:Math.round(timing.duration*(1-timing.contact)))})()]);}
    else if(target==='enemy'&&!ambientMotion.matches&&crawlerProjectileKind(theme)){
      const kind=crawlerProjectileKind(theme),valid=()=>bossFight===battle&&stage.isConnected;
      const arrived=await animateCounterProjectile(stage,battle,{color:theme[0]},kind,kind==='arrow'?240:320,valid,true);
      if(valid())await combatEffect(stage,arrived&&kind==='arrow'?[theme[0],'burst']:theme,target,battle,300);
    } else await combatEffect(stage,theme,target,battle);
    if(bossFight!==battle)return;
    await animateCrawlerAssists(stage,battle,action,damage);const helper=readyPet();
    if(helper&&damage<battle.e.hp){const portrait=stage.querySelector('.duel-companion');const impact=stage.querySelector('.impact');if(impact)impact.textContent='ALLY ASSIST';if(portrait?.animate&&!ambientMotion.matches)portrait.animate([{transform:'translate(0,0)'},{transform:'translate('+Math.round(stage.clientWidth*.48)+'px,-18px) scale(1.15)',offset:.5},{transform:'translate(0,0)'}],{duration:360});await wait(360)}
    if(bossFight!==battle)return;
    }catch(error){
      // Audio, canvas and animation are cosmetic. A failed effect must not
      // strand the disabled command fan or cause a second turn to be applied.
      console.warn('Combat presentation skipped:',error);
    }
    // Counterattack feedback is displayed only after the resolved turn.
    if(bossFight!==battle)return;
    const enemy=battle.e,beforeHp=state.hp,beforeEnemy=enemy.hp,beforeCompanions=companionHealthSnapshot(),intent=bossIntent(battle),priorTurn=battle.turn;animatingTurn=false;bossTurn(physical?'attack':action,strike,action);presentResolvedTurn(enemy,beforeEnemy,beforeHp,physical?'attack':action,intent,priorTurn);if(bossFight===battle)showCompanionReactions($('.duel-stage'),beforeCompanions);
  }finally{animatingTurn=false}
}

const guardianCounterStyles=Object.freeze({
 3:{motion:'lunge',kind:'chain',color:'#d7b785',duration:580},
 6:{motion:'surge',kind:'web',color:'#b4cf92',duration:640},
 9:{motion:'swoop',kind:'mirror',color:'#a0d3f5',duration:700},
 12:{motion:'cast',kind:'ember',color:'#f5a15d',duration:720},
 15:{motion:'slam',kind:'verdict',color:'#d2b7ea',duration:760},
 18:{motion:'cast',kind:'bellwave',color:'#f3da91',duration:820}
});
function guardianCounterStyle(e,floor,intent){
 const theme=guardianThemes[floor],style=guardianCounterStyles[floor];
 if(!e.boss||!theme||!style||e.name!==theme.name)return null;
 return {...style,target:'hero',duration:style.duration+(['DEVASTATING STRIKE','PACK STRIKE'].includes(intent)?120:0)};
}
function paintGuardianCounter(g,fx,p){
 const k=fx.kind,x=52,y=72,alpha=Math.max(0,1-p*.85);
 g.clearRect(0,0,240,120);g.save();g.strokeStyle=fx.color;g.fillStyle=fx.color;g.globalAlpha=alpha;g.lineWidth=2;
 const line=(ax,ay,bx,by)=>{g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke()};
 const ring=(cx,cy,rx,ry)=>{g.beginPath();g.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);g.stroke()};
 if(k==='chain'){
  const head=188-136*Math.min(1,p*2.2);
  for(let i=0;i<12;i++){const u=i/11,cx=head+(188-head)*u,cy=68+Math.sin(u*Math.PI)*8;g.strokeRect(cx-4,cy-2,8,4);if(i<11)line(cx+4,cy,cx+8,cy)}
  if(p>.45)ring(x,y,8+24*(p-.45),5+10*(p-.45));
 }else if(k==='web'){
  const head=188-136*Math.min(1,p*2);
  for(let i=0;i<7;i++)line(188,64+i*2,head,y-18+i*6);
  if(p>.5){for(let i=0;i<8;i++){const a=i*Math.PI/4;line(x,y,x+Math.cos(a)*27,y+Math.sin(a)*20)}for(const r of [9,18,27])ring(x,y,r,r*.74)}
 }else if(k==='mirror'){
  for(let i=0;i<9;i++){const u=Math.min(1,p*1.9+i*.035),cx=188-136*u,cy=60+Math.sin(i*2.4+p*5)*20;g.beginPath();g.moveTo(cx,cy-8);g.lineTo(cx+5,cy);g.lineTo(cx-2,cy+8);g.lineTo(cx-5,cy);g.closePath();g.stroke()}
 }else if(k==='ember'){
  for(let i=0;i<16;i++){const u=Math.min(1,p*1.7+i*.025),cx=188-136*u+Math.sin(i*2.4)*13,cy=75-38*Math.sin(u*Math.PI)+Math.cos(i*1.7)*12;g.fillRect(cx,cy,3+i%3,3+i%2)}
  if(p>.5){for(let i=0;i<5;i++){const cx=x-18+i*9;line(cx,y+8,cx+Math.sin(i+p*8)*5,y-10-(i%3)*7)}}
 }else if(k==='verdict'){
  g.strokeRect(x-22,y-23,44,46);g.strokeRect(x-16,y-17,32,34);
  for(let i=0;i<4;i++){const a=i*Math.PI/2;line(x+Math.cos(a)*27,y+Math.sin(a)*27,x+Math.cos(a)*12,y+Math.sin(a)*12)}
  const cy=12+60*Math.min(1,p*2);g.fillRect(x-3,cy-12,6,12);if(p>.5)ring(x,y+8,12+30*(p-.5),5+10*(p-.5));
 }else if(k==='bellwave'){
  for(let i=0;i<4;i++){const u=Math.max(0,Math.min(1,p*1.7-i*.16));if(u>0){const cx=188-136*u;ring(cx,70,9+u*17,15+u*10)}}
  if(p>.5)ring(x,y,12+30*(p-.5),8+18*(p-.5));
 }
 g.restore();
}
function guardianAttackPose(p){return p<.12?0:p<.37?1:p<.65?2:p<.87?3:0}
function animateGuardianCounter(stage,fx,valid){
 if(!valid())return;
 const c=document.createElement('canvas');c.width=240;c.height=120;c.setAttribute('aria-hidden','true');c.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:6;image-rendering:pixelated';stage.appendChild(c);
 const g=c.getContext('2d');if(!g){c.remove();return}
 const start=performance.now(),reduced=ambientMotion.matches;
 const tick=now=>{if(!valid()){c.remove();return}const p=Math.max(0,Math.min(1,(now-start)/(reduced?180:fx.duration)));paintGuardianCounter(g,fx,reduced?.65:p);if(p<1)requestAnimationFrame(tick);else c.remove()};
 requestAnimationFrame(tick);
}
function creatureAttackFx(e,intent){
 const sp=e.sprite||'';
 if(intent==='SPIT')return {kind:'poison',color:'#b2c6a1',target:'hero',motion:'cast'};
 if(['HEAVY SWING','CLUB SWING','HOOF KICK','SHELL RAM','BODY CHARGE'].includes(intent))return {kind:'impact',color:'#dcb68c',target:'hero',motion:intent==='BODY CHARGE'||intent==='SHELL RAM'?'lunge':'slam'};
 if(['QUICK BITE','SCRATCH','LUNGING BITE','MANDIBLE SNAP','SCUTTLE STRIKE'].includes(intent))return {kind:'slash',color:'#e8a18a',target:'hero',motion:'lunge'};
 if(intent==='DEFENSIVE STANCE')return {kind:'shield',color:'#a9c3d8',target:'enemy',motion:'brace'};
 if(intent==='VENOM BITE'||intent==='SICKENING MIST')return {kind:'poison',color:'#9aca68',target:'hero',motion:intent==='VENOM BITE'?'lunge':'cast'};
 if(intent==='MANA DRAIN'||intent==='SOUL SIPHON')return {kind:/drone|golem|automaton/.test(sp)?'lightning':'vortex',color:'#a9a1ef',target:'hero',motion:'cast'};
 if(intent==='AIMED SHOT'||sp==='archer')return {kind:'arrow',color:'#e0c28b',target:'hero',motion:'shot'};
 if(/grub|ooze|mimic/.test(sp))return {kind:'poison',color:'#a4b879',target:'hero',motion:'surge'};
 if(/hound|dingo|jackal|hyena|spider|scorpion|stalker|rat|toad|salamander|mite|crab/.test(sp))return {kind:'slash',color:'#e8a18a',target:'hero',motion:'lunge'};
 if(/moth|bat|wraith/.test(sp))return {kind:'vortex',color:'#c1b5e5',target:'hero',motion:'swoop'};
 if(/shaman|leprechaun|drone/.test(sp))return {kind:'lightning',color:'#b2cfed',target:'hero',motion:'cast'};
 if(/golem|champion|automaton/.test(sp)||e.boss)return {kind:'impact',color:'#e1b281',target:'hero',motion:'slam'};
 return {kind:'burst',color:'#d5b18c',target:'hero',motion:'slam'};
}
function creatureCounterPoses(motion,travel){
 const rest={transform:'translate(0,0) scale(1)'},pull=Math.round(travel*.17),half=Math.round(travel*.5);
 if(motion==='lunge')return [rest,{transform:'translate('+pull+'px,4px) scale(1.12,.85)',offset:.20},{transform:'translate(-'+travel+'px,-9px) scale(1.13)',offset:.43},{transform:'translate(-'+half+'px,2px) scale(.97,1.06)',offset:.65},rest];
 if(motion==='swoop')return [rest,{transform:'translate('+pull+'px,-12px) scale(.9,1.1)',offset:.22},{transform:'translate(-'+travel+'px,-22px) scale(1.12)',offset:.48},rest];
 if(motion==='brace')return [rest,{transform:'translateY(3px) scale(1.08,.91)',offset:.3},{transform:'scale(.94,1.08)',offset:.65},rest];
 if(motion==='cast')return [{...rest,filter:'brightness(1)'},{transform:'translateY(-4px) scale(.97,1.06)',filter:'brightness(1.28)',offset:.3},{transform:'translateY(-7px) scale(1.04)',filter:'brightness(1.6)',offset:.5},{...rest,filter:'brightness(1)'}];
 if(motion==='shot')return [rest,{transform:'translateX('+pull+'px) scale(.93,1.04)',offset:.28},{transform:'translateX(-'+Math.round(pull*.5)+'px) scale(1.08,.98)',offset:.43},rest];
 if(motion==='surge')return [rest,{transform:'translateX('+pull+'px) scale(.76,1.24)',offset:.2},{transform:'translateX(-'+half+'px) scale(1.38,.74)',offset:.48},{transform:'scale(.93,1.06)',offset:.72},rest];
 return [rest,{transform:'translate('+pull+'px,-7px) scale(.96,1.12)',offset:.23},{transform:'translate(-'+half+'px,5px) scale(1.16,.86)',offset:.5},{transform:'scale(.98,1.03)',offset:.72},rest];
}
const counterSpriteRenderers={
 'sewer-rat':realisticRatArt,goblin:realisticGoblinArt,'pack-llama':(e,f,a)=>realisticLlamaArt(e,f,a),
 'flood-grub':realisticGrubArt,'mire-leprechaun':realisticMireArt,spider:realisticSpiderArt,dingo:realisticDingoArt,
 archer:realisticArcherArt,shaman:realisticShamanArt,bat:realisticBatArt,eel:realisticEelArt,scorpion:realisticScorpionArt,beetle:realisticBeetleArt,
 'mire-toad':(e,f,a)=>realisticBeastArt(e.sprite,f,a,e),'blackwater-toad':(e,f,a)=>realisticBeastArt(e.sprite,f,a,e),'rail-hound':(e,f,a)=>realisticBeastArt(e.sprite,f,a,e),
 'signal-drone':(e,f,a)=>realisticDroneArt(e.sprite,f,a,e),'beacon-drone':(e,f,a)=>realisticDroneArt(e.sprite,f,a,e),
 'copper-golem':(e,f,a)=>realisticGolemArt(e.sprite,f,a,e),'judgment-golem':(e,f,a)=>realisticGolemArt(e.sprite,f,a,e),
 'ticket-automaton':(e,f,a)=>realisticAutomatonArt(e.sprite,f,a,e),'resonance-automaton':(e,f,a)=>realisticAutomatonArt(e.sprite,f,a,e),
 'prism-moth':(e,f,a)=>realisticMothArt(e.sprite,f,a,e),'crypt-moth':(e,f,a)=>realisticMothArt(e.sprite,f,a,e),
 'rust-mite':(e,f,a)=>realisticShellArt(e.sprite,f,a,e),'sluice-crab':(e,f,a)=>realisticShellArt(e.sprite,f,a,e),'salt-crawler':(e,f,a)=>realisticShellArt(e.sprite,f,a,e),
 'rope-stalker':(e,f,a)=>realisticPredatorArt(e.sprite,f,a,e),'ember-salamander':(e,f,a)=>realisticPredatorArt(e.sprite,f,a,e),'ash-jackal':(e,f,a)=>realisticPredatorArt(e.sprite,f,a,e),'ink-ooze':(e,f,a)=>realisticOozeArt(e.sprite,f,a,e),mimic:(e,f)=>realisticMimicArt(e,f,true)
};
const counterVisualRuns=new WeakMap();
function counterProjectileKind(enemy,fx){
 if(fx.motion==='shot')return 'arrow';
 if(fx.motion!=='cast'&&fx.motion!=='swoop')return null;
 if(fx.kind==='poison')return 'mist';
 if(/drone|automaton|golem/.test(enemy.sprite||''))return 'bolt';
 if(fx.kind==='lightning')return 'beam';
 if(fx.kind==='vortex')return 'orb';
 return null;
}
function crawlerProjectileKind(theme){
 return ({arrow:'arrow',lightning:'beam',vortex:'orb',burst:'bolt'})[theme[1]]||null;
}
function animateCounterProjectile(stage,battle,fx,kind,duration,valid,fromHero=false){
 if(!valid())return Promise.resolve(false);
 const c=document.createElement('canvas');c.width=240;c.height=120;c.setAttribute('aria-hidden','true');c.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:6;image-rendering:pixelated';stage.appendChild(c);
 const g=c.getContext('2d');if(!g){c.remove();return Promise.resolve(false)}
 const origin=battleTargetPoint(stage,fromHero?'hero':'enemy'),destination=battleTargetPoint(stage,fromHero?'enemy':'hero'),from=origin.x,to=destination.x;
 return new Promise(resolve=>{
  // A delayed first frame must still show the projectile at its source.
  let start;
  const tick=now=>{
   try{
   if(!valid()){c.remove();resolve(false);return}
   start ??= now;
   const p=Math.min(1,Math.max(0,(now-start)/duration)),x=from+(to-from)*p,y=origin.y+(destination.y-origin.y)*p-(kind==='arrow'?14:5)*Math.sin(Math.PI*p);
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,240,120);g.fillStyle=fx.color;g.strokeStyle=fx.color;
   if(fromHero&&kind!=='beam'){g.translate(240,0);g.scale(-1,1)}
   const px=fromHero&&kind!=='beam'?240-x:x;
   if(kind==='arrow'){g.fillRect(Math.round(px),Math.round(y),21,2);g.beginPath();g.moveTo(px-5,y+1);g.lineTo(px+3,y-3);g.lineTo(px+3,y+5);g.fill();g.fillRect(px+17,y-2,4,6)}
   else if(kind==='beam'){g.lineWidth=5;g.globalAlpha=.25;g.beginPath();g.moveTo(from,origin.y);g.lineTo(px,y);g.stroke();g.globalAlpha=1;g.lineWidth=2;g.beginPath();g.moveTo(from,origin.y);for(let i=1;i<=8;i++){const q=i/8;g.lineTo(from+(px-from)*q,origin.y+(y-origin.y)*q+(i===8?0:Math.sin(i*2+p*17)*4))}g.stroke()}
   else if(kind==='mist'){for(let i=0;i<12;i++){g.globalAlpha=.25+.5*(1-i/12);g.fillRect(Math.round(px+i*3),Math.round(y+Math.sin(i*2+p*8)*9),5,4)}}
   else{for(let i=0;i<7;i++){g.globalAlpha=(7-i)/10;g.fillRect(Math.round(px+i*4),Math.round(y+Math.sin(i+p*9)*3),kind==='bolt'?8:5,kind==='bolt'?3:5)}g.globalAlpha=1;g.fillStyle='#eff4df';g.fillRect(Math.round(px)-2,Math.round(y)-2,5,5)}
   g.globalAlpha=1;
   if(p>=1){c.remove();resolve(true)}else requestAnimationFrame(tick);
   }catch(error){c.remove();console.warn('Projectile presentation skipped:',error);resolve(false)}
  };requestAnimationFrame(tick)
 })
}
function presentCreatureCounter(stage,battle,enemy,intent,damage){
 if(!stage||!battle||!enemy||damage<=0)return;
 const signature=guardianCounterStyle(enemy,state.floor,intent),fx=signature||creatureAttackFx(enemy,intent),img=stage.querySelector('.opponent img'),impact=stage.querySelector('.impact');
 if(impact)impact.textContent=intent==='Standard attack'?enemy.name+' attacks':intent;
 const duration=signature?.duration||(fx.motion==='shot'?480:fx.motion==='cast'?560:fx.motion==='slam'?540:420);
 const token={};counterVisualRuns.set(stage,token);
 const valid=()=>stage.isConnected&&bossFight===battle&&battle.e===enemy&&counterVisualRuns.get(stage)===token;
 if(signature){
  if(!ambientMotion.matches&&img?.animate)img.animate(creatureCounterPoses(fx.motion,Math.round(stage.clientWidth*.23)),{duration});
  if(!ambientMotion.matches&&img){
   const floor=state.floor,original=img.src,frames=new Map();
   let previous,p=0;
   const tick=now=>{
    if(!valid()||!img.isConnected)return;
    // Preserve wind-up, contact and recoil on slow frames. Discard stale poses after suspension.
    const elapsed=previous===undefined?0:Math.max(0,now-previous);
    previous=now;
    p+=elapsed>duration*2?1:Math.min(.25,elapsed/duration);
    if(p>=1){img.src=original;return}
    const pose=guardianAttackPose(p),frame=pose===2?2:0,key=pose+'/'+frame;
    if(!frames.has(key)){const art=guardianSprite(floor,frame,pose);if(art)frames.set(key,duelCreatureArt(enemy,art).toDataURL())}
    const src=frames.get(key);if(src&&img.src!==src)img.src=src;
    requestAnimationFrame(tick);
   };requestAnimationFrame(tick);
  }
  animateGuardianCounter(stage,fx,valid);return
 }
 if(ambientMotion.matches){combatEffect(stage,[fx.color,fx.kind],fx.target,battle,380);return}
 if(img?.animate){const travel=Math.round(stage.clientWidth*.23);img.animate(creatureCounterPoses(fx.motion,travel),{duration});}
 const renderer=!enemy.boss&&fx.motion!=='brace'&&counterSpriteRenderers[enemy.sprite];
 const original=img?.src;
 if(img&&renderer){
  const started=performance.now(),frames=new Map();
  const tick=now=>{
   if(!valid()||!img.isConnected)return;
   const p=(now-started)/duration;
   if(p>=1){img.src=original;return}
   const active=p>=.18&&p<.72,frame=Math.min(11,Math.max(0,Math.floor(p*12))),key=frame+'/'+active;
   if(!frames.has(key)){const art=renderer(enemy,frame,active);if(art)frames.set(key,duelCreatureArt(enemy,art).toDataURL())}
   const src=frames.get(key);if(src&&img.src!==src)img.src=src;
   requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
 }
 const projectile=counterProjectileKind(enemy,fx);
 if(projectile){setTimeout(()=>{if(valid())animateCounterProjectile(stage,battle,fx,projectile,Math.round(duration*.38),valid).then(arrived=>{if(arrived&&valid())combatEffect(stage,[fx.color,projectile==='arrow'?'burst':fx.kind],fx.target,battle,380)})},Math.round(duration*.30))}
 else setTimeout(()=>{if(valid())combatEffect(stage,[fx.color,fx.kind],fx.target,battle,380)},Math.round(duration*.43));
}
function presentResolvedTurn(enemy,beforeEnemy,beforeHp,action,intent,priorTurn){const stage=$('.duel-stage'),enemyLoss=Math.max(0,beforeEnemy-Math.max(0,enemy.hp)),heroLoss=Math.max(0,beforeHp-state.hp);if(!stage||!bossFight||bossFight.e!==enemy)return;const show=(value,kind)=>{const tag=document.createElement('span');tag.className='resolved-hit '+kind+(kind==='enemy-hit'&&bossFight.lastCritical?' critical-hit':'');tag.textContent='−'+value;const point=battleTargetPoint(stage,kind==='hero-hit'?'hero':'enemy');tag.style.left=(point.x/240*100)+'%';tag.style.top=(Math.max(2,point.y/120*100-19))+'%';tag.style.bottom='auto';stage.appendChild(tag);setTimeout(()=>tag.remove(),850)};if(enemyLoss){show(enemyLoss,'enemy-hit');if(!ambientMotion.matches)stage.querySelector('.opponent img')?.animate?.([{opacity:1},{opacity:.65,filter:'brightness(1.7)'},{opacity:1}],{duration:220})}if(bossFight.turn>priorTurn&&enemy.alive)presentCreatureCounter(stage,bossFight,enemy,intent,1);if(heroLoss){show(heroLoss,'hero-hit');if(!ambientMotion.matches)stage.querySelector('.crawler')?.animate?.([{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(0)'}],{duration:240})}}
function presentFieldVictory(enemy){
 if(state.dead||bossFight||state.hall||state.cityInterior||state.chapter!=='mine')return;
 const text=enemy.localBoss?'LOCAL BOSS DEFEATED':enemy.chief?'MINIBOSS DEFEATED':'ENCOUNTER WON';
 // Use the existing non-blocking field toast; remains stay where they fell.
 notify(text+' · +'+Math.max(0,Number(enemy.xp)||0)+' XP · Loot remains');
}
function bossScreen(){encounterScreen()}
function activeRelic(slot,key){
 return !window.DCKNet?.inRoom&&equippedCondition(slot)>0&&state.inventory.some(i=>i.qty>0&&i.id===state.equipment?.[slot]&&i.relic===key);
}
function guardianRelic(floor){
 return ({6:'last-light-blade-4',12:'bastion-of-echoes-4',18:'heart-of-the-storm-5'})[floor]||null;
}
function awardGuardianRelic(floor){
 if(window.DCKNet?.inRoom)return null;
 const id=guardianRelic(floor);if(!id||state.relicClaims?.[id])return null;
 if(!recoverRankedGear(id,1))return null;
 (state.relicClaims??={})[id]=true;
 const item=state.inventory.find(i=>i.id===id);feed('LEGENDARY RELIC: '+safeAttr(item.name));notify('LEGENDARY RELIC · '+item.name);return item;
}
function relicOffense(e,action,damage,magical){
 let bonus=0,log='';
 if(damage>0&&action==='attack'&&e.hp<=e.max*.3&&activeRelic('weapon','execution')){
  bonus=Math.max(1,Math.floor(damage*.25));log+='Last Light +'+bonus+' damage. ';
 }
 if(damage>0&&magical&&activeRelic('charm','stormheart')){
  const before=state.mp;state.mp=Math.min(state.maxMp,state.mp+3);if(state.mp>before)log+='Stormheart restored '+(state.mp-before)+' MP. ';
 }
 return {bonus,log};
}
function relicDefense(b,hit){
 if(hit>=state.hp&&state.hp>1&&!b.relicLastStand&&activeRelic('armor','bastion')){
  b.relicLastStand=true;return {hit:state.hp-1,log:'Last Stand prevented a lethal blow. '};
 }
 return {hit,log:''};
}
function elementalAffinity(e){
 const name=String(e?.name||'').toLowerCase(),sprite=e?.sprite||'';
 if(/kiln|furnace|cinder|ash|coal/.test(name))return {fire:.5,frost:1.5,storm:1};
 if(/flood|brine|barnacle|silt|spillway/.test(name)||['eel','flood-grub'].includes(sprite))return {fire:1,frost:.75,storm:1.5};
 if(['spider','bat','mimic','sewer-rat','dingo'].includes(sprite))return {fire:1.5,frost:1,storm:1};
 if(['skeleton','bone-champion'].includes(sprite))return {fire:1.25,frost:.5,storm:1};
 if(sprite==='wraith')return {fire:1,frost:1,storm:.5};
 return {fire:1,frost:1,storm:1};
}
function activeRune(slot,key){
 return !window.DCKNet?.inRoom&&equippedCondition(slot)>0&&state.inventory.some(i=>i.qty>0&&i.id===state.equipment?.[slot]&&i.rune===key);
}
function elementalHit(e,element,base){
 const multiplier=elementalAffinity(e)[element]||1;
 return {damage:Math.max(0,Math.round(base*multiplier)),multiplier};
}
function elementalTurn(b,e,action,damage,magical){
 if(window.DCKNet?.inRoom)return {damage:0,log:''};
 b.elemental??={};const id=String(entities.indexOf(e)),status=b.elemental[id]??={burn:0};
 let bonus=0,log='';
 if(status.burn>0){const hit=elementalHit(e,'fire',3);bonus+=hit.damage;status.burn--;log+='Burn: '+hit.damage+'. '}
 const element=damage>0&&action==='attack'&&activeRune('weapon','ember')?'fire':damage>0&&magical&&activeRune('charm','storm')?'storm':null;
 if(element){const hit=elementalHit(e,element,element==='fire'?4:6);bonus+=hit.damage;log+=element.toUpperCase()+' +'+hit.damage+(hit.multiplier>1?' (weakness)':hit.multiplier<1?' (resisted)':'')+'. ';if(element==='fire'&&hit.multiplier>=1)status.burn=2;}
 return {damage:bonus,log};
}
function frostGuard(e,hit,guard){
 if(!activeRune('armor','frost')||!guard)return {hit,log:''};
 const amount=Math.min(Math.max(0,hit-1),elementalHit(e,'frost',4).damage);
 return {hit:hit-amount,log:amount?'Frost ward absorbed '+amount+'. ':''};
}
function elementalReadout(e,b){
 if(window.DCKNet?.inRoom)return '';
 const a=elementalAffinity(e),parts=Object.entries(a).filter(([,v])=>v!==1).map(([k,v])=>k+' '+(v>1?'weakness':'resistance')+' ×'+v);
 const burn=b.elemental?.[String(entities.indexOf(e))]?.burn||0;
 return (parts.length?parts.join(' · '):'No elemental affinities')+(burn?' · Burning '+burn+' turns':'');
}
function resolvedStrike(d,e,intent,magical){if(d<=0)return 0;const armor=magical?Math.floor((e.armor||0)/3):e.armor||0;d=Math.max(1,d-armor);if(intent==='DEFENSIVE STANCE'&&!magical)d=Math.max(1,Math.floor(d*.5));if(magical&&['skeleton','bone-champion'].includes(e.sprite))d=Math.ceil(d*1.25);if(magical&&e.sprite==='wraith')d=Math.max(1,Math.floor(d*.75));return d}
function bossTurn(action,strike,selectedAction=action){let b=bossFight;if(!b||state.dead)return;
 const nextStrength=strengthAfter(b.strength,selectedAction);
 if(nextStrength===null)return;
 b.lastSelectedAction=selectedAction;let e=b.e,intent=bossIntent(b),d=0,guard=false;const masteryKey=masteryMoveKey(action,selectedAction,gearLook().weapon||null,state.character?.race);if(techniques[action]&&action!=='mend'){if(!prepared().includes(action)||state.mp<abilityCost(action))return;state.mp-=abilityCost(action);d=strike;guard=action==='brace'||action==='bastion'||!!techniques[action].guard||(action==='racial'&&!!racialEffect().guard)}if(action==='guard')b.guards=(b.guards||0)+1;if(action==='attack')d=strike??(state.power+Math.floor(Math.random()*5));if(action==='trap'){if(b.trapUsed){b.log='The arena trap is spent.';bossScreen();return}b.trapUsed=true;d=25+state.level*3;guard=true}if(action==='guard')guard=true;if(action==='focus'){state.mp=Math.min(state.maxMp,state.mp+focusMana(state.maxMp));guard=true}const minorRecovery=action==='minorheal'?applyMinorHeal(state):null;if(action==='minorheal'&&!minorRecovery){bossScreen();return}if(action==='mend'&&!mend())return;if(action==='heal'){let i=state.inventory.find(i=>i.id==='tonic'&&i.qty>0);if(!i){b.log='No health tonics left.';bossScreen();return}if(state.hp>=state.maxHp&&!conditionText()&&!b.poison){b.log='Health already full.';bossScreen();return}i.qty--;restoreHealth(tonicHealing())}
 b.strength=nextStrength;
 if(d>0){if(action==='attack'){d=Math.max(1,d-wornPenalty('weapon'));wearEquipped('weapon',2)}else if(techniques[action]){d=Math.max(1,d-wornPenalty('charm'));wearEquipped('charm',2)}const magical=!!techniques[action]&&(['magic','mana'].includes(techniques[action].scale)||['bell','tide','catalyst'].includes(action)||(action==='racial'&&racialEffect().magic));d=resolvedStrike(d,e,intent,magical);d=masteryDamage(state,masteryKey,d);}
 b.lastCritical=d>0&&hitsWeakPoint(e,selectedAction);
 d=criticalStrike(d,e,selectedAction);
 const critLog=b.lastCritical?'Critical ×1.5 · '+d+' damage. ':'';
 if(b.lastCritical&&d>=e.hp)notify('CRITICAL · '+d+' damage');
 const masteryHit=Math.min(e.hp,d);const magicRune=!!techniques[action]&&(['magic','mana'].includes(techniques[action].scale)||['bell','tide','catalyst'].includes(action)||(action==='racial'&&racialEffect().magic));const elemental=elementalTurn(b,e,action,d,magicRune),relic=relicOffense(e,action,d,magicRune);const healRatio=action==='racial'?racialEffect().heal:techniques[action]?.heal;if(healRatio)state.hp=Math.min(state.maxHp,state.hp+Math.floor(Math.min(e.hp,d)*healRatio));d+=elemental.damage+relic.bonus+(b.assist||0)+resolvePartyTargets(b);b.assist=0;const companion=readyPet();let petLog=elemental.log+relic.log;if(companion&&e.hp>d){const {p,stats}=companion;const damage=stats.power;d+=damage;petLog+=(p.name||animalNames[p.species]||'Companion')+' strikes for '+damage+'. ';}const assist=crawlerAssist(b,e,d,action);d+=assist.bonus;petLog+=assist.log;e.hp=Math.max(0,e.hp-d);const mastery=creditAttackMastery(state,e,masteryKey,masteryHit);if(mastery?.rankUp){const label=masteryMoveCatalog().get(masteryKey)||'Attack';feed(safeAttr(label)+' reached mastery '+mastery.rank+'.');notify(label+' · MASTERY '+mastery.rank)}if(e.boss&&e.hp>0&&e.hp<=e.max*.5&&!b.spokenHalf){b.spokenHalf=true;b.speech=guardianDialogue[state.floor]?.[1]||'You will regret that.'}else if(b.turn>1)b.speech=null;if(e.hp<=0){partyRoundDamage(b,e,true);finalizeEnemyDeaths([e]);if(!e.cityProtector&&!e.paidHunter){state.kills++;petVictory();crawlerAllyVictory();}if(!e.boss){
if(!e.cityProtector&&!e.paidHunter){state.xp+=e.xp;state.gold+=5+Math.floor(Math.random()*12)+Math.floor(state.floor/2)}else if(e.cityProtector){const history=state.cityHostility??={};const record=history[e.cityFloor]??={attacks:1};record.protectorDefeated=true;feed('The warden falls. City services on this floor remain hostile.')}if(e.campRaid)finishCampRaid(e);if(e.cityPit)finishCityPit(e);if(e.allyNemesis)finishAllyNemesis(e);if(e.allyCaptor)finishAllyRescue(e);if(e.courierAmbush){const escort=activeCourier();if(escort){escort.ambushDefeated=true;highlight('Protected the missing courier from a pursuer.',25);notify('Pursuer defeated · Continue escort')}}if(e.courierGuard&&state.cityInvestigations?.[state.floor]){state.cityInvestigations[state.floor].guardDefeated=true;notify('Guard defeated · Free the captive courier')}if(e.ambushFaction&&state.factionAmbushes?.[state.floor]){state.factionAmbushes[state.floor].result='defeated';feed('Faction enforcer defeated. The grievance remains.')}if(e.localBoss){state.gold+=50+state.floor*15;awardBox(state.floor>=8?'Gold':'Silver');feed((e.optionalMiniboss?'Optional miniboss':'Hidden local boss')+' defeated. Premium loot awarded.');if(e.minibossId){const records=state.optionalBossRecord??=[];if(!records.some(r=>r.id===e.minibossId))records.push({id:e.minibossId,floor:state.floor,name:e.name})}}const next=encounterAllies(b)[0];if(next){b.group=b.group.filter(i=>entities[i]!==next);b.e=next;b.partyActions={};b.turn++;b.log=critLog+e.name+' falls. '+next.name+' steps forward!';checkLevel();persistCampaign();bossScreen();render();return}bossFight=null;
const milestones={10:['Unlicensed Exterminator','Silver'],30:['The Neighborhood Is Quiet Now','Gold'],100:['Population Control Department','Celestial']};
if(milestones[state.kills])ridiculous(...milestones[state.kills]);
if(!e.cityProtector&&!e.paidHunter&&!e.hatchling&&Math.random()<.025+state.floor*.0015)awardBox(state.floor>=12?'Gold':state.floor>=6?'Silver':'Bronze');
if(!e.cityProtector&&!e.paidHunter&&Math.random()<.4)entities.push({type:'loot',x:e.x,y:e.y,icon:'✦',name:'Dropped cache',alive:true});
closeModal();if(!e.cityProtector&&!e.paidHunter&&state.kills===1){unlock('First blood');ridiculous('Local Pest Control')}checkLevel();feed(e.cityProtector?'The city protector falls. No reward is issued.':e.paidHunter?'The off-world hunter is defeated. The audience gets no bounty payout.':e.name+' falls. Search its belongings with Loot.');persistCampaign();render();presentFieldVictory(e);return
}recordGuardian(state.floor,e.name,b.turn,b.guards||0);const relicReward=awardGuardianRelic(state.floor);state.xp+=e.xp+100;state.gold+=250+state.floor*50;if(window.DCKNet?.isHost)for(let [id,p] of Object.entries(netPlayers))if(p.floor===state.floor&&Math.hypot(p.x-e.x,p.y-e.y)<=8)window.DCKNet.sendReward(id,50,e.xp||100,'tonic',{floor:state.floor,name:e.name});giveItem('tonic',2+Math.floor(state.floor/6));if(state.floor>=6)giveItem('shard',2);if(state.floor>=3&&!window.DCKNet?.inRoom){const gem=guardianGem(state.floor);giveItem(gem,1);feed('Guardian gemstone recovered: '+supplies[gem].name)}if(state.achievements.includes('Management Has Been Terminated'))awardBox('Gold');else ridiculous('Management Has Been Terminated','Gold');awardBox(guardianRewardTier(state.floor));checkLevel();$('#bossbar').classList.add('hidden');bossFight=null;showModal('<h2>GUARDIAN DEFEATED</h2><p>Two premium loot boxes and bonus gold awarded. Loot the remains in the dungeon.</p>'+(relicReward?'<p>Legendary relic: '+safeAttr(relicReward.name)+' · '+safeAttr(relicReward.ability)+'</p>':'')+'<button class="widebtn" id="bossDone">CONTINUE</button>');if(state.floor===3&&state.foundKeeper){state.minersFree=true;caption('Iven','Hear that? Three bells. The cage is moving. My crew is going home.',true)}$('#bossDone').onclick=closeModal;save();render();return}let hit=Math.max(1,Math.floor((e.atk*enemyIntentMultiplier(intent)-state.armor)*(guard?.25:1)));partyRoundDamage(b,e,false,intent);
if(intent==='SOUL SIPHON'&&!guard){const drain=Math.min(state.mp,5+Math.floor(state.floor/2));state.mp-=drain;e.hp=Math.min(e.max,e.hp+Math.max(3,drain*2));hit+=Math.floor(state.floor/2)}
if(intent==='SICKENING MIST')mistCloud(e);
if(intent==='SICKENING MIST'&&!guard)(state.wounds??={}).sick=true;
if(intent==='MANA DRAIN'&&!guard){state.mp=Math.max(0,state.mp-8);hit+=4}if(intent==='ARMOR SHATTER'&&!guard)hit+=Math.min(12,state.armor);if(state.wounds?.poison||b.poison>0)hit+=2;if(state.wounds?.bleed&&!guard)hit+=1;const reinforcements=encounterAllies(b);const coordinated=intent==='PACK STRIKE'&&reinforcements.some(m=>m.sprite===e.sprite);const extra=reinforcements.reduce((sum,m)=>sum+Math.max(1,Math.floor(Math.max(1,m.atk-state.armor)*(guard?.2:floorDifficulty(state.floor).groupDamage)*(coordinated&&!guard&&m.sprite===e.sprite?1.25:1))),0);if(coordinated)petLog+=guard?'You brace against a coordinated pack attack. ':'The pack attacks in concert! ';hit+=extra;hit=Math.max(1,hit-assist.shield);const interception=allyIntercept(hit);if(interception){hit=interception.hit;petLog+=interception.name+' intercepts '+interception.damage+' damage! ';b.interceptAchievement=true;}if(b.turn%3===0){for(const a of recruitedCrawlers()){if(a.hp<=0||allyCaptive(a))continue;const injury=Math.max(1,Math.floor(e.atk*(allyCombatDecision(a,b)==='brace'?.10:a.role==='Guardian'?.5:.25))-Math.max(0,allyGearStats(a).armor));a.hp=Math.max(0,a.hp-injury);if(a.hp===0)changeAllyLoyalty(a,allyPersonality(a)==='Survivor'?-22:-15,'I was incapacitated in battle. I need treatment.');petLog+=a.profile.name+' takes '+injury+' damage. '}}if(companion&&b.turn%3===0){const {p,stats}=companion;const injury=Math.max(1,Math.floor(e.atk*.5)-stats.armor);p.hp=Math.max(0,p.hp-injury);petLog+='Companion takes '+injury+' damage. '+(p.hp===0?'Companion is incapacitated. ':'')}hit+=wornPenalty('armor');const ward=frostGuard(e,hit,guard);hit=ward.hit;petLog+=ward.log;const underwear=underwearProtection(hit,oddEquipmentFlags().shield,b.underwearShieldUsed);hit=underwear.hit;b.underwearShieldUsed=underwear.spent;if(underwear.absorbed)petLog+='Questionable Protection absorbed '+underwear.absorbed+' damage. ';const protection=relicDefense(b,hit);hit=protection.hit;petLog+=protection.log;state.hp=Math.max(0,state.hp-hit);wearEquipped('armor',guard?1:2);registerHit(e,hit,guard,intent==='VENOM BITE');if(b.interceptAchievement&&state.hp>0){b.interceptAchievement=false;companionAchievement('Someone Has Your Back','Silver')}b.log=critLog+petLog+(minorRecovery?minorHealFeedback(minorRecovery)+'. ':'')+(d?'Party dealt '+d+' damage. ':minorRecovery?'':guard?'You brace for impact. ':action==='focus'?'You recover mana. ':'You recover health. ')+(e.boss?'The guardian':'The enemy group')+' deals '+hit+' damage.'+(extra?' Reinforcements contribute '+extra+' damage.':'');b.turn++;if(state.hp<=0){state.dead=true;bossFight=null;save();openDeath();return}persistCampaign();bossScreen();render();sendPartyWorld()}
function attack(){if(state.cityInterior){const cityTarget=cityAssaultTarget();if(cityTarget){cityAssaultWarning(cityTarget);return}notify('Leave the establishment to attack.');return}if(window.DCKNet?.recovering)return;if(state.chapter==='create'||state.chapter==='surface'||state.chapter==='descent')return;if(state.dead||bossFight||sanctuaryAt(state.x,state.y))return;if(partyGuest()){if(!state.dead&&attackCooldown<=0){attackCooldown=.48;attackStarted=performance.now();if(partyEncounter?.roundId){notify('Choose a weapon move in the party combat controls.');render()}else {window.DCKNet.sendIntent('attack');notify('Shared combat requires the host near your target.')}}return}let guardian=entities.find(e=>e.boss&&e.alive&&(!state.arena||inArena(state.x,state.y))&&Math.hypot(e.x-state.x,e.y-state.y)<=2.15&&crawlerLineClear(e.x,e.y));if(guardian){beginBoss(guardian);return}if(state.dead||attackCooldown>0)return;attackCooldown=.48;attackStarted=performance.now();let targets=entities.filter(e=>e.alive&&Math.hypot(e.x-state.x,e.y-state.y)<=2.15&&crawlerLineClear(e.x,e.y));targets=targets.filter(e=>e.type==='enemy'&&!e.boss&&!e.passiveGrub);if(!targets.length){const cityTarget=cityAssaultTarget();if(cityTarget){cityAssaultWarning(cityTarget);return}if(!strikeBreakable())beep(110,.06);return}targets.sort((a,b)=>Math.hypot(a.x-state.x,a.y-state.y)-Math.hypot(b.x-state.x,b.y-state.y));let e=targets[0];if(!partyGuest()){beginBoss(e);return}let dmg=state.power+(state.pet?.crawler&&!orphanedPet()?state.pet.level+1:0)+Math.floor(Math.random()*5);e.hp-=dmg;particles.push({x:e.x,y:e.y,t:0,kind:'hit',text:'-'+dmg});beep(230,.08,'sawtooth');feed('You strike '+e.name+' for <b>'+dmg+'</b> damage.');if(e.hp<=0){finalizeEnemyDeaths([e]);state.kills++;petVictory();if(state.kills===1)ridiculous('Local Pest Control');if(state.kills===10)ridiculous('Unlicensed Exterminator','Silver');if(state.kills===100)ridiculous('Population Control Department','Celestial');if(state.kills===100)ridiculous('Population Control Department','Celestial');if(state.kills===30)ridiculous('The Neighborhood Is Quiet Now','Gold');if(Math.random()<.08)awardBox('Bronze');if(e.boss)ridiculous('Management Has Been Terminated','Gold');state.xp+=e.xp;state.gold+=Math.floor(5+Math.random()*12);feed('<b>'+e.name+'</b> falls. Remains left behind. +'+e.xp+' XP.');particles.push({x:e.x,y:e.y,t:0,kind:'death'});checkLevel();if(state.kills>=1)unlock('First blood');if(e.boss){state.gold+=100;state.xp+=100;unlock('Warden breaker');ai('The Warden is down. The audience is… cautiously impressed.');$('#bossbar').classList.add('hidden')}if(Math.random()<.4)entities.push({type:'loot',x:e.x,y:e.y,icon:'✦',name:'Dropped cache',alive:true})}render();}

function takeDamage(n,e){if(state.dead)return;if(sanctuaryAt(state.x,state.y))return;hurtAt=performance.now();let d=Math.max(1,n-state.armor+wornPenalty('armor'));state.hp=Math.max(0,state.hp-d);wearEquipped('armor',2);registerHit(e,d);particles.push({x:state.x,y:state.y,t:0,kind:'hurt',text:'-'+d});feed('<b>'+e.name+'</b> hits you for '+d+' damage.');beep(90,.12,'sawtooth');if(state.hp<=0){state.dead=true;feed('<b>You have fallen.</b> The dungeon claims another crawler.');unlock('Down but not out');notify('CRAWLER DOWN — TAP REVIVE');save();setTimeout(()=>openDeath(),600)}}
function sanctuaryAt(x,y){return (state.sanctuaries||[state.safe].filter(Boolean)).find(q=>q.room?x>=q.room.x&&x<q.room.x+q.room.w&&y>=q.room.y&&y<q.room.y+q.room.h:Math.hypot(x-q.x,y-q.y)<=2)}function buildSanctuaries(rooms=[],limit=W){
 const originalCount=state.sanctuaries.length;
 const additional=state.layoutVersion===5&&rooms.length>3;
 const exterior=additional?tiles.map(row=>Uint8Array.from(row,t=>t===1?1:0)):null;
 const targets=additional?rooms.slice(2,-1):[];
 const targetCount=Math.min(24,Math.max(15,Math.ceil(W*H/3200)));
 const approaches=[[0,-2],[0,5],[-2,0],[6,0]];
 for(let index=0,placed=0;index<state.sanctuaries.length||(additional&&placed<targetCount&&targets.length);index++){
  const extra=index>=originalCount;
  if(extra){
   // Spread new doors to gaps between existing shelters, using deterministic room order for ties.
   let bestIndex=-1,bestGap=0;
   for(const [i,room] of targets.entries()){
    let gap=Infinity;
    for(const q of state.sanctuaries)if(q.room)gap=Math.min(gap,(q.x-room.cx)**2+(q.y-room.cy)**2);
    if(gap>bestGap){bestIndex=i;bestGap=gap}
   }
   if(bestIndex<0||bestGap<64)break;
   const [room]=targets.splice(bestIndex,1);
   state.sanctuaries.push({x:room.cx,y:room.cy,rested:false});
  }
  const shelter=state.sanctuaries[index];
  // The footprint and its one-tile border must be free of floor and stairs.
  // Rebuild the summed area after each shelter because carving changes the grid.
  const occupied=Array.from({length:H+1},()=>new Uint32Array(W+1));
  for(let y=0;y<H;y++){
   let rowTotal=0;
   for(let x=0;x<W;x++){
    const cell=tiles[y][x];
    if(cell===1||cell===3)rowTotal++;
    occupied[y+1][x+1]=occupied[y][x+1]+rowTotal;
   }
  }
  let best=null,bestDistance=Infinity;
  for(let y=2;y<H-6;y++)for(let x=2;x<(extra?limit:W)-8;x++){
   const covered=occupied[y+5][x+6]-occupied[y-1][x+6]-occupied[y+5][x-1]+occupied[y-1][x-1];
   if(covered)continue;
   const distance=(x-shelter.x)**2+(y-shelter.y)**2;
   if(distance>=bestDistance)continue;
   const approach=approaches.find(([dx,dy])=>{
    const ay=y+(dy===0?1:dy),ax=x+(dx===0?2:dx);
    // Every new-layout doorway must open onto the exterior network, not another refuge.
    return tiles[ay][ax]===1&&(!exterior||exterior[ay][ax]===1);
   });
   if(approach){best={x,y,approach};bestDistance=distance;}
  }
  if(!best)continue;
  const {x,y,approach:[dx,dy]}=best;
  for(let j=y-1;j<=y+4;j++)for(let i=x-1;i<=x+5;i++)tiles[j][i]=(i>=x&&i<x+5&&j>=y&&j<y+4)?1:2;
  const door={x:dx<0?x-1:dx>0?x+5:x+2,y:dy<0?y-1:dy>0?y+4:y+1};
  tiles[door.y][door.x]=1;
  Object.assign(shelter,{x:x+2,y:y+2,room:{x,y,w:5,h:4},door});placed++;
 }
 state.sanctuaries=state.sanctuaries.filter(shelter=>shelter.room);
 for(const [i,q] of state.sanctuaries.entries()){q.interiorLayout=sanctuaryLayoutFor(state.floor,i);q.hallLayout=sanctuaryHallLayoutFor(state.floor,i);q.refugeKind=sanctuaryKindFor(state.floor,i)}
 const first=state.sanctuaries[0];
 if(first)state.safe={x:first.x,y:first.y};
}
function pursueCrawler(enemy,target=state){
  // Search a bounded route around props and stop adjacent to a live crawler.
  const queue=[[enemy.x,enemy.y,null]],seen=new Set([enemy.y*W+enemy.x]);
  for(let i=0;i<queue.length&&i<260;i++){
    const [x,y,first]=queue[i];
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const a=x+dx,b=y+dy,key=b*W+a;
      if(seen.has(key)||solid(a,b)||sanctuaryAt(a,b)||tile(a,b)===3||submerged(a,b)||state.sanctuaries?.some(q=>q.door?.x===a&&q.door?.y===b))continue;
      if(a===target.x&&b===target.y){if(first)[enemy.x,enemy.y]=first;else if(!(a===state.x&&b===state.y)&&!enemyOccupancy?.has(key)&&!(step&&step.nx===a&&step.ny===b)){enemy.x=a;enemy.y=b}return}
      if(a===state.x&&b===state.y)continue;
      if((step&&step.nx===a&&step.ny===b)||(enemyOccupancy?enemyOccupancy.has(b*W+a):entities.some(e=>e!==enemy&&e.alive&&e.x===a&&e.y===b)))continue;
      seen.add(key);queue.push([a,b,first||[a,b]]);
    }
  }
}
let enemyOccupancy=null;
let enemyAccumulator=0,enemySimulationFloor=0,enemyScanOffset=0;
function exposedBackpack(){return modalOpen()&&state.chapter==='mine'&&!state.hall&&!state.cityInterior&&!sanctuaryAt(state.x,state.y)&&!!$('#modalBody .bag-layout');}
function interruptBackpack(){
 if(!exposedBackpack())return false;
 const screen=$('#inspectScreen');
 if(screen.open){screen.close();$('#inspectAction').onclick=null;document.getElementById('inventoryActions')?.remove();resumeInspectionClock();}
 closeModal();return true;
}
function advanceEnemySimulation(dt){if(enemySimulationFloor!==state.floor){enemyAccumulator=0;enemySimulationFloor=state.floor}if(state.hall||state.dead||bossFight||(modalOpen()&&!exposedBackpack())){enemyAccumulator=0;return}enemyAccumulator+=dt;const interval=entities.length>=350?.125:.075;if(enemyAccumulator>=interval){const elapsed=Math.min(.2,enemyAccumulator);enemyAccumulator=0;enemyTick(elapsed)}}
// Pack members prefer separate approach lanes, without bypassing collision or sanctuary rules.
function packApproachOptions(e,target,opts){
 if(!isPackPredator(e))return opts;
 const current=Math.abs(e.x-target.x)+Math.abs(e.y-target.y);
 const lanes=[[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy])=>Math.abs(e.x+dx-target.x)+Math.abs(e.y+dy-target.y)<=current);
 const score=([dx,dy])=>{const x=e.x+dx,y=e.y+dy;let crowd=0;for(const [ax,ay] of [[1,0],[-1,0],[0,1],[0,-1]])crowd+=enemyOccupancy.get((y+ay)*W+x+ax)||0;return Math.abs(x-target.x)+Math.abs(y-target.y)+crowd*.75};
 return lanes.sort((a,b)=>score(a)-score(b));
}
function enemyTick(dt){if(state.hall||state.dead||bossFight||partyGuest()||state.chapter!=='mine')return;purgeCityInvaders();let guardian=entities.find(e=>e.boss&&e.alive&&Math.hypot(e.x-state.x,e.y-state.y)<=3&&crawlerLineClear(e.x,e.y));if(guardian&&!sanctuaryAt(state.x,state.y)&&(!state.arena||inArena(state.x,state.y))){beginBoss(guardian);return}moveScout(dt);if(sanctuaryAt(state.x,state.y))return;if(exposedBackpack()){const attacker=(state.rivals||[]).find(n=>!n.gone&&n.profile?.temper==='hostile'&&!(n.cooldown>0)&&Math.hypot(n.x-state.x,n.y-state.y)<=2&&crawlerLineClear(n.x,n.y));if(attacker){startRivalFight(attacker);return}}else tickRivals(dt);if(bossFight||(modalOpen()&&!exposedBackpack()))return;tickFactionPatrols(dt);tickCityResidents(dt);tickCourierEscort(dt);state.retreatGrace=Math.max(0,(state.retreatGrace||0)-dt);enemyOccupancy=new Map();for(const e of entities)if(e.alive){const k=e.y*W+e.x;enemyOccupancy.set(k,(enemyOccupancy.get(k)||0)+1)}
ecologyTick(dt);enemyOccupancy.clear();for(const e of entities)if(e.alive){const k=e.y*W+e.x;enemyOccupancy.set(k,(enemyOccupancy.get(k)||0)+1)}
const release=e=>{const k=e.y*W+e.x,n=enemyOccupancy.get(k)||0;if(n<=1)enemyOccupancy.delete(k);else enemyOccupancy.set(k,n-1)};const occupy=e=>{const k=e.y*W+e.x;enemyOccupancy.set(k,(enemyOccupancy.get(k)||0)+1)};
const chaseRadius=(state.floor===1?7:9+Math.floor(state.floor/5))+(state.season?.contract==='live'?5:0),chaseRadiusSq=chaseRadius*chaseRadius,patrolChance=1-Math.exp(-dt*(state.floor===1?.72:1+Math.min(state.floor,12)*.035));let pursuitBudget=entities.length>=350?12:32;const count=entities.length;const start=enemyScanOffset%Math.max(1,count);enemyScanOffset=(start+37)%Math.max(1,count);
for(let j=0;j<count;j++){const e=entities[(start+j)%count];if(!e.alive||e.type!=='enemy'||e.boss)continue;e.cool-=dt;
let distanceSq=(e.x-state.x)**2+(e.y-state.y)**2;if(e.lured>0)e.lured-=dt;
if(e.passiveGrub){
 if(e.community&&e.den&&Math.hypot(e.x-e.den.x,e.y-e.den.y)>2){const dx=Math.sign(e.den.x-e.x),dy=Math.sign(e.den.y-e.y);const x=e.x+dx,y=e.y+(dx?0:dy);if(!solid(x,y)&&!enemyOccupancy.has(y*W+x)&&!(x===state.x&&y===state.y)){release(e);e.x=x;e.y=y;occupy(e)}continue}
 if(Math.random()<patrolChance*.45){const [dx,dy]=[[1,0],[-1,0],[0,1],[0,-1]][Math.floor(Math.random()*4)],x=e.x+dx,y=e.y+dy;if(!(x===state.x&&y===state.y)&&!(step&&x===step.nx&&y===step.ny)&&!solid(x,y)&&tile(x,y)===1&&!sanctuaryAt(x,y)&&!submerged(x,y)&&!enemyOccupancy.has(y*W+x)&&(!e.community||!e.den||Math.hypot(x-e.den.x,y-e.den.y)<=2)){release(e);e.x=x;e.y=y;occupy(e)}}
 continue;
}
if(e.skirmish>0){e.skirmish=Math.max(0,e.skirmish-dt);continue}if(e.avoid>0){e.avoid-=dt;delete e.lastSeen;continue}
const tracking=enemyTracking(e,state,dt,chaseRadius,(x,y)=>solid(x,y)||!!sanctuaryAt(x,y));
if(e.pursuit>0&&!tracking){e.pursuit=0}
if(e.pursuit>0){
  e.pursuit-=dt;e.pursuitDelay-=dt;
  if(e.pursuitDelay<=0&&distanceSq>=1.96&&pursuitBudget>0){pursuitBudget--;release(e);if(tracking)pursueCrawler(e,tracking);occupy(e);distanceSq=(e.x-state.x)**2+(e.y-state.y)**2;e.pursuitDelay=.48}
  if(state.retreatGrace||distanceSq>=1.96)continue;
}
if(state.retreatGrace&&distanceSq<1.96)continue;
// Wounded skittish mobs may disengage before contact, never entering a sanctuary.
if(state.floor>=3&&!e.localBoss&&!e.hostileCrawler&&!e.campRaid&&!e.courierGuard&&!e.courierAmbush&&!e.allyNemesis&&!e.allyCaptor&&e.hp<=e.max*.25&&distanceSq>=1.96&&distanceSq<=16&&/^(sewer-rat|bat)$/.test(e.sprite||'')&&e.cool<=0){
 const choices=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>[e.x+dx,e.y+dy]).filter(([x,y])=>!solid(x,y)&&tile(x,y)===1&&!sanctuaryAt(x,y)&&!submerged(x,y)&&!enemyOccupancy.has(y*W+x)&&!(step&&x===step.nx&&y===step.ny)&&(x-state.x)**2+(y-state.y)**2>distanceSq);
 choices.sort((a,b)=>((b[0]-state.x)**2+(b[1]-state.y)**2)-((a[0]-state.x)**2+(a[1]-state.y)**2));
 if(choices.length){release(e);[e.x,e.y]=choices[0];occupy(e);e.cool=1.2;continue}
}
if(distanceSq<1.96){if(!partyGuest()&&(!modalOpen()||exposedBackpack())){enemyOccupancy=null;beginBoss(e);return}if(e.cool<=0){e.attackAt=performance.now();
 {if(e.sprite==='mire-leprechaun'&&Math.random()<.4){mistCloud(e);(state.wounds??={}).sick=true}takeDamage(e.atk,e)}e.cool=1.2+Math.random()*.45;if(state.dead)break}}else if(Math.random()<patrolChance){
const chasing=!!tracking;
const target=tracking||e.den;if(!target)continue;
let dx=Math.sign(target.x-e.x),dy=Math.sign(target.y-e.y);let opts=Math.random()<.5?[[dx,0],[0,dy]]:[[0,dy],[dx,0]];if(chasing)opts=packApproachOptions(e,target,opts);let moved=false;for(let [ax,ay] of opts)if((ax||ay)&&!(e.x+ax===state.x&&e.y+ay===state.y)&&!(step&&e.x+ax===step.nx&&e.y+ay===step.ny)&&!solid(e.x+ax,e.y+ay)&&!sanctuaryAt(e.x+ax,e.y+ay)&&!submerged(e.x+ax,e.y+ay)&&tile(e.x+ax,e.y+ay)!==3&&!state.sanctuaries?.some(q=>q.door?.x===e.x+ax&&q.door?.y===e.y+ay)&&!enemyOccupancy.has((e.y+ay)*W+e.x+ax)){release(e);e.x+=ax;e.y+=ay;occupy(e);moved=true;break}if(!moved&&pursuitBudget>0&&(dx||dy)){pursuitBudget--;release(e);pursueCrawler(e,target);occupy(e)}}}enemyOccupancy=null}
let progressionNotice=null;
function checkLevel(){
 let gained=0;
 while(state.xp>=state.nextXp){
  state.xp-=state.nextXp;state.level++;state.nextXp=progressionXp(state.level);
  state.maxHp+=12;restoreHealth(state.maxHp);
  if(state.floor>=4){state.maxMp+=4;state.mp=state.maxMp}
  state.power+=2;state.skillPoints++;gained++;
 }
 if(!gained)return;
 const available=state.skillPoints;
 const line='LEVEL '+state.level+' · +'+gained+' SP · '+available+' SP AVAILABLE';
 progressionNotice={owner:state,level:state.level,gained,available,line,until:performance.now()+6500};
 feed('<b>LEVEL UP!</b> '+line+'. Stats increased.');
 notify(line);unlock('Getting stronger');beep(660,.2,'sine');
 // Ambient voice respects mute, story priority, repetition and frequency limits.
 window.dungeonHostVoice?.speak('Level '+state.level+'. '+gained+' skill '+(gained===1?'point':'points')+' earned. '+available+' available.','ambient');
}
function updateProgressionNotice(){
 const banner=$('#levelNotice');
 if(!banner)return;
 const notice=progressionNotice;
 if(!notice||notice.owner!==state||performance.now()>=notice.until||state.dead){
  banner.hidden=true;if(banner.textContent)banner.textContent='';return
 }
 const line='LEVEL UP — '+notice.line;
 if(banner.textContent!==line)banner.textContent=line;
 banner.hidden=false;
}
const achievementNotes={'A Debt Repaid':'Help a recruited companion defeat a personal rival and recover signature equipment.','Someone Has Your Back':'Survive a lethal blow thanks to a devoted guardian companion.','Found Family':'Win at least ten battles with two companions who have become trusted friends.','More Than a Contract':'Complete a recruited crawler’s personal quest.',
 'Underwear Is Not Armor':'Enter the broadcast wearing underwear. Congratulations on your outstanding commitment to ventilation.',
 'No Shoes, No Service, No Survival Instinct':'Enter the broadcast barefoot. The dungeon regrets to inform you that the floor is not carpeted.',
 'Censored for Your Protection':'Choose the pixelated nude outfit. Our censorship department has finally found a purpose.',
 'The Complete Lack of Equipment':'Choose no shirt, pixelated nude bottoms and bare feet. The wardrobe budget has been successfully eliminated.',

  'Guild inductee':'Finished Rowan’s induction and earned access to the crawler menus.',
  'Not alone':'Found another crawler and spoke to them in the dungeon.',
  'Even Cowards Need a Break':'Discovered a guild sanctuary. Even the audience needs an intermission.',
  'Safe harbor':'Rested in a sanctuary bed.',
  'First blood':'Won your first fight in the dungeon.',
  'Local Pest Control':'Defeated your first dungeon enemy. The pest-control contract is apparently yours now.',
  'Getting stronger':'Earned enough experience to gain a level.',
  'Down but not out':'Fell in combat. The guild can still bring you back.',
  'Warden breaker':'Defeated a floor guardian.',
  'Management Has Been Terminated':'Defeated a guardian and broke its hold on the floor.',
  'Four paws, one crawler':'Transformed a pet into a crawler with an enchanted biscuit.',
  'Scavenger':'Emptied a nearby loot container.',
  'Personal Space Is for the Living':'Emptied three loot containers.',
  'Estate Sale Enthusiast':'Emptied fifteen loot containers.',
  'Deeper down':'Descended from one dungeon floor to the next.',
  'Elevator Out of Service':'Reached the stairs and continued deeper on foot.',
  'Congratulations, You Have Legs':'Walked 50 steps in the dungeon.',
  'The Dungeon Is Not a Treadmill':'Walked 250 steps in the dungeon.',
  'Certified Corridor Enthusiast':'Walked 1,000 steps in the dungeon.',
  'Suspiciously Competent Wandering':'Caught the audience’s attention while exploring the tunnels.',
  'Unlicensed Exterminator':'Defeated ten dungeon enemies.',
  'The Neighborhood Is Quiet Now':'Defeated thirty dungeon enemies.',
  'Population Control Department':'Defeated one hundred dungeon enemies.',
  'Gravity Is a Suggestion':'Jumped ten times in the dungeon.',
  'Unauthorized Indoor Fireworks':'Cast five Arc Pulse attacks.'
};
const historicPrizes={'Local Pest Control':'Bronze','Elevator Out of Service':'Silver','Estate Sale Enthusiast':'Silver','Unlicensed Exterminator':'Silver','The Dungeon Is Not a Treadmill':'Silver','Certified Corridor Enthusiast':'Legendary','Management Has Been Terminated':'Gold','The Neighborhood Is Quiet Now':'Gold','Population Control Department':'Celestial'};
function achievementEntry(name){
  const tier=state.achievementPrizes?.[name]??historicPrizes[name];
  return '<details class="earned-award"><summary>✦ '+safeAttr(name)+'</summary><p>'+safeAttr(achievementNotes[name]||'Earned during an earlier expedition.')+'</p>'+(tier?'<small>Reward · '+safeAttr(tier)+' loot box ×1</small>':'')+'</details>';
}

function achievementsLive(){return state.chapter==='mine'||!state.chapter}
function queuePreCrawl(name,tier=null){if(state.achievements.includes(name))return;const q=state.pendingAchievements??=[];if(!q.some(a=>a.name===name))q.push({name,tier});}
function activateCrawlAwards(){if(state.crawlAwardsStarted)return;state.crawlAwardsStarted=true;const pending=state.pendingAchievements||[];delete state.pendingAchievements;for(const a of pending)if(!state.achievements.includes(a.name))unlock(a.name,a.tier?awardBox(a.tier):null);awardOutfitChoices(state.character||{});persistCampaign()}
function awardBox(tier,announce=true){let id='box-'+tier,it=state.inventory.find(i=>i.id===id);if(it)it.qty++;else state.inventory.push({id,name:tier+' loot box',icon:'🎁',qty:1,desc:'Open for randomized dungeon rewards.'});if(announce)notify(tier.toUpperCase()+' LOOT BOX AWARDED');return tier;}function ridiculous(n,tier='Bronze'){if(state.achievements.includes(n))return;const bonus=tier!=='Bronze'||n==='Local Pest Control';if(!achievementsLive()){queuePreCrawl(n,bonus?tier:null);return}unlock(n,bonus?awardBox(tier):null);ai('NEW ACHIEVEMENT: '+n+'.'+(bonus?' A '+tier+' box lands in your backpack.':' The audience noticed.'));if(tab==='inventory')openTab(tab)}const awardQueue=[];
let awardShowing=false;
function achievementBanner(name,tier){
  awardQueue.push({name,tier});if(!awardShowing)playAchievement();
}
function playAchievement(){
  const el=$('#awardScreen');
  const next=awardQueue.shift();
  if(!next){
    awardShowing=false;el.close();resumeInspectionClock();return;
  }
  if(!awardShowing){pauseInspectionClock();awardShowing=true}
  $('#awardName').textContent=next.name;
  $('#awardDescription').textContent=achievementNotes[next.name]||'Earned during your expedition.';
  $('#awardReward').hidden=!next.tier;$('#awardReward').textContent=next.tier?'🎁 '+next.tier+' loot box ×1 · Added to backpack':'';
  if(!el.open)el.showModal();
  $('#awardSkip').focus({preventScroll:true});
  beep(523,.09,'sine');setTimeout(()=>beep(784,.15,'sine'),95);
}
let pauseStarted=null;
function pauseInspectionClock(){if(pauseStarted===null)pauseStarted=performance.now();clearMovement()}
function resumeInspectionClock(){
  if(pauseStarted===null||awardShowing||['#inspectScreen','#companionPanel','#campaignPanel'].some(id=>$(id).open))return;
  if(step)step.start+=performance.now()-pauseStarted;
  pauseStarted=null;last=0;updatePace();
}
$('#awardScreen').oncancel=e=>e.preventDefault();
$('#awardSkip').onclick=playAchievement;
function itemArt(item){
  const base=item.id.replace(/-gem-(ruby|sapphire|emerald)$/,'').replace(/-rune-(ember|frost|storm)$/,'').replace(/-\d+$/,'');
  const gearArt={knife:'dock-knife',sword:'gear-sword',hammer:'rail-hammer',bow:'gear-bow',staff:'gear-staff',contractblade:'contract-breaker',coat:'raincoat',mail:'echo-mail',steel:'warden-plate',glass:'storm-glass',iron:'cold-iron',bell:'bell-ring'};
  const art=base.startsWith('box-')?'box':base.startsWith('gear-')?(gearArt[item.look]||({armor:'echo-mail',charm:'bell-ring',weapon:'dock-knife'})[item.slot]||'satchel'):base;
  const known=['gear-sword','gear-bow','gear-staff','wallglass','odd-underwear','odd-toe-ring','odd-button','meth-cargo','box','tonic','shard','torch','gold','food','biscuit',...rewardCatalog.map(i=>i.id)];
  return known.includes(art)?art:'satchel';
}
function equippedCondition(slot){
 const id=state.equipment?.[slot];if(!id)return 100;
 const entry=state.gearCondition?.[id];return entry?.id===id?Math.max(0,Math.min(100,Number.isFinite(entry.value)?entry.value:100)):100;
}
function wearEquipped(slot,amount){
 if(window.DCKNet?.inRoom||state.chapter!=='mine'||!state.equipment?.[slot])return;
 const before=equippedCondition(slot),value=Math.max(0,before-amount);if(value===before)return;
 (state.gearCondition??={})[state.equipment[slot]]={id:state.equipment[slot],value};
 if(before>25&&value<=25)notify(slot.toUpperCase()+' condition low · Visit a forge');
 if(before>0&&value===0)notify(slot.toUpperCase()+' worn out · Combat penalty until repaired');
}
function wornPenalty(slot){
 if(window.DCKNet?.inRoom||!state.equipment?.[slot])return 0;
 const item=state.inventory.find(i=>i.id===state.equipment[slot]),stat={weapon:'power',armor:'armor',charm:'spellBonus'}[slot];
 return equippedCondition(slot)===0?Math.max(0,Math.ceil((gearModifiers(item)[stat]||0)/2)):0;
}
function forgeRepairQuote(slot){
 const value=equippedCondition(slot);return state.equipment?.[slot]&&value<100?{gold:Math.max(5,Math.ceil((100-value)*.4)),scrap:Math.ceil((100-value)/25)}:null;
}
function forgeRepair(site,slot){
 if(!['weapon','armor','charm'].includes(slot)||state.chapter!=='mine'||state.dead||bossFight||window.DCKNet?.inRoom||site?.id!=='forge'||!(state.cityServices||[]).includes(site)||!near(site,1.6))return false;
 const q=forgeRepairQuote(slot);if(!q||state.gold<q.gold||quantity('scrap')<q.scrap)return false;
 state.gold-=q.gold;state.inventory.find(i=>i.id==='scrap').qty-=q.scrap;
 (state.gearCondition??={})[state.equipment[slot]]={id:state.equipment[slot],value:100};persistCampaign();return true;
}
function forgeRepairMenu(site){
 const slots=['weapon','armor','charm'].filter(slot=>state.equipment?.[slot]);
 showModal('<small>IRON LANTERN FORGE</small><h2>Equipment maintenance</h2><p>Condition is tracked by equipped gear design. Switching equipment does not restore condition. Copies of the same design share condition. At zero condition the relevant combat bonus is reduced. Solo combat only.</p>'+slots.map(slot=>{const q=forgeRepairQuote(slot);return '<div class="campaign-task"><b>'+safeAttr(slot)+' · '+equippedCondition(slot)+'%</b>'+button('repairGear'+slot,q?'Repair · '+q.gold+' gold · '+q.scrap+' scrap':'Fully repaired',!q||!!window.DCKNet?.inRoom||state.gold<q.gold||quantity('scrap')<q.scrap)+'</div>'}).join('')+button('repairGearBack','Back'));
 slots.forEach(slot=>$('#repairGear'+slot).onclick=()=>{if(forgeRepair(site,slot)){render();forgeRepairMenu(site)}});
 $('#repairGearBack').onclick=()=>cityGearMenu(site);
}
function gearModifiers(piece){
  if(!piece)return {};
  return piece.mods||{[piece.slot==='weapon'?'power':'armor']:piece.bonus||0};
}
function lootComparisonMarkup(item,owned=false,showArt=true){
  if(!item?.slot)return '<p class="muted">Not equipment · No equipped slot to compare.</p>';
  const worn=state.inventory.find(i=>i.qty>0&&i.id===state.equipment?.[item.slot]);
  const empty={weapon:'Unarmed',armor:'Everyday clothes',charm:'Empty charm slot',toe:'Empty toe ring slot',pin:'Empty button slot'}[item.slot]||'Empty slot';
  const label=i=>i.name+(i.rank?' · Rank '+i.rank:'');
  const a=gearModifiers(item),b=gearModifiers(worn);
  const rows=Object.entries({power:'Power',armor:'Armor',spellBonus:'Spell bonus'}).filter(([key])=>key in a||key in b).map(([key,title])=>{
    const delta=(a[key]||0)-(b[key]||0);
    return '<tr><th scope="row">'+title+'</th><td>'+Number(b[key]||0)+'</td><td>'+Number(a[key]||0)+'</td><td class="'+(delta>0?'gain':delta<0?'loss':'')+'">'+(delta>0?'+':'')+delta+'</td></tr>';
  }).join('');
  const picture=i=>showArt&&i?'<img alt="" width="32" height="32" src="item-art.svg#'+safeAttr(itemArt(i))+'"><br>':'';
  const current=owned&&worn?.id===item.id;
  return '<div class="loot-comparison"><table aria-label="'+(owned?'Equipped versus selected item':'Equipped versus incoming loot')+'" style="width:100%;table-layout:fixed;overflow-wrap:anywhere"><thead><tr><th>Stat</th><th>Equipped<br>'+picture(worn)+safeAttr(worn?label(worn):empty)+'</th><th>'+(owned?(current?'Selected (equipped)':'Selected'):'Found')+'<br>'+picture(item)+safeAttr(label(item))+'</th><th>Change</th></tr></thead><tbody>'+rows+'<tr><th scope="row">Ability</th><td>'+safeAttr(worn?.ability||'—')+'</td><td>'+safeAttr(item.ability||'—')+'</td><td>—</td></tr></tbody></table></div>';
}
function showComparison(item){
  const panel=$('#itemCompare');panel.replaceChildren();
  // Ordinary supplies have no equipped counterpart. Never present a native selector.
  if(!item?.slot||item.art!==undefined||item.id?.startsWith('box-')||item.id==='gold')return;
  panel.innerHTML=gearComparison(item,'SELECTED ITEM',true);
}

function inspectItem(item,label,action,lootOptions=null){
  if(!item||awardShowing)return;
  const screen=$('#inspectScreen');screen.dataset.fieldLoot=lootOptions?.allowLeave?'yes':'';document.getElementById('inventoryActions')?.remove();
  const display=$('#inspectArt');display.replaceChildren();
  if(item.art!==undefined){
    const c=document.createElement('canvas');c.width=c.height=32;
    const paint=()=>c.getContext('2d').drawImage(sceneryArt,item.art*32,0,32,32,0,0,32,32);
    if(sceneryArt.naturalWidth)paint();else sceneryArt.addEventListener('load',paint,{once:true});
    display.append(c);
  }else{
    const img=document.createElement('img');img.alt=item.name;
    img.src='item-art.svg#'+itemArt(item);display.append(img);
  }
  $('#inspectType').textContent=item.art!==undefined?'Field discovery':item.slot||'Inventory item';
  $('#inspectTitle').textContent=item.name;
  $('#inspectText').textContent=(item.desc||'')+(item.ability?' · '+item.ability:'')+(['weapon','armor','charm'].includes(item.slot)&&state.equipment?.[item.slot]===item.id?' · Condition '+equippedCondition(item.slot)+'%':'');if(lootOptions)$('#itemCompare').innerHTML=gearComparison(item,lootOptions.allowLeave?'FOUND GEAR':'NEW REWARD');else showComparison(item);
  const confirm=$('#inspectAction');confirm.disabled=false;confirm.hidden=!action;confirm.textContent=label||'';
  const dismiss=()=>{screen.close();resumeInspectionClock()};
  $('#inspectBack').onclick=dismiss;screen.oncancel=e=>{e.preventDefault();dismiss()};
  confirm.onclick=()=>{if(!screen.open)return;dismiss();action?.()};
  if(lootOptions?.allowLeave){const leave=document.createElement('button');leave.id='inventoryActions';leave.className='widebtn';leave.textContent='Leave your shit in the dungeon';leave.onclick=dismiss;confirm.after(leave)}
  if(!exposedBackpack())pauseInspectionClock();else clearMovement();if(!screen.open)screen.showModal();
}
function transferableQuantity(from,item,reserve=0,cap=Infinity){
  if(!Array.isArray(from)||!item||!from.includes(item)||!Number.isSafeInteger(item.qty)||!Number.isSafeInteger(reserve)||reserve<0)return 0;
  return Math.max(0,Math.min(item.qty-reserve,cap));
}
function promptStackTransfer(item,source,label,commit,{cap=Infinity,immediateSingle=false}={}){
  const available=()=>transferableQuantity(source(),item,source()===state.inventory&&state.equipment?.[item.slot]===item.id?1:0,cap);
  const max=available();
  if(!max||state.dead||bossFight)return;
  const apply=qty=>{
    if(state.dead||bossFight||!Number.isSafeInteger(qty)||qty<1||qty>available())return false;
    return commit(qty)!==false;
  };
  if(max===1&&immediateSingle){apply(1);return}
  inspectItem(item,label,()=>apply(1));
  const screen=$('#inspectScreen');if(!screen.open||max===1)return;
  const controls=document.createElement('div');controls.id='inventoryActions';
  const field=document.createElement('label');field.textContent='Quantity (available '+max+') ';
  const input=document.createElement('input');input.id='transferQty';input.type='number';input.inputMode='numeric';input.min='1';input.max=String(max);input.step='1';input.value='1';input.setAttribute('aria-label','Transfer quantity');field.append(input);
  const all=document.createElement('button');all.type='button';all.className='widebtn';all.textContent='All';all.onclick=()=>{input.value=String(available());refresh()};
  const cancel=document.createElement('button');cancel.type='button';cancel.className='widebtn';cancel.textContent='Cancel';cancel.onclick=()=>$('#inspectBack').click();
  const confirm=$('#inspectAction');const valid=()=>Number.isSafeInteger(Number(input.value))&&Number(input.value)>=1&&Number(input.value)<=available();
  function refresh(){confirm.disabled=!valid()}
  input.oninput=refresh;
  controls.className='transfer-quantity';controls.append(field,all,cancel);confirm.parentElement.before(controls);refresh();
  confirm.onclick=()=>{if(!screen.open||!valid())return;const qty=Number(input.value);$('#inspectBack').click();confirm.disabled=false;apply(qty)};
}
function moveStack(from,to,item,qty){
  if(!Number.isSafeInteger(qty)||qty<1||qty>transferableQuantity(from,item))return false;
  const existing=to.find(i=>i.id===item.id);
  if(existing)existing.qty+=qty;else to.push({...item,qty});
  item.qty-=qty;if(item.qty===0)from.splice(from.indexOf(item),1);return true;
}
function canLeaveDungeonItem(){return state.chapter==='mine'&&!state.hall&&!state.cityInterior&&!state.dead&&!bossFight}
function leaveDungeonItem(item,qty){
 if(!canLeaveDungeonItem()||!state.inventory.includes(item)||!Number.isSafeInteger(qty)||qty<1||qty>item.qty-(state.equipment?.[item.slot]===item.id?1:0))return false;
 if(partyGuest()){requestGuestDrop(item,qty);return true}
 const dropped=[];if(!moveStack(state.inventory,dropped,item,qty))return false;
 entities.push({type:'loot',name:'Dropped backpack',x:state.x,y:state.y,alive:true,droppedBag:true,contents:dropped});persistCampaign();sendPartyWorld();render();backpack();return true;
}
function gearComparison(reward,label,owned=false,reveal=false){
 if(!reward.slot)return lootComparisonMarkup(reward);
 const equipped=state.inventory.find(i=>i.id===state.equipment?.[reward.slot]&&i.qty>0);
 const empty=({weapon:'Unarmed',armor:'Everyday clothes',charm:'Empty charm slot',toe:'Empty toe ring slot',pin:'Empty button slot'})[reward.slot]||'Empty slot';
 const card=(item,label)=>'<article class="reward-compare-card"><small>'+label+'</small>'+(item?'<img alt="" src="item-art.svg#'+safeAttr(itemArt(item))+'">':'<span class="empty-reward-icon" aria-hidden="true">—</span>')+'<strong>'+safeAttr(item?.name||empty)+'</strong>'+(item?.rank?'<small>Rank '+item.rank+'</small>':'')+'</article>';
 return '<section '+(reveal?'id="rewardComparison" ':'')+'class="gear-comparison" aria-label="'+(reveal?'Compare equipped and new reward':'Compare equipment')+'"><div class="reward-compare-grid">'+card(equipped,'CURRENTLY EQUIPPED')+card(reward,label)+'</div>'+lootComparisonMarkup(reward,owned,false)+'</section>';
}
function revealBoxReward(tier,reward,received){
 if(!reward||received<1)return;
 const alreadyEquipped=reward.slot&&state.equipment?.[reward.slot]===reward.id;
 // Credit once at roll time so closing/reloading the reveal never destroys a reward.
 persistCampaign();
 window.dungeonActionEffect?.('box-open');
 showModal('<div class="box-reveal"><h2>'+safeAttr(tier)+' loot box</h2>'+(reward.slot?'':'<div class="reward-chest"><img alt="" width="96" height="96" src="item-art.svg#'+safeAttr(itemArt(reward))+'"></div>')+'<h3>'+safeAttr(reward.name)+' ×'+received+'</h3><p>'+safeAttr(reward.desc||'')+'</p>'+gearComparison(reward,'NEW REWARD',false,true)+(alreadyEquipped?'<p>Already equipped. This is an extra copy.</p>':'')+'<div class="reward-actions">'+(reward.slot&&!alreadyEquipped?'<button class="widebtn" id="rewardEquip">Equip now</button>':'')+'<button class="widebtn" id="rewardDone">Add to bag</button><button class="widebtn" id="inspectReward">Inspect reward</button>'+(canLeaveDungeonItem()?'<button class="widebtn reward-drop" id="rewardDrop">Leave your shit in the dungeon</button>':'')+'</div><small>Reward saved. Adding to bag keeps your current equipment.</small></div>',backpack);
 const done=$('#rewardDone');
 const active=()=>!state.dead&&!bossFight&&state.inventory.includes(reward)&&done.isConnected;
 const bag=()=>{bagSection=isCraftingMaterial(reward)?'materials':'general';bagPage=0;persistCampaign();render();backpack()};
 done.onclick=()=>{if(active())bag()};
 $('#inspectReward').onclick=()=>{if(active())inspectItem({...reward,qty:received},'Add to bag',()=>{if(active())bag()},{loot:true})};
 const equip=$('#rewardEquip');if(equip)equip.onclick=()=>{if(active()&&state.equipment?.[reward.slot]!==reward.id){equipItem(reward);bag()}};
 const drop=$('#rewardDrop');if(drop)drop.onclick=()=>{if(active())promptStackTransfer(reward,()=>state.inventory,'Leave your shit in the dungeon',qty=>{if(!active())return false;bagSection='general';bagPage=0;return leaveDungeonItem(reward,qty)},{cap:received,immediateSingle:true})};
 feed('Unboxed '+reward.name+'.');persistCampaign();
}
function inspectOwned(item,duplicate=false){
  if(!item)return;
  const equipped=item.slot&&state.equipment?.[item.slot]===item.id;
  const usable=item.effect||item.slot||['torch','tonic','shard','biscuit','food','field-kit','trauma-kit','mana-cell','wallglass'].includes(item.id)||item.id.startsWith('box-');
  inspectItem(item,item.slot?(equipped?'Unequip':'Equip'):item.id.startsWith('box-')?'Open':'Use',
    usable&&!(duplicate&&equipped)?()=>useItem(item.id):null);
  if(!$('#inspectScreen').open)return;
  const available=item.qty-(equipped?1:0);
  const controls=document.createElement('div');controls.id='inventoryActions';
  if(available>0&&state.inventory.includes(item)){
    const add=(label,fn)=>{const b=document.createElement('button');b.className='widebtn';b.textContent=label;b.onclick=()=>{if(!$('#inspectScreen').open)return;$('#inspectBack').click();fn()};controls.appendChild(b)};
    if(hotEligible(item)){
      if(state.hotItem===item.id){const label=document.createElement('p');label.textContent='Assigned to Hot List (X)';controls.appendChild(label)}
      else add('Assign to Hot List (X)',()=>{assignHot(item);backpack()});
    }
    add('Move '+available+' to For sale',()=>promptStackTransfer(item,()=>state.inventory,'Move to For sale',qty=>{if(!moveStack(state.inventory,state.tradeInventory??=[],item,qty))return false;persistCampaign();render();backpack()},{immediateSingle:true}));
    if(canLeaveDungeonItem())add('Leave your shit in the dungeon (×'+available+')',()=>promptStackTransfer(item,()=>state.inventory,'Leave your shit in the dungeon',qty=>leaveDungeonItem(item,qty),{immediateSingle:true}));
  }
  $('#inspectAction').after(controls);
}
function unlock(n,tier=null){if(!achievementsLive()){queuePreCrawl(n,tier);return}if(!state.achievements.includes(n)){state.achievements.push(n);if(tier)(state.achievementPrizes??={})[n]=tier;achievementBanner(n,tier);feed('Achievement unlocked: <b>'+n+'</b>.');}}
const rewardCatalog=[
 {id:'last-light-blade',name:'Last Light Blade',slot:'weapon',look:'knife',icon:'⚔',mods:{power:12},relic:'execution',ability:'Last Light: basic attacks against enemies at or below 30% HP deal 25% extra resolved damage.',factionExclusive:true,signature:true},
 {id:'bastion-of-echoes',name:'Bastion of Echoes',slot:'armor',look:'mail',icon:'⬟',mods:{armor:10},relic:'bastion',ability:'Last Stand: once per encounter, survive a lethal enemy counterattack at 1 HP.',factionExclusive:true,signature:true},
 {id:'heart-of-the-storm',name:'Heart of the Storm',slot:'charm',look:'glass',icon:'◆',mods:{spellBonus:10},relic:'stormheart',ability:'Stormheart: offensive magic restores 3 MP after dealing damage.',factionExclusive:true,signature:true},

 ...allySignatureGear.map(({personality,...item})=>({...item,factionExclusive:true,signature:true})),
 ...factionGear.map(({price,group,...item})=>({...item,factionExclusive:true})),
 {id:'cage-cleaver',name:'Cage cleaver',slot:'weapon',look:'knife',icon:'⚔',mods:{power:9,armor:-1}},
 {id:'relay-maul',name:'Relay maul',slot:'weapon',look:'hammer',icon:'⚒',mods:{power:11,spellBonus:-2}},
 {id:'warden-plate',name:'Warden plate',slot:'armor',look:'mail',icon:'⬟',mods:{armor:8,power:-1}},
 {id:'mirror-ward',name:'Mirror ward',slot:'charm',look:'glass',icon:'◆',mods:{armor:3,spellBonus:4}},
 {id:'cinder-seal',name:'Cinder seal',slot:'charm',look:'bell',icon:'♢',mods:{spellBonus:8,armor:-2}},
 {id:'dock-knife',name:'Dock knife',slot:'weapon',look:'knife',icon:'⚔',mods:{power:3}},
 {id:'raincoat',name:'Riveted raincoat',slot:'armor',look:'coat',icon:'⬟',mods:{armor:3}},
 {id:'rail-hammer',name:'Rail hammer',slot:'weapon',look:'hammer',icon:'⚒',mods:{power:6,armor:-2}},
 {id:'storm-glass',name:'Stormglass pendant',slot:'charm',look:'glass',icon:'◆',mods:{spellBonus:6,power:-2}},
 {id:'cold-iron',name:'Cold iron ward',slot:'charm',look:'iron',icon:'◈',mods:{armor:-2,spellBonus:-1}},
 {id:'bell-ring',name:'Brass bell charm',slot:'charm',look:'bell',icon:'♢',mods:{armor:2}},
 {id:'echo-mail',name:'Echo mail',slot:'armor',look:'mail',icon:'⬡',mods:{armor:5,spellBonus:-3}},
 {id:'ember-tea',name:'Ember tea',icon:'♨',effect:'buff'},
 {id:'undertow',name:'Boon of the Undertow',icon:'≈',effect:'boon'}
];
function rankedModifiers(base,rank){return Object.fromEntries(Object.entries(base.mods||{}).map(([key,n])=>[key,n>0?n+(rank-1)*(base.slot==='armor'||base.slot==='weapon'?2:1):n]))}
function variedRoomSpec(index,bw,bh,vw,vh,shape,floor=0){
 // Preserve the old signature for existing callers; newly generated maps opt in.
 const kind=index%12;
 if(floor>0&&index>1){
  if(kind===1)return {w:bw+5,h:bh+5,shape:'alcove'};
  if(kind===3)return {w:bw+10,h:bh+2,shape:'gallery'};
  if(kind===6)return {w:bw+6,h:bh+6,shape:'ring'};
  if(kind===9)return {w:bw+5,h:bh+7,shape:'stepped'};
  if(kind===11)return {w:bw+9,h:bh+5,shape:'twin'};
 }
 if(kind===2)return {w:bw+12,h:bh+9,shape:'octagon'};
 if(kind===5)return {w:bw+8,h:bh+4,shape:'cross'};
 if(kind===8)return {w:bw+10,h:bh+10,shape:'diamond'};
 if(kind===10)return {w:Math.max(4,bw-2),h:bh+9,shape:'rect'};
 return {w:bw,h:bh,shape};
}
function roomFootprint(shape,dx,dy,ox,oy){
 if(shape==='diamond')return dx+dy<=1.16;
 if(shape==='cross')return dx<=.42||dy<=.42;
 if(shape==='octagon')return dx+dy<=1.48;
 if(shape==='alcove')return dy<=.55||dx<=.45||ox<0&&oy<0;
 if(shape==='gallery')return dy<=.48||dx<=.22||dx>=.65;
 // Pillars leave a central cross open to every corridor and room center.
 if(shape==='ring')return !(dx>.22&&dx<.55&&dy>.22&&dy<.55);
 if(shape==='stepped')return dx<=.35||dy<=.35||dx+dy<=1.32;
 if(shape==='twin')return dx>=.3||dy<=.32;
 return true;
}
function survivalEquipmentChance(tier){return ({Bronze:.08,Silver:.20,Gold:.55,Legendary:.85,Celestial:1})[tier]??.08}
function survivalLootRank(tier,floor){return Math.min(({Bronze:1,Silver:2,Gold:3,Legendary:4,Celestial:5})[tier]||1,1+Math.floor(Math.max(0,floor-1)/3))}
function survivalSupplyReward(tier,random){const pool=['food','torch','scrap','wire','tonic'];return {id:pool[Math.min(4,Math.floor(random()*5))],qty: ['Gold','Legendary','Celestial'].includes(tier)?3:2}}
function survivalThreat(floor,index){const interval=floor<6?31:floor<12?27:23;return floor>=2&&index%interval===17}
function oddRewardChance(tier){return ({Bronze:.40,Silver:.35,Gold:.25})[tier]??0}
function chooseOddReward(owned,random){
 const ids=['odd-underwear','odd-toe-ring','odd-button'];
 const missing=ids.filter(id=>!owned.includes(id)),pool=missing.length?missing:ids;
 return pool[Math.min(pool.length-1,Math.max(0,Math.floor(random()*pool.length)))];
}
function rollReward(tier){
 if(['Silver','Gold','Legendary'].includes(tier)&&Math.random()<.06){giveItem('wallglass',1);return state.inventory.find(i=>i.id==='wallglass')}
 const odds=oddRewardChance(tier);
 if(odds>0&&Math.random()<odds){
  const owned=[...state.inventory,...(state.tradeInventory||[]),...(state.storage||[])].filter(i=>i.qty>0).map(i=>i.id);
  const id=chooseOddReward(owned,Math.random);giveItem(id,1);return state.inventory.find(i=>i.id===id);
 }
 if(Math.random()>=survivalEquipmentChance(tier)){const supply=survivalSupplyReward(tier,Math.random);giveItem(supply.id,supply.qty);const item=state.inventory.find(i=>i.id===supply.id);return item}
  const pool=rewardCatalog.filter(i=>!i.factionExclusive).filter(i=>!['cage-cleaver','relay-maul','warden-plate','mirror-ward','cinder-seal'].includes(i.id)||state.floor>=6&&['Gold','Legendary','Celestial'].includes(tier));
  // Premium boxes favor equipment for empty slots, without changing the reward rank.
  const missing=pool.filter(i=>i.slot&&!state.equipment?.[i.slot]&&!state.inventory.some(owned=>owned.slot===i.slot&&owned.qty>0));
  const choices=['Gold','Legendary','Celestial'].includes(tier)&&missing.length&&Math.random()<.65?missing:pool;
  const item=choices[Math.floor(Math.random()*choices.length)];
  const rank=survivalLootRank(tier,state.floor);
  const mods=rankedModifiers(item,rank);
  const label={power:'power',armor:'armor',spellBonus:'spell damage'};
  const desc=item.effect==='buff'?'Gain '+(2+rank)+' power until you leave this floor. Replaces any active tea.':
    item.effect==='boon'?'Spend 5 mana to learn a permanent +'+rank+' spell damage.':
    Object.entries(mods).map(([key,n])=>(n>0?'+':'')+n+' '+label[key]).join(' · ');
  const reward={...item,id:item.id+'-'+rank,mods,rank,name:item.name,qty:1,desc};
  const existing=state.inventory.find(i=>i.id===reward.id);
  if(existing){existing.qty++;return existing}state.inventory.push(reward);
  return reward;
}
function equipItem(item){
  normalizeOddAccessory(item);
  state.equipment??={};
  const previous=state.inventory.find(i=>i.id===state.equipment[item.slot]);
  function apply(piece,sign){
    if(!piece)return;
    const mods=gearModifiers(piece);
    for(const [stat,n] of Object.entries(mods))state[stat]=(state[stat]||0)+n*sign;
  }
  apply(previous,-1);
  if(previous===item)delete state.equipment[item.slot];
  else{apply(item,1);state.equipment[item.slot]=item.id}
}
function useItem(id,quick=false){if(personalMenusLocked()){lockHint();return}let it=state.inventory.find(i=>i.id===id&&i.qty>0);if(!it)return;
if(id==='wallglass'){if(state.chapter!=='mine'||state.dead||bossFight||state.hall||state.cityInterior||state.wallglassSteps>0){notify('Use wallglass in the dungeon when its effect is inactive.');return}it.qty--;state.wallglassSteps=24;reveal();persistCampaign();render();closeModal();notify('WALLGLASS · 24 steps of wall vision');return}
if(id==='field-kit'){useFieldKit(it);return}
if(['trauma-kit','mana-cell'].includes(id)){if(state.dead||bossFight||state.chapter!=='mine'||window.DCKNet?.inRoom)return;const hp=id==='trauma-kit',gain=Math.min(hp?80:50,hp?state.maxHp-state.hp:state.maxMp-state.mp);if(gain<=0&&(!hp||!conditionText())){notify('Nothing to restore.');return}if(hp)restoreHealth(gain);else state.mp+=gain;it.qty--;persistCampaign();render();notify((hp?'Health':'Mana')+' restored: '+gain);if(!quick)openTab('inventory');return}
if(id==='box-Pet'){
  const reward=Math.random()<.08?'biscuit':'food';it.qty--;giveItem(reward,1);
  revealBoxReward('Pet',state.inventory.find(i=>i.id===reward&&i.qty>0),1);render();return
}
if(id==='biscuit'){
  if(!state.pet||state.pet.crawler){notify('An untransformed pet must be with you.');return}
  it.qty--;Object.assign(state.pet,{crawler:true,level:1,wins:0});persistCampaign();render();if(modalOpen())backpack();unlock('Four paws, one crawler');persistCampaign();return
}
if(id==='food'){const result=consumeRation(state,it);if(!result){notify('Health and hunger already full.');return}persistCampaign();render();if(!quick&&modalOpen())backpack();notify('Trail ration restores '+result.heal+' HP · Fullness '+Math.ceil(hungerAmount(state))+'/100.');return}
if(it.slot){equipItem(it);save();render();openTab('inventory');return}
if(it.effect==='boon'&&state.floor<4){notify('Spell boons unlock on Floor 4.');return}
if(it.effect==='buff'){state.power-=state.teaPower||0;state.teaPower=2+it.rank;state.power+=state.teaPower;it.qty--;notify('Ember tea active on this floor.')}
else if(it.effect==='boon'){if(state.mp<5){notify('Requires 5 MP.');return}state.mp-=5;state.spellBonus=(state.spellBonus||0)+it.rank;it.qty--;notify('Spell boon learned.')}
else if(id.startsWith('box-')){const before=new Map(state.inventory.map(i=>[i.id,i.qty]));it.qty--;const tier=id.slice(4),reward=rollReward(tier);revealBoxReward(tier,reward,reward.qty-(before.get(reward.id)||0));}else if(id==='tonic'){let v=Math.min(tonicHealing(),state.maxHp-state.hp);if(!v&&!conditionText()){notify('Health already full.');return}restoreHealth(v);it.qty--;feed('Health potion restores '+v+' HP and treats injuries.')}else if(id==='shard'){let v=Math.min(20,state.maxMp-state.mp);if(!v){notify('Mana already full.');return}state.mp+=v;it.qty--;feed('Mana shard restores '+v+' MP.')}else if(id==='torch'){state.torchTurns=40;it.qty--;reveal();feed('You light a torch. The shadows retreat.')}save();render();if(!quick&&!id.startsWith('box-'))openTab('inventory')}
function identityRegistrationRequired(floor,locked){return floor>=3&&!locked}
function nextFloor(){if(state.chapter==='surface'){buildEntranceHallway();return}
if(partyGuest()){notify('Wait for the party host to descend.');return}if(state.dead||bossFight||state.hall||tile(state.x,state.y)!==3){notify('Reach the stairs outside combat to descend.');return}if(identityRegistrationRequired(state.floor,state.identityLocked)){notify('Register your race and class at the guild before descending.');return}if(entities.some(e=>e.boss&&e.alive)){notify('Defeat the guardian before descending.');return}
if(!evacuationOpen(state.collapseLeft)){notify('Stairs sealed until five minutes remain.');return}
const captives=recruitedCrawlers().filter(allyCaptive);if(captives.length&&state.rescueAbandonFloor!==state.floor){showModal('<h2>Leave a companion behind?</h2><p>A captured companion is still on this floor. You cannot return after descending.</p>'+button('rescueAbandon','Descend without them')+button('rescueReturn','Return to rescue'));$('#rescueAbandon').onclick=()=>{state.rescueAbandonFloor=state.floor;closeModal();nextFloor()};$('#rescueReturn').onclick=closeModal;return}for(const a of captives){a.rescue.status='abandoned';(state.allyHistory??=[]).push({name:a.profile.name,floor:state.floor,outcome:'Left behind'});state.crawlerAllies=state.crawlerAllies.filter(v=>v!==a)}
settleCampaignFloor();
if(state.floor>=FINAL_FLOOR){
  if(!state.campaignWon){state.campaignWon=true;feed('The last bell rings. Seattle hears the all-clear.');persistCampaign();sendPartyWorld()}
  showModal('<h2>Seattle hears the last bell</h2><p>You cleared all 18 floors. Above the rescue shaft, the street lamps come back on.</p><button class="widebtn" id="campaignDone">Return to the floor</button>');
  $('#campaignDone').onclick=closeModal;return;
}
const arrivalHold={fromFloor:state.floor,endsAt:Date.now()+state.collapseLeft*1000};
if(state.floor===2){const s=season();if(s.crew==='following')saveCrew();else if(s.crew!=='saved'){s.crew='lost';highlight('Nell reached the cage alone. Tess missed the last boat.',8)}}
allyReaction('descent');ridiculous('Elevator Out of Service','Silver');safeCheckpoint=null;state.floor++;if(state.floor===4&&state.maxMp===0){state.maxMp=35;state.mp=35}state.hp=Math.min(state.maxHp,state.hp+18);state.mp=Math.min(state.maxMp,state.mp+8);state.gold+=10;unlock('Deeper down');feed('You descend to floor '+state.floor+'. +10 gold, recovered vitality.');generate();$('#floorTag').textContent='FLOOR '+String(state.floor).padStart(2,'0');$('#roomName').textContent=names[(state.floor-1)%names.length].toUpperCase();
const reports={
2:['Iven’s radio','Water is leaking through the west wall. Follow the pipes to the pump on this floor.'],
3:['Rescue frequency','The SoDo lift is drawing power again. Something is holding the cage below the platform.'],
4:['Mara','Look up through the grate. That light over Capitol Hill is answering our bell.'],
5:['Mara','The Lake Union archive has the original wiring plans. Find where the signal leaves the city.'],
6:['Rescue frequency','Queen Anne relay online. Seattle can hear us. Keep the channel open.']
};
if(state.floor===2&&state.relay)reports[2][1]='Nell here. Tess is sick. Find us near '+state.relay.camp.x+', '+state.relay.camp.y+'. Two bells mean high water.';
if(state.floor===3&&['saved','lost'].includes(state.season?.crew))reports[3][1]=season().crew==='saved'?'Both salvage crew members made it. Nell left you a call sign. Keep it safe.':'Nell came up alone. The second bunk is still made.';
if(state.floor===3)reports[3][1]+=' Rowan is waiting in the safe room to register your new identity before the city.';if(state.floor===4)reports[4][1]+=' Rowan can still help migrated crawlers complete identity registration.';
if(reports[state.floor])caption(...reports[state.floor],true);
holdForArrivalRecap(arrivalHold);if((state.floor===3||state.floor===4)&&!state.identityLocked){const q=state.sanctuaries?.[0];if(q)enterHall(q)}
delete state.pendingRivalRecap;save();persistCampaign();sendPartyWorld()}
function checkpointHasPartyTransactions(s){return !!(s?.pendingTrade||s?.pendingPartyDrop||Object.keys(s?.pendingLootDeliveries||{}).length||Object.keys(s?.pendingPartyRounds||{}).length)}
function checkpointEligible(checkpoint,current){
 const s=checkpoint?.state;
 return validCampaign(checkpoint)&&s.chapter==='mine'&&s.floor===current.floor&&s.hall&&Number.isInteger(s.hall.index)&&!!s.sanctuaries?.[s.hall.index]&&!s.dead&&!s.collapsed&&s.hp>0&&s.collapseLeft>0&&!checkpoint.encounter&&!checkpoint.safeCheckpoint&&!checkpointHasPartyTransactions(s);
}
function checkpointPartyBlocked(){return !!(window.DCKNet?.inRoom||window.DCKNet?.recovering||checkpointHasPartyTransactions(state))}
function captureSafeCheckpoint(){
 if(state.chapter!=='mine'||state.dead||state.collapsed||!state.hall||bossFight||checkpointPartyBlocked())return false;
 const previous=safeCheckpoint;
 try{
  const candidate=JSON.parse(JSON.stringify({state,tiles,seen,entities,encounter:null,savedAt:Date.now()}));
  if(!checkpointEligible(candidate,state))return false;
  safeCheckpoint=candidate;writeCampaign();return true;
 }catch{safeCheckpoint=previous;notify('Safe-room checkpoint could not be saved.');return false}
}
function canRestoreSafeCheckpoint(){return !!(state.dead&&!state.collapsed&&!checkpointPartyBlocked()&&checkpointEligible(safeCheckpoint,state))}
function restoreSafeCheckpoint(){
 if(!canRestoreSafeCheckpoint())return;
 try{
  const now=Date.now(),restoredState={...safeCheckpoint.state};
  // Checkpoint progress rolls back; elapsed-time cooldowns must not.
  const remaining=Math.max(minorHealRemaining(state,now),minorHealRemaining(restoredState,now));
  if(remaining>0)restoredState.minorHealUntil=now+remaining;
  const raw=JSON.stringify({...safeCheckpoint,state:restoredState,safeCheckpoint,savedAt:now});
  if(!readCampaign(raw))throw Error('Invalid checkpoint');
  localStorage.setItem(saveKey,raw);switchingCampaign=true;location.reload();
 }catch{notify('Checkpoint restore failed. Your current save was retained.')}
}
function openDeath(){
 if(state.collapsed){
  showModal('<h2>FLOOR COLLAPSED</h2><p>You failed to reach the stairs in time.</p><button class="widebtn" id="collapseRestart">NEW RUN</button>');
  $('#collapseRestart').onclick=campaignMenu;
  return;
 }
 showModal(`<h2>THE DUNGEON CLAIMS YOU</h2><p>You reached floor ${state.floor}, defeated ${state.kills} enemies, and reached level ${state.level}.</p><p>Your run can continue, but the dungeon will take a toll.</p>${canRestoreSafeCheckpoint()?'<p>Restore your last safe-room entry? All progress and loot after that entry will be rolled back.</p><button class="widebtn" id="checkpointRestore">RESTART FROM LAST SAFE ROOM</button>':''}<button class="widebtn" id="reviveBtn">REVIVE AT ENTRANCE</button><button class="widebtn danger" id="resetBtn">START A NEW RUN</button>`);$('#reviveBtn').onclick=()=>{state.dead=false;state.wounds={};state.hp=Math.min(state.maxHp,Math.max(30,Math.floor(state.maxHp*.5)));bossFight=null;step=null;state.hall=null;state.x=state.safe?.x??state.x;state.y=state.safe?.y??state.y;if(state.chapter==='mine')chooseLanding();visualX=state.x;visualY=state.y;cameraX=null;state.retreatGrace=6;clearMovement();reveal();feed('You claw your way back from the brink.');render();save();closeModal()};$('#resetBtn').onclick=campaignMenu;if($('#checkpointRestore'))$('#checkpointRestore').onclick=restoreSafeCheckpoint}
let switchingCampaign=false,safeCheckpoint=null;
const slotKey=i=>saveKey+'-slot-'+i;
function campaignSummary(data){
  const run=data.state;
  const place=run.chapter==='create'?'Character creation':run.chapter==='surface'?'Seattle surface':run.chapter==='descent'?'Guild entrance':'Floor '+run.floor;
  return (run.character?.name||'Crawler')+' · '+place+' · Level '+run.level;
}
function campaignMenu(){
  if(animatingTurn)return;
  const panel=$('#campaignPanel'),list=$('#saveSlots'),notice=$('#campaignNotice');
  notice.textContent='';list.replaceChildren();
  pauseInspectionClock();if(!panel.open)panel.showModal();
  const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b};
  function confirmAction(message,fn){
    notice.replaceChildren();const text=document.createElement('p');text.textContent=message;
    const yes=button('Confirm',()=>{notice.replaceChildren();fn()});
    notice.append(text,button('Cancel',campaignMenu),yes);yes.focus({preventScroll:true});
  }
  function replaceRun(raw){
    try{
      if(raw===null)localStorage.removeItem(saveKey);else localStorage.setItem(saveKey,raw);
      switchingCampaign=true;location.reload();
    }catch{notice.textContent='Could not switch campaigns. Check available browser storage.'}
  }
  for(let i=1;i<=3;i++){
    const key=slotKey(i),row=document.createElement('section'),title=document.createElement('strong'),summary=document.createElement('small');
    let raw=null,data=null;
    try{raw=localStorage.getItem(key);if(raw)data=JSON.parse(raw);if(!validCampaign(data))data=null}catch{}
    title.textContent='Slot '+i;
    summary.textContent=data?campaignSummary(data)+(data.savedAt?' · '+new Date(data.savedAt).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):''):raw?'Unreadable save':'Empty slot';
    const write=()=>{try{writeCampaign(key);campaignMenu();notice.textContent='Campaign saved to slot '+i+'.'}catch{notice.textContent='Save failed. Check available browser storage.'}};
    const saveBtn=button('Save',()=>raw?confirmAction('Replace the campaign in slot '+i+'?',write):write());
    const loadBtn=button('Load',()=>confirmAction('Load slot '+i+' and replace your current autosave?',()=>replaceRun(raw)));
    loadBtn.disabled=!data;row.append(title,summary,saveBtn,loadBtn);list.append(row);
  }
  $('#freshCampaign').onclick=()=>confirmAction('Start over at character creation? Your current autosave will be replaced. Manual slots are kept.',()=>replaceRun(null));
}
function renderPetGear(body,pet){
 const stats=petStats();pet.hp=Math.min(stats.maxHp,pet.hp??stats.maxHp);pet.gear??={};pet.pack??=[];
 const area=document.createElement('section');body.appendChild(area);
 const title=document.createElement('h3');title.textContent='Companion equipment and inventory';area.appendChild(title);
 const info=document.createElement('p');info.textContent='HP '+pet.hp+'/'+stats.maxHp+' · Attack '+stats.power+' · Armor '+stats.armor;area.appendChild(info);
 const btn=(label,fn,disabled=false)=>{const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.onclick=()=>{fn();persistCampaign();render();companionMenu()};area.appendChild(b)};
 for(const slot of ['weapon','armor']){
 const equipped=pet.gear[slot];btn(equipped?'Unequip '+equipped.name:'Empty '+slot,()=>{if(equipped){pet.pack.push(equipped);delete pet.gear[slot]}},!equipped);
 }
 for(const item of state.inventory.filter(i=>i.slot&&['weapon','armor'].includes(i.slot)&&i.qty>(state.equipment?.[i.slot]===i.id?1:0))){
 btn('Give '+item.name,()=>{pet.pack.push({...item,qty:1});item.qty--});
 }
 for(const item of pet.pack.slice()){
 btn('Equip '+item.name,()=>{const previous=pet.gear[item.slot];if(previous)pet.pack.push(previous);pet.gear[item.slot]=item;pet.pack.splice(pet.pack.indexOf(item),1)});
 btn('Return '+item.name,()=>{const existing=state.inventory.find(i=>i.id===item.id);if(existing)existing.qty++;else state.inventory.push({...item,qty:1});pet.pack.splice(pet.pack.indexOf(item),1)});
 }
 btn('Feed ration · heal 15 HP',()=>{const food=state.inventory.find(i=>i.id==='food'&&i.qty>0);if(food){food.qty--;pet.hp=Math.min(stats.maxHp,pet.hp+15)}},!quantity('food')||pet.hp>=stats.maxHp);
 if(!pet.mutation&&pet.level>=5){for(const mutation of ['Ironhide','Razorclaw'])btn('Evolve: '+mutation,()=>{pet.mutation=mutation;pet.hp=petStats().maxHp})}
 else{const note=document.createElement('p');note.textContent=pet.mutation?'Mutation: '+pet.mutation:'Mutation choice unlocks at companion level 5.';area.appendChild(note)}
}
function trainRewardPet(pet){
 if(state.pet!==pet||!pet.rewardPet||!pet.crawler||state.dead||bossFight||orphanedPet()||
    pet.level>=PET_MAX_LEVEL||pet.wins<pet.level*PET_WINS_PER_LEVEL)return false;
 pet.level++;
 if(pet.hp>0)pet.hp=Math.min(petStats().maxHp,pet.hp+6);
 return true;
}
function petProgressMarkup(pet){
 const progress=(pet.wins||0)%PET_WINS_PER_LEVEL,remaining=PET_WINS_PER_LEVEL-progress;
 const assist='<p>Turn-based strike assist +'+petStats().power;
 if(pet.level>=PET_MAX_LEVEL)return assist+' · Max level</p>';
 if(pet.rewardPet){
  const wins=Math.min(PET_WINS_PER_LEVEL,pet.wins-(pet.level-1)*PET_WINS_PER_LEVEL);
  const ready=wins===PET_WINS_PER_LEVEL;
  const power=Math.min(20,Math.floor((pet.level+1)*.8))-Math.min(20,Math.floor(pet.level*.8));
  return assist+'</p><p>Training · '+wins+' / '+PET_WINS_PER_LEVEL+' victories · Next level +6 HP'+(power?' and +1 attack':'')+'</p>'+
   button('trainRewardPet','Train to level '+(pet.level+1),!ready||orphanedPet());
 }
 return assist+' · '+remaining+' '+(remaining===1?'victory':'victories')+' to next level</p><progress aria-label="Progress to next level" value="'+progress+'" max="'+PET_WINS_PER_LEVEL+'"></progress>';
}
function companionMenu(){
  if(personalMenusLocked()){lockHint();return}
  const panel=$('#companionPanel'),body=$('#companionBody'),pet=state.pet;
  pauseInspectionClock();if(!panel.open)panel.showModal();
  if(!pet){body.innerHTML='<p>You do not have a companion yet. Approach a stray in the dungeon and use Interact to befriend it.</p>';renderCrawlerAllies(body);return}
  const species=animalNames[pet.species]||'Companion',wins=pet.wins||0;
  const description=pet.crawler?'Crawler · Level '+pet.level:'Pet · Travels with you';
  body.innerHTML='<div class="companion-profile"><canvas width="32" height="32" aria-label="Companion portrait"></canvas><div><h3>'+safeAttr(pet.name||species)+'</h3><p>'+safeAttr(species)+' · '+description+'</p></div></div>'+
    (pet.crawler?petProgressMarkup(pet):'<p>An enchanted biscuit from a Pet loot box can transform this pet into a crawler.</p><button id="feedCompanion" '+(quantity('biscuit')?'':'disabled')+'>Feed enchanted biscuit ×'+quantity('biscuit')+'</button>')+
    '<p>Victories '+wins+' · '+(orphanedPet()?'Escorting Sound Salvage':pet.species==='dog'?'Loyal · favors rescues':pet.species==='cat'?'Cautious · favors dry routes':'Alert · watches for hazards')+' · Next pet box in '+(5-wins%5)+'</p><form id="petNameForm"><label>Companion name<input name="petName" maxlength="24" placeholder="'+safeAttr(species)+'"></label><button>Save name</button></form>';
  drawAnimal(pet.species,0,0,pet.crawler,false,body.querySelector('canvas').getContext('2d'));
  if(pet.crawler)renderPetGear(body,pet);
  const train=$('#trainRewardPet');
  if(train)train.onclick=()=>{
   if(!trainRewardPet(pet))return;
   persistCampaign();render();companionMenu();notify('Companion trained · Level '+pet.level);
  };
  const form=$('#petNameForm');form.elements.petName.value=pet.name||'';
  form.onsubmit=e=>{e.preventDefault();pet.name=form.elements.petName.value.trim().slice(0,24);persistCampaign();render();companionMenu()};
  if($('#feedCompanion'))$('#feedCompanion').onclick=()=>{useItem('biscuit');companionMenu()};renderCrawlerAllies(body);
}

function writeCampaign(key=saveKey){
if(switchingCampaign)throw Error('Campaign is switching');
const encounter=bossFight?{...bossFight,e:entities.indexOf(bossFight.e)}:null;
if(checkpointPartyBlocked())safeCheckpoint=null;
const snapshot={state,tiles,seen,entities,encounter,savedAt:Date.now(),...(checkpointEligible(safeCheckpoint,state)?{safeCheckpoint}:{})};
if(!validCampaign(snapshot))throw Error('Invalid campaign snapshot');
localStorage.setItem(key,JSON.stringify(snapshot));
}
function persistCampaign(){try{writeCampaign();flushPartyRounds()}catch{}}
function save(){try{writeCampaign();notify('CAMPAIGN SAVED');}catch(e){notify('Save unavailable on this browser.')}}function validCampaign(o){if(!o?.state||!Number.isInteger(o.state.floor)||o.state.floor<1||o.state.floor>FINAL_FLOOR||!Number.isFinite(o.state.hp)||!Number.isFinite(o.state.maxHp)||o.state.maxHp<=0||!Number.isInteger(o.state.level)||o.state.level<1||!Array.isArray(o.state.inventory)||!Array.isArray(o.tiles)||!o.tiles.length||o.tiles.length>227||!Array.isArray(o.tiles[0])||!o.tiles[0].length||o.tiles[0].length>334||!Array.isArray(o.seen)||o.seen.length!==o.tiles.length||!Array.isArray(o.entities))return false;const width=o.tiles[0].length;return o.tiles.every(row=>Array.isArray(row)&&row.length===width&&row.every(t=>Number.isInteger(t)&&t>=0&&t<=3))&&o.seen.every(row=>Array.isArray(row)&&row.length===width)&&o.entities.every(e=>e&&Number.isFinite(e.x)&&Number.isFinite(e.y))}
function readCampaign(raw){try{const data=JSON.parse(raw);return validCampaign(data)?data:null}catch{return null}}
function load(){try{let o=readCampaign(localStorage.getItem(saveKey));if(validCampaign(o)){bossFight=null;state=o.state;state.hunger=hungerAmount(state);normalizeFoundationRanks(state);safeCheckpoint=checkpointEligible(o.safeCheckpoint,state)?o.safeCheckpoint:null;tiles=o.tiles;W=tiles[0].length;H=tiles.length;state.collapseLeft??=900;state.warned??=[];seen=o.seen;entities=o.entities||[];normalizeOddAccessories();
if(state.floor<4){
 if(state.character)state.character.race='Human';
 if(state.specialization)removeClass();
 entities.forEach((e,i)=>{
 if(e.type!=='enemy'||e.small||e.rosterVersion>=2||e.hatchling||e.localBoss||e.hostileCrawler||e.balanceVersion>=1)return;
 const rat=!e.boss&&i%2===0;
 const max=e.boss?48:(rat?7:13)+state.floor*2;
 e.hp=e.alive?Math.max(1,Math.round(max*e.hp/e.max)):0;
 Object.assign(e,{small:true,max,sprite:rat?'sewer-rat':'goblin',name:e.boss?'Pip, Keeper of the Cage':rat?'Drain rat':'Tunnel goblin',atk:e.boss?5:(rat?1:2)+state.floor});
 });
}
if(state.chapter==='mine')entities.forEach((e,i)=>{
  if(e.type!=='enemy'||e.boss||!e.alive||e.rosterVersion>=2||e.hatchling||e.localBoss||e.hostileCrawler)return;
  const fresh= floorEnemy(state.floor,i,e.x,e.y),ratio=e.hp/e.max;
  const elite=e.chief?1.8:1,max=Math.ceil(fresh.max*elite);Object.assign(e,{max,hp:Math.max(1,Math.round(max*ratio)),atk:Math.ceil(fresh.atk*(e.chief?1.2:1)),armor:fresh.armor+(e.chief?2:0),rosterVersion:2});
});
if(!state.progressionVersion){state.nextXp=progressionXp(state.level);state.progressionVersion=1}state.dead=!!(state.dead||state.collapsed||state.hp<=0);
for(const e of entities){if(!e.boss||!e.alive||e.balanceVersion>=1)continue;const b=guardianBalance(state.floor),ratio=Math.max(0,Math.min(1,e.hp/Math.max(1,e.max)));Object.assign(e,{max:b.hp,hp:Math.max(1,Math.ceil(b.hp*ratio)),atk:b.atk,armor:b.armor,xp:b.xp,balanceVersion:1})}
const guardian=Number.isInteger(o.encounter?.e)?entities[o.encounter.e]:null;
if(!state.dead&&guardian?.type==='enemy'&&guardian.alive)bossFight={...o.encounter,e:guardian,turn:Math.max(1,Math.floor(o.encounter.turn||1)),group:(Array.isArray(o.encounter.group)?o.encounter.group:[]).filter(i=>Number.isInteger(i)&&entities[i]?.alive&&entities[i]?.type==='enemy'&&entities[i]!==guardian),hostChoice:null};
return true}}catch(e){}return false}
function inArena(x,y){let a=state.arena;return !!a&&x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h}const terrainCache=new Map();
function cachedArt(cache,key){const value=cache.get(key);if(value){cache.delete(key);cache.set(key,value)}return value}
function retainArt(cache,key,value,limit){cache.delete(key);cache.set(key,value);while(cache.size>limit)cache.delete(cache.keys().next().value);return value}
const terrainPalettes=[
 ['#34434a','#46545a','#202d35'],['#55413a','#735749','#342822'],['#34483c','#4c624a','#24372d'],['#344957','#516b78','#23343e'],['#42394e','#62536d','#292535'],['#52352d','#775044','#342521'],
 ['#29464a','#527477','#203339'],['#45493c','#74765a','#292c27'],['#384653','#6f8394','#222c3b'],['#4e3026','#925c3c','#2f211e'],['#3b424d','#66717c','#252b35'],['#54382e','#97634a','#352522'],
 ['#364c48','#64827a','#233634'],['#3c4854','#708a9d','#262e3a'],['#473b4b','#78627f','#2b252f'],['#324940','#608878','#24362f'],['#393c4b','#717386','#272836'],['#4d4230','#9a8556','#30291f']
];
const floorArchitecture=[
 ['brick','#bca27a'],['water','#6babb5'],['rail','#b5a18d'],['circuit','#66b9da'],['archive','#bc9dcd'],['copper','#d5aa6c'],['lock','#7fc0b4'],['plank','#ad9969'],['mirror','#a0c7df'],['furnace','#ee8650'],['platform','#a6afbd'],['ash','#e2a275'],['salt','#c5d8cf'],['watch','#9cb7dd'],['tribunal','#c3a2d9'],['channel','#71bca4'],['crypt','#aeb5d5'],['bell','#e5cc83']
];
const floorDetailProfiles=[
 ['masonry','#a99476'],['drain grate','#759da0'],['rail switch','#b5a38a'],['signal panel','#69b9d2'],['loose pages','#c1a8cf'],['copper coil','#d1a16b'],['sluice valve','#78b9ad'],['rope anchor','#ae9b71'],['mirror shards','#b0d4e6'],['heat vent','#ec8d55'],['platform stripe','#c1c4aa'],['ash seal','#d1a07c'],['salt crystal','#cbded4'],['watch insignia','#9eb4da'],['judgment plaque','#c8b0dc'],['channel gauge','#84bfa9'],['burial tablet','#b7b9d3'],['bell sigil','#e4cb83']
];
function floorDetailProfile(biome){return floorDetailProfiles[biome]||floorDetailProfiles[0]}
function paintFloorDetail(g,biome,variant,wall){
 const [kind,c]=floorDetailProfile(biome),R=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 if(variant%4!==1)return;
 const x=wall?7:9,y=wall?7:12,d='#19202699';
 R(x-1,y-1,16,15,d);
 switch(kind){
 case 'masonry':R(x,y,14,5,c);R(x+3,y+6,11,2,c);R(x+7,y+9,6,2,c);break;
 case 'drain grate':for(let i=0;i<4;i++)R(x+i*4,y,2,13,c);R(x,y+5,14,2,d);break;
 case 'rail switch':R(x+2,y,3,13,c);R(x+9,y,3,13,c);R(x+2,y+5,10,2,'#d8b873');break;
 case 'signal panel':R(x,y,14,12,'#293a44');for(let i=0;i<3;i++)R(x+2+i*4,y+3,2,3,i===1?'#df9b60':c);R(x+2,y+9,10,1,c);break;
 case 'loose pages':R(x+2,y+1,10,11,c);R(x+4,y+4,6,1,d);R(x+4,y+7,5,1,d);break;
 case 'copper coil':for(let i=0;i<3;i++){R(x+i*4,y,3,13,c);R(x+i*4,y+3,2,2,d)}break;
 case 'sluice valve':R(x+3,y,8,3,c);R(x,y+3,3,7,c);R(x+11,y+3,3,7,c);R(x+3,y+10,8,3,c);R(x+6,y+3,2,7,c);break;
 case 'rope anchor':R(x+3,y,8,8,c);R(x+5,y+2,4,4,d);R(x+6,y+7,2,6,c);break;
 case 'mirror shards':R(x+2,y+1,3,9,c);R(x+6,y+4,7,3,c);R(x+10,y+8,3,4,'#e0f1f0');break;
 case 'heat vent':for(let i=0;i<3;i++){R(x,y+i*4,14,2,c);R(x+2,y+i*4+1,10,1,'#f6c485')}break;
 case 'platform stripe':for(let i=0;i<4;i++)R(x+i*4,y+i%2*4,3,8,c);break;
 case 'ash seal':R(x+4,y,6,3,c);R(x+2,y+3,10,7,c);R(x+5,y+10,4,3,c);R(x+6,y+4,2,5,d);break;
 case 'salt crystal':R(x+2,y+4,3,9,c);R(x+6,y,4,13,'#e2e9d9');R(x+11,y+6,3,7,c);break;
 case 'watch insignia':R(x+2,y+3,10,7,c);R(x+5,y+5,4,3,d);R(x+6,y,2,13,c);break;
 case 'judgment plaque':R(x+6,y,2,13,c);R(x+1,y+3,12,2,c);R(x+1,y+6,4,4,c);R(x+9,y+6,4,4,c);break;
 case 'channel gauge':R(x+3,y,8,13,c);for(let i=0;i<3;i++)R(x+5,y+2+i*4,4,1,d);break;
 case 'burial tablet':R(x+2,y,10,13,c);R(x+4,y+3,6,1,d);R(x+4,y+6,5,1,d);R(x+4,y+9,6,1,d);break;
 case 'bell sigil':R(x+4,y+1,6,3,c);R(x+2,y+4,10,7,c);R(x,y+11,14,2,c);R(x+6,y+13,2,1,c);break;
 }
}
function terrainArt(biome,variant,wall){
 const key=[biome,variant,wall].join(':');const cached=cachedArt(terrainCache,key);if(cached)return cached;
 const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d'),r=rng(1009+biome*997+variant*53+(wall?9999:0)),pal=terrainPalettes[biome]||terrainPalettes[0],[kind,accent]=floorArchitecture[biome]||floorArchitecture[0];
 const f=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 const line=(pts,col,width=1)=>{g.strokeStyle=col;g.lineWidth=width;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()};
 f(0,0,32,32,pal[2]);f(1,1,30,30,pal[0]);
 if(wall){
  if(['water','lock','channel'].includes(kind)){for(let x=2;x<32;x+=8){f(x,1,5,30,pal[1]);f(x+5,0,2,32,pal[2])}f(0,20,32,9,'#152c35');f(0,21,32,2,accent)}
  else if(['rail','circuit','copper','furnace','platform'].includes(kind)){f(2,2,28,25,pal[1]);f(4,4,24,21,pal[2]);for(let x=5;x<30;x+=7){f(x,6,3,17,pal[0]);f(x,7,1,14,accent)}f(2,27,28,3,pal[1])}
  else if(kind==='archive'){for(let y=2;y<30;y+=9){f(1,y,30,7,pal[2]);for(let x=3;x<30;x+=4)f(x,y+1,3,5,r()<.5?accent:pal[1]);f(1,y+7,30,2,pal[1])}}
  else if(kind==='mirror'){f(3,2,26,25,accent);f(5,4,22,21,pal[2]);line([[6,19],[20,5]],pal[1],3);line([[12,24],[26,10]],accent)}
  else if(kind==='plank'){for(let x=1;x<32;x+=6){f(x,1,5,29,pal[1]);f(x+1,3,1,24,pal[0])}f(0,7,32,3,pal[2]);f(0,23,32,3,pal[2])}
  else{for(let y=0;y<30;y+=10)for(let x=-(y%20?8:0);x<32;x+=16){f(x+1,y+1,14,8,pal[0]);f(x+1,y+1,14,1,pal[1])}if(['tribunal','crypt','bell','watch'].includes(kind)){f(10,4,12,23,pal[2]);f(13,6,6,17,accent);f(14,8,4,13,pal[0])}}
  f(0,29,32,3,pal[2]);
 }else{
 switch(kind){
 case 'water':case 'channel':f(0,0,32,32,pal[2]);for(let y=3;y<32;y+=7){f((variant+y)%9,y,20,2,pal[0]);f((variant+y)%11,y,9,1,accent)}break;
 case 'rail':for(let y=0;y<32;y+=8)f(0,y,32,3,pal[2]);for(const x of [8,22]){f(x,0,3,32,accent);f(x+1,0,1,32,pal[1])}break;
 case 'circuit':case 'copper':for(let x=3;x<32;x+=10){line([[x,0],[x,12],[x+5,12],[x+5,32]],accent,2);f(x-1,11,5,5,pal[2]);f(x,12,3,3,accent)}break;
 case 'archive':case 'plank':for(let y=0;y<32;y+=8){f(0,y,32,7,pal[1]);f((variant+y)%24,y+2,8,1,pal[0]);f((variant+y)%24,y,1,7,pal[2])}break;
 case 'lock':case 'platform':for(let y=0;y<32;y+=8)for(let x=0;x<32;x+=8){f(x+1,y+1,6,6,pal[1]);f(x+2,y+2,2,2,accent)}break;
 case 'mirror':case 'tribunal':line([[0,16],[16,0],[32,16],[16,32],[0,16]],accent,2);line([[0,0],[32,32]],pal[1]);line([[32,0],[0,32]],pal[1]);break;
 case 'furnace':case 'ash':line([[0,variant%12+4],[12,16],[18,12],[32,25]],pal[2],5);line([[0,variant%12+4],[12,16],[18,12],[32,25]],accent,1);break;
 case 'salt':for(let j=0;j<12;j++){const x=Math.floor(r()*28),y=Math.floor(r()*28);f(x,y,2+j%3,2,accent)}break;
 case 'watch':line([[0,0],[32,0],[32,32],[0,32],[0,0]],accent,2);line([[8,16],[24,16],[16,8],[16,24]],pal[1],2);break;
 case 'crypt':f(3,3,26,26,pal[1]);f(6,6,20,20,pal[2]);f(14,8,4,16,accent);f(9,12,14,3,accent);break;
 case 'bell':g.strokeStyle=accent;g.lineWidth=2;g.beginPath();g.arc(16,16,11,0,Math.PI*2);g.stroke();f(14,4,4,24,pal[1]);f(4,14,24,4,pal[1]);break;
 default:for(let y=0;y<32;y+=11)for(let x=-(y%2)*8;x<32;x+=16){f(x+1,y+1,14,9,pal[1]);f(x+2,y+3,12,6,pal[0])}
 }
 // Sparse, seeded wear and biome-specific surface details are baked into cached tiles.
 const dx=3+Math.floor(r()*20),dy=3+Math.floor(r()*20);
 if(variant%3===0){
   if(['water','channel','lock'].includes(kind)){f(dx,dy,8,1,'#a9e1df55');f(dx+2,dy+2,5,1,'#a9e1df22');f(dx+6,dy-1,1,1,'#d1f4eb66')}
   else if(['rail','circuit','copper','platform'].includes(kind)){f(dx,dy,3,3,pal[2]);f(dx,dy,2,1,accent);f(dx+1,dy+1,1,1,'#ffffff44')}
   else if(['archive','plank'].includes(kind)){f(dx,dy,7,1,'#00000055');f(dx+2,dy+1,4,1,'#ffffff18');f(dx+1,dy-1,1,1,pal[2])}
   else if(['furnace','ash'].includes(kind)){f(dx,dy,2,2,'#160e0c');f(dx+1,dy-1,2,1,'#e28e4a88');f(dx+4,dy+2,1,1,'#f6ba6a66')}
   else if(['salt','mirror','tribunal','bell','watch'].includes(kind)){f(dx+1,dy,1,4,accent);f(dx,dy+1,3,2,accent);f(dx+1,dy+1,1,1,'#ffffff66')}
   else{line([[dx,dy],[dx+3,dy+2],[dx+2,dy+5],[dx+5,dy+7]],pal[2]);f(dx+4,dy+1,2,1,'#ffffff25');f(dx+6,dy+5,2,2,'#00000033')}
 }
 for(let j=0;j<19;j++)f(Math.floor(r()*30),Math.floor(r()*30),1+j%2,1,r()<.5?'#ffffff12':'#00000022');
 }
 paintFloorDetail(g,biome,variant,wall);return retainArt(terrainCache,key,c,72);
}
const fieldLightCache=new Map();
let creatureFrameLights=[];
function fieldLightProfile(floor){
 const kinds=['flame','crystal','lamp','lamp','crystal','lamp','lamp','flame','crystal','flame','lamp','flame','crystal','lamp','crystal','crystal','crystal','flame'];
 return {kind:kinds[floor-1]||'flame',color:ambientColors[floor-1]||ambientColors[0]};
}
function fieldLightPulse(now,x,y,reduced){return reduced?.85:.85+.15*Math.sin(now/160+x*7+y*3)}
function fieldLightArt(color){
 const old=fieldLightCache.get(color);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),grad=g.createRadialGradient(48,48,1,48,48,48);
 grad.addColorStop(0,color+'55');grad.addColorStop(.35,color+'25');grad.addColorStop(1,color+'00');g.fillStyle=grad;g.fillRect(0,0,96,96);
 return retainArt(fieldLightCache,color,c,20);
}
function paintWallLight(px,py,x,y){
 const {kind,color}=fieldLightProfile(state.floor),pulse=fieldLightPulse(performance.now(),x,y,ambientMotion.matches);
 // Keep light within revealed tiles; neighboring fog is never illuminated.
 ctx.save();ctx.beginPath();ctx.rect(px,py,32,32);ctx.clip();ctx.globalAlpha=pulse;
 ctx.drawImage(fieldLightArt(color),px-32,py-39,80,80);
 ctx.globalAlpha=1;ctx.fillStyle='#29232b';ctx.fillRect(px+5,py+10,8,5);ctx.fillStyle=color;
 if(kind==='flame'){ctx.fillRect(px+7,py+7,3,6);ctx.fillRect(px+5,py+5,7,3);ctx.fillStyle='#ffe5ac';ctx.fillRect(px+8,py+3,2,5)}
 else if(kind==='crystal'){ctx.fillRect(px+7,py+3,4,9);ctx.fillRect(px+5,py+6,8,4);ctx.fillStyle='#e0f4ee';ctx.fillRect(px+8,py+4,1,5)}
 else{ctx.fillRect(px+4,py+4,10,7);ctx.fillStyle='#20272e';ctx.fillRect(px+6,py+5,1,5);ctx.fillRect(px+11,py+5,1,5)}
 ctx.restore();
}
function wallFixtureReach(from,to,open){
 const dx=to.x-from.x,dy=to.y-from.y,d=Math.abs(dx)+Math.abs(dy);
 if(d<1||d>2||!open(to.x,to.y))return false;
 if(d===1)return true;
 if(dx&&dy)return open(from.x+dx,from.y)&&open(from.x,from.y+dy);
 return open(from.x+Math.sign(dx),from.y+Math.sign(dy));
}
function torchReaches(x,y){
 return Math.hypot(x-state.x,y-state.y)<=7&&crawlerSight(state,{x,y},7,false,sightOpaque);
}
function dungeonDarkZone(floor){return [2,10,13,16].includes(floor)}
function rememberedTerrainShade(discovered,inSight,dark){return inSight?0:!discovered?1:dark?.64:.14}
function lightShade(distance,radius,local){
 return Math.max(0,Math.min(.36,(distance-radius*.45)*.055)-local*.24);
}
function paintFieldLighting(camX,camY,zoom,now,zoomY=zoom){
 creatureFrameLights=[];
 if(state.chapter!=='mine')return;
 const x0=Math.max(0,Math.floor(camX/TILE)),y0=Math.max(0,Math.floor(camY/TILE)),x1=Math.min(W,Math.ceil((camX+canvas.width/zoom)/TILE)),y1=Math.min(H,Math.ceil((camY+canvas.height/zoomY)/TILE));
 const torch=state.torchTurns>0,radius=torch?7:5,centerX=visualX??state.x,centerY=visualY??state.y;
 const profile=fieldLightProfile(state.floor),reduced=ambientMotion.matches,lights=[];
 // Match the deterministic fixture placement in drawTile; cap nearby sources.
 for(let y=Math.max(0,y0-2);y<Math.min(H,y1+2);y++)for(let x=Math.max(0,x0-2);x<Math.min(W,x1+2);x++){
  if(!seen[y]?.[x]||!fieldSight(x,y)||tile(x,y)!==2||Math.abs(Math.sin(x*12.9898+y*78.233)*43758.5453)%1<=.91)continue;
  lights.push({x,y,pulse:fieldLightPulse(now,x,y,reduced)});
 }
 lights.sort((a,b)=>Math.hypot(a.x-centerX,a.y-centerY)-Math.hypot(b.x-centerX,b.y-centerY));lights.length=Math.min(lights.length,12);
 creatureFrameLights=lights;
 ctx.save();
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  if(!seen[y]?.[x]||!fieldSight(x,y)||tile(x,y)!==1)continue;
  let local=0;for(const l of lights){const dx=x-l.x,dy=y-l.y,d=Math.abs(dx)+Math.abs(dy);if(d>2)continue;
   if(!wallFixtureReach(l,{x,y},(a,b)=>!sightOpaque(a,b)))continue;
   local=Math.max(local,(1-d/3)*l.pulse);
  }
  const distance=Math.hypot(x-centerX,y-centerY),shade=lightShade(distance,radius,local);
  if(shade>0){ctx.fillStyle='rgba(9,12,22,'+shade+')';ctx.fillRect(x*TILE,y*TILE,TILE,TILE)}
  if(local>0){ctx.save();ctx.globalAlpha=local*.23;ctx.fillStyle=profile.color;ctx.fillRect(x*TILE,y*TILE,TILE,TILE);ctx.restore()}
 }
 if(torch){
  const size=radius*TILE*2,px=centerX*TILE+16,py=centerY*TILE+16;
  ctx.beginPath();for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(seen[y]?.[x]&&tile(x,y)===1&&torchReaches(x,y))ctx.rect(x*TILE,y*TILE,TILE,TILE);
  ctx.clip();ctx.globalAlpha=fieldLightPulse(now,0,0,reduced);ctx.drawImage(fieldLightArt('#eeb56e'),px-size/2,py-size/2,size,size);
 }
 ctx.restore();
}
// Local geometry provides visual transitions without altering collision or saved layouts.
// Deterministic, noninteractive evidence of prior expeditions and local ecology.
function dungeonStoryKind(floor,x,y){
 const hash=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(floor,83492791))>>>0;
 if(hash%47!==0)return -1;
 return (Math.floor(hash/47)+floor)%6;
}
function paintDungeonStory(x,y,px,py){
 const kind=dungeonStoryKind(state.floor,x,y);if(kind<0||inArena(x,y)||sanctuaryAt(x,y)||regionAt(x,y))return;
 const R=(a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(px+a,py+b,w,h)};
 const floor=state.floor,wet=[2,7,13,16].includes(floor),industrial=[3,4,6,10,11,12,14,15].includes(floor);
 if(kind===0){ // Discarded expedition pack, torn straps and ration wrappers.
  R(4,21,19,5,'#11182066');R(7,12,12,11,'#2b2424');R(8,13,10,8,'#655043');R(9,14,8,2,'#94755a');R(8,17,2,5,'#373238');R(16,17,2,7,'#3d3533');R(20,22,5,2,'#a89c80');R(23,25,3,2,'#7b786d');
 }else if(kind===1){ // Cold campfire, bedroll and scattered supplies.
  R(4,8,10,13,'#3d3c3e');R(5,9,8,11,'#776e60');R(5,12,8,1,'#4d4944');R(5,17,8,1,'#4d4944');R(18,14,9,9,'#191b21');R(20,15,5,6,'#514743');R(19,17,7,2,'#81705b');R(22,13,2,9,'#312d2d');R(25,8,4,4,'#63574b');
 }else if(kind===2){ // Broken warning sign; no misleading directional arrows.
  R(7,9,18,10,'#26292d');R(8,10,16,7,'#73634c');R(11,11,2,4,'#d2b578');R(11,16,2,1,'#d2b578');R(16,12,5,1,'#af9b75');R(16,15,4,1,'#af9b75');R(14,19,3,7,'#51463b');R(19,23,6,2,'#625649');
 }else if(kind===3){ // Creature tracks and shed material, adapted to floor ecology.
  const tone=wet?'#4b7777':industrial?'#74644e':'#796b58';
  for(let i=0;i<3;i++){const a=5+i*8,b=8+i*6;R(a,b,4,3,tone);R(a-1,b-2,1,2,tone);R(a+2,b-3,1,2,tone);R(a+4,b-2,1,2,tone)}
  R(24,6,4,3,'#a59b83');R(26,5,2,2,'#7c7465');
 }else if(kind===4){ // Abandoned local machinery or ancient relic fragments.
  if(industrial){R(6,10,17,12,'#242931');R(8,12,13,8,'#545b60');R(9,13,11,2,'#828b86');R(11,16,5,3,'#242931');R(23,17,5,2,'#786654');R(26,19,2,7,'#786654')}
  else{R(6,18,19,5,'#25252a');R(9,12,6,8,'#77746b');R(10,12,4,2,'#a29b84');R(17,15,6,5,'#5c5c57');R(18,15,3,1,'#99927a')}
 }else{ // Improvised shelter remnants or torn webbing.
  if(wet){R(6,18,21,2,'#52767b');R(10,20,12,1,'#729293');R(14,10,5,8,'#56635a');R(15,11,3,2,'#8f9983')}
  else{R(5,9,21,2,'#4c413a');R(6,11,3,12,'#665143');R(23,11,3,12,'#665143');R(10,11,11,8,'#69635b55');R(12,12,7,1,'#a2998055');R(16,13,1,6,'#a2998055');R(8,23,6,2,'#4d4440')}
 }
}
function paintDungeonPassageDetail(x,y,px,py){
 if(inArena(x,y)||sanctuaryAt(x,y)||regionAt(x,y))return;
 const open=(a,b)=>tile(x+a,y+b)===1||tile(x+a,y+b)===3;
 const n=open(0,-1),e=open(1,0),south=open(0,1),w=open(-1,0);
 const mask=(n?1:0)|(e?2:0)|(south?4:0)|(w?8:0),count=Number(n)+Number(e)+Number(south)+Number(w);
 const [kind,accent]=floorArchitecture[(state.floor-1)%18],seed=((x*73856093^y*19349663^state.floor*83492791)>>>0)%29;
 const R=(a,b,c,d,col)=>{ctx.fillStyle=col;ctx.fillRect(px+a,py+b,c,d)};
 if(mask===5||mask===10){
  const vertical=mask===5;
  R(vertical?2:0,vertical?0:2,vertical?2:32,vertical?32:2,'#10151c55');R(vertical?28:0,vertical?0:28,vertical?2:32,vertical?32:2,'#10151c55');
  if(seed%3===0){R(vertical?15:4,vertical?4:15,vertical?2:24,vertical?24:2,accent+'55');}
  if(seed===7){R(12,12,8,8,'#25272c');R(13,13,6,1,accent+'88');R(15,15,2,2,'#bdb39b66')}
 }else if(count===3){
  R(12,12,8,8,'#191c2355');R(14,14,4,4,accent+'77');
  if(n)R(15,0,2,11,accent+'33');if(south)R(15,21,2,11,accent+'33');if(e)R(21,15,11,2,accent+'33');if(w)R(0,15,11,2,accent+'33');
 }else if(count===4&&seed%5===0){
  if(['water','lock','channel'].includes(kind)){R(4,7,24,18,'#172c3555');R(6,8,16,1,accent+'88');R(12,22,13,1,accent+'55')}
  else if(['rail','circuit','copper','platform','furnace'].includes(kind)){R(4,4,24,24,'#161a2155');R(6,6,20,2,accent+'77');R(6,24,20,2,accent+'55');for(let i=0;i<4;i++)R(8+i*5,10,2,12,'#15182177')}
  else {R(4,4,24,24,'#161a2122');R(4,4,24,1,accent+'55');R(4,27,24,1,accent+'55');R(4,5,1,22,accent+'55');R(27,5,1,22,accent+'55');R(13,13,6,6,accent+'44')}
 }else if(count<=1){
  R(5,5,22,22,'#15192344');R(7,8,18,2,accent+'66');for(let i=0;i<4;i++)R(8+i*5,20+i%2,3,2,'#80746788');
 }else if(seed%4===0){R(5,6,5,2,'#171a2044');R(21,24,5,2,accent+'55')}
}
function drawTile(x,y,t){if(state.chapter==='descent')return entranceTile(x,y,t);if(state.chapter==="surface"||state.chapter==="create")return surfaceTile(x,y,t);const px=x*TILE,py=y*TILE,seed=Math.abs(Math.sin(x*12.9898+y*78.233)*43758.5453)%1;if(t===0){ctx.fillStyle='#080c11';ctx.fillRect(px,py,TILE,TILE);return}if(t===2){ctx.drawImage(terrainArt((state.floor-1)%18,Math.floor(seed*12),true),px,py);paintRaisedWall(x,y,seed);if(seed>.91){paintWallLight(px,py,x,y)}}else if(t!==1){let palettes=[['#49463c','#3b3932','#34332e'],['#514039','#40322e','#332824'],['#3e4940','#303b34','#27322c'],['#394750','#303c46','#26323b'],['#484054','#393345','#30293b'],['#584036','#47312b','#362522']];let pal=palettes[(state.floor-1)%palettes.length];let tone=pal[seed>.72?0:seed>.38?1:2];ctx.fillStyle=tone;ctx.fillRect(px,py,TILE,TILE);ctx.fillStyle='#555044';ctx.fillRect(px+1,py+1,30,1);for(let i=0;i<13;i++){let a=(x*17+y*11+i*13)%28+2,b=(x*7+y*19+i*9)%28+2;ctx.fillStyle=i%3?'#00000016':'#ffffff13';ctx.fillRect(px+a,py+b,2+i%3,1+i%2)}ctx.fillRect(px+1,py+1,1,30);ctx.fillStyle='#292b29';ctx.fillRect(px+1,py+30,30,1);ctx.fillRect(px+30,py+1,1,30);ctx.fillStyle='#252927';ctx.fillRect(px+((x*7+y*3)%23)+4,py+((x*11+y*5)%22)+4,2,2);if(seed>.82){ctx.strokeStyle='#77705d';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px+7,py+6);ctx.lineTo(px+11,py+11);ctx.lineTo(px+9,py+16);ctx.stroke()}if(seed>.93){ctx.fillStyle='#211d19';ctx.fillRect(px+6,py+19,12,5);ctx.fillStyle='#918574';ctx.fillRect(px+8,py+17,3,8);ctx.fillRect(px+13,py+19,7,2)}if(seed<.12){ctx.fillStyle='#68724d';ctx.fillRect(px+4,py+24,5,2);ctx.fillRect(px+7,py+22,2,2)}}if(t===1){ctx.drawImage(terrainArt((state.floor-1)%18,Math.floor(seed*12),false),px,py);if(tile(x,y-1)===2){ctx.fillStyle='#00000038';ctx.fillRect(px,py,32,6);ctx.fillStyle='#a69a7518';ctx.fillRect(px,py+6,32,1)}if(seed>.96&&!inArena(x,y)){const kind=floorArchitecture[(state.floor-1)%18][0];ctx.fillStyle='#00000030';ctx.fillRect(px+5,py+16,9,2);ctx.fillStyle=['water','channel','lock'].includes(kind)?'#527e76':['rail','circuit','copper','platform'].includes(kind)?'#73818a':'#81735e';ctx.fillRect(px+7,py+13,3,2);ctx.fillRect(px+11,py+15,2,1);ctx.fillStyle='#b6b3a044';ctx.fillRect(px+7,py+12,2,1)}}if(t===2){
  ctx.fillStyle='#0a101947';ctx.fillRect(px,py,32,32);
  const edge=(dx,dy,a,b,w,h)=>{if([1,3].includes(tile(x+dx,y+dy))){ctx.fillStyle='#172027';ctx.fillRect(px+a,py+b,w,h);ctx.fillStyle='#bcab89';ctx.fillRect(px+a,py+b,w===32?32:1,h===32?32:1)}};
  edge(0,1,0,28,32,4);edge(0,-1,0,0,32,3);edge(-1,0,0,0,3,32);edge(1,0,29,0,3,32);
}
if(t===1){ctx.fillStyle=['#dec79516','#75bfc516','#b6aa8916','#66b9da16','#bc9dcd16','#d5aa6c16','#7fc0b416','#ad996916','#a0c7df16','#ee865016','#a6afbd16','#e2a27516','#c5d8cf16','#9cb7dd16','#c3a2d916','#71bca416','#aeb5d516','#e5cc8316'][(state.floor-1)%18];ctx.fillRect(px,py,32,32)}
if(t===1){paintDungeonPassageDetail(x,y,px,py);paintDungeonStory(x,y,px,py);paintRegionTile(x,y,px,py);}if(t===1||t===2)paintRegionStructure(x,y,px,py);if(t===1){paintLandmarkTile(x,y,px,py);paintShortcutTile(x,y,px,py);paintHazard(x,y,px,py);}
if(t===1&&inArena(x,y))paintArenaTile(x,y,px,py,seed);if(t===2)paintGuardianBoundary(x,y,px,py);if(state.arena?.gates?.some(g=>g.x===x&&g.y===y))paintGuardianGate(x,y,px,py);if(t===3){let g=ctx.createRadialGradient(px+16,py+16,2,px+16,py+16,25);g.addColorStop(0,'#ffe7a0');g.addColorStop(.35,'#d79c49');g.addColorStop(1,'#8b542500');ctx.fillStyle=g;ctx.fillRect(px-5,py-5,42,42);ctx.fillStyle='#8b6338';ctx.fillRect(px+6,py+6,20,21);ctx.fillStyle='#f0c66d';for(let i=0;i<4;i++)ctx.fillRect(px+8+i*4,py+8+i*3,14-i*4,2)}}
// Visual dimensions only. Collision, reach and simulation stay tile-based.
const creatureDimensions=Object.freeze({
 'sewer-rat':[19,15],'rust-mite':[20,17],beetle:[23,20],bat:[30,19],'flood-grub':[26,19],
 'mire-leprechaun':[24,31],goblin:[29,36],'pack-llama':[43,45],dingo:[40,28],
 eel:[40,23],spider:[42,30],scorpion:[40,32],skeleton:[30,43],archer:[32,43],shaman:[34,45],
 wraith:[36,47],'bone-champion':[45,49],mimic:[36,35],'mire-toad':[34,28],'blackwater-toad':[40,33],
 'rail-hound':[44,32],'signal-drone':[30,28],'beacon-drone':[36,32],'ink-ooze':[35,27],
 'copper-golem':[49,54],'judgment-golem':[55,60],'sluice-crab':[41,30],'rope-stalker':[39,48],
 'prism-moth':[37,29],'crypt-moth':[43,34],'ember-salamander':[44,29],'ticket-automaton':[35,46],
 'resonance-automaton':[43,52],'ash-jackal':[42,31],'salt-crawler':[43,33]
});
function creatureAppearanceSeed(floor,index,x,y,sprite){
 let h=(Math.imul(floor|0,83492791)^Math.imul(index|0,2654435761)^Math.imul(x|0,73856093)^Math.imul(y|0,19349663))>>>0;
 for(const c of String(sprite||''))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
 h^=h>>>16;h=Math.imul(h,2246822507);h^=h>>>13;h=Math.imul(h,3266489909);return (h^(h>>>16))>>>0;
}
function creatureAppearance(e){
 if(e.boss||e.hostileCrawler)return {size:1,hue:0,saturation:1,tone:1};
 // Existing campaigns acquire a seed once; movement never recalculates it.
 if(!Number.isInteger(e.appearanceSeed)||e.appearanceSeed<0||e.appearanceSeed>0xffffffff){
  const origin=e.den||e;
  e.appearanceSeed=creatureAppearanceSeed(state.floor,Math.max(0,entities.indexOf(e)),origin.x,origin.y,enemySprite(e));
 }
 const h=e.appearanceSeed>>>0;
 return {size:[.90,.96,1,1.05,1.10][h%5],hue:[-15,-7,0,7,15][(h>>>4)%5],saturation:[.84,1,1.13][(h>>>9)%3],tone:[.88,.96,1,1.07][(h>>>13)%4]};
}
// A small shared cache, never one canvas per enemy. Preserve source alpha and animation poses.
const creatureDetailCache=new Map(),creatureDetailSources=new WeakMap();
let creatureDetailSourceId=0;
function creatureDetailProfile(e){
 if(e.boss||e.hostileCrawler)return null;
 creatureAppearance(e);
 const h=e.appearanceSeed>>>0,base=enemySprite(e);
 const family=/golem|drone|automaton|champion/.test(base)?'metal':/skeleton|bone/.test(base)?'bone':/wraith|ghost|specter/.test(base)?'spectral':/goblin|leprechaun|archer|shaman/.test(base)?'cloth':/spider|beetle|scorpion|crab|mite|salt-crawler/.test(base)?'shell':/grub|ooze|slime/.test(base)?'soft':'hide';
 return {family,variant:(h>>>17)%4,side:(h>>>21)&1};
}
function paintCreatureDetail(g,w,h,d){
 const unit=Math.max(1,Math.round(Math.min(w,h)/64)),x=Math.round(w*(d.side?.56:.37)),y=Math.round(h*(d.family==='hide'?.50:d.family==='cloth'?.42:.40));
 const R=(a,b,c,f,color)=>{g.fillStyle=color;g.fillRect(x+a*unit,y+b*unit,c*unit,f*unit)};
 const pal={metal:['#474754','#c5b399'],bone:['#706c60','#ddd0b4'],spectral:['#4a627c','#9fbfd4'],cloth:['#46382e','#c0a079'],shell:['#504537','#c5ad79'],soft:['#51633c','#a7bc76'],hide:['#594c44','#b7a38b']}[d.family];
 g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=.65;
 if(d.variant===0){for(let i=0;i<4;i++){R(i,-i,2,2,pal[0]);R(i,-i-1,1,1,pal[1])}}
 else if(d.variant===1){for(let i=0;i<3;i++){R(-2+i*3,i%2*3,2,2,pal[0]);R(-2+i*3,i%2*3,1,1,pal[1])}}
 else if(d.variant===2){R(-2,-2,7,4,pal[0]);R(-1,-1,5,1,pal[1]);R(2,2,2,2,pal[1])}
 else {R(-1,-3,2,8,pal[0]);R(1,-2,1,6,pal[1]);R(-3,1,6,1,pal[0])}
 g.restore();
}
function detailedCreatureArt(e,art){
 if(!art||!art.width||!art.height)return art;
 const detail=creatureDetailProfile(e);if(!detail)return art;
 if(!creatureDetailSources.has(art))creatureDetailSources.set(art,++creatureDetailSourceId);
 const key=creatureDetailSources.get(art)+'/'+detail.family+'/'+detail.variant+'/'+detail.side;
 const old=cachedArt(creatureDetailCache,key);if(old)return old;
 const c=document.createElement('canvas');c.width=art.width;c.height=art.height;
 const g=c.getContext('2d');if(!g)return art;
 g.drawImage(art,0,0);paintCreatureDetail(g,c.width,c.height,detail);
 return retainArt(creatureDetailCache,key,c,96);
}
function duelCreatureArt(enemy,source){
 const art=detailedCreatureArt(enemy,source),level=creatureInjuryLevel(enemy);
 if(!level)return art;
 const canvas=document.createElement('canvas');
 canvas.width=art.width;canvas.height=art.height;
 const g=canvas.getContext('2d');
 if(!g)return art;
 g.drawImage(art,0,0);
 g.globalCompositeOperation='source-atop';
 g.translate(canvas.width/2,canvas.height);
 g.scale(canvas.width/48,canvas.height/48);
 paintCreatureWounds(g,level,creatureInjuryProfile(enemy),48,48);
 return canvas;
}
function creatureAppearanceFilter(e,base='none'){
 const a=creatureAppearance(e);
 return [base==='none'?'':base,a.hue?'hue-rotate('+a.hue+'deg)':'',a.saturation!==1?'saturate('+a.saturation+')':'',a.tone!==1?'brightness('+a.tone+')':''].filter(Boolean).join(' ')||'none';
}
function duelCreatureBounds(e,group=false,extra=false){
 const {w,h}=creatureRenderSize(e),clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 if(extra)return {width:clamp(w/43*88,35,98),height:clamp(h/43*76,25,80)};
 const width=clamp(w*(group?.52:.57),10,group?27:34),height=clamp(h*(group?1.05:1.42),18,group?52:80);
 const center=group?80.5:77;
 return {width,height,right:100-center-width/2};
}
function styleDuelCreature(img,e,base='none'){
 img.style.filter=creatureAppearanceFilter(e,base);img.style.transformOrigin='50% 95%';img.style.scale='1';
}
function sizeDuelCreature(img,e,group=false,extra=false){
 const b=duelCreatureBounds(e,group,extra);
 if(extra){
  img.style.width=b.width+'%';img.style.height=b.height+'%';img.style.flexShrink='0';img.style.objectPosition='bottom';
 }else{
  const unit=img.parentElement;
  if(!unit)return;
  unit.style.width=b.width+'%';unit.style.height=b.height+'%';unit.style.right=b.right+'%';
  img.style.objectPosition='bottom';
 }
}
function creatureRenderSize(e){
 if(e.hostileCrawler)return {w:24,h:32};
 if(e.boss)return e.small?{w:36,h:38}:{w:64,h:65};
 const d=creatureDimensions[enemySprite(e)]||[39,43];
 // Early floors are visually smaller, but preserve the species silhouette.
 const scale=(e.small?.84:1)*creatureAppearance(e).size;
 return {w:Math.max(15,Math.round(d[0]*scale)),h:Math.max(12,Math.round(d[1]*scale))};
}
const earlyCreatureDeathStyles=Object.freeze({'sewer-rat':'rat-fall',dingo:'canine-fall',goblin:'goblin-fall','mire-leprechaun':'mire-fall','flood-grub':'grub-fall'});
// Settle the original creature sprite differently for each early-floor species.
// No world movement, damage, loot timing or persistent state is changed.
function earlyCreatureDeathPose(style,ease,dir=1){
 const t=Number.isFinite(ease)?Math.max(0,Math.min(1,ease)):1;
 const side=dir<0?-1:1,arc=Math.sin(Math.PI*t),drop=Math.max(0,(t-.25)/.75);
 switch(style){
 case 'rat-fall':return {x:side*3*t,y:2*t-2*arc,rotation:side*.28*t,sx:1-.12*t,sy:1-.56*t};
 case 'canine-fall':return {x:side*4*t,y:4*t-3*arc,rotation:side*.39*t,sx:1+.08*t,sy:1-.48*t};
 case 'goblin-fall':return {x:side*4*drop,y:3*t,rotation:side*1.31*drop,sx:1-.08*t,sy:1-.22*t};
 case 'mire-fall':return {x:side*3*drop,y:4*t,rotation:side*.72*drop,sx:1+.04*t,sy:1-.42*t};
 case 'grub-fall':return {x:0,y:2*t,rotation:0,sx:1-.13*t,sy:1-.56*t};
 default:return null;
 }
}
function paintEarlyDeathTrace(g,style,t,ease,seed){
 // Quiet dust/cloth/mote effects; stop after animation and never cover another tile.
 if(t>=1||t<0)return;
 const palette={'rat-fall':'#978477','canine-fall':'#b59a76','goblin-fall':'#b19a77','mire-fall':'#8fa86d','grub-fall':'#9aaf80'};
 const color=palette[style];if(!color)return;
 const count=style==='mire-fall'?5:style==='grub-fall'?4:3;
 g.save();g.globalAlpha=(1-ease)*.65;g.fillStyle=color;
 for(let i=0;i<count;i++){const angle=i*2.399+seed*.7;
  const x=Math.round(Math.cos(angle)*(3+ease*8));
  const y=Math.round(Math.sin(angle)*ease*3-(style==='mire-fall'?ease*10:Math.sin(t*Math.PI)*4));
  g.fillRect(x,y,i%2+1,2);
 }
 g.restore();
}
function deathStyle(e){
 const s=enemySprite(e);
 return e.hostileCrawler?'crawler':!e.boss&&earlyCreatureDeathStyles[s]?earlyCreatureDeathStyles[s]:/drone|golem|automaton/.test(s)?'machine':/skeleton|bone/.test(s)?'bones':/wraith|ghost|specter|phantom/.test(s)?'spirit':/grub|slime|ooze/.test(s)?'ooze':/spider|beetle|scorpion|crab|mite/.test(s)?'shell':/bat|moth/.test(s)?'winged':/rat|llama|dingo|hound|jackal|toad|salamander|stalker|eel/.test(s)?'beast':'fallen';
}
function drawCorpseSprite(e,style,ease){
 const art=style==='crawler'&&e.profile?crawlerPose('side',0,e.profile,e.profile.gear||{}):customEnemy(e,0)||nativeFloorEnemy(e,0);
 const {w,h}=creatureRenderSize(e);
 const dir=e.x%2?1:-1;
 ctx.save();
 const early=earlyCreatureDeathPose(style,ease,dir);
 if(early){ctx.translate(early.x,early.y);ctx.rotate(early.rotation);ctx.scale(early.sx,early.sy)}
 else if(style==='winged'){ctx.translate(0,-(1-ease)*12);ctx.scale(1+ease*.16,1-ease*.65)}
 else if(style==='shell'){ctx.translate(0,-Math.sin(ease*Math.PI)*5);ctx.rotate(dir*ease*Math.PI*.82);ctx.scale(1,1-ease*.25)}
 else if(style==='machine'){ctx.translate(0,-Math.sin(ease*Math.PI)*4);ctx.rotate(dir*ease*.95);ctx.scale(1,1-ease*.35)}
 else if(style==='spirit'){ctx.translate(0,-ease*18);ctx.scale(1-ease*.2,1+ease*.3)}
 else if(style==='ooze'){ctx.scale(1+ease*.38,1-ease*.8)}
 else if(style==='bones'){ctx.translate(0,8*ease);ctx.scale(1+ease*.12,1-ease*.65)}
 else {ctx.translate(dir*ease*6,-Math.sin(ease*Math.PI)*4);ctx.rotate(dir*ease*Math.PI*.45);ctx.scale(1,1-ease*.22)}
 ctx.translate(0,ease*h*.18);
 const light=creatureLightSample(e.x,e.y,performance.now());
 ctx.filter=creatureSpriteFilter(creatureAppearanceFilter(e,art?'none':enemyArtFilter(e)),light,ease>.65&&style!=='spirit'?'brightness(.63) saturate(.65)':'');
 if(art)ctx.drawImage(detailedCreatureArt(e,art),-w/2,-h,w,h);else spriteDraw(enemySprite(e),0,0,w,h);
 ctx.restore();
}
function creatureDeathPhase(style,age,reduced=false){
 const duration=({spirit:850,machine:900,winged:760,bones:680,ooze:820,shell:740,'rat-fall':480,'canine-fall':660,'goblin-fall':720,'mire-fall':780,'grub-fall':600})[style]||700;
 const t=reduced||!Number.isFinite(age)||age<0||age>=duration?1:Math.max(0,age/duration);
 return {t,ease:t*t*(3-2*t),duration};
}
function drawRemains(e){
 const px=e.x*TILE,py=e.y*TILE,style=deathStyle(e),age=performance.now()-(creatureDeathClocks.get(e)??-Infinity),{t,ease}=creatureDeathPhase(style,age,ambientMotion.matches);
 const color=({spirit:'#a1c9dd',ooze:'#8ba65a',bones:'#d5cdb7',machine:'#e7bd70',shell:'#bca17e',winged:'#9b8eaa'})[style]||'#a69780';
 ctx.save();ctx.translate(px+16,py+23);
 const R=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)};
 ctx.fillStyle='#0007';ctx.beginPath();ctx.ellipse(0,1,creatureRenderSize(e).w*(.26+ease*.07),3+ease*2,0,0,Math.PI*2);ctx.fill();
 if(t<1){
  ctx.save();ctx.globalAlpha=style==='spirit'||style==='bones'||style==='ooze'?1-ease:1;drawCorpseSprite(e,style,ease);ctx.restore();
  if(earlyCreatureDeathPose(style,ease))paintEarlyDeathTrace(ctx,style,t,ease,e.x);
  else {ctx.save();ctx.globalAlpha=(1-ease)*.85;
  for(let i=0;i<7;i++){const a=i*2.399+e.x*.7,r=ease*(8+i%3*4);R(Math.cos(a)*r,Math.sin(a)*r*.45-(style==='spirit'?ease*15:Math.sin(t*Math.PI)*(3+i%3*2)),2+i%2,2,color)}
  ctx.restore();}
 }
 if(t>=1&&!['bones','spirit','ooze'].includes(style)){
  ctx.save();ctx.globalAlpha=.92;drawCorpseSprite(e,style,1);ctx.restore();
  if(style==='machine'){R(-8,2,4,2,'#66513b');R(8,0,3,2,'#806548')}
 }else if(['bones','spirit','ooze'].includes(style)){
  ctx.save();ctx.globalAlpha=ease*(style==='spirit'?.45:.8);
  if(style==='bones'){for(let i=0;i<6;i++){const a=i*2.4,d=3+ease*(3+i%4);R(Math.cos(a)*d-2,Math.sin(a)*d-2,5,2,'#bfc3b6')}R(-3,-7,6,5,'#d4d3c4');R(-2,-5,1,1,'#353237');R(1,-5,1,1,'#353237')}
  else if(style==='spirit'){for(let i=0;i<7;i++){const a=i*2.4;R(Math.cos(a)*(4+ease*8),Math.sin(a)*4-(1-ease)*12,3,3,'#a0b9d1')}R(-5,0,10,2,'#53647a')}
  else {R(-10,-2,20,5,'#536d45');R(-7,-4,13,3,'#83a25e');R(-2,-3,4,2,'#aab982')}
  ctx.restore();
 }
 ctx.restore();
}

function spriteDraw(name,x,y,w,h){const im=sprites[name];if(!im||!im.complete||!im.naturalWidth)return false;ctx.drawImage(im,x-w/2,y-h+TILE*.18,w,h);return true}
// Original HD pixel-art walking poses: 96x128 native, 24x32 logical world footprint.
// Source crop coordinates retain the old 48x64 logical art grid for animation compatibility.
function drawCrawlerSlice(g,art,sx,sy,sw,sh,dx,dy,dw,dh){
 const rx=art.width/48,ry=art.height/64;
 g.drawImage(art,sx*rx,sy*ry,sw*rx,sh*ry,dx,dy,dw,dh);
}
const walkArt=new Map();
const signatureLooks={'oathkeeper-guard':'oathkeeper','wayfarer-coat':'wayfarer','contract-breaker':'contractblade','mercy-lantern':'mercylight'};
function equipmentLook(item){return signatureLooks[item.id.replace(/-\d+$/,'')]||item.look||({weapon:'knife',armor:'steel',charm:'bell'})[item.slot]}
function gearLook(){
  const look={};
  if(state?.chapter==='surface'||state?.chapter==='create')return look;
  for(const slot of ['weapon','armor','charm']){
    const id=state?.equipment?.[slot];if(!id)continue;
    const item=state.inventory.find(i=>i.id===id);
    if(item)look[slot]=equipmentLook(item);
  }
  return look;
}
const woundNames={bleed:'Bleeding',fracture:'Broken arm',poison:'Poisoned',sick:'Sick'};
function conditionText(){return Object.keys(woundNames).filter(k=>state.wounds?.[k]).map(k=>woundNames[k]).join(' · ')}
function registerHit(enemy,hit,guard=false,venom=false){
  if(guard)return;
  const w=state.wounds??={};
  if(state.hp<=state.maxHp*.55&&hit>=2)w.bleed=true;
  if(state.hp<=state.maxHp*.3&&hit>=Math.max(4,state.maxHp*.06))w.fracture=true;
  if(venom&&hit>0)w.poison=true;
  if(hit>0&&enemy.sprite==='sewer-rat'&&Math.random()<.12)w.sick=true;
}
function tonicHealing(){return Math.max(35,Math.ceil(state.maxHp*.30))}
function restoreHealth(amount){
  state.hp=Math.min(state.maxHp,state.hp+amount);state.wounds={};
  if(bossFight)bossFight.poison=0;
}
const MINOR_HEAL_COOLDOWN=180000;
function minorHealRemaining(s,now=Date.now()){
 const until=Number.isFinite(s?.minorHealUntil)?s.minorHealUntil:0;
 return Math.max(0,Math.min(MINOR_HEAL_COOLDOWN,until-now));
}
function minorHealEligible(s,now=Date.now()){
 return !!s&&s.chapter==='mine'&&s.guildTrained===true&&!s.dead&&!s.campaignWon&&s.hp>0&&minorHealRemaining(s,now)===0&&(s.hp<s.maxHp||!!s.wounds?.bleed);
}
function applyMinorHeal(s,now=Date.now()){
 if(!minorHealEligible(s,now))return null;
 const heal=Math.max(0,Math.min(s.maxHp-s.hp,Math.ceil(s.maxHp*.1)));
 const cleared=!!s.wounds?.bleed;s.hp+=heal;
 if(cleared){s.wounds={...s.wounds};delete s.wounds.bleed}
 s.minorHealUntil=now+MINOR_HEAL_COOLDOWN;
 return {heal,cleared};
}
function minorHealFeedback(result){return 'Minor heal · +'+result.heal+' HP'+(result.cleared?' · Bleeding cleared':'')}
function minorHealLabel(){
 const seconds=Math.ceil(minorHealRemaining(state)/1000);
 return seconds?'Minor heal · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'Minor heal';
}
function fieldMinorHealBlocked(){
 return fieldActionBlocked()||!!(partyGuest()&&partyEncounter?.roundId);
}
function castFieldMinorHeal(){
 if(fieldMinorHealBlocked())return;
 const before={hp:state.hp,wounds:state.wounds,minorHealUntil:state.minorHealUntil};
 const result=applyMinorHeal(state);if(!result)return;
 try{writeCampaign()}catch{Object.assign(state,before);notify('Save failed. Minor heal not cast.');return}
 render();updateMinorHealControls();notify(minorHealFeedback(result));
 window.dungeonActionEffect?.('heal');
}
function updateMinorHealControls(){
 const field=$('#minorHealField'),battle=$('[data-boss="minorheal"]');
 if(field){
  field.hidden=state.chapter!=='mine'||personalMenusLocked()||state.dead||state.campaignWon;
  field.disabled=!minorHealEligible(state)||fieldMinorHealBlocked();
  const label=minorHealLabel();if(field.textContent!==label)field.textContent=label;
 }
 if(battle){
  const label=minorHealLabel(),span=battle.querySelector('span');
  if(span&&span.textContent!==label)span.textContent=label;
  battle.disabled=!minorHealEligible(state)||strengthAfter(bossFight?.strength,'minorheal')===null||animatingTurn||!!bossFight?.hostChoice||!!window.DCKNet?.recovering;
 }
}
function canMend(){return state.floor>=4&&state.specialization==='Arcanist'}
function mend(){
  if(!canMend()||state.mp<8)return false;
  if(state.hp===state.maxHp&&!conditionText())return false;
  state.mp-=8;restoreHealth(30+(state.spellBonus||0));return true;
}
const woundedArt=new WeakMap();
function crawlerPose(dir,frame,character=state?.character,look=gearLook(),motion='walk'){
  const base=baseCrawlerPose(dir,frame,character,look,motion);
  if(character!==state?.character||!character)return base;
  const w=state.wounds||{},low=state.hp<=state.maxHp*.3;
  const key=[low,w.bleed,w.fracture,w.poison,w.sick].join('/');
  if(!low&&!w.bleed&&!w.fracture&&!w.poison&&!w.sick)return base;
  const cached=woundedArt.get(base);if(cached?.key===key)return cached.img;
  const img=document.createElement('canvas');img.width=base.width;img.height=base.height;
  const g=img.getContext('2d');g.drawImage(base,0,low?base.height/32:0);g.scale(base.width/24,base.height/32);
  const mark=(x,y,a,b,color)=>{g.fillStyle=color;g.fillRect(x,y,a,b)};
  if(low){mark(10,19,3,2,'#514447');mark(13,26,2,2,'#8b725c')}
  if(w.sick){mark(10,10,5,2,'#aba575');mark(15,10,1,2,'#ede2af')}
  if(w.bleed){mark(8,15,3,2,'#953e3c');mark(9,17,1,3,'#a74741');mark(13,22,2,2,'#833c3b')}
  if(w.fracture){mark(15,15,2,7,'#ad865a');mark(14,17,4,1,'#f3e5c5');mark(14,20,4,1,'#ded4ba')}
  if(w.poison){mark(4,10,2,2,'#9ac369');mark(18,4,2,2,'#c2dd80');mark(3,7,1,1,'#d3dfb0')}
  woundedArt.set(base,{key,img});return img;
}
function carriedWeaponArt(g,kind,x,stride,side){
 const hammer=kind==='hammer',contract=kind==='contractblade';
 const swingX=Math.round(stride*(hammer?.5:1)*2)/2,swingY=Math.round(stride*(hammer?.5:1.5)*2)/2;
 const R=(a,b,w,h,color)=>{g.fillStyle=color;g.fillRect(x+a,b,w,h)};
 const P=(points,color)=>{g.fillStyle=color;g.beginPath();points.forEach(([a,b],i)=>i?g.lineTo(x+a,b):g.moveTo(x+a,b));g.closePath();g.fill()};
 g.save();g.translate(side?swingX:0,swingY);
 if(kind==='bow'){
  P([[-1,6],[3,8],[4,15],[3,22],[-1,25],[-2,24],[1,21],[2,15],[1,9],[-2,7]],'#4f382c');
  R(1,9,1,12,'#bc9158');R(1.5,10,.25,10,'#ebc48b');R(-1,8,.5,16,'#d6d0bd');R(-2,15,3,1,'#795439');R(2,14,2,.5,'#ead9b4');
 }else if(kind==='staff'){
  R(-.5,3,2,26,'#3c302a');R(0,4,1,24,'#a27a4f');R(-1,9,3,1,'#c0a777');R(-1,20,3,1,'#c0a777');
  P([[-2,2],[1,0],[4,3],[2,7],[-1,7]],'#40586b');P([[-1,3],[1,1],[3,3],[1,6]],'#9ed8d4');R(.5,2,1,2,'#e8f5d9');R(1.5,3,.5,2,'#578b99');R(.25,6,1.5,.5,'#d9be82');
 }else{
  R(-.5,17,3,8,'#332b29');R(0,18,2,6,'#835b38');for(let j=0;j<3;j++)R(0,19+j*2,2,.5,'#bd9565');
  if(hammer){P([[-3.5,11.5],[4.5,11.5],[5,13],[4.5,17],[-3.5,17],[-4,15]],'#303640');R(-3,12,7.5,4.5,'#89949c');R(-2.5,12.5,6.5,.5,'#e2ddd0');R(-3,15.5,7.5,1,'#59616a');R(-1,13.5,3,1.5,'#6b747d');R(-2.5,13.5,.5,.5,'#d2d6d2');R(3,14,.5,1.5,'#444f59')}
  else {const top=contract?6:kind==='sword'?3:11;
   P([[1,top],[2.5,top+3],[2.5,17],[-.5,17],[-.5,top+3]],contract?'#625575':'#3a4a50');
   P([[1,top+1],[2,top+3],[2,16.5],[0,16.5],[0,top+3]],contract?'#b8a7d9':'#c2d5d6');
   if(top<13)R(.5,top+3,.5,13-top,'#f3e6d5');if(contract){R(1,8,.5,5,'#e2c2f2');R(0,11,.5,.5,'#b96662');}R(-2,17,6,1.5,contract?'#b96662':'#ba9362');R(-1.5,17,5,.5,'#e4bc82');
  }
 }
 g.restore();
}
// Reuse the exploration weapon silhouettes for melee, and depict a bow in its firing orientation.
function strikeWeaponArt(g,kind,reach=0,action='attack'){
 g.save();
 if(kind==='bow'){
  // In local attack space the target is to the right; the bowstring draws left.
  const draw=Math.max(0,Math.min(1,Number.isFinite(reach)?reach:0)),pull=action==='aimedshot'?5:3;
  const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  const P=(pts,c)=>{g.fillStyle=c;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
  P([[-2,-10],[1,-10],[5,-5],[6,0],[5,5],[1,10],[-2,10],[-1,8],[3,4],[4,0],[3,-4],[-1,-8]],'#4f382c');
  P([[-1,-9],[1,-9],[4,-4],[5,0],[4,4],[1,9],[-1,9],[3,4],[4,0],[3,-4]],'#bc9158');
  const x=-2-draw*pull;
  P([[-2,-9],[-1.5,-9],[x+.5,0],[-1.5,9],[-2,9],[x,0]],'#e7dcc4');
  R(x, -.5,12+draw*pull,1,'#bd996a');P([[9,-2],[13,0],[9,2]],'#d5e2e1');R(x,-1.5,2,3,'#bfc6b8');
 }else{
  g.rotate(Math.PI/2);
  g.translate(-1,kind==='staff'?-17:-21);
  carriedWeaponArt(g,kind,0,0,false);
 }
 g.restore();
}
// Art-only locomotion: one leg bears weight while the other lifts, with a longer sprint stride.
function crawlerGait(frame,motion='walk'){
 const phase=((Math.floor(Number.isFinite(frame)?frame:0)%16)+16)%16;
 const mode=motion==='run'||motion==='jump'?motion:'walk',stride=Math.sin(phase*Math.PI/8);
 const quarter=v=>Math.round(v*4)/4||0;
 const legs=[0,1].map(i=>{const swing=i?stride:-stride;return {swing,offset:quarter((mode==='run'?4.25:3.25)*swing),lift:mode==='jump'?-1:quarter(-(mode==='run'?3.5:2.25)*Math.max(0,swing)),arm:quarter((mode==='run'?3.75:2.75)*swing)}});
 return {phase,mode,stride,legs};
}
// Keep the necklace on the near shoulder in profile. Left poses mirror the whole sprite.
function drawCrawlerCharm(g,kind,side,stride){
 const x=(side?15.5:12)+Math.round(stride*2)/2;
 const y=14+Math.round(Math.abs(stride)*2)/2;
 const r=(dx,dy,w,h,col)=>{g.fillStyle=col;g.fillRect(x+dx,y+dy,w,h)};
 const dark='#342831',gold='#d99a43',shine='#ffe39b';
 // Anchor the chain to the collar while the pendant swings.
 for(const sign of (side?[-1]:[-1,1])){
  for(let i=0;i<4;i++){
   const from=side?12.5:12+sign*2.5;
   const link=Math.round((from-x)*(4-i)/2)/2;
   r(link,12+i*.5-y,.75,.75,dark);
   r(link,12+i*.5-y,.5,.5,shine);
  }
 }
 r(-.75,-.75,1.5,1,dark);r(-.5,-.5,1,.75,gold);
 if(kind==='glass'){
  // Faceted drop with a long point.
  for(let i=0;i<5;i++){
   const w=[1,2,2,1.5,.75][i];
   r(-w,i,2*w,1,dark);
   r(.25-w,i,2*w-.5,.75,'#2682aa');
  }
  r(-1.5,1,2,2,'#63dfed');r(-1,1,.75,1.25,'#e4ffff');
  r(-.5,3,1,.75,'#87f5ff');r(.5,1.25,.5,1,'#399dc7');
 }else if(kind==='iron'){
  // Open square ward with corner rivets.
  r(-2,0,4,1.25,dark);r(-2,3,4,1.25,dark);
  r(-2,1,1.25,2,dark);r(.75,1,1.25,2,dark);
  r(-1.75,.25,3.5,.75,'#cdd9ed');r(-1.75,1,.75,2.5,'#97acc9');
  r(1,1,.75,2.5,'#71849d');r(-1.75,3.25,3.5,.5,'#94a2b9');
  for(const dx of [-1.5,1.25])r(dx,.5,.5,.5,'#ffffff');
 }else if(kind==='mercylight'){
  // Hooded lantern with a green glass chamber and brass feet.
  r(-1.25,0,2.5,5,dark);r(-2,.75,4,3.75,dark);
  r(-1,.25,2,.5,gold);r(-1.75,1,3.5,.5,shine);
  r(-1.25,1.5,2.5,2.5,'#238d76');r(-.75,1.75,1.5,2,'#7dffc3');
  r(-.5,2.25,1,1.5,'#f2ffcf');r(-1.75,4,3.5,.5,gold);
 }else{
  r(-1,0,2,4.75,dark);r(-1.75,.75,3.5,3,dark);r(-2.5,2.75,5,1.5,dark);
  r(-1.25,1,2.5,2,gold);r(-.75,.5,1.5,.75,shine);
  r(-1,1.25,.75,1.5,shine);r(.75,1.25,.5,1.5,'#985126');
  r(-2.25,3,4.5,.75,gold);r(-2,3,2.5,.5,shine);r(-.5,4,1,.5,shine);
 }
}
function baseCrawlerPose(dir,frame,character,look,motion='walk'){const gait=crawlerGait(frame,motion);frame=gait.phase;let key=['hd-v3',dir,frame,gait.mode,character?.race,character?.skin,character?.gender,character?.hair,character?.shirt,character?.shirtColor,character?.pants,character?.pantsColor,character?.shoes,character?.shoeColor,look.armor,look.weapon,look.charm].join('/');const cached=cachedArt(walkArt,key);if(cached)return cached;let c=document.createElement('canvas');c.width=96;c.height=128;let g=c.getContext('2d');g.scale(4,4);let rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)},poly=(pts,col)=>{g.fillStyle=col;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};let side=dir==='side',back=dir==='up',stride=gait.stride;
const skin=skinTones[character?.skin]||skinTones[2],woman=character?.gender==='Woman';
const hair=character?.hair&&character.hair!=='Signature'?character.hair:woman?'Ponytail':'Crop';
const dark='#40312e',light='#795441',mid='#5d4136';
const bare=character?.shirt==='None',pants=character?.pants||'Trousers',shoes=character?.shoes||'Boots';const shirt=bare?skin:(character?.shirtColor||(woman?'#685567':'#667565')),seam=bare?skin:shirt;
const sway=Math.round(stride);
const shade=(color,f)=>{const m=/^#([0-9a-f]{6})$/i.exec(color||'');if(!m)return color;const n=parseInt(m[1],16);return '#'+[n>>16,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*f))).toString(16).padStart(2,'0')).join('')};
const trousers=character?.pantsColor||'#414454', footwear=character?.shoeColor||'#53504b';
for(let leg=0;leg<2;leg++){
  const pose=gait.legs[leg],x=(side?9:7)+leg*(side?3:6)+(side?pose.offset:0),lift=pose.lift,far=side&&leg===0;
  const tone=far?.76:1,cloth=shade(trousers,tone),boot=shoes==='Barefoot'?shade(skin,tone):shade(footwear,tone);
  rect(x,19,4,9+lift,shade(skin,tone));const length=pants==='Trousers'?9:pants==='Shorts'?5:pants==='Underwear'?3:0;if(length){const h=Math.min(length,9+lift);rect(x,19,4,h,shade(cloth,.72));rect(x+1,19,3,h,cloth);if(h>4)rect(x+1,22,1,h-3,shade(cloth,1.24))}rect(x-1,27+lift,6,3,shade(boot,.7));rect(x,27+lift,4,2,boot);rect(x-1,30+lift,6,1,shoes==='Barefoot'?shade(skin,.8):'#8d8a81');if(shoes!=='Barefoot'){rect(x+.5,28+lift,3,.5,shade(boot,1.35));rect(x+1,29+lift,2,.5,shade(boot,.78));}if(length>5){rect(x+2,23+lift*.5,1.5,.5,shade(cloth,.76));rect(x+2.5,24+lift*.5,.5,2,shade(cloth,1.12));}
}
if(woman){
  poly([[8,11],[15,11],[17,14],[15,17],[17,22],[7,22],[9,17],[7,14]],shirt);
  rect(9,12,2,4,seam);rect(10,11,4,2,skin);rect(8,20,8,1,'#453e49');
}else{poly([[8,11],[16,11],[17.5,13],[16.5,20],[15.5,22],[8.5,22],[7,20],[6.5,13]],shade(shirt,.72));poly([[8.5,11.5],[15.5,11.5],[16.5,13],[15.5,20],[8.5,20],[7.5,13]],shirt);if(!bare){rect(8.5,13,1,6,shade(shirt,1.14));rect(9,20,6,1,shade(shirt,.8));}}
for(let arm=0;arm<2;arm++){
  const pose=gait.legs[arm],swing=pose.swing,x=(arm?(woman?15:16):(woman?6:5))+(side?-pose.arm:0),y=12+Math.round(swing)-(gait.mode==='jump'?1:0),tone=side&&!arm?.78:1;
  poly([[x+.5,y],[x+2.5,y],[x+3,y+2],[x+2.5,y+7.5],[x+1,y+8],[x,y+6]],shade(skin,.72*tone));rect(x+.5,y+1,2,5.5,shade(skin,tone));rect(x+1,y+6.5,1.5,1,shade(skin,1.12*tone));if(!bare&&character?.shirt!=='Tank top'){const h=character?.shirt==='Long sleeve'?7:4;rect(x,y,3,h,shade(shirt,.72*tone));rect(x+1,y,2,h,shade(shirt,tone))}
}
if(!bare){rect(7,12,1,7,shade(shirt,.65));rect(16,12,1,7,shade(shirt,.72));rect(9,12,5,1,shade(shirt,1.24));rect(9,17,2,1,shade(shirt,.77));rect(14,19,2,1,shade(shirt,.75));if(character?.shirt==='Jacket'){rect(11,13,2,7,shade(shirt,.58));rect(9,14,1,4,shade(shirt,1.25));rect(14,17,2,1,shade(shirt,.55))}}
poly([[10,3],[15,3],[16,4.5],[16,8],[14.5,10],[10.5,10],[9,8],[9,4.5]],shade(skin,.76));poly([[10,4],[14.5,4],[15.5,5],[15,8],[13.5,9.5],[11,9.5],[10,8]],skin);rect(10.5,4.5,3,.5,shade(skin,1.14));if(!back){rect(10.5,7.5,1.5,.5,shade(skin,1.08));rect(13.5,7.5,1,.5,shade(skin,.85));}if(!back)rect(side?15:12,8,1,1,shade(skin,.7));rect(woman?10:9,10,woman?5:7,1,shade(skin,.82));
if(!back){rect(side?15:14,6,1,1,'#312c2a');if(!side)rect(10,6,1,1,'#312c2a')}
if(hair!=='Shaved'){
  rect(8,3,9,3,dark);rect(9,2,7,2,mid);rect(10,2,4,1,light);
  if(back)rect(9,5,7,5,dark);else rect(8,5,2,3,dark);
  if(hair==='Pixie'){
    rect(10,1,6,2,mid);rect(13,4,4,2,mid);rect(14,5,2,2,dark);rect(7,5,2,4,mid);
  }else if(hair==='Bob'){
    rect(7,4,3,8,dark);rect(8,4,1,6,light);if(!side)rect(15,4,3,8,mid);
    if(back){rect(9,5,7,7,mid);rect(10,5,1,5,light)}else rect(9,4,5,2,mid);
  }else if(hair==='Curls'){
    for(const [x,y] of [[7,4],[8,2],[11,1],[14,2],[16,3],[7,7],[16,6]]){rect(x,y,3,3,dark);rect(x,y,2,1,light)}
    if(back){rect(8,7,9,3,mid);rect(10,10,5,1,dark)}
  }else if(hair==='Ponytail'){
    const x=back?12:side?6:7;
    rect(x-1,5,4,4,mid);rect(x-1,6,3,1,'#b99b64');rect(x-2,8,4,5,dark);rect(x-2+sway,12,3,4,mid);rect(x-3+sway,15,3,2,dark);
  }else if(hair==='Braid'){
    const x=back?12:side?6:8;
    for(let j=0;j<5;j++){const bx=x+(j%2)+(j>2?sway:0);rect(bx-1,7+j*2,3,3,dark);rect(bx,7+j*2,2,1,light)}
    rect(x+sway,17,3,1,'#b59c6b');rect(x+sway,18,2,2,mid);
  }
}
if(pants==='Pixelated nude'){for(let j=0;j<3;j++)for(let i=0;i<5;i++)rect(7+i*2,19+j,2,1,(i+j)%2?'#796f69':'#b1a49a')}if(bare&&woman){rect(8,13,8,4,'#9b8f85');for(let i=0;i<4;i++)rect(8+i*2,14,1,2,'#b9aaa0')}if(look.armor){
 const armor=look.armor,coat=armor==='coat'||armor==='wayfarer',mail=armor==='mail',oath=armor==='oathkeeper';
 const pal=armor==='wayfarer'?['#263e38','#52766a','#86a294','#c3ac77']:coat?['#594326','#ac843c','#edc678','#e0bb70']:mail?['#293b50','#55779c','#9ab5cb','#bac9ce']:oath?['#303c4e','#687f93','#c2d2d9','#e7c473']:['#343c45','#687781','#b1c8da','#a4a59a'];
 const [shadow,base,edge,trim]=pal;
 const hem=coat?Math.round(stride*2)/2:0;
 poly([[6,12],[9,11.5],[15,11.5],[18,12],[17+hem,coat?23:20],[7+hem,coat?23:20]],shadow);
 rect(7,12.5,10,coat?10:7,base);rect(7,12.5,10,1,edge);
 if(coat){poly([[7,19],[17,19],[17+hem,23],[7+hem,23]],base);rect(7.5+hem,22,9,.5,edge);rect(9,13.5,1,8,edge);rect(14,13.5,1,8,shadow);rect(11.5,13,1,9,shadow);for(let j=0;j<4;j++)rect(12.5,14+j*2,.5,.5,trim);rect(7.5,20,2.5,1.5,shadow);rect(14,20,2.5,1.5,shadow)}
 else if(mail){for(let j=0;j<5;j++)for(let k=0;k<6;k++){let x=7.5+k*1.5+(j%2)*.5,y=14+j;rect(x,y,1,.5,edge);rect(x+.5,y+.5,1,.5,shadow)}}
 else{poly([[6,12],[9,12],[10,14],[8,15],[5.5,14]],edge);poly([[15,12],[18,12],[18.5,14],[16,15],[14,14]],edge);rect(9,14,6,1,edge);rect(9,16,6,.5,shadow);rect(8,18,8,1,shadow);rect(11.5,15,1,3,trim);if(oath){rect(11,13.5,2,5,trim);rect(9.5,15.5,5,1,trim)}}
 if(back){rect(9,14,6,4,shadow);rect(10,14.5,4,2.5,base);rect(11.5,15,1,1.5,trim)}
}
if(look.weapon)carriedWeaponArt(g,look.weapon,back?5:18,stride,side);
if(look.charm&&!back)drawCrawlerCharm(g,look.charm,side,stride);
if(character?.race==='Elf'&&!back){rect(side?13:7,8,2,2,skin);rect(side?12:6,7,1,2,skin)}
if(character?.race==='Cat'||character?.race==='Dog'){rect(7,1,3,5,skin);rect(15,1,3,5,skin);rect(17,21,3,7,skin)}if(character?.race==='Mutant Crab'){rect(3,15,5,5,'#b7654c');rect(17,15,5,5,'#b7654c');rect(4,13,2,3,'#e5a17b');rect(19,13,2,3,'#e5a17b')}if(character?.race==='Wizard'){rect(5,3,14,2,'#735a99');rect(10,0,5,4,'#735a99')}if(character?.race==='Zombie'){rect(9,5,7,5,'#859c78');rect(10,6,1,1,'#e3e6ac');rect(14,6,1,1,'#e3e6ac')}if(character?.race==='Dwarf'){rect(5,14,4,3,'#b18954');rect(15,14,4,3,'#b18954');rect(10,15,4,3,'#cea668')}
// Half-unit detailing and quarter-unit accents use the HD grid while preserving world scale.
if(!bare&&!look.armor){if(back){rect(10,12,4,1,shade(shirt,.7));rect(11.5,13,.5,6,shade(shirt,.8));rect(9,18,6,.5,shade(shirt,1.16))}else if(side){rect(14,13,1,5,shade(shirt,.75));rect(9,14,1,4,shade(shirt,1.15))}rect(10,12.5,4,.5,shade(shirt,1.36));rect(10,16,.5,3,shade(shirt,.78));rect(14.5,17,.5,2.5,shade(shirt,.82));if(character?.shirt==='Jacket'){for(let i=0;i<5;i++)rect(11.5,14+i,.5,.5,'#b7ada0');rect(13,17,2,.5,shade(shirt,1.15))}}
if(!back&&!['Zombie','Wizard'].includes(character?.race)){rect(side?14.5:13.5,5.5,1.5,.5,shade(skin,.68));if(!side)rect(9.5,5.5,1.5,.5,shade(skin,.68));rect(side?15:14,6,.5,.5,'#d4c3aa');if(!side)rect(10,6,.5,.5,'#d4c3aa');rect(side?14:11.5,8.5,1.5,.5,shade(skin,.82))}
if(hair!=='Shaved'&&!['Wizard','Cat','Dog','Zombie'].includes(character?.race)){rect(10,2.5,3,.5,light);rect(12.5,3,.5,1,mid)}

 // Fine material accents: avoid clothing/skin overlays on covered or intentionally pixelated areas.
 if(!bare&&!look.armor){
  if(back){rect(9,13,.25,5,shade(shirt,1.22));rect(14.75,13,.25,5,shade(shirt,.68));rect(10,19,4,.25,shade(shirt,.64))}
  else{rect(9.25,12.75,2,.25,shade(shirt,1.48));rect(14.25,13.5,.25,2.5,shade(shirt,.62));rect(10,19.25,3,.25,shade(shirt,.7))}
 }
 if(look.armor){
  const metal=['steel','mail','oathkeeper'].includes(look.armor),edge=metal?'#c8d5d7':'#d2b081',shadow=metal?'#354650':'#544735';
  rect(8,13,.5,.25,edge);rect(15.5,13,.5,.25,edge);
  if(!back){rect(8.25,18.75,1,.25,shadow);rect(14.75,18.75,1,.25,shadow)}
  else{rect(10,15.25,.25,2,edge);rect(13.75,15.25,.25,2,shadow)}
 }
 if(!['Wizard','Cat','Dog','Zombie'].includes(character?.race)&&hair!=='Shaved'){
  rect(10.25,2.25,1.5,.25,light);rect(13.5,2.75,.75,.25,mid);
  if(back)rect(10.75,6.25,.25,2.25,light);
 }
 if(!back&&!['Zombie','Wizard'].includes(character?.race)){rect(side?14.75:13.75,6.25,.25,.25,'#f2e5d5');if(!side)rect(10.25,6.25,.25,.25,'#f2e5d5')}
 return retainArt(walkArt,key,c,160)}
function smoothPhase(p,a,b){
  const t=Math.max(0,Math.min(1,(p-a)/(b-a)));
  return t*t*(3-2*t);
}
function drawStrike(g,p,dir='side',aim=0,action='attack'){
  const gear=gearLook(),weapon=gear.weapon,heavy=weapon==='hammer',long=weapon==='contractblade',contact=crawlerStrikeTiming(weapon,action).contact;
  const wind=smoothPhase(p,0,contact-.16);
  const drive=smoothPhase(p,contact-.16,contact+.03);
  const settle=smoothPhase(p,contact+.07,1);
  const coil=wind*(1-drive),reach=drive*(1-settle);
  const body=crawlerPose(dir,0,state.character,{...gear,weapon:null});
  const skin=skinTones[state.character?.skin]||skinTones[2];
  const forward=Math.cos(aim),drop=Math.sin(aim);
  g.save();
  // Keep the back foot planted while the hips shift and the shoulder turns.
  drawCrawlerSlice(g,body,0,42,48,22,-12,-11,24,11);
  g.translate(forward*(3.5*reach-1.4*coil),-11+coil+drop*reach);
  g.rotate(forward*(.19*reach-.13*coil));
  drawCrawlerSlice(g,body,0,0,48,42,-12,-21,24,21);
  const shoulderX=3, shoulderY=-7;
  const angle=aim+(heavy?(-2.35*coil+.58*reach-.42*(1-wind)):long?(-1.9*coil+.65*reach-.3*(1-wind)):weapon?(-.65*coil+.04*reach-.15*(1-wind)):(.85*coil-.05*reach));
  const extension=heavy?5+5*reach:long?5+8*reach:weapon?4+10*reach:3+10*reach;
  const handX=shoulderX+Math.cos(angle)*extension,handY=shoulderY+Math.sin(angle)*extension;
  const elbowX=shoulderX+forward*(reach*4-coil*4),elbowY=shoulderY+5+drop*reach;
  g.lineCap='round';g.lineJoin='round';
  g.beginPath();g.moveTo(shoulderX,shoulderY);g.lineTo(elbowX,elbowY);g.strokeStyle=gear.armor?'#677980':'#667565';g.lineWidth=4;g.stroke();
  g.beginPath();g.moveTo(elbowX,elbowY);g.lineTo(handX,handY);g.strokeStyle=skin;g.lineWidth=3;g.stroke();
  if(weapon){
    const bladeAngle=angle-.65+.8*drive*(1-settle);
    if(weapon!=='bow'&&p>contact-.13&&p<contact+.16){
      const opacity=Math.sin(Math.PI*(p-contact+.13)/.29)*.65;
      g.save();g.translate(shoulderX,shoulderY);g.strokeStyle=(weapon==='contractblade'?'rgba(210,157,235,':'rgba(247,218,161,')+opacity+')';g.lineWidth=heavy?2.2:long?1.8:1.1;
      g.beginPath();g.arc(0,0,heavy?22:19,bladeAngle-(heavy?1.4:.75),bladeAngle);g.stroke();g.globalAlpha=.45;g.lineWidth=1;g.beginPath();g.arc(0,0,heavy?25:22,bladeAngle-1.1,bladeAngle-.2);g.stroke();g.restore();
    }
    g.save();g.translate(handX,handY);g.rotate(bladeAngle);
    strikeWeaponArt(g,weapon,reach,action);
    g.restore();
  }
  g.fillStyle=skin;g.fillRect(handX-1.5,handY-1.5,3,3);g.restore();
}
function crawlerStrikeTiming(weapon=gearLook().weapon,action='attack'){
 const moves={punch:[360,.32],kick:[520,.48],stomp:[600,.60],stab:[340,.30],cut:[480,.43],slash:[480,.42],thrust:[380,.34],smash:[640,.52],overhead:[760,.62],staffstrike:[460,.40],staffsweep:[550,.48]};
 const timing=moves[action];if(timing)return {duration:timing[0],contact:timing[1]};
 return weapon==='hammer'?{duration:640,contact:.52}:weapon==='contractblade'?{duration:580,contact:.46}:weapon?{duration:440,contact:.39}:{duration:360,contact:.32};
}
function playDuelStrike(stage,battle,action='attack'){
  const canvas=stage.querySelector('.strike-pose'),g=canvas.getContext('2d');
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const timing=crawlerStrikeTiming(gearLook().weapon,action),duration=timing.duration;
  return battleFrames(reduced?1:duration,p=>{
    g.clearRect(0,0,72,48);g.save();g.imageSmoothingEnabled=false;g.translate(36,47);
    if(action==='kick'||action==='stomp'){
      const phase=reduced?timing.contact:p,wind=smoothPhase(phase,0,timing.contact-.15),drive=smoothPhase(phase,timing.contact-.15,timing.contact),recover=smoothPhase(phase,timing.contact+.04,1),reach=drive*(1-recover),coil=wind*(1-drive),body=crawlerPose('side',0,state.character,{...gearLook(),weapon:null});
      const stomp=action==='stomp',lift=stomp?5*coil:2*coil;
      drawCrawlerSlice(g,body,0,0,48,42,-12,-32-lift,24,21);
      drawCrawlerSlice(g,body,0,42,24,22,-12,-11,12,11);
      g.save();g.translate(3,-11-lift);g.rotate(stomp?(-.85*coil-.18*reach):(-.65*coil-1.48*reach));drawCrawlerSlice(g,body,24,42,24,22,-3,0,12,11);g.restore();
      if(stomp&&phase>=timing.contact&&phase<timing.contact+.2){g.save();g.fillStyle='#e1b994';g.globalAlpha=(1-(phase-timing.contact)/.2)*.6;g.fillRect(1,-2,Math.round(16*reach),2);g.restore();}
    }else {const aim=({stab:0,cut:.35,slash:.5,thrust:0,smash:.65,overhead:1.05,staffstrike:.1,staffsweep:.55})[action]||0;drawStrike(g,reduced?timing.contact:p,'side',aim,action);}g.restore();
  },()=>bossFight===battle&&stage.isConnected);
}
let allyTrail=[],allyTrailFloor=0,allyTrailTiles=null;
function followerTrailPose(trail,index,leader,progress,walkable){
 const from=trail[index];if(!from||!walkable(from.x,from.y))return null;
 const to=index===0?leader:trail[index-1];
 const p=Math.min(1,Math.max(0,progress));
 if(!to||Math.abs(to.x-from.x)+Math.abs(to.y-from.y)!==1||!walkable(to.x,to.y))return {...from,dir:'down',left:false,walking:false,progress:0};
 const dx=to.x-from.x,dy=to.y-from.y;
 return {x:from.x+dx*p,y:from.y+dy*p,dir:dy<0?'up':dy>0?'down':'side',left:dx<0,walking:p>0&&p<1,progress:p};
}
function movementVector(jx,jy,pressed,stickHeld=false){
 // A held thumbstick owns both axes, including its neutral dead zone.
 if(stickHeld||jx||jy)return Math.abs(jx)>=Math.abs(jy)?[Math.sign(jx),0]:[0,Math.sign(jy)];
 const x=(pressed.d||pressed.arrowright?1:0)-(pressed.a||pressed.arrowleft?1:0);
 const y=(pressed.s||pressed.arrowdown?1:0)-(pressed.w||pressed.arrowup?1:0);
 return y?[0,y]:[x,0];
}

function reverseWalkStep(m,dx,dy,now){
 if(!m||Math.abs(dx)+Math.abs(dy)!==1||dx!==m.x-m.nx||dy!==m.y-m.ny||m.duration<=0)return false;
 const p=Math.min(1,Math.max(0,(now-m.start)/m.duration));
 [m.x,m.nx]=[m.nx,m.x];[m.y,m.ny]=[m.ny,m.y];
 m.start=now-(1-p)*m.duration;m.returning=!m.returning;
 return true;
}
function resetFollowerTrail(){allyTrail=[];allyTrailFloor=state.floor;allyTrailTiles=tiles;petVisual=null}
function rememberAllyStep(x,y){if(allyTrailFloor!==state.floor||allyTrailTiles!==tiles)resetFollowerTrail();allyTrail.unshift({x,y});allyTrail=allyTrail.slice(0,8)}
function drawCrawlerFollowers(x,y,enqueue=null){
 if(state.hall||state.cityInterior||state.chapter!=='mine'||allyTrailFloor!==state.floor||allyTrailTiles!==tiles)return;
 const active=recruitedCrawlers().filter(a=>a.hp>0&&!allyCaptive(a)),progress=step?Math.min(1,Math.abs(x-state.x)+Math.abs(y-state.y)):0;
 const offset=state.pet&&!orphanedPet()?1:0;
 const walkable=(u,v)=>!solid(u,v)&&!sanctuaryAt(u,v);
 for(let i=0;i<active.length;i++){
  const a=active[i],p=followerTrailPose(allyTrail,i+offset,state,progress,walkable);
  if(!p||Math.hypot(p.x-x,p.y-y)>5||!fieldSight(Math.round(p.x),Math.round(p.y)))continue;
  const paint=()=>{ctx.save();ctx.translate(p.x*TILE+16,p.y*TILE+27);if(p.left)ctx.scale(-1,1);ctx.fillStyle='#0007';ctx.fillRect(-9,-2,18,3);if(companionVisualState(a.hp,a.maxHp)==='wounded')ctx.globalAlpha=.8;const frame=p.walking&&!ambientMotion.matches?Math.floor(p.progress*16)%16:0;ctx.drawImage(crawlerPose(p.dir,frame,a.profile,allyLook(a)),-12,-32+(p.walking&&!ambientMotion.matches?-Math.sin(p.progress*Math.PI):0),24,32);ctx.restore()};
  if(enqueue)enqueue(p.y+.84,paint);else paint();
 }
}
const JUMP_MS=460,JUMP_COOLDOWN_MS=720;
let jumpStarted=-Infinity;
function jumpHeight(elapsed){const p=elapsed/JUMP_MS;return p>0&&p<1?Math.sin(Math.PI*p)*12:0}
function jump(){
 const now=performance.now();
 if(now-jumpStarted<JUMP_COOLDOWN_MS||state.dead||bossFight||modalOpen()||pauseStarted!==null||window.DCKNet?.recovering||(state.chapter==='create'||state.chapter==='descent')||state.hall||state.cityInterior||state.bike?.mounted||$('#audioPanel').open||document.body.classList.contains('status-open'))return false;
 jumpStarted=now;beep(140,.08,'triangle');return true;
}
function drawHero(x,y,withFollowers=true){if(withFollowers){drawCrawlerFollowers(x,y);
  if(state.pet&&!orphanedPet()&&!state.cityInterior){const pet=petPosition(x,y);if(pet)drawAnimal(state.pet.species,pet.x,pet.y,state.pet.crawler,pet.walking,ctx,pet.facing)}}
  const now=performance.now(),px=x*TILE+16,ground=y*TILE+27;
  const p=step?Math.min(1,Math.max(0,(now-step.start)/step.duration)):0;
  const phase=step?((stepCount-1+p)*.5)%1:0;
  const running=!!step&&step.duration<=RUN_MS, mounted=state.chapter==='mine'&&!state.hall&&state.bike?.mounted&&state.bike.durability>0;
  const idleBreath=!step&&!ambientMotion.matches?Math.round(Math.sin(now/480)*.65):0;
  const airborne=mounted?0:jumpHeight(now-jumpStarted),jumpLift=ambientMotion.matches?0:airborne;
  const stair=state.chapter==='descent'&&!state.hall&&step?stairMotion(step.y,step.ny,p):null;
  const bob=step&&!ambientMotion.matches&&!mounted&&!airborne?(stair?.active?stair.lift:Math.sin(p*Math.PI)*(running?2.5:1.15)):0;
  const frame=step&&!ambientMotion.matches?(stair?.active?stair.frame:Math.round(phase*16)%16):0;

  const dir=state.facing==='up'?'up':state.facing==='down'?'down':'side';
  ctx.fillStyle='#0008';ctx.beginPath();ctx.ellipse(px,ground,9+(running?1:0)-jumpLift*.22,3-jumpLift*.1,0,0,Math.PI*2);ctx.fill();
  const land=now-jumpStarted-JUMP_MS;if(land>=0&&land<180&&!ambientMotion.matches&&!mounted){ctx.save();ctx.globalAlpha=(1-land/180)*.55;ctx.fillStyle='#a69a80';for(let i=0;i<6;i++){const d=3+land*.045+i%3;ctx.fillRect(Math.round(px+(i%2?1:-1)*d),Math.round(ground-2-i%3),2,1)}ctx.restore()}
  if(running&&!mounted&&!ambientMotion.matches&&p<.42){const dx=step.nx-step.x,dy=step.ny-step.y;ctx.save();ctx.globalAlpha=(1-p/.42)*.5;ctx.fillStyle=state.chapter==='surface'?'#a7a4a0':'#b5a68a';for(let i=0;i<3;i++)ctx.fillRect(Math.round(px-dx*(6+i*3+p*8)+(dy?i*3-3:0)),Math.round(ground-dy*(4+i*2+p*5)-i%2),2+i%2,1);ctx.restore()}
  ctx.save();ctx.translate(Math.round(px),Math.round(ground-bob-jumpLift));
  if(state.facing==='left')ctx.scale(-1,1);
  ctx.imageSmoothingEnabled=false;if(now-hurtAt<160)ctx.filter='brightness(1.35) sepia(.35)';
  if(attackCooldown>0&&now-attackStarted<480){
    drawStrike(ctx,Math.max(0,(now-attackStarted)/480),dir,dir==='up'?-Math.PI/2:dir==='down'?Math.PI/2:0);
  }else {const motion=ambientMotion.matches||mounted?'walk':jumpLift>0?'jump':running?'run':'walk';const pose=crawlerPose(dir,frame,undefined,undefined,motion);if(jumpLift>0){drawCrawlerSlice(ctx,pose,0,0,48,40,-12,-32,24,20);drawCrawlerSlice(ctx,pose,0,40,48,24,-12,-12,24,9)}else if(running&&!mounted&&!ambientMotion.matches){ctx.save();if(dir==='side')ctx.transform(1,0,-.16,1,0,0);else ctx.scale(1.03,.97);ctx.drawImage(pose,-12,-32,24,32);ctx.restore()}else if(!step&&idleBreath&&!ambientMotion.matches){drawCrawlerSlice(ctx,pose,0,40,48,24,-12,-12,24,12);drawCrawlerSlice(ctx,pose,0,0,48,40,-12,-32-idleBreath,24,20+idleBreath)}else ctx.drawImage(pose,-12,-32,24,32);}
  ctx.restore();
  if(state.chapter==='mine'&&!state.hall){drawBikeAndThought(px,ground,now)}
}

const guardianThemes={
3:{name:'Pip, Keeper of the Cage',color:'#b5a17b',floor:'#524334',detail:'Iron cage tracks and brass locks',kind:0},
6:{name:'The Brood Matriarch',color:'#a5bd84',floor:'#303c35',detail:'Silken nests and copper relay cables',kind:1},
9:{name:'The Hollow Regent',color:'#91bde0',floor:'#29394c',detail:'Broken mirrors and spectral reflections',kind:2},
12:{name:'The Cinder Inquisitor',color:'#f39b58',floor:'#482d28',detail:'Scorched tribunal tiles and embers',kind:3},
15:{name:'The Iron Magistrate',color:'#c8b0df',floor:'#393344',detail:'Judgment seals and iron chains',kind:4},
18:{name:'The Last Bellkeeper',color:'#e7ce82',floor:'#40382b',detail:'Ancient bell inscriptions and golden resonance',kind:5}
};
const arenaArt=new Map();
function pitBattleBackdrop(floor){
 const key='pit/'+floor,old=cachedArt(arenaArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=240;c.height=120;const g=c.getContext('2d'),r=rng(floor*981+23);
 const R=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 R(0,0,240,120,'#292127');for(let y=0;y<62;y+=10)for(let x=-(y%20?10:0);x<240;x+=20){R(x+1,y+1,18,8,'#44332f');R(x+1,y+1,18,1,'#624639')}
 for(let x=4;x<240;x+=13){const y=27+Math.floor(r()*12);R(x+2,y,7,8,['#a98b70','#785b4d','#b99a81'][Math.floor(r()*3)]);R(x,y+8,11,16,['#58606c','#63453e','#505548'][Math.floor(r()*3)])}
 R(0,53,240,5,'#96704b');for(let x=5;x<240;x+=24)R(x,52,4,24,'#5b4333');R(0,72,240,48,'#7a6047');R(0,76,240,2,'#b49761');R(0,112,240,2,'#b49761');
 for(let i=0;i<130;i++)R(Math.floor(r()*240),78+Math.floor(r()*42),2,1,'#4a382b44');
 for(const x of [14,226]){R(x-3,19,6,30,'#332927');R(x-5,16,10,10,'#e87936');R(x-2,12,4,12,'#ffd080')}
 g.textAlign='center';g.font='bold 9px monospace';g.fillStyle='#ebc994';g.fillText('THE IRON PIT',120,15);arenaArt.set(key,c);return c;
}
function guardianArenaArchitecture(g,kind,accent){
 const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const P=(pts,c)=>{g.fillStyle=c;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(x,y,a,b,c)=>{g.strokeStyle=c;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()};
 const dark='#171820';
 if(kind===0){ // industrial prison: gantry and suspended chains
  R(0,0,240,12,dark);R(0,9,240,3,'#76644b');
  for(let x=12;x<240;x+=24){P([[x,12],[x+12,12],[x+6,23]],'#544638');for(let y=15;y<48;y+=6){R(x+4,y,4,5,dark);R(x+5,y+1,2,3,accent)}}
  for(let y=76;y<120;y+=9){R(0,y,22,2,'#716047');R(218,y,22,2,'#716047')}
 }else if(kind===1){ // organic hatchery: ribbed cavern and clustered eggs
  for(let x=0;x<240;x+=30){P([[x,0],[x+26,0],[x+18,13],[x+12,31],[x+8,13]],'#24352e');L(x+8,2,x+12,27,'#60745b')}
  for(const side of [0,1])for(let i=0;i<6;i++){const x=side?214-i*4:8+i*4,y=82+(i%3)*7;P([[x,y],[x+4,y-6],[x+8,y],[x+6,y+5],[x+2,y+5]],'#53664b');R(x+3,y-2,2,3,accent)}
 }else if(kind===2){ // shattered palace: vaulted glass and scattered shards
  for(let x=0;x<240;x+=60){P([[x,0],[x+60,0],[x+30,27]],'#192839');L(x,0,x+30,27,'#57778f');L(x+60,0,x+30,27,'#57778f')}
  for(let i=0;i<10;i++){const x=i<5?8+i*9:190+(i-5)*9,y=92+i%3*6;P([[x,y],[x+7,y-8],[x+5,y+2]],i%2?'#769bb3':'#3c566e')}
 }else if(kind===3){ // furnace cathedral: chimney arches and slag channels
  for(const x of [0,192]){P([[x,0],[x+48,0],[x+42,12],[x+8,12]],'#25191c');for(let j=0;j<4;j++)R(x+5+j*10,3,3,6,'#b85d36')}
  for(const x of [3,217]){P([[x,73],[x+12,73],[x+20,120],[x,120]],'#6d3026');L(x+6,74,x+12,119,'#ed793a')}
 }else if(kind===4){ // tribunal: monumental columns and stepped dais
  for(const x of [4,66,164,226]){R(x,0,9,68,'#252330');R(x+2,4,2,57,'#8a789d');R(x-2,0,13,4,accent)}
  for(let i=0;i<3;i++){R(76-i*7,65+i*3,88+i*14,3,'#272330');R(78-i*7,65+i*3,84+i*14,1,'#776587')}
 }else if(kind===5){ // ancient bell tower: tall ribs and concentric stonework
  for(let x=0;x<240;x+=48){P([[x,0],[x+48,0],[x+24,16]],'#332d22');L(x,0,x+24,16,'#8c794a');L(x+48,0,x+24,16,'#8c794a')}
  for(let i=0;i<4;i++){g.strokeStyle=i%2?'#77643f':'#51462e';g.beginPath();g.ellipse(120,101,68+i*15,8+i*3,0,0,Math.PI*2);g.stroke()}
 }
}
function guardianArenaScenery(g,kind,accent){
 const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const P=(pts,c)=>{g.fillStyle=c;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(x,y,a,b,c)=>{g.strokeStyle=c;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()};
 if(kind===0){
  for(const x of [25,174]){R(x,14,42,49,'#222025');R(x+2,16,38,45,'#493d31');for(let j=0;j<5;j++){R(x+4+j*7,17,2,43,'#927d55');R(x+5+j*7,17,1,43,accent)}R(x,33,42,3,'#c1a477');R(x+17,36,8,9,'#332923');R(x+19,38,4,5,accent)}
  for(const x of [97,143]){R(x,70,3,44,'#241e20');R(x+1,70,1,44,accent)}for(let y=76;y<114;y+=8)R(97,y,49,2,'#5d4c39');
 }else if(kind===1){
  for(const x of [21,179]){for(let j=0;j<4;j++){const a=x+j*10;P([[a,55],[a+3,40-j%2*5],[a+9,40-j%2*5],[a+12,55],[a+8,66],[a+3,66]],'#34473b');R(a+4,46-j%2*5,3,11,'#8b9e73')}for(let j=0;j<3;j++)L(x,4,x+34,20+j*13,'#9fae8a')}
  for(let i=0;i<7;i++){const x=78+i*13;L(x,0,120,45,'#768a73');L(x,0,x+3,17,accent)}
  P([[76,80],[92,73],[143,73],[163,80],[150,92],[91,92]],'#293b34');for(let i=0;i<8;i++)R(87+i*9,80+i%2*4,4,2,'#74845d');
 }else if(kind===2){
  for(const x of [19,94,169]){P([[x,62],[x,22],[x+24,5],[x+48,22],[x+48,62]],'#182a3b');P([[x+4,59],[x+4,24],[x+24,10],[x+44,24],[x+44,59]],'#435e75');L(x+6,49,x+36,19,'#d1e9ed');L(x+17,31,x+31,44,'#1c2b3c');L(x+31,44,x+24,59,'#1c2b3c');R(x,61,48,3,accent)}
  P([[100,73],[140,73],[168,108],[72,108]],'#33485b');L(100,73,72,108,accent);L(140,73,168,108,accent);L(120,74,120,107,'#7195b0');
 }else if(kind===3){
  for(const x of [19,181]){R(x,12,40,55,'#2d1b1d');R(x+4,16,32,43,'#703c2a');for(let i=0;i<5;i++){const a=x+5+i*6;P([[a,55],[a+2,31+i%2*9],[a+5,42],[a+7,23+i%3*7],[a+9,55]],'#c25a32');R(a+3,49,3,6,'#ffc16f')}R(x,59,40,6,'#20191a')}
  for(const x of [85,151]){P([[x,71],[x+4,71],[x+10,114],[x+3,114]],'#bd5735');L(x+3,72,x+7,113,'#eb9a4f')}
  R(102,11,36,38,'#342326');R(106,15,28,30,'#7a4636');P([[120,19],[130,36],[110,36]],accent);
 }else if(kind===4){
  for(const x of [20,180]){R(x,12,39,54,'#201e2a');R(x+3,16,33,46,'#51465b');R(x+5,18,29,3,accent);for(let y=24;y<57;y+=8){R(x+8,y,23,4,'#302b39');R(x+9,y,21,1,accent)}}
  R(91,6,58,53,'#282534');R(96,10,48,45,'#5e5268');R(118,17,4,29,accent);R(104,24,32,3,accent);for(const x of [104,136]){L(x,27,x-9,42,accent);L(x,27,x+9,42,accent);R(x-10,42,20,3,accent)}
  for(let i=0;i<4;i++){const y=78+i*8;R(103-i*5,y,34+i*10,2,accent)}
 }else if(kind===5){
  for(const x of [19,89,159]){R(x+25,0,3,18,'#a08e58');P([[x+13,18],[x+39,18],[x+45,43],[x+53,52],[x,52],[x+8,43]],'#3c372b');P([[x+16,21],[x+36,21],[x+42,43],[x+48,49],[x+5,49],[x+11,43]],'#9e8851');R(x+14,24,4,20,'#d9c37c');R(x+6,47,41,3,accent);R(x+24,52,6,7,accent)}
  for(let i=0;i<4;i++){g.strokeStyle=accent;g.beginPath();g.ellipse(120,91,15+i*15,3+i*4,0,0,Math.PI*2);g.stroke()}
 }
 // Soft, cached accent lighting stays behind combatants.
 for(const x of [36,204]){const glow=g.createRadialGradient(x,43,0,x,43,42);glow.addColorStop(0,accent+'28');glow.addColorStop(1,accent+'00');g.fillStyle=glow;g.fillRect(x-36,1,72,84)}
}
function fieldBattleMotif(g,kind,accent,pal){
 const R=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 const L=(x,y,a,b,color)=>{g.strokeStyle=color;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()};
 const dark=pal[2],mid=pal[0],light=pal[1];
 // Floor identity is visible in the background without obscuring fighter silhouettes.
 switch(kind){
 case 'brick':for(const x of [42,154]){R(x,24,37,39,dark);R(x+5,20,27,5,light);R(x+5,26,27,35,'#131b22');for(let i=0;i<4;i++)R(x+5+i*8,27,2,33,mid)}break;
 case 'water':R(0,57,240,11,dark);R(0,64,240,3,accent);for(const x of [31,119,207]){R(x,40,21,24,light);R(x+3,43,15,18,dark);for(let i=0;i<4;i++)R(x+4+i*4,44,1,16,accent)}break;
 case 'rail':for(const x of [23,156]){R(x,40,62,4,accent);R(x,53,62,4,accent);for(let i=0;i<6;i++)R(x+i*11,36,3,25,dark)}L(100,70,24,119,light);L(124,70,115,119,light);break;
 case 'circuit':for(const x of [39,150]){R(x,21,48,36,dark);R(x+3,24,42,30,mid);for(let i=0;i<5;i++){L(x+6+i*8,29,x+6+i*8,47,accent);R(x+4+i*8,35,4,3,i%2?light:accent)}}break;
 case 'archive':for(const x of [28,160]){R(x,16,52,49,dark);for(let j=0;j<3;j++){R(x+3,30+j*15,46,2,accent);for(let i=0;i<9;i++)R(x+5+i*5,20+j*15,3,10,i%3?light:accent)}}break;
 case 'copper':for(const x of [34,164]){R(x,0,8,55,accent);R(x+8,47,32,8,accent);R(x+38,47,8,20,light);R(x+2,0,2,47,light);R(x+10,49,27,2,dark)}break;
 case 'lock':for(const x of [31,164]){R(x,14,48,53,dark);R(x+4,18,40,45,mid);for(let i=0;i<5;i++)R(x+7+i*8,22,3,37,light);R(x+20,36,10,10,accent);R(x+23,39,4,4,dark)}break;
 case 'plank':for(const x of [29,152]){R(x,17,57,48,dark);for(let i=0;i<7;i++){R(x+3+i*7,20,6,42,light);R(x+4+i*7,23,1,34,mid)}L(x+3,59,x+53,21,accent)}break;
 case 'mirror':for(const x of [36,159]){R(x,12,43,53,accent);R(x+3,15,37,47,'#293b4d');L(x+7,47,x+32,22,accent);L(x+12,51,x+33,30,light)}break;
 case 'furnace':for(const x of [35,159]){R(x,30,44,38,dark);R(x+4,34,36,30,'#713c2e');for(let i=0;i<5;i++)R(x+7+i*6,36,3,26,accent);R(x+6,62,32,3,'#f6c189')}break;
 case 'platform':R(0,54,240,4,accent);for(let x=26;x<218;x+=39){R(x,25,28,18,dark);R(x+3,29,22,3,light);R(x+3,36,11,2,accent)}break;
 case 'ash':for(const x of [37,167]){R(x,12,35,54,dark);R(x+3,15,29,48,mid);for(let i=0;i<5;i++)R(x+6+i*5,26+i%2*4,2,20,accent)}break;
 case 'salt':for(const x of [24,174])for(let i=0;i<6;i++){let y=66-(i%3+1)*8;R(x+i*6,y,4,66-y,accent);R(x+i*6+1,y+2,2,64-y,light)}break;
 case 'watch':for(const x of [30,162]){R(x,14,47,50,dark);R(x+4,18,39,35,light);R(x+8,22,31,26,mid);for(let i=0;i<3;i++)R(x+12+i*8,23,2,22,accent)}break;
 case 'tribunal':for(const x of [35,163]){R(x,13,40,53,dark);R(x+4,17,32,40,accent);R(x+8,21,24,32,mid);R(x+16,26,8,22,light)}break;
 case 'channel':R(0,54,240,13,dark);R(0,59,240,3,accent);for(const x of [26,179]){R(x,19,35,37,light);R(x+3,22,29,31,dark);R(x+16,25,3,25,accent);R(x+7,36,21,3,accent)}break;
 case 'crypt':for(const x of [34,158]){R(x,22,45,44,dark);R(x+5,26,35,35,light);R(x+10,30,25,26,mid);R(x+20,34,5,17,accent);R(x+15,39,15,4,accent)}break;
 case 'bell':for(const x of [37,168]){R(x,5,28,6,accent);R(x+12,11,4,13,light);R(x+6,24,16,20,accent);R(x+2,44,24,4,light);R(x+11,48,6,6,accent)}break;
 default:R(20,50,200,2,light);
 }
}
function battleBackdrop(floor,boss=false){
 const key=floor+'/'+boss,old=cachedArt(arenaArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=240;c.height=120;const g=c.getContext('2d'),pal=terrainPalettes[floor-1]||terrainPalettes[0],theme=boss?guardianThemes[floor]:null,accent=theme?.color||floorArchitecture[floor-1]?.[1]||'#b4a58c',r=rng(floor*491+17);
 const R=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 const L=(x,y,a,b,col)=>{g.strokeStyle=col;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()};
 R(0,0,240,120,pal[2]);for(let y=0;y<70;y+=12)for(let x=-(y%24?12:0);x<240;x+=24){R(x+1,y+1,22,10,pal[0]);R(x+1,y+1,22,1,pal[1])}
 R(0,70,240,50,theme?.floor||pal[0]);for(let x=-120;x<360;x+=32)L(120+(x-120)*.3,70,x,120,pal[2]);for(const y of [71,79,91,107])L(0,y,240,y,pal[2]);
 for(let x=12;x<240;x+=54){R(x,8,9,60,pal[2]);R(x+1,8,2,60,pal[1]);R(x-2,64,13,6,pal[2])}
 for(let i=0;i<45;i++)R(Math.floor(r()*240),72+Math.floor(r()*48),2,1,'#ffffff12');
 if(theme){
 switch(theme.kind){
 case 0:for(let x=82;x<160;x+=9){R(x,13,3,50,accent);R(x+1,13,1,50,pal[2])}R(79,10,82,4,accent);R(79,63,82,4,accent);break;
 case 1:for(let x=0;x<240;x+=40){L(x,0,x+28,38,accent);L(x+40,0,x+28,38,accent);L(x+28,38,x+10,62,accent)}for(let x=20;x<240;x+=53){R(x,60,9,13,pal[1]);R(x+2,57,5,3,accent)}break;
 case 2:for(let x=40;x<220;x+=58){R(x,10,28,48,accent);R(x+2,12,24,44,'#34455a');L(x+2,40,x+23,17,'#d3e6f4');L(x+4,48,x+17,34,accent)}break;
 case 3:for(let x=18;x<240;x+=50){R(x,55,16,12,'#24191b');R(x+3,48,9,12,'#d56a3c');R(x+6,45,4,11,accent)}break;
 case 4:for(let x=26;x<240;x+=45){for(let y=0;y<62;y+=8){R(x,y,5,6,accent);R(x+1,y+1,3,4,pal[2])}}break;
 case 5:for(let x=36;x<240;x+=84){R(x+8,10,20,4,accent);R(x+5,14,26,29,pal[1]);R(x,43,36,5,accent);R(x+14,48,8,5,accent)}break;
 }
 }
 if(theme){

  // Each guardian has a distinct architectural silhouette behind its existing props.
  guardianArenaArchitecture(g,theme.kind,accent);
  guardianArenaScenery(g,theme.kind,accent);
  // Low-resolution, cached arena framing; keep the combatant silhouettes readable.
  for(const x of [3,222]){R(x,0,15,70,'#11151b');R(x+2,4,11,61,pal[0]);R(x+2,4,2,61,pal[1]);R(x-2,65,19,6,pal[2]);R(x,1,15,3,accent)}
  const sigil=(x,y)=>{R(x-9,y,18,2,pal[2]);R(x-6,y+2,12,2,accent);R(x-3,y+4,6,2,pal[2])};
  for(const x of [43,197])sigil(x,83);
  if(theme.kind===0){for(const x of [45,185]){R(x,48,10,12,pal[2]);R(x+2,50,6,7,accent);R(x+4,52,2,4,pal[2])}}
  if(theme.kind===1){for(const x of [25,205]){L(x,15,x+10,33,accent);L(x+10,33,x+20,15,accent);L(x+10,33,x+10,54,pal[1])}}
  if(theme.kind===2){for(const x of [29,202]){L(x,77,x+7,86,accent);L(x+7,86,x+2,91,pal[1]);R(x+8,89,3,1,accent)}}
  if(theme.kind===3){for(const x of [30,200]){R(x,68,10,3,'#21171a');R(x+2,66,6,2,'#b35736');R(x+4,64,2,2,accent)}}
  if(theme.kind===4){for(const x of [49,190]){R(x,24,5,34,pal[2]);R(x+1,27,3,28,accent);R(x-4,55,13,3,pal[1])}}
  if(theme.kind===5){for(const x of [28,198]){R(x,17,14,2,accent);R(x+2,21,10,2,pal[1]);R(x+5,25,4,17,accent)}}
  const shade=g.createLinearGradient(0,0,0,70);shade.addColorStop(0,'#00000050');shade.addColorStop(1,'#00000000');g.fillStyle=shade;g.fillRect(0,0,240,70);
 }
 if(!theme)fieldBattleMotif(g,floorArchitecture[floor-1]?.[0]||'brick',accent,pal);
 for(let x=30;x<240;x+=90){R(x,26,4,12,pal[2]);R(x+1,21,2,7,accent)}
 R(0,0,240,6,'#00000055');R(0,114,240,6,'#00000044');return retainArt(arenaArt,key,c,8)
}
const mobHues=[0,0,42,190,270,36,155,75,215,15,245,350,170,205,285,110,320,55];
// Cached original 32x40 pixel silhouettes for the six guardians and floor three wildlife.
const customEnemyArt=new Map();
function earlyCreatureArt(kind,frame){
 if(!['sewer-rat','flood-grub','pack-llama','goblin','mire-leprechaun'].includes(kind))return null;
 const phase=frame%4,key='early-v2/'+kind+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),step=[0,2,0,-2][phase],d='#171a22';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)},P=(p,v)=>{g.fillStyle=v;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 if(kind==='sewer-rat'){
 P([[2,44],[8,32],[18,30],[12,35],[7,43],[9,48],[21,47],[18,51],[5,51]],'#92685f');
 P([[10,36],[16,23],[31,19],[43,28],[47,24],[54,29],[62,37],[58,46],[39,50],[19,50]],d);
 P([[13,36],[19,26],[31,23],[43,32],[52,32],[58,38],[54,44],[34,46],[19,45]],'#716a68');
 P([[19,26],[31,23],[40,29],[32,30],[24,32]],'#9a8980');R(43,22,8,9,'#47393c');R(45,24,4,5,'#ad8176');
 for(const [x,y] of [[20,45+step],[41,45-step]]){R(x,y,7,7,d);R(x+1,y+2,5,4,'#97776b')}
 R(53,34,3,3,'#f4aa56');R(58,38,4,3,d);R(53,44,3,4,'#ded1aa');for(let i=0;i<4;i++)R(23+i*4,33+i%2*3,1,5,'#50484a');
 }else if(kind==='flood-grub'){
 for(let i=0;i<6;i++){const x=5+i*8,y=29+Math.round(Math.sin(i+phase*Math.PI/2)*3);P([[x,y+5],[x+3,y],[x+10,y],[x+14,y+8],[x+12,y+20],[x+3,y+21],[x,y+15]],d);R(x+2,y+5,9,13,'#82977a');R(x+3,y+5,7,3,'#bbce9a');R(x+4,y+14,6,3,'#536e60');R(x+2,y+20,3,3,'#625954')}
 P([[45,22],[56,21],[62,31],[60,43],[51,47],[43,37]],d);R(48,26,10,12,'#a6af75');R(49,29,3,3,'#edbd60');R(56,29,2,3,'#edbd60');R(52,38,7,3,'#392b34');R(53,40,2,4,'#dfd3ac');R(58,40,2,3,'#dfd3ac');
 }else if(kind==='pack-llama'){
 for(let i=0;i<4;i++){const x=14+i*8,y=40+(i%2?step:-step);R(x,y,6,16,d);R(x+1,y,4,13,'#b39b80');R(x,y+13,7,3,'#4d4240')}
 P([[5,29],[12,20],[38,21],[43,12],[44,5],[49,14],[54,4],[57,17],[62,24],[56,31],[48,31],[46,43],[14,44]],d);
 P([[9,29],[15,23],[37,25],[45,15],[46,11],[50,19],[55,11],[55,21],[59,25],[54,28],[46,27],[43,39],[15,40]],'#c2ab8d');
 for(let i=0;i<6;i++)R(14+i*5,27+i%2*3,4,3,'#e0cbb0');R(21,20,18,17,'#554339');R(23,22,14,12,'#977550');R(26,23,2,11,'#d2ac72');R(32,23,2,11,'#d2ac72');R(53,23,2,2,'#29262a');
 }else{
 const gob=kind==='goblin',skin=gob?'#7f945b':'#85966b',cloth=gob?'#675044':'#49684f',edge=gob?'#b09b73':'#8da774';
 for(const [x,y] of [[20,44+step],[36,44-step]]){R(x,y,9,14,d);R(x+2,y,5,10,cloth);R(x-2,y+10,12,4,'#463d39')}
 P([[18,24],[44,24],[51,40],[42,49],[22,49],[13,39]],d);P([[21,27],[41,27],[45,40],[39,45],[24,45],[19,39]],cloth);R(23,28,15,3,edge);R(29,39,6,3,'#c5a46e');
 P([[16,16],[9,8],[22,11],[26,5],[39,5],[43,11],[55,8],[49,23],[40,28],[24,28]],d);
 P([[17,15],[25,9],[38,9],[46,15],[42,23],[34,26],[25,24]],skin);R(24,15,5,3,'#eab866');R(36,15,5,3,'#eab866');R(31,20,5,3,'#4a5440');R(27,24,11,2,d);R(28,24,2,3,'#dacda7');R(35,24,2,3,'#dacda7');
 if(gob){R(49,25,4,24,'#755438');P([[47,14],[54,12],[57,25],[52,33],[47,30]],'#afb3aa');R(49,16,2,13,'#e0d7bd')}
 else{P([[16,12],[21,2],[42,2],[46,12],[50,15],[12,15]],'#2f493f');R(20,10,23,3,'#ad9b59');R(49,19,3,33,'#8b7451');R(46,17,9,6,'#acc36d');R(48,18,4,3,'#d3e5a0')}
 }
 return retainArt(customEnemyArt,key,c,96);
}
// Original cage guardian: independent pose parameters and layered salvage armor.
function pipGuardianPose(frame=0,attackPose=0){
 const phase=((Math.floor(Number.isFinite(frame)?frame:0)%4)+4)%4;
 const pose=Math.max(0,Math.min(3,Math.floor(Number.isFinite(attackPose)?attackPose:0)));
 return {phase,pose,step:[0,2,0,-2][phase],bob:[0,-1,1,1][phase],
  lean:[0,2,-3,1][pose],armX:[0,4,-6,-2][pose],armY:[0,-8,3,1][pose],angle:[-.12,-.62,.78,.25][pose]};
}
function pipGuardianArt(frame=0,attackPose=0){
 const p=pipGuardianPose(frame,attackPose),key='pip-guardian-v5/'+p.phase+'/'+p.pose;
 const old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=112;const g=c.getContext('2d');
 const R=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 const P=(points,col)=>{g.fillStyle=col;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const d='#191b22',iron='#55585b',edge='#b2ada0',shade='#353c41',brass='#b79a60',skin='#82905e',lit='#b2b67d';
 for(const [x,step] of [[37,p.step],[64,-p.step]]){
  P([[x-3,75],[x+13,75],[x+14,86+step],[x+12,97+step],[x+18,101+step],[x-6,101+step],[x-6,95+step],[x-2,85+step]],d);
  P([[x,78],[x+10,78],[x+10,86+step],[x+8,95+step],[x,95+step]],iron);
  R(x+1,82+step,8,2,edge);R(x+2,87+step,6,2,shade);R(x-3,97+step,16,2,brass);
 }
 g.save();g.translate(p.lean,p.bob);
 // Ragged coat under overlapping steel plates.
 P([[32,37],[72,37],[85,53],[80,72],[69,83],[61,80],[51,86],[41,79],[30,83],[25,64],[25,49]],d);
 P([[34,40],[70,40],[79,54],[74,70],[66,79],[59,75],[51,82],[42,75],[33,79],[29,63]],'#6a5646');
 P([[37,41],[67,41],[74,55],[67,69],[45,69],[33,55]],shade);
 for(let i=0;i<4;i++){const x=37+i*2,y=44+i*6,w=31-i*4;P([[x,y],[x+w,y],[x+w-2,y+6],[x+2,y+6]],iron);R(x+2,y+1,w-4,1,edge);R(x+2,y+5,w-4,1,d);}
 R(47,49,4,20,brass);R(48,50,1,18,'#ddc18a');R(34,69,40,5,d);R(49,68,10,7,brass);R(52,70,4,3,d);
 for(const x of [32,69]){P([[x-6,40],[x+7,37],[x+12,47],[x+6,55],[x-5,52]],d);P([[x-4,41],[x+6,40],[x+9,47],[x+5,51],[x-3,49]],iron);R(x-2,42,8,2,edge);R(x+3,48,2,2,brass)}
 P([[28,46],[19+p.armX,52+p.armY],[16+p.armX,65+p.armY],[23+p.armX,73+p.armY],[30+p.armX,66+p.armY],[35,55]],d);
 P([[27,49],[21+p.armX,54+p.armY],[19+p.armX,64+p.armY],[24+p.armX,68+p.armY],[27+p.armX,63+p.armY],[32,55]],skin);
 R(18+p.armX,62+p.armY,11,7,iron);R(20+p.armX,63+p.armY,7,2,edge);
 P([[77,48],[89,52],[92,64],[86,74],[79,70],[78,62],[72,55]],d);P([[77,51],[86,55],[89,64],[85,70],[81,67],[81,61],[75,55]],skin);
 R(80,64,9,7,iron);R(81,65,6,2,edge);
 // Asymmetrical ears, crooked cage-bar crown and scarred cheek.
 P([[32,19],[19,13],[23,27],[34,34],[41,42],[62,42],[72,34],[85,25],[91,12],[74,18],[68,9],[43,9]],d);
 P([[34,21],[23,17],[26,25],[36,30],[43,38],[61,38],[69,31],[82,24],[86,17],[73,22],[66,12],[44,12]],skin);
 P([[37,20],[44,15],[62,15],[70,20],[61,19],[53,22],[44,19]],lit);
 P([[35,27],[42,28],[45,36],[39,33]],'#586444');P([[71,26],[65,29],[63,36],[69,33]],'#586444');
 R(39,22,11,4,d);R(59,22,10,4,d);R(43,23,3,1,'#ffc36d');R(63,23,3,1,'#ffc36d');
 P([[54,23],[51,30],[58,32],[60,29]],lit);R(44,34,19,2,d);R(46,33,2,4,'#ded0a7');R(59,33,2,4,'#ded0a7');
 R(38,17,2,4,'#685143');R(39,19,1,6,'#685143');R(69,29,3,2,brass);
 P([[32,17],[31,5],[41,10],[44,3],[53,9],[61,2],[68,10],[77,6],[75,17]],d);
 P([[35,15],[34,9],[42,13],[45,7],[53,12],[61,6],[67,13],[74,10],[72,15]],brass);
 R(39,14,29,2,'#e0c187');R(52,11,4,4,'#695641');
 // Club pivot follows the moving wrist.
 g.save();g.translate(23+p.armX,64+p.armY);g.rotate(p.angle);
 R(-3,-25,7,40,d);R(-1,-24,3,37,'#7b6045');
 P([[-10,-29],[8,-30],[11,-23],[8,-15],[-10,-15],[-12,-23]],d);
 P([[-8,-27],[6,-27],[8,-23],[6,-18],[-8,-18],[-9,-23]],iron);R(-7,-26,13,2,edge);R(-5,-21,9,2,brass);g.restore();
 for(let i=0;i<3;i++){const x=83+i*3,y=73+i*4;R(x,y,4,5,d);R(x+1,y+1,2,3,edge)}
 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function guardianSprite(floor,frame=0,attackPose=0){
 if(floor===3)return pipGuardianArt(frame,attackPose);
 if(![3,6,9,12,15,18].includes(floor))return null;
 const phase=((frame%4)+4)%4,pose=Math.max(0,Math.min(3,Math.floor(attackPose)||0)),key='guardian-v4/'+floor+'/'+phase+'/'+pose,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),d='#171923',step=[0,2,0,-2][phase],reach=[0,-5,9,3][pose],lift=[0,6,-8,2][pose];
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)},P=(p,v)=>{g.fillStyle=v;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 if(floor===6){
 for(let i=0;i<4;i++)for(const sign of [-1,1]){g.save();g.translate(48,0);g.scale(sign,1);const y=36+i*10,z=step*(i%2?1:-1)+reach*(i<2?1:-.5);P([[8,y],[27,y-14+z],[42,y+6],[36,y+13],[24,y-5+z],[3,y+15]],d);P([[11,y],[27,y-9+z],[37,y+7],[24,y-1+z],[5,y+12]],'#647e59');g.restore()}
 P([[29,8],[66,8],[78,29],[67,60],[48,71],[29,60],[18,29]],d);P([[33,12],[62,12],[72,30],[62,55],[48,64],[34,55],[24,30]],'#526d52');
 for(let i=0;i<7;i++){R(34,18+i*5,28,2,'#a2b58a');R(46,18+i*5,4,4,'#293d38')}
 P([[30,58],[65,58],[71,74],[57,85],[39,85],[25,74]],d);R(34,64,28,11,'#758c62');for(let i=0;i<6;i++)R(34+i*5,66,3,3,'#f4bc64');P([[32,77],[42,77],[36-reach*.4,92]],'#d8d8bb');P([[54,77],[64,77],[60+reach*.4,92]],'#d8d8bb');if(pose===2){R(39,75,17,3,'#263c31');R(44,80,7,2,'#c5d6ad')}
 }else if(floor===9){
 P([[48,6],[68,23],[62,44],[88,82],[66,74],[56,93],[48,80],[35,93],[29,76],[8,83],[34,44],[28,23]],d);
 P([[48,13],[61,25],[56,46],[76,74],[61,67],[54,83],[48,71],[39,83],[34,67],[20,74],[40,46],[35,25]],'#4f7191');
 for(let i=0;i<5;i++)P([[33+i*7,45],[25+i*9,77],[36+i*7,66]],'#759cb4');
 P([[32,23],[37,6],[45,16],[48,2],[54,16],[63,6],[66,24]],'#c3d9df');
 P([[35,28],[61,28],[60,43],[48,51],[36,43]],'#bdd2d5');R(38,33,8,4,d);R(50,33,8,4,d);R(40,34,4,2,'#a9f4ff');R(52,34,4,2,'#a9f4ff');R(45,43,6,3,d);
 for(const x of [13,76]){const dx=x<48?-reach:reach,dy=step-lift;P([[x+dx,37+dy],[x+8+dx,34+dy],[x+12+dx,51+dy],[x+4+dx,58+dy]],'#8bcbdc');R(x+3+dx,41+dy,4,10,'#ddf5ee')}
 }else{
 const pip=floor===3,fire=floor===12,mag=floor===15,col=pip?'#82734c':fire?'#8b4038':mag?'#626077':'#8b784d',hi=pip?'#d2b87b':fire?'#f5a052':mag?'#c8b4df':'#e9d08b';
 for(const [x,y] of [[31,66+step],[53,66-step]]){R(x-3,y,18,23,d);R(x,y,12,18,col);R(x+2,y+2,3,12,hi);R(x-5,y+17,21,6,d);R(x-2,y+18,16,2,hi)}
 P([[27,33],[69,33],[80,57],[66,74],[30,74],[16,57]],d);P([[31,37],[65,37],[72,56],[62,68],[34,68],[24,56]],col);
 for(let i=0;i<4;i++){R(34+i*2,40+i*5,28-i*4,2,hi);R(36+i*2,43+i*5,24-i*4,1,d)}
 for(const x of [18,66]){P([[x,34],[x+12,30],[x+17,44],[x+13,57],[x,55]],d);R(x+2,37,11,13,col);R(x+3,37,9,2,hi)}
 P([[31,13],[65,13],[70,25],[63,36],[33,36],[26,25]],d);P([[35,16],[61,16],[65,25],[59,32],[37,32],[31,25]],pip?'#82965f':col);
 R(36,23,8,3,'#ffcc75');R(52,23,8,3,'#ffcc75');R(44,29,8,3,d);
 if(pip){P([[29,15],[27,4],[37,9],[42,2],[49,9],[58,2],[63,9],[70,4],[67,15]],hi);g.save();g.translate(13,47);g.rotate([0,-.45,.65,.18][pose]);R(-5,-8,7,46,'#69563f');R(-9,-13,16,13,d);R(-7,-11,12,8,hi);g.restore()}
 else if(fire){for(let i=0;i<4;i++){const x=24+i*13,y=7+(i%2)*5;P([[x,y+17],[x+2,y+3],[x+6,y+8],[x+9,y],[x+12,y+17]],'#b95a39');R(x+5,y+10,4,9,'#ffd080')}g.save();g.translate(82,51);g.rotate([0,.20,-.48,-.12][pose]);R(-2,-23,5,55,'#774a3a');P([[-8,-24],[1,-39],[10,-24],[2,-14]],hi);if(pose===2){R(-5,-35,12,4,'#ffd080');R(-1,-39,4,12,'#f9b05b')}g.restore()}
 else if(mag){P([[4,39],[19,33],[30,42],[27,69],[17,81],[7,69]],d);P([[8,42],[19,37],[26,44],[23,67],[17,76],[11,67]],col);R(15,43,4,24,hi);R(10,52,15,3,hi);g.save();g.translate(84,65);g.rotate([0,.48,-.95,-.25][pose]);P([[-4,-55],[3,-60],[8,-52],[4,-4],[-5,-4]],hi);R(-10,-5,20,5,d);R(-3,0,6,16,col);g.restore()}
 else{g.save();g.translate(79,49);g.rotate([0,-.32,.42,-.15][pose]);P([[-7,-32],[7,-32],[10,-12],[16,-5],[-16,-5],[-10,-12]],d);P([[-4,-29],[4,-29],[7,-12],[12,-8],[-11,-8],[-7,-12]],hi);R(-8,-11,17,2,'#a18b55');R(-2,-5,5,7,hi);R(0,1,5,31,col);g.restore();R(35,8,26,4,hi)}
 }
 return retainArt(customEnemyArt,key,c,96);
}
function humanoidAnatomy(e){
 creatureAppearance(e);
 const h=e.appearanceSeed>>>0;
 return {shape:(h>>>24)%3,accessory:(h>>>27)%3,side:(h>>>30)&1};
}
function realisticLlamaArt(e,frame=0,attack=false){
 creatureAppearance(e);const variant=(e.appearanceSeed>>>23)%3,phase=((frame%12)+12)%12,key='llama-real/'+variant+'/'+phase+'/'+Number(attack),old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#272529',fur=['#bbab91','#a28c73','#d0c0a8'][variant],hi=['#e0cfb4','#c2a988','#e9ddc6'][variant];
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)},P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 for(let i=0;i<4;i++){const x=[23,31,55,63][i],a=Math.round(Math.sin(t+(i%2?Math.PI:0))*5),lift=attack&&i===3?12:Math.round(Math.max(0,Math.cos(t+i*Math.PI))*3);P([[x-4,58],[x+5,58],[x+3+a,72-lift],[x+5+a,84-lift],[x-3+a,84-lift],[x-4+a,73-lift]],d);P([[x-2,60],[x+3,60],[x+1+a,72-lift],[x+3+a,80-lift],[x-1+a,80-lift]],i%2?fur:'#8d7764');R(x-3+a,81-lift,8,3,'#514642')}
 P([[12,42],[20,33],[51,34],[61,27],[65,13],[70,6],[74,16],[80,5],[82,17],[90,24],[91,30],[82,36],[72,35],[65,58],[56,65],[23,65],[13,57]],d);
 P([[15,44],[23,36],[51,37],[63,30],[67,15],[71,12],[75,20],[79,11],[80,21],[87,25],[88,29],[80,33],[72,32],[63,56],[55,62],[24,62],[16,55]],fur);
 P([[62,32],[68,23],[72,27],[70,37],[65,51],[60,55]],hi);
 for(let i=0;i<15;i++){const x=18+(i*7)%42,y=40+(i*11)%17;R(x,y,5,2,hi);R(x+1,y+2,3,1,'#8d7764')}
 P([[26,34],[49,34],[55,39],[51,57],[26,57],[22,42]],'#483a32');R(27,37,21,17,'#826047');R(29,38,3,16,'#bfa373');R(43,38,3,16,'#bfa373');R(32,42,8,7,'#51463a');R(33,43,6,2,'#d1b47e');
 R(77,24,3,2,d);R(78,24,1,1,'#d7c6a7');R(85,28,4,2,'#685349');if(attack){R(86,32,5,2,'#5f4c44');R(90,33,3,1,'#d8c9b1')}
 return retainArt(customEnemyArt,key,c,96);
}
function realisticGoblinArt(e,frame=0,attack=false){
 // Stable, bounded variants: no random changes between animation frames.
 const variant=(String(e.name||'goblin').split('').reduce((n,c)=>n+c.charCodeAt(0),0)+Math.max(0,state.floor))%3;
 const anatomy=humanoidAnatomy(e),phase=((frame%4)+4)%4,armored=state.floor===3||!!e.chief,key='goblin-real-v3/'+variant+'/'+Number(armored)+'/'+Number(state.floor===1&&!e.chief)+'/'+phase+'/'+Number(attack)+'/'+anatomy.shape+'/'+anatomy.accessory+'/'+anatomy.side;
 const cached=cachedArt(customEnemyArt,key);if(cached)return cached;
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
 const R=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 const P=(pts,col)=>{g.fillStyle=col;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const dark='#191c20',skin=['#788658','#87906a','#687b55'][variant],light=['#b2ae79','#b8b58c','#9ca579'][variant],cloth=['#675043','#4b5950','#645a48'][variant];
 const stride=attack?0:[-3,0,3,0][phase],bob=attack?0:[0,-1,0,1][phase];
 const leg=(x,k)=>{const a=k*stride;P([[x,41],[x+7,41],[x+6+a,49],[x+5+a,56],[x+9+a,59],[x-2+a,59],[x-3+a,54],[x+1+a,49]],dark);P([[x+1,42],[x+5,42],[x+4+a,49],[x+3+a,55],[x+a,55],[x+1+a,49]],cloth);R(x-1+a,56,8,2,'#78614b')};
 leg(22,1);leg(35,-1);
 g.save();g.translate(0,bob);
 // Long forearms, bent elbows and contrasting leather or salvaged metal.
 for(const side of [-1,1]){g.save();g.translate(32,0);g.scale(side,1);const swing=side*stride+(attack&&side===1?-10:0);
 P([[10,24],[16,27],[19,35],[17,43+swing],[13,49+swing],[8,47+swing],[9,39+swing],[6,32]],dark);
 P([[11,28],[15,29],[16,35],[14,42+swing],[12,46+swing],[10,45+swing],[11,38+swing],[8,32]],skin);
 R(11,39+swing,5,3,'#574638');R(11,40+swing,3,1,'#a38b64');R(10,46+swing,2,2,light);g.restore()}
 P([[21,23],[42,23],[46,31],[41,43],[37,48],[25,48],[20,43],[17,31]],dark);
 P([[23,26],[40,26],[43,32],[39,41],[36,45],[26,45],[22,40],[20,32]],cloth);
 P([[24,25],[28,25],[39,42],[36,44]],'#a48960');P([[24,29],[27,31],[26,40],[23,38]],'#907762');
 R(23,40,17,4,'#3e3028');R(30,40,5,4,'#b59b61');R(31,41,3,2,dark);
 if(armored){for(const x of [19,39]){P([[x,24],[x+7,25],[x+9,31],[x+1,33],[x-2,29]],'#424952');R(x+1,26,5,2,'#a8a99b')}for(let i=0;i<3;i++){R(31,29+i*3,7,2,'#71766f');R(31,29+i*3,6,1,'#b0afa1')}}
 // Narrow cheekbones, brow ridge, crooked ears and small deep-set eyes.
 const earL=anatomy.shape===1?6:anatomy.shape===2&&anatomy.side===0?14:8,earR=anatomy.shape===1?59:anatomy.shape===2&&anatomy.side===1?49:56;
 P([[19,12],[earL,7],[11,19],[20,23],[24,29],[38,29],[44,22],[53,17],[earR,6],[44,12],[40,5],[26,4]],dark);
 P([[19,14],[earL+3,10],[14,17],[22,20],[26,26],[37,26],[42,19],[50,15],[earR-3,9],[43,14],[38,8],[27,7]],skin);
 P([[22,14],[28,9],[37,9],[42,14],[37,13],[34,15],[28,14]],light);
 P([[22,19],[27,21],[29,26],[25,24]],'#526043');P([[39,19],[36,21],[35,26],[40,23]],'#526043');
 R(23,14,7,3,dark);R(34,14,7,3,dark);R(26,15,2,1,'#e8b86e');R(36,15,2,1,'#e8b86e');
 P([[31,15],[29,21],[34,22],[35,20]],light);R(27,24,11,2,dark);R(28,24,2,2,'#d8c9a2');R(35,24,2,2,'#d8c9a2');
 if(variant===0){R(24,11,2,3,'#594738');R(25,13,1,4,'#594738')}else if(variant===1){R(12,17,3,2,'#b9a36d');R(12,19,2,2,'#b9a36d')}else{P([[25,6],[30,1],[35,4],[39,8]],'#40372d')}
 if(anatomy.accessory===1){const x=anatomy.side?49:13;R(x,16,4,5,dark);R(x+1,17,2,3,'#c5a465');R(x,20,4,1,'#e4c787')}
 else if(anatomy.accessory===2){const x=anatomy.side?36:23;R(x-1,12,9,5,dark);R(x,13,7,3,'#534239');R(21,12,22,1,'#51423a')}
 // Floor-one goblins carry a scavenged club; deeper variants retain their blade.
 if(state.floor===1&&!e.chief){
  g.save();g.translate(48,attack?34:44-stride);g.rotate(attack?1.1:-.18);
  R(-2,-22,5,30,dark);R(-1,-21,3,27,'#806044');P([[-5,-24],[4,-26],[7,-20],[5,-12],[-5,-12]],dark);P([[-3,-23],[3,-24],[5,-19],[3,-14],[-3,-14]],'#9d7950');R(-2,-22,2,7,'#c1a176');R(-4,-17,9,2,'#554c42');g.restore();
 }else{ R(47,42-stride,3,10,'#65513d');P([[46,43-stride],[45,30-stride],[49,23-stride],[53,28-stride],[52,42-stride]],dark);P([[47,40-stride],[47,31-stride],[49,26-stride],[51,29-stride],[50,40-stride]],'#9da39b');R(48,31-stride,1,8,'#d1d2ba');R(45,42-stride,8,2,'#a38a5f');}

 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticGrubArt(e,frame=0,attack=false){
 // Twelve cached poses form a traveling peristaltic wave, not independent bouncing blocks.
 creatureAppearance(e);
 const variant=(e.appearanceSeed>>>23)%3;
 const phase=((frame%12)+12)%12,passive=!!e.passiveGrub,strike=attack&&!passive,key='grub-real/'+Number(passive)+'/'+variant+'/'+phase+'/'+Number(strike);
 const old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=80;c.height=64;const g=c.getContext('2d');
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const dark='#1b2525',shadow='#48594c',skin=passive?'#a8b18c':'#87946e',light=passive?'#d9d8b2':'#bbc59a',t=phase*Math.PI/6;
 const seg=[];
 for(let i=0;i<7;i++){const wave=Math.sin(t-i*.83),x=6+i*8+Math.round(Math.cos(t-i*.83)*2),y=40-Math.round(wave*3)-(strike?Math.max(0,i-3)*3:0),h=11+Math.round(Math.sin(i*Math.PI/7)*(3+variant*2));seg.push({x,y,h,wave})}
 // First paint the soft belly and overlapping prolegs; the cuticle occludes their roots.
 for(const {x,y,wave} of seg){const foot=54-Math.round(Math.max(0,wave)*4);P([[x+2,y],[x+8,y],[x+8,foot-2],[x+10,foot],[x+3,foot],[x+1,foot-3]],dark);R(x+3,foot-3,5,2,'#8e7770')}
 for(let i=0;i<seg.length;i++){const {x,y,h}=seg[i],top=y-h,bottom=y+8;
  P([[x-3,y],[x-1,top+4],[x+4,top],[x+9,top+1],[x+13,top+7],[x+13,y+4],[x+9,bottom],[x+2,bottom],[x-2,y+4]],dark);
  P([[x-1,y],[x+1,top+5],[x+5,top+2],[x+9,top+3],[x+11,top+8],[x+11,y+3],[x+8,bottom-2],[x+3,bottom-2]],skin);
  P([[x+1,y+1],[x+5,y+3],[x+10,y],[x+8,bottom-2],[x+3,bottom-2]],shadow);
  R(x+3,top+4,6,2,light);R(x+2,top+7,3,1,'#e4ddba');R(x+8,y-3,2,3,'#475e50');R(x+9,y-2,1,1,'#a6b18b');
  if(i>0){R(x,top+6,1,8,'#60705b');R(x+1,top+8,1,5,'#9fae85')}
 }
 const y=seg[6].y,open=passive?0:strike?4:Math.max(0,Math.round(Math.sin(t)*2));
 P([[57,y-12],[66,y-16],[73,y-10],[75,y-1],[71,y+7],[62,y+9],[55,y+2]],dark);
 P([[58,y-10],[66,y-13],[71,y-8],[72,y],[68,y+5],[62,y+6],[57,y]],'#766a50');
 P([[59,y-9],[66,y-11],[70,y-7],[65,y-6],[60,y-3]],'#a69b71');
 R(66,y-5,3,2,'#252626');R(67,y-5,1,1,passive?'#c6c3a0':'#e6af6a');
 P([[70,y-4],[77,y-5-open],[79,y-2-open],[74,y+1],[71,y]],dark);
 P([[70,y+1],[76,y+3+open],[78,y+6+open],[74,y+7],[69,y+4]],dark);
 R(74,y-3-open,3,1,'#c7b491');R(73,y+4+open,3,1,'#c7b491');
 if(variant===1){P([[60,y-12],[58,y-19],[63,y-15],[65,y-12]],dark);R(60,y-16,2,2,'#a69b71')}else if(variant===2){P([[66,y-13],[70,y-19],[72,y-11]],dark);R(69,y-15,1,3,'#c7b491')}
 return retainArt(customEnemyArt,key,c,96);
}
function realisticRatArt(e,frame=0,attack=false){
 creatureAppearance(e);
 const variant=(e.appearanceSeed>>>23)%3;
 const phase=((frame%12)+12)%12,armored=state.floor===3&&!e.chief,key='rat-real-v2/'+Number(armored)+'/'+variant+'/'+phase+'/'+Number(attack);
 const old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=80;c.height=64;const g=c.getContext('2d'),t=phase*Math.PI/6,bob=Math.round(Math.sin(t*2)),d='#1b1c21';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 // Tapered segmented tail follows the rump with a delayed lateral wave.
 for(let i=0;i<9-variant*2;i++){const x=2+variant*6+i*3,y=46-Math.round((i+variant*2)*.9)+Math.round(Math.sin(t-i*.4)*3),h=i<3?2:3;R(x,y,4,h,d);R(x,y,3,1,'#a07a71')}
 const leg=(x,off,far,hind)=>{const a=Math.round(Math.sin(t+off)*5),lift=Math.round(Math.max(0,Math.cos(t+off))*3),y=55-lift,k=x+(hind?-4:2)+Math.round(a*.5);
 P([[x-3,39],[x+4,39],[k+2,47],[x+a+3,y-2],[x+a+6,y],[x+a-3,y],[k-3,48]],d);P([[x,42],[x+2,42],[k,48],[x+a+2,y-2],[x+a-1,y-2]],far?'#655651':'#a08b80');R(x+a,y-1,5,1,far?'#8e7770':'#c1a49a')};
 leg(29,Math.PI,true,true);leg(51,0,true,false);
 g.save();g.translate(0,bob);
 P([[18,37],[22,26],[32,19],[43,21],[53,28],[58,39],[52,48],[30,49],[20,44]],d);
 P([[21,37],[25,28],[33,22],[42,24],[50,30],[55,39],[50,45],[31,46],[23,42]],'#746c65');
 P([[25,29],[33,23],[42,25],[49,30],[39,29],[31,33]],'#a49a89');
 P([[25,39],[35,40],[43,39],[51,36],[50,44],[32,46]],'#988477');
 for(let i=0;i<12;i++){const x=25+i*2,y=29+(i*7)%10;R(x,y,2,1,'#514b49');R(x+1,y-1,2,1,'#b1a18d')}
 P([[48,29],[51,23],[57,24],[61,30],[65,33],[75,39],[75,43],[67,47],[56,45],[49,40]],d);
 P([[51,30],[54,26],[59,28],[63,34],[72,39],[72,42],[66,44],[57,43],[52,39]],'#8f8072');
 const earTop=[15,12,19][variant];
 P([[53,29],[50,23],[51,earTop+2],[57,earTop],[62,earTop+4],[62,26],[58,30]],d);
 P([[54,26],[53,earTop+5],[57,earTop+3],[60,earTop+6],[59,25]],'#b58983');R(56,earTop+6,2,Math.max(1,25-earTop-6),'#795a5b');
 R(62,34,3,2,'#292125');R(63,34,1,1,'#eab15f');R(72,38,3,3,'#584049');
 if(attack){P([[61,41],[74,41],[73,48],[67,51],[60,46]],d);P([[64,43],[72,43],[70,47],[66,48]],'#754e4d');R(68,42,2,4,'#e1d2b0');R(65,47,2,3,'#c8b79b')}else{R(67,43,4,1,d);R(68,44,2,3,'#d9c8a0');R(70,44,1,2,'#bbaa86');}
 for(let i=0;i<3;i++){R(72,41+i*2,5,1,'#b1a69b');R(76,40+i*3,3,1,'#827b75')}
 if(armored){P([[25,26],[32,20],[44,22],[52,30],[48,39],[30,37]],d);P([[28,27],[33,23],[43,25],[49,30],[46,36],[31,34]],'#535e66');R(32,25,11,2,'#a7a9a1');R(29,29,19,1,'#77858a');R(33,32,2,4,'#b6a478');R(44,31,2,4,'#b6a478');R(31,37,3,7,'#59483b');R(46,37,3,6,'#59483b')}
 g.restore();leg(27,0,false,true);leg(49,Math.PI,false,false);
 return retainArt(customEnemyArt,key,c,96);
}
function mireCastingPose(frame=0,attack=false){
 const phase=((Math.floor(Number.isFinite(frame)?frame:0)%12)+12)%12;
 const t=phase*Math.PI/6;
 return {phase,step:attack?0:Math.round(Math.sin(t)*3),bob:attack?-1:Math.round(Math.sin(t)*1.5),raise:attack?5+Math.round(Math.sin(phase*Math.PI/12)*3):0,flare:attack?1+phase%3:0};
}
function realisticMireArt(e,frame=0,attack=false){
 // A twelve-pose asymmetric shuffle, with a permanently stooped silhouette.
 const anatomy=humanoidAnatomy(e),pose=mireCastingPose(frame,attack),phase=pose.phase,variant=(String(e.name||'mire').split('').reduce((n,c)=>n+c.charCodeAt(0),0)+(e.dread?1:0))%3,key='mire-real-v3/'+variant+'/'+phase+'/'+Number(attack)+'/'+anatomy.shape+'/'+anatomy.accessory+'/'+anatomy.side;
 const old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),t=phase*Math.PI/6;
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const d='#1c2422',skin=['#a0a17a','#969b76','#a5ab83'][variant],coat=['#455a45','#4a5140','#3e5750'][variant],hi='#79866a';
 const {step,bob,raise,flare}=pose;
 // Uneven boots and bent knees: the trailing foot drags lower.
 for(const [x,a,lift] of [[21,step,Math.max(0,Math.round(Math.cos(t)*2))],[36,-step,Math.max(0,Math.round(-Math.cos(t)))]]){P([[x,42],[x+8,42],[x+7+a,50],[x+5+a,56-lift],[x+10+a,59-lift],[x-2+a,59-lift],[x-3+a,55-lift],[x+a,49]],d);R(x+1+a,47,4,7,'#655b48');R(x-1+a,56-lift,9,2,'#8b755b')}
 g.save();g.translate(0,bob);
 P([[15,25],[23,22],[39,24],[47,34],[44,43],[47,49],[38,46],[35,50],[29,47],[23,50],[18,44],[13,36]],d);
 P([[18,27],[25,25],[38,27],[44,34],[41,43],[43,46],[36,44],[34,47],[29,44],[24,47],[21,42],[16,35]],coat);
 P([[22,27],[29,26],[27,36],[22,34]],hi);P([[35,27],[40,29],[36,39],[33,36]],'#293b33');
 R(24,38,16,3,'#453a2d');R(29,38,5,3,'#b4a16a');R(30,39,3,1,d);
 for(const [x,y] of [[19,32],[39,35],[24,43],[35,44]]){R(x,y,3,1,'#849077');R(x+1,y+1,1,2,'#26352d')}
 // Long sleeves and knuckled hands; the staff moves with the right wrist.
 P([[17,28],[11,31],[8,40+step],[10,46+step],[16,47+step],[19,42+step],[16,38],[22,32]],d);
 P([[17,30],[13,33],[11,40+step],[13,43+step],[16,41+step],[16,36],[20,32]],coat);
 R(11,42+step,5,4,skin);R(12,45+step,1,3,d);R(15,45+step,1,2,d);
 P([[40,28],[47,29-raise],[51,37-step-raise],[48,44-step-raise],[43,43-step-raise],[43,37],[37,33]],d);R(44,37-step-raise,5,5,skin);
 g.save();g.translate(0,-step-raise);
 R(49,19,3,39,'#493a2e');R(50,20,1,36,'#9d845f');
 P([[45,18],[47,12],[54,11],[57,16],[54,22],[47,23]],d);
 P([[47,17],[49,14],[53,13],[55,16],[52,20],[48,20]],attack?'#a6c66b':'#889a62');R(50,15,3,2,attack?'#eaf2b2':'#d4d9a1');
 if(flare){R(48,10,2,2,'#b9de83');R(55,10+flare,2,2,'#81aa59');R(51,6+flare,1,2,'#b9de83');R(57,19,1,2,'#719a56')}
 g.restore();
 // Narrow face, sunken eyes, mottled skin and ragged beard beneath a collapsed hat.
 P([[20,14],[25,9],[39,10],[45,16],[43,26],[36,31],[27,29],[19,22]],d);
 P([[23,15],[27,12],[38,13],[42,17],[40,24],[35,28],[27,26],[22,21]],skin);
 const beard=anatomy.shape===1?4:anatomy.shape===2?-3:0;
 P([[22,21],[27,23],[29,29+beard],[33,27+beard],[36,31+beard],[40,24],[37,22],[34,25],[29,24]],'#756247');
 R(25,17,5,2,d);R(35,17,5,2,d);R(27,17,1,1,attack?'#d9ea8a':'#c7bc72');R(36,17,1,1,attack?'#d9ea8a':'#c7bc72');P([[31,17],[29,22],[34,23],[35,21]],'#b4b18a');
 for(const [x,y] of [[23,20],[39,20],[26,24]]){R(x,y,2,1,'#6f705b');R(x+1,y-1,1,1,'#c0b996')}
 P([[16,13],[20,11],[22,3],[36,2],[42,7],[43,12],[50,15],[44,18],[17,17],[12,15]],d);
 P([[19,13],[23,11],[25,5],[35,4],[40,8],[40,13],[46,15],[18,15]],coat);R(23,10,17,3,'#82704b');R(30,10,5,3,'#b3a16a');R(31,11,3,1,d);
 if(variant===1)R(22,23,2,3,'#a9905e');if(variant===2)R(37,6,2,5,'#a6a17b');
 if(anatomy.accessory===1){const x=anatomy.side?38:24;P([[x,11],[x-2,3],[x+1,0],[x+3,4],[x+2,11]],d);R(x,4,1,6,'#b6a46b')}
 else if(anatomy.accessory===2){R(28,38,8,6,d);R(29,39,6,4,'#776347');R(31,39,2,2,'#b3a16a')}
 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticSkeletonArt(e,frame=0){
 creatureAppearance(e);
 const variant=(e.appearanceSeed>>>23)%3;
 const phase=((frame%12)+12)%12,floor=state.floor,key='skeleton-real/'+floor+'/'+variant+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=80;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#1b1e24',bone='#c7bda0',hi='#e4d8b8',shade='#817b6d',cloth=floorArtColors[floor-1]||'#596761';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const B=(x,y,a,b,w=4)=>{g.lineCap='round';for(const [width,col] of [[w+2,d],[w,bone],[1,hi]]){g.strokeStyle=col;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()}};
 const step=Math.round(Math.sin(t)*5),bob=Math.round(Math.sin(t*2));
 for(const sign of [-1,1]){const x=40+sign*8,k=x+sign*2+sign*step,foot=x-sign*step,y=73-Math.max(0,Math.round(Math.cos(t)*sign*3));B(x,49,k,60,4);B(k,60,foot,y-4,3);R(k-2,58,5,4,shade);P([[foot-3,y-5],[foot+3,y-5],[foot+6,y],[foot-5,y]],d);R(foot-3,y-3,7,2,bone)}
 g.save();g.translate(0,bob);
 // Articulated vertebrae, separate ribs, sternum and open pelvic cavity.
 for(let y=25;y<49;y+=4){R(37,y,6,4,d);R(38,y,4,2,bone);R(39,y,2,1,hi)}
 for(let i=0;i<5;i++){const y=27+i*3,w=12-Math.max(0,i-2)*2;for(const sign of [-1,1]){if(variant===1&&sign===-1&&i===2)continue;B(40+sign*2,y,40+sign*w,y+2,2);B(40+sign*w,y+2,40+sign*(w-3),y+5,2)}}
 B(40,28,40,42,3);B(39,26,27,25,3);B(41,26,53,25,3);
 P([[29,45],[34,43],[40,47],[46,43],[51,45],[49,53],[44,56],[40,53],[36,56],[31,53]],d);
 P([[31,46],[35,45],[40,49],[45,45],[49,46],[47,51],[44,53],[40,51],[36,53],[33,51]],bone);R(38,49,4,3,d);
 // Individual humerus, radius and ulna, with moving elbow and wrist joints.
 for(const sign of [-1,1]){const x=40+sign*14,a=x+sign*4,k=37+sign*Math.round(step*.5),h=x+sign*2,y=47+sign*step;B(x,26,a,k,4);B(a,k,h,y,3);B(a+sign*2,k+1,h+sign*2,y,2);R(a-2,k-2,5,5,shade);R(h-2,y-1,5,4,bone);for(let j=0;j<3;j++)R(h-2+j*2,y+3,1,3,bone)}
 // Skull: rounded cranium, deep sockets, nasal opening and separately drawn jaw.
 P([[30,8],[36,4],[45,4],[51,9],[53,17],[49,24],[46,29],[34,29],[31,24],[27,17]],d);
 P([[31,9],[37,6],[44,6],[49,10],[50,17],[47,22],[44,24],[35,24],[32,21],[30,17]],bone);P([[32,10],[37,7],[44,7],[47,10],[43,11],[36,11]],hi);
 P([[32,15],[38,14],[39,18],[35,20],[32,18]],d);P([[42,14],[48,15],[48,18],[44,20],[41,18]],d);R(35,16,2,1,'#dca85b');R(44,16,2,1,'#dca85b');P([[40,18],[38,22],[42,22]],d);
 P([[34,23],[37,25],[43,25],[46,23],[45,29],[42,31],[37,31],[34,28]],shade);R(36,25,8,3,bone);for(let j=0;j<4;j++)R(37+j*2,25,1,3,d);
 if(variant===1){P([[31,9],[36,11],[34,15],[38,18]],shade);R(34,12,1,4,d)}
 if(variant===2){P([[28,14],[29,6],[37,2],[46,2],[53,8],[54,15],[48,12],[32,12]],d);P([[31,9],[37,4],[45,4],[50,9],[49,11],[32,11]],'#727c82');R(35,5,9,2,'#aeb4ad');R(29,12,24,2,'#535b61')}
 // Weathered floor-specific cloth and remnants of equipment.
 P([[26,24],[32,23],[30,34],[25,38],[26,31]],cloth);P([[31,49],[36,52],[34,61],[30,58]],cloth);R(30,27,2,5,shade);
 const sy=47+step;R(56,sy-2,3,12,'#725b43');P([[55,sy-3],[54,sy-23],[58,sy-28],[62,sy-23],[60,sy-3]],d);P([[56,sy-5],[56,sy-22],[58,sy-25],[60,sy-22],[58,sy-5]],'#a5a69a');R(56,sy-20,1,12,'#ded6ba');R(53,sy-3,11,3,'#8c7856');
 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticSpiderArt(e,frame=0,attack=false){
 creatureAppearance(e);
 const variant=(e.appearanceSeed>>>23)%3;
 const phase=((frame%12)+12)%12,floor=state.floor,key='spider-real/'+floor+'/'+variant+'/'+phase+'/'+Number(attack),old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#171b21',col=floorArtColors[floor-1]||'#687463',hi='#a9a18a';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(a,b,w,v)=>{g.strokeStyle=v;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()};
 // Alternating tetrapod gait; each leg has its own hip, knee and tarsus.
 for(const side of [-1,1])for(let i=0;i<4;i++){
  const wave=Math.sin(t+((i+(side===1?1:0))%2)*Math.PI),lift=Math.max(0,Math.cos(t+i*Math.PI+(side===1?Math.PI:0))),root=[48+side*11,44+i*5],knee=[48+side*(25+i%2*4),22+i*14+Math.round(wave*4)-(attack&&i===3?10:0)],ankle=[48+side*(37-i%2*2),32+i*14+Math.round(wave*6-lift*4)-(attack&&i===3?12:0)],tip=[48+side*(43-i%2*3),36+i*14+Math.round(wave*6-lift*4)-(attack&&i===3?18:0)];
  for(const [a,b,w] of [[root,knee,6],[knee,ankle,4],[ankle,tip,2]]){L(a,b,w+2,d);L(a,b,w,col);L([a[0],a[1]-1],[b[0],b[1]-1],1,hi)}
  R(knee[0]-2,knee[1]-2,4,4,'#343b3e');R(knee[0]-1,knee[1]-1,2,1,hi);
 }
 // Separate abdomen and cephalothorax, with a narrow connecting pedicel.
 P([[34,12],[48,7],[62,12],[70,25],[68,40],[59,49],[37,49],[28,40],[26,25]],d);
 P([[36,15],[48,10],[60,15],[66,26],[64,38],[57,45],[39,45],[32,38],[30,26]],col);
 P([[36,16],[48,12],[58,16],[62,23],[51,20],[40,22],[33,28]],hi);
 P([[35,31],[48,35],[61,31],[61,38],[55,44],[41,44],[35,38]],'#383d40');
 if(floor===5){for(let j=0;j<4;j++){R(37+j%2*2,23+j*4,20-j%2*4,1,'#c7b6a1')}}
 else if(floor===7||floor===13){for(const [x,y] of [[36,22],[53,24],[42,32],[56,36]]){R(x,y,5,4,'#d0cab1');R(x+1,y+1,2,2,'#65756d')}}
 else if(floor===10){P([[48,15],[54,24],[48,37],[42,24]],'#d18a49');R(47,22,2,9,'#f1b76b')}
 else {P([[39,18],[48,25],[57,18],[52,29],[48,33],[44,29]],'#b4b09b')}
 R(43,44,10,9,d);P([[37,47],[59,47],[65,57],[60,69],[48,74],[36,69],[31,57]],d);
 P([[39,50],[57,50],[61,57],[57,66],[48,70],[39,66],[35,57]],col);
 P([[38,53],[48,51],[58,53],[53,57],[43,57]],hi);
 for(const [x,y,n] of [[39,58,2],[44,56,3],[49,56,3],[55,58,2],[42,62,1],[46,61,2],[51,61,2],[55,62,1]]){R(x-1,y-1,n+2,n+2,d);R(x,y,n,n,'#e5a65f')}
 if(variant===1){for(const x of [36,56]){R(x,27,4,8,d);R(x+1,28,2,5,hi)}}
 if(variant===2){P([[37,15],[40,6],[44,15]],d);P([[52,15],[56,6],[59,15]],d);R(40,10,1,4,hi);R(56,10,1,4,hi)}
 const bite=attack?6:Math.round(Math.sin(t)*2),fang=variant*2;
 for(const side of [-1,1]){g.save();g.translate(48,0);g.scale(side,1);P([[4,67],[12,65],[16,71+bite],[10,81+bite+fang],[5,84+bite+fang],[8,75+bite]],d);P([[7,68],[11,68],[13,72+bite],[8,80+bite+fang],[10,73+bite]],'#d6c7a5');g.restore()}
 return retainArt(customEnemyArt,key,c,96);
}
function realisticChampionArt(e,frame=0){
 creatureAppearance(e);
 const variant=(e.appearanceSeed>>>23)%3;
 const phase=((frame%12)+12)%12,floor=state.floor,key='champion-real/'+floor+'/'+Number(!!e.localBoss)+'/'+variant+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#181b21',metal='#626c70',hi='#b4b8ad',trim=floorArtColors[floor-1]||'#9c9274';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const plate=(x,y,w,h)=>{P([[x,y+3],[x+3,y],[x+w-3,y],[x+w,y+3],[x+w-1,y+h-3],[x+w-4,y+h],[x+3,y+h],[x,y+h-3]],d);P([[x+2,y+4],[x+4,y+2],[x+w-4,y+2],[x+w-2,y+4],[x+w-3,y+h-3],[x+3,y+h-2]],metal);R(x+4,y+3,w-8,2,hi);R(x+3,y+6,2,Math.max(1,h-9),'#838e8c');R(x+w-4,y+h-5,2,2,'#353c40')};
 const step=Math.round(Math.sin(t)*4),bob=Math.round(Math.cos(t*2));
 for(const sign of [-1,1]){const x=48+sign*10,k=x+sign*step,y=75-Math.max(0,Math.round(Math.cos(t)*sign*2));plate(x-6,51,13,15);plate(k-6,64,13,9);plate(k-5,72,11,Math.max(8,y-64));P([[k-7,y+6],[k+6,y+6],[k+10,y+12],[k-8,y+12]],d);R(k-6,y+7,13,3,metal)}
 g.save();g.translate(0,bob);
 P([[29,28],[68,28],[74,54],[62,62],[58,71],[48,66],[38,71],[32,62],[23,54]],d);
 P([[33,32],[63,32],[68,52],[59,59],[55,66],[48,62],[40,66],[35,58],[28,52]],trim);
 P([[32,29],[64,29],[69,38],[63,51],[48,57],[33,51],[27,38]],d);
 P([[34,32],[62,32],[65,38],[60,48],[48,53],[36,48],[31,38]],metal);
 P([[34,33],[48,36],[62,33],[60,39],[48,43],[36,39]],hi);R(46,39,3,12,'#414b50');
 for(let i=0;i<3;i++){plate(35+i*2,49+i*4,26-i*4,6)}
 R(35,59,26,4,'#49392d');R(45,59,6,4,trim);
 for(const sign of [-1,1]){const x=48+sign*22,y=30;plate(x-9,y,18,13);plate(x+sign*3-6,y+10,12,13);plate(x+sign*3-6,y+21+sign*Math.round(step/2),12,12);R(x-3,y+31+sign*Math.round(step/2),7,5,'#383638')}
 // Distinct helmets retain the silhouette of each floor's armored enemy.
 P([[34,11],[40,6],[56,6],[63,13],[64,24],[58,32],[38,32],[32,24]],d);
 P([[36,13],[41,9],[55,9],[60,14],[61,23],[56,29],[40,29],[35,23]],metal);
 R(40,10,15,2,hi);R(37,18,22,4,d);R(40,19,5,1,'#e9b96b');R(51,19,5,1,'#e9b96b');R(46,15,3,13,trim);
 for(let i=0;i<4;i++)R(41+i*4,25,1,3,d);
 if(floor===6){for(const x of [34,59]){R(x,7,3,9,trim);R(x,5,3,3,'#e5bd77')}}
 else if(floor===8){P([[34,15],[26,9],[29,21],[35,25]],trim);P([[62,15],[70,9],[67,21],[61,25]],trim)}
 else if(floor===10){P([[39,10],[42,1],[48,8],[54,1],[57,10]],trim);R(46,8,4,6,'#e79c58')}
 else if(floor===15){R(34,10,28,3,trim);R(44,5,8,5,trim)}
 else if(floor===18){P([[34,12],[37,3],[43,9],[48,1],[53,9],[59,3],[62,12]],trim)}
 if(variant===1){P([[37,11],[39,4],[46,2],[49,7],[46,10]],trim);R(42,3,3,5,hi)}
 if(variant===2){P([[53,10],[59,12],[56,16],[60,20],[56,23],[54,18]],d);R(55,13,1,3,hi)}
 // Shield and sword are attached to animated arms.
 const sy=47+Math.round(step/2);P([[5,sy-10],[16,sy-15],[27,sy-10],[25,sy+13],[16,sy+23],[7,sy+13]],d);P([[8,sy-8],[16,sy-12],[24,sy-8],[22,sy+11],[16,sy+19],[10,sy+11]],metal);R(14,sy-7,4,19,trim);R(9,sy-1,14,3,trim);R(10,sy+5,3,1,hi);
 if(variant===1){P([[8,sy-5],[16,sy-9],[24,sy-5],[16,sy+1]],trim);R(15,sy-5,2,9,hi)}
 if(variant===2){P([[21,sy-9],[27,sy-10],[24,sy-3],[27,sy+1],[23,sy+5]],d);R(12,sy+8,7,2,'#353c40')}
 const wy=51-Math.round(step/2);P([[77,wy-4],[75,wy-30],[81,wy-39],[86,wy-30],[84,wy-4]],d);P([[79,wy-6],[78,wy-29],[81,wy-35],[83,wy-29],[82,wy-6]],hi);R(80,wy-28,1,18,'#747c7b');R(73,wy-4,16,4,trim);R(79,wy,4,12,'#70543b');
 // Scratches and dents remain fixed on armor rather than flickering.
 R(36,40,6,1,'#30373b');R(39,41,4,1,hi);R(57,46,3,2,'#383f43');R(58,48,3,1,hi);
 if(variant===2){P([[35,34],[41,37],[38,40],[43,45],[39,48],[36,43],[32,41]],d);R(39,44,3,1,hi)}
 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticArcherArt(e,frame=0,aim=false){
 const phase=((frame%12)+12)%12,floor=state.floor,key='archer-real/'+floor+'/'+Number(aim)+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#191e24',cloth=floorArtColors[floor-1]||'#64716a',skin='#b3aa91',leather='#68513e';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(pts,w,v)=>{g.strokeStyle=v;g.lineWidth=w;g.lineJoin='round';g.lineCap='round';g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()};
 const step=aim?0:Math.round(Math.sin(t)*5),bob=aim?0:Math.round(Math.sin(t*2));
 for(const side of [-1,1]){const x=43+side*9,k=x+side*step,foot=x+side*step*1.5,y=80-Math.max(0,Math.round(Math.cos(t)*side*3))*(aim?0:1);L([[x,53],[k,66],[foot,y]],12,d);L([[x,53],[k,66],[foot,y]],8,cloth);L([[k,67],[foot,y]],5,leather);P([[foot-5,y-2],[foot+4,y-2],[foot+8,y+5],[foot-6,y+5]],d);R(foot-4,y,9,2,'#9b8569')}
 g.save();g.translate(0,bob);
 // Quiver behind the shoulder, visible arrows and fletching.
 P([[22,18],[29,16],[39,49],[31,54]],d);P([[24,20],[29,19],[36,48],[32,50]],leather);
 for(let j=0;j<3;j++){const x=23+j*3,y=10+j*2;L([[x,y],[x+5,y+19]],1,'#d0c0a0');P([[x-2,y],[x+2,y-2],[x+4,y+5],[x,y+6]],cloth)}
 P([[30,28],[53,28],[60,42],[56,55],[59,63],[47,59],[41,64],[28,60],[31,53],[25,41]],d);
 P([[32,31],[51,31],[56,42],[52,54],[55,59],[46,56],[40,60],[31,57],[34,51],[28,41]],cloth);
 P([[32,31],[39,31],[35,48],[30,45]],'#89918a');P([[47,32],[51,33],[51,50],[45,53]],'#38474a');
 L([[31,31],[49,53]],4,leather);L([[32,31],[49,51]],1,'#a98d65');R(31,51,23,4,leather);R(40,51,6,4,'#bfaa73');R(42,52,2,2,d);
 // Hood and face; each floor keeps its distinct cloth palette.
 P([[28,23],[29,12],[39,5],[49,6],[57,14],[60,24],[54,31],[32,31]],d);
 P([[31,22],[32,14],[40,8],[48,9],[54,15],[56,24],[51,28],[34,28]],cloth);
 P([[36,16],[49,16],[53,22],[48,29],[40,29],[35,23]],skin);P([[35,16],[50,16],[51,20],[36,20]],d);R(39,18,2,1,'#d9b66f');R(47,18,2,1,'#d9b66f');R(42,23,4,2,'#776c5e');R(41,27,7,1,'#514a44');
 // Draw the arms to actual grip and string positions.
 const grip=[70,aim?39:47-step],draw=[aim?45:51,aim?39:49+step];
 for(const [pts] of [[[[52,33],[61,39],grip]],[[[31,34],[36,45],draw]]]){L(pts,10,d);L(pts,6,cloth);const end=pts[2];R(end[0]-2,end[1]-2,5,5,skin)}
 const gy=grip[1],pull=aim?draw[0]:65;
 L([[63,gy-25],[73,gy-15],[76,gy],[73,gy+15],[63,gy+25]],5,d);
 L([[63,gy-25],[73,gy-15],[76,gy],[73,gy+15],[63,gy+25]],3,'#a78457');
 L([[63,gy-25],[pull,gy],[63,gy+25]],1,'#d7cbb0');
 if(aim){L([[draw[0],gy],[86,gy]],2,'#c8bd97');P([[86,gy-3],[92,gy],[86,gy+3]],'#bfc6c5')}
 if(floor===4)R(35,34,3,5,'#9fc4dc');else if(floor===6)R(35,34,3,5,'#d6a26e');else if(floor===12)R(35,34,3,5,'#ea8b50');else if(floor===14)R(35,34,3,5,'#c0d4e2');
 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticShamanArt(e,frame=0,cast=false){
 const phase=((frame%12)+12)%12,floor=state.floor,key='shaman-real/'+floor+'/'+Number(cast)+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#181c24',cloth=floorArtColors[floor-1]||'#687463',skin='#afa58b',light='#d8c9a6';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const step=cast?0:Math.round(Math.sin(t)*4),bob=cast?0:Math.round(Math.sin(t*2));
 const magic=({4:'#9acbeb',9:'#c7d8f5',12:'#ef9c59',14:'#e4d7a8',16:'#91c7ac',18:'#e7cf83'})[floor]||'#a9d6c2';
 for(const sign of [-1,1]){const x=43+sign*9,y=78+sign*step;P([[x-4,65],[x+5,65],[x+6,y],[x+9,y+5],[x-6,y+5]],d);R(x-3,y-1,10,3,'#74634e')}
 g.save();g.translate(0,bob);
 P([[27,29],[55,29],[66,48],[64,61],[73,82],[60,79],[53,88],[43,83],[34,88],[27,81],[15,84],[23,60],[18,46]],d);
 P([[30,32],[53,32],[61,48],[60,61],[68,79],[58,76],[52,84],[43,79],[35,84],[29,77],[20,80],[27,60],[22,46]],cloth);
 P([[32,33],[39,34],[35,54],[28,75],[27,60]],'#85877e');P([[51,34],[57,43],[53,56],[60,76],[52,81],[47,57]],'#354047');
 P([[40,33],[46,33],[48,76],[43,81],[39,76]],'#514744');R(40,39,6,2,light);R(40,45,7,2,light);R(41,51,6,2,light);
 for(const [x,y] of [[28,65],[34,74],[52,66],[57,73]]){R(x,y,3,1,light);R(x+1,y+1,1,3,d)}
 R(29,54,28,4,'#4b3b30');R(40,54,7,4,'#b6a072');R(42,55,3,2,d);
 // Deep hood with narrow, weathered face and hanging cloth.
 P([[29,26],[27,17],[35,7],[43,3],[54,9],[61,20],[57,31],[52,36],[34,35]],d);
 P([[32,25],[30,18],[37,10],[43,6],[52,11],[57,20],[54,30],[50,33],[36,32]],cloth);
 P([[35,17],[49,16],[54,23],[50,30],[43,34],[36,29],[33,23]],'#303437');
 P([[37,20],[48,19],[51,24],[48,29],[43,31],[38,28]],skin);
 R(38,22,4,2,d);R(46,22,4,2,d);R(39,22,1,1,magic);R(47,22,1,1,magic);P([[43,22],[41,26],[45,27]],light);R(40,29,7,1,'#615749');
 // Staff stays attached to the right hand; the left arm extends while casting.
 const hand=cast?[65,38]:[64,49-step],left=cast?[12,34]:[23,52+step];
 P([[53,34],[59,35],[hand[0]+3,hand[1]-3],[hand[0]+3,hand[1]+4],[hand[0]-4,hand[1]+3],[50,42]],d);
 P([[54,36],[58,37],[hand[0]+1,hand[1]-2],[hand[0]+1,hand[1]+1],[hand[0]-3,hand[1]+1],[52,41]],cloth);R(hand[0]-2,hand[1]-2,5,5,skin);
 P([[30,34],[24,33],[left[0]-3,left[1]-3],[left[0]-3,left[1]+4],[left[0]+5,left[1]+4],[33,42]],d);
 P([[29,36],[25,35],[left[0]-1,left[1]-1],[left[0]+3,left[1]+2],[31,41]],cloth);R(left[0]-2,left[1]-2,5,5,skin);
 const sy=hand[1]-36;R(66,sy+8,5,70,d);R(67,sy+9,3,68,'#8b7458');R(68,sy+10,1,65,'#c2a780');
 P([[59,sy+4],[63,sy-3],[72,sy-3],[78,sy+4],[74,sy+14],[63,sy+14]],d);P([[62,sy+4],[65,sy],[71,sy],[75,sy+5],[71,sy+11],[65,sy+11]],magic);R(66,sy+2,4,3,'#eee5c8');
 if(cast){g.save();g.globalAlpha=.25;g.fillStyle=magic;g.beginPath();g.arc(68,sy+5,13,0,Math.PI*2);g.fill();g.restore();for(let i=0;i<5;i++){const a=t+i*Math.PI*2/5;R(Math.round(68+Math.cos(a)*11),Math.round(sy+5+Math.sin(a)*11),2,2,magic)}R(left[0]-4,left[1]-5,3,3,magic)}
 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticWraithArt(e,frame=0){
 const phase=((frame%12)+12)%12,floor=state.floor,key='wraith-real/'+floor+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6;
 const col=floorArtColors[floor-1]||'#8296a4',glow=({5:'#c1a6e5',9:'#b8e3f4',11:'#9ac4df',15:'#d4b7e8',17:'#d7e1df'})[floor]||'#b9d9df';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const sway=Math.round(Math.sin(t)*4),bob=Math.round(Math.cos(t)*2),d='#202a36';
 g.save();g.translate(0,bob);
 // Fading trails behind the tattered robe.
 for(let i=0;i<5;i++){const x=22+i*12,y=72+Math.round(Math.sin(t-i*.7)*5);g.globalAlpha=.12+i%2*.08;P([[x,y],[x+9,y-5],[x+13+sway,y+9],[x+3+sway,y+15]],glow)}
 g.globalAlpha=.72;
 P([[32,27],[62,27],[69,46],[66,59],[79+sway,79],[62+sway,75],[57+sway,90],[46+sway,80],[35+sway,91],[30+sway,76],[15+sway,83],[29,57],[25,43]],d);
 P([[35,30],[59,30],[65,45],[60,60],[70+sway,75],[57+sway,71],[54+sway,84],[46+sway,76],[37+sway,85],[34+sway,72],[24+sway,77],[34,57],[29,43]],col);
 P([[36,32],[43,35],[39,58],[35+sway,76],[31,58]],glow);P([[53,34],[59,38],[56,57],[61+sway,72],[51,59]],'#405366');
 g.globalAlpha=.45;P([[43,40],[51,40],[54+sway,76],[47+sway,82],[40+sway,73]],glow);
 g.globalAlpha=.9;
 // Skeletal fingers extend from separate sleeves.
 for(const side of [-1,1]){g.save();g.translate(48,0);g.scale(side,1);const y=49+side*sway;
 P([[13,33],[22,35],[27,y-7],[37,y-2],[33,y+7],[21,y+3],[12,43]],d);
 P([[15,35],[20,37],[25,y-5],[33,y],[30,y+4],[23,y+1],[15,42]],col);
 R(33,y-1,6,4,'#c4d2ce');for(let j=0;j<3;j++)R(37,y-2+j*2,5-j,1,glow);g.restore()}
 // Hood encloses a weathered skull, rather than a featureless glowing face.
 P([[29,20],[34,9],[47,3],[59,8],[67,20],[63,34],[55,40],[37,39],[29,32]],d);
 P([[32,20],[37,12],[47,7],[57,11],[63,21],[59,32],[54,35],[39,35],[33,30]],col);
 P([[37,19],[47,14],[57,19],[59,26],[54,32],[52,37],[42,37],[40,32],[35,27]],'#283440');
 P([[40,20],[47,17],[54,20],[55,26],[51,31],[50,34],[44,34],[43,31],[39,26]],'#c4cfcb');
 R(41,23,5,4,d);R(49,23,5,4,d);R(43,24,2,1,glow);R(50,24,2,1,glow);P([[47,27],[45,30],[49,30]],d);R(44,32,7,2,d);for(let i=0;i<3;i++)R(45+i*2,32,1,2,'#dfe5d9');
 if(floor===9){g.globalAlpha=.8;P([[34,15],[40,19],[33,27]],glow);P([[58,39],[64,43],[58,48]],glow)}
 if(floor===15){for(let i=0;i<4;i++){R(23+i*3,53+i*4,4,5,'#747984');R(24+i*3,54+i*4,2,3,d)}}
 if(floor===17){g.globalAlpha=.65;R(46,7,3,7,glow);R(42,10,11,2,glow)}
 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticBatArt(e,frame=0,dive=false){
 const phase=((frame%12)+12)%12,floor=state.floor,key='bat-real/'+floor+'/'+Number(dive)+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#1b1d27';
 const fur=({4:'#59616e',11:'#77665b',14:'#9caaa9'})[floor]||'#756a78',mem=({4:'#485468',11:'#68504c',14:'#82959d'})[floor]||'#61576c';
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(pts,w,v)=>{g.strokeStyle=v;g.lineWidth=w;g.lineCap='round';g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()};
 const flap=dive?-.65:Math.sin(t),span=dive?32:Math.round(39-5*Math.abs(flap)),rise=Math.round(flap*17),bob=dive?4:Math.round(Math.cos(t)*2);
 g.save();g.translate(0,bob);
 for(const side of [-1,1]){g.save();g.translate(48,0);g.scale(side,1);
 const shoulder=[7,40],elbow=[18,30+Math.round(rise*.45)],wrist=[span-6,25+rise],tip=[span+5,36+rise],digit2=[span,57+Math.round(rise*.7)],digit3=[span-13,65+Math.round(rise*.4)],digit4=[13,64];
 P([shoulder,elbow,wrist,tip,[span-4,42+rise],digit2,[span-9,49+Math.round(rise*.5)],digit3,[18,51],digit4,[5,53]],d);
 P([[9,40],elbow,wrist,[tip[0]-2,tip[1]-1],[span-7,42+rise],[digit2[0]-2,digit2[1]-3],[span-11,47+Math.round(rise*.5)],[digit3[0]-1,digit3[1]-4],[18,49],[13,60],[8,52]],mem);
 for(const end of [tip,digit2,digit3,digit4]){L([wrist,end],2,'#30323b');L([wrist,[Math.round((wrist[0]+end[0])/2),Math.round((wrist[1]+end[1])/2)]],1,'#a09289')}
 L([shoulder,elbow,wrist],4,d);L([shoulder,elbow,wrist],2,fur);R(wrist[0]-1,wrist[1]-1,3,2,'#c3ab92');
 g.restore()}
 P([[37,29],[40,21],[56,21],[60,30],[61,48],[55,62],[48,69],[41,62],[35,48]],d);
 P([[40,30],[43,24],[53,24],[57,31],[57,47],[53,58],[48,64],[43,58],[39,47]],fur);
 for(let i=0;i<6;i++){R(42+i%3*4,35+i*3,2,2,'#c1b5a1');R(43+i%3*4,37+i*3,2,1,'#45434a')}
 for(const side of [-1,1]){g.save();g.translate(48,0);g.scale(side,1);P([[5,25],[7,7],[14,12],[17,27],[12,32]],d);P([[7,23],[8,11],[12,15],[14,26]],'#9b7778');g.restore()}
 P([[36,25],[42,20],[54,20],[60,26],[58,36],[52,42],[44,42],[38,36]],d);P([[39,26],[43,23],[53,23],[57,27],[55,35],[51,39],[45,39],[40,35]],fur);
 R(41,28,4,2,'#e6ac65');R(51,28,4,2,'#e6ac65');R(46,32,4,3,'#32272c');R(43,37,10,2,d);R(44,38,2,dive?5:3,'#e0d3b3');R(50,38,2,dive?5:3,'#e0d3b3');
 for(const x of [42,52]){L([[x,58],[x-2,65],[x+2,68]],3,d);R(x,66,3,2,'#b79e83')}
 g.restore();return retainArt(customEnemyArt,key,c,96);
}
function realisticEelArt(e,frame=0,bite=false){
 const phase=((frame%12)+12)%12,floor=state.floor,key='eel-real/'+floor+'/'+Number(bite)+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=96;c.height=64;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#17262b';
 const palette=({2:['#547c73','#9bb8a0'],7:['#4d697d','#98bac3'],16:['#727b56','#c4c59c']})[floor]||['#547c73','#9bb8a0'],[skin,hi]=palette;
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const points=[];
 for(let i=0;i<18;i++){const u=i/17,x=4+i*4,y=35+Math.round(Math.sin(t-u*5)*((1-u)*10+2)*(bite?.5:1)),h=2+Math.round(u*8);points.push({x,y,h})}
 const contour=(extra)=>[...points.map(p=>[p.x,p.y-p.h-extra]),...points.slice().reverse().map(p=>[p.x,p.y+p.h+extra])];
 P(contour(2),d);P(contour(0),skin);
 // A continuous ribbon fin follows the same traveling wave as the body.
 P([...points.slice(1,16).map(p=>[p.x,p.y-p.h-1]),...points.slice(1,16).reverse().map((p)=>[p.x,p.y-p.h-4-(p.x%3)])],'#3f5756');
 P([...points.map(p=>[p.x,p.y+2]),...points.slice().reverse().map(p=>[p.x,p.y+p.h-1])],hi);
 for(let i=3;i<17;i++){const {x,y,h}=points[i];R(x,y-h+2,2,1,hi);R(x+1,y-1,2,1,'#354d49');if(i%2===0)R(x,y+3,2,1,'#d1cbb0')}
 const y=points[17].y,jaw=bite?8:2;
 P([[65,y-8],[74,y-13],[84,y-10],[93,y-5],[94,y+1],[88,y+2],[81,y+1],[74,y+8],[66,y+8]],d);
 P([[67,y-7],[75,y-10],[83,y-8],[91,y-4],[91,y],[84,y],[77,y+2],[73,y+6],[67,y+6]],skin);
 P([[71,y+3],[81,y+4],[93,y+2+jaw],[89,y+7+jaw],[78,y+8+jaw],[70,y+7]],d);
 P([[73,y+5],[82,y+6],[90,y+4+jaw],[88,y+6+jaw],[78,y+6+jaw]],hi);
 R(82,y-6,4,3,'#252525');R(83,y-6,2,1,'#edbc6e');R(91,y-3,2,1,d);
 for(let i=0;i<3;i++){R(83+i*3,y+1,1,bite?3:1,'#e1d6b5');if(bite)R(84+i*3,y+5+jaw,1,2,'#e1d6b5')}
 R(73,y-3,1,7,'#304745');R(75,y-2,1,5,'#304745');
 P([[69,y+1],[59,y+9],[63,y+12],[74,y+5]],d);P([[69,y+3],[62,y+9],[64,y+10]],skin);
 return retainArt(customEnemyArt,key,c,96);
}
function realisticScorpionArt(e,frame=0,sting=false){
 creatureAppearance(e);
 const variant=(e.appearanceSeed>>>23)%3;
 const phase=((frame%12)+12)%12,floor=state.floor,key='scorpion-real/'+floor+'/'+Number(sting)+'/'+variant+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#1c1c22';
 const [shell,hi,shade]=({6:['#9b704c','#d4aa75','#554438'],10:['#9e5039','#e6a467','#542d2d'],15:['#74717f','#b7b4c4','#3d3c4a']})[floor]||['#89644b','#c0a283','#514238'];
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(a,b,w,v)=>{g.strokeStyle=v;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()};
 // Eight legs attach to the front body; alternating footfalls keep the gait coordinated.
 for(const side of [-1,1])for(let i=0;i<4;i++){const q=t+Math.PI*((i+(side===1?1:0))%2),wave=Math.round(Math.sin(q)*5),lift=Math.round(Math.max(0,Math.cos(q))*3),a=[48+side*10,37+i*6],b=[48+side*(23+i%2*4),27+i*10+wave],z=[48+side*(37-i%2*3),32+i*12+wave-lift];
 for(const [u,v,w] of [[a,b,5],[b,z,3]]){L(u,v,w+2,d);L(u,v,w,shell);L([u[0],u[1]-1],[v[0],v[1]-1],1,hi)}R(b[0]-2,b[1]-2,4,4,shade)}
 // Segmented abdomen and smaller cephalothorax.
 P([[34,40],[62,40],[68,51],[64,69],[56,79],[40,79],[32,69],[28,51]],d);
 for(let i=0;i<5;i++){const y=43+i*6,w=30-i*3,x=48-w/2;P([[x,y],[x+w,y],[x+w-2,y+5],[x+2,y+5]],shell);R(x+3,y,w-6,1,hi);R(47,y+2,2,3,shade)}
 P([[35,27],[61,27],[66,36],[61,47],[35,47],[30,36]],d);P([[37,30],[59,30],[62,36],[59,43],[37,43],[34,36]],shell);R(39,31,18,2,hi);R(43,34,3,2,d);R(50,34,3,2,d);R(44,34,1,1,'#f3b56a');R(51,34,1,1,'#f3b56a');
 // Independently articulated pincers at the ends of the pedipalps.
 for(const side of [-1,1]){g.save();g.translate(48,0);g.scale(side,1);const v=Math.round(Math.sin(t+side*.9)*3),open=(sting?5:3+Math.round(Math.sin(t+side)*2))+variant,y=14+v;
 L([12,34],[24,25+v],9,d);L([12,34],[24,25+v],5,shell);L([24,25+v],[28,y+7],8,d);L([24,25+v],[28,y+7],4,hi);
 P([[20,y+1],[26,y-3],[34,y],[38,y+9],[34,y+16],[24,y+16],[19,y+9]],d);P([[23,y+2],[27,y],[33,y+2],[35,y+9],[31,y+13],[25,y+13],[22,y+8]],shell);R(25,y+2,6,2,hi);
 P([[24,y+3],[19-open,y-7],[21-open,y-12],[26,y-8],[29,y+2]],d);P([[32,y+2],[36+open,y-9],[39+open,y-6],[37+open,y+1],[34,y+5]],d);L([24,y],[21-open,y-7],2,hi);L([34,y],[36+open,y-6],2,hi);g.restore()}
 // Five tail segments arch over the back; the strike pose extends toward the head.
 const tail=sting?[[48,75],[61,69],[68,56],[66,43],[59,29],[51,18]]:[[48,75],[62,79],[77,70],[82,54],[76,39],[65,32]];
 for(let i=0;i<tail.length-1;i++){const a=tail[i],b=tail[i+1],w=10-i;L(a,b,w+2,d);L(a,b,w,shell);L([a[0],a[1]-2],[b[0],b[1]-2],2,hi);R(b[0]-1,b[1]-1,3,3,shade)}
 if(variant===1){R(40,52,5,3,shade);R(51,58,5,3,shade)}else if(variant===2){R(37,47,22,2,shade);R(40,59,16,2,shade)}
 const [x,y]=tail[tail.length-1];P([[x+4,y-3],[x-2,y-5],[x-9-variant*2,y-1],[x-7-variant*2,y+7],[x-3,y+8],[x-4,y+2],[x+3,y+1]],d);P([[x+2,y-2],[x-3,y-3],[x-7,y],[x-5,y+4],[x-4,y],[x+1,y]],hi);
 return retainArt(customEnemyArt,key,c,96);
}
function realisticBeetleArt(e,frame=0,charge=false){
 creatureAppearance(e);
 const variant=(e.appearanceSeed>>>23)%3;
 const phase=((frame%12)+12)%12,floor=state.floor,key='beetle-real/'+floor+'/'+Number(charge)+'/'+variant+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#181e21';
 const [shell,hi,shade]=({1:['#747c63','#b7b99a','#414b41'],9:['#658e9e','#c0e0dd','#344d60'],18:['#a48a50','#e1cc88','#594a31']})[floor]||['#71836a','#bbc5a4','#3a5044'];
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(a,b,w,v)=>{g.strokeStyle=v;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()};
 // Alternating tripod gait: three legs per side with independent joint positions.
 for(const side of [-1,1])for(let i=0;i<3;i++){
  const q=t+Math.PI*((i+(side===1?1:0))%2),swing=Math.round(Math.sin(q)*(charge?7:4)),lift=Math.round(Math.max(0,Math.cos(q))*4);
  const a=[48+side*12,35+i*13],b=[48+side*(25+i%2*4),24+i*19+swing],z=[48+side*(39-i%2*3),32+i*20+swing-lift];
  for(const [u,v,w] of [[a,b,6],[b,z,3]]){L(u,v,w+2,d);L(u,v,w,shell);L([u[0],u[1]-1],[v[0],v[1]-1],1,hi)}R(b[0]-2,b[1]-2,4,4,shade);
 }
 // Paired hardened wing covers, continuous seam and curved highlights.
 P([[32,39],[64,39],[73,49],[76,65],[68,81],[56,88],[40,88],[28,81],[20,65],[23,49]],d);
 for(const side of [-1,1]){g.save();g.translate(48,0);g.scale(side,1);
 P([[2,42],[15,43],[22,51],[25,65],[18,78],[8,84],[2,83]],shell);
 P([[4,45],[13,46],[19,53],[21,61],[15,57],[9,49]],hi);
 P([[20,65],[17,76],[8,82],[4,80],[13,74]],shade);
 for(let j=0;j<5;j++){const y=52+j*5;R(8+j%2*2,y,8,1,shade);R(8+j%2*2,y-1,4,1,hi)}
 if(floor===9){P([[5,49],[17,55],[10,65],[18,73],[7,79],[12,65]],'#d2e8dc')}
 else if(floor===18){R(9,56,8,2,hi);R(12,52,2,13,hi)}
 else{for(let j=0;j<3;j++)R(10+j*3,56+j*7,3,2,'#4a5449')}
 if(variant===1){R(12,62,5,5,hi);R(13,63,3,3,shade)}else if(variant===2){P([[5,47],[9,55],[6,63],[11,72]],shade)}
 g.restore()}
 R(47,44,2,40,d);
 // Pronotum, head, compound eyes and paired mandibles.
 P([[30,28],[66,28],[70,39],[65,48],[31,48],[26,39]],d);
 P([[33,31],[63,31],[66,39],[62,45],[34,45],[30,39]],shell);R(35,32,26,2,hi);
 P([[36,16],[60,16],[64,26],[60,36],[36,36],[32,26]],d);
 P([[38,19],[58,19],[61,26],[57,33],[39,33],[35,26]],shell);
 R(36,22,5,6,d);R(55,22,5,6,d);R(37,23,2,2,'#ecb96d');R(57,23,2,2,'#ecb96d');
 for(const side of [-1,1]){g.save();g.translate(48,0);g.scale(side,1);const wave=Math.round(Math.sin(t+side*.9)*4),jaw=(charge?6:2)+variant*2;
 L([9,20],[17,10+wave],4,d);L([17,10+wave],[25+variant*2,5+wave],2,hi);R(24+variant*2,4+wave,3,3,shell);
 P([[3,20],[8,11],[13+jaw,7],[12+jaw,14],[7,23]],d);P([[5,19],[9,13],[11+jaw,10],[8,19]],hi);g.restore()}
 return retainArt(customEnemyArt,key,c,96);
}
function realisticMimicArt(e,frame=0,reveal=true){
 const phase=((frame%12)+12)%12,floor=state.floor,key='mimic-real/'+floor+'/'+Number(reveal)+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),t=phase*Math.PI/6,d='#211d23';
 const [wood,hi,metal]=({5:['#75604a','#b4966b','#a5a39c'],12:['#594033','#926047','#806d58'],17:['#514940','#8c7d69','#aaa080']})[floor]||['#755b43','#bc9b70','#99815d'];
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)};
 const P=(pts,v)=>{g.fillStyle=v;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const L=(a,b,w,v)=>{g.strokeStyle=v;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()};
 const gap=reveal?12+Math.round((1+Math.sin(t))*7):0,top=36-gap,base=52;
 if(reveal){for(const side of [-1,1])for(let i=0;i<2;i++){const x=48+side*(15+i*7),swing=Math.round(Math.sin(t+Math.PI*i+side)*4),a=[x,70],b=[48+side*(29+i*4),77+swing],z=[48+side*(37+i*4),87-swing];L(a,b,10,d);L(a,b,6,'#805c61');L(b,z,7,d);L(b,z,4,'#ad8180');for(let j=0;j<3;j++)R(z[0]-3+j*2,z[1],1,3,'#d0bfa3')}}
 // Chest base: perspective, grain, corner hardware and the original lock.
 P([[13,base-5],[78,base-5],[84,base+4],[84,76],[77,81],[16,81],[11,75],[11,base]],d);
 P([[16,base],[77,base],[80,base+4],[80,74],[75,77],[17,77],[15,73]],wood);
 R(17,base+2,61,2,hi);R(17,73,60,3,'#45382e');
 for(let i=0;i<4;i++){const y=base+6+i*4;R(19,y,57,1,'#46372e');R(23+i*4,y-1,19,1,hi)}
 for(const x of [21,67]){R(x,base,7,25,metal);R(x+1,base+2,2,20,hi);for(let j=0;j<3;j++)R(x+4,base+4+j*8,2,2,d)}
 // Mouth appears between the hinged lid and the lower box only when revealed.
 if(reveal){P([[15,top+16],[78,top+16],[80,base+7],[17,base+7]],d);P([[19,top+18],[74,top+18],[75,base+3],[21,base+3]],'#68454e');
 for(let j=0;j<9;j++){const x=19+j*6;P([[x,top+17],[x+5,top+17],[x+3,top+24+j%2*2]],'#d8c8a7');P([[x,base+4],[x+5,base+4],[x+2,base-3-j%2*2]],'#c9ba98')}
 P([[42,base-3],[47,base-12],[53,base-8],[59,base-1],[54,base+8],[45,base+6]],'#a76b73');R(48,base-8,3,6,'#cf9190');
 }
 P([[12,top+8],[18,top],[75,top],[83,top+8],[83,top+17],[12,top+17]],d);
 P([[16,top+8],[21,top+3],[72,top+3],[79,top+9],[79,top+14],[16,top+14]],wood);R(22,top+4,49,2,hi);
 for(const x of [21,67]){R(x,top+2,7,14,metal);R(x+1,top+3,2,10,hi);R(x+4,top+10,2,2,d)}
 R(42,top+10,12,13,d);R(44,top+11,8,10,metal);R(47,top+14,2,5,d);
 return retainArt(customEnemyArt,key,c,96);
}
function paidHunterArt(e,frame=0){
 const key='paid-hunter/'+(frame%4),old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=40;c.height=48;const g=c.getContext('2d');
 const R=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 const P=(pts,col)=>{g.fillStyle=col;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const step=[0,1,0,-1][frame%4],dark='#111923',armor='#245b68',edge='#61c8c4',glow='#e46bc8';
 P([[12,8],[20,3],[28,8],[34,18],[30,37],[10,37],[6,18]],dark);
 P([[14,9],[20,5],[26,9],[31,19],[27,33],[13,33],[9,19]],armor);
 R(14,12,12,7,'#172c3a');R(16,14,8,3,glow);R(17,14,2,2,'#fff0ff');R(22,14,2,2,'#fff0ff');
 P([[8,17],[14,13],[13,27],[7,31],[4,23]],dark);P([[26,13],[33,17],[36,23],[32,31],[27,27]],dark);
 R(10,20,4,10,edge);R(27,20,4,10,edge);R(15,23,10,7,'#163e4a');R(17,25,6,2,glow);
 R(12,34,6,10+step,dark);R(23,34,6,10-step,dark);R(11,43+step,8,3,edge);R(22,43-step,8,3,edge);
 R(33,18,2,19,'#a9d8d4');R(32,15,4,5,glow);R(32,36,4,3,edge);
 return retainArt(customEnemyArt,key,c,96);
}
function customEnemy(e,frame=0){
 if(e.paidHunter)return paidHunterArt(e,frame);
 if(e.boss){const guardian=guardianSprite(state.floor,frame);if(guardian)return guardian;}
 if(!e.boss&&e.sprite==='goblin')return realisticGoblinArt(e,frame);
 if(!e.boss&&e.sprite==='flood-grub')return realisticGrubArt(e,frame);
 if(!e.boss&&e.sprite==='sewer-rat')return realisticRatArt(e,frame);
 if(!e.boss&&e.sprite==='pack-llama')return realisticLlamaArt(e,frame);
 if(!e.boss&&e.sprite==='mire-leprechaun')return realisticMireArt(e,frame);
 if(!e.boss&&e.sprite==='dingo')return realisticDingoArt(e,frame);
 if(!e.boss&&e.sprite==='skeleton')return realisticSkeletonArt(e,frame);
 if(!e.boss&&e.sprite==='spider')return realisticSpiderArt(e,frame);
 if(!e.boss&&e.sprite==='bone-champion')return realisticChampionArt(e,frame);
 if(!e.boss&&e.sprite==='archer')return realisticArcherArt(e,frame);
 if(!e.boss&&e.sprite==='shaman')return realisticShamanArt(e,frame);
 if(!e.boss&&e.sprite==='wraith')return realisticWraithArt(e,frame);
 if(!e.boss&&e.sprite==='bat')return realisticBatArt(e,frame);
 if(!e.boss&&e.sprite==='eel')return realisticEelArt(e,frame);
 if(!e.boss&&e.sprite==='scorpion')return realisticScorpionArt(e,frame);
 if(!e.boss&&e.sprite==='beetle')return realisticBeetleArt(e,frame);
 if(!e.boss&&e.sprite==='mimic')return realisticMimicArt(e,frame,true);
 const newArt=newSpeciesArt(e.sprite,frame,e);if(newArt)return newArt;
 if(['dingo','beetle','eel','bat','mimic','scorpion'].includes(e.sprite))return ecologySprite(e.sprite,frame,e);
 const floor=state.floor;
 const kind=e.boss?'guardian-'+floor:floor===3&&!e.chief?(e.sprite==='goblin'?'cage-runner':e.sprite==='sewer-rat'?'ironwhisker':null):null;
 if(!kind||(!['guardian-3','guardian-6','guardian-9','guardian-12','guardian-15','guardian-18','cage-runner','ironwhisker'].includes(kind)))return !e.boss&&floor<=2?earlyCreatureArt(e.sprite,frame):null;
 const phase=frame%4,key=kind+'/'+phase;const cached=cachedArt(customEnemyArt,key);if(cached)return cached;
 const c=document.createElement('canvas');c.width=40;c.height=48;const g=c.getContext('2d');
 const R=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 const P=(points,color)=>{g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const dark='#171b23',step=[0,1,0,-1][phase];
 const metal=(x,y,w,h,col,light)=>{R(x-1,y-1,w+2,h+2,dark);R(x,y,w,h,col);R(x+1,y+1,w-2,2,light);R(x+w-2,y+3,1,h-4,'#242c37')};
 if(kind==='ironwhisker'){
 P([[2,32],[8,26],[25,26],[36,31],[37,39],[12,42],[4,37]],dark);
 R(8,29,23,10,'#777c82');metal(13,27,13,8,'#505a66','#b7b9ae');R(27,29,9,8,'#9d8b7b');R(30,27,4,5,'#a99b8a');R(34,32,2,2,'#efb34c');R(4,37,5,2,'#a99b8a');R(10,39+step,5,3,'#555760');R(26,39-step,5,3,'#555760');
 }else if(kind==='guardian-6'){
 for(let i=0;i<4;i++){const y=24+i*4;P([[18,y],[8,y-8+step],[2,y+5],[5,y+7],[11,y-3],[18,y+4]],dark);P([[22,y],[32,y-8-step],[38,y+5],[35,y+7],[29,y-3],[22,y+4]],dark);R(5,y+3,3,2,'#8eaa76');R(32,y+3,3,2,'#8eaa76')}
 P([[12,9],[28,9],[34,21],[29,34],[11,34],[6,21]],dark);P([[14,11],[26,11],[31,21],[27,30],[13,30],[9,21]],'#4c6650');R(16,12,8,13,'#72845e');R(15,27,10,9,'#293c37');for(let i=0;i<3;i++){R(13+i*6,29,3,3,'#e0b85e')}R(16,36,2,6,'#c1cbb1');R(23,36,2,6,'#c1cbb1');
 }else if(kind==='guardian-9'){
 P([[20,3],[32,12],[29,24],[37,43],[25,39],[20,46],[14,39],[4,43],[11,24],[8,12]],dark);
 P([[20,6],[29,13],[25,25],[31,38],[23,35],[20,42],[16,35],[10,39],[15,25],[11,13]],'#44637f');R(15,13,10,10,'#acc6ce');R(16,17,3,2,'#17273f');R(22,17,3,2,'#17273f');P([[11,11],[15,2],[19,9],[23,1],[27,9],[31,5],[29,13]],'#b8ccd5');R(5,26+step,4,9,'#a4dce8');R(32,26-step,4,9,'#a4dce8');
 }else{
 const pip=kind==='guardian-3',runner=kind==='cage-runner',bell=kind==='guardian-18',fire=kind==='guardian-12',mag=kind==='guardian-15';
 const col=pip||runner?'#796d4a':fire?'#803b33':mag?'#65546f':'#86734e',hi=pip||runner?'#c4ad75':fire?'#ee9856':mag?'#c0a4d8':'#e7ce82';
 R(12,34,7,10+step,dark);R(22,34,7,10-step,dark);metal(13,35,5,7+step,col,hi);metal(23,35,5,7-step,col,hi);
 P([[12,18],[28,18],[33,32],[27,38],[13,38],[7,32]],dark);metal(12,20,16,14,col,hi);R(17,23,6,8,'#2b2830');
 metal(9,19,6,12,col,hi);metal(26,19,6,12,col,hi);metal(13,7,14,12,pip||runner?'#738052':col,hi);
 R(15,12,3,2,fire?'#ffd16b':'#edc36d');R(22,12,3,2,fire?'#ffd16b':'#edc36d');R(18,16,4,2,dark);
 if(pip){R(12,3,16,3,hi);R(12,0,3,5,hi);R(19,0,3,5,hi);R(25,0,3,5,hi);metal(2,18,5,23,'#63533e',hi)}
 else if(runner){metal(31,15,3,22,'#65717a','#c1c4b8')}
 else if(fire){for(let i=0;i<3;i++){R(5+i*12,5+(i%2)*3,4,7,'#ad5034');R(6+i*12,3+(i%2)*3,2,5,'#ffb75a')}metal(34,13,3,27,col,hi)}
 else if(mag){metal(2,18,7,18,col,hi);R(3,22,5,2,'#bdb5bf');metal(33,11,4,28,col,hi)}
 else if(bell){P([[31,7],[35,7],[38,18],[39,21],[27,21],[29,18]],hi);R(32,21,2,3,'#b49c64');metal(32,24,3,17,col,hi)}
 }
 return retainArt(customEnemyArt,key,c,96);
}
const floorArtColors=['#727d71','#739e88','#9b8c65','#688ba9','#8c779f','#bc9565','#517f8c','#939c78','#8ea8c6','#b56342','#788d9a','#cf7853','#86a7a3','#a6b8d0','#a18cae','#648f82','#9292a4','#d1b16a'];
function nativeFloorEnemy(e,frame=0){
 if(state.floor<4||e.boss||e.localBoss)return null;
 const phase=frame%4,key='floor-v2/'+state.floor+'/'+e.sprite+'/'+phase,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),col=floorArtColors[state.floor-1],d='#151923',bone='#c8c4af',hi='#e4c68d',step=[0,2,0,-2][phase];
 const R=(x,y,w,h,v)=>{g.fillStyle=v;g.fillRect(x,y,w,h)},P=(p,v)=>{g.fillStyle=v;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 if(e.sprite==='spider'){
  for(let i=0;i<4;i++)for(const sign of [-1,1]){g.save();g.translate(32,0);g.scale(sign,1);const y=23+i*7,z=step*(i%2?1:-1);P([[10,y],[21,y-9+z],[30,y+2],[28,y+7],[20,y-2+z],[5,y+10]],d);P([[11,y],[21,y-6+z],[26,y+3],[20,y+1+z],[7,y+8]],col);g.restore()}
  P([[17,9],[44,9],[51,22],[46,39],[32,44],[18,39],[12,22]],d);P([[20,12],[41,12],[47,23],[42,35],[32,39],[22,35],[16,23]],col);
  for(let j=0;j<5;j++){R(24,15+j*4,15,1,'#a2a496');R(31,15+j*4,2,2,d)}
  P([[22,36],[42,36],[45,46],[37,53],[27,53],[19,46]],d);R(24,40,16,7,col);for(let j=0;j<4;j++)R(24+j*4,42,2,2,'#f7ac5c');P([[23,48],[29,49],[26,58]],bone);P([[35,49],[41,48],[38,58]],bone);
 }else if(e.sprite==='wraith'){
  P([[32,3],[48,18],[44,30],[61,55],[48,50],[42,61],[33,53],[23,61],[17,50],[3,57],[19,30],[16,18]],d);
  P([[32,7],[43,19],[40,31],[52,49],[42,45],[39,54],[32,48],[24,54],[21,44],[12,49],[24,30],[21,19]],col);
  P([[27,15],[37,15],[42,23],[38,35],[32,39],[26,35],[22,23]],'#202b39');P([[27,19],[37,19],[38,28],[32,33],[26,28]],bone);
  R(27,23,4,3,d);R(33,23,4,3,d);R(28,24,2,1,'#a1e8ea');R(34,24,2,1,'#a1e8ea');R(30,29,4,2,d);
  for(const sign of [-1,1]){g.save();g.translate(32,0);g.scale(sign,1);P([[12,28],[21,35],[29,35],[25,40],[18,39],[10,34+step],[4,42+step]],col);R(5,35+step,3,6,bone);g.restore()}
 }else{
  const skeleton=e.sprite==='skeleton',archer=e.sprite==='archer',mage=e.sprite==='shaman',champ=e.sprite==='bone-champion';
  for(let i=0;i<2;i++){const x=21+i*14,y=43+(i?step:-step);R(x-2,y,10,15,d);R(x,y,6,11,skeleton?bone:col);R(x+1,y+4,3,1,hi);R(x-2,y+11,12,4,d);R(x,y+12,7,1,col)}
  if(mage){P([[19,25],[45,25],[52,55],[40,58],[32,54],[24,58],[12,55]],d);P([[22,27],[42,27],[46,53],[35,51],[32,55],[28,51],[18,53]],col);R(29,28,6,24,'#514b55');R(30,30,4,17,hi)}
  else if(skeleton){R(29,23,6,20,bone);for(let i=0;i<4;i++){R(21+i%2,25+i*4,22-i%2*2,2,bone);R(30,27+i*4,4,2,d)}P([[22,39],[42,39],[38,46],[26,46]],bone);R(30,40,4,3,d)}
  else{P([[18,23],[46,23],[53,39],[43,49],[21,49],[11,39]],d);P([[21,26],[43,26],[47,39],[40,45],[24,45],[17,39]],col);R(23,28,18,2,hi);R(25,35,14,2,d);R(20,42,24,2,'#665441');R(29,41,6,4,hi)}
  for(const x of [13,44]){R(x,26,7,15,d);R(x+1,28,5,10,skeleton?bone:col);R(x+2,38,4,4,bone)}
  P([[23,6],[40,6],[45,13],[43,23],[37,27],[27,27],[21,23],[19,13]],d);P([[24,9],[39,9],[42,14],[40,21],[36,24],[28,24],[24,21],[22,14]],skeleton?bone:col);R(25,15,5,4,d);R(34,15,5,4,d);R(26,16,2,2,'#f3b65e');R(35,16,2,2,'#f3b65e');R(30,20,4,2,d);for(let i=0;i<3;i++)R(28+i*3,23,1,2,d);
  if(archer){P([[48,9],[57,15],[61,28],[57,42],[48,49],[46,46],[53,40],[57,28],[53,17]],hi);R(48,12,1,34,bone);R(31,29,28,2,hi);P([[59,27],[63,30],[59,33]],bone);R(12,20,4,20,'#68523d')}
  else if(mage){P([[18,10],[32,0],[47,10],[43,13],[21,13]],col);R(16,11,32,3,hi);R(51,13,3,43,'#84694d');P([[48,7],[54,3],[60,7],[58,15],[50,15]],d);R(51,7,6,5,'#bce7df');R(53,8,2,2,'#f7f3c6')}
  else if(champ){P([[5,24],[16,21],[24,26],[22,43],[14,51],[6,43]],d);P([[8,27],[16,24],[21,28],[19,41],[14,47],[9,41]],col);R(13,28,3,15,hi);R(9,33,11,3,hi);P([[49,9],[55,5],[60,11],[56,35],[50,35]],bone);R(46,34,14,3,hi);R(51,37,4,12,'#725740');R(21,6,22,3,hi)}
  else{R(51,19,4,29,bone);R(48,36,10,3,hi);R(51,39,4,11,'#715a48')}
  if(!skeleton){const mark=state.floor%4;R(29,30,6,2,hi);if(mark===0)R(31,29,2,7,hi);else if(mark===1)R(29,33,6,2,hi);else if(mark===2){R(29,33,2,4,hi);R(33,33,2,4,hi)}else R(31,33,2,2,hi)}
 }
 return retainArt(customEnemyArt,key,c,96);
}
function enemyArtFilter(e){
 if(e.boss)return 'hue-rotate('+([0,42,95,320,240,35][Math.floor(state.floor/3)-1]||0)+'deg) saturate(1.25)';
 return state.floor<=2?'none':'hue-rotate('+mobHues[state.floor-1]+'deg) saturate(1.35)';
}
function guardianTileZone(a,x,y){
 if(!a||x<a.x||y<a.y||x>=a.x+a.w||y>=a.y+a.h)return null;
 const u=x-a.x,v=y-a.y,cx=Math.floor(a.w/2),cy=Math.floor(a.h/2),edge=Math.min(u,v,a.w-1-u,a.h-1-v);
 const gate=a.gates?.[0],vertical=!gate||gate.y<a.y||gate.y>=a.y+a.h;
 if(Math.abs(u-cx)<=1&&Math.abs(v-cy)<=1)return 'dais';
 if(vertical?u===cx:v===cy)return 'aisle';
 if(edge===0)return (u+v)%3===0?'pillar':'border';
 if(edge===1&&(u+v)%4===0)return 'fixture';
 return 'field';
}
function guardianGateOrientation(a,g){
 return g.x<a.x||g.x>=a.x+a.w?'vertical':'horizontal';
}
function paintGuardianArchitecture(g,k,zone,px,py,color,seed){
 const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(px+x,py+y,w,h)};
 const L=(x,y,a,b,c)=>{g.strokeStyle=c;g.beginPath();g.moveTo(px+x,py+y);g.lineTo(px+a,py+b);g.stroke()};
 const dark='#171c24',metal='#5d5a51',light=color;
 if(zone==='aisle'){R(0,0,32,32,'#171a203a');R(2,2,28,1,light+'88');R(2,29,28,1,light+'88');R(14,14,4,4,light+'66')}
 if(zone==='dais'){R(0,0,32,32,'#19192077');R(1,1,30,2,light+'99');R(1,29,30,2,light+'66');R(6,6,20,20,light+'22');g.strokeStyle=light;g.strokeRect(px+10,py+10,12,12)}
 if(zone==='border'||zone==='pillar'){R(1,1,30,30,dark+'88');R(3,3,26,2,light+'77');R(3,27,26,2,light+'55')}
 if(zone!=='pillar'&&zone!=='fixture')return;
 if(k===0){R(5,7,22,20,dark);for(let i=0;i<5;i++){R(7+i*4,7,2,20,metal);R(7+i*4,7,1,20,light)}R(13,15,6,6,'#a89058');R(15,16,2,3,dark)}
 else if(k===1){for(let i=0;i<4;i++){const x=6+i*5,y=12+(i%2)*5;R(x,y,6,10,'#344a38');R(x+1,y+1,4,7,'#839575');R(x+2,y+2,2,3,light)}L(2,4,30,28,light+'88');L(30,4,2,28,light+'88')}
 else if(k===2){R(6,5,20,22,dark);R(8,7,16,18,'#45677f');L(9,8,23,23,light);L(18,8,13,17,'#d0e2e8');L(13,17,22,20,'#d0e2e8')}
 else if(k===3){R(6,8,20,18,'#38272a');for(let i=0;i<4;i++){R(8+i*4,11,2,12,'#ca613b');R(8+i*4,13+Math.floor(seed*5),1,6,'#ffd08a')}R(5,7,22,2,metal)}
 else if(k===4){R(7,4,18,24,'#332d40');R(9,6,14,20,'#625672');R(15,8,2,16,light);R(11,12,10,2,light);R(11,20,10,2,light+'88')}
 else if(k===5){R(12,5,8,3,metal);R(9,8,14,5,light);R(7,13,18,9,'#8e794b');R(5,22,22,3,light);R(14,25,4,3,'#d9bf7b')}
}
function paintGuardianBoundary(x,y,px,py){
 const a=state.arena,theme=guardianThemes[state.floor];if(!a||!theme)return;
 const outer=x>=a.x-1&&x<=a.x+a.w&&y>=a.y-1&&y<=a.y+a.h;
 if(!outer||inArena(x,y))return;
 // Existing maps may not have purpose-built perimeter walls; decorate only actual wall tiles.
 ctx.save();ctx.fillStyle=theme.floor+'dd';ctx.fillRect(px+1,py+1,30,30);
 ctx.fillStyle=theme.color+'88';ctx.fillRect(px+3,py+4,26,2);ctx.fillRect(px+3,py+25,26,2);
 paintGuardianArchitecture(ctx,theme.kind,'pillar',px,py,theme.color,0);ctx.restore();
}
function paintGuardianGate(x,y,px,py){
 const a=state.arena,theme=guardianThemes[state.floor];if(!a||!theme)return;
 const closed=!!bossFight,g={x,y},vertical=guardianGateOrientation(a,g)==='vertical';
 ctx.save();ctx.translate(px+16,py+16);if(vertical)ctx.rotate(Math.PI/2);ctx.translate(-16,-16);
 ctx.fillStyle='#27232b';ctx.fillRect(0,0,32,5);ctx.fillRect(0,27,32,5);
 ctx.fillStyle=theme.color;ctx.fillRect(0,2,32,2);ctx.fillRect(0,28,32,2);
 ctx.fillStyle=theme.floor;ctx.fillRect(2,5,4,22);ctx.fillRect(26,5,4,22);
 for(let i=0;i<5;i++){const x=7+i*4;ctx.fillStyle=theme.color+'cc';ctx.fillRect(x,5,2,closed?22:5);if(!closed)ctx.fillRect(x,22,2,5)}
 ctx.fillStyle=closed?'#de795d':'#a9c495';ctx.fillRect(14,1,4,3);ctx.restore();
}
function paintArenaTile(x,y,px,py,seed){
 const theme=guardianThemes[state.floor];if(!theme)return;
 ctx.fillStyle=theme.floor+'bb';ctx.fillRect(px,py,32,32);
 ctx.strokeStyle=theme.color;ctx.globalAlpha=.65;
 const k=theme.kind;
 if(k===0){ctx.fillStyle=theme.color;ctx.fillRect(px+5,py,2,32);ctx.fillRect(px+25,py,2,32);ctx.fillRect(px+5,py+14,22,2)}
 if(k===1){ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+32,py+32);ctx.moveTo(px+32,py);ctx.lineTo(px,py+32);ctx.stroke();ctx.strokeRect(px+8,py+8,16,16)}
 if(k===2){ctx.beginPath();ctx.moveTo(px+16,py+2);ctx.lineTo(px+30,py+16);ctx.lineTo(px+16,py+30);ctx.lineTo(px+2,py+16);ctx.closePath();ctx.stroke()}
 if(k===3){for(let i=0;i<5;i++){ctx.fillStyle=theme.color;ctx.fillRect(px+3+(i*7)%25,py+3+(i*11)%25,2,2)}}
 if(k===4){ctx.strokeRect(px+4,py+4,24,24);ctx.strokeRect(px+10,py+10,12,12)}
 if(k===5){ctx.beginPath();ctx.arc(px+16,py+16,10,0,Math.PI*2);ctx.stroke();ctx.fillStyle=theme.color;ctx.fillRect(px+15,py+8,2,16)}
 ctx.globalAlpha=1;
 const zone=guardianTileZone(state.arena,x,y);if(zone)paintGuardianArchitecture(ctx,k,zone,px,py,theme.color,seed);
}
// Dingo poses: twelve pixel-aligned frames, diagonal gait and separate bite posture.
function dingoPose(frame=0,attack=false){
 const phase=((Math.floor(Number.isFinite(frame)?frame:0)%12)+12)%12,t=phase*Math.PI/6;
 const bob=attack?2:Math.round(Math.cos(t*2)),tail=Math.round(Math.sin(t-.8)*4);
 const legs=[0,1,2,3].map(i=>{
  const far=i<2,hind=i%2===0,x=hind?(far?25:23):(far?51:49);
  const q=t+((far===hind)?Math.PI:0),stride=attack?(hind?-3:6):Math.round(Math.sin(q)*6);
  const lift=attack?(hind?0:3):Math.round(Math.max(0,Math.cos(q))*4);
  return {far,hind,x,hipY:36+bob,kneeX:x+(hind?-4:2)+Math.round(stride*.5),kneeY:46+bob,footX:x+stride,footY:58-lift};
 });
 return {phase,bob,tail,headX:attack?4:0,headY:attack?3:0,jaw:attack?6:0,legs};
}
function realisticDingoArt(e,frame=0,attack=false){
 creatureAppearance(e);const variant=(e.appearanceSeed>>>23)%3,pose=dingoPose(frame,attack),key='dingo-real-v3/'+variant+'/'+pose.phase+'/'+Number(attack);
 const old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=80;c.height=64;const g=c.getContext('2d');
 const R=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 const P=(pts,col)=>{g.fillStyle=col;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const d='#202026',fur=['#ae8051','#c49a65','#89745a'][variant],hi=['#e1b77a','#e7ca91','#c6aa85'][variant],shadow=['#785437','#8b603e','#554d43'][variant],cream='#d8c5a0';
 const leg=l=>{
  const {x,hipY,kneeX,kneeY,footX,footY,far}=l;
  P([[x-4,hipY],[x+4,hipY],[kneeX+3,kneeY],[footX+3,footY-3],[footX+5,footY],[footX-5,footY],[kneeX-3,kneeY]],d);
  P([[x-2,hipY+2],[x+2,hipY+2],[kneeX+1,kneeY],[footX+2,footY-3],[footX-2,footY-2],[kneeX-1,kneeY]],far?shadow:fur);
  R(footX-3,footY-2,6,1,far?shadow:cream);
 };
 pose.legs.filter(l=>l.far).forEach(leg);
 g.save();g.translate(0,pose.bob);
 // Bushy tail, tucked waist, deep chest and layered guard hairs.
 P([[20,31],[12,29],[5,21+pose.tail],[2,20+pose.tail],[3,29+pose.tail],[9,37],[18,42]],d);
 P([[19,32],[12,31],[6,24+pose.tail],[6,29+pose.tail],[11,35],[18,39]],shadow);
 P([[6,24+pose.tail],[10,29+pose.tail],[14,33],[10,32],[5,28+pose.tail]],cream);
 P([[14,32],[21,23],[32,23],[44,21],[53,24],[58,34],[54,43],[46,46],[36,43],[31,37],[24,44],[16,42],[12,37]],d);
 P([[17,32],[23,26],[33,26],[44,24],[51,27],[55,34],[51,42],[45,43],[37,41],[31,34],[24,41],[18,39],[15,36]],fur);
 P([[20,30],[26,26],[34,27],[44,25],[50,28],[43,31],[32,30],[24,34]],hi);
 P([[18,37],[25,36],[31,34],[36,38],[45,40],[53,34],[51,42],[45,43],[37,41],[31,37],[24,41]],cream);
 for(let i=0;i<12;i++){const x=22+i*2,y=28+(i*5)%8;R(x,y,2,1,shadow);R(x+1,y-1,1,1,hi)}
 // Pointed ears, sloped canine forehead, tapered muzzle and separate lower jaw.
 g.save();g.translate(pose.headX,pose.headY);
 const ear=[0,-2,2][variant];
 P([[45,29],[49,20],[54,13],[55,4+ear],[61,12],[65,7+ear],[69,18],[68,25],[74,28],[75,34],[69,38],[60,35],[54,41],[48,38]],d);
 P([[48,29],[52,21],[57,16],[56,8+ear],[61,15],[65,11+ear],[67,19],[65,25],[72,29],[72,33],[67,35],[60,32],[54,38],[50,36]],fur);
 P([[57,12+ear],[58,18],[61,16]],shadow);P([[65,15+ear],[64,21],[67,19]],shadow);
 P([[59,26],[64,27],[72,29],[72,33],[67,35],[60,32]],cream);
 R(64,22,3,2,d);R(65,22,1,1,'#f1c16d');R(72,28,3,3,d);
 if(pose.jaw){P([[61,31],[73,32],[73,38+pose.jaw],[67,40+pose.jaw],[61,36]],d);P([[64,34],[71,35],[70,38+pose.jaw],[66,39+pose.jaw],[63,36]],'#825050');R(67,33,2,4,cream);R(70,37+pose.jaw,2,2,cream)}
 else {R(63,34,8,1,d);R(67,35,2,1,cream)}
 R(62,29,1,1,shadow);R(65,30,1,1,shadow);g.restore();g.restore();
 pose.legs.filter(l=>!l.far).forEach(leg);
 return retainArt(customEnemyArt,key,c,96);
}
function ecologySprite(kind,frame=0,e=null){
 if(kind==='dingo'&&e)creatureAppearance(e);
 const variant=kind==='dingo'&&e?(e.appearanceSeed>>>23)%3:0;
 const key='ecology/'+kind+'/'+variant+'/'+frame%4,old=cachedArt(customEnemyArt,key);if(old)return old;
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
 const r=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)},p=(pts,col)=>{g.fillStyle=col;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const d='#171820',bone='#dfcfab',eye='#ffb45a',s=[0,2,0,-2][frame%4],col=({dingo:'#b18453',beetle:'#718b65',eel:'#719da1',bat:'#807198',mimic:'#9b7047',scorpion:'#b17d58'})[kind]||'#777';
 if(kind==='dingo'){
 // Four-phase quadruped gait, with articulated hocks and opposite diagonal pairs.
 const phase=((frame%4)+4)%4,steps=[-5,0,5,0],lift=[0,3,0,0];
 const bob=[0,-1,0,1][phase],ear=[0,-3,3][variant],tail=[0,-3,4][variant];
 const leg=(x,y,offset,far,hind)=>{
  const q=(phase+offset)%4,dx=steps[q],foot=57-lift[q],shade=far?'#493b32':'#997044';
  const knee=x+(hind?-4:2)+Math.round(dx*.45);
  p([[x-3,y],[x+4,y],[knee+3,y+9],[x+dx+2,foot-3],[x+dx+4,foot],[x+dx-4,foot],[knee-3,y+10]],d);
  p([[x-1,y+2],[x+2,y+2],[knee+1,y+9],[x+dx+1,foot-3],[x+dx-1,foot-2],[knee-1,y+9]],shade);
  r(x+dx-2,foot-2,5,1,far?'#6f5740':'#c69b65');
 };
 // Far-side legs are occluded by the torso, not four parallel sticks.
 leg(20,38+bob,2,true,true);leg(43,38+bob,0,true,false);
 g.save();g.translate(0,bob);
 p([[18,28],[11,26],[5,19+tail],[2,18+tail],[3,26+tail],[9,35],[17,39]],d);
 p([[17,29],[10,28],[5,22+tail],[6,27+tail],[11,33],[17,35]],'#88613d');
 p([[13,31],[20,24],[30,25],[39,22],[46,24],[48,36],[42,43],[34,43],[29,37],[22,43],[15,41],[11,36]],d);
 p([[15,31],[21,26],[31,27],[39,24],[45,27],[45,36],[40,41],[34,40],[29,35],[22,40],[16,39],[14,35]],'#a67848');
 p([[18,30],[24,27],[33,29],[40,26],[43,28],[36,31],[27,30],[21,34]],'#d4ad73');
 p([[17,37],[24,35],[30,34],[34,38],[40,38],[43,34],[40,41],[34,40],[29,37],[22,41]],'#d9bd8d');
 p([[38,27],[43,18],[47,13],[48,5+ear],[53,12],[56,8+ear],[59,20],[58,25],[63,28],[63,34],[57,37],[49,34],[45,39],[39,37]],d);
 p([[41,27],[46,19],[49,16],[49,9+ear],[52,15],[56,12+ear],[57,21],[56,25],[61,29],[60,33],[54,34],[49,31],[45,35],[41,35]],'#bd905b');
 p([[49,12+ear],[50,18],[52,16]],'#664b3a');p([[55,15+ear],[55,21],[57,20]],'#76503c');
 p([[48,27],[53,28],[60,30],[60,33],[54,34],[49,31]],'#e0c69a');
 r(53,23,3,2,'#342620');r(54,23,1,1,eye);r(60,28,3,3,d);
 r(55,33,6,1,'#392d27');r(57,34,1,2,bone);
 for(const [x,y] of [[20,29],[24,30],[28,29],[33,30],[37,27],[42,30],[45,23],[47,25],[17,34],[23,36]]){r(x,y,2,1,'#805736');r(x+1,y-1,1,1,'#c89b63')}
 g.restore();
 leg(18,38+bob,0,false,true);leg(41,38+bob,2,false,false);
 }else if(kind==='bat'){
 for(const sign of [-1,1]){g.save();g.translate(32,0);g.scale(sign,1);p([[1,30],[12,12+s],[27,7+s],[31,36],[23,28],[18,44],[11,34],[4,48]],d);p([[4,29],[13,16+s],[26,11+s],[27,29],[22,24],[17,37],[11,29],[5,41]],col);for(let j=0;j<3;j++)p([[5,30],[13+j*6,17+s],[11+j*5,31],[8,33]],'#51475f');g.restore()}
 p([[24,24],[26,10],[31,20],[36,10],[39,25],[42,42],[32,52],[22,42]],d);r(27,25,10,18,col);r(27,28,3,2,eye);r(34,28,3,2,eye);r(28,36,8,4,d);r(29,36,2,5,bone);r(34,36,2,5,bone);
 }else if(kind==='eel'){
 for(let i=0;i<9;i++){const x=3+i*6,y=34+Math.round(Math.sin(i*.85+frame*Math.PI/2)*7);r(x,y,10,10,d);r(x+1,y+1,9,7,col);r(x+2,y+1,5,2,'#b0c9b7');if(i%2===0)p([[x+1,y],[x+4,y-6],[x+7,y]],'#45636b')}
 const y=34+Math.round(Math.sin(8*.85+frame*Math.PI/2)*7);r(51,y-2,12,12,d);r(52,y,9,8,col);r(57,y+1,3,2,eye);r(57,y+5,6,2,d);r(59,y+5,1,3,bone);
 }else if(kind==='mimic'){
 r(6,25,52,33,d);r(9,28,46,27,col);r(11,47,42,5,'#694a36');for(let x=12;x<55;x+=12){r(x,29,2,25,'#503a30');r(x+2,29,1,22,'#c99a60')}p([[5,23],[10,12],[53,12],[60,24],[56,32],[8,32]],d);r(11,15,42,7,'#ae824e');r(9,23,46,3,'#d2a56a');r(8,31,48,12+s,'#261d29');for(let i=0;i<9;i++){p([[11+i*5,31],[14+i*5,31],[13+i*5,37]],bone);p([[11+i*5,42+s],[14+i*5,42+s],[12+i*5,37+s]],bone)}r(28,17,8,11,'#c9a34f');r(31,20,2,5,d);r(11,28,3,2,eye);r(50,28,3,2,eye);
 }else{
 for(let i=0;i<4;i++){let y=27+i*6;for(const sign of [-1,1]){g.save();g.translate(32,0);g.scale(sign,1);p([[10,y],[20,y-6+s*(i%2?1:-1)],[30,y+6],[28,y+9],[19,y],[9,y+4]],d);p([[13,y],[20,y-3],[27,y+6],[24,y+4],[19,y]],col);g.restore()}}
 p([[20,18],[44,18],[49,30],[45,48],[32,56],[19,48],[15,30]],d);p([[22,21],[42,21],[45,31],[41,45],[32,51],[23,45],[19,31]],col);r(31,23,2,26,d);for(let i=0;i<5;i++){r(23,25+i*4,7,1,'#a9b395');r(34,25+i*4,6,1,'#a9b395')}r(24,13,16,10,d);r(26,14,12,8,col);r(27,17,3,2,eye);r(34,17,3,2,eye);
 if(kind==='scorpion'){p([[32,51],[45,53],[55,45],[57,30],[52,18],[47,16],[45,10],[50,6],[57,10],[62,26],[60,48],[49,59],[32,59]],d);r(50,20,5,9,col);r(53,33,5,10,col);r(43,50,9,5,col);for(const x of [3,47]){p([[x,9],[x+12,9],[x+15,22],[x+8,28],[x,22]],d);r(x+3,12,9,10,col);r(x+6,9,3,7,d)}}
 }
 return retainArt(customEnemyArt,key,c,96);
}
function enemySprite(e){if(e.boss)return e.sprite||'bone-champion';return e.sprite||'skeleton'}
const enemyMotion=new WeakMap();
const mobWalkRows=['sewer-rat','goblin','skeleton','archer','shaman','bone-champion','spider','spider-boss','wraith'];
const mobWalkAtlas=new Image();
mobWalkAtlas.src='mob-walk.png';
function sampleEnemyStep(m,now){
  const t=Math.min(1,Math.max(0,(now-m.start)/m.duration));
  const ease=t*t*(3-2*t);
  return {x:m.fromX+(m.x-m.fromX)*ease,y:m.fromY+(m.y-m.fromY)*ease,phase:m.phase+ease*m.cycles};
}
function creatureInjuryProfile(e){
 const base=enemySprite(e);
 if(e.hostileCrawler)return {color:'#c77965',dark:'#713f39',motion:'recoil'};
 if(/drone|golem|automaton/.test(base))return {color:'#e7bd70',dark:'#514539',motion:'jolt'};
 if(/skeleton|bone/.test(base))return {color:'#ded6bd',dark:'#706b60',motion:'jolt'};
 if(/wraith|ghost|specter|phantom/.test(base))return {color:'#b9d8f0',dark:'#566786',motion:'drift'};
 if(/grub|ooze|slime/.test(base))return {color:'#a5c971',dark:'#4f6639',motion:'squash'};
 if(/spider|beetle|scorpion|mite|crab/.test(base))return {color:'#c8ad81',dark:'#625344',motion:'squash'};
 return {color:'#c77965',dark:'#713f39',motion:'recoil'};
}
function creatureInjuryLevel(e){
 const ratio=Number.isFinite(e.hp)&&Number.isFinite(e.max)&&e.max>0?Math.max(0,Math.min(1,e.hp/e.max)):1;
 return ratio<=.25?3:ratio<=.5?2:ratio<=.75?1:0;
}
function creatureInjuryPose(level,phase,motion,reduced=false){
 if(reduced||level<=0)return {x:0,y:0,rotation:0,sx:1,sy:1};
 const limp=Math.sin(phase*Math.PI*2),severity=Math.min(3,level)/3;
 if(motion==='drift')return {x:limp*severity,y:Math.abs(limp)*2*severity,rotation:0,sx:1,sy:1};
 if(motion==='squash')return {x:0,y:0,rotation:0,sx:1+.06*severity*limp,sy:1-.07*severity};
 if(motion==='jolt')return {x:Math.round(limp*severity*2),y:0,rotation:limp*.035*severity,sx:1,sy:1};
 return {x:0,y:Math.abs(limp)*2*severity,rotation:limp*.075*severity,sx:1,sy:1-.04*severity};
}
function drawCreatureInjury(e,w,h,age){
 const level=creatureInjuryLevel(e),profile=creatureInjuryProfile(e);
 if(age>=0&&age<260&&!ambientMotion.matches){
  const p=age/260;
  ctx.save();ctx.globalAlpha=(1-p)*.85;ctx.fillStyle=profile.color;
  for(let i=0;i<5;i++){const a=i*2.399+e.x*.7;ctx.fillRect(Math.round(Math.cos(a)*(w*.18+p*9)),Math.round(-h*.45+Math.sin(a)*(h*.12+p*7)),2,2)}
  ctx.restore();
 }
 if(level)paintCreatureWounds(ctx,level,profile,w,h);
}
function paintCreatureWounds(g,level,profile,w,h){
 g.save();g.globalAlpha=.72;
 for(let i=0;i<level;i++){const sign=i%2?1:-1,x=Math.round(sign*w*(.09+i*.025)),y=Math.round(-h*(.40+i*.09));g.fillStyle=profile.dark;g.fillRect(x,y,3,2);g.fillRect(x+1,y+2,2,2);g.fillStyle=profile.color;g.fillRect(x+1,y,2,1)}
 g.restore();
}
function creatureLightSample(x,y,now){
 const cx=visualX??state.x,cy=visualY??state.y,reduced=ambientMotion.matches;
 if(state.chapter!=='mine')return {brightness:1,dx:0,dy:0,strength:0};
 let strongest=0,sx=x,sy=y;
 for(const l of creatureFrameLights){
  const dx=x-l.x,dy=y-l.y,d=Math.abs(dx)+Math.abs(dy);
  if(d>2)continue;
  if(!wallFixtureReach(l,{x,y},(a,b)=>!sightOpaque(a,b)))continue;
  const v=(1-d/3)*l.pulse;if(v>strongest){strongest=v;sx=l.x;sy=l.y}
 }
 const distance=Math.hypot(x-cx,y-cy),radius=state.torchTurns>0?7:5;
 if(state.torchTurns>0&&distance<radius&&torchReaches(x,y)){
  const v=(1-distance/radius)*fieldLightPulse(now,0,0,reduced);
  if(v>strongest){strongest=v;sx=cx;sy=cy}
 }
 const dx=x-sx,dy=y-sy,mag=Math.hypot(dx,dy)||1;
 return {brightness:Math.max(.68,Math.min(1.24,1-lightShade(distance,radius,strongest)+strongest*.24)),dx:dx/mag,dy:dy/mag,strength:strongest};
}
function creatureSpriteFilter(base,light,extra=''){
 return [base==='none'?'':base,'brightness('+light.brightness.toFixed(2)+')',extra].filter(Boolean).join(' ')||'none';
}
function paintCreatureShadow(x,y,w,h,light){
 ctx.save();
 // Constrain projected shadows to the creature's revealed tile.
 const px=Math.floor(x/TILE)*TILE,py=Math.floor(y/TILE)*TILE;
 ctx.beginPath();ctx.rect(px,py,TILE,TILE);ctx.clip();
 if(light.strength>.05){
  const reach=Math.min(10,h*.2)*light.strength;
  ctx.fillStyle='rgba(0,0,0,'+(.18+light.strength*.18).toFixed(2)+')';
  ctx.beginPath();ctx.ellipse(x+light.dx*reach,y+light.dy*reach,w*.32,Math.max(2,Math.min(7,h*.11)),Math.atan2(light.dy,light.dx),0,Math.PI*2);ctx.fill();
 }
 ctx.fillStyle='#0009';ctx.beginPath();ctx.ellipse(x,y,w*.26,Math.max(2,Math.min(6,h*.09)),0,0,Math.PI*2);ctx.fill();ctx.restore();
}
function safeCreatureInterpolation(from,to,walkable){
 const dx=to.x-from.x,dy=to.y-from.y,distance=Math.hypot(dx,dy);
 if(distance>1.65)return false;
 // Do not cut a corner after rapid consecutive turns or reveal a hidden origin.
 if(Math.abs(dx)>.04&&Math.abs(dy)>.04)return false;
 for(let i=0;i<=4;i++){const p=i/4;if(!walkable(Math.round(from.x+dx*p),Math.round(from.y+dy*p)))return false}
 return true;
}
function prepareEnemyPose(e,now=performance.now()){
  const base=enemySprite(e),rat=base==='sewer-rat',spider=base.includes('spider');
  let m=enemyMotion.get(e);
  if(!m){
    m={x:e.x,y:e.y,fromX:e.x,fromY:e.y,start:now,duration:1,cycles:0,phase:0,facing:1,hp:e.hp,hit:-Infinity};
    enemyMotion.set(e,m);
  }
  let pose=sampleEnemyStep(m,now);
  if(m.x!==e.x||m.y!==e.y){
    const dx=e.x-pose.x,dy=e.y-pose.y,distance=Math.hypot(dx,dy);
    if(e.x!==m.x)m.facing=e.x>m.x?1:-1;
    m.x=e.x;m.y=e.y;m.start=now;
    const smooth=safeCreatureInterpolation(pose,e,(x,y)=>!solid(x,y)&&fieldSight(x,y));
    m.fromX=smooth?pose.x:e.x;m.fromY=smooth?pose.y:e.y;
    m.phase=pose.phase%1;
    m.duration=!smooth?1:Math.max(90,Math.min(380,distance*(rat?210:spider?255:290)));
    m.cycles=!smooth?0:distance*(rat?1.5:spider?1:.5);
    pose=sampleEnemyStep(m,now);
  }
  if(!fieldSight(Math.round(pose.x),Math.round(pose.y))){m.fromX=m.x=e.x;m.fromY=m.y=e.y;m.start=now;m.duration=1;m.cycles=0;pose=sampleEnemyStep(m,now)}
  if(e.hp<m.hp)m.hit=now;
  m.hp=e.hp;
  return {now,base,rat,spider,m,pose};
}
function drawEnemy(e,prepared=prepareEnemyPose(e)){
 const {now,base,rat,spider,m,pose}=prepared;
  const x=pose.x*TILE+16,y=pose.y*TILE+27;
  const strike=Math.max(0,1-(now-(e.attackAt??-1000))/180);
  const {w,h}=creatureRenderSize(e);
  const light=creatureLightSample(e.x,e.y,now);
  paintCreatureShadow(x,y,w,h,light);
  ctx.save();const dxAttack=state.x-e.x,dyAttack=state.y-e.y,attackDistance=Math.max(1,Math.hypot(dxAttack,dyAttack));const lunge=ambientMotion.matches?0:Math.sin(Math.PI*strike)*7;ctx.translate(Math.round(x+dxAttack/attackDistance*lunge),Math.round(y+dyAttack/attackDistance*lunge));
  const progress=Math.max(0,Math.min(1,(now-m.start)/m.duration));
  if(!rat&&!ambientMotion.matches)ctx.rotate(.065*Math.sign(m.x-m.fromX)*Math.sin(Math.PI*progress));
  if(rat||base==='eel'||base==='flood-grub'||base==='pack-llama'||/dingo|hound|jackal|salamander|stalker/.test(base))ctx.scale(m.facing,1);
  if(!ambientMotion.matches&&!e.hostileCrawler){
    const idle=progress>=1?Math.sin(now/380+e.x*1.7+e.y*.9):0;
    const spectral=/wraith|ghost|phantom|specter/.test(base), ooze=/grub|slime|ooze/.test(base), insect=/spider|beetle|scorpion|mite/.test(base);
    if(spectral){ctx.translate(0,-2-Math.round(idle*2));ctx.scale(1+idle*.025,1-idle*.025)}
    else if(ooze){ctx.scale(1+idle*.06+strike*.045,1-idle*.06-strike*.045)}
    else if(insect){ctx.scale(1+strike*.08,1-strike*.06);ctx.translate(0,-Math.round(Math.abs(idle)))}
    else ctx.scale(1+idle*.014,1-idle*.025);
  }
  const injury=creatureInjuryPose(creatureInjuryLevel(e),progress<1?pose.phase:now/850,creatureInjuryProfile(e).motion,ambientMotion.matches);ctx.translate(injury.x,injury.y);ctx.rotate(injury.rotation);ctx.scale(injury.sx,injury.sy);
  const hitAge=now-m.hit,hitFlash=hitAge<120;
  if(hitAge>=0&&hitAge<240&&!ambientMotion.matches){const p=Math.sin(Math.PI*hitAge/240),kind=creatureInjuryProfile(e).motion;if(kind==='squash')ctx.scale(1+.13*p,1-.14*p);else if(kind==='drift'){ctx.translate(0,-3*p);ctx.scale(1-.06*p,1+.08*p)}else{ctx.translate(-m.facing*3*p,0);ctx.rotate(-m.facing*.08*p)}}
  ctx.filter=creatureSpriteFilter(creatureAppearanceFilter(e,enemyArtFilter(e)),light);
  const row=mobWalkRows.indexOf(base),frame=ambientMotion.matches?0:!e.boss&&base==='ink-ooze'?Math.floor(now/110+e.x+e.y)%12:!e.boss&&['prism-moth','crypt-moth'].includes(base)?Math.floor(now/60+e.x+e.y)%12:!e.boss&&['signal-drone','beacon-drone'].includes(base)?Math.floor(now/85+e.x+e.y)%12:!e.boss&&base==='bat'?Math.floor(now/65+e.x+e.y)%12:!e.boss&&base==='eel'?Math.floor(now/90+e.x+e.y)%12:!e.boss&&base==='wraith'?Math.floor(now/130+e.x+e.y)%12:Math.floor(pose.phase*12+.5)%12,original=(!e.boss&&strike>0&&base==='sewer-rat'?realisticRatArt(e,frame,true):!e.boss&&strike>0&&base==='goblin'?realisticGoblinArt(e,frame,true):!e.boss&&strike>0&&base==='pack-llama'?realisticLlamaArt(e,frame,true):!e.boss&&strike>0&&base==='dingo'?realisticDingoArt(e,frame,true):!ambientMotion.matches&&!e.boss&&strike>0&&base==='mire-leprechaun'?realisticMireArt(e,frame,true):!ambientMotion.matches&&!e.boss&&!e.passiveGrub&&strike>0&&base==='flood-grub'?realisticGrubArt(e,frame,true):!e.boss&&strike>0&&['rope-stalker','ember-salamander','ash-jackal'].includes(base)?realisticPredatorArt(base,frame,true,e):!e.boss&&strike>0&&base==='ink-ooze'?realisticOozeArt(base,frame,true,e):!e.boss&&strike>0&&['rust-mite','sluice-crab','salt-crawler'].includes(base)?realisticShellArt(base,frame,true,e):!e.boss&&strike>0&&['prism-moth','crypt-moth'].includes(base)?realisticMothArt(base,frame,true,e):!e.boss&&strike>0&&['ticket-automaton','resonance-automaton'].includes(base)?realisticAutomatonArt(base,frame,true,e):!e.boss&&strike>0&&['copper-golem','judgment-golem'].includes(base)?realisticGolemArt(base,frame,true,e):!e.boss&&strike>0&&['signal-drone','beacon-drone'].includes(base)?realisticDroneArt(base,frame,true,e):!e.boss&&strike>0&&['mire-toad','blackwater-toad','rail-hound'].includes(base)?realisticBeastArt(base,frame,true,e):!e.boss&&base==='mimic'?realisticMimicArt(e,frame,strike>0||progress<1||Math.hypot(state.x-e.x,state.y-e.y)<=3):!e.boss&&strike>0&&base==='beetle'?realisticBeetleArt(e,frame,true):!e.boss&&strike>0&&base==='scorpion'?realisticScorpionArt(e,frame,true):!e.boss&&strike>0&&base==='eel'?realisticEelArt(e,frame,true):!e.boss&&strike>0&&base==='bat'?realisticBatArt(e,frame,true):!e.boss&&strike>0&&base==='archer'?realisticArcherArt(e,frame,true):!e.boss&&strike>0&&base==='shaman'?realisticShamanArt(e,frame,true):customEnemy(e,frame))||nativeFloorEnemy(e,frame);
  if(e.hostileCrawler&&e.profile){ctx.filter=creatureSpriteFilter('none',light);const dx=m.x-m.fromX,dy=m.y-m.fromY,dir=Math.abs(dx)>Math.abs(dy)?'side':dy<0?'up':'down';ctx.save();if(dir==='side'&&dx<0)ctx.scale(-1,1);ctx.drawImage(crawlerPose(dir,progress<1?Math.floor(pose.phase*16)%16:0,e.profile,e.profile.gear),-12,-32,24,32);ctx.restore()}else if(original){ctx.filter=creatureSpriteFilter(creatureAppearanceFilter(e),light);ctx.drawImage(detailedCreatureArt(e,original),-w/2,-h+3,w,h)}else if(['flood-grub','mire-leprechaun','pack-llama'].includes(base)){
    const wave=Math.sin(pose.phase*2*Math.PI);ctx.scale((base==='mire-leprechaun'?m.facing:1)*(1+.055*wave),1-.05*wave);
    spriteDraw(base,0,-2-Math.abs(wave)*1.5,w,h);
  }else if(row>=0&&mobWalkAtlas.complete&&mobWalkAtlas.naturalWidth){
    ctx.drawImage(mobWalkAtlas,frame*64,row*64,64,64,-w/2,-2-h+TILE*.18,w,h);
  }else spriteDraw(base,0,-2,w,h);
  ctx.filter='none';
  drawCreatureInjury(e,w,h,hitAge);
  if(hitFlash){ctx.fillStyle=creatureInjuryProfile(e).color;ctx.fillRect(-w/4,-h*.48,2,1)}
  if(!original&&state.floor===3&&!e.boss){ctx.fillStyle='#b9aa83';ctx.fillRect(-7,-12,14,2);ctx.fillRect(-5,-17,2,5);ctx.fillRect(5,-17,2,5)}
  if(!original&&e.boss&&state.floor===3){ctx.fillStyle='#bba16b';ctx.fillRect(-10,-19,20,3);ctx.fillRect(-2,-30,4,9);ctx.fillRect(-6,-27,12,3)}
  ctx.restore();
  if(e.localBoss){ctx.save();ctx.font='bold 10px monospace';ctx.textAlign='center';ctx.fillStyle='#171015';ctx.fillRect(x-24,y-h-18,48,12);ctx.fillStyle='#e6c47d';ctx.fillText('MINIBOSS',x,y-h-9);ctx.restore()}
  if(e.hp<e.max||e.boss||e.localBoss){const barY=y-h-3,bw=Math.max(16,Math.min(40,Math.round(w*.72)));ctx.fillStyle='#160e12';ctx.fillRect(x-bw/2-1,barY-1,bw+2,5);ctx.fillStyle='#552728';ctx.fillRect(x-bw/2,barY,bw,3);ctx.fillStyle=e.boss?'#e2a65f':'#d45a55';ctx.fillRect(x-bw/2,barY,bw*Math.max(0,Math.min(1,e.hp/e.max)),3)}
}

const ambientMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const ambientColors=['#c6b08a','#80c5b9','#c1a477','#8fbce1','#a69ac9','#e2a86b','#72b5c5','#c0ba85','#a4c6e8','#f19a58','#a4b8c9','#f2a067','#8dc5bd','#b8d1e8','#c1a7d7','#83bc9c','#a8a8d5','#e6c77a'];
// HD-2D masonry: bounded, immutable geometry with three early-floor palettes.
const wallReliefCache=new Map();
const wallReliefPalettes=Object.freeze([
 ['#77736b','#c1b49a','#49494b','#272a32','#55535a','#41434a','#48484d','#67625d','#242731','#171d25','#524c46','#655d51','#9c8d75','#191e28','#3b3c43'],
 ['#516e73','#9bc4c4','#34494f','#20383e','#41616a','#354e54','#3c575d','#57787b','#192e36','#11262f','#395559','#46656a','#79a2a0','#152b33','#344b53'],
 ['#71665b','#c4ad8c','#49403c','#302b2c','#61534b','#48403c','#554942','#796657','#28252a','#201d23','#5b4b41','#685346','#aa9071','#251f22','#403638']
].map(p=>Object.freeze(p)));
function wallReliefRects(edges,variant=0,floor=1){
 const paletteIndex=Number.isInteger(floor)&&floor>=1&&floor<=3?floor-1:0;
 const p=wallReliefPalettes[paletteIndex];
 const key=(edges.south?1:0)+(edges.west?2:0)+(edges.east?4:0)+8*(variant&1)+16*paletteIndex;
 if(wallReliefCache.has(key))return wallReliefCache.get(key);
 const r=[],add=(x,y,w,h,color)=>r.push({x,y,w,h,color:p[color]});
 const {south,west,east}=edges;
 // A lit top plane, darker bevel and a recessed lower masonry face.
 add(0,0,32,5,0);add(0,0,32,1,1);add(0,5,32,3,2);
 if(south){
  add(0,8,32,20,3);add(0,8,32,2,4);
  for(let row=0;row<2;row++){
   const y=11+row*8,offset=row?6:0;
   for(let x=-offset;x<32;x+=12){
    const a=Math.max(0,x+1),b=Math.min(32,x+11);
    if(b>a){add(a,y,b-a,6,(variant+row)%2?5:6);add(a,y,b-a,1,7);add(a,y+5,b-a,1,8)}
   }
  }
  add(0,28,32,4,9);add(0,28,32,1,10);
 }
 if(west){add(0,6,3,26,11);add(0,6,1,26,12)}
 if(east){add(29,6,3,26,13);add(29,6,1,26,14)}
 const result=Object.freeze(r.map(rect=>Object.freeze(rect)));wallReliefCache.set(key,result);return result;
}
function paintFirstFloorRelief(g,px,py,edges,variant,floor=1){
 for(const r of wallReliefRects(edges,variant,floor)){g.fillStyle=r.color;g.fillRect(px+r.x,py+r.y,r.w,r.h)}
}
function discoveredWallEdges(grid,visibility,x,y){
 const discoveredFloor=(a,b)=>!!visibility[b]?.[a]&&[1,3].includes(grid[b]?.[a]);
 return {south:discoveredFloor(x,y+1),west:discoveredFloor(x-1,y),east:discoveredFloor(x+1,y)};
}
function paintRaisedWall(x,y,seed){
 const px=x*TILE,py=y*TILE,R=(a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(px+a,py+b,w,h)};
 const exposed=tile(x,y+1)===1||tile(x,y+1)===3;
 if(tile(x,y-1)===0){paintWallCrown(ctx,px,py,floorArchitecture[(state.floor-1)%18][0],Math.floor(seed*12))}R(0,0,32,3,'#d2c6a83b');R(0,3,32,2,'#161a21aa');
 if(exposed){R(0,8,32,24,'#14192360');for(let row=0;row<3;row++){const y0=9+row*7;R(0,y0,32,1,'#10141bdd');R(0,y0+1,32,1,'#b5aa8c28');for(let k=0;k<3;k++)R((k*12+(row%2)*6)%32,y0+1,1,6,'#10141ba8')}R(0,30,32,2,'#10141be6');}
 if(tile(x-1,y)!==2){R(0,3,2,29,'#c4b69b42');R(2,5,2,27,'#11151b7a')}
 if(tile(x+1,y)!==2)R(29,4,3,28,'#10141b95');
 if(seed>.82)R(5,5,3,2,'#d1c3a85e');
 if(state.floor>=1&&state.floor<=3&&state.chapter==='mine'){
  const edges=discoveredWallEdges(tiles,seen,x,y);
  if(edges.south||edges.west||edges.east)paintFirstFloorRelief(ctx,px,py,edges,Math.floor(seed*12),state.floor);
 }
}
// Ground-level trim is authored per early biome, cached and confined to known tiles.
const earlyFloorTrimCache=new Map();
function earlyFloorTrimEdges(grid,visibility,x,y){
 const wall=(a,b)=>visibility[b]?.[a]===true&&grid[b]?.[a]===2;
 return {north:wall(x,y-1),west:wall(x-1,y),east:wall(x+1,y),south:wall(x,y+1)};
}
function earlyFloorTrimRects(floor,edges,variant=0){
 if(!Number.isInteger(floor)||floor<1||floor>3)return [];
 const mask=Number(!!edges.north)+2*Number(!!edges.west)+4*Number(!!edges.east)+8*Number(!!edges.south);
 const parity=variant&1,key=(floor-1)*32+mask+16*parity;
 if(earlyFloorTrimCache.has(key))return earlyFloorTrimCache.get(key);
 const rects=[],add=(x,y,w,h,color)=>rects.push(Object.freeze({x,y,w,h,color}));
 const [shadow,base,light,detail]=[
  ['#252932','#575248','#82765f','#3d3a36'],
  ['#192e35','#38565c','#729a99','#223d43'],
  ['#28262a','#514841','#a28a6c','#332e2e']
 ][floor-1];
 // Draw small curb/metal coping highlights, leaving the walkable center unobstructed.
 if(edges.north){
  add(0,0,32,5,shadow);add(0,1,32,3,base);add(0,1,32,1,light);
  for(let x=parity?3:7;x<30;x+=8){
   if(floor===1)add(x,2,1,2,detail);
   else if(floor===2){add(x,2,3,2,detail);add(x,4,3,1,shadow);}
   else {add(x,2,2,2,detail);add(x,2,1,1,light);}
  }
 }
 if(edges.west){add(0,5,3,22,shadow);add(0,5,1,22,light);for(let y=8;y<26;y+=7)add(1,y,2,1,detail);}
 if(edges.east){add(29,5,3,22,shadow);add(30,5,1,22,base);for(let y=8;y<26;y+=7)add(29,y,2,1,detail);}
 if(edges.south){add(0,29,32,3,shadow);add(0,29,32,1,base);if(floor===3)add(4,30,24,1,detail);}
 const frozen=Object.freeze(rects);earlyFloorTrimCache.set(key,frozen);return frozen;
}
function paintEarlyFloorTrim(g,floor,x,y,grid,visibility){
 if(visibility[y]?.[x]!==true||grid[y]?.[x]!==1||floor<1||floor>3)return;
 const edges=earlyFloorTrimEdges(grid,visibility,x,y);
 if(!edges.north&&!edges.south&&!edges.east&&!edges.west)return;
 for(const r of earlyFloorTrimRects(floor,edges,(x+y)&1)){g.fillStyle=r.color;g.fillRect(x*32+r.x,y*32+r.y,r.w,r.h);}
}
function paintTileDepth(x,y){
 if(tile(x,y)!==1)return;
 const px=x*TILE,py=y*TILE;
 const north=tile(x,y-1)===2,west=tile(x-1,y)===2,east=tile(x+1,y)===2,south=tile(x,y+1)===2;
 // Stepped contact shadows retain the pixel grid without extra gradients.
 if(north){ctx.fillStyle='#00000080';ctx.fillRect(px,py,TILE,4);ctx.fillStyle='#00000050';ctx.fillRect(px,py+4,TILE,4);ctx.fillStyle='#00000028';ctx.fillRect(px,py+8,TILE,4)}
 if(west){ctx.fillStyle='#00000044';ctx.fillRect(px,py,3,TILE);ctx.fillStyle='#00000020';ctx.fillRect(px+3,py,3,TILE)}
 if(east){ctx.fillStyle='#00000028';ctx.fillRect(px+TILE-3,py,3,TILE)}
 if(!north&&!west&&tile(x-1,y-1)===2){ctx.fillStyle='#00000026';ctx.fillRect(px,py,5,3);ctx.fillRect(px,py+3,3,2)}
 if(!north&&!east&&tile(x+1,y-1)===2){ctx.fillStyle='#00000022';ctx.fillRect(px+TILE-5,py,5,3);ctx.fillRect(px+TILE-3,py+3,3,2)}
 ctx.fillStyle='#ffffff0b';
 if(south)ctx.fillRect(px,py+TILE-2,TILE,1);
}
function environmentWeather(chapter,floor){
 if(chapter==='surface')return 'rain';
 if(chapter!=='mine')return null;
 return ['dust','drip','dust','sparks','dust','sparks','drip','dust','mist','embers','sparks','embers','drip','dust','mist','drip','mist','embers'][floor-1]||null;
}
function weatherParticle(kind,seed,time,reduced){
 const p=reduced?(seed%19)/19:(time+seed*.137)%1;
 if(kind==='rain')return {x:Math.floor((seed%23+8*p)%24),y:Math.floor(p*23),w:1,h:5,alpha:.13};
 if(kind==='drip')return {x:seed%23,y:Math.floor(p*24),w:1,h:3,alpha:.25*Math.sin(p*Math.PI)};
 if(kind==='embers')return {x:Math.floor(seed%17+Math.sin(p*6)*3+3),y:Math.floor(23*(1-p)),w:2,h:2,alpha:.45*Math.sin(p*Math.PI)};
 if(kind==='sparks')return {x:Math.floor(seed%18+4*p),y:Math.floor(seed%18+4*p),w:2,h:1,alpha:p<.22?.5*(1-p/.22):0};
 if(kind==='mist')return {x:Math.floor(p*10),y:seed%19,w:12,h:3,alpha:.09*Math.sin(p*Math.PI)};
 return {x:Math.floor(p*20),y:Math.max(0,Math.floor(seed%19+3*Math.sin(p*6))),w:1,h:1,alpha:.22*Math.sin(p*Math.PI)};
}
function drawEnvironmentWeather(camX,camY,zoom,now,zoomY=zoom){
 const kind=environmentWeather(state.chapter,state.floor);if(!kind||state.chapter==='surface'&&!state.introComplete)return;
 const x0=Math.max(0,Math.floor(camX/TILE)),y0=Math.max(0,Math.floor(camY/TILE)),x1=Math.min(W,Math.ceil((camX+canvas.width/zoom)/TILE)),y1=Math.min(H,Math.ceil((camY+canvas.height/zoomY)/TILE));
 const color=({rain:'#9ab4c5',drip:'#92c2ca',embers:'#f1a35c',sparks:'#d5d6b1',mist:'#adc8d0',dust:'#b6a48a'})[kind],reduced=ambientMotion.matches;
 ctx.save();ctx.fillStyle=color;
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  if(!seen[y]?.[x]||tile(x,y)!==1)continue;
  const seed=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(state.floor,83492791))>>>0;
  if(seed%(kind==='rain'?3:11)!==0)continue;
  const p=weatherParticle(kind,seed,now/(kind==='rain'?850:2400),reduced);
  if(p.alpha<=0)continue;ctx.globalAlpha=p.alpha;ctx.fillRect(x*TILE+4+p.x,y*TILE+3+p.y,p.w,p.h);
 }
 ctx.restore();
}
function drawAmbient(camX,camY,zoom,now,zoomY=zoom){
 if(state.chapter!=='mine')return;
 const width=canvas.width/zoom,height=canvas.height/zoomY,color=ambientColors[state.floor-1]||ambientColors[0];
 const x0=Math.max(0,Math.floor(camX/TILE)),y0=Math.max(0,Math.floor(camY/TILE));
 const x1=Math.min(W,Math.ceil((camX+width)/TILE)),y1=Math.min(H,Math.ceil((camY+height)/TILE));
 const time=ambientMotion.matches?0:now*.001;
 ctx.save();
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  if(!seen[y]?.[x]||tile(x,y)!==1)continue;
  const seed=((x*73856093^y*19349663^state.floor*83492791)>>>0)%101;
  if(seed>8)continue;
  const px=x*TILE+((seed*7)%24)+4,py=y*TILE+((seed*11)%24)+4;
  const phase=(time*.45+seed*.13)%1;
  ctx.globalAlpha=.12+.3*Math.sin(phase*Math.PI);
  ctx.fillStyle=color;
  if([2,7,13,16].includes(state.floor)){ctx.fillRect(px,py+Math.floor(phase*7),2,3);ctx.fillRect(px-2,py+6,6,1)}
  else if([10,12,18].includes(state.floor)){ctx.fillRect(px+Math.floor(Math.sin(phase*6)*3),py-Math.floor(phase*12),2,2)}
  else{ctx.fillRect(px+Math.floor(Math.sin(phase*6)*4),py-Math.floor(phase*8),2,1)}
 }
 ctx.restore();
}
let cameraX=null,cameraY=null,cameraTime=0;
// Fixed north-up, three-quarter overhead field projection. Simulation remains on square tiles.
function explorationCamera(x,y,width,height,zoom,tileSize,chapter){
 const tilt=chapter==='mine'||chapter==='surface'||chapter==='descent'?.84:1;
 const scaleX=zoom,scaleY=zoom*tilt;
 // Pixel-align the projected origin; the hero follows the interpolated walk position directly.
 const camX=Math.round((x*tileSize+tileSize/2-width/(2*scaleX))*scaleX)/scaleX;
 const camY=Math.round((y*tileSize+tileSize*.55-height*.54/scaleY)*scaleY)/scaleY;
 return {camX,camY,scaleX,scaleY,width:width/scaleX,height:height/scaleY};
}
function paintDepthQueue(queue){queue.sort((a,b)=>a.y-b.y||a.order-b.order);for(const entry of queue)entry.paint()}
// Contact shadows are ground-plane pixels, not additional scenery or collision.
const sceneryShadowFootprints=Object.freeze([
 [5,23,23,7],[7,22,21,8],[4,24,25,6],
 [4,23,25,7],[5,24,23,6],[3,23,27,7],
 [4,22,25,8],[6,23,22,7],[5,22,24,8]
].map(p=>Object.freeze(p)));
function paintSceneryContactShadow(g,x,y,art){
 const p=Number.isInteger(art)?sceneryShadowFootprints[art]:null;
 if(!p)return false;
 const [left,top,w,h]=p,px=x*32,py=y*32;
 // Stepped pixel edges and a darker contact core; all pixels remain in this tile.
 g.fillStyle='#080b1240';g.fillRect(px+left,py+top+1,w,h-2);
 g.fillStyle='#080b1270';g.fillRect(px+left+2,py+top,w-4,h);
 g.fillStyle='#080b12a0';g.fillRect(px+left+4,py+top+1,w-8,h-3);
 return true;
}
function wallCapProfile(kind){
 if(['water','lock','channel'].includes(kind))return ['#172c33','#3c6266','#86aaa5','rib'];
 if(['rail','circuit','copper','furnace','platform'].includes(kind))return ['#20252a','#55575c','#a99c7d','bolt'];
 if(['archive','plank'].includes(kind))return ['#262321','#6a5540','#a4906b','plank'];
 if(['mirror','watch','tribunal','bell'].includes(kind))return ['#262a38','#555b70','#a6aab9','inlay'];
 return ['#171b23','#64636a','#a49b86','stone'];
}
function paintWallCrown(g,px,py,kind,variant){
 const [dark,mid,light,detail]=wallCapProfile(kind);
 const R=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(px+x,py+y,w,h)};
 R(0,-8,32,8,dark);R(0,-8,32,3,mid);R(0,-8,32,1,light);R(0,-4,32,2,mid);
 if(detail==='bolt'){for(const x of [4,27]){R(x,-7,2,2,dark);R(x,-7,1,1,light)}}
 else if(detail==='rib'){for(let x=4;x<32;x+=8)R(x,-7,1,5,light)}
 else if(detail==='plank'){R(10,-7,1,5,dark);R(22,-7,1,5,dark)}
 else if(detail==='inlay'){R(4,-5,24,1,light)}
 else{R(variant%2?12:19,-7,1,5,dark);R(3+variant%5,-6,4,1,light)}
}
function paintForegroundWall(x,y){
 paintWallCrown(ctx,x*TILE,y*TILE,floorArchitecture[(state.floor-1)%18][0],(x+y)%12);
}

function drawFieldLoot(e){
 const x=e.x*TILE,y=e.y*TILE;
 ctx.save();ctx.translate(x,y);
 ctx.fillStyle='#00000066';ctx.fillRect(7,25,19,3);ctx.fillRect(10,28,13,1);
 if(e.droppedBag){
   ctx.fillStyle='#30231d';ctx.fillRect(10,13,13,13);ctx.fillRect(12,10,9,5);
   ctx.fillStyle='#765037';ctx.fillRect(11,15,11,10);ctx.fillStyle='#a77b50';ctx.fillRect(12,15,3,8);
   ctx.fillStyle='#503424';ctx.fillRect(20,16,2,9);ctx.fillRect(14,23,6,2);
   ctx.fillStyle='#d2ad75';ctx.fillRect(12,13,9,2);ctx.fillRect(16,11,2,5);
   ctx.fillStyle='#e4c68e';ctx.fillRect(16,17,1,4);
 }else{
   ctx.fillStyle='#30271e';ctx.fillRect(7,14,19,12);
   ctx.fillStyle='#775133';ctx.fillRect(8,18,17,7);ctx.fillStyle='#a77b49';ctx.fillRect(9,14,15,4);
   ctx.fillStyle='#c7a15e';ctx.fillRect(9,13,15,2);ctx.fillRect(9,17,2,8);ctx.fillRect(22,17,2,8);
   ctx.fillStyle='#ebc77a';ctx.fillRect(15,17,4,5);ctx.fillStyle='#3d2b20';ctx.fillRect(16,19,2,2);
 }
 ctx.restore();
}
let lastExplorationScene=null,roomFadeStarted=-Infinity;
function explorationSceneKey(s){
 if(s.hall)return [s.floor,s.chapter,'hall',s.hall.index,s.hall.wing||'main'].join('/');
 if(s.cityInterior)return [s.floor,s.chapter,'city',s.cityInterior.id].join('/');
 return [s.floor,s.chapter,'field'].join('/');
}
function roomFadeAlpha(elapsed,reduced=false,scene=''){
 if(reduced||elapsed<0||elapsed>=240)return 0;
 // The stairwell and safe rooms remain readable throughout entry. Other cuts retain their prior fade.
 const visibleEntry=scene.includes('/descent/')||scene.includes('/hall/');
 return Math.pow(1-elapsed/240,1.6)*(visibleEntry?.38:.96);
}
function doorwayOpening(motion,door,now,reduced=false){
 if(!motion||motion.returning||motion.nx!==door.x||motion.ny!==door.y)return 0;
 if(reduced)return 1;
 const p=Math.max(0,Math.min(1,(now-motion.start)/motion.duration));
 return Math.max(0,Math.min(1,(p-.15)/.7));
}
function draw(){
 const now=performance.now(),scene=explorationSceneKey(state);
 if(lastExplorationScene!==null&&scene!==lastExplorationScene){const sameSanctuary=!!state.hall&&lastExplorationScene.split('/').slice(0,4).join('/')===scene.split('/').slice(0,4).join('/');roomFadeStarted=sameSanctuary?-Infinity:now;}
 lastExplorationScene=scene;
 drawExplorationScene();
 const alpha=roomFadeAlpha(now-roomFadeStarted,ambientMotion.matches,scene);
 if(alpha>0){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=alpha;ctx.fillStyle='#07090e';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.restore()}
}
function drawExplorationScene(){if(interiorSite()){drawCityInterior();return}if(state.hall){drawHall();return}ctx.clearRect(0,0,canvas.width,canvas.height);if(visualFloor!==state.floor||visualX===null){visualX=state.x;visualY=state.y;visualFloor=state.floor;cameraX=null}let zoom=fieldZoom;const now=performance.now();
cameraX=visualX;cameraY=visualY;cameraTime=now;
const {camX,camY,scaleY:zoomY}=explorationCamera(cameraX,cameraY,canvas.width,canvas.height,zoom,TILE,state.chapter);ctx.imageSmoothingEnabled=false;ctx.save();ctx.scale(zoom,zoomY);ctx.translate(-camX,-camY);if(state.chapter==='surface'&&!ambientMotion.matches&&now<surfaceQuakeUntil){const fade=(surfaceQuakeUntil-now)/1600;ctx.translate(Math.sin(now/27)*3*fade,Math.cos(now/39)*2*fade)}for(let y=Math.max(0,Math.floor(camY/TILE)-2);y<Math.min(H,Math.ceil((camY+canvas.height/zoomY)/TILE)+2);y++)for(let x=Math.max(0,Math.floor(camX/TILE)-2);x<Math.min(W,Math.ceil((camX+canvas.width/zoom)/TILE)+2);x++){if(!seen[y][x]){ctx.fillStyle='#030609';ctx.fillRect(x*TILE,y*TILE,TILE,TILE)}else {drawTile(x,y,tiles[y][x]);if(state.chapter==='mine'){paintTileDepth(x,y);paintEarlyFloorTrim(ctx,state.floor,x,y,tiles,seen)}}}
paintFieldLighting(camX,camY,zoom,now,zoomY);
drawRelay();
drawAmbient(camX,camY,zoom,now,zoomY);
drawEnvironmentWeather(camX,camY,zoom,now,zoomY);
const viewLeft=Math.floor(camX/TILE)-2,viewTop=Math.floor(camY/TILE)-2,viewRight=Math.ceil((camX+canvas.width/zoom)/TILE)+2,viewBottom=Math.ceil((camY+canvas.height/zoomY)/TILE)+2;const visible=(x,y)=>x>=viewLeft&&x<=viewRight&&y>=viewTop&&y<=viewBottom&&fieldSight(x,y);
if(state.chapter==='descent')paintEntranceLighting(ctx,visible,now,ambientMotion.matches);
const depthQueue=[],enqueue=(y,paint)=>depthQueue.push({y,order:depthQueue.length,paint});
if(sceneryArt.complete&&sceneryArt.naturalWidth)for(const p of state.scenery||[]){
 if(!visible(p.x,p.y)||!seen[p.y]?.[p.x])continue;
 // Paint all ground shadows before the sorted actors and furniture so no shadow covers a crawler.
 if(state.chapter==='mine')paintSceneryContactShadow(ctx,p.x,p.y,p.art);
 enqueue(p.y+.84,()=>{ctx.drawImage(sceneryArt,p.art*32,0,32,32,p.x*TILE,p.y*TILE,TILE,TILE);
 if(p.art>=6&&!state.investigated?.includes(p.y*W+p.x)){ctx.fillStyle='#9bd7ce';ctx.fillRect(p.x*TILE+15,p.y*TILE+3,3,3)}})
}
for(const p of state.secrets||[])if(visible(p.x,p.y)&&seen[p.y]?.[p.x])paintSecret(p);for(const p of state.breakables||[])if(visible(p.x,p.y)&&seen[p.y]?.[p.x]){
 if(!p.broken)paintSceneryContactShadow(ctx,p.x,p.y,0);
 enqueue(p.y+.86,()=>paintBreakable(p));
}
for(const d of state.discoveries||[])if(visible(d.x,d.y)&&seen[d.y]?.[d.x])paintDiscovery(d);
for(let e of entities){if(!visible(e.x,e.y)||!seen[e.y]?.[e.x]){if(e.type==='enemy')enemyMotion.delete(e);continue}const prepared=e.type==='enemy'&&e.alive?prepareEnemyPose(e,now):null;enqueue((prepared?.pose.y??e.y)+.84,()=>{if(e.type==='loot'&&e.alive)drawFieldLoot(e);else if(e.type==='enemy'&&e.alive)drawEnemy(e,prepared);else if(e.type==='enemy'&&!e.alive&&!e.looted)drawRemains(e)})}for(const q of state.sanctuaries||[state.safe].filter(Boolean))if(visible((q.door||q).x,(q.door||q).y))drawGuildEntrance(q);if(state.npc&&visible(state.npc.x,state.npc.y)&&seen[state.npc.y]?.[state.npc.x]){const n=state.npc,t=Math.min(1,Math.max(0,(performance.now()-(n.walkAt??-1000))/320)),px=(n.fromX??n.x)*(1-t)+n.x*t,py=(n.fromY??n.y)*(1-t)+n.y*t;
 enqueue(py+.84,()=>{const profile=n.profile??=crawlerProfile(state.floor);const pose=crawlerPose(n.facing==='side'?'side':n.facing==='back'?'up':'down',t<1?Math.floor(t*16)%16:0,profile,profile.gear);ctx.drawImage(pose,px*TILE+4,py*TILE-8-Math.sin(t*Math.PI)*2,24,32);ctx.fillStyle='#7ce4df';ctx.font='10px monospace';ctx.fillText(state.floor===1?'ROPE KEEPER':profile.name.split(' ')[0].toUpperCase(),state.npc.x*TILE-8,state.npc.y*TILE-24)})}for(const n of state.rivals||[]){if(n.gone||!visible(n.x,n.y)||!seen[n.y]?.[n.x])continue;enqueue(n.y+.84,()=>{ctx.drawImage(crawlerPose('down',0,n.profile,n.profile.gear),n.x*TILE+4,n.y*TILE-5,24,32);ctx.fillStyle=n.profile.temper==='hostile'?'#e07a65':'#bcdcc4';ctx.font='9px monospace';ctx.fillText(n.profile.name.split(' ')[0],n.x*TILE,n.y*TILE-8)})}if(state.wildAnimal&&visible(state.wildAnimal.x,state.wildAnimal.y)&&seen[state.wildAnimal.y]?.[state.wildAnimal.x])enqueue(state.wildAnimal.y+.84,()=>drawAnimal(state.wildAnimal.species,state.wildAnimal.x,state.wildAnimal.y,false));drawWorksites(visible);drawFactionCamps(visible);drawFactionPatrols(visible);drawCityServices(visible);drawCityResidents(visible);drawCityProtectors(visible);drawHiddenSocietyEstates(visible);drawHiddenSociety(visible);drawCourierHideout(visible);drawCourierEscort(visible);drawAllyCaptives(visible);paintCreatureNests(visible);drawSurfaceEvidence(visible);drawSurfaceEncounters(visible);surfaceAtmosphere(now,visible);if(state.chapter==='surface'&&!ambientMotion.matches){ctx.save();ctx.globalAlpha=.10;ctx.fillStyle='#aaa092';for(let i=0;i<14;i++){const x=camX+((i*97+now/100)%(canvas.width/zoom)),y=camY+((i*53+Math.sin(now/1800+i)*12+canvas.height/zoomY)%(canvas.height/zoomY));ctx.fillRect(x,y,18+i%4*5,4+i%3)}ctx.restore()}drawCrawlerFollowers(visualX,visualY,enqueue);if(state.pet&&!orphanedPet()){const pet=petPosition(visualX,visualY);if(pet&&fieldSight(Math.round(pet.x),Math.round(pet.y)))enqueue(pet.y+.75,()=>drawAnimal(state.pet.species,pet.x,pet.y,state.pet.crawler,pet.walking,ctx,pet.facing))}enqueue(visualY+.84,()=>drawHero(visualX,visualY,false));for(const [id,p] of Object.entries(netPlayers)){if(p.floor!==state.floor||p.hall||!visible(p.x,p.y))continue;enqueue(p.y+.84,()=>{const px=p.x*TILE+16,py=p.y*TILE+25;ctx.save();ctx.globalAlpha=.82;ctx.strokeStyle='#65c9d5';ctx.lineWidth=2;ctx.beginPath();ctx.arc(px,py-18,15,0,Math.PI*2);ctx.stroke();ctx.drawImage(crawlerPose('down',0,p.character||{},p.gear||{}),px-12,py-30,24,32);ctx.fillStyle='#a7e6ee';ctx.font='10px monospace';ctx.textAlign='center';ctx.fillText((p.name||'ALLY').slice(0,10),px,py-51);ctx.restore();})}
if(state.chapter==='mine')for(let y=Math.max(1,viewTop);y<Math.min(H,viewBottom+1);y++)for(let x=Math.max(0,viewLeft);x<Math.min(W,viewRight+1);x++)if(tile(x,y)===2&&[1,3].includes(tile(x,y-1))&&seen[y]?.[x])enqueue(y+.08,()=>paintForegroundWall(x,y));
paintDepthQueue(depthQueue);
for(const p of particles){
 if(!visible(p.x,p.y))continue;
 const x=p.x*TILE+16,y=p.y*TILE+16,t=Math.max(0,p.t),still=ambientMotion.matches;
 ctx.save();
 if(p.kind==='pulse'){
   ctx.globalAlpha=Math.max(0,1-t*1.6);ctx.strokeStyle='#60c9e2';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,still?22:15+t*100,0,Math.PI*2);ctx.stroke();
   ctx.strokeStyle='#d2f5ee';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,still?17:Math.max(4,10+t*85),0,Math.PI*2);ctx.stroke();
 }
 if(['magic','hit','hurt','death','dodge'].includes(p.kind)){
   const magic=p.kind==='magic'||p.kind==='dodge',death=p.kind==='death';
   ctx.globalAlpha=Math.max(0,1-t*2);ctx.fillStyle=magic?'#86dce9':death?'#c8c8ba':'#f2b27d';
   if(!still)for(let i=0;i<(death?8:6);i++){
     const angle=i*Math.PI/(death?4:3),radius=4+t*(death?45:34);
     const px=Math.round(x+Math.cos(angle)*radius),py=Math.round(y+Math.sin(angle)*radius+t*t*9);
     ctx.fillRect(px,py,i%2?1:2,2);
   }
   if(p.text){
     ctx.globalAlpha=Math.max(.2,1-t);ctx.font='bold 15px monospace';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#10131b';ctx.fillStyle=magic?'#a4e9f5':p.kind==='hurt'?'#ff9993':'#ffe1b0';
     const ty=y-8-(still?0:t*24);ctx.strokeText(p.text,x,ty);ctx.fillText(p.text,x,ty);
   }
 }
 ctx.restore();
}
if(state.chapter==='mine')for(let y=Math.max(0,viewTop);y<Math.min(H,viewBottom+1);y++)for(let x=Math.max(0,viewLeft);x<Math.min(W,viewRight+1);x++){const shade=rememberedTerrainShade(!!seen[y]?.[x],fieldSight(x,y),dungeonDarkZone(state.floor));if(shade){ctx.fillStyle='rgba(3,6,9,'+shade+')';ctx.fillRect(x*TILE,y*TILE,TILE,TILE)}}
ctx.restore();
if(state.chapter==='mine'){
 const sx=(visualX*TILE+16-camX)*zoom,sy=(visualY*TILE+16-camY)*zoomY;
 const torch=state.torchTurns>0, flicker=ambientMotion.matches?1:1+.025*Math.sin(now/103)+.012*Math.sin(now/47);
 const dark=dungeonDarkZone(state.floor),radius=Math.max(65,Math.min(canvas.width,canvas.height)*(torch?.83:dark?.58:.95)*flicker);
 const shade=ctx.createRadialGradient(sx,sy,Math.min(32,radius*.2),sx,sy,radius);
 shade.addColorStop(0,torch?'rgba(24,13,5,0)':'rgba(5,9,16,0)');shade.addColorStop(.42,'rgba(4,8,15,.04)');shade.addColorStop(.72,dark?'rgba(4,8,15,.30)':'rgba(4,8,15,.08)');shade.addColorStop(1,dark?'rgba(2,5,12,.76)':'rgba(2,5,12,.19)');
 ctx.fillStyle=shade;ctx.fillRect(0,0,canvas.width,canvas.height);
 if(torch){const warm=ctx.createRadialGradient(sx,sy,0,sx,sy,radius*.72);warm.addColorStop(0,'rgba(255,175,72,.12)');warm.addColorStop(1,'rgba(255,175,72,0)');ctx.fillStyle=warm;ctx.fillRect(0,0,canvas.width,canvas.height)}
}
if(now-hurtAt<220){const fade=Math.max(0,1-(now-hurtAt)/220);const edge=ctx.createRadialGradient(canvas.width/2,canvas.height/2,canvas.height*.22,canvas.width/2,canvas.height/2,Math.hypot(canvas.width,canvas.height)*.5);edge.addColorStop(0,'rgba(160,20,25,0)');edge.addColorStop(1,'rgba(180,20,25,'+(.42*fade)+')');ctx.fillStyle=edge;ctx.fillRect(0,0,canvas.width,canvas.height)}}
let miniTerrain=null,miniTerrainKey='',miniSeen=null,miniPaintAt=0,miniTerrainRevision=-1;
let miniDrawTime=-Infinity,miniDrawFloor=null,miniDrawSeen=null;
function sanctuaryMinimapCells(wing,theme,furniture,stations,doors){
 const blocked=new Set(furniture.map(([x,y])=>x+'/'+y));
 const entries=[{x:6,y:8,kind:'exit'},...(!wing?doors.map(d=>({...d,kind:'door'})):[])];
 const tiles=[];
 for(let y=2;y<=7;y++)for(let x=1;x<=11;x++)tiles.push({x,y,kind:blocked.has(x+'/'+y)?'furniture':'floor'});
 for(const entry of entries)tiles.push(entry);
 for(const st of stations)if(st.kind!=='master')tiles.push({x:st.x,y:st.y,kind:'service',service:st.kind});
 if(!wing&&theme)tiles.push({x:theme.x,y:theme.y,kind:'furniture'});
 return tiles;
}
function paintSanctuaryMinimap(g,w,h,room,tiles,actors){
 const scale=Math.min((w-12)/13,(h-22)/9);
 if(scale<=0)return;
 const ox=(w-13*scale)/2,oy=17+(h-22-9*scale)/2;
 const colors={floor:'#62594e',furniture:'#30343a',exit:'#79cfa5',door:'#79cfa5',service:'#dbb475'};
 g.fillStyle='#182222';g.fillRect(0,0,w,h);
 g.fillStyle='#e8dbbd';g.font='bold 10px monospace';g.textAlign='center';g.fillText(room,w/2,12);
 for(const cell of tiles){g.fillStyle=cell.service==='tv'?'#7fbfda':colors[cell.kind];g.fillRect(ox+cell.x*scale,oy+cell.y*scale,Math.max(1,scale-1),Math.max(1,scale-1))}
 for(const a of actors){if(!Number.isFinite(a.x)||!Number.isFinite(a.y)||a.x<0||a.x>12||a.y<0||a.y>8)continue;
  const size=Math.max(2,Math.min(scale-2,a.kind==='self'?7:5));
  g.fillStyle=a.kind==='self'?'#fff1ba':a.kind==='party'?'#65c9d5':'#eeeeee';
  g.fillRect(ox+(a.x+.5)*scale-size/2,oy+(a.y+.5)*scale-size/2,size,size);
 }
}
function drawMini(){const stamp=performance.now(),floorKey=state.floor+'/'+(state.hall?.index??'field')+'/'+(state.hall?.wing||'main');if(miniDrawFloor===floorKey&&miniDrawSeen===seen&&stamp-miniDrawTime<120)return;miniDrawTime=stamp;miniDrawFloor=floorKey;miniDrawSeen=seen;if(state.hall){
 const h=state.hall,wing=sanctuaryWing(),theme=hallStyles[hallTheme(h)],m=$('#minimap');
 const basic=activeBasicRefuge(h);const cells=basic?sanctuaryMinimapCells(null,null,[],basicRefugeStations,[]).filter(c=>c.kind!=='floor'||basicRefugeWalkable(c.x,c.y)):sanctuaryMinimapCells(wing,theme,wing?wing.furniture:hallFurniture[hallTheme(h)],wing?wing.stations:guildStations,activeSanctuaryDoors(h));
 const actors=basic?[]:wing?sanctuaryResidents(h).map(p=>({...p,kind:'resident'})):[{...rowanPosition(),kind:'resident'}];
 for(const p of Object.values(netPlayers))if(p.floor===state.floor&&p.hall?.index===h.index&&(p.hall.wing||null)===(h.wing||null))actors.push({...p.hall,kind:'party'});
 actors.push({...h,kind:'self'});
 paintSanctuaryMinimap(mini,m.width,m.height,basic?'Basic refuge':wing?wing.name:theme.name,cells,actors);return}
let m=$('#minimap'),w=m.width,h=m.height;let s=Math.min(w/W,h/H),ox=(w-W*s)/2,oy=(h-H*s)/2;
const arena=!!(bossFight?.e?.boss||(Array.isArray(state.guardianRecord)&&state.guardianRecord.some(r=>r.floor===state.floor))),key=[state.floor,W,H,w,h,arena].join('/');
if(!miniTerrain||miniTerrainKey!==key||miniSeen!==seen){miniTerrain=document.createElement('canvas');miniTerrain.width=w;miniTerrain.height=h;miniTerrainKey=key;miniSeen=seen;miniPaintAt=0;}
const now=performance.now();
if(!miniPaintAt||(miniTerrainRevision!==mapRevealRevision&&now-miniPaintAt>=120)||now-miniPaintAt>=5000){const c=miniTerrain.getContext('2d');c.fillStyle='#070b0f';c.fillRect(0,0,w,h);for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(!seen[y]?.[x])continue;c.fillStyle=arena&&inArena(x,y)&&tiles[y][x]===1?'#9d6549':tiles[y][x]===2?'#26323a':tiles[y][x]===3?'#d6a65a':'#655e50';c.fillRect(ox+x*s,oy+y*s,Math.ceil(s),Math.ceil(s))}miniPaintAt=now;miniTerrainRevision=mapRevealRevision}
mini.drawImage(miniTerrain,0,0);for(let e of entities){if(!e.alive||!seen[e.y]?.[e.x]||!fieldSight(e.x,e.y))continue;mini.fillStyle=e.type==='loot'?'#d6a65a':e.passiveGrub?'#eeeeee':'#e34e4b';mini.beginPath();mini.arc(ox+(e.x+.5)*s,oy+(e.y+.5)*s,2.6,0,Math.PI*2);mini.fill()}for(let e of entities){if(e.alive||e.type!=='enemy'||e.looted||!seen[e.y]?.[e.x]||!fieldSight(e.x,e.y))continue;mini.fillStyle='#eee';mini.fillRect(ox+(e.x+.3)*s,oy+(e.y+.3)*s,3,3)}for(let q of state.sanctuaries||[state.safe].filter(Boolean)){if(personalMenusLocked()||seen[q.y]?.[q.x]){mini.fillStyle='#71cfa2';mini.fillRect(ox+(q.x+.5)*s-2,oy+(q.y+.5)*s-2,4,4)}}for(const p of state.scenery||[]){if(!seen[p.y]?.[p.x])continue;mini.fillStyle=p.art<3?'#36363a':p.art<6?'#c58555':'#90d4ca';mini.fillRect(ox+p.x*s,oy+p.y*s,Math.ceil(s),Math.ceil(s))}
for(const d of state.discoveries||[]){if(d.used||!seen[d.y]?.[d.x])continue;mini.fillStyle='#e4bf73';mini.fillRect(ox+(d.x+.5)*s-2,oy+(d.y+.5)*s-2,4,4)}
if(state.relay?.pinned){mini.fillStyle='#83dcef';mini.fillRect(ox+state.relay.x*s-2,oy+state.relay.y*s-2,5,5)}
mini.fillStyle='#f2d36e';mini.beginPath();mini.arc(ox+(state.x+.5)*s,oy+(state.y+.5)*s,3.5,0,Math.PI*2);mini.fill();for(const p of Object.values(netPlayers)){if(p.floor!==state.floor||p.hall||!fieldSight(p.x,p.y))continue;mini.fillStyle='#65c9d5';mini.beginPath();mini.arc(ox+(p.x+.5)*s,oy+(p.y+.5)*s,3,0,Math.PI*2);mini.fill()}}
let fieldMiniStamp=-Infinity;
let fieldMiniNode=null;
// Expanded-map annotations are derived from remembered static landmarks and
// current visible actors. Never use hidden live positions or mutate discovery.
function expandedMapMarkers(s,world,remembered,visible,party=[]){
 const known=p=>Number.isInteger(p?.x)&&Number.isInteger(p?.y)&&!!remembered[p.y]?.[p.x];
 const live=p=>known(p)&&visible(p.x,p.y);
 const markers=[],groups=new Map();
 const add=(p,kind,count=1)=>markers.push({x:p.x,y:p.y,kind,count});
 for(const q of s.sanctuaries||[s.safe].filter(Boolean)){
  if(q.visitedGuild&&known(q.door||q))add(q.door||q,'sanctuary');
 }
 for(const p of s.cityServices||[]){
  if(s.cityServiceFloor===s.floor&&s.mapCityVisits?.[s.floor]?.[p.id]===true&&known(p))add(p,'city');
 }
 for(const p of s.rivals||[])if(!p.gone&&live(p))add(p,'crawler');
 for(const p of party)if(p.floor===s.floor&&!p.hall&&live(p))add(p,'ally');
 for(const e of world){
  if(e.type!=='enemy'||!live(e))continue;
  if(!e.alive){if(!e.looted)add(e,e.hostileCrawler?'deadCrawler':'body');continue}
  if(e.hostileCrawler){add(e,'crawler');continue}
  if(e.boss||e.passiveGrub)continue;
  const k=Math.floor(e.x/3)+'/'+Math.floor(e.y/3),group=groups.get(k);
  if(group)group.count++;else groups.set(k,{x:e.x,y:e.y,kind:'mobs',count:1});
 }
 for(const group of groups.values())if(group.count>1)markers.push(group);
 return markers;
}
const mapAnnotationStyles={sanctuary:['#71cfa2','S'],city:['#c4a7f0','C'],crawler:['#79cfff','N'],ally:['#65c9d5','A'],body:['#eeeeee','×'],deadCrawler:['#eeeeee','†'],mobs:['#ff756e','']};
function paintExpandedAnnotations(c,w,h,markers,sourceWidth,sourceHeight,columns,rows){
 // Match the letterboxed source minimap, including its independent output scales.
 const scale=Math.min(sourceWidth/columns,sourceHeight/rows),ox=(sourceWidth-columns*scale)/2,oy=(sourceHeight-rows*scale)/2;
 c.save();c.font='bold 11px monospace';c.textAlign='center';c.textBaseline='middle';
 for(const p of markers){
  const [color,glyph]=mapAnnotationStyles[p.kind],label=p.kind==='mobs'?String(p.count):glyph;
  const x=(ox+(p.x+.5)*scale)*w/sourceWidth,y=(oy+(p.y+.5)*scale)*h/sourceHeight;
  const radius=Math.max(7,Math.min(13,5+label.length*3));
  c.fillStyle='#10151e';c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill();
  c.strokeStyle=color;c.lineWidth=1.5;c.stroke();c.fillStyle=color;c.fillText(label,x,y);
 }
 c.restore();
}
function paintExpandedMap(){const dialog=$('#expandedMapDialog'),m=$('#expandedMap');if(!dialog?.open||!m)return;const source=$('#minimap'),c=m.getContext('2d');c.imageSmoothingEnabled=false;c.clearRect(0,0,m.width,m.height);c.drawImage(source,0,0,m.width,m.height);if(state.chapter==='mine'&&!state.hall&&!state.cityInterior){const marks=expandedMapMarkers(state,entities,seen,fieldSight,Object.values(netPlayers));paintExpandedAnnotations(c,m.width,m.height,marks.filter(p=>p.x!==state.x||p.y!==state.y),source.width,source.height,W,H)}$('#expandedMapTitle').textContent=state.hall?'SANCTUARY MAP':state.chapter==='surface'?'SEATTLE MAP':'FLOOR '+state.floor+' MAP';}
function drawFieldMap(){let m=$('#fieldMini');if(m&&(fieldMiniNode!==m||fieldMiniStamp!==miniDrawTime)){fieldMiniNode=m;fieldMiniStamp=miniDrawTime;let c=m.getContext('2d');c.clearRect(0,0,m.width,m.height);c.drawImage($('#minimap'),0,0,m.width,m.height);paintExpandedMap()}}
function bindExpandedMap(){
 const dialog=document.createElement('dialog');dialog.id='expandedMapDialog';dialog.setAttribute('aria-labelledby','expandedMapTitle');dialog.innerHTML='<header><h2 id="expandedMapTitle">DUNGEON MAP</h2><button id="expandedMapClose" type="button" aria-label="Close expanded map">Close ×</button></header><canvas id="expandedMap" width="720" height="540" aria-label="Discovered dungeon map"></canvas><p>Gold: you · Red: visible enemy / group count · White: remains or passive grub · Green S: visited sanctuary · Purple C: visited city service · Blue N: crawler · Cyan A: ally · ×: unlooted body · †: fallen crawler</p><small>Time continues outside sanctuaries. Undiscovered terrain and hidden enemies remain hidden.</small>';document.body.append(dialog);
 const open=()=>{if(dialog.open||state.dead||bossFight||modalOpen()||pauseStarted!==null||$('#audioPanel').open)return;clearMovement();dialog.showModal();paintExpandedMap()};
 const frame=$('.minimap-frame');for(const el of [$('.field-map'),frame]){if(!el)continue;el.setAttribute('role','button');el.setAttribute('tabindex','0');el.setAttribute('aria-label','Expand dungeon map');el.addEventListener('click',open);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();open()}})}
 $('#expandedMapClose').onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog.addEventListener('close',clearMovement);
}function drawPortrait(){portrait.fillStyle='#0b1117';portrait.fillRect(0,0,96,96);if(state.character){portrait.imageSmoothingEnabled=false;portrait.drawImage(crawlerPose('down',0),12,0,72,96);return}const im=sprites['hero-front'];if(im?.complete&&im.naturalWidth){let h=88,w=h*im.naturalWidth/im.naturalHeight;portrait.drawImage(im,(96-w)/2,4,w,h)}else{portrait.fillStyle='#1c2b36';portrait.fillRect(18,16,60,65)}portrait.strokeStyle='#a98852';portrait.strokeRect(1,1,94,94)}
function renderFeed(){let el=$('#feed');if(!el)return;const sig=JSON.stringify((state.feed||[]).slice(0,9));if(el.dataset.signature===sig)return;el.dataset.signature=sig;el.innerHTML=(state.feed||[]).slice(0,9).map(x=>`<div class="feed-line"><span class="time">${x.tm}</span>${x.s}</div>`).join('')||'<div class="feed-line">The dungeon is quiet. For now.</div>'}
function render(){if(!state)return;for(const hot of document.querySelectorAll('[data-action="hot"]')){const label=hotName(state.hotItem),stock=state.inventory.some(i=>i.id===state.hotItem&&hotEligible(i));const small=hot.querySelector('small');if(small)small.textContent=label||'Hot list';hot.setAttribute('aria-label',label?(stock?'Use '+label:'Choose Hot List item — '+label+' depleted'):'Choose Hot List item');}let hud=$('#fieldHud');const hudSignature=JSON.stringify([crawlerTitle(),state.hp,state.maxHp,state.mp,state.maxMp,state.level,state.xp,state.nextXp,conditionText(),state.wallglassSteps||0,Math.floor(staminaAmount(state)),!!state.runExhausted,Math.ceil(hungerAmount(state)),state.skillPoints,personalMenusLocked()]);if(hud&&hud.dataset.signature!==hudSignature){hud.dataset.signature=hudSignature;hud.innerHTML=`<div class="field-stat crawler-hud-name">${safeAttr(crawlerTitle())}</div><div class="field-stat">HP ${state.hp}/${state.maxHp} ${conditionText()}<div class="bar hp"><i style="width:${100*state.hp/state.maxHp}%"></i></div></div><div class="field-stat">MP ${state.mp}/${state.maxMp}<div class="bar mp"><i style="width:${100*state.mp/Math.max(1,state.maxMp)}%"></i></div></div><div class="field-stat stamina-stat">STA ${Math.floor(staminaAmount(state))}/100${state.runExhausted?' · EXHAUSTED':''}<div class="bar stamina"><i style="width:${staminaAmount(state)}%"></i></div></div><div class="field-stat hunger-stat${hungerAmount(state)<=25?' low-hunger':''}">HUNGER ${Math.ceil(hungerAmount(state))}/100<div class="bar hunger" role="meter" aria-label="Hunger fullness" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.ceil(hungerAmount(state))}"><i style="width:${Math.ceil(hungerAmount(state))}%"></i></div></div><div class="field-stat">LV ${state.level} · XP ${state.xp}/${state.nextXp}</div><button type="button" id="minorHealField" class="field-stat minor-heal-button" hidden>Minor heal</button>${!personalMenusLocked()&&state.skillPoints>0?'<div class="field-stat skill-point-reminder" role="status">SKILL POINTS · '+state.skillPoints+' AVAILABLE</div>':''}${state.wallglassSteps>0?'<div class="field-stat" role="status">WALLGLASS · '+state.wallglassSteps+' steps remaining</div>':''}`;}$('#hpBar').style.width=100*state.hp/state.maxHp+'%';$('#mpBar').style.width=100*state.mp/Math.max(1,state.maxMp)+'%';$('#xpBar').style.width=100*state.xp/state.nextXp+'%';$('#hpText').textContent=`${state.hp}/${state.maxHp}`;$('#mpText').textContent=`${state.mp}/${state.maxMp}`;$('#xpText').textContent=`${state.xp}/${state.nextXp}`;$('#heroLevel').textContent=`LEVEL ${state.level} • ${state.level<4?'NOVICE':state.level<8?'DELVER':'VETERAN'}`;$('#powerStat').textContent=state.power;$('#armorStat').textContent=state.armor;$('#goldStat').textContent=state.gold;$('#depthStat').textContent=state.floor;$('#floorTag').textContent='FLOOR '+String(state.floor).padStart(2,'0');$('#roomName').textContent=names[(state.floor-1)%names.length].toUpperCase();$('#coords').textContent=`X: ${String(state.x).padStart(2,'0')} / Y: ${String(state.y).padStart(2,'0')}`;const quick=$('#quickItems'),quickStock=state.inventory.filter(i=>i.qty>0).slice(0,4),quickSignature=JSON.stringify(quickStock.map(i=>[i.id,i.name,i.icon,i.qty]));if(quick.dataset.signature!==quickSignature){quick.dataset.signature=quickSignature;quick.innerHTML=quickStock.map(i=>`<button class="quick-slot" data-item="${safeAttr(i.id)}" title="${safeAttr(i.name)}">${safeAttr(i.icon)}<small>${i.qty}</small></button>`).join('')}const awardList=$('#achievements'),signature=JSON.stringify([state.achievements,state.achievementPrizes]);if(awardList.dataset.signature!==signature){awardList.dataset.signature=signature;awardList.innerHTML=state.achievements.map(achievementEntry).join('')||'<span class="muted">No accolades yet.</span>';}$('#goals').innerHTML=`<div class="goal"><em>◈</em> Explore the chamber and find the gold stairs.</div><div class="goal"><em>⚔</em> Enemies defeated: ${state.kills}</div><div class="goal"><em>✧</em> ${expeditionGoal(state.floor,entities.some(e=>e.boss&&e.alive),state.campaignWon,state.identityLocked)}</div>`;syncGuardianHud();const target=interactionTarget();
hud?.querySelector('[data-party-hud]')?.remove();
const encounter=partyGuest()?partyEncounter:null;
if(hud&&(state.pendingPartyDrop||encounter)){
 const partyHud=document.createElement('div');
 partyHud.dataset.partyHud='';
 partyHud.style.display='contents';
 if(state.pendingPartyDrop){
  const notice=document.createElement('div');
  notice.className='field-stat';
  notice.textContent='Drop pending · rejoin original party to retry';
  partyHud.appendChild(notice);
 }
 if(encounter){
  const line=document.createElement('div');
  line.className='field-stat';
  line.textContent='Party encounter · '+encounter.name+' · '+encounter.hp+'/'+encounter.max+' HP · Turn '+encounter.turn+' · Assist '+encounter.assist;
  partyHud.appendChild(line);
  partyActionControls(partyHud);
 }
 hud.appendChild(partyHud);
}
for(const button of $$('[data-action="interact"]')){
button.classList.toggle('available',!!target&&!state.dead);
const label=target?.label||'Interact';if(button.title!==label){button.title=label;button.setAttribute('aria-label','Interact: '+label)}
const short=button.querySelector('small');if(short){const text=interactionButtonLabel(target);if(short.textContent!==text)short.textContent=text}
}
document.body.classList.toggle('guild-locked',personalMenusLocked());updateSkillShortcuts();chapterHUD();updateProgressionNotice();updateMinorHealControls();updateCollapseDisplay();draw();drawMini();drawFieldMap();drawPortrait();renderFeed()}
const classBonuses={Vanguard:{maxHp:15,armor:2},Arcanist:{maxMp:20},Reaver:{power:4},Ranger:{power:3,maxHp:8},Alchemist:{maxMp:12,spellBonus:3},Sentinel:{armor:4,maxHp:10}};
const classTraining={Fortitude:['maxHp',10],Bulwark:['armor',2],Reservoir:['maxMp',8],Channeling:['spellBonus',5],Precision:['power',2],Ferocity:['power',3],Marksman:['power',3],Trailcraft:['maxHp',10],Catalyst:['spellBonus',4],'Elixir craft':['maxHp',8],'Iron wall':['armor',2],Retaliation:['power',3]};
function applyClassBonus(name,sign){for(const [k,v] of Object.entries(classBonuses[name]||{})){state[k]=(state[k]||0)+sign*v;if(sign>0&&k==='maxHp')state.hp+=v;if(sign>0&&k==='maxMp')state.mp+=v}}
function updateSkillShortcuts(){
 const points=Math.max(0,Math.floor(Number(state.skillPoints)||0));
 for(const button of document.querySelectorAll('.skill-shortcut')){
  const count=button.querySelector('.skill-point-count');
  const label=points?'Skills — '+points+' unspent skill '+(points===1?'point':'points'):'Skills';
  button.setAttribute('aria-label',label);button.classList.toggle('has-points',points>0);
  if(count){count.hidden=!points;count.textContent=points+' SP'}
 }
}
function trainBranch(n){if(personalMenusLocked()){lockHint();return}if(state.floor<4)return;let ranks=state.branches??={};let rank=ranks[n]||0;if(state.skillPoints<1||rank>=3||!state.specialization)return;let allowed=skillPaths[state.specialization]?.nodes.map(([name])=>name)||[];if(!allowed.includes(n)||(n===allowed[1]&&!(ranks[allowed[0]]>=2)))return;state.skillPoints--;ranks[n]=rank+1;const [stat,amount]=classTraining[n];state[stat]=(state[stat]||0)+amount;if(stat==='maxHp')state.hp+=amount;if(stat==='maxMp')state.mp+=amount;save();render();openTab('skills')}function removeClass(){
const ranks=state.branches||{};
applyClassBonus(state.specialization,-1);for(const [name,rank] of Object.entries(ranks)){const entry=classTraining[name];if(entry)state[entry[0]]=(state[entry[0]]||0)-entry[1]*rank}
state.hp=Math.min(state.hp,state.maxHp);state.mp=Math.min(state.mp,state.maxMp);
state.skillPoints+=Object.values(ranks).reduce((sum,n)=>sum+n,0);state.branches={};state.specialization=null;
}
function chooseClass(n){if(state.identityLocked){notify('Your class is permanent for this campaign.');return}if(personalMenusLocked()){lockHint();return}if(state.floor<4||state.specialization===n||!Object.hasOwn(skillPaths,n))return;
const missingHp=state.maxHp-state.hp,missingMp=state.maxMp-state.mp;if(state.specialization)removeClass();state.specialization=n;applyClassBonus(n,1);state.hp=Math.max(1,state.maxHp-missingHp);state.mp=Math.max(0,state.maxMp-missingMp);save();render();openTab('skills')}function openTab(t){if(personalMenusLocked()){lockHint();return}if(t==='companions'){companionMenu();return}if(t==='skills'){if(state.dead||bossFight||activeLoot||remoteLoot||state.chapter==='create')return;bagSection='skills';bagPage=0;backpack();return}if(t==='inventory'){backpack();return}tab=t;$$('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));let c=$('#tabContent');if(t==='journal'){c.innerHTML='<div class="panel-title">DUNGEON FEED <span class="muted">LIVE</span></div><div id="feed" class="feed"></div>'+(state.surfaceEvidence?.length||Object.keys(state.surfaceDecisions||{}).length?'<button class="smallbtn" id="pastSurfaceJournal">Seattle field journal</button>':'');if($('#pastSurfaceJournal'))$('#pastSurfaceJournal').onclick=surfaceJournal;c.insertAdjacentHTML('beforeend','<button class="smallbtn" id="journalReputation">Crawler reputation</button>');$('#journalReputation').onclick=reputationJournal;renderFeed()}else if(t==='map'){c.innerHTML='<div class="panel-title">CARTOGRAPHER’S MAP</div><p class="feed-line">The map reveals itself as you explore. Red marks living threats; white marks fallen enemies; gold marks your position and the exit.</p><div class="feed-line">Explored tiles: '+seen.flat().filter(Boolean).length+' / '+(W*H)+'</div>'+button('mapNotes','Open field manual');$('#mapNotes').onclick=fieldManual}else if(t==='inventory'){c.innerHTML='<div class="panel-title">CRAWLER INVENTORY</div><div class="equipment-strip">⚔ Weapon • ⬟ Armor</div><div class="item-list inventory-grid">'+state.inventory.map(i=>`<div class="item-row"><span class="ico">${i.icon}</span><div><b>${i.name} ×${i.qty}</b><small>${i.desc}</small></div>${(['tonic','torch','shard'].includes(i.id)||i.id.startsWith('box-')||i.slot)?`<button class="smallbtn" data-use="${i.id}">${i.slot?(state.equipment?.[i.slot]===i.id?'EQUIPPED':'EQUIP'):i.id.startsWith('box-')?'OPEN':'USE'}</button>`:''}</div>`).join('')+'</div>'}else if(t==='party'){c.innerHTML='<div class="panel-title">PRIVATE CRAWLER PARTY</div><p>Connect to a hosted Dungeon Crawler relay to create an invite-only room. Shared exploration, combat and loot are host-managed. Reconnect using your saved private party.</p><div class="item-list"><label>SERVER WSS URL<input id="netEndpoint" class="modal-input" placeholder="wss://your-relay-host.example" value="'+safeAttr(localStorage.getItem('dck-net-url')||'')+'"></label><label>CRAWLER NAME<input id="netName" class="modal-input" maxlength="16" value="'+safeAttr(localStorage.getItem('dck-net-name')||'Crawler')+'"></label><div class="item-row"><button class="smallbtn" id="netCreate">CREATE PRIVATE ROOM</button><button class="smallbtn" id="netJoin">JOIN WITH CODE</button><button class="smallbtn" id="netLeave">LEAVE</button></div>'+(window.DCKNet?.savedParty&&!window.DCKNet.inRoom?'<div class="item-row"><button class="smallbtn" id="netResume">RESUME PRIVATE PARTY '+safeAttr(window.DCKNet.savedParty.code)+'</button>':'<div>')+'</div><div class="item-row"><span class="ico">♙</span><div><b id="netStatus">'+(window.DCKNet?.connected?'CONNECTED':'SOLO MODE')+'</b><small id="netRoom">'+(window.DCKNet?.roomCode?'ROOM '+window.DCKNet.roomCode:'No active room')+'</small></div><span class="achievement">ALPHA</span></div><div id="netRoster" class="feed-line">Remote crawlers: '+Object.keys(netPlayers).length+'</div></div><p>Use a secure WSS address for public hosting. Room codes are private invite codes, not user accounts or strong authentication.</p>'}}
function modalOpen(){return !$('#modal').classList.contains('hidden')}
function hungerAmount(s){return Number.isFinite(s?.hunger)?Math.max(0,Math.min(100,s.hunger)):100}
function advanceHunger(s,elapsed){
 const before=hungerAmount(s);
 const dt=Number.isFinite(elapsed)?Math.max(0,Math.min(1,elapsed)):0;
 s.hunger=Math.max(0,before-dt/60);
 return before>25&&s.hunger<=25;
}
function refillHunger(s,amount){
 const before=hungerAmount(s);
 s.hunger=Math.min(100,before+(Number.isFinite(amount)?Math.max(0,amount):0));
 return s.hunger-before;
}
function canEatMeal(s){return s.hp<s.maxHp||Math.ceil(hungerAmount(s))<100}
function consumeRation(s,item){
 if(!item||item.id!=='food'||item.qty<1||!canEatMeal(s)||s.dead)return null;
 const heal=Math.max(0,Math.min(s.wounds?.sick?7:15,s.maxHp-s.hp));
 s.hp+=heal;item.qty--;
 return {heal,fullness:refillHunger(s,25)};
}
function staminaAmount(s){return Number.isFinite(s?.stamina)?Math.max(0,Math.min(100,s.stamina)):100}
function updateStamina(s,running,dt){const previous=!!s.runExhausted;const value=staminaAmount(s);s.stamina=Math.max(0,Math.min(100,value+(running?-18:12)*Math.max(0,Math.min(.1,dt))));if(s.stamina<=0)s.runExhausted=true;else if(s.stamina>=25)s.runExhausted=false;return previous!==!!s.runExhausted}
function canSprint(s){return !!s&&!s.runExhausted&&staminaAmount(s)>0}
function strideDuration(){if(state?.chapter==='descent'&&!state.hall)return Math.max(WALK_MS,340);return state?.chapter==='mine'&&!state.hall&&state.bike?.mounted&&state.bike.durability>0?Math.max(45,RUN_MS*.55):(runPointer!==null||keys.shift)&&canSprint(state)?RUN_MS:WALK_MS}
function updatePace(){
  const duration=strideDuration();
  if(step&&duration!==step.duration&&pauseStarted===null){
    const now=performance.now();
    step.start=now-Math.min(1,Math.max(0,(now-step.start)/step.duration))*duration;
    step.duration=duration;
  }
  $('#runButton').setAttribute('aria-pressed',String(duration===RUN_MS));
}
function resetStick(){
  stickPointer=null;joyX=joyY=0;joystickAxis=null;
  $('#joyKnob').style.transform='';
}
function clearMovement(){
  // Clearing input must also cancel an in-flight tile interpolation. Otherwise a
  // floor/room transition can leave the crawler visually or logically mid-step.
  step=null;visualX=null;visualY=null;
  jumpStarted=-Infinity;resetStick();runPointer=null;keys={};updatePace();clearInterval(touchMove);
}
function bindMovementControls(){
  const joy=$('#joystick'),run=$('#runButton'),knob=$('#joyKnob');
  const blocked=()=>pauseStarted!==null||bossFight||state.dead||modalOpen()||
    $('#audioPanel').open||document.body.classList.contains('status-open');
  function steer(point){
    const b=joy.getBoundingClientRect(),x=point.clientX-b.left-b.width/2,y=point.clientY-b.top-b.height/2;
    const d=Math.hypot(x,y),travel=Math.max(0,(Math.min(b.width,b.height)-knob.offsetWidth)/2);
    const scale=Math.min(1,travel/Math.max(1,d));
    knob.style.transform='translate('+x*scale+'px,'+y*scale+'px)';
    if(d<=6){joyX=joyY=0;joystickAxis=null;return}
    const horizontal=Math.abs(x),vertical=Math.abs(y);
    if(joystickAxis==='x'&&vertical>horizontal*1.25)joystickAxis='y';
    else if(joystickAxis==='y'&&horizontal>vertical*1.25)joystickAxis='x';
    else if(!joystickAxis)joystickAxis=horizontal>=vertical?'x':'y';
    joyX=joystickAxis==='x'?Math.sign(x):0;joyY=joystickAxis==='y'?Math.sign(y):0;
    const now=performance.now();
    if(reverseWalkStep(step,joyX,joyY,now)){
      state.facing=joyX<0?'left':joyX>0?'right':joyY<0?'up':'down';
    }
    if(!step)move(joyX,joyY,now);
  }
  const nativeTouch='ontouchstart' in window;
  // Jump is a one-shot action, not a movement owner. A third finger must not
  // release or replace the joystick/run contacts, even when Safari suppresses click.
  for(const control of document.querySelectorAll('[data-action="jump"]')){
    control.addEventListener('touchstart',e=>{
      e.preventDefault();
      if(e.changedTouches.length&&!blocked())jump();
    },{passive:false});
    control.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='touch'||nativeTouch||e.button!==0)return;
      e.preventDefault();if(!blocked())jump();
    });
    control.addEventListener('contextmenu',e=>e.preventDefault());
  }
  for(const control of [joy,run]){
    const isStick=control===joy;
    const owner=()=>isStick?stickPointer:runPointer;
    function start(id,point){
      if(blocked()||owner()!==null)return false;
      if(isStick){stickPointer=id;steer(point)}else{runPointer=id;updatePace()}
      return true;
    }
    function release(id){
      if(id!==owner())return;
      if(isStick)resetStick();else{runPointer=null;updatePace()}
    }
    if(nativeTouch){
      // A touch keeps its original target even after the thumb slides off the pad.
      const options={passive:false};
      control.addEventListener('touchstart',e=>{
        e.preventDefault();
        if(owner()!==null&&!Array.from(e.touches).some(t=>'t'+t.identifier===owner()))release(owner());
        const t=e.changedTouches[0];if(t)start('t'+t.identifier,t);
      },options);
      control.addEventListener('touchmove',e=>{
        e.preventDefault();
        const t=Array.from(e.changedTouches).find(t=>'t'+t.identifier===owner());
        if(t&&isStick){if(blocked())resetStick();else steer(t)}
      },options);
      for(const name of ['touchend','touchcancel'])window.addEventListener(name,e=>{
        if(typeof owner()==='string'&&owner().startsWith('t')&&
           !Array.from(e.touches).some(t=>'t'+t.identifier===owner()))release(owner());
      },true);
    }
    control.addEventListener('pointerdown',e=>{
      if((nativeTouch&&e.pointerType==='touch')||e.button!==0)return;
      if(start('p'+e.pointerId,e)){
        e.preventDefault();
        try{control.setPointerCapture(e.pointerId)}catch{} // Window listeners also track this drag.
      }
    });
    window.addEventListener('pointermove',e=>{
      if(!isStick||owner()!=='p'+e.pointerId)return;
      if(blocked()||e.buttons===0)release(owner());else steer(e);
    },true);
    for(const name of ['pointerup','pointercancel'])window.addEventListener(name,e=>release('p'+e.pointerId),true);
    control.addEventListener('lostpointercapture',e=>release('p'+e.pointerId));
    control.addEventListener('contextmenu',e=>e.preventDefault());
  }
}
let modalBack=null;
function returnToField(){document.body.classList.remove('status-open');clearMovement();step=null;last=0;}
function showModal(html,back=null){modalBack=back;if($('#expandedMapDialog')?.open)$('#expandedMapDialog').close();window.dungeonHostVoice?.stop();clearInterval(dialogueTimer);dialogueTimer=null;clearMovement();step=null;$('#modalBody').innerHTML=html;$('#modal').classList.remove('hidden');$('.modal-card').scrollTop=0}function closeModal(navigateBack=false){
if(activeLoot){if(!activeLoot.owner)finishLoot();return}
if(remoteLoot){if(remoteLoot.owner===window.DCKNet.playerId)window.DCKNet.sendIntent('loot_close');return}
if(state.chapter==='create')return;if(state.chapter==='surface'&&state.introPage!==undefined&&!state.introComplete)return;if(identityRegistrationRequired(state.floor,state.identityLocked)&&state.hall&&!state.dead){guildIdentity();return}if(bossFight&&!state.dead)return;
 const previous=modalBack;modalBack=null;
 if(navigateBack===true&&typeof previous==='function'){previous();return}
 clearInterval(dialogueTimer);dialogueTimer=null;
 $('#modal').classList.add('hidden');$('#modalBody').replaceChildren();returnToField()
}
let fieldZoom=2;
function playfieldDimensions(w,h,mobile,dpr=1){
 if(!mobile)return {width:960,height:600,zoom:2};
 if(!(w>0&&h>0))return null;
 const density=Math.min(1.5,Math.max(1,Number.isFinite(dpr)?dpr:1));
 return {width:Math.max(1,Math.round(w*density)),height:Math.max(1,Math.round(h*density)),zoom:density*(h<330?1.12:1.32)};
}
function applyPlayfieldDimensions(target,dimensions,redraw){
 if(!dimensions)return false;
 const changed=target.width!==dimensions.width||target.height!==dimensions.height;
 if(target.width!==dimensions.width)target.width=dimensions.width;
 if(target.height!==dimensions.height)target.height=dimensions.height;
 // Resizing clears canvas pixels and resets context state even while the simulation is paused.
 if(changed)redraw();
 return changed;
}
function sizePlayfield(){
 const dimensions=playfieldDimensions(canvas.clientWidth,canvas.clientHeight,window.matchMedia('(max-width:1100px)').matches,window.devicePixelRatio||1);
 if(!dimensions)return;
 const zoomChanged=fieldZoom!==dimensions.zoom;
 fieldZoom=dimensions.zoom;
 const changed=applyPlayfieldDimensions(canvas,dimensions,()=>{if(state)draw()});
 if(!changed&&zoomChanged&&state)draw();
}
function bind(){
$('#fieldHud').addEventListener('click',e=>{if(e.target.closest('#minorHealField'))castFieldMinorHeal()});
  for(const id of ['campaignPanel','companionPanel']){
    const dialog=document.getElementById(id);
    dialog.onclose=resumeInspectionClock;
    dialog.querySelector('[data-dismiss]').onclick=()=>dialog.close();
  }
  document.addEventListener('click',e=>{if(e.target.closest('[data-campaign-menu]'))campaignMenu()});

sizePlayfield();let resizeFrame=0;new ResizeObserver(()=>{if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;sizePlayfield()})}).observe($('.canvas-wrap'));
bindMovementControls();
const status=$('#mobileStatus');status.onclick=()=>{if(personalMenusLocked()){lockHint();return}clearMovement();document.body.classList.add('status-open')};
$('#statusClose').onclick=returnToField;
let field=document.createElement('div');field.className='field-map';field.innerHTML='<canvas width="240" height="180" id="fieldMini"></canvas>';$('.canvas-wrap').appendChild(field);bindExpandedMap();window.addEventListener('blur',clearMovement);
function suspendSoloSession(){
 clearMovement();
 if(window.DCKNet?.inRoom||window.DCKNet?.recovering)return;
 step=null;last=0;visualX=(state.cityInterior||state.hall||state).x;visualY=(state.cityInterior||state.hall||state).y;
 persistCampaign();
}
window.addEventListener('pagehide',suspendSoloSession);
$('#soundBtn').addEventListener('click',clearMovement);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendSoloSession();else last=0});window.addEventListener('pageshow',()=>{last=0});
document.addEventListener('keydown',e=>{
if(e.key==='Escape'&&modalOpen()&&!document.querySelector('dialog[open]')){e.preventDefault();closeModal(true);return}
if(document.querySelector('dialog[open]')||pauseStarted!==null||modalOpen()||document.body.classList.contains('status-open')||e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable]'))return;
if(e.target instanceof Element&&e.target.closest('button')&&[' ','Enter'].includes(e.key))return;
let k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();keys[k]=true;if(k==='shift')updatePace();if(k===' '||k==='j')attack();if(k==='e'&&!e.repeat)interact();if(k==='q'&&!e.repeat)jump();if(k==='x'&&!e.repeat)hotUse();if(k==='f')loot();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){const [dx,dy]=movementVector(joyX,joyY,keys,stickPointer!==null);if(dx||dy){if(!state.dead&&!bossFight&&!window.DCKNet?.recovering&&stickPointer===null&&reverseWalkStep(step,dx,dy,performance.now()))state.facing=dx<0?'left':dx>0?'right':dy<0?'up':'down';else move(dx,dy);}}});document.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;if(e.key==='Shift')updatePace()});$$('[data-move]').forEach(b=>{let fn=()=>{let d=b.dataset.move;move(d==='left'?-1:d==='right'?1:0,d==='up'?-1:d==='down'?1:0)};b.addEventListener('pointerdown',e=>{e.preventDefault();fn();touchMove=setInterval(fn,150)});['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,()=>clearInterval(touchMove)))});$$('[data-action]').forEach(b=>b.addEventListener('click',()=>action(b.dataset.action)));$$('[data-tab]').forEach(b=>b.addEventListener('click',()=>openTab(b.dataset.tab)));$('#tabContent').addEventListener('click',e=>{let u=e.target.closest('[data-use]');if(u)inspectOwned(state.inventory.find(i=>i.id===u.dataset.use));let a=e.target.closest('[data-action]');if(a)action(a.dataset.action);if(e.target.id==='netCreate'||e.target.id==='netJoin'){if(state.chapter==='surface'||state.chapter==='create'||state.chapter==='descent'){notify('Descend into the mine to join a party.');return}const endpoint=$('#netEndpoint')?.value.trim(),name=($('#netName')?.value.trim()||'Crawler').slice(0,16);if(!endpoint){notify('Enter your hosted WSS server URL first.');return}localStorage.setItem('dck-net-url',endpoint);localStorage.setItem('dck-net-name',name);const btn=e.target;btn.disabled=true;window.DCKNet.connect(endpoint,name).then(()=>e.target.id==='netCreate'?window.DCKNet.createRoom():window.DCKNet.joinRoom(prompt('Enter your 6-character party code:')||'')).then(()=>{notify('PARTY CONNECTED');openTab('party')}).catch(err=>notify('CO-OP: '+err.message)).finally(()=>{btn.disabled=false})}if(e.target.id==='netResume'){const btn=e.target;btn.disabled=true;window.DCKNet.resumeSavedParty().catch(err=>{notify('CO-OP: '+err.message);btn.disabled=false})}if(e.target.id==='netLeave'){window.DCKNet?.leave();netPlayers={};openTab('party')}});$('#quickItems').addEventListener('click',e=>{let b=e.target.closest('[data-item]');if(b)inspectOwned(state.inventory.find(i=>i.id===b.dataset.item))});$('#saveBtn').onclick=campaignMenu;window.startDungeonAudio({
  context:()=>audio??=new(window.AudioContext||window.webkitAudioContext)(),
  scene:()=>state.hall?'hall':bossFight?(bossFight.e.cityPit?'pit':'fight'):state.cityInterior?(['tavern','forge','shadow','pit'].includes(state.cityInterior.id)?state.cityInterior.id:'city'):state.chapter==='mine'&&isCityFloor(state.floor)&&(state.cityServices||[]).some(p=>near(p,8))?'city':state.chapter==='descent'||(state.chapter==='surface'&&$('#descentFilm'))?'descent':state.chapter==='create'?'midnight':state.chapter==='surface'?(!state.introComplete?(['midnight','collapse','entrances'][state.introPage??0]||'ruins'):'ruins'):'dungeon',
  setEffects:enabled=>{sound=enabled}
});$('#newRun').onclick=campaignMenu;$('#modalClose').onclick=()=>closeModal(true);$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal(true)});window.addEventListener('beforeunload',save);}
function storageMenu(q){
 if(basicRefuge(q)){notify('No locker in this refuge.');return}
 state.storage??=[];
 const available=state.inventory.filter(i=>transferableQuantity(state.inventory,i,state.equipment?.[i.slot]===i.id?1:0)>0);
 const count=i=>transferableQuantity(state.inventory,i,state.equipment?.[i.slot]===i.id?1:0);
 showModal('<h2>CRAWLER LOCKER</h2><p>Shared across sanctuaries and floors.</p><h3>Deposit</h3>'+available.map((i,n)=>'<button class="widebtn" data-deposit="'+n+'">'+safeAttr(i.name)+' ×'+count(i)+'</button>').join('')+'<h3>Withdraw</h3>'+state.storage.map((i,n)=>'<button class="widebtn" data-withdraw="'+n+'">'+safeAttr(i.name)+' ×'+i.qty+'</button>').join('')+'<button class="widebtn" id="storageBack">BACK</button>');
 const transfer=(from,to,item,qty)=>{if(!moveStack(from,to,item,qty))return false;save();render();storageMenu(q);return true};
 $$('[data-deposit]').forEach(b=>b.onclick=()=>{const item=available[Number(b.dataset.deposit)];promptStackTransfer(item,()=>state.inventory,'Deposit',qty=>transfer(state.inventory,state.storage,item,qty))});
 $$('[data-withdraw]').forEach(b=>b.onclick=()=>{const item=state.storage[Number(b.dataset.withdraw)];promptStackTransfer(item,()=>state.storage,'Withdraw',qty=>transfer(state.storage,state.inventory,item,qty))});
 $('#storageBack').onclick=()=>sanctuaryMenu(q);
}function sanctuaryMenu(q){if(basicRefuge(q)){notify('Food and washroom only. Approach a service and tap Interact.');return}const price=merchantTonicPrice(state.floor,merchantStanding());showModal('<h2>SANCTUARY</h2><p>Protected quarters • Gold: '+state.gold+'</p><p>Guild trade standing: '+merchantTerms()+'</p><button class="widebtn" id="restSafe">'+(q.rested?'BED — USED':'REST AT BED')+'</button><button class="widebtn" id="buySafe">MERCHANT: TONIC — '+price+' GOLD</button><button class="widebtn" id="stashSafe">'+(q.cache?'STORAGE — EMPTY':'OPEN SUPPLY CHEST')+'</button><button class="widebtn" id="lockerSafe">PERSONAL STORAGE</button><button class="widebtn" id="leaveSafe">RETURN</button>');$('#restSafe').onclick=()=>{if(!q.rested){q.rested=true;restoreHealth(state.maxHp);state.mp=state.maxMp;unlock('Safe harbor');save();render()}sanctuaryMenu(q)};$('#buySafe').onclick=()=>{if(state.gold>=price){state.gold-=price;giveItem('tonic',1);save();render()}else notify('Not enough gold for a health tonic.');sanctuaryMenu(q)};$('#stashSafe').onclick=()=>{if(q.cache)return;const nearby=nearbyContainers(state);if(!nearby.some(c=>c.source===q)){notify('Move closer to the supply chest.');return}if(partyGuest()){closeModal();sendPartyPosition();window.DCKNet.sendIntent('loot')}else startLoot(nearby,null)};$('#lockerSafe').onclick=()=>storageMenu(q);$('#leaveSafe').onclick=closeModal}function giveItem(id,n){let i=state.inventory.find(v=>v.id===id);if(i){normalizeOddAccessory(i);i.qty+=n}else{let names={tonic:'Health tonic',torch:'Torch',shard:'Mana shard'};state.inventory.push(normalizeOddAccessory({id,name:supplies[id]?.name||names[id]||id,icon:supplies[id]?.icon||'✦',qty:n,desc:supplies[id]?.desc||'Dungeon supply'}))}}let bagPage=0, activeLoot=null, remoteLoot=null, lootSignature='';
const lootNames={scrap:'Metal scrap',rubber:'Rubber strips',wire:'Copper wire',fuel:'Fuel cell','meth-cargo':'Sealed meth cargo','box-Bronze':'Bronze loot box',gold:'Gold coins',tonic:'Health tonic',torch:'Torch',shard:'Mana shard'};
const lootIcons={'meth-cargo':'▣','box-Bronze':'🎁',gold:'◉',tonic:'🧪',torch:'🔥',shard:'🔷'};
let outfitAngle=0;
function outfitPanel(){
  const slots=[['weapon','Weapon','Unarmed'],['armor','Armor','Everyday clothes'],['charm','Charm','None'],['toe','Toe ring','None'],['pin','Button','None']];
  const rows=slots.map(([slot,label,empty])=>{
    const item=state.inventory.find(i=>i.id===state.equipment?.[slot]);
    return '<dt>'+label+'</dt><dd>'+safeAttr(item?.name||empty)+'</dd>';
  }).join('');
  return '<section class="bag-outfit" aria-label="Equipped outfit"><button id="turnOutfit" aria-label="Rotate your crawler"><canvas id="bagCrawler" width="96" height="128"></canvas><small>↻ Rotate</small></button><dl><dt>Crawler</dt><dd>'+safeAttr(crawlerTitle())+'</dd>'+rows+'</dl></section><p class="muted">'+safeAttr(oddEquipmentReadout())+'</p>'+(wardrobeAllowed(state,sanctuaryAt(state.x,state.y))?button('bagWardrobe','Change clothing'):'');
}
function drawOutfit(){
  const canvas=$('#bagCrawler'),g=canvas.getContext('2d');
  const dirs=['down','side','up','side'];
  g.clearRect(0,0,96,128);g.imageSmoothingEnabled=false;g.save();
  if(outfitAngle===3){g.translate(96,0);g.scale(-1,1)}
  g.drawImage(crawlerPose(dirs[outfitAngle],0),0,0,96,128);g.restore();
}
const skillPaths={
  Vanguard:{bonus:'+15 maximum health · +2 armor',nodes:[['Fortitude','+10 maximum health'],['Bulwark','+2 armor']]},
  Arcanist:{bonus:'+20 maximum mana · unlock Mend',nodes:[['Reservoir','+8 maximum mana'],['Channeling','+5 spell bonus']]},
  Reaver:{bonus:'+4 power',nodes:[['Precision','+2 power'],['Ferocity','+3 power']]},
  Ranger:{bonus:'+3 power · +8 HP',nodes:[['Marksman','+3 power'],['Trailcraft','+10 maximum health']]},
  Alchemist:{bonus:'+12 MP · +3 spell damage',nodes:[['Catalyst','+4 spell bonus'],['Elixir craft','+8 maximum health']]},
  Sentinel:{bonus:'+4 armor · +10 HP',nodes:[['Iron wall','+2 armor'],['Retaliation','+3 power']]}
};
const subclasses={
 Vanguard:[['Aegis','armor',5],['Juggernaut','maxHp',35]],
 Arcanist:[['Stormcaller','spellBonus',9],['Mana Sage','maxMp',35]],
 Reaver:[['Executioner','power',9],['Blood Knight','maxHp',30]],
 Ranger:[['Deadeye','power',8],['Pathfinder','maxHp',30]],
 Alchemist:[['Transmuter','spellBonus',8],['Field Medic','maxHp',30]],
 Sentinel:[['Bulwark Commander','armor',6],['Avenger','power',8]]
};
function chooseSubclass(index){
 const options=subclasses[state.specialization],entry=options?.[index];
 if(!entry||state.subclass||!state.identityLocked||state.floor<8||state.skillPoints<2)return;
 const nodes=skillPaths[state.specialization].nodes;
 if(nodes.some(([name])=>(state.branches?.[name]||0)<2))return;
 const [name,stat,bonus]=entry;state.skillPoints-=2;state.subclass=name;state[stat]=(state[stat]||0)+bonus;
 if(stat==='maxHp')state.hp+=bonus;if(stat==='maxMp')state.mp+=bonus;
 openPaths.add('Advanced subclass');persistCampaign();render();backpack();
}
const racialPaths={
 Human:[['Adaptability','power',2],['Survivor','maxHp',10]],
 Elf:[['Moon reserve','maxMp',8],['Arcane affinity','spellBonus',4]],
 Dwarf:[['Stone skin','armor',2],['Deep endurance','maxHp',12]],
 Cat:[['Sharp claws','power',3],['Nine lives','maxHp',10]],
 Dog:[['Pack strength','power',2],['Iron loyalty','maxHp',15]],
 'Mutant Crab':[['Shell plating','armor',3],['Crusher claw','power',4]],
 Wizard:[['Mana well','maxMp',12],['Runic mastery','spellBonus',5]],
 Zombie:[['Undead vigor','maxHp',15],['Grave strength','power',3]]
};
const racialMoves={Human:['Last Stand',6,0],Elf:['Moonbolt',7,1],Dwarf:['Stonebreaker',6,0],Cat:['Razor Pounce',5,0],Dog:['Pack Charge',6,0],'Mutant Crab':['Pincer Crush',7,0],Wizard:['Runic Flare',8,1],Zombie:['Grave Strike',6,0]};
function trainRace(index){
 const path=racialPaths[state.character?.race],ranks=state.racialRanks??=[0,0];
 if(!state.identityLocked||!path||![0,1].includes(index)||state.skillPoints<1||ranks[index]>=3||(index===1&&ranks[0]<2))return;
 const [name,stat,amount]=path[index];state.skillPoints--;ranks[index]++;
 state[stat]=(state[stat]||0)+amount;if(stat==='maxHp')state.hp+=amount;if(stat==='maxMp')state.mp+=amount;
 openPaths.add('Racial abilities');persistCampaign();render();backpack();
}
// Previous saves stored the stat bonuses but not the foundation purchases.
function normalizeFoundationRanks(s){
 const valid=s.foundationRanks&&['power','armor'].every(k=>Number.isSafeInteger(s.foundationRanks[k])&&s.foundationRanks[k]>=0);
 if(!valid){s.foundationRanks={power:0,armor:0};s.foundationRanksLegacy=true}
 return s.foundationRanks;
}
function trainFoundation(s,key){
 if(!['power','armor'].includes(key)||s.guildTrained!==true||s.dead||!Number.isSafeInteger(s.skillPoints)||s.skillPoints<1)return false;
 const ranks=normalizeFoundationRanks(s);
 if(ranks[key]>=Number.MAX_SAFE_INTEGER)return false;
 s.skillPoints--;ranks[key]++;
 if(key==='power')s.power+=2;else{s.maxHp+=15;s.armor++}
 return true;
}
function foundationRankLabel(s,key){
 const rank=normalizeFoundationRanks(s)[key];
 return s.foundationRanksLegacy?'Tracked rank '+rank:'Rank '+rank;
}
const openPaths=new Set(['Foundations']);
function skillsPanel(){
  const points=state.skillPoints;
  const node=(name,info,control)=>'<div class="skill-node"><div><b>'+name+'</b><small>'+info+'</small></div>'+control+'</div>';
  const limb=(name,info,nodes)=>'<details class="skill-limb" data-path="'+name+'" '+(openPaths.has(name)?'open':'')+'><summary>'+name+'<small>'+info+'</small></summary><div class="skill-stem">'+nodes+'</div></details>';
  const cost=(attr,disabled=false)=>'<button class="smallbtn" '+attr+' '+(!points||disabled?'disabled':'')+'>Train · 1 SP</button>';
  let html='<div class="skill-tree"><div class="skill-root">Skill tree <b>'+points+' SP available</b></div>';
  html+=limb('Foundations','All crawlers · No rank cap', (state.foundationRanksLegacy?'<p class="muted">Legacy training bonuses are preserved. Earlier foundation ranks were not recorded; tracked ranks count new training only.</p>':'')+node('Weapon mastery · '+foundationRankLabel(state,'power'),'Next rank: +2 power · 1 SP',cost('data-up="power"'))+node('Iron constitution · '+foundationRankLabel(state,'armor'),'Next rank: +15 maximum health · +1 armor · 1 SP',cost('data-up="armor"')));
  for(const [name,path] of Object.entries(skillPaths)){
    const active=state.specialization===name,locked=state.floor<4;
    let nodes=node(name,path.bonus,active?'':locked||state.identityLocked?'':'<button class="smallbtn" data-class="'+name+'">Choose class</button>');
    for(const [i,[skill,effect]] of path.nodes.entries()){
      const rank=active?(state.branches?.[skill]||0):0,requires=i&&(!active||(state.branches?.[path.nodes[0][0]]||0)<2);
      nodes+=node(skill+' · '+rank+'/3',(rank===3?'Maximum rank reached · '+effect+' per rank':'Next rank: '+effect+' · 1 SP')+(requires?' · Requires '+path.nodes[0][0]+' 2/3':''),rank===3?'':cost('data-branch="'+skill+'"',!active||locked||requires));
    }
    html+=limb(name,locked?'Unlocks on Floor 4':active?'Active class':'Class path',nodes);
  }
  const options=subclasses[state.specialization];
  if(state.identityLocked&&options){
    const available=state.floor>=8&&skillPaths[state.specialization].nodes.every(([n])=>(state.branches?.[n]||0)>=2);
    html+=limb('Advanced subclass','Floor 8 · Both class skills rank 2 · 2 SP',options.map(([name,stat,bonus],i)=>node(name,'+'+bonus+' '+({maxHp:'maximum HP',maxMp:'maximum MP',spellBonus:'spell damage'}[stat]||stat),state.subclass?(state.subclass===name?'Selected':'Locked'):'<button class="smallbtn" data-subclass="'+i+'" '+(!available||points<2?'disabled':'')+'>Choose · 2 SP</button>')).join(''));
  }
  const race=state.character?.race,path=racialPaths[race],ranks=state.racialRanks||[0,0];
  if(state.identityLocked&&path){html+=limb('Racial abilities',race,path.map(([name,stat,amount],i)=>node(name+' · '+ranks[i]+'/3',(ranks[i]>=3?'Maximum rank reached · ':'Next rank: ')+'+'+amount+' '+({maxHp:'maximum HP',maxMp:'maximum MP',spellBonus:'spell damage'}[stat]||stat)+(ranks[i]>=3?' per rank':' · 1 SP')+(i?' · requires first skill at rank 2':''),ranks[i]>=3?'':cost('data-racial="'+i+'"',i===1&&ranks[0]<2))).join('')+node(racialMoves[race][0],'Unlocks at racial second skill rank 2',''))}
  return html+masteryPanel()+spellLoadoutPanel()+'</div>';
}
let bagSection='general', bagOrganized=null;
const BAG_ORDER_KEY='dck-pack-organized';
function organizeBag(items){
  return [...items].sort((a,b)=>String(a.name||a.id).localeCompare(String(b.name||b.id),'en',{sensitivity:'base'})||
    (Number(b.rank)||1)-(Number(a.rank)||1)||String(a.id).localeCompare(String(b.id),'en'));
}
function organizedBagEnabled(){
  if(bagOrganized===null){try{bagOrganized=localStorage.getItem(BAG_ORDER_KEY)==='1'}catch{bagOrganized=false}}
  return bagOrganized;
}
const POCKET_SIZE=12;
// Inventory pockets are views of the same owned stacks. Dual-use consumables
// remain in General, even when a crafting recipe can consume them.
const craftingPocketIds=new Set([...craftRecipes.flatMap(recipe=>Object.keys(recipe.cost)).filter(id=>!hotItems.includes(id)),'gem-ruby','gem-sapphire','gem-emerald']);
function isCraftingMaterial(item){return !!item&&!item.slot&&craftingPocketIds.has(item.id)}
function backpack(){
  if(personalMenusLocked()){lockHint();return}
  if(state.dead||bossFight||activeLoot||remoteLoot||state.chapter==='create')return;
  normalizeOddAccessories();
  const count=item=>item.qty-(bagSection!=='trade'&&state.equipment?.[item.slot]===item.id?1:0);
  const boxes=bagSection==='boxes';
  const trading=bagSection==='trade',materials=bagSection==='materials';
  const available=trading?(state.tradeInventory||[]).filter(i=>i.qty>0):state.inventory.filter(item=>count(item)>0&&item.id.startsWith('box-')===boxes&&(boxes||isCraftingMaterial(item)===materials));
  const organized=organizedBagEnabled();
  const items=organized?organizeBag(available):available;
  const pages=Math.max(1,Math.ceil(items.length/POCKET_SIZE));
  bagPage=Math.min(bagPage,pages-1);
  const entries=items.slice(bagPage*POCKET_SIZE,(bagPage+1)*POCKET_SIZE);
  const selectedHot=hotName(state.hotItem)||'Choose item';
  const picture=item=>'<img class="pack-icon" alt="" src="item-art.svg#'+itemArt(item)+'">';
  const slots=entries.map((item,i)=>'<button class="bag-slot rank-'+Math.min(5,item.rank||1)+'" data-slot="'+i+'" title="'+safeAttr(item.name)+'">'+picture(item)+'<span>'+safeAttr(item.name)+'</span><small>×'+count(item)+'</small></button>');
  while(slots.length<POCKET_SIZE)slots.push('<div class="bag-slot empty" aria-hidden="true"></div>');
  const sections=['general','equipped','materials','boxes','trade','skills'].map(id=>'<button data-bag-section="'+id+'" aria-pressed="'+(bagSection===id)+'">'+(id==='boxes'?'Loot boxes':id==='trade'?'For sale':id==='materials'?'Crafting materials':id)+'</button>').join('');
  const statLine='<div class="bag-stats">'+(conditionText()?'<span>'+conditionText()+'</span>':'')+'<span>HP '+state.hp+'/'+state.maxHp+'</span><span>MP '+state.mp+'/'+state.maxMp+'</span><span>Level '+state.level+'</span><span>Power '+state.power+'</span><span>Armor '+state.armor+'</span><span>Gold '+state.gold+'</span><span>XP '+state.xp+'/'+state.nextXp+'</span><span>Spell bonus '+(state.spellBonus||0)+'</span>'+(state.pet?'<span>'+safeAttr(state.pet.name||animalNames[state.pet.species])+(state.pet.crawler?' · Crawler Lv '+state.pet.level:' · Pet')+'</span>':'')+(state.teaPower?'<span>Tea +'+state.teaPower+' power this floor</span>':'')+'</div>';
  let body;
  if(bagSection==='skills')body=skillsPanel()+(canMend()?'<button class="widebtn" id="bagMend">Mend · 8 MP</button>':'');
  else if(bagSection==='equipped'){
    body='<div class="gear-board">'+outfitPanel()+'<div class="gear-sockets">'+['weapon','armor','charm','toe','pin'].map(slot=>{
      const item=state.inventory.find(i=>i.id===state.equipment?.[slot]);
      const fallback={weapon:'Unarmed',armor:'Everyday clothes',charm:'Empty',toe:'Empty',pin:'Empty'};
      const symbol={weapon:'⚔',armor:'⬟',charm:'◇',toe:'○',pin:'◉'};const slotLabel={toe:'Toe ring',pin:'Button'}[slot]||slot;
      return '<button class="gear-socket" data-gear="'+slot+'">'+(item?picture(item):'<i>'+symbol[slot]+'</i>')+'<span><small>' +slotLabel+'</small><b>'+safeAttr(item?.name||fallback[slot])+'</b></span></button>';
    }).join('')+'</div></div>';
  }else{
    body='<button id="bagOrganize" class="widebtn" aria-pressed="'+organized+'">Organize A–Z</button><div class="bag-grid">'+slots.join('')+'</div><div class="bag-nav">'+(boxes||materials?'':'<button id="bagHot">X · '+safeAttr(selectedHot)+'</button>')+'<button id="bagPrev" aria-label="Previous pocket" '+(!bagPage?'disabled':'')+'>‹</button><span role="status" aria-live="polite">Pocket '+(bagPage+1)+' / '+pages+' · '+items.length+' stacks</span><button id="bagNext" aria-label="Next pocket" '+(bagPage+1>=pages?'disabled':'')+'>›</button></div><div id="bagDetail" aria-live="polite">'+(items.length?'':boxes?'No unopened loot boxes.':materials?'No crafting materials in your backpack.':'No loose items in your backpack.')+'</div>';
  }
  showModal('<div class="bag-layout rpg-pack" data-section="'+bagSection+'"><h2>Backpack</h2>'+(state.chapter==='mine'&&!state.hall&&!state.cityInterior&&!sanctuaryAt(state.x,state.y)?'<p role="status">WARNING: Enemies can attack while your backpack is open.</p>':'')+(bagSection==='equipped'?'':outfitPanel())+statLine+'<nav class="bag-sections" aria-label="Backpack sections">'+sections+'</nav><div class="bag-section-body">'+body+'</div></div>');
  drawOutfit();$('#turnOutfit').onclick=()=>{outfitAngle=(outfitAngle+1)%4;drawOutfit()};if($('#bagWardrobe'))$('#bagWardrobe').onclick=()=>showCreator(backpack);
  $$('[data-bag-section]').forEach(button=>button.onclick=()=>{bagSection=button.dataset.bagSection;bagPage=0;backpack()});
  $$('[data-gear]').forEach(button=>button.onclick=()=>{
    const slot=button.dataset.gear,current=state.inventory.find(i=>i.id===state.equipment?.[slot]);
    if(current){inspectOwned(current);return}
    const choices=state.inventory.filter(i=>i.slot===slot&&i.qty>0);
    showModal('<div class="bag-layout"><h2>Equip '+slot+'</h2>'+choices.map((item,i)=>'<button class="widebtn" data-choice="'+i+'">'+picture(item)+safeAttr(item.name)+'</button>').join('')+(choices.length?'':'<p>No '+slot+' items in your backpack.</p>')+'<button id="gearBack" class="widebtn">Back to equipment</button></div>',backpack);
    $('#gearBack').onclick=backpack;
    $$('[data-choice]').forEach(b=>b.onclick=()=>inspectOwned(choices[Number(b.dataset.choice)]));
  });
  if(bagSection==='skills'){
    $$('[data-subclass]').forEach(b=>b.onclick=()=>chooseSubclass(Number(b.dataset.subclass)));
    $$('[data-racial]').forEach(b=>b.onclick=()=>trainRace(Number(b.dataset.racial)));
    for(const limb of $$('[data-path]'))limb.ontoggle=()=>{if(!limb.isConnected)return;if(limb.open)openPaths.add(limb.dataset.path);else openPaths.delete(limb.dataset.path)};
    for(const b of $$('[data-prepare]'))b.onclick=()=>{
      const id=b.dataset.prepare,ready=prepared();if(!learned(id))return;
      if(ready.includes(id))state.spellLoadout=ready.filter(v=>v!==id);
      else if(ready.length<3)state.spellLoadout=[...ready,id];else return;
      openPaths.add('Spells');persistCampaign();backpack();
    };
    if($('#bagMend'))$('#bagMend').onclick=()=>{if(mend()){persistCampaign();render();backpack()}else notify('Mend requires injury and 8 mana.')};
    $$('[data-up]').forEach(button=>{button.disabled=state.skillPoints<1;button.onclick=()=>{
      const key=button.dataset.up;if(!trainFoundation(state,key))return;
      const name=key==='power'?'Weapon mastery':'Iron constitution';
      feed(name+' upgraded · '+foundationRankLabel(state,key)+'.');persistCampaign();render();backpack();notify(name+' · '+foundationRankLabel(state,key));
    }});
  }
  if(bagSection!=='general'&&!boxes&&!trading&&!materials)return;
  $('#bagOrganize').onclick=()=>{
    bagOrganized=!organized;bagPage=0;
    try{localStorage.setItem(BAG_ORDER_KEY,bagOrganized?'1':'0')}catch{}
    backpack();
  };
  if(!boxes&&!materials)$('#bagHot').onclick=()=>chooseHot(backpack);
  $('#bagPrev').onclick=()=>{bagPage--;backpack()};
  $('#bagNext').onclick=()=>{bagPage++;backpack()};
  $$('[data-slot]').forEach(button=>button.onclick=()=>{
    const item=entries[Number(button.dataset.slot)];
    if(trading){promptStackTransfer(item,()=>state.tradeInventory,'Return to backpack',qty=>{if(!moveStack(state.tradeInventory,state.inventory,item,qty))return false;persistCampaign();render();backpack()});return}
    inspectOwned(item,true);
  });
}
const LOOT_RADIUS=3;
function nearbyContainers(player){
  const nearby=[];
  function add(source,name,index,x,y){
    const distance=Math.hypot(x-player.x,y-player.y);
    if(distance<=LOOT_RADIUS&&(index<0||enemyLineOfSight(player,{x,y},sightOpaque)))nearby.push({source,name,index,distance});
  }
  if(!player.hall)entities.forEach((e,i)=>{
    if(!e.looted&&((e.type==='enemy'&&!e.alive)||(e.type==='loot'&&e.alive)))add(e,e.name||'Dungeon cache',i,e.x,e.y);
  });
  const hall=player.hall,q=state.sanctuaries?.[hall?.index];
  if(hall&&q?.room&&!q.cache&&!basicRefuge(q)){
    const stations=hall.wing?sanctuaryWings[hall.wing]?.stations:guildStations;
    const chest=stations?.find(s=>s.kind==='chest');
    if(chest){
      const distance=Math.hypot(hall.x-chest.x,hall.y-chest.y);
      if(distance<=1.6)nearby.push({source:q,name:'Sanctuary supply chest',index:-1-hall.index,distance});
    }
  }
  return nearby.sort((a,b)=>a.distance-b.distance);
}
function startLoot(containers,owner){
  const rows=[];
  for(const {source,name,index} of containers){
    source.contents??=index<0?[{id:'box-Bronze',qty:1}]:[{id:'gold',qty:5+Math.floor(Math.random()*10)},{id:Math.random()<.5?'tonic':'torch',qty:1}];
    if(index>=0&&!source.rareMaterialRolled){source.rareMaterialRolled=true;const rare=rareCorpseMaterial(source,state.floor);if(rare)source.contents.push({id:rare,qty:1});}
    if(index>=0&&!source.specimenRolled){source.specimenRolled=true;const id=creatureSpecimen(source);if(id)source.contents.push({id,qty:1});}
    if(index>=0&&!source.wholeCreatureRolled){source.wholeCreatureRolled=true;const id=wholeCreatureItem(source);if(id)source.contents.push({id,qty:1});}
    for(const item of source.contents)rows.push({...item,itemName:item.name,index,name,key:String(rows.length)});
  }
  if(!rows.length)return;
  activeLoot={owner,name:'Nearby loot',rows,sessionId:Math.random().toString(36).slice(2,10)};
  persistCampaign();if(!owner)window.dungeonActionEffect?.('field-loot');drawLoot(activeLoot,!owner);sendPartyWorld();
}
function incomingLootItem(row){
  const qty=Number(row.qty);
  const canonical=canonicalDrop(row.id,qty)||socketedGear(row.id,qty)||enchantedGear(row.id,qty)||{};
  const {name:sourceName,itemName,index,key,...metadata}=row;
  const desc={gold:'Currency accepted by sanctuary merchants.',tonic:'Drink to recover health.',torch:'Lights nearby dungeon tiles.',shard:'Restores mana.','box-Bronze':'Open from your backpack for a random reward.'};
  const effect=canonical.effect==='buff'?'Gain '+(2+canonical.rank)+' power until you leave this floor. Replaces any active tea.':canonical.effect==='boon'?'Spend 5 mana to learn a permanent +'+canonical.rank+' spell damage.':'';
  return {...canonical,...metadata,id:row.id,name:itemName||canonical.name||lootNames[row.id]||supplies[row.id]?.name||row.id,desc:row.desc||canonical.desc||supplies[row.id]?.desc||desc[row.id]||effect||'Dungeon loot.'};
}
function drawLoot(session,canTake){
  let lastIndex=null;
  const rows=session.rows.map(row=>{
    let heading=lastIndex===row.index?'':'<h3>'+safeAttr(row.name||session.name)+'</h3>';
    lastIndex=row.index;
    return heading+'<button class="loot-row" data-take="'+safeAttr(row.key??row.id)+'" '+(canTake?'':'disabled')+'><b>'+safeAttr(incomingLootItem(row).icon||lootIcons[row.id]||'✦')+'</b><span>'+safeAttr(incomingLootItem(row).name)+'</span><span>×'+Number(row.qty)+'</span></button>';
  }).join('');
  showModal('<small>GAME PAUSED</small><h2>Nearby loot</h2><p>'+(canTake?'Choose items from bodies and chests within three tiles.':'A party member is searching nearby containers.')+'</p><div class="loot-pocket">'+rows+'</div>'+(canTake?'<div class="bag-nav"><button id="takeAll">Take all</button><button id="leaveLoot">Leave</button></div>':''));
  if(!canTake)return;
  const take=id=>partyGuest()?window.DCKNet.sendIntent('take_'+(session.sessionId?session.sessionId+'_':'')+id):transferLoot(id);
  $$('[data-take]').forEach(b=>b.onclick=()=>{
    const row=session.rows.find(r=>String(r.key??r.id)===b.dataset.take);
    if(!row)return;
    inspectItem(incomingLootItem(row),(row.id==='gold'?'Collect gold':'Add to bag')+' ×'+row.qty,()=>take(b.dataset.take),{loot:true,allowLeave:true});
  });
  $('#takeAll').onclick=()=>take('all');$('#leaveLoot').onclick=closeModal;
}
function finishLoot(){
  activeLoot=null;remoteLoot=null;lootSignature='';last=0;
  $('#modal').classList.add('hidden');modalBack=null;returnToField();persistCampaign();sendPartyWorld();render();
}
function canonicalDrop(id,qty){
 if(typeof id!=='string'||!Number.isSafeInteger(qty)||qty<1||qty>9999)return null;
 if(Object.hasOwn(supplies,id))return {id,...supplies[id],qty};
 if(id==='shard')return {id,name:'Mana shard',icon:'✦',qty};
 if(/^box-(Bronze|Silver|Gold|Legendary|Celestial|Pet)$/.test(id))return {id,name:id.slice(4)+' loot box',icon:'🎁',qty,desc:'Open for randomized dungeon rewards.'};
 const match=/^(.+)-([1-5])$/.exec(id),base=match&&rewardCatalog.find(i=>i.id===match[1]);if(!base)return null;
 const rank=Number(match[2]),mods=rankedModifiers(base,rank);
 return {...base,id,rank,mods,qty};
}
function requestGuestDrop(item,qty){
 if(state.pendingPartyDrop){notify('An earlier drop is awaiting confirmation.');return}
 if(!canonicalDrop(item.id,qty)){notify('This item cannot be dropped in a party yet.');return}
 const held=[];if(!moveStack(state.inventory,held,item,qty))return;
 const nonce=crypto.randomUUID().replace(/-/g,'');
 state.pendingPartyDrop={nonce,room:window.DCKNet.roomCode,held};
 try{writeCampaign()}catch{state.pendingPartyDrop=null;restoreReservedDrop(held);notify('Save unavailable; drop cancelled.');return}
 window.DCKNet.sendDrop({nonce,id:item.id,qty});
 notify('Waiting for host to place your bag.');render();backpack();
}
function restoreReservedDrop(held){for(const piece of held||[]){const old=state.inventory.find(i=>i.id===piece.id);if(old)old.qty+=piece.qty;else state.inventory.push(piece)}}
function resolveGuestDrop(d){
 const pending=state.pendingPartyDrop;if(!pending||d.nonce!==pending.nonce)return;
 if(!partyGuest()||pending.room!==window.DCKNet.roomCode)return;
 const priorInventory=JSON.parse(JSON.stringify(state.inventory));
 if(!d.ok)restoreReservedDrop(pending.held);
 state.pendingPartyDrop=null;
 try{writeCampaign()}catch{state.inventory=priorInventory;state.pendingPartyDrop=pending;notify('Drop confirmation awaiting a successful save.');return}
 notify(d.ok?'Your bag is on the dungeon floor.':'Drop rejected; items returned.');render();
}
function processGuestDrop(d){
 if(!window.DCKNet?.isHost)return;
 const nonce=d.nonce;if(!/^[a-f0-9]{32}$/.test(nonce||''))return;
 state.partyDropReceipts??={};
 const prior=state.partyDropReceipts[nonce];if(prior){window.DCKNet.sendDropResult(d.id,nonce,prior.ok);return}
 const p=d.player,piece=canonicalDrop(d.item,d.qty);
 const ok=!!(piece&&p&&p.floor===state.floor&&!p.hall&&p.hp>0&&!state.dead&&!bossFight&&!activeLoot&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&tile(p.x,p.y)===1&&!sanctuaryAt(p.x,p.y));
 if(ok)entities.push({type:'loot',name:'Dropped backpack',x:p.x,y:p.y,alive:true,droppedBag:true,contents:[piece],dropNonce:nonce});
 state.partyDropReceipts[nonce]={ok};
 try{writeCampaign()}catch{delete state.partyDropReceipts[nonce];if(ok)entities.pop();window.DCKNet.sendDropResult(d.id,nonce,false);return}
 window.DCKNet.sendDropResult(d.id,nonce,ok);sendPartyWorld();render();
}
function recoverRankedGear(id,qty){
 const socketed=socketedGear(id,qty);if(socketed){const old=state.inventory.find(i=>i.id===id);if(old)old.qty+=qty;else state.inventory.push(socketed);return true}
 const runed=enchantedGear(id,qty);if(runed){const old=state.inventory.find(i=>i.id===id);if(old)old.qty+=qty;else state.inventory.push(runed);return true}
 const match=/^(.+)-([1-5])$/.exec(id);if(!match)return false;
 const base=rewardCatalog.find(i=>i.id===match[1]);if(!base)return false;
 const rank=Number(match[2]),mods=rankedModifiers(base,rank);
 const labels={power:'power',armor:'armor',spellBonus:'spell damage'};
 const desc=base.effect==='buff'?'Gain '+(2+rank)+' power until you leave this floor. Replaces any active tea.':base.effect==='boon'?'Spend 5 mana to learn a permanent +'+rank+' spell damage.':Object.entries(mods).map(([key,n])=>(n>0?'+':'')+n+' '+labels[key]).join(' · ');
 const existing=state.inventory.find(i=>i.id===id);if(existing){existing.qty+=qty}else state.inventory.push({...base,id,rank,mods,desc,qty});
 return true;
}
function receiveLoot(bundle,announce=true){
  if(!bundle||typeof bundle!=='object'||Array.isArray(bundle))return;
  for(const [id,qty] of Object.entries(bundle)){
    if(!Number.isSafeInteger(qty)||qty<1||qty>100000)continue;
    if(recoverRankedGear(id,qty))continue;
    if(id==='gold')state.gold+=qty;
    else if(id==='box-Bronze'){for(let i=0;i<qty;i++)awardBox('Bronze',announce)}
    else if(supplies[id]||/^box-(Bronze|Silver|Gold|Legendary|Celestial|Pet)$/.test(id)||id==='shard')giveItem(id,qty);
  }
}
function flushPartyLoot(){if(!window.DCKNet?.isHost)return;for(const [delivery,p] of Object.entries(state.pendingLootDeliveries||{}))if(p.room===window.DCKNet.roomCode)window.DCKNet.sendLoot(p.owner,p.bundle,delivery)}
function storePartyLootReceipt(delivery){if(!window.DCKNet?.isHost||!state.pendingLootDeliveries?.[delivery])return;const entry=state.pendingLootDeliveries[delivery];delete state.pendingLootDeliveries[delivery];try{writeCampaign()}catch{state.pendingLootDeliveries[delivery]=entry}}
function receivePartyLoot(d){
 if(!partyGuest()||!/^[a-f0-9]{32}$/.test(d.delivery||''))return false;
 const key=window.DCKNet.roomCode+'/'+d.delivery;state.partyLootReceipts??={};
 if(state.partyLootReceipts[key]){window.DCKNet.ackLoot(d.delivery);return true}
 // Save inventory and receipt together before acknowledging delivery.
 const oldInventory=JSON.parse(JSON.stringify(state.inventory)),oldGold=state.gold;
 try{receiveLoot(d.items);state.partyLootReceipts[key]=true;writeCampaign()}catch{state.inventory=oldInventory;state.gold=oldGold;delete state.partyLootReceipts[key];notify('Loot delivery awaiting a successful save.');return false}
 window.DCKNet.ackLoot(d.delivery);render();return true
}
function transferLoot(key){
  if(!activeLoot)return;
  const {owner,rows}=activeLoot,bundle=Object.create(null);const delivery=owner?crypto.randomUUID().replace(/-/g,''):null;const rollback=owner?{rows:rows.slice(),sources:new Map()}:null;
  for(const row of rows.slice()){
    if(key!=='all'&&key!==row.key)continue;
    const source=row.index<0?state.sanctuaries[-1-row.index]:entities[row.index];
    if(!source||!Array.isArray(source.contents))continue;
    const i=source.contents.findIndex(item=>item.id===row.id);
    if(i<0)continue;
    if(rollback&&!rollback.sources.has(source))rollback.sources.set(source,{contents:source.contents.slice(),cache:source.cache,looted:source.looted,alive:source.alive});const piece=source.contents[i];source.contents.splice(i,1);rows.splice(rows.indexOf(row),1);
    if(source.droppedBag&&!owner){const existing=state.inventory.find(i=>i.id===piece.id);if(existing)existing.qty+=piece.qty;else state.inventory.push({...piece})}else bundle[row.id]=(bundle[row.id]||0)+piece.qty;
    if(!source.contents.length){
      if(row.index<0)source.cache=true;else{source.looted=true;if(source.type==='loot')source.alive=false}
      if(!owner&&!source.droppedBag){unlock('Scavenger');state.loots=(state.loots||0)+1;if(state.loots===3)ridiculous('Personal Space Is for the Living');if(state.loots===15)ridiculous('Estate Sale Enthusiast','Silver')}
    }
  }
  if(Object.keys(bundle).length){
    if(owner){state.pendingLootDeliveries??={};state.pendingLootDeliveries[delivery]={owner,bundle,room:window.DCKNet.roomCode};try{writeCampaign()}catch{delete state.pendingLootDeliveries[delivery];for(const [source,prior] of rollback.sources)Object.assign(source,prior);rows.splice(0,rows.length,...rollback.rows);notify('Unable to save loot transaction. Try again.');return}window.DCKNet.sendLoot(owner,bundle,delivery)}else receiveLoot(bundle);
    persistCampaign();
  }
  persistCampaign();if(!rows.length){finishLoot();return}
  drawLoot(activeLoot,!owner);sendPartyWorld();
}
function syncLoot(session){
  const signature=session?JSON.stringify(session):'';
  if(signature===lootSignature)return;
  const inspect=$('#inspectScreen');
  if(remoteLoot&&inspect?.open&&inspect.dataset.fieldLoot==='yes'){inspect.close();resumeInspectionClock();}
  if(!session){if(remoteLoot){remoteLoot=null;lootSignature='';$('#modal').classList.add('hidden');modalBack=null;returnToField()}return}
  lootSignature=signature;remoteLoot=session;drawLoot(session,session.owner===window.DCKNet.playerId);
}

function loot(){if(window.DCKNet?.recovering)return;if(state.hall&&!state.dead&&!activeLoot&&!remoteLoot){hallInteract();return}if(state.dead||activeLoot||remoteLoot)return;if(state.chapter==='create'||state.chapter==='surface'||state.chapter==='descent')return;if(bossFight)return;const nearby=nearbyContainers(state);
if(nearby.length){if(partyGuest())window.DCKNet.sendIntent('loot');else startLoot(nearby,null);return}
let sanctuary=sanctuaryAt(state.x,state.y);if(sanctuary){sanctuaryMenu(sanctuary);return}notify('No remains or cache nearby.')}function action(a){if(fieldActionBlocked())return;if(a==='loot')loot();if(a==='attack')attack();if(a==='interact')interact();if(a==='hot')hotUse();if(a==='jump')jump()}
let worldClock=0;const remoteCooldown=new Map();
function partyGuest(){return !!window.DCKNet?.inRoom&&!window.DCKNet.isHost}
let partyEncounter=null,partySelectedTarget=null;
let lastLootRetry=0;
function sendPartyPosition(){
 if(!window.DCKNet?.inRoom)return;
 window.DCKNet.sendState({hall:state.hall?{index:state.hall.index,x:state.hall.x,y:state.hall.y,wing:state.hall.wing||null}:null,gear:gearLook(),oddEquipment:oddEquipmentFlags(),character:state.character,floor:state.floor,x:state.x,y:state.y,level:state.level,hp:state.hp,maxHp:state.maxHp,mp:state.mp,maxMp:state.maxMp,power:state.power,armor:state.armor,spellBonus:state.spellBonus||0,spells:prepared(),name:localStorage.getItem('dck-net-name')||'Crawler'});
}
function sendPartyWorld(){if(!window.DCKNet?.isHost)return;if(Date.now()-lastLootRetry>5000){lastLootRetry=Date.now();flushPartyLoot();flushPartyRounds()}window.DCKNet.sendWorld({floor:state.floor,recapHold:arrivalRecapRemaining()?state.recapHold:null,layoutVersion:state.layoutVersion||3,npc:state.npc,rivals:state.rivals,hazards:state.hazards,discoveries:state.discoveries,secrets:state.secrets,breakables:state.breakables,relay:state.relay,crew:state.season?.crew,campaignWon:!!state.campaignWon,loot:activeLoot,encounter:bossFight?{index:entities.indexOf(bossFight.e),name:bossFight.e.name,hp:bossFight.e.hp,max:bossFight.e.max,turn:bossFight.turn,assist:bossFight.assist||0,roundId:bossFight.roundId,actions:bossFight.partyActions||{},strength:bossFight.partyStrength||{},intent:bossIntent(bossFight),busy:animatingTurn,hostReady:!!bossFight.hostChoice,targets:[bossFight.e,...(bossFight.group||[]).map(i=>entities[i]).filter(e=>e?.alive&&e!==bossFight.e)].map(e=>({index:entities.indexOf(e),name:e.name,hp:e.hp,max:e.max,x:e.x,y:e.y}))}:null,scenery:state.scenery,chests:(state.sanctuaries||[]).map(q=>!!q.cache),sanctuaryLayouts:(state.sanctuaries||[]).map(q=>q.interiorLayout||0),sanctuaryHallLayouts:(state.sanctuaries||[]).map(q=>q.hallLayout||0),sanctuaryKinds:(state.sanctuaries||[]).map(q=>basicRefuge(q)?'basic':'guild'),enemies:entities.map((e,i)=>({i,x:e.x,y:e.y,hp:e.hp,max:e.max,type:e.type,name:e.name,sprite:e.sprite,boss:!!e.boss,chief:e.chief,localBoss:!!e.localBoss,alive:e.alive,looted:!!e.looted,hatchling:!!e.hatchling,corpseHatched:!!e.corpseHatched,passiveGrub:!!e.passiveGrub,hostileCrawler:!!e.hostileCrawler,profile:e.profile,droppedBag:!!e.droppedBag})),collapse:Math.ceil(state.collapseLeft)})}
function applyPartyWorld(w){if(!partyGuest()||!w||!Number.isInteger(w.floor)||w.floor<state.floor||w.floor>FINAL_FLOOR)return;if(w.campaignWon&&w.floor>=FINAL_FLOOR&&!state.campaignWon){state.campaignWon=true;caption('Rescue frequency','All eighteen floors clear. Seattle hears the last bell.',true);persistCampaign()}const sharedLayout=w.layoutVersion===5?5:w.layoutVersion===4?4:3;const changedFloor=w.floor!==state.floor;if(changedFloor||state.chapter==='mine'&&(state.layoutVersion||3)!==sharedLayout){bossFight=null;if(changedFloor){clearMovement();state.dead=false;state.hp=Math.max(1,state.hp)}state.floor=w.floor;if(state.floor>=4&&!state.maxMp)state.mp=state.maxMp=35;generate(sharedLayout);$('#floorTag').textContent='FLOOR '+String(state.floor).padStart(2,'0');$('#roomName').textContent=names[(state.floor-1)%names.length].toUpperCase();closeModal();notify('PARTY FLOOR '+state.floor)}syncLoot(w.loot);partyEncounter=w.encounter||null;if(Array.isArray(w.rivals))state.rivals=w.rivals;if(Array.isArray(w.secrets)){for(const p of w.secrets){if(p.opened&&Number.isInteger(p.cx)&&Number.isInteger(p.cy)&&p.cx>=3&&p.cx<W-3&&p.cy>=3&&p.cy<H-3&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>1&&p.x<W-2&&p.y>1&&p.y<H-2&&Math.abs(p.dx)+Math.abs(p.dy)===1&&Number.isInteger(p.dx)&&Number.isInteger(p.dy))carveSecret({...p,opened:false})}state.secrets=w.secrets;state.secretFloor=state.floor}if(Array.isArray(w.breakables))state.breakables=w.breakables;if(Array.isArray(w.discoveries)){state.discoveryFloor=state.floor;state.discoveries=w.discoveries}if(w.hazards&&typeof w.hazards==='object'){state.hazardFloor=state.floor;state.hazards=w.hazards}if(w.relay?.floor===state.floor){const pinned=state.relay?.pinned;state.relay={...w.relay,pinned}}if(w.npc&&Number.isInteger(w.npc.x)&&Number.isInteger(w.npc.y)){
 const old=state.npc,moved=old&&(old.x!==w.npc.x||old.y!==w.npc.y);
 state.npc={...w.npc,fromX:moved?old.x:old?.fromX,fromY:moved?old.y:old?.fromY,walkAt:moved?performance.now():old?.walkAt};
 }if(w.crew)season().crew=w.crew;if(Array.isArray(w.scenery))state.scenery=w.scenery;if(Array.isArray(w.chests))(state.sanctuaries||[]).forEach((q,i)=>q.cache=!!w.chests[i]);if(Array.isArray(w.sanctuaryLayouts)&&w.sanctuaryLayouts.length===state.sanctuaries?.length){for(const [i,q] of state.sanctuaries.entries()){const v=w.sanctuaryLayouts[i];if(!Number.isInteger(v)||v<0||v>=sanctuaryPartitionPatterns.length||(q.interiorLayout||0)===v)continue;q.interiorLayout=v;const h=state.hall;if(h?.index===i&&sanctuaryWingLayout(h.wing,v)?.partitions.some(([x,y])=>x===h.x&&y===h.y||x===step?.nx&&y===step?.ny)){h.x=6;h.y=7;step=null;clearMovement();visualX=h.x;visualY=h.y;}for(const r of q.residents||[]){if(!sanctuaryWingLayout(r.wing,v)?.partitions.some(([x,y])=>x===r.x&&y===r.y))continue;const spot=sanctuaryResidentSpawn(r.wing,[5,7],(x,y,wing)=>q.residents.some(other=>other!==r&&other.wing===wing&&other.x===x&&other.y===y)||(h?.index===i&&h.wing===wing&&h.x===x&&h.y===y),(wing,x,y)=>!sanctuaryWingLayout(wing,v)?.furniture.some(([a,b])=>a===x&&b===y)&&x>=1&&x<=11&&y>=2&&y<=7&&!(x===6&&y>=6));if(spot){[r.x,r.y]=spot;delete r.walkVisual}}}}if(Array.isArray(w.sanctuaryHallLayouts)&&w.sanctuaryHallLayouts.length===state.sanctuaries?.length){for(const [i,q] of state.sanctuaries.entries()){const v=w.sanctuaryHallLayouts[i];if(!Number.isInteger(v)||v<0||v>=sanctuaryHallOrders.length||(q.hallLayout||0)===v)continue;q.hallLayout=v;if(state.hall?.index===i&&!state.hall.wing){step=null;clearMovement();visualX=state.hall.x;visualY=state.hall.y;miniDrawFloor=null;}}}if(Array.isArray(w.sanctuaryKinds)&&w.sanctuaryKinds.length===state.sanctuaries?.length){for(const [i,q] of state.sanctuaries.entries()){const v=w.sanctuaryKinds[i];if(!['basic','guild'].includes(v)||i<2&&v==='basic'||(q.refugeKind||'guild')===v)continue;q.refugeKind=v;if(state.hall?.index===i){state.hall.wing=null;state.hall.x=6;state.hall.y=7;step=null;clearMovement();visualX=6;visualY=7;miniDrawFloor=null;}}}for(let v of w.enemies||[]){if(!Number.isInteger(v.i)||v.i<0||v.i>=100000)continue;let e=entities[v.i];if(v.type==='loot'&&(!e||e.type!=='loot')){e={type:'loot',name:v.name||'Cache',droppedBag:!!v.droppedBag};while(entities.length<v.i)entities.push({type:'loot',alive:false,looted:true,x:0,y:0});entities[v.i]=e}if(v.type==='enemy'&&!v.hatchling&&(!e||e.type!=='enemy')){e={type:'enemy',name:v.name||'Enemy',sprite:v.sprite||'skeleton',boss:!!v.boss,chief:v.chief,localBoss:!!v.localBoss,max:v.max||1};while(entities.length<v.i)entities.push({type:'loot',alive:false,looted:true,x:0,y:0});entities[v.i]=e}if(v.hatchling&&state.floor===2&&Number.isInteger(v.i)&&v.i>=0&&v.i<100000&&!e?.hatchling){e={...floorEnemy(2,0,v.x,v.y),hatchling:true,budded:true,name:'Grub hatchling',max:5};while(entities.length<v.i)entities.push({type:'loot',alive:false,looted:true,x:0,y:0});entities[v.i]=e}if(!e||!Number.isInteger(v.x)||!Number.isInteger(v.y)||v.x<0||v.x>=W||v.y<0||v.y>=H)continue;e.x=v.x;e.y=v.y;if(Number.isFinite(v.max)&&v.max>0)e.max=v.max;if(Number.isFinite(v.hp))e.hp=Math.max(0,Math.min(e.max||9999,v.hp));if(e.type==='enemy'&&e.alive===true&&!v.alive)markCreatureDeath(e);e.alive=!!v.alive;e.looted=!!v.looted;e.corpseHatched=!!v.corpseHatched;e.passiveGrub=!!v.passiveGrub}if(Number.isFinite(w.collapse))state.collapseLeft=Math.max(0,w.collapse);if(arrivalRecapRemaining(w.recapHold)&&(!state.hall||!arrivalRecapRemaining()))holdForArrivalRecap(w.recapHold);
 if(changedFloor&&state.floor===4&&!state.identityLocked&&!state.hall&&state.sanctuaries?.[0])enterHall(state.sanctuaries[0]);
 if(changedFloor)persistCampaign();
 const threat=entities[partyEncounter?.index];if(threat?.alive&&Math.hypot(threat.x-state.x,threat.y-state.y)<=3)interruptBackpack();}
// The current private-party architecture resolves encounters around the host.
function partyCanStartEncounter(host,guest,enemy,range=2.15){
 return host.chapter==='mine'&&!host.dead&&!host.hall&&!host.cityInterior&&!guest.hall&&guest.hp>0&&host.floor===guest.floor&&Math.hypot(host.x-enemy.x,host.y-enemy.y)<=3&&Math.hypot(guest.x-enemy.x,guest.y-enemy.y)<=range;
}
function partyIntent(d){if(!window.DCKNet?.isHost||d.player?.floor!==state.floor)return;
if(activeLoot){if(activeLoot.owner===d.id){
if(d.action==='loot_close')finishLoot();else if(d.action.startsWith('take_')){const prefix='take_'+activeLoot.sessionId+'_';if(activeLoot.sessionId?d.action.startsWith(prefix):true)transferLoot(d.action.slice(activeLoot.sessionId?prefix.length:5))}
}return}
if(d.action.startsWith('take_')||d.action==='loot_close')return;
if(d.action.startsWith('round_')){acceptPartyAction(d);return}
let now=performance.now();if(now-(remoteCooldown.get(d.id)||-1000)<450)return;remoteCooldown.set(d.id,now);let p=d.player;if(d.action!=='loot'&&sanctuaryAt(p.x,p.y))return;if(!['loot','attack'].includes(d.action))return;let range=2.15;if(bossFight){let e=bossFight.e;return}if(d.action==='loot'){const sources=nearbyContainers(p);if(sources.length&&!modalOpen())startLoot(sources,d.id);return}const target=entities.filter(e=>e.type==='enemy'&&e.alive&&!e.passiveGrub&&partyCanStartEncounter(state,p,e,range)&&!sanctuaryAt(e.x,e.y)&&crawlerLineClear(e.x,e.y)&&enemyLineOfSight(p,e,sightOpaque)).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];if(target)beginBoss(target);else sendPartyWorld()}
let partyTrade=null,tradeDraft=[];
function tradeRows(o){return Array.isArray(o)?o:o?.item?[o]:[]}
function tradeMenu(){if(window.DCKNet?.recovering)return;
 if(!window.DCKNet?.inRoom||state.dead||bossFight||activeLoot||remoteLoot)return;
 if(!partyTrade){if(state.pendingTrade){const p=state.pendingTrade;if(p.token)window.DCKNet.recoverTrade(p.id,p.token);notify('Previous trade awaiting recovery.');return}showModal('<h2>PLAYER TRADE</h2><p>Stand within three tiles of another crawler.</p>'+Object.entries(netPlayers).filter(([id,p])=>p.floor===state.floor&&!p.hall&&Math.hypot(p.x-state.x,p.y-state.y)<=3).map(([id,p])=>'<button class="widebtn" data-trade-peer="'+safeAttr(id)+'">'+safeAttr(p.name||'Crawler')+'</button>').join('')+'<button class="widebtn" id="tradeBack">BACK</button>');$$('[data-trade-peer]').forEach(b=>b.onclick=()=>window.DCKNet.trade('trade_open',{target:b.dataset.tradePeer}));$('#tradeBack').onclick=closeModal;return}
 const t=partyTrade,held=state.pendingTrade;
 const label=o=>o.item==='gold'?'Gold':(canonicalDrop(o.item,o.qty)?.name||o.item)+(canonicalDrop(o.item,o.qty)?.rank?' · Rank '+canonicalDrop(o.item,o.qty).rank:'');
 const lines=o=>tradeRows(o).map(v=>'<div>'+safeAttr(label(v))+' ×'+v.qty+'</div>').join('')||'<div>No offer</div>';
 const available=state.inventory.filter(i=>i.qty>(state.equipment?.[i.slot]===i.id?1:0)&&canonicalDrop(i.id,1));
 const editing=!held&&!t.mine;
 showModal('<h2>TRADE WITH '+safeAttr(t.peerName)+'</h2><h3>Your offer</h3>'+lines(t.mine||held?.offer||tradeDraft)+'<h3>Their offer</h3>'+lines(t.theirs)+'<p>'+(t.accepted?'You accepted. ':'')+(t.peerAccepted?'Partner accepted.':'')+'</p>'+(editing?'<label>Offer<select id="tradeItem"><option value="gold">Gold ('+state.gold+')</option>'+available.map(i=>'<option value="'+safeAttr(i.id)+'">'+safeAttr(i.name)+' ×'+(i.qty-(state.equipment?.[i.slot]===i.id?1:0))+'</option>').join('')+'</select></label><label>Quantity<input id="tradeQty" type="number" min="1" max="9999" value="1"></label><button class="widebtn" id="tradeAdd">ADD TO OFFER</button>'+tradeDraft.map((v,i)=>'<button class="smallbtn" data-trade-remove="'+i+'">Remove '+safeAttr(label(v))+'</button>').join('')+'<button class="widebtn" id="tradeOffer" '+(!tradeDraft.length?'disabled':'')+'>LOCK OFFER</button>':'')+'<button class="widebtn" id="tradeAccept" '+(!t.mine||!t.theirs||t.accepted||held?.id!==t.id?'disabled':'')+'>ACCEPT EXCHANGE</button><button class="widebtn" id="tradeCancel">CANCEL TRADE</button>');
 if(editing){
 $('#tradeAdd').onclick=()=>{const id=$('#tradeItem').value,qty=Number($('#tradeQty').value),old=tradeDraft.find(v=>v.item===id),total=qty+(old?.qty||0),item=state.inventory.find(i=>i.id===id),limit=id==='gold'?state.gold:item?item.qty-(state.equipment?.[item.slot]===id?1:0):0;if(!Number.isSafeInteger(qty)||qty<1||total>Math.min(9999,limit)||(!old&&tradeDraft.length>=12))return notify('Invalid quantity or offer limit reached.');if(old)old.qty=total;else tradeDraft.push({item:id,qty});tradeMenu()};
 $$('[data-trade-remove]').forEach(b=>b.onclick=()=>{tradeDraft.splice(Number(b.dataset.tradeRemove),1);tradeMenu()});
 $('#tradeOffer').onclick=()=>reserveTrade(t,tradeDraft);
 }
 $('#tradeAccept').onclick=()=>window.DCKNet.trade('trade_accept',{id:t.id,version:t.version});
 $('#tradeCancel').onclick=()=>window.DCKNet.trade('trade_cancel',{id:t.id});
}
function reserveTrade(t,offer){
 if(state.pendingTrade||!offer.length||offer.length>12)return;
 for(const {item:id,qty} of offer){const item=state.inventory.find(i=>i.id===id),limit=id==='gold'?state.gold:item?item.qty-(state.equipment?.[item.slot]===id?1:0):0;if(!Number.isSafeInteger(qty)||qty<1||qty>Math.min(9999,limit)||(id!=='gold'&&!canonicalDrop(id,qty)))return notify('Offer unavailable.')}
 const held=[];let gold=0;for(const {item:id,qty} of offer){if(id==='gold'){state.gold-=qty;gold+=qty}else moveStack(state.inventory,held,state.inventory.find(i=>i.id===id),qty)}
 state.pendingTrade={id:t.id,token:crypto.randomUUID().replace(/-/g,''),offer:offer.map(v=>({...v})),held,gold};
 try{writeCampaign()}catch{state.gold+=gold;restoreReservedDrop(held);state.pendingTrade=null;notify('Save failed. Offer cancelled.');return}
 window.DCKNet.trade('trade_offer',{id:t.id,offer:state.pendingTrade.offer,token:state.pendingTrade.token});tradeMenu();
}
function endTrade(d){
 const p=state.pendingTrade;
 if(p?.id===d.id){
  const oldInventory=JSON.parse(JSON.stringify(state.inventory)),oldGold=state.gold;
  try{
   if(!d.ok){state.gold+=p.gold??(p.offer?.item==='gold'?p.offer.qty:0);restoreReservedDrop(p.held)}
   else if(d.received){const bundle=Object.create(null);for(const v of tradeRows(d.received))bundle[v.item]=(bundle[v.item]||0)+v.qty;receiveLoot(bundle,false)}
   state.pendingTrade=null;
   writeCampaign();
  }catch{
   state.inventory=oldInventory;state.gold=oldGold;state.pendingTrade=p;
   if(partyTrade?.id===d.id){partyTrade=null;tradeDraft=[];closeModal()}
   notify('Trade confirmation awaiting a successful save. Reopen trade to recover.');render();return false;
  }
 }
 if(partyTrade?.id===d.id){partyTrade=null;tradeDraft=[];closeModal()}
 if(p?.id===d.id||p==null){notify(d.ok?'Trade completed.':'Trade cancelled.');render()}
 return true;
}
function acceptPartyAction(d){
 const b=bossFight,p=d.player,m=/^round_([a-f0-9]{32})_([0-9]{1,5})_(strike|punch|kick|stomp|stab|cut|slash|thrust|smash|overhead|quickshot|aimedshot|staffstrike|staffsweep|attack|guard|focus|cast[0-2])(?:_([0-9]{1,5}))?$/.exec(d.action);
 if(!b||!m||animatingTurn||m[1]!==b.roundId||Number(m[2])!==b.turn||p.hall||p.hp<=0||p.floor!==state.floor||sanctuaryAt(p.x,p.y)||Math.hypot(p.x-b.e.x,p.y-b.e.y)>3||!enemyLineOfSight(p,b.e,sightOpaque))return;
 b.partyActions??={};if(b.partyActions[d.id])return;
 const index=m[4]===undefined?entities.indexOf(b.e):Number(m[4]),target=entities[index];if(!target?.alive||!(target===b.e||(b.group||[]).includes(index))||!enemyLineOfSight(p,target,sightOpaque))return;
 const action=m[3]==='strike'?physicalAttackChoices(p.gear?.weapon||null)[0][0]:m[3];const physical=physicalAttackChoices(p.gear?.weapon||null).find(([id])=>id===action);if(!physical&&!['guard','focus'].includes(action)&&!/^cast[0-2]$/.test(action))return;
 if(strengthAfter(b.partyStrength?.[d.id],action)===null)return;
 b.partyTargets??={};b.partyDamage??={};b.partyTargets[d.id]=index;
 const slot=/^cast([0-2])$/.exec(m[3]),spell=slot&&p.spells?.[Number(slot[1])],ability=spell&&Object.hasOwn(techniques,spell)?techniques[spell]:null;
 if(slot&&(!ability||p.mp<abilityCost(spell,p)||state.floor<ability.floor))return;
 b.partyActions[d.id]=action;(b.partyParticipants??={})[d.id]={...p};b.partySpellCosts??={};b.partySpellDetails??={};
 if(ability){b.partySpellCosts[d.id]=abilityCost(spell,p);const damage=Math.min(1000,techniqueDamage(spell,p,target)),racial=spell==='racial'?racialEffect(p):{};b.partyDamage[d.id]=damage;b.partySpellDetails[d.id]={spell,magic:!!racial.magic,guard:!!ability.guard||!!racial.guard||['brace','bastion'].includes(spell),heal:spell==='mend'?30+(p.spellBonus||0):Math.floor(Math.min(target.hp,damage)*(racial.heal||ability.heal||0))};}
 if(physical)b.partyDamage[d.id]=physicalStrikeDamage(action,p.gear?.weapon||null,(p.power||8)+2,target,{toe:p.oddEquipment?.toe===true&&p.character?.shoes==='Barefoot'});
 if(m[3]==='focus')b.partyDamage[d.id]=0;
 b.log='Ally action locked: '+Object.keys(b.partyActions).length+' ready.';
 persistCampaign();bossScreen();sendPartyWorld();
 resumeReadyPartyRound();
}
function resolvePartyTargets(b){
 if(!window.DCKNet?.isHost)return 0;
 let primary=0;
 for(const [id,rawDamage] of Object.entries(b.partyDamage||{})){
 const p=netPlayers[id]||b.partyParticipants?.[id];if(!p||p.hp<=0||p.floor!==state.floor||p.hall||sanctuaryAt(p.x,p.y)||Math.hypot(p.x-b.e.x,p.y-b.e.y)>3)continue;
 const index=b.partyTargets?.[id],target=entities[index];
 if(!target?.alive||!(target===b.e||(b.group||[]).includes(index))||!enemyLineOfSight(p,target,sightOpaque))continue;
 const spell=b.partySpellDetails?.[id]?.spell,magic=spell&&(['magic','mana'].includes(techniques[spell]?.scale)||b.partySpellDetails?.[id]?.magic||['bell','tide','catalyst'].includes(spell));const damage=criticalStrike(resolvedStrike(rawDamage,target,bossIntent({...b,e:target}),!!magic),target,spell||b.partyActions[id]);
 if(target===b.e){primary+=damage;continue}
 target.hp=Math.max(0,target.hp-damage);
 if(target.hp===0){finalizeEnemyDeaths([target]);state.kills++;state.xp+=target.xp||0;window.DCKNet.sendReward(id,8,target.xp||0,null);feed(target.name+' defeated by an ally.')}
 }
 b.partyDamage={};return primary;
}
function flushPartyRounds(){if(!window.DCKNet?.isHost)return;for(const p of Object.values(state.pendingPartyRounds||{}))if(p.room===window.DCKNet.roomCode)window.DCKNet.sendRoundResult(p.target,p.roundId,p.turn,p.damage,p.mana,p.heal)}
function storePartyRound(key){const p=state.pendingPartyRounds?.[key];if(!p||!window.DCKNet?.isHost)return;delete state.pendingPartyRounds[key];try{writeCampaign()}catch{state.pendingPartyRounds[key]=p}}
function partyRoundDamage(b,e,won=false,announcedIntent=null){
 if(!window.DCKNet?.isHost)return;
 for(const [id,choice] of Object.entries(b.partyActions||{})){
 const p=netPlayers[id]||b.partyParticipants?.[id];if(!p||p.hp<=0||p.floor!==state.floor||p.hall||sanctuaryAt(p.x,p.y)||Math.hypot(p.x-e.x,p.y-e.y)>3)continue;
 const strength=b.partyStrength??={};
 strength[id]=strengthAfter(strength[id],choice)??0;
 const spell=b.partySpellDetails?.[id],cost=b.partySpellCosts?.[id]||0;
 const survivors=(b.group||[]).map(i=>entities[i]).filter(v=>v?.alive&&v!==e);const threat=won?survivors[0]:e;let damage=threat?Math.max(1,Math.floor(threat.atk*enemyIntentMultiplier(!won&&announcedIntent?announcedIntent:bossIntent({...b,e:threat}))*((choice==='guard'||choice==='focus'||spell?.guard)?0.2:0.65))-Math.floor((p.armor||0)*.3)):0;
 const used=b.partyUnderwearUsed??={};const underwear=underwearProtection(damage,p.oddEquipment?.shield===true&&p.character?.shirt==='None'&&p.character?.pants==='Underwear'&&p.character?.shoes==='Barefoot'&&!p.gear?.armor,used[id]);damage=underwear.hit;used[id]=underwear.spent;
 const key=id+'/'+b.roundId+'/'+b.turn;(state.pendingPartyRounds??={})[key]={room:window.DCKNet.roomCode,target:id,roundId:b.roundId,turn:b.turn,damage,mana:choice==='focus'?focusMana(p.maxMp||0):-cost,heal:spell?.heal||0};
 }
 b.partyActions={};b.partySpellCosts={};b.partySpellDetails={};b.partyTargets={};b.partyDamage={};b.partyParticipants={};
}
function receivePartyRound(d){
 if(!partyGuest()||!/^[a-f0-9]{32}$/.test(d.roundId||'')||!Number.isInteger(d.turn)||d.turn<1||!Number.isInteger(d.damage)||d.damage<0||!Number.isInteger(d.mana))return false;
 const key=d.roundId+'/'+d.turn;state.partyRoundReceipts??=[];
 if(state.partyRoundReceipts.includes(key)){window.DCKNet.ackRound(d.roundId,d.turn);return true}
 const old={hp:state.hp,mp:state.mp,dead:state.dead};state.partyRoundReceipts.push(key);
 if(!state.dead){state.hp=Math.max(0,Math.min(state.maxHp,state.hp+(d.heal||0))-d.damage);state.mp=Math.max(0,Math.min(state.maxMp,state.mp+d.mana));if(state.hp===0)state.dead=true}
 try{writeCampaign()}catch{Object.assign(state,old);state.partyRoundReceipts.pop();return false}
 window.DCKNet.ackRound(d.roundId,d.turn);if(state.dead&&!old.dead)openDeath();else notify('Party turn resolved');render();return true
}
function partyActionControls(h){
 const t=partyEncounter,e=entities[t?.index];if(!t?.roundId||!e||state.dead||state.hall||sanctuaryAt(state.x,state.y)||Math.hypot(state.x-e.x,state.y-e.y)>3)return;
 const row=document.createElement('div');row.className='field-stat';
 const strength=battleStrength(t.strength?.[window.DCKNet.playerId]);
 const choice=t.actions?.[window.DCKNet.playerId];const intent=document.createElement('p');intent.textContent='Strength '+strength+'/100 · '+state.mp+' MP · Incoming: '+(t.intent||'Enemy attack');row.appendChild(intent);
 const targets=(t.targets||[]).filter(v=>v.hp>0);const select=document.createElement('select');select.setAttribute('aria-label','Enemy target');for(const v of targets){const opt=document.createElement('option');opt.value=String(v.index);opt.textContent=v.name+' · '+v.hp+'/'+v.max+' HP';select.appendChild(opt)}if(targets.some(v=>v.index===partySelectedTarget))select.value=String(partySelectedTarget);select.onchange=()=>{partySelectedTarget=Number(select.value);for(const btn of row.querySelectorAll('button'))btn.refreshCost?.()};if(!choice&&targets.length>1)row.appendChild(select);
 if(choice)row.appendChild(document.createTextNode('Action locked: '+(/^cast[0-2]$/.test(choice)?moveName(prepared()[Number(choice.slice(-1))]||'bell'):choice)));
 else for(const a of [...physicalAttackChoices().map(([id])=>id),'guard','focus',...prepared().map((_,i)=>'cast'+i)]){const b=document.createElement('button');b.className='smallbtn';const spell=/^cast[0-2]$/.test(a)?prepared()[Number(a.slice(-1))]:null;const label=spell?moveName(spell)+' · '+abilityCost(spell)+' MP':a==='focus'?'Focus':physicalAttackChoices().find(([id])=>id===a)?.[1]||a;
 b.setAttribute('aria-label',label);
 b.refreshCost=()=>{
  const detail=moveDetail(spell||a,entities[Number(select.value||t.index)]||e);
  b.textContent=label+(detail?' · '+detail:'');b.setAttribute('aria-description',detail);
 };
 b.refreshCost();b.disabled=!!t.busy||strengthAfter(strength,a)===null||!!(spell&&state.mp<abilityCost(spell));b.onclick=()=>{window.DCKNet.sendIntent('round_'+t.roundId+'_'+t.turn+'_'+a+(targets.length?'_'+select.value:''));for(const child of row.querySelectorAll('button'))child.disabled=true};row.appendChild(b)}
 h.appendChild(row);
}
function updatePartyRoster(){const el=$('#netRoster');if(el){el.textContent='Party members connected: '+(window.DCKNet?.inRoom?Object.keys(netPlayers).length+1:0)+' / 4';if(window.DCKNet?.inRoom){const b=document.createElement('button');b.className='smallbtn';b.textContent='Player trade';b.onclick=tradeMenu;el.appendChild(b)}}}
window.addEventListener('dcknet',e=>{const d=e.detail||{};if(remoteLoot&&!partyGuest())syncLoot(null);if(!partyGuest())partyEncounter=null;
if(activeLoot?.owner&&d.type==='player_left'&&activeLoot.owner===d.id)finishLoot();
if(activeLoot?.owner&&!window.DCKNet?.inRoom)finishLoot();
if(d.type==='trade_recovery_unknown'){if(state.pendingTrade?.id===d.id)notify('Trade receipt unavailable; reserved items remain protected.')}else if(d.type==='round_stored'){storePartyRound(d.key)}else if(d.type==='round_result'){if(partyGuest())receivePartyRound(d)}else if(d.type==='trade_state'){if(partyTrade?.id!==d.trade.id)tradeDraft=[];partyTrade=d.trade;if(!bossFight&&!activeLoot&&!remoteLoot&&!state.dead)tradeMenu();else window.DCKNet.trade('trade_cancel',{id:d.trade.id})}else if(d.type==='trade_end'){endTrade(d)}else if(d.type==='drop_request'){processGuestDrop(d)}else if(d.type==='drop_result'){resolveGuestDrop(d)}else if(d.type==='loot_stored'){storePartyLootReceipt(d.delivery)}else if(d.type==='loot_bundle'){receivePartyLoot(d)}else if(d.type==='reward'){if(partyGuest()){petVictory();if(d.guardian)recordGuardian(d.guardian.floor,d.guardian.name);state.gold+=d.gold||0;state.xp+=d.xp||0;if(d.item)giveItem(d.item,1);checkLevel();save();render();notify('PARTY REWARD RECEIVED')}}else if(d.type==='world'){applyPartyWorld(d.world)}else if(d.type==='combat_intent'){partyIntent(d)}else if(d.type==='players'){netPlayers=d.players||{};render();updatePartyRoster()}else if(d.type==='player_state'){netPlayers[d.id]=d.player;}else if(d.type==='player_left'){delete netPlayers[d.id];resumeReadyPartyRound();render();updatePartyRoster()}else if(d.type==='room'){safeCheckpoint=null;persistCampaign();flushPartyLoot();flushPartyRounds();notify('PRIVATE ROOM '+d.code);if($('#netResume'))openTab('party');const p=state.pendingPartyDrop;if(p&&p.room===d.code&&partyGuest())window.DCKNet.sendDrop({nonce:p.nonce,id:p.held[0].id,qty:p.held[0].qty});render()}else if(d.type==='status'){if(window.DCKNet?.connected&&state.pendingTrade?.token)window.DCKNet.recoverTrade(state.pendingTrade.id,state.pendingTrade.token);if(!window.DCKNet?.inRoom){partyTrade=null;tradeDraft=[]}const el=$('#netStatus');if(el)el.textContent=d.text;const room=$('#netRoom');if(room)room.textContent=d.code?'ROOM '+d.code:'No active room';updatePartyRoster()}else if(d.type==='error'){notify('CO-OP: '+d.message)}});
function collapseTick(dt){
 if(arrivalRecapRemaining())return;
 if(state.campaignWon)return;if(modalOpen()&&$('#rivalScene'))return;if(bossFight&&!window.DCKNet?.inRoom)return;if(state.chapter==='surface'||state.chapter==='create'||state.chapter==='descent'||state.dead)return;state.collapseLeft=Math.max(0,(state.collapseLeft??900)-dt);if(state.floor===2&&state.relay&&!state.relay.used){const high=highWater();if(high!==!!state.relay.high){state.relay.high=high;
   if(high){beep(480,.12);setTimeout(()=>beep(480,.12),220);notify('Two bells · blue crossings submerged')}else notify('Water recedes · crossings open')}}
 if(state.relay?.race==='live'&&state.relay.raceStart-state.collapseLeft>75){state.relay.race='lost';highlight('Night Shift reached the station first and took the purse.',4)}
 let n=Math.ceil(state.collapseLeft);updateCollapseDisplay();if(evacuationOpen(state.collapseLeft)&&state.recapAlertFloor!==state.floor){state.recapAlertFloor=state.floor;caption('UNDERFLOOR NETWORK','Five minutes until collapse. The recap is live on safe-room televisions. The stairs are now open.',true);notify('TV RECAP LIVE · STAIRS OPEN');beep(660,.2);persistCampaign()}for(let t of [60,10])if(n<=t&&!state.warned.includes(t)){state.warned.push(t);ai('Floor collapse in '+t+' seconds. Find the stairs, crawler.','priority');notify('COLLAPSE WARNING: '+t+'s')}if(n===0){bossFight=null;state.collapsed=true;state.dead=true;state.hp=0;save();openDeath()}}document.addEventListener('click',e=>{let b=e.target.closest('[data-class]');if(b)chooseClass(b.dataset.class);let t=e.target.closest('[data-branch]');if(t)trainBranch(t.dataset.branch)});function tick(ts){
if(document.hidden){last=0;requestAnimationFrame(tick);return}
updateArrivalRecap();updateMinorHealControls();updateProgressionNotice();updateCollapseDisplay();
if(window.DCKNet?.recovering){last=ts;requestAnimationFrame(tick);return}
if(pauseStarted!==null){last=ts;requestAnimationFrame(tick);return}
if(bossFight&&!window.DCKNet?.inRoom){last=ts;requestAnimationFrame(tick);return}
if(activeLoot||remoteLoot){last=ts;requestAnimationFrame(tick);return}let elapsed=last?Math.max(0,(ts-last)/1000||0):0,dt=Math.min(.05,elapsed);let nextStepStart=ts;last=ts;if(state.chapter==='mine'&&!state.dead&&!state.campaignWon&&!bossFight&&!arrivalRecapRemaining()&&!modalOpen()&&!document.querySelector('dialog[open]')&&!document.body.classList.contains('status-open')){if(advanceHunger(state,elapsed))notify('HUNGER LOW — eat a ration or visit a kitchen.')}collapseTick(Math.min(elapsed,1));if(!state.dead&&!bossFight&&state.chapter!=='create'){const sprint=!!step&&step.duration===RUN_MS&&!state.bike?.mounted;const changed=updateStamina(state,sprint,dt);if(changed){updatePace();if(state.runExhausted)notify('OUT OF STAMINA — WALK TO RECOVER')}}if(step){let p=Math.min(1,(ts-step.start)/step.duration);p=Math.max(0,p);visualX=step.x+(step.nx-step.x)*p;visualY=step.y+(step.ny-step.y)*p;if(p>=1){let done=step;nextStepStart=Math.max(ts-32,done.start+done.duration);if(!done.returning)finishStep(done.nx,done.ny,done.duration===RUN_MS);step=null;visualX=(state.cityInterior||state.hall||state).x;visualY=(state.cityInterior||state.hall||state).y}}else{visualX=(state.cityInterior||state.hall||state).x;visualY=(state.cityInterior||state.hall||state).y}if(!state.dead){if(!step){let [x,y]=movementVector(joyX,joyY,keys,stickPointer!==null);if(x||y){if(Math.abs(x)>Math.abs(y))move(Math.sign(x),0,nextStepStart);else move(0,Math.sign(y),nextStepStart);
if(step){
  const progress=(ts-step.start)/step.duration;
  visualX=step.x+(step.nx-step.x)*progress;
  visualY=step.y+(step.ny-step.y)*progress;
}
}}if(state.hall){advanceRowan(dt);advanceSanctuaryResidents(dt)}if(!partyGuest())advanceEnemySimulation(dt);worldClock+=dt;if(worldClock>(entities.length>=350?.8:.5)){worldClock=0;resumeReadyPartyRound();sendPartyWorld()}attackCooldown=Math.max(0,attackCooldown-dt);particles.forEach(p=>p.t+=dt);particles=particles.filter(p=>p.t<.65);autosaveElapsed+=dt;if(autosaveElapsed>=15){autosaveElapsed=0;persistCampaign()}netSyncClock+=dt;if(netSyncClock>.18&&window.DCKNet?.inRoom){netSyncClock=0;sendPartyPosition();}}if(!state.dead&&Math.floor(ts/200)!==Math.floor((ts-dt*1000)/200))render();else draw();requestAnimationFrame(tick)}
if('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(()=>{});
if(!load()){startStory()}else{if(!state.sanctuaries?.length&&state.safe)state.sanctuaries=[state.safe];if(state.hall&&!state.sanctuaries?.[state.hall.index]?.door)state.hall=null;
  if(!state.hall&&!state.dead){const q=sanctuaryAt(state.x,state.y);if(q?.door)enterHall(q)}
  if(!Array.isArray(state.scenery))furnishFloor();if(!state.hall&&!bossFight&&!state.dead&&state.chapter==='mine'&&(solid(state.x,state.y)||sanctuaryAt(state.x,state.y)||[[1,0],[-1,0],[0,-1],[0,1]].every(([dx,dy])=>solid(state.x+dx,state.y+dy))))chooseLanding();if(state.chapter==='mine'&&state.wildAnimal===undefined)placeAnimal();populatePatrols(true);initialiseRelay();populateRivals();populateHazards();populateDiscoveries();populateSecrets();populateWorksites();populateFactionCamps();populateCityServices();populateCityResidents();populateHiddenSociety();if(state.cityInterior&&!interiorSite())state.cityInterior=null;reveal();render();if(state.chapter==='create')showCreator()}classifyGrubs();bind();render();if(state.dead)openDeath();else if(bossFight)bossScreen();else if(state.chapter==='surface'&&state.introPage!==undefined&&!state.introComplete)crawlerIntro();if(!personalMenusLocked()&&!(state.chapter==='surface'&&state.introPage!==undefined&&!state.introComplete))openTab('journal');if(state.storyLine)caption(state.storyLine.speaker,state.storyLine.line);else if(!state.chapter)ai(quips[0]);$('#packBtn').onclick=backpack;$('#editCrawler').onclick=()=>{if(!state.dead&&!bossFight)showCreator()};requestAnimationFrame(tick);
})();

