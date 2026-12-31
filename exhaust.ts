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
// Concentric, axisymmetric flow surfaces avoid the rotating cross of flat quads.
const flame=field(64,256,(u,v)=>{
 const node=Math.max(0,Math.cos(22*v))**5*Math.exp(-2*v)
 const heat=Math.exp(-4*v)
 return [80+175*heat+155*node,105+115*heat+165*node,255-95*heat,
 255*(.35+.53*heat+.85*node)*(1-v)**1.55*(.96+.04*Math.cos(12*Math.PI*u))]
})
const shells=[.38,.68,.96].map(radius=>{
 const profile=Array.from({length:65},(_,i)=>{
 const t=i/64
 return new T.Vector2(radius*.74*(1-.67*t)*(1-.09*Math.sin(t*22)),t)})
 return new T.LatheGeometry(profile,32).rotateX(Math.PI/2)
})
export function turbines(body:T.Group){
 const pods=body.children.filter(a=>a.name==='burn').map(a=>{
 const disk=a as T.Mesh<T.CircleGeometry,T.MeshStandardMaterial>
 const aura=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 aura.position.copy(a.position);aura.position.z+=.14;body.add(aura)
 const mat=new T.MeshBasicMaterial({map:flame,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false})
 mat.forceSinglePass=true
 const jet=new T.Group();body.add(jet);jet.position.copy(a.position)
 for(const shell of shells)jet.add(new T.Mesh(shell,mat))
 return {jet,disk,aura,mat}})
 let burn=0
 return (dt:number,t:number,gas:number,active:boolean)=>{
 burn+=((active?1:0)-burn)*(1-Math.exp(-dt*8))
 pods.forEach(({jet,disk,aura,mat},i)=>{
 const pulse=.98+.026*Math.sin(t*46+i)+.022*Math.sin(t*71)
 disk.material.emissiveIntensity=(.16+gas*.46+burn*1.05)*pulse
 aura.scale.setScalar(2.3+burn*2.7);aura.material.opacity=.23+burn*.44
 jet.scale.z=(.18+gas*.29+burn*5.6)*pulse
 mat.opacity=.014+burn*.195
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
