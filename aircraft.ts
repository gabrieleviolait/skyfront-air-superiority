import * as T from 'three/webgpu'
export function jet(hostile=false){
 const body=new T.Group(),dark=0x202c38,metal=0x536171,paint=hostile?0x574947:0x889ba9,accent=hostile?0xff3820:0xff9a28
 // Painted titanium skin with recessed access panels and fasteners.
 const skin=document.createElement('canvas');skin.width=skin.height=512
 const pen=skin.getContext('2d')!
 pen.fillStyle='#eeeef0';pen.fillRect(0,0,512,512)
 for(let i=0;i<17000;i++){
 pen.fillStyle=i%3?'#1a273216':'#ffffff65';pen.fillRect(Math.random()*512,Math.random()*512,1,Math.random()*6)}
 for(let j=0;j<512;j+=128)for(let k=0;k<512;k+=128){
 pen.strokeStyle='#465666aa';pen.lineWidth=2;pen.strokeRect(j,k,128,128)
 pen.strokeStyle='#ffffffaa';pen.lineWidth=1;pen.strokeRect(j+2,k+2,124,124)
 pen.fillStyle='#324253bf'
 for(let i=7;i<128;i+=14){pen.fillRect(j+i,k+5,2,2);pen.fillRect(j+5,k+i,2,2)}
 if((j+k)%256===0){pen.strokeStyle='#596571';pen.strokeRect(j+23,k+32,66,47)
 pen.fillStyle='#6b7380';pen.fillRect(j+27,k+36,23,4)}}
 const panels=new T.CanvasTexture(skin);panels.colorSpace=T.SRGBColorSpace;panels.anisotropy=4
 const add=(g:T.BufferGeometry,c:number,m=.36)=>{
 const a=new T.Mesh(g,new T.MeshStandardMaterial({color:c,metalness:m,roughness:.48}));if(c===paint&&g.hasAttribute('uv')){
 a.material.map=panels;a.material.roughnessMap=panels;a.material.bumpMap=panels;a.material.bumpScale=.022}
 body.add(a);return a}
 function loft(rows:number[][],color:number,x=0,power=.72){
 const p=[],i=[],n=32
 for(let k=0;k<rows.length;k++){
 let [z,w,h,y]=rows[k]
 for(let j=0;j<n;j++){
 let t=j*2*Math.PI/n,f=(v:number)=>Math.sign(v)*Math.abs(v)**power
 p.push(x+w*f(Math.cos(t)),y+h*f(Math.sin(t)),z)
 let a=k*n+j,b=k*n+(j+1)%n
 if(k)i.push(a-n,b-n,a,b-n,b,a)
 }}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));const uv=[]
 for(let k=0;k<p.length;k+=3)uv.push(.5+(p[k]-x)/5,.5+p[k+2]/23)
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(i);g.computeVertexNormals();return add(g,color)}
 function foil(points:number[][],c:number,h=.06){
 let p=[],i=[],n=points.length
 for(let d of [h,-h])for(let [x,z,y=0] of points)p.push(x,y+d,z)
 for(let j=1;j<n-1;j++)i.push(0,j,j+1,n,n+j+1,n+j)
 for(let a=0;a<n;a++){let b=(a+1)%n;i.push(a,b,b+n,a,b+n,a+n)}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));const uv=[]
 for(let k=0;k<p.length;k+=3)uv.push(Math.abs(p[k])/8,(p[k+2]+6)/15)
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(i);g.computeVertexNormals();let a=add(g,c);a.material.side=T.DoubleSide;return a}
 loft([[-11,.01,.01,0],[-8,.65,.56,.05],[-5,1.08,.94,.13],[-2,1.6,1,.1],[2,2,.75,0],[6,1.7,.43,.04],[8,.12,.1,.1]],paint)
 loft([[-8,.1,.05,.6],[-6,.66,.65,1],[-4.8,.72,.76,1],[-2,.44,.24,1],[2,.06,.04,.74]],0x183e54,0,1).material.roughness=.12
 for(const z of [-5.7,-4.95]){
 let brace=add(new T.TorusGeometry(.704,.036,8,36),dark)
 brace.position.set(0,1.01,z)}
 const el=document.createElement('canvas');el.width=el.height=256
 const ctx=el.getContext('2d')!,gradient=ctx.createRadialGradient(128,128,0,128,128,128)
 ;['#ffffff','#fff9c9','#ffb549','#ff6727','#8f3426','#170f1b'].forEach((c,i)=>gradient.addColorStop(i/5,c))
 ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256)
 for(let i=0;i<40;i++){ctx.strokeStyle='#ffcb814d';ctx.beginPath();ctx.moveTo(128,128);ctx.lineTo(128+128*Math.sin(i*Math.PI/20),128+128*Math.cos(i*Math.PI/20));ctx.stroke()}
 const heat=new T.CanvasTexture(el);heat.colorSpace=T.SRGBColorSpace
 for(let s of [-1,1]){
 const wing=(p:number[][],c:number,h=.06)=>foil(p.map(([x,z,y])=>[s*x,z,y]),c,h)
 wing([[.7,-6,.18],[2.5,-2,.12],[7.6,3,0],[7.5,4.2,0],[1,5,.1]],paint,.12)
 wing([[2,-2,.26],[7.6,3,.13],[7.5,3.38,.13],[2,1,.26]],metal)
 wing([[2.5,3.35,.24],[7.45,3.59,.14],[7.42,4.16,.14],[2.5,4.77,.24]],0x516374)
 wing([[6.8,2.4,.17],[7.56,3,.17],[7.51,4.2,.17],[6.8,4.28,.17]],dark)
 wing([[6.45,2.1,.19],[6.72,2.35,.19],[6.72,4.28,.19],[6.45,4.3,.19]],accent)
 wing([[2.16,3.8],[5.3,7],[5,8.35],[2.18,7.36]],paint,.1)
 wing([[2.2,6,.12],[5.24,7.16,.12],[5,8.25,.12],[2.2,7.26,.12]],metal)
 let x=s*1.23
 loft([[-4,.91,.52,-.22],[-2,1.1,.86,-.1],[2,1.15,.96,.04],[5,1,.96,.04],[6.1,.92,.89,.04]],paint,x)
 loft([[5.7,.98,.95,.04],[6.3,.96,.93,.04],[7.35,.78,.78,.04]],dark,x,1)
 for(let j=0;j<20;j++){
 let t=j*Math.PI/10,a=add(new T.BoxGeometry(.245,.055,1.05),j%2?metal:0x38414a,.8)
 a.rotation.order='ZXY';a.rotation.z=t;a.rotation.x=.18;a.position.set(x-.87*Math.sin(t),.04+.87*Math.cos(t),6.82)}
 let fire=add(new T.CircleGeometry(.73,32),0xff8122);fire.position.set(x,.04,7.36);fire.material.emissive.setHex(0xff7121);fire.name='burn'
 fire.material.color.setHex(0x000000);fire.material.emissive.setHex(0xffffff);fire.material.emissiveMap=heat
 for(let j=0;j<4;j++){
 let ring=add(new T.TorusGeometry(.8+j*.036,.024,6,36),0x726857,.85);ring.position.set(x,.04,7.24-j*.21)}
 for(let j=0;j<5;j++){
 let seam=add(new T.TorusGeometry(.947,.013,6,44),0x354151);seam.position.set(x,.05,2.7+j*.57)}
 let fin=(a:number,b:number,c:number,d:number,e:number,f:number,col:number)=>wing([[1.65+a*.42,c,a],[1.65+b*.42,d,b],[2.05+b*.42,e,b],[2.05+a*.42,f,a]],col,.085)
 fin(.48,3.76,1.2,5.25,6.65,6.15,dark)
 fin(3,3.36,4.28,4.74,6.62,6.56,accent).scale.x=1.008
 fin(1,2.84,2.12,4.38,6.45,6.12,metal).scale.x=1.012
 const badge=document.createElement('canvas');badge.width=256;badge.height=128
 const ink=badge.getContext('2d')!;ink.fillStyle='#f0f3f5';ink.font='bold 78px monospace';ink.textAlign='center'
 ink.fillText(hostile?'V 09':'SF 27',128,90)
 const serial=new T.Mesh(new T.PlaneGeometry(1.39,.695),new T.MeshBasicMaterial({map:new T.CanvasTexture(badge),transparent:true,depthWrite:false}))
 serial.rotation.x=-Math.PI/2;serial.position.set(s*4.85,.29,2.77);body.add(serial)
 for(let j of [3.7,5.65,7.57]){loft([[-.6,.01,.01,-.32],[.36,.135,.135,-.32],[4.62,.135,.135,-.32]],0xc3ced4,j*s)
 wing([[j,3.6,-.32],[j+.37,4.54,-.32],[j-.37,4.54,-.32]],metal)}
 for(let j=0;j<9;j++)wing([[2.45+j*.24,1.5,.34],[2.56+j*.24,1.56,.34],[2.56+j*.24,2.2,.34],[2.45+j*.24,2.15,.34]],j%3?metal:dark,.01)
 }
 return body
}
