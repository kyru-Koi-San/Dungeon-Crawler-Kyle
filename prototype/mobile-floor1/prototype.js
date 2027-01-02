(()=>{'use strict';
const canvas=document.getElementById('renderCanvas');
const notice=document.getElementById('notice');
const fpsLabel=document.getElementById('fps');
const zoneLabel=document.getElementById('zoneName');
const stick=document.getElementById('stick');
const knob=document.getElementById('knob');
const runButton=document.getElementById('run');
const interactButton=document.getElementById('interact');
const say=(message)=>{notice.textContent=message;notice.classList.add('show');};
if(!window.BABYLON){say('The 3D engine could not load. Check your connection, or return to the current game.');return;}
const B=window.BABYLON;
let engine,scene,camera,player,guide,doorTrigger,enemy,walkAxis={x:0,z:0},running=false,zone='SAFE ROOM',lastFps=0,lastOcclusion=0;
const keys=new Set();
const colliders=[];
const occluders=[];
const mat=(name,color,rough=.9)=>{const m=new B.StandardMaterial(name,scene);m.diffuseColor=B.Color3.FromHexString(color);m.specularColor=new B.Color3(.12,.12,.12);m.roughness=rough;return m;};
const box=(name,pos,size,material,collide=true)=>{const m=B.MeshBuilder.CreateBox(name,{width:size[0],height:size[1],depth:size[2]},scene);m.position.set(pos[0],pos[1],pos[2]);m.material=material;m.checkCollisions=collide;m.metadata={occluder:collide};if(collide)colliders.push(m);if(name.startsWith('wall'))occluders.push(m);return m;};
const cylinder=(name,pos,diameter,height,material)=>{const m=B.MeshBuilder.CreateCylinder(name,{diameter,height,tessellation:8},scene);m.position.set(pos[0],pos[1],pos[2]);m.material=material;m.checkCollisions=true;colliders.push(m);return m;};
const makeScene=()=>{
 scene=new B.Scene(engine);scene.clearColor=new B.Color4(.025,.035,.047,1);scene.collisionsEnabled=true;scene.gravity=new B.Vector3(0,-.18,0);
 const hemi=new B.HemisphericLight('ambient',new B.Vector3(0,1,0),scene);hemi.intensity=.72;hemi.groundColor=new B.Color3(.12,.14,.17);
 const key=new B.DirectionalLight('vault-light',new B.Vector3(-.45,-1,.35),scene);key.position.set(-8,16,-5);key.intensity=1.05;
 const floor=mat('wet slate','#29343a');const wall=mat('basalt','#465057');const trim=mat('aged bronze','#a27b48');const dark=mat('deep shadow','#111a20');const prop=mat('weathered crate','#71563d');const teal=mat('lantern glass','#3f9ca0');const guideMat=mat('guide coat','#8c6542');const skin=mat('guide face','#c69b72');const enemyMat=mat('crawler vermin','#8b4e46');
 // Continuous walkable floor: safe room and long corridor.
 const ground=B.MeshBuilder.CreateGround('stone floor',{width:16,height:54,subdivisions:18},scene);ground.position.set(0,0,17);ground.material=floor;ground.checkCollisions=true;ground.receiveShadows=true;
 // Safe-room enclosure, with a wide open doorway leading north (+Z).
 box('wall-back',[0,2,-6.2],[16,4,.65],wall);
 box('wall-left-safe',[-7.7,2,0],[.65,4,12],wall);
 box('wall-right-safe',[7.7,2,0],[.65,4,12],wall);
 // Door frame and corridor walls; opening is wide and walkable.
 box('wall-door-left',[-5.2,2,6.2],[5.2,4,.65],wall);
 box('wall-door-right',[5.2,2,6.2],[5.2,4,.65],wall);
 box('wall-door-lintel',[0,3.7,6.2],[5.2,.6,.65],trim);
 box('wall-corridor-left',[-3.5,2,23],[.65,4,34],wall);
 box('wall-corridor-right',[3.5,2,23],[.65,4,34],wall);
 box('wall-corridor-end',[0,2,40],[7.6,4,.65],wall);
 // Wall trim gives readable height and scale.
 for(let z=-5;z<39;z+=5){box('wall-band-left',[-3.14,1.15,z],[.08,.18,3.8],trim,false);box('wall-band-right',[3.14,1.15,z],[.08,.18,3.8],trim,false);}
 // Safe room details, all solid props are walk-around obstacles.
 box('altar-base',[-4.5,.55,-2.5],[2.1,1.1,1.4],prop);
 box('altar-top',[-4.5,1.15,-2.5],[2.35,.18,1.6],trim,false);
 cylinder('lantern-pedestal',[4.7,.65,-3],.72,1.3,trim);
 const lamp=B.MeshBuilder.CreateSphere('lantern-glow',{diameter:.52,segments:10},scene);lamp.position.set(4.7,1.55,-3);lamp.material=teal;
 const lanternLight=new B.PointLight('lantern-light',new B.Vector3(4.7,2,-3),scene);lanternLight.diffuse=new B.Color3(.25,.72,.75);lanternLight.intensity=1.15;lanternLight.range=9;
 box('crate-one',[-5,.55,2.4],[1.2,1.1,1.2],prop);
 box('crate-two',[5.3,.45,1.7],[1,.9,1],prop);
 // Corridor pillars and debris.
 for(const z of [13,23,33]){box('pillar-left',[-2.9,1.5,z],[.7,3,.7],trim);box('pillar-right',[2.9,1.5,z],[.7,3,.7],trim);}
 box('corridor-rubble',[-1.65,.35,18],[1.25,.7,1.15],prop);
 box('corridor-rubble',[1.65,.3,28],[1.4,.6,.9],prop);
 // Guide NPC, intentionally simple placeholder silhouette.
 guide=B.MeshBuilder.CreateCapsule('safe-room-guide',{height:2.15,radius:.43},scene);guide.position.set(1.7,1.08,-2);guide.material=guideMat;guide.checkCollisions=true;
 const head=B.MeshBuilder.CreateSphere('guide-head',{diameter:.62,segments:10},scene);head.position.set(1.7,2.35,-2);head.material=skin;
 // A distant enemy silhouette to show scale and animation.
 enemy=B.MeshBuilder.CreateSphere('floor-one-enemy',{diameter:1.05,segments:8},scene);enemy.position.set(.9,.58,31);enemy.scaling.y=.8;enemy.material=enemyMat;
 const eyeMat=mat('enemy eyes','#d9ad62');for(const x of [-.22,.22]){const eye=B.MeshBuilder.CreateSphere('enemy-eye',{diameter:.12,segments:6},scene);eye.position.set(.9+x,.68,30.55);eye.material=eyeMat;}
 // Crawler mesh and collision capsule.
 player=B.MeshBuilder.CreateCapsule('crawler',{height:1.8,radius:.38},scene);player.position.set(0,.92,-1.2);player.material=mat('crawler silhouette','#68aeb0');player.ellipsoid=new B.Vector3(.42,.9,.42);player.ellipsoidOffset=B.Vector3.Zero();player.checkCollisions=true;
 const belt=box('crawler-belt',[0,0,0],[.68,.12,.48],trim,false);belt.parent=player;belt.position.y=-.12;
 camera=new B.UniversalCamera('follow-camera',player.position.add(new B.Vector3(2.8,6.2,-8.4)),scene);camera.minZ=.1;camera.maxZ=90;camera.fov=.78;camera.checkCollisions=true;camera.applyGravity=false;camera.setTarget(player.position);
 doorTrigger=new B.Vector3(0,0,5.1);
 // Soft fog keeps the corridor atmospheric without expensive post-processing.
 scene.fogMode=B.Scene.FOGMODE_EXP;scene.fogDensity=.012;scene.fogColor=new B.Color3(.025,.035,.047);
 // The shadow map is deliberately modest for mobile GPUs.
 const shadows=new B.ShadowGenerator(512,key);shadows.useBlurExponentialShadowMap=true;shadows.blurKernel=8;shadows.addShadowCaster(player);shadows.addShadowCaster(guide);shadows.addShadowCaster(enemy);
 for(const m of colliders)if(m.getTotalVertices())m.receiveShadows=true;
 return scene;
};
const updateOcclusion=()=>{
 if(!camera||!player||performance.now()-lastOcclusion<90)return;lastOcclusion=performance.now();
 const origin=camera.position.clone();const target=player.position.add(new B.Vector3(0,.8,0));const delta=target.subtract(origin);const ray=new B.Ray(origin,delta.normalize(),delta.length());
 const hit=scene.pickWithRay(ray,m=>occluders.includes(m));
 for(const m of occluders){const hidden=hit.hit&&hit.pickedMesh===m;m.visibility=hidden?.28:1;}
};
const setZone=next=>{if(zone===next)return;zone=next;zoneLabel.textContent=next;say(next==='DUNGEON CORRIDOR'?'You leave the safe room. The gallery stretches ahead.':'You are back in the safe room.');};
const interact=()=>{if(B.Vector3.Distance(player.position,guide.position)<2.4){say('Guide: “Stay close to the walls. The dungeon is listening.”');return;}if(B.Vector3.Distance(player.position,doorTrigger)<2.2){say('The safe-room threshold opens into the Sunken Gallery.');return;}say('Nothing nearby responds.');};
const update=()=>{
 const forward=new B.Vector3(Math.sin(camera.rotation.y),0,Math.cos(camera.rotation.y));forward.normalize();const right=new B.Vector3(forward.z,0,-forward.x);
 let x=walkAxis.x,z=walkAxis.z;
 if(keys.has('a')||keys.has('arrowleft'))x-=1;if(keys.has('d')||keys.has('arrowright'))x+=1;
 if(keys.has('w')||keys.has('arrowup'))z+=1;if(keys.has('s')||keys.has('arrowdown'))z-=1;
 const len=Math.hypot(x,z);if(len>1){x/=len;z/=len;}
 const dir=right.scale(x).add(forward.scale(z));const speed=running||keys.has('shift')?5.1:2.8;
 if(len>.05){player.moveWithCollisions(dir.scale(speed*engine.getDeltaTime()/1000));const yaw=Math.atan2(dir.x,dir.z);player.rotation.y=yaw;}
 // Camera follows from behind with a high three-quarter angle.
 const desired=player.position.add(new B.Vector3(2.8,6.2,-8.4));camera.position=B.Vector3.Lerp(camera.position,desired,.09);camera.setTarget(player.position.add(new B.Vector3(0,.6,0)));
 guide.rotation.y=Math.sin(performance.now()/1300)*.08;
 enemy.position.y=.58+Math.sin(performance.now()/330)*.08;
 const next=player.position.z>7?'DUNGEON CORRIDOR':'SAFE ROOM';setZone(next);
 updateOcclusion();
};
const resize=()=>engine&&engine.resize();
try{
 const webgl2=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'low-power'});
 if(!webgl2){say('WebGL2 is unavailable in this browser. The current game is unchanged.');return;}
 engine=new B.Engine(canvas,false,{preserveDrawingBuffer:false,stencil:false,antialias:false,powerPreference:'low-power'},false);
 engine.setHardwareScalingLevel(Math.max(1,(window.devicePixelRatio||1)/1.5));
 makeScene();
 engine.runRenderLoop(()=>{if(!scene)return;update();scene.render();const now=performance.now();if(now-lastFps>900){fpsLabel.textContent=Math.round(engine.getFps())+' FPS';lastFps=now;}});
 window.addEventListener('resize',resize,{passive:true});
 notice.classList.remove('show');
}catch(error){console.error(error);say('3D scene failed to start: '+(error&&error.message?error.message:'unknown error')+'. Return to the current game.');}
window.addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if(e.key.toLowerCase()==='e')interact();});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
const resetStick=()=>{walkAxis={x:0,z:0};knob.style.transform='translate(0,0)';};
let pointer=null;
stick.addEventListener('pointerdown',e=>{pointer=e.pointerId;stick.setPointerCapture(pointer);moveStick(e);});
stick.addEventListener('pointermove',e=>{if(pointer===e.pointerId)moveStick(e);});
const moveStick=e=>{const r=stick.getBoundingClientRect();const dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);const max=r.width*.32;const d=Math.hypot(dx,dy);const scale=d>max?max/d:1;const px=dx*scale,py=dy*scale;knob.style.transform='translate('+px+'px,'+py+'px)';walkAxis={x:px/max,z:-py/max};};
const endStick=e=>{if(pointer===e.pointerId){pointer=null;resetStick();}};
stick.addEventListener('pointerup',endStick);stick.addEventListener('pointercancel',endStick);stick.addEventListener('lostpointercapture',resetStick);
runButton.addEventListener('pointerdown',e=>{running=true;runButton.setPointerCapture(e.pointerId);runButton.setAttribute('aria-pressed','true');});
const stopRun=()=>{running=false;runButton.setAttribute('aria-pressed','false');};
runButton.addEventListener('pointerup',stopRun);runButton.addEventListener('pointercancel',stopRun);runButton.addEventListener('lostpointercapture',stopRun);
interactButton.addEventListener('click',interact);
})();