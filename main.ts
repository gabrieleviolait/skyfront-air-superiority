import {turbines,smoke} from './exhaust'
import * as T from 'three/webgpu'
import {jet} from './aircraft'
import {coast,height} from './coast'
function jetSound(ctx:BaseAudioContext){
 const bus=ctx.createGain(),limit=ctx.createDynamicsCompressor()
 limit.threshold.value=-14;limit.ratio.value=5
 bus.connect(limit).connect(ctx.destination)
 const buffer=ctx.createBuffer(2,ctx.sampleRate*5,ctx.sampleRate)
 for(let channel=0;channel<2;channel++){
 const data=buffer.getChannelData(channel)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 }
 function band(hz:number,q:number,offset:number){
 const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=ctx.createGain()
 src.buffer=buffer;src.loop=true;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q
 level.gain.value=0;src.connect(filter).connect(level).connect(bus);src.start(0,offset)
 return (freq:number,gain:number,lag:number)=>{
 filter.frequency.setTargetAtTime(freq,ctx.currentTime,lag)
 level.gain.setTargetAtTime(gain,ctx.currentTime,lag)
 }}
 const rumble=band(88,.82,0),jet=band(360,.64,1),wind=band(1300,.51,2)
 const spool=band(900,24,3),burner=band(156,.68,4),blast=band(490,.74,.5)
 let lit=false,last=-1
 return (power:number,boost:boolean,velocity:number)=>{
 const now=ctx.currentTime
 if(boost!==lit){
 lit=boost
 if(lit){const impact=ctx.createBufferSource(),low=ctx.createBiquadFilter(),env=ctx.createGain()
 impact.buffer=buffer;low.frequency.value=235;env.gain.value=0
 env.gain.linearRampToValueAtTime(.92,now+.062);env.gain.exponentialRampToValueAtTime(.001,now+.68)
 impact.connect(low).connect(env).connect(bus);impact.start(now,1.3,.7)}
 }else if(now-last<.04)return
 last=now
 const rpm=boost?1:power
 rumble(60+58*rpm,.36+.52*rpm,.31)
 jet(235+345*rpm,.075+.16*rpm,.22)
 wind(1200+velocity,.013+.000085*velocity,.42)
 spool(620+970*rpm,.046+.041*rpm,.48)
 burner(138+velocity*.08,boost?1.12:0,boost?.105:.29)
 blast(470+velocity*.72,boost?.32:0,boost?.15:.19)
 }
}

