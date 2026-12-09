import * as THREE from './three.min.js';

const bodySections = {
  pickup: [.87,.99,.96,.98,.85,.63,.66], van:[.91,.98,1,.99,.92,.62,.73],
  wagon:[.85,1,.96,.98,.81,.48,.66], compact:[.80,.99,.96,.99,.82,.52,.69],
  suv:[.90,1,.97,.99,.87,.66,.79], saloon:[.83,1,.96,.99,.81,.47,.66],
  coupe:[.78,1,.92,.99,.74,.41,.61], fastback:[.78,1,.92,.99,.77,.40,.63],
  classic:[.71,1,.87,.98,.72,.55,.66], roadster:[.76,1,.90,1,.75,.39,.56],
  track:[.86,1,.91,1,.8,.33,.58], round:[.69,1,.94,1,.76,.41,.63],
  wedge:[.86,1,.92,1,.83,.22,.54]
};

// Tail width, nose width, hood height, cabin length, cabin offset and roof curvature.
const signatures = {
  lamborghini_0:[.72,.72,.30,1.04,-.13,.73],lamborghini_1:[.95,.95,.17,.92,-.22,.22],
  bugatti_1:[.77,.71,.39,1.03,-.11,.9],bugatti_4:[.86,.83,.35,.94,-.20,.86],
  ferrari_0:[.67,.66,.39,.89,-.37,.84],ferrari_1:[.96,.76,.25,.87,-.27,.38],
  ferrari_2:[.94,.89,.22,.93,-.27,.38],ferrari_4:[.88,.71,.21,.89,-.30,.65],
  mercedes_0:[.98,.97,.72,1.10,.02,.18],mercedes_1:[.89,.86,.55,1.14,-.10,.77],
  mercedes_2:[.81,.81,.43,.88,-.58,.79],mercedes_8:[.79,.82,.44,.91,-.56,.59],
  porsche_0:[.65,.65,.34,.94,-.14,.91],porsche_1:[.78,.73,.35,1.13,-.26,1],
  porsche_7:[.88,.76,.36,1.11,-.22,.95],bmw_1:[.91,.85,.52,1.12,-.16,.50],
  audi_6:[.91,.92,.51,1.14,-.18,.56],toyota_5:[.82,.80,.46,.86,-.44,.82],
  toyota_7:[.95,.89,.62,1.13,.03,.38],ford_0:[.97,.96,.74,.91,.53,.34],
  ford_2:[.80,.88,.49,.91,-.43,.52],volvo_0:[.89,.83,.51,1.16,-.16,.49],
  landrover_0:[.98,.99,.74,.93,.11,.21],landrover_1:[.98,.99,.74,1.12,.04,.21],
  mclaren_0:[.78,.73,.27,.89,-.08,.79],mclaren_1:[.95,.80,.22,.89,-.15,.71],
  aston_0:[.71,.72,.48,.92,-.42,.77],aston_6:[.86,.68,.19,.85,-.09,.89],
  bentley_1:[.88,.90,.59,1.13,-.21,.72],rolls_0:[.95,.94,.76,1.16,-.17,.38],
  nissan_0:[.91,.86,.51,1.01,-.24,.65],nissan_1:[.88,.88,.55,.94,-.28,.49],
  honda_1:[.83,.82,.24,1.03,-.14,.55],mazda_0:[.71,.72,.36,.86,-.36,.79],
  vw_7:[.61,.58,.52,1.15,-.06,1],chevrolet_1:[.89,.81,.26,.87,-.06,.55],
  dodge_2:[.92,.94,.64,.86,-.41,.39],jeep_0:[.97,.94,.69,.96,.03,.17],
  maserati_0:[.82,.78,.27,.91,-.17,.84],alfa_2:[.75,.72,.31,.84,-.18,.83]
};

export function carBodyProfile(id, kind) {
  // The paint suffix is intentionally excluded so every colour shares its car's geometry.
  const key=id.replace(/_\d+$/,'');
  const shape=bodySections[kind];
  const hash=[...key].reduce((value,char)=>Math.imul(value^char.charCodeAt(0),16777619)>>>0,2166136261);
  const unit=shift=>((hash>>>shift)&31)/31-.5;
  const [tail,nose,hood,cabin,offset,curvature]=signatures[key]||[
    shape[0]+unit(0)*.14,shape[4]+unit(5)*.14,shape[5]+unit(10)*.22,
    1+unit(15)*.21,unit(20)*.32,shape[6]+unit(25)*.24
  ];
  return {tail,nose,hood,cabin,offset,curvature,shoulder:shape[2]+unit(9)*.08,
    width:1+unit(3)*.072,length:1+unit(17)*.09,axles:.31+unit(12)*.065};
}

const profileCache=new Map();
function surface(rings) {
  const points=[],indices=[],steps=16;
  for(const {z,width,bottom,top,round} of rings){
    for(let vertex=0;vertex<steps;vertex++){
      const angle=vertex*2*Math.PI/steps;
      const corner=value=>Math.sign(value)*Math.pow(Math.abs(value),round);
      points.push(width*corner(Math.cos(angle)),(bottom+top)/2+(top-bottom)/2*corner(Math.sin(angle)),z);
    }
  }
  for(let row=0;row<rings.length-1;row++)for(let j=0;j<steps;j++){
    const a=row*steps+j,b=row*steps+(j+1)%steps;indices.push(a,b,b+steps,a,b+steps,a+steps);
  }
  const last=(rings.length-1)*steps;
  for(let j=1;j<steps-1;j++)indices.push(0,j+1,j,last,last+j,last+j+1);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

export function carBodySurfaces(id, kind, dimensions, profile) {
  const key=id.replace(/_\d+$/,'');
  if(profileCache.has(key))return profileCache.get(key);
  const [width,length,bodyHeight,roofHeight,cabinWidth,cabinLength,wheel]=dimensions;
  const {tail,nose,hood,cabin,offset,curvature,shoulder}=profile;
  const rounding=THREE.MathUtils.lerp(.25,.78,curvature);
  const ground=wheel*.37;
  const deck=wheel+bodyHeight*.50;
  const ring=(z,w,bottom,top,round=rounding)=>({z:z*length,width:w*width/2,bottom,top,round});
  const shell=surface([
    ring(-.5,tail*.88,ground+.09,deck-.14),ring(-.46,tail,ground,deck-.04),
    ring(-.31,1,ground,deck+.04),ring(-.13,shoulder,ground,deck),
    ring(.16,shoulder*.98,ground,deck-.04),ring(.31,.985,ground,deck-.045),
    ring(.45,nose,ground,deck-(1-hood)*.21),ring(.5,nose*.82,ground+.07,deck-(1-hood)*.33)
  ]);
  const cabinBase=wheel+bodyHeight*.37;
  const cabinDepth=cabinLength*cabin;
  const cabinRound=THREE.MathUtils.lerp(.24,.83,curvature);
  const cabinRing=(z,w,h)=>({z:offset+z*cabinDepth,width:w*cabinWidth/2,bottom:cabinBase,top:cabinBase+h*(roofHeight-cabinBase),round:cabinRound});
  const cabinGeometry=surface([
    cabinRing(-.56,.8,.12),cabinRing(-.39,.96,.66),cabinRing(-.16,.94,1),
    cabinRing(.08,.90,.99),cabinRing(.28,.97,.75),cabinRing(.55,.95,.12)
  ]);
  const result={shell,cabin:cabinGeometry};
  profileCache.set(key,result);
  return result;
}
