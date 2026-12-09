import * as THREE from './three.min.js';

// The model uses metres, +Z forward. Ferrari South Bay technical data:
// https://www.ferrarisouthbay.com/node/128
const sections = [
  [-2.351,.73,.22,.49,.54],[-2.20,.92,.17,.65,.70],[-1.83,.983,.15,.69,.77],
  [-1.325,.996,.15,.68,.80],[-.95,.958,.16,.66,.75],[-.54,.91,.16,.65,.67],
  [.02,.88,.15,.65,.65],[.54,.91,.14,.61,.65],[.98,.963,.14,.56,.72],
  [1.325,.987,.14,.53,.745],[1.68,.941,.14,.47,.65],[2.03,.885,.14,.40,.51],
  [2.24,.79,.145,.35,.42],[2.351,.58,.168,.29,.32]
];
const canopy = [
  [-1.50,.55,.63,.65,.65],[-1.24,.67,.64,.82,.78],[-.92,.68,.64,1.035,.85],
  [-.53,.66,.64,1.116,.88],[-.10,.64,.62,1.108,.88],[.25,.635,.61,1.053,.80],
  [.59,.66,.58,.92,.67],[.93,.65,.55,.71,.60],[1.11,.52,.55,.56,.56]
];
const black=new THREE.MeshStandardMaterial({color:0x101114,roughness:.35,metalness:.38});
const glass=new THREE.MeshPhysicalMaterial({color:0x172933,roughness:.17,metalness:.32,clearcoat:1});
const silver=new THREE.MeshStandardMaterial({color:0xaeb2bb,roughness:.28,metalness:.8});
const tire=new THREE.MeshStandardMaterial({color:0x141416,roughness:.9});
const light=new THREE.MeshStandardMaterial({color:0xbecedf,emissive:0x829aac,emissiveIntensity:.7,roughness:.25});
const red=new THREE.MeshStandardMaterial({color:0x9d1421,emissive:0x750715,emissiveIntensity:1.2});
const brake=new THREE.MeshStandardMaterial({color:0xa71721,roughness:.55});
const rubber=new THREE.CylinderGeometry(.35,.35,.268,24);
const rim=new THREE.TorusGeometry(.247,.023,7,22);
const disk=new THREE.CylinderGeometry(.195,.195,.032,18);

function loft(sections) {
  const points=[], faces=[];
  for(const [z,w,bottom,centre,shoulder] of sections){
    const ring=[[-.68,bottom],[-.93,bottom+.04],[-1,bottom*.45+shoulder*.55],[-.91,shoulder],
      [-.67,shoulder-.018],[-.39,centre+.008],[0,centre],[.39,centre+.008],
      [.67,shoulder-.018],[.91,shoulder],[1,bottom*.45+shoulder*.55],[.93,bottom+.04],[.68,bottom]];
    for(const [x,y] of ring)points.push(x*w,y,z);
  }
  const n=13;
  for(let i=0;i<sections.length-1;i++)for(let j=0;j<n;j++){
    const a=i*n+j,b=i*n+(j+1)%n;faces.push(a,b+n,b,a,a+n,b+n);
  }
  for(let j=1;j<n-1;j++){
    const a=(sections.length-1)*n;
    faces.push(0,j,j+1,a,a+j+1,a+j);
  }
  return geometry(points,faces);
}
function geometry(points,indices) {
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  shape.setIndex(indices);shape.computeVertexNormals();
  return shape;
}
const bodyShape=loft(sections);
const canopyShape=loft(canopy);
function part(group,geometry,material,x=0,y=0,z=0) {
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(x,y,z);group.add(mesh);return mesh;
}
function panel(group,points,material) {
  const data=points.flat(), indices=[];
  for(let k=1;k<points.length-1;k++)indices.push(0,k,k+1);
  const materialFace=material.clone();
  materialFace.side=THREE.DoubleSide;
  return part(group,geometry(data,indices),materialFace);
}
function box(group,size,material,x,y,z) {
  return part(group,new THREE.BoxGeometry(...size),material,x,y,z);
}

export function buildLaFerrari(color) {
  const car=new THREE.Group();
  const paint=new THREE.MeshPhysicalMaterial({color:color??0xcc2344,metalness:.42,roughness:.24,clearcoat:1,clearcoatRoughness:.18});
  part(car,bodyShape,paint);
  part(car,canopyShape,glass);
  box(car,[1.55,.065,4.47],black,0,.14,.025);
  box(car,[.34,.057,.49],paint,0,.265,2.092).rotation.x=.10;
  panel(car,[[-.46,.47,1.71],[-.37,.51,1.5],[.37,.51,1.5],[.46,.47,1.71],[.28,.454,1.82],[-.28,.454,1.82]],black);
  for(const side of [-1,1]){
    const sidePanel=(points,mat)=>panel(car,points.map(([x,y,z])=>[side*x,y,z]),mat);
    sidePanel([[.18,.207,2.326],[.74,.208,2.26],[.85,.315,2.15],[.47,.323,2.29],[.27,.292,2.343]],black);
    sidePanel([[.691,.564,1.79],[.83,.595,1.67],[.905,.649,1.37],[.867,.706,1.29],[.777,.654,1.456]],light);
    sidePanel([[.875,.38,.083],[.889,.551,-.541],[.936,.65,-.91],[.969,.528,-1.116],[.936,.342,-.951],[.915,.244,-.42]],black);
    sidePanel([[.92,.603,-1.25],[.84,.693,-1.67],[.64,.694,-1.75],[.71,.674,-1.27]],black);
    box(car,[.21,.055,.06],black,side*.735,.832,.607).rotation.z=side*.34;
    part(car,new THREE.SphereGeometry(.104,12,8),paint,side*.901,.876,.61).scale.set(1,.58,1.32);
    part(car,new THREE.TorusGeometry(.082,.022,6,16),red,side*.71,.585,-2.243);
    for(const x of [.64,.78])part(car,new THREE.TorusGeometry(.036,.012,6,12),silver,side*x,.235,-2.252);
    for(const z of [-1.325,1.325]){
      const x=side*.85;
      part(car,rubber,tire,x,.35,z).rotation.z=Math.PI/2;
      part(car,disk,silver,x+side*.121,.35,z).rotation.z=Math.PI/2;
      part(car,rim,silver,x+side*.135,.35,z).rotation.y=Math.PI/2;
      box(car,[.027,.12,.065],brake,x+side*.136,.47,z+.05);
      for(let i=0;i<5;i++){
        const angle=i*Math.PI*2/5;
        box(car,[.035,.176,.044],black,x+side*.146,.35+Math.cos(angle)*.147,z+Math.sin(angle)*.147).rotation.x=angle;
      }
    }
  }
  car.userData.outline='wedge';
  car.userData.badgePosition=[0,.42,2.05];
  car.userData.badgeSize=.093;
  car.userData.referenceModel='LaFerrari';
  return car;
}
