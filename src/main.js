(() => {
"use strict";
const $=id=>document.getElementById(id);
const canvas=$("renderCanvas"), overlay=$("overlay"), menuContent=$("menuContent");
const KEY="dragonriders1", worlds=["ЗАКАТНОЕ МОРЕ","ЛЕДЯНОЙ ФЬОРД","ВУЛКАН","ГРОЗОВАЯ НОЧЬ","НЕБЕСНЫЕ ОСТРОВА"];
const defaults={cnt:0,best:{},coins:0,up:[0,0,0],rd:0,dr:0,q:"auto",al:0};
let saveData={...defaults};try{const old=JSON.parse(localStorage.getItem(KEY)||"null");if(old)saveData={...defaults,...old}}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(saveData))}catch{}};
const engine=new BABYLON.Engine(canvas,true,{preserveDrawingBuffer:false,stencil:false,antialias:false,powerPreference:"high-performance"},true);
let scene,camera,player,dragonRoot,dragonParts=[],riderRoot,worldRoot,level=1,coinsRun=0,hp=3,playing=false,paused=false,elapsed=0,progress=0,shots=[],enemies=[],obstacles=[],coinMeshes=[],particles=[],boss=null,fire=false,joy={x:0,y:0},lastShot=0,quality="auto",worldIndex=0,toastTimer;
const mat=(name,color,metal=0,rough=.7)=>{const m=new BABYLON.StandardMaterial(name,scene);m.diffuseColor=BABYLON.Color3.FromHexString(color);m.specularColor=new BABYLON.Color3(.25,.25,.25);m.specularPower=32;m.metallic=metal;m.roughness=rough;return m};
function makeScene(){
 scene=new BABYLON.Scene(engine);scene.clearColor=new BABYLON.Color4(.40,.67,.85,1);scene.fogMode=BABYLON.Scene.FOGMODE_EXP2;scene.fogDensity=.0018;scene.fogColor=new BABYLON.Color3(.55,.72,.82);
 camera=new BABYLON.FollowCamera("follow",new BABYLON.Vector3(0,5,-15),scene);camera.radius=17;camera.heightOffset=5;camera.rotationOffset=180;camera.cameraAcceleration=.045;camera.maxCameraSpeed=3;camera.attachControl(canvas,true);
 const hemi=new BABYLON.HemisphericLight("sky",new BABYLON.Vector3(0,1,0),scene);hemi.intensity=.9;
 const sun=new BABYLON.DirectionalLight("sun",new BABYLON.Vector3(-.4,-1,.3),scene);sun.position=new BABYLON.Vector3(15,30,-20);sun.intensity=1.0;
 worldRoot=new BABYLON.TransformNode("world",scene);
 createEnvironment(0);createDragon();createRider();player=dragonRoot;camera.lockedTarget=dragonRoot;
 scene.onBeforeRenderObservable.add(()=>{if(!playing||paused)return;const dt=Math.min(engine.getDeltaTime()/1000,.04);tick(dt)});
}
function createEnvironment(w){
 if(worldRoot)worldRoot.getChildMeshes().forEach(m=>m.dispose());
 worldIndex=w;const palettes=[["#e58a68","#426a8a","#344e67"],["#a9d8ec","#739cb6","#d9efff"],["#ef8441","#6a2b23","#3b1b20"],["#535a91","#252747","#151c38"],["#8bd3f4","#5d9bb4","#6eaa78"]];
 const p=palettes[w],sky=mat("terrain"+w,p[1]),rock=mat("cliff"+w,p[2]),top=mat("grass"+w,p[0]);
 scene.clearColor=BABYLON.Color4.FromHexString(p[1]+"ff");scene.fogColor=BABYLON.Color3.FromHexString(p[1]);scene.fogDensity=quality==="low"?.0028:.0018;
 // distant floating mountain islands
 for(let i=0;i<13;i++){const x=(i%5-2)*24,z=25+Math.floor(i/5)*38;const island=BABYLON.MeshBuilder.CreateCylinder("island",{height:9,diameterTop:13+((i*7)%7),diameterBottom:4,tessellation:quality==="low"?5:8},scene);island.position.set(x,Math.sin(i*2)*4-8,z);island.material=rock;island.parent=worldRoot;
 const cap=BABYLON.MeshBuilder.CreateSphere("islandtop",{diameter:13,segments:quality==="low"?5:8},scene);cap.scaling.y=.25;cap.position.set(x,island.position.y+4,z);cap.material=top;cap.parent=worldRoot;
 }
 const floor=BABYLON.MeshBuilder.CreateGround("horizon",{width:300,height:500,subdivisions:2},scene);floor.position.set(0,-38,130);floor.material=sky;floor.parent=worldRoot;
}
function createDragon(){
 dragonRoot=new BABYLON.TransformNode("dragon-flight",scene);dragonRoot.position.set(0,2,0);
 const dark=mat("dragon-scales","#171e2b",.25),belly=mat("belly","#69758b"),wingmat=mat("wing","#29374b"),eye=mat("dragon-eye","#9aff54",.1),horn=mat("horn","#d5d9d8");
 const sph=(name,pos,scale,material,parent=dragonRoot)=>{const m=BABYLON.MeshBuilder.CreateSphere(name,{diameter:1,segments:quality==="low"?6:12},scene);m.position.set(...pos);m.scaling.set(...scale);m.material=material;m.parent=parent;return m};
 sph("torso",[0,0,0],[2.8,.85,1.35],dark);sph("belly",[0,-.34,.1],[2.1,.38,1.1],belly);
 sph("neck",[1.05,.55,.45],[1.0,.62,.7],dark);sph("head",[1.65,.72,.62],[1.05,.78,.85],dark);sph("snout",[2.18,.43,.75],[.75,.34,.5],dark);
 sph("eyeL",[1.92,.91,.98],[.16,.16,.08],eye);sph("eyeR",[1.92,.91,.28],[.16,.16,.08],eye);
 for(let side of [-1,1]){const h=BABYLON.MeshBuilder.CreateCylinder("horn",{height:.8,diameterTop:.02,diameterBottom:.23,tessellation:6},scene);h.position.set(1.35,1.25,.62+side*.28);h.rotation.z=-.5;h.material=horn;h.parent=dragonRoot;
 const wing=BABYLON.MeshBuilder.CreateBox("wing",{width:2.7,height:.12,depth:2.6},scene);wing.position.set(-.35,.55,side*1.65);wing.rotation.x=side*.16;wing.rotation.z=.25;wing.material=wingmat;wing.parent=dragonRoot;dragonParts.push({mesh:wing,side});
 const leg=sph("leg"+side,[-.65,-.55,side*.5],[.45,.8,.42],dark);leg.rotation.z=-.25;
 }
 const tail=BABYLON.MeshBuilder.CreateCylinder("tail",{height:2.8,diameterTop:.08,diameterBottom:.48,tessellation:7},scene);tail.rotation.x=Math.PI/2;tail.rotation.z=-Math.PI/2;tail.position.set(-2.2,-.1,0);tail.material=dark;tail.parent=dragonRoot;
 // fin fan
 for(let i=0;i<3;i++){const f=BABYLON.MeshBuilder.CreateCylinder("tailfin",{height:.55,diameterTop:.02,diameterBottom:.32,tessellation:5},scene);f.position.set(-3.35,-.05,(i-1)*.25);f.rotation.z=Math.PI/2;f.material=wingmat;f.parent=dragonRoot}
}
function createRider(){
 // Персонажи собраны из отдельных объёмных деталей, чтобы силуэт читался в полёте.
 riderRoot=new BABYLON.TransformNode("rider",scene);riderRoot.parent=dragonRoot;riderRoot.position.set(-.25,.88,0);
 const sofia=saveData.rd===1;
 const skin=mat("rider-skin",sofia?"#f0c4a8":"#e5b58f"),cloth=mat("rider-tunic",sofia?"#17495a":"#526273"),leather=mat("rider-leather","#493023"),hair=mat("rider-hair",sofia?"#a92367":"#70452e"),fur=mat("rider-fur","#c2b9a7"),metal=mat("rider-metal","#aeb9c4",.65,.3),dark=mat("rider-boots","#211b1b");
 const mesh=(name,shape,pos,scale,material,rot)=>{let m;if(shape==="sphere")m=BABYLON.MeshBuilder.CreateSphere(name,{diameter:1,segments:12},scene);else if(shape==="cylinder")m=BABYLON.MeshBuilder.CreateCylinder(name,{height:1,diameter:.5,tessellation:10},scene);else m=BABYLON.MeshBuilder.CreateBox(name,{size:1},scene);m.position.set(...pos);m.scaling.set(...scale);if(rot)m.rotation.set(...rot);m.material=material;m.parent=riderRoot;return m};
 // torso, shoulders, legs and boots
 mesh("tunic-body","box",[0,0,0],[.64,.78,.48],cloth);
 mesh("tunic-front","box",[.02,-.02,.246],[.34,.57,.035],leather);
 mesh("fur-collar","box",[0,.34,0],[.76,.18,.58],fur);
 mesh("belt","box",[0,-.23,.02],[.7,.12,.55],leather);
 mesh("belt-buckle","box",[.05,-.23,.31],[.14,.13,.035],metal);
 for(const side of [-1,1]){
   mesh("arm-upper","sphere",[side*.39,.08,0],[.27,.48,.29],cloth,[0,0,side*.18]);
   mesh("arm-bracer","box",[side*.43,-.13,.02],[.23,.25,.31],leather);
   mesh("glove","sphere",[side*.44,-.29,.04],[.2,.18,.22],dark);
   mesh("thigh","sphere",[side*.2,-.48,-.01],[.28,.35,.32],cloth);
   mesh("boot","box",[side*.2,-.68,.09],[.29,.2,.4],dark);
   mesh("boot-strap","box",[side*.2,-.62,.29],[.3,.07,.035],metal);
 }
 // face and readable hair silhouette
 mesh("head","sphere",[.02,.63,.015],[.46,.52,.43],skin);
 mesh("nose","sphere",[.04,.59,.235],[.09,.12,.08],skin);
 for(const side of [-1,1]){
   mesh("eye","sphere",[.13+side*.105,.68,.205],[.055,.045,.035],mat("eye-"+side,"#26313a"));
   mesh("brow","box",[.13+side*.105,.755,.22],[.12,.035,.035],hair);
 }
 mesh("hair-cap","sphere",[.015,.84,-.015],[.49,.28,.46],hair);
 if(sofia){
   // Длинные малиновые пряди и две косы — это ключевой силуэт Софии.
   for(const side of [-1,1]){
     mesh("sofia-side-lock","sphere",[side*.2,.56,-.11],[.19,.47,.2],hair,[0,0,side*.08]);
     mesh("sofia-braid-top","sphere",[side*.24,.34,-.13],[.15,.22,.16],hair);
     mesh("sofia-braid-mid","sphere",[side*.25,.13,-.13],[.13,.22,.14],hair);
     mesh("sofia-braid-end","sphere",[side*.26,-.07,-.13],[.1,.16,.12],hair);
   }
   mesh("sofia-cloak","box",[-.03,.03,-.3],[.58,.65,.08],mat("sofia-cloak-mat","#7c254f"));
 }else{
   mesh("yannis-fringe","box",[.03,.77,.21],[.42,.15,.16],hair,[0,0,-.08]);
   mesh("yannis-sideburn","box",[-.2,.56,.05],[.1,.28,.3],hair);
   // Кожаный наплечник и меховая накидка Янниса.
   mesh("yannis-shoulder","box",[-.34,.25,-.03],[.34,.22,.55],leather,[0,0,-.12]);
   mesh("yannis-fur","box",[.02,.22,-.28],[.62,.18,.18],fur);
 }
 // Общий поясной ремень и крепления седла визуально связывают всадника с драконом.
 for(const side of [-1,1])mesh("saddle-strap","box",[side*.28,-.34,-.2],[.08,.56,.08],leather,[0,0,side*.15]);
}
function disposeArray(a){a.forEach(x=>x.dispose());a.length=0}
function spawnObstacle(z){const m=BABYLON.MeshBuilder.CreatePolyhedron("rock",{type:1,size:2.2},scene);m.position.set((Math.random()-.5)*17,Math.random()*9-3,z);m.scaling.set(1.2+Math.random(),1.4+Math.random(),1.2);m.material=mat("ob"+Math.random(),"#657383");obstacles.push(m)}
function spawnCoin(z){const m=BABYLON.MeshBuilder.CreateTorus("coin",{diameter:1.0,thickness:.18,tessellation:quality==="low"?6:12},scene);m.position.set((Math.random()-.5)*14,Math.random()*8-2,z);m.material=mat("gold"+Math.random(),"#ffd24a",.65,.25);coinMeshes.push(m)}
function spawnEnemy(z,isBoss=false){const e=BABYLON.MeshBuilder.CreateSphere(isBoss?"boss":"enemy",{diameter:isBoss?4.6:2.1,segments:quality==="low"?6:12},scene);e.position.set((Math.random()-.5)*13,Math.random()*7-2,z);e.scaling.z=1.3;e.material=mat("enemyMat"+Math.random(),isBoss?"#a52e32":"#9b4b3b",.15);e.metadata={hp:isBoss?40+level*2:3+Math.floor(level/15),boss:isBoss};enemies.push(e);if(isBoss)boss=e}
function makeShot(){const b=BABYLON.MeshBuilder.CreateSphere("fireball",{diameter:.48,segments:8},scene);b.position=dragonRoot.position.add(new BABYLON.Vector3(2,.3,1));b.material=mat("fire"+Math.random(),"#ff9b32",.2);shots.push(b)}
function toast(t){$("toast").textContent=t;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),1500)}
function resetLevel(n){
 level=Math.max(1,Math.min(100,n));elapsed=0;progress=0;coinsRun=0;hp=3+(saveData.up[2]||0);shots.forEach(x=>x.dispose());enemies.forEach(x=>x.dispose());obstacles.forEach(x=>x.dispose());coinMeshes.forEach(x=>x.dispose());disposeArray(shots);disposeArray(enemies);disposeArray(obstacles);disposeArray(coinMeshes);boss=null;
 dragonRoot.position.set(0,2,0);dragonRoot.rotation.set(0,0,0);worldRoot.position.z=0;createEnvironment(Math.floor((level-1)/20)%5);
 for(let i=0;i<16;i++){if(i%3===0)spawnObstacle(24+i*12);if(i%2===0)spawnCoin(20+i*10);if(i%4===2)spawnEnemy(45+i*13)}
 if(level%10===0)spawnEnemy(205,true);
 $("level").textContent="УР. "+level;$("world").textContent=worlds[Math.floor((level-1)/20)%5];updateHud();
}
function updateHud(){$("health").textContent=Array.from({length:hp},()=>"♥").join(" ")||"♡";$("coins").textContent="● "+(saveData.coins+coinsRun);$("progressFill").style.width=(progress*100)+"%"}
function tick(dt){
 elapsed+=dt;const speed=quality==="low"?18:23;const targetY=joy.y*7,targetX=joy.x*8;
 dragonRoot.position.x+=(targetX-dragonRoot.position.x)*Math.min(1,dt*3.5);dragonRoot.position.y+=(targetY-dragonRoot.position.y)*Math.min(1,dt*3.5);
 dragonRoot.position.z+=dt*speed;dragonRoot.rotation.z+=( -joy.x*.32-dragonRoot.rotation.z)*dt*3;dragonRoot.rotation.x+=(joy.y*.22-dragonRoot.rotation.x)*dt*3;
 dragonParts.forEach((p,i)=>{p.mesh.rotation.x=Math.sin(elapsed*8+(p.side>0?0:Math.PI))*.72});
 riderRoot.rotation.z=Math.sin(elapsed*2)*.025;
 progress=Math.min(1,dragonRoot.position.z/(level%10===0?220:240));updateHud();
 if(fire&&elapsed-lastShot>.32-(saveData.up[0]||0)*.035){lastShot=elapsed;makeShot()}
 // stream new content forward
 if(Math.floor(dragonRoot.position.z/22)>Math.floor((dragonRoot.position.z-speed*dt)/22)){
   if(Math.random()<.75)spawnObstacle(dragonRoot.position.z+65+Math.random()*30);
   if(Math.random()<.8)spawnCoin(dragonRoot.position.z+55+Math.random()*25);
   if(Math.random()<.45)spawnEnemy(dragonRoot.position.z+90+Math.random()*20);
 }
 for(let i=shots.length-1;i>=0;i--){const s=shots[i];s.position.x+=dt*22;s.position.z+=dt*8;let hit=false;for(let j=enemies.length-1;j>=0;j--){const e=enemies[j];if(BABYLON.Vector3.Distance(s.position,e.position)<(e.metadata.boss?3.2:1.8)){e.metadata.hp-=1+(saveData.up[1]||0)*.5;hit=true;if(e.metadata.hp<=0){coinsRun+=e.metadata.boss?30:4;e.dispose();enemies.splice(j,1);if(e.metadata.boss){boss=null;finish(true)}}break}}if(hit||s.position.z>dragonRoot.position.z+35){s.dispose();shots.splice(i,1)}}
 for(let i=coinMeshes.length-1;i>=0;i--){const c=coinMeshes[i];c.rotation.y+=dt*3;if(c.position.z<dragonRoot.position.z-4){c.dispose();coinMeshes.splice(i,1);continue}if(BABYLON.Vector3.Distance(c.position,dragonRoot.position)<2.2){coinsRun++;c.dispose();coinMeshes.splice(i,1);updateHud()}}
 for(let i=obstacles.length-1;i>=0;i--){const o=obstacles[i];if(o.position.z<dragonRoot.position.z-8){o.dispose();obstacles.splice(i,1);continue}if(BABYLON.Vector3.Distance(o.position,dragonRoot.position)<2.0){damage();o.position.z-=10}}
 for(let i=enemies.length-1;i>=0;i--){const e=enemies[i];e.rotation.y+=dt*.7;e.position.z-=dt*(e.metadata.boss?3:5);if(!e.metadata.boss&&BABYLON.Vector3.Distance(e.position,dragonRoot.position)<2.0){damage();e.position.z-=10}}
 if(dragonRoot.position.z>(level%10===0?220:240)){finish(true)}
}
function damage(){if(dragonRoot.metadata?.invuln)return;dragonRoot.metadata=dragonRoot.metadata||{};dragonRoot.metadata.invuln=true;hp--;updateHud();toast("Дракон получил урон!");setTimeout(()=>{if(dragonRoot)dragonRoot.metadata.invuln=false},1000);if(hp<=0)finish(false)}
function finish(win){document.body.classList.remove("game-running");playing=false;$("hud").classList.add("hidden");$("touch").style.display="none";overlay.classList.remove("hidden");if(win){const stars=hp>=3?3:hp===2?2:1;saveData.cnt=Math.max(saveData.cnt,level);saveData.best[level]=Math.max(saveData.best[level]||0,stars);saveData.coins+=coinsRun+level*2;save();showPanel("УРОВЕНЬ "+level+" ПРОЙДЕН",`Получено ${coinsRun+level*2} монет · ${"★".repeat(stars)}`,[["Дальше ▶","next"],["Кузница","shop"],["В меню","menu"]])}else{saveData.coins+=Math.floor(coinsRun/2);save();showPanel("ДРАКОН СБИТ",`Уровень ${level} · награда ${Math.floor(coinsRun/2)} монет`,[["Повторить","retry"],["Кузница","shop"],["В меню","menu"]])}}
function showPanel(title,sub,buttons){$("subtitle").textContent=sub;menuContent.innerHTML=`<h2>${title}</h2><div class="actions">${buttons.map(([t,a])=>`<button class="btn ${a==="next"?"primary":""}" data-action="${a}">${t}</button>`).join("")}</div>`}
function menu(){document.body.classList.remove("game-running");playing=false;paused=false;$("hud").classList.add("hidden");$("touch").style.display="none";overlay.classList.remove("hidden");$("subtitle").textContent="100 уровней · свободный 3D-полёт";menuContent.innerHTML=`<div class="stats"><span>Пройдено: ${saveData.cnt}/100</span><span>Монеты: ● ${saveData.coins}</span></div><div class="actions"><button class="btn primary" data-action="start">▶ Лететь — уровень ${Math.min(100,saveData.cnt+1)}</button><button class="btn" data-action="levels">Уровни</button><button class="btn" data-action="heroes">Герои и драконы</button><button class="btn" data-action="shop">Кузница</button><button class="btn" data-action="settings">⚙ Графика</button></div><p class="muted">Телефон: джойстик слева · огонь справа<br>Компьютер: WASD / стрелки · пробел — огонь</p>`}
function levels(){let html='<div class="grid">';for(let i=1;i<=100;i++){const ok=i<=saveData.cnt+1;html+=`<button class="btn" data-level="${i}" ${ok?"":"disabled"}>${ok?i:"🔒"} ${saveData.best[i]?"★".repeat(saveData.best[i]):""}</button>`}html+='</div><button class="btn" data-action="menu">Назад</button>';menuContent.innerHTML=html}
function heroes(){
 const active=saveData.rd===1?"СОФИЯ":"ЯННИС";
 menuContent.innerHTML=`<div class="hero-preview"><div class="hero-mark">${saveData.rd===1?"🧝‍♀️":"🧔"}</div><div><strong>${active}</strong><small>${saveData.rd===1?"Длинные малиновые косы · бирюзовая туника · меховая накидка":"Каштановые волосы · кожаная броня · меховой наплечник"}</small><span class="active-tag">ВЫБРАННЫЙ ВСАДНИК</span></div></div><div class="grid"><div class="tile"><strong>БЕЗЗУБИК</strong><small>Ночная фурия · тёмная чешуя, быстрый и манёвренный</small></div><div class="tile"><strong>САКУРА</strong><small>Розовый дракон · яркая окраска</small></div><div class="tile"><strong>АЙСБЕРГ</strong><small>Ледяной дракон · холодная стихия</small></div><div class="tile"><strong>РАССВЕТ · ВУЛКАН</strong><small>Другие стили драконов и окружений</small></div></div><p class="muted">Сейчас доступны два варианта внешности всадника. Выбор сохраняется автоматически.</p><div class="actions"><button class="btn primary" data-action="toggleHero">Выбрать ${saveData.rd===1?"Янниса":"Софию"}</button><button class="btn" data-action="menu">Назад</button></div>`
}
function shop(){menuContent.innerHTML=`<p>Монеты: ● ${saveData.coins}</p><div class="setting"><span>Скорострельность · ур. ${saveData.up[0]}</span><button class="btn" data-up="0">Купить ${25+saveData.up[0]*30}</button></div><div class="setting"><span>Урон · ур. ${saveData.up[1]}</span><button class="btn" data-up="1">Купить ${25+saveData.up[1]*30}</button></div><div class="setting"><span>Броня · ур. ${saveData.up[2]}</span><button class="btn" data-up="2">Купить ${25+saveData.up[2]*30}</button></div><button class="btn" data-action="menu">Назад</button>`}
function settings(){menuContent.innerHTML=`<div class="setting"><span>Качество графики</span><select id="quality"><option value="auto">Авто</option><option value="low">Минимум (старые телефоны)</option><option value="medium">Среднее</option><option value="high">Максимум</option></select></div><p class="muted">Минимум отключает тени и снижает детализацию. Реальная совместимость зависит от браузера и GPU.</p><button class="btn" data-action="menu">Назад</button>`;$("quality").value=quality}
function action(a){if(a==="start"){resetLevel(Math.min(100,saveData.cnt+1));begin()}else if(a==="retry"){resetLevel(level);begin()}else if(a==="next"){resetLevel(Math.min(100,level+1));begin()}else if(a==="menu")menu();else if(a==="levels")levels();else if(a==="heroes")heroes();else if(a==="shop")shop();else if(a==="settings")settings();else if(a==="toggleHero"){saveData.rd=1-saveData.rd;save();riderRoot.dispose();createRider();heroes()} }
menuContent.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.action)action(b.dataset.action);if(b.dataset.level){resetLevel(+b.dataset.level);begin()}if(b.dataset.up!==undefined){const i=+b.dataset.up,cost=25+saveData.up[i]*30;if(saveData.up[i]<5&&saveData.coins>=cost){saveData.coins-=cost;saveData.up[i]++;save();shop()}else toast("Недостаточно монет")}});menuContent.addEventListener("change",e=>{if(e.target.id==="quality"){quality=e.target.value;saveData.q=quality;save();applyQuality();toast("Графика: "+quality)}})
function begin(){document.body.classList.add("game-running");overlay.classList.add("hidden");$("hud").classList.remove("hidden");$("touch").style.display="block";playing=true;paused=false;elapsed=0;dragonRoot.position.z=0;toast("Полетели!")}
function applyQuality(){const low=quality==="low"||(quality==="auto"&&engine.getCaps().maxTextureSize<4096);engine.setHardwareScalingLevel(low?2.2:quality==="medium"?1.5:1);scene.shadowsEnabled=quality==="high";scene.particlesEnabled=!low;scene.fogDensity=low?.0028:.0018}
$("pauseBtn").addEventListener("click",()=>{if(!playing)return;paused=true;showPanel("ПАУЗА","Полёт приостановлен",[["Продолжить","resume"],["Заново","retry"],["Графика","settings"],["В меню","menu"]]);overlay.classList.remove("hidden")});
const originalAction=action; // resume is handled here
menuContent.addEventListener("click",e=>{const b=e.target.closest('[data-action="resume"]');if(b){overlay.classList.add("hidden");paused=false}});
function setupControls(){
 const area=$("stickArea"),base=$("stickBase"),knob=$("stickKnob");let pointer=null;
 const set=(x,y)=>{const r=base.getBoundingClientRect(),dx=x-(r.left+r.width/2),dy=y-(r.top+r.height/2),max=39,len=Math.hypot(dx,dy),k=len>max?max/len:1;joy.x=dx*k/max;joy.y=-dy*k/max;knob.style.transform=`translate(${dx*k}px,${dy*k}px)`};
 area.addEventListener("pointerdown",e=>{pointer=e.pointerId;area.setPointerCapture(pointer);set(e.clientX,e.clientY)});area.addEventListener("pointermove",e=>{if(pointer===e.pointerId)set(e.clientX,e.clientY)});const release=e=>{if(pointer===e.pointerId){pointer=null;joy={x:0,y:0};knob.style.transform="translate(0,0)"}};area.addEventListener("pointerup",release);area.addEventListener("pointercancel",release);
 const fb=$("fireBtn");fb.addEventListener("pointerdown",e=>{e.preventDefault();fire=true;fb.classList.add("active")});["pointerup","pointercancel","pointerleave"].forEach(ev=>fb.addEventListener(ev,()=>{fire=false;fb.classList.remove("active")}));
 window.addEventListener("keydown",e=>{if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key))e.preventDefault();if(e.key===" "||e.key==="z")fire=true;if(e.key==="ArrowLeft"||e.key==="a")joy.x=-1;if(e.key==="ArrowRight"||e.key==="d")joy.x=1;if(e.key==="ArrowUp"||e.key==="w")joy.y=1;if(e.key==="ArrowDown"||e.key==="s")joy.y=-1});
 window.addEventListener("keyup",e=>{if(e.key===" "||e.key==="z")fire=false;if(["ArrowLeft","a","ArrowRight","d"].includes(e.key))joy.x=0;if(["ArrowUp","w","ArrowDown","s"].includes(e.key))joy.y=0});
}
function resize(){engine.resize()}
window.addEventListener("resize",resize);
makeScene();setupControls();quality=saveData.q==="lite"?"low":saveData.q==="max"?"high":"auto";applyQuality();menu();engine.runRenderLoop(()=>{if(scene)scene.render()});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&playing){paused=true;showPanel("ПАУЗА","Возвращайся в полёт",[["Продолжить","resume"],["В меню","menu"]]);overlay.classList.remove("hidden")}});
})();