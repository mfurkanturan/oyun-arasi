const THREE = window.THREE;
import { COURSE, LANES, COURSE_LENGTH } from './logic.js?v=202612232011';
import { smoothing } from '../../game-runtime.js?v=202612232011';

export function createParkurScene(canvas) {
  if (!THREE) throw new Error('Three.js yüklenemedi.');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9bd8df);
  scene.fog = new THREE.Fog(0x9bd8df, 45, 190);
  const bounds = canvas.getBoundingClientRect();
  const camera = new THREE.PerspectiveCamera(54, (bounds.width || 520) / (bounds.height || 800), .1, 280);
  camera.position.set(0, 7.2, -13);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.7)); renderer.setSize(bounds.width || 520, bounds.height || 800, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene.add(new THREE.HemisphereLight(0xdaf8ff, 0x243b5a, 1.45));
  const sun = new THREE.DirectionalLight(0xffefcf, 2.5); sun.position.set(-28, 42, 18); scene.add(sun);
  const colors = { navy: 0x142c49, blue: 0x246b91, cyan: 0x37d4d0, lime: 0xc9f06c, coral: 0xff755d, concrete: 0xd8d7c9, dark: 0x24364d, skin: 0xd98e65, cloth: 0x263b63, sole: 0xffbe55, glass: 0x9ce5e7 };
  const mat = (color, roughness=.7, metalness=0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const M = Object.fromEntries(Object.entries(colors).map(([k,v])=>[k,mat(v,k==='cyan'||k==='glass'?.32:.76,k==='cyan'?.12:0)]));
  const box = new THREE.BoxGeometry(1,1,1);
  const plane = new THREE.PlaneGeometry(1,1);
  const meshBox = (parent,x,y,z,sx,sy,sz,material)=>{const o=new THREE.Mesh(box,material);o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;};

  // Clean coastal skyline, hand-built from varied silhouettes and restrained colors.
  const backdrop = new THREE.Group(); scene.add(backdrop);
  for(let i=0;i<38;i++){
    const x=(i-19)*7.2, height=8+(Math.sin(i*12.3)*.5+.5)*23, width=4.2+(i%4)*.6;
    meshBox(backdrop,x,height/2,0,width,height,7, i%4===0?M.blue:M.navy);
    if(i%3===0) for(let j=0;j<3;j++) meshBox(backdrop,x-width*.25+j*width*.25,height*.58,-3.56,.09,height*.5,.04,M.glass);
  }
  const skyCanvas=document.createElement('canvas');skyCanvas.width=4;skyCanvas.height=256;
  const skyCtx=skyCanvas.getContext('2d'),skyGrad=skyCtx.createLinearGradient(0,0,0,256);
  skyGrad.addColorStop(0,'#63b9d4');skyGrad.addColorStop(.58,'#b7e8db');skyGrad.addColorStop(1,'#f5d9ad');skyCtx.fillStyle=skyGrad;skyCtx.fillRect(0,0,4,256);
  const sky=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(skyCanvas),fog:false,side:THREE.DoubleSide}));
  sky.position.set(0,48,0);sky.scale.set(340,120,1);scene.add(sky);
  const waterMat = new THREE.MeshBasicMaterial({color:0x56b5c8});
  const water = new THREE.Mesh(plane,waterMat); water.rotation.x=-Math.PI/2; water.position.set(0,-5,COURSE_LENGTH*.52); water.scale.set(210,COURSE_LENGTH*1.7,1);scene.add(water);
  // The route is one continuous, readable rooftop ribbon with marked lane seams and safe edges.
  const deck = new THREE.Mesh(box, M.concrete); deck.position.set(0,-.48,COURSE_LENGTH/2); deck.scale.set(12,.9,COURSE_LENGTH+45); scene.add(deck);
  const track = new THREE.Mesh(box,M.dark);track.position.set(0,.01,COURSE_LENGTH/2);track.scale.set(9.3,.14,COURSE_LENGTH+35);scene.add(track);
  for(let z=0;z<COURSE_LENGTH+20;z+=8){
    for(const x of [-1.52,1.52]) meshBox(scene,x,.095,z,.045,.025,3.4,M.cyan);
    for(const x of [-5.15,5.15]) meshBox(scene,x,.38,z,.22,.75,7.8,M.blue);
  }
  for(let z=0;z<COURSE_LENGTH;z+=24){
    for(const x of [-7.2,7.2]){
      meshBox(scene,x,1.2,z,1.5,2.4,3.1,M.blue);
      meshBox(scene,x,2.45,z,1.8,.14,3.4,M.cyan);
    }
  }
  // Gates make pace and route progression legible.
  for(let z=0;z<=COURSE_LENGTH;z+=60){
    const arch=new THREE.Group();
    meshBox(arch,-4.25,3,z,.22,6,.32,M.cyan);meshBox(arch,4.25,3,z,.22,6,.32,M.cyan);meshBox(arch,0,5.9,z,8.7,.22,.32,M.cyan);
    scene.add(arch);
  }
  const player=new THREE.Group(); scene.add(player);
  const body=new THREE.Group();player.add(body);
  const torso=new THREE.Mesh(new THREE.CylinderGeometry(.34,.4,.92,10), M.cloth);
  torso.position.y=1.12; body.add(torso);
  const jacketStripe=meshBox(body,0,1.22,.33,.1,.56,.035,M.lime);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.29,16,12),M.skin);head.position.y=1.94;body.add(head);
  const hair=new THREE.Mesh(new THREE.SphereGeometry(.3,12,8,0,Math.PI*2,0,Math.PI*.55),M.navy);hair.position.set(0,2.02,0);body.add(hair);
  const limbs=[];
  for(const side of [-1,1]){
    const leg=new THREE.Group();leg.position.set(side*.17,.78,0);body.add(leg);
    const thigh=new THREE.Mesh(new THREE.CylinderGeometry(.13,.11,.57,8),M.navy);thigh.position.y=-.26;leg.add(thigh);
    const shoe=meshBox(leg,0,-.58,.1,.28,.16,.44,M.sole);limbs.push(leg);
    const arm=new THREE.Group();arm.position.set(side*.43,1.48,0);body.add(arm);
    const sleeve=new THREE.Mesh(new THREE.CylinderGeometry(.1,.09,.56,8),M.blue);sleeve.position.y=-.28;arm.add(sleeve);limbs.push(arm);
  }
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.55,24),new THREE.MeshBasicMaterial({color:0x152a3e,transparent:true,opacity:.35}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.1;scene.add(shadow);
  const hazardMeshes=new Map();
  function buildHazard(h){
    const g=new THREE.Group();
    if(h.type==='jump'){
      meshBox(g,0,.48,0,1.85,.9,.62,M.coral);meshBox(g,0,.96,0,1.9,.13,.68,M.lime);
      for(let x=-.62;x<=.62;x+=.62)meshBox(g,x,.5,.33,.14,.62,.035,M.concrete);
    }else if(h.type==='slide'){
      for(const x of [-.92,.92])meshBox(g,x,1.25,0,.16,2.5,.2,M.blue);
      meshBox(g,0,2.28,0,2.05,.52,.36,M.coral);
      meshBox(g,0,1.98,.21,1.58,.12,.04,M.lime);
    }else{
      // Visible gap: two bright lips and a dark void between roof slabs.
      meshBox(g,0,-.25,0,2.15,.18,2.55,M.navy);
      meshBox(g,0,.05,-1.42,2.5,.15,.22,M.coral);meshBox(g,0,.05,1.42,2.5,.15,.22,M.coral);
      for(let x=-.8;x<=.8;x+=.8)meshBox(g,x,.13,-1.42,.16,.08,.24,M.lime);
    }
    scene.add(g);hazardMeshes.set(h.z,g);return g;
  }
  const coins=[];
  for(let z=22;z<COURSE_LENGTH;z+=17){const c=new THREE.Group();const ring=new THREE.Mesh(new THREE.TorusGeometry(.38,.095,8,20),M.lime);c.add(ring);meshBox(c,0,0,0,.12,.12,.12,M.sole);scene.add(c);coins.push({mesh:c,z,lane:Math.floor((z/17)%3)});}
  for(const h of COURSE) buildHazard(h);
  function resize(){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;camera.aspect=r.width/r.height;camera.updateProjectionMatrix();renderer.setSize(r.width,r.height,false);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));}
  function update(game,dt,time){
    player.position.set(game.x,game.y,game.distance);player.rotation.z+=(Math.max(-.14,Math.min(.14,(LANES[game.lane]-game.x)*-.045))-player.rotation.z)*smoothing(8/60,dt);
    body.scale.y=game.sliding>0?.62:1; body.rotation.x=game.jumping?-.12:0;
    const run=Math.sin(time*12); for(let i=0;i<limbs.length;i++)limbs[i].rotation.x=game.jumping?(i%2?-.55:.55):game.sliding>0?0:run*(i%2?-.65:.65);
    shadow.position.set(game.x,.11,game.distance);shadow.scale.setScalar(Math.max(.55,1-game.y*.12));
    camera.position.x+=(game.x*.3-camera.position.x)*smoothing(2.4/60,dt);camera.position.z=game.distance-13;camera.position.y=7.2+game.y*.12;camera.lookAt(game.x*.12,1.6+game.y*.15,game.distance+12);
    backdrop.position.set(0,-2,game.distance+175);sky.position.set(game.x,48,game.distance+190);
    for(const h of COURSE){const mesh=hazardMeshes.get(h.z);mesh.position.set(LANES[h.lane],0,h.z);}
    for(const [id,coin] of coins.entries()){coin.mesh.position.set(LANES[coin.lane],1.55,coin.z);coin.mesh.rotation.y=time*1.8;coin.mesh.visible=coin.z>game.distance-3&&!game.coinIds.includes(id);}
  }
  return {resize,update,render(){renderer.render(scene,camera);}};
}
