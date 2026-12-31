import * as T from 'three/webgpu'
const {sin,cos,abs,max,floor}=Math
function noise(x:number,z:number){
 let i=floor(x),j=floor(z),u=x-i,v=z-j
 const h=(a:number,b:number)=>{let r=sin(a*127.1+b*311.7)*43758;return r-floor(r)}
 u*=u*(3-2*u);v*=v*(3-2*v)
 return (1-v)*(h(i,j)*(1-u)+h(i+1,j)*u)+v*(h(i,j+1)*(1-u)+h(i+1,j+1)*u)}
export function height(x:number,z:number){
 let r=0
 for(let k=1;k<128;k*=2)r+=(1-abs(noise(x*k/3400,z*k/3400)*2-1))/k**.83
 return (r*1300-1130)*Math.min(1,max(.02,(abs(x-1300*sin(z/2800))-850)/2100))-85}
export function coast(scene:T.Scene){
 let g=new T.PlaneGeometry(46000,46000,520,520).rotateX(-Math.PI/2),p=g.attributes.position,c=[]
 for(let i=0;i<p.count;i++){
 let x=p.getX(i),z=p.getZ(i),y=height(x,z);p.setY(i,y)
 let a=new T.Color(y<0?0x33b2bb:y<52?0xe8c999:y<420?0x42633f:y<840?0x64645b:y<1030?0x91857d:0xf9fcff)
 a.multiplyScalar(.64+.55*noise(x/147,z/147));c.push(a.r,a.g,a.b)}
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals()
 function grain(water:boolean){
 let pixels=new Uint8Array(512*512*4)
 for(let i=0;i<512*512;i++){
 let x=i%512,y=i>>9,v=water?Math.random():.42*Math.random()+.38*noise(x/6,y/12)+.2*noise(x/22,y/27)
 pixels.set(water?[113+Math.random()*30,88+80*v,250,255]:[135+120*v,135+120*v,135+120*v,255],i*4)}
 let map=new T.DataTexture(pixels,512,512);map.wrapS=map.wrapT=T.RepeatWrapping
 map.repeat.set(water?82:31,water?140:31);map.generateMipmaps=true;map.minFilter=T.LinearMipMapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;return map}
 let rock=grain(false)
 scene.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,map:rock,bumpMap:rock,bumpScale:9})))
 let sea=new T.PlaneGeometry(85000,85000,320,320).rotateX(-Math.PI/2)
 p=sea.attributes.position
 for(let i=0;i<p.count;i++)p.setY(i,Math.random()*3-3)
 scene.add(new T.Mesh(sea,new T.MeshStandardMaterial({color:0x095776,normalMap:grain(true),normalScale:new T.Vector2(.32,.54),roughness:.43,metalness:.08})))
 const sky=new T.SphereGeometry(49000,64,48),colors=[]
 p=sky.attributes.position
 for(let i=0;i<p.count;i++){
 let y=max(0,p.getY(i)/49000),a=new T.Color(0xffe6c6).lerp(new T.Color(0x489dd9),Math.min(1,y*3.6)).lerp(new T.Color(0x082b59),y)
 colors.push(a.r,a.g,a.b)}
 sky.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 let dome=new T.Mesh(sky,new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true,fog:false}));scene.add(dome)
 function sprite(sun=false){
 let el=document.createElement('canvas');el.width=el.height=256;let ctx=el.getContext('2d')!
 for(let i=0;i<(sun?1:245);i++){
 let x=sun?128:52+Math.random()*152,y=sun?128:105+Math.random()*61,r=sun?128:5+Math.random()*25
 let gr=ctx.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,sun?'white':'#fffaf244');gr.addColorStop(.14,sun?'white':'#fffbef44');gr.addColorStop(.16,sun?'#ffe496aa':'#ffffee44');gr.addColorStop(1,'#fff0');ctx.fillStyle=gr;ctx.fillRect(0,0,256,256)}
 return new T.SpriteMaterial({map:new T.CanvasTexture(el),transparent:true,depthWrite:false,fog:!sun,blending:sun?T.AdditiveBlending:T.NormalBlending})}
 let m=sprite(),sun=new T.Sprite(sprite(true));sun.scale.setScalar(6900);scene.add(sun)
 let clouds=Array.from({length:62},()=>{let a=new T.Sprite(m);scene.add(a);a.position.set(Math.random()*32000-16000,1650+Math.random()*1800,Math.random()*32000-16000);a.scale.set(2500+Math.random()*3800,1400,1);return a})
 scene.fog=new T.FogExp2(0xffebd5,.000092)
 let light=new T.DirectionalLight(0xffdeb2,3.3);light.position.set(-.42,.26,-1);scene.add(light,new T.HemisphereLight(0xddedff,0xa7becf,1.65))
 return (pos:T.Vector3,dt:number)=>{dome.position.copy(pos);sun.position.copy(pos).addScaledVector(light.position,18000);clouds.forEach(a=>a.position.x+=dt*28)}
}
