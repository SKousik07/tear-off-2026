// Tear-off calendar: real 3D scene. render(t) draws the tear at time t (seconds, 0 = still, ~1.5 = sheet gone)
import * as T from 'three'; import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'; import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const L=new T.TextureLoader(), tex=async(f,srgb=true)=>{const t=await L.loadAsync(f);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;};
const PW=3.9,PH=5.4,TOP=2.72,CUT=.13,Z=.235;                // pad size, pad top, tear line below the strip, front sheet depth
const hash=n=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s);}, vn=x=>{const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return hash(i)*(1-u)+hash(i+1)*u;};
const jag=(u,s=0)=>(vn(u*7+s)-.5)*.10+(vn(u*31+s*3)-.5)*.045+(vn(u*97+s)-.5)*.02;
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x);};
export async function build(canvas,W,H){
  const r=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});r.setSize(W,H,false);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.NeutralToneMapping;r.toneMappingExposure=.56;
  const s=new T.Scene();s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.05).texture;s.environmentIntensity=.34;
  const cam=new T.PerspectiveCamera(25,W/H,.1,100);
  const [wall,wn,pn,card,metal,gobo,dec,nov,cover,end]=await Promise.all([tex('textures/wall.jpg'),tex('textures/wall_n.jpg',false),tex('textures/paper_n.jpg',false),tex('textures/card.jpg'),tex('textures/metal.jpg',false),tex('textures/gobo.jpg'),tex('textures/dec.jpg'),tex('textures/nov.jpg'),tex('textures/cover.jpg'),tex('textures/end.jpg')]);
  const sun=new T.SpotLight(0xffe3bd,1080,60,.30,.25,1.6);sun.position.set(-9.5,8.2,15.5);sun.target.position.set(-.1,.1,0);sun.map=gobo;sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);sun.shadow.camera.near=8;sun.shadow.camera.far=32;sun.shadow.bias=-.00012;sun.shadow.normalBias=.008;s.add(sun,sun.target);
  const sky=new T.SpotLight(0xf0f0fa,400,60,.5,1,1.5);sky.position.set(-5,9,11);sky.castShadow=true;sky.shadow.mapSize.set(2048,2048);sky.shadow.radius=9;sky.shadow.bias=-.0003;sky.shadow.normalBias=.01;s.add(sky,sky.target);
  const add=(g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;s.add(o);return o;};
  add(new T.PlaneGeometry(13,13),new T.MeshStandardMaterial({map:wall,normalMap:wn,normalScale:new T.Vector2(.36,.36),roughness:.9}),0,.2,0);
  // printed board: slight gloss
  const side=new T.MeshStandardMaterial({color:0x9c7a45,roughness:.9}),face=new T.MeshPhysicalMaterial({map:card,roughness:.42,clearcoat:.35,clearcoatRoughness:.3,normalMap:pn,normalScale:new T.Vector2(.12,.12)});
  add(new T.BoxGeometry(4.4,6.6,.06),[side,side,side,side,face,side],0,.12,.07);
  // pad: many slightly shifted sheets
  const pm=new T.MeshStandardMaterial({color:0xe9e5d8,roughness:.95});
  for(let i=0;i<16;i++){const w=PW+(hash(i)-.5)*.022,h=PH+(hash(i+40)-.5)*.03;const o=add(new T.BoxGeometry(w,h,.0062),pm,(hash(i+9)-.5)*.018,TOP-PH/2+(hash(i+70)-.5)*.012,.105+i*.0076);o.rotation.z=(hash(i+5)-.5)*.0028;}
  const NX=170,NY=150;
  const paper=m=>new T.MeshPhysicalMaterial({map:m,normalMap:pn,normalScale:new T.Vector2(.32,.32),roughness:.86,sheen:.15,side:T.FrontSide});
  const back=new T.MeshStandardMaterial({color:0xc9c5b8,normalMap:pn,normalScale:new T.Vector2(.3,.3),roughness:.92,side:T.BackSide});
  const sheetGeo=()=>{const g=new T.PlaneGeometry(1,1,NX,NY);const u=g.attributes.uv;for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const k=j*(NX+1)+i,a=i/NX,y0=CUT+jag(a),y=y0+(PH-y0)*j/NY;u.setXY(k,a,1-y/PH);}g.userData.uv0=u;return g;};
  const under=new T.PlaneGeometry(PW,PH,60,80);{const p=under.attributes.position;for(let i=0;i<p.count;i++){const v=.5-p.getY(i)/PH,u=p.getX(i)/PW+.5;p.setZ(i,.028*Math.pow(v,5)*(0.6+u)+.004*Math.sin(u*5+v*4)*v);}under.computeVertexNormals();}
  const U=add(under,paper(dec),0,TOP-PH/2,Z-.006);
  // remains left under the strip (also from earlier months)
  for(let q=0;q<5;q++){const g=new T.PlaneGeometry(PW,.3,NX,1),p=g.attributes.position;for(let i=0;i<=NX;i++){const a=i/NX,d=CUT+(q?-.012*q:0)+jag(a,q*13.7);p.setXYZ(i,(a-.5)*PW,0,0);p.setXYZ(NX+1+i,(a-.5)*PW,-d,.004+.012*hash(i*.13+q)+.003*q);}g.computeVertexNormals();const o=add(g,new T.MeshStandardMaterial({color:q?0xeeeadf:0xf4f1e6,roughness:.95,side:T.DoubleSide}),0,TOP,Z-.002+q*.0016);o.userData.stub=q;if(!q)s.userData.stub0=o;}
  const g=sheetGeo(),F=add(g,paper(nov),0,0,0),B=new T.Mesh(g,back);B.castShadow=true;B.receiveShadow=false;s.add(B);F.frustumCulled=B.frustumCulled=false;
  // metal strip with rolled edges, two rivets
  const mt=new T.MeshStandardMaterial({color:0xc9cccb,metalness:1,roughness:.42,roughnessMap:metal,envMapIntensity:2.6});
  add(new RoundedBoxGeometry(4.02,.24,.085,5,.035),mt,0,TOP+.03,Z+.022);
  for(const x of[-1.35,1.35]){const v=add(new T.SphereGeometry(.062,32,20,0,6.3,0,1.57),mt,x,TOP+.03,Z+.058);v.rotation.x=1.57;v.scale.y=.55;}
  // nail and thread
  const n1=add(new T.CylinderGeometry(.03,.03,.3,20),mt,0,4.18,.15);n1.rotation.x=1.45;const n2=add(new T.CylinderGeometry(.085,.075,.035,28),new T.MeshStandardMaterial({color:0x6d706f,metalness:.85,roughness:.5}),0,4.198,.30);n2.rotation.x=1.45;
  const th=new T.MeshStandardMaterial({color:0xd9cfb4,roughness:1});for(const q of[-1,1]){const c=new T.CatmullRomCurve3([new T.Vector3(q*1.35,3.36,.10),new T.Vector3(q*.7,3.77,.14),new T.Vector3(0,4.215,.2)]);add(new T.TubeGeometry(c,40,.016,8),th,0,0,0);const e=add(new T.TorusGeometry(.055,.02,12,30),mt,q*1.35,3.33,.105);}
  const pos=g.attributes.position,v=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler();
  function pose(t){ // t<0.12 rest, 0.12-0.62 pull & rip from right to left, then it flutters down
    const lift=ss(.05,.62,t),rip=ss(.22,.64,t)*1.12,f=Math.max(0,t-.60);
    for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){const k=j*(NX+1)+i,u=i/NX,d0=CUT+jag(u),V=j/NY,d=d0+(PH-d0)*V;
      let x=(u-.5)*PW,y=TOP-d,z=Z+.004+.03*Math.pow(V,5)*(.4+u);
      if(t>0){
        // attached part: curls away from the pad, more on the pulled (right) side
        const pull=lift*(.18+.95*u)*V,ang=pull*1.35;const R=d;const a=ang*.5;const bx=x-lift*.30*V*V*u, by=TOP-(ang>1e-4?R*Math.sin(ang)/ang:R)*Math.cos(a*.15), bz=z+(ang>1e-4?R*(1-Math.cos(ang))/ang:0);
        // freed part swings round the tip of the rip
        const tip=1-rip, w=ss(-.03,.72,(u-tip))*(1-.0*V);
        const piv=v.set((tip-.5)*PW,TOP-CUT,Z);const an=-.62*rip-(.9*f+.5*f*f);
        const lx=x-piv.x,ly=y-piv.y,cz=.55*Math.sin((u*.9+V*.8)*2.2+f*5)*(.35+f);
        const ca=Math.cos(an),sa=Math.sin(an);
        const fx=piv.x+lx*ca-ly*sa+.35*rip+f*1.1, fy=piv.y+lx*sa+ly*ca-.12*rip-9.5*f*f*.62, fz=Z+.32*rip+cz*rip+.75*V*V*u*rip+ f*1.3*(1-V)+.25*rip*u;
        const W=t>.60?Math.max(w,ss(0,.10,f)):w; x=bx+(fx-bx)*W;y=by+(fy-by)*W;z=Math.max(bz+(fz-bz)*W,Z+.004);
      }
      pos.setXYZ(k,x,y,z);}
    pos.needsUpdate=true;g.computeVertexNormals();F.visible=B.visible=t<1.9;s.userData.stub0.visible=t>0;
  }
  // soft, film-like result: average several renders with a jittered lamp, lens and shutter
  const P=[];const acc=document.createElement('canvas');acc.width=W;acc.height=H;const ax=acc.getContext('2d',{willReadFrequently:true});const sum=new Float32Array(W*H*3);
  const hal=(i,b)=>{let f=1,o=0;while(i>0){f/=b;o+=f*(i%b);i=Math.floor(i/b);}return o;};
  function render(t,N=8,shutter=1/130,cx=0){sum.fill(0);
    for(let i=0;i<N;i++){const a=6.283*hal(i+1,2),m=Math.sqrt(hal(i+1,3)),h=hal(i+1,5);
      pose(t<=0?0:Math.max(1e-3,t+(h-.5)*shutter));
      sun.position.set(-9.5+.30*m*Math.cos(a),8.2+.30*m*Math.sin(a),15.5);sky.position.set(-5+2.4*m*Math.cos(a),9+2.4*m*Math.sin(a),11);
      const push=0;cam.position.set(1.55+cx+.045*m*Math.cos(a),-.55+.045*m*Math.sin(a),21.9-push*4);cam.lookAt(0,.28,.2);cam.setViewOffset(W,H,hal(i+1,7)-.5,hal(i+1,2)-.5,W,H);
      r.render(s,cam);ax.drawImage(canvas,0,0);const D=ax.getImageData(0,0,W,H).data;for(let p=0,o=0;p<D.length;p+=4){sum[o++]+=D[p];sum[o++]+=D[p+1];sum[o++]+=D[p+2];}}
    const I=ax.getImageData(0,0,W,H),D=I.data;for(let p=0,o=0,n=0;p<D.length;p+=4,n++){const X=(n%W)/W-.5,Y=Math.floor(n/W)/H-.5,vg=1-.55*(X*X+Y*Y),gr=(Math.random()-.5)*7;D[p]=sum[o++]/N*vg+gr;D[p+1]=sum[o++]/N*vg+gr;D[p+2]=sum[o++]/N*vg+gr;D[p+3]=255;}
    ax.putImageData(I,0,0);return acc.toDataURL('image/jpeg',.95);}
  return {render,setFront:m=>{F.material.map={nov,dec,cover,end}[m];F.material.needsUpdate=true;},setUnder:m=>{U.material.map={nov,dec,cover,end}[m];U.material.needsUpdate=true;}};
}
