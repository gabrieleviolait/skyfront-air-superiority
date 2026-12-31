import * as T from 'three/webgpu'

// Adapted from Starfront Arena reality/raptor and missile-trails.
// Precompute the shock cells so the same texture runs on both backends.
function field(w:number,h:number,sample:(u:number,v:number)=>number[]){
 const bytes=new Uint8ClampedArray(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)bytes.set(sample(x/w,y/h),4*(x+y*w))
 const map=new T.DataTexture(new Uint8Array(bytes.buffer),w,h)
 map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
 return map
}
const glow=field(96,96,(x,y)=>[255,133,44,255*Math.max(0,1-Math.hypot(x-.5,y-.5)*2)**3])
import {uniform,uv,vec2,texture,screenUV,screenSize,viewportTexture,smoothstep,mix,vec3,cos} from 'three/tsl'

// Two samples of a seamless flowing field advect at different rates.
// Both engines share the framebuffer capture. The DOM HUD is composited later.
function exhaustMaterials(){
 const clock=uniform(0),power=uniform(0),rpm=uniform(.65)
 const grain=field(128,128,()=>[255*Math.random(),255*Math.random(),0,255])
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 const v=uv().y,u=uv().x
 const flow=(scale:number,rate:number)=>texture(grain,vec2(u.mul(scale),v.mul(scale).sub(clock.mul(rate))).div(128)).rg.sub(.5)
 const noise=flow(16,.275*128).mul(.7).add(flow(32,47).mul(.3))
 const fade=smoothstep(.01,.12,v).mul(smoothstep(.29,1,v).oneMinus())
 const displacement=noise.mul(fade).mul(rpm.mul(.18).add(power.mul(.82))).mul(13)
 const haze=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide})
 haze.forceSinglePass=true
 haze.colorNode=viewportTexture(screenUV.add(displacement.div(screenSize)).clamp(0,1)).rgb
 haze.opacityNode=fade.mul(.95)
 const jet=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
 jet.forceSinglePass=true
 const phase=v.mul(22).add(noise.x.mul(.83)).sub(.35)
 const diamond=cos(phase).max(0).pow(6).mul(v.mul(-1.65).exp())
 const throat=v.mul(-5.5).exp()
 const color=mix(vec3(2.8,1.25,.42),vec3(.32,.56,1.85),smoothstep(.04,.38,v))
 jet.colorNode=mix(color,vec3(2.3,1.85,1.45),diamond)
 jet.opacityNode=diamond.mul(.78).add(throat.mul(.62)).add(noise.y.mul(.24)).add(.2)
 .mul(v.oneMinus().pow(1.55)).mul(smoothstep(0,.035,v)).mul(power.add(smoothstep(.72,1,rpm).mul(.12))).mul(.42)
 return {jet,haze,clock,power,rpm}
}
const shells=[.38,.68,.96].map(radius=>{
 const profile=Array.from({length:65},(_,i)=>{
 const t=i/64
 return new T.Vector2(radius*.74*(1-.67*t)*(1-.09*Math.sin(t*22)),t)})
 return new T.LatheGeometry(profile,32).rotateX(Math.PI/2)
})
export function turbines(body:T.Group){
 const fx=exhaustMaterials()
 const sheath=new T.CylinderGeometry(1.12,.41,1,32,1,true).rotateX(Math.PI/2).translate(0,0,.5)
 const pods=body.children.filter(a=>a.name==='burn').map(a=>{
 const disk=a as T.Mesh<T.CircleGeometry,T.MeshStandardMaterial>
 const aura=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 aura.position.copy(a.position);aura.position.z+=.14;body.add(aura)
 const heat=new T.Mesh(sheath,fx.haze);heat.position.copy(a.position);heat.position.z+=.15
 heat.renderOrder=6;body.add(heat)
 const jet=new T.Group();body.add(jet);jet.position.copy(a.position)
 for(const shell of shells)jet.add(new T.Mesh(shell,fx.jet))
 return {jet,disk,aura,heat}})
 let burn=0
 return (dt:number,t:number,gas:number,active:boolean)=>{
 burn+=((active?1:0)-burn)*(1-Math.exp(-dt*8))
 fx.clock.value=t;fx.power.value=burn;fx.rpm.value=gas
 pods.forEach(({jet,disk,aura,heat},i)=>{
 const pulse=.98+.026*Math.sin(t*46+i)+.022*Math.sin(t*71)
 disk.material.emissiveIntensity=(.16+gas*.46+burn*1.05)*pulse
 aura.scale.setScalar(2.3+burn*2.7);aura.material.opacity=.23+burn*.44
 jet.visible=burn>.005||gas>.72
 jet.scale.z=.45+burn*(8.4+.26*Math.sin(53*t+i*2))
 heat.visible=burn>.005||gas>.25
 heat.scale.z=2.8+gas*2.2+burn*(10.3+.4*Math.sin(41*t+i))

 })
 }
}
export function smoke(scene:T.Scene){
 const size=480,spacing=7,life=1.55
 const map=field(64,64,(u,v)=>[235,231,222,255*Math.max(0,1-2*Math.hypot(u-.5,v-.5))**1.6*(.7+.3*Math.random())])
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.57}),size)
 mesh.frustumCulled=false;mesh.count=0;scene.add(mesh)
 const pool=Array.from({length:size},()=>({p:new T.Vector3(),born:-10}))
 const last=new WeakMap<T.Object3D,T.Vector3>(),d=new T.Vector3(),dummy=new T.Object3D()
 let cursor=0
 return {
 seed(a:T.Object3D){last.set(a,a.position.clone())},
 emit(a:T.Object3D,t:number){
 const p=last.get(a)!
 d.subVectors(a.position,p);const n=Math.floor(d.length()/spacing);d.normalize()
 for(let i=0;i<n;i++){
 let item=pool[cursor++%size];p.addScaledVector(d,spacing);item.p.copy(p);item.born=t
 }},
 draw(t:number,cam:T.Camera){
 let n=0
 dummy.quaternion.copy(cam.quaternion)
 for(let i=0;i<size;i++){
 let item=pool[i],age=(t-item.born)/life
 if(age>=1)continue
 dummy.position.copy(item.p);dummy.position.x+=age*(12+3*Math.sin(i));dummy.position.y+=age*(4+Math.cos(i*13))
 const fade=T.MathUtils.smoothstep(dummy.position.distanceTo(cam.position),25,105)
 if(fade===0)continue
 dummy.scale.setScalar((12+age*22)*(1-age**4)*fade);dummy.updateMatrix()
 mesh.setMatrixAt(n++,dummy.matrix)}
 mesh.count=n;mesh.instanceMatrix.needsUpdate=true
 }}
}