async function start(){
const renderer=new T.WebGPURenderer({antialias:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(54,1,.4,65000)
await renderer.init()
document.body.append(renderer.domElement)
const hud=document.querySelector('canvas#hud') as HTMLCanvasElement,h=hud.getContext('2d')!
let w=0,b=0
onresize=()=>{w=hud.width=innerWidth;b=hud.height=innerHeight;cam.aspect=w/b;cam.updateProjectionMatrix();renderer.setSize(w,b)}
window.dispatchEvent(new Event('resize'))
const V=T.Vector3,world=coast(scene),me=jet(),pos=me.position,foes=[0,1,2].map(i=>{let a=jet(true);scene.add(a);a.position.set([80,-640,915][i],940+i*175,-650-i*610);a.userData.hp=100;return a})
const plume=turbines(me),trail=smoke(scene);plume(0,0,.65,false)
scene.add(me);pos.set(0,1000,0)
const keys=new Set<string>(),down=(k:string)=>+keys.has(k),clamp=T.MathUtils.clamp
let yaw=0,pitch=0,roll=0,speed=235,gas=.65,shield=100,t=0,lock=0,cd=0,gcd=0,flares=0,enemyCD=7,gun=false,paused=true,end='',view=0,mx=0,my=0,flash=0,free=false,ammo=12
let queued=false;let target=foes[0],audio:AudioContext,engine:ReturnType<typeof jetSound>
function tone(freq:number,dur:number){
 if(!audio)return
 let o=audio.createOscillator(),a=audio.createGain();o.type='sawtooth';o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(25,audio.currentTime+dur);a.gain.value=.09;a.gain.exponentialRampToValueAtTime(.001,audio.currentTime+dur);o.connect(a).connect(audio.destination);o.start();o.stop(audio.currentTime+dur)}
function play(){
 if(end){location.reload();return}
 paused=!paused
 if(!audio){audio=new AudioContext();engine=jetSound(audio)}
 if(paused)audio.suspend();else audio.resume()
}
function cycle(){for(let i=0;i<3;i++){target=foes[(foes.indexOf(target)+1)%3];if(target.visible)break}lock=0}
onkeydown=e=>{
 if((e.code==='Tab'&&(paused||end))||e.target instanceof HTMLAnchorElement)return
 let k=e.code;if(['Space','Tab','ArrowDown','ArrowUp'].includes(k))e.preventDefault()
 if(e.repeat)return
 if(k==='KeyL'&&paused&&!t){free=true;foes.forEach(a=>a.visible=false);play();return}
 if(['Enter','Escape','KeyP'].includes(k)){play();return}
 keys.add(k);if(k==='Space')queued=true
 if(k==='Tab')cycle()
 if(k==='KeyC')view=(view+1)%3
 if(k==='KeyR')gun=!gun
 if(k==='KeyF'&&flares<=0){flares=5;burst(pos,0xffe6a3,24);tone(300,.32)}
}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{keys.clear();if(!paused)play()}
hud.onpointermove=e=>{if(!paused){mx=e.clientX/w*2-1;my=1-e.clientY/b*2}}
hud.onpointerdown=e=>{if(paused||end)play();else {if(e.button===2)queued=true;keys.add(e.button===2?'Missile':'Gun') }}
onpointerup=()=>{keys.delete('Gun');keys.delete('Missile')}
oncontextmenu=e=>e.preventDefault()
let fx:{a:T.Mesh,v:T.Vector3,life:number}[]=[],shots:{a:T.Mesh,d:T.Group,v:T.Vector3,life:number}[]=[]
const ball=new T.IcosahedronGeometry(1),mats=new Map<number,T.MeshBasicMaterial>()
function dot(p:T.Vector3,col:number,size:number){
 if(!mats.has(col))mats.set(col,new T.MeshBasicMaterial({color:col}))
 let a=new T.Mesh(ball,mats.get(col));scene.add(a);a.scale.setScalar(size);a.position.copy(p);return a}
function burst(p:T.Vector3,col:number,n:number){
 for(let i=0;i<n;i++)fx.push({a:dot(p,i%3?col:0xff6122,2+Math.random()*9),v:new V().randomDirection().multiplyScalar(15+Math.random()*90),life:.4+Math.random()*1.25})}
function strike(d:T.Group,amount:number){
 if(!d.visible)return
 if(d===me){shield-=amount;flash=.4;if(shield<=0)end='VELIVOLO PERSO';return}
 d.userData.hp-=amount
 if(d.userData.hp<=0){burst(d.position,0xffd268,65);tone(92,.9);d.visible=false;if(d===target)cycle()
 if(!foes.some(a=>a.visible)){end='SUPERIORITÀ AEREA'}}
 else burst(d.position,0xffbc30,4)}
const fwd=new V(),offset=new V(),dir=new V()
function launch(a:T.Group,d:T.Group){
 const missile=dot(a.position,0xffb452,1.35);trail.seed(missile)
 shots.push({a:missile,d,v:new V(0,0,-1).applyQuaternion(a.quaternion),life:8});tone(670,.42)}
function simulate(dt:number){
 t+=dt;cd-=dt;gcd-=dt;flares-=dt;flash-=dt;enemyCD-=dt
 const pad=navigator.getGamepads?.()[0],axis=(n:number)=>pad?.axes[n]||0,dead=(v:number)=>Math.sign(v)*Math.max(0,Math.abs(v)-.08)
 gas=clamp(gas+(down('KeyW')-down('KeyS'))*dt,.1,1)
 let boost=down('ShiftLeft')||down('ShiftRight')||pad?.buttons[5]?.pressed
 let bank=clamp(down('KeyD')-down('KeyA')+down('ArrowRight')-down('ArrowLeft')+dead(mx+axis(0))*1.6,-1,1)
 roll+=(-bank*1.35-roll)*dt*4
 let lift=down('ArrowUp')-down('ArrowDown')+dead(my-axis(1))*1.25
 pitch=clamp(pitch+dt*(lift*.83-pitch*.23-Math.max(0,120-speed)*.008),-1.42,1.42)
 yaw+=dt*(Math.sin(roll)*.94+(down('KeyQ')-down('KeyE'))*.48)*Math.min(1.25,270/speed)
 speed+=dt*((boost?465:70+255*gas)-speed-48*Math.abs(roll)-65*Math.sin(pitch))*.84
 speed=Math.max(68,speed)
 me.rotation.set(pitch,yaw,roll,'YXZ');fwd.set(0,0,-1).applyQuaternion(me.quaternion);pos.addScaledVector(fwd,speed*dt)
 engine(gas,!!boost,speed)
 plume(dt,t,gas,!!boost)
 if(pos.y<Math.max(0,height(pos.x,pos.z))+5)end='IMPATTO'
 if(Math.hypot(pos.x,pos.z)>20500)end='FUORI SETTORE'
 for(let [i,a] of foes.entries())if(a.visible){
 let distance=a.position.distanceTo(pos)
 let heading=t<7?.18*Math.sin(t+i):Math.atan2(a.position.x-pos.x,a.position.z-pos.z)+.48*Math.sin(t+i)
 let delta=heading-a.rotation.y
 a.rotation.order='YXZ';a.rotation.y+=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-.62,.62)*dt
 a.rotation.z=.55*Math.sin(t*.84+i)
 a.translateZ(-dt*(168+i*17))
 a.position.y+=(Math.max(height(a.position.x,a.position.z)+310,1000+i*130+170*Math.sin(t*.45+i))-a.position.y)*dt
 if(distance<2700&&enemyCD<=0){launch(a,me);enemyCD=6}
 }
 dir.subVectors(target.position,pos);let distance=dir.length(),align=dir.normalize().dot(fwd)
 lock=target.visible&&align>.925&&distance<3900?Math.min(1,lock+dt*1.5):0
 if((down('Missile')||(!gun&&queued)||(!gun&&down('Space'))||pad?.buttons[0]?.pressed)&&lock===1&&cd<=0&&ammo){launch(me,target);cd=.85;ammo--}
 if((down('Gun')||(gun&&queued)||(gun&&down('Space'))||pad?.buttons[7]?.pressed)&&gcd<=0){
 gcd=.073;tone(138,.09);let aim=align>.994?dir:fwd
 let a=dot(pos,0xffef94,.45);a.position.addScaledVector(fwd,10);a.lookAt(a.position.clone().add(aim));a.scale.z=8
 fx.push({a,v:aim.clone().multiplyScalar(1300),life:1})
 if(distance<1250&&align>.994)strike(target,14)}
 queued=false;shots=shots.filter(s=>{
 let p=s.a.position,d=s.d,host=d===me
 s.life-=dt
 if(s.life<0||!d.visible||(host&&flares>3)){scene.remove(s.a);return false}
 let v=d.position.clone().sub(p)
 if(v.length()<28){strike(d,host?26:100);scene.remove(s.a);return false}
 s.v.lerp(v.normalize(),Math.min(1,dt*6)).normalize();p.addScaledVector(s.v,dt*(host?480:910))
 trail.emit(s.a,t);return true})
 fx=fx.filter(o=>{o.life-=dt;if(o.life<0){scene.remove(o.a);return false}o.a.position.addScaledVector(o.v,dt);o.a.scale.multiplyScalar(1-dt*1.8);return true})
}
function draw(){
 me.visible=true
 cam.rotation.set(pitch-(view===2?0:.126),yaw,roll*.33,'YXZ')
 offset.set(0,view===2?2:view?11:6.6,view===2?-10:view?44:27).applyEuler(new T.Euler(pitch,yaw,roll*.24,'YXZ'))
 cam.position.copy(pos).add(offset)
 if(down('KeyX')&&target.visible)cam.lookAt(target.position)
 cam.updateMatrixWorld();trail.draw(t,cam);renderer.render(scene,cam)
 h.clearRect(0,0,w,b)
 let x=w/2,y=b*(view===2?.5:.376),mint='#a1ffdc',gold='#ffbb53',red='#ff6353'
 const label=(s:string,u:number,v:number,size=14,color='white',align:CanvasTextAlign='center')=>{h.fillStyle=color;h.font='bold '+size+'px monospace';h.textAlign=align;h.shadowColor='#081728';h.shadowBlur=4;h.fillText(s,u,v)}
 const line=(u:number,v:number,l:number,r:number,c=mint)=>{h.strokeStyle=c;h.beginPath();h.moveTo(u,v);h.lineTo(l,r);h.stroke()}
 if((down("ShiftLeft")||down("ShiftRight"))&&!paused)label("AB",x-w*.32,y+40,15,gold)
 let grad=h.createLinearGradient(0,0,0,b);grad.addColorStop(0,'#05132488');grad.addColorStop(.24,'#05132400');grad.addColorStop(.77,'#05132400');grad.addColorStop(1,'#031222bb');h.fillStyle=grad;h.fillRect(0,0,w,b)
 if(flash>0){h.fillStyle='rgba(255,60,20,'+flash+')';h.fillRect(0,0,w,b)}
 label('◢◢  SKYFRONT',28,39,22,'white','left');label('A I R   S U P E R I O R I T Y',30,58,10,mint,'left')
 label(free?'VOLO LIBERO':'01   /   CAPO VENTO     '+foes.filter(a=>!a.visible).length+' / 3',w-28,41,16,'white','right')
 for(let i=-6;i<=6;i++){let u=x+i*28;line(u,29,u,i%3?35:41);if(!(i%3))label(String((3600+Math.round(-yaw*57.296)+i*5)%360).padStart(3,'0'),u,57,12,mint)}
 label('▼',x,24,14,gold)
 for(let a of foes)if(a.visible){
 let p=a.position.clone().project(cam),u=clamp(x+p.x*x,42,w-42),v=clamp((1-p.y)*b/2,92,b-120)
 if(p.z>1){u=p.x>0?42:w-42;v=y}
 let selected=a===target,c=selected&&lock===1?red:gold
 h.strokeStyle=c;h.lineWidth=2;h.strokeRect(u-15,v-15,30,30)
 if(selected){label(lock===1?'LOCK':'TGT',u,v-24,13,c);label(Math.round(pos.distanceTo(a.position))+' M',u,v+34,12,c)}}
 h.lineWidth=1.5
 for(let s of [-1,1]){
 let u=x+s*w*.32
 label(s<0?'KM/H':'ALT M',u,y-25,12,mint);label(Math.round(s<0?speed*3.6:pos.y)+'',u,y+6,21,mint)
 h.strokeStyle=mint;h.strokeRect(u-39,y-16,78,32)
 for(let j=1;j<=6;j++)for(let k of [-1,1])line(u-s*46,y+k*j*17,u-s*(j%3?53:64),y+k*j*17)
 line(x+s*9,y,x+s*31,y);line(x+s*9,y,x+s*9,y+6)}
 label('+',x,y+4,16,mint)
 label('F/X-27   KESTREL    /    '+Math.max(shield,0)+'%',28,b-66,15,'white','left')
 h.fillStyle=mint;h.fillRect(28,b-54,Math.max(0,shield)*2,4)
 label((gun?'▶ GUN  ∞     MSL ':'GUN  ∞     ▶ MSL ')+ammo+'     FLR '+(flares>0?Math.ceil(flares):'RDY'),w-28,b-55,16,mint,'right')
 if(shots.some(s=>s.d===me))label('⚠ MISSILE   /   F  FLARE',x,110,18,red)
 if(paused||end){
 label(end||(t?'PAUSA':'INTERCETTA LA PATTUGLIA NEMICA'),x,b-110,19,'white')
 label(end?'INVIO  /  RIPROVA':t?'INVIO  /  RIPRENDI':'INVIO  /  INIZIA      L  /  VOLO LIBERO',x,b-75,16,gold)}
 label('W S  GAS    SHIFT  BOOST    FRECCE  VOLO    TAB  BERSAGLIO    SPAZIO  FUOCO    R  ARMA    C  VISTA    P  PAUSA',x,b-21,Math.min(13,w/71),'white')
}
let prev=0
renderer.setAnimationLoop(ms=>{let dt=Math.min(.09,(ms-prev)/1000);prev=ms
 const legal=document.getElementById('gv-legal');if(legal&&legal.hidden!==(!paused&&!end))legal.hidden=!paused&&!end
 if(end&&audio?.state==='running')audio.suspend();if(!paused&&!end){let steps=Math.ceil(dt*60);for(let i=0;i<steps;i++)simulate(dt/steps)}
 world(pos,dt);draw()})
}
start().catch(e=>{document.body.append(document.createTextNode(String(e)));console.error(e)})
