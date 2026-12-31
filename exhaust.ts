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
const flame=field(128,512,(u,v)=>{
 const r=Math.abs(u*2-1),phase=22*v-.35+.14*Math.sin(135*v+u*5)
 const node=Math.max(0,Math.cos(phase))**6*Math.exp(-1.65*v)
 const width=.89-v*.46-.13*Math.cos(phase)
 const core=Math.max(0,1-r/width)**1.55
 const hot=Math.exp(-5.5*v)
 return [90+hot*310+node*340,63+210*hot+220*node,255-163*hot,255*core*(.7+node*1.6+hot)*(1-v)**.88]
})
export function turbines(body:T.Group){
 const pods=body.children.filter(a=>a.name==='burn').map(a=>{
 const disk=a as T.Mesh<T.CircleGeometry,T.MeshStandardMaterial>
 const aura=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 aura.position.copy(a.position);aura.position.z+=.14;body.add(aura)
 const mat=new T.MeshBasicMaterial({map:flame,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false})
 mat.forceSinglePass=true
 const jet=new T.Group();body.add(jet);jet.position.copy(a.position)
 const strip=new T.PlaneGeometry(1.95,1).translate(0,.5,0).rotateX(Math.PI/2)
 for(let i=0;i<3;i++){let p=new T.Mesh(strip,mat);p.rotation.z=i*Math.PI/3;jet.add(p)}
 return {jet,disk,aura,mat}})
 let burn=0
 return (dt:number,t:number,gas:number,active:boolean)=>{
 burn+=((active?1:0)-burn)*(1-Math.exp(-dt*8))
 pods.forEach(({jet,disk,aura,mat},i)=>{
 const pulse=.98+.026*Math.sin(t*46+i)+.022*Math.sin(t*71)
 disk.material.emissiveIntensity=(.29+gas*.62+burn*1.8)*pulse
 aura.scale.setScalar(3+burn*4);aura.material.opacity=.35+burn*.6
 jet.scale.z=(.47+gas*.74+burn*7.3)*pulse
 jet.rotation.z=.12*Math.sin(t*37+i);mat.opacity=.11+burn*.65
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
