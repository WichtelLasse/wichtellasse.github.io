export function sweptDistanceSquared(ax, az, bx, bz, x, z) {
  const dx=bx-ax,dz=bz-az,length=dx*dx+dz*dz;
  const fraction=length?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/length)):0;
  return (x-ax-dx*fraction)**2+(z-az-dz*fraction)**2;
}

export function newJump(speed, pitch = 0) {
  return { vy:speed, pitch, roll:0, yaw:0, time:0 };
}

export function flyStep(jump,dt,gas,steer,brake) {
  jump.vy-=17.5*dt;
  if(gas>.35)jump.pitch+=5.4*dt*gas;
  if(brake)jump.pitch-=4.7*dt;
  jump.roll+=4.6*dt*steer;
  jump.yaw+=1.1*dt*steer;
  jump.time+=dt;
  return jump.vy*dt;
}

export function landingSeverity(jump) {
  const misalignment=angle=>Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)));
  const roll=misalignment(jump.roll),pitch=misalignment(jump.pitch);
  if(roll<.42&&pitch<.52&&Math.abs(jump.vy)<=16)return 0;
  return Math.max(0,Math.abs(jump.vy)-16)+13*Math.max(0,roll-.32)+12*Math.max(0,pitch-.39);
}
