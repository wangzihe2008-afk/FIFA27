export const field={left:-14,right:114,top:-8,bottom:72};
export const ownGoal=(dir:number)=>dir>0?field.left:field.right;
export const mouth={low:23, high:41, height:3.05};
type Point={x:number,y:number};
export function boundary(a:Point,b:Point){
  const crossings:{t:number,x:number,y:number,end:boolean}[]=[];
  for(const x of [field.left,field.right]){
    if(x===field.left?b.x>=x:b.x<=x)continue;
    const t=(x-a.x)/(b.x-a.x);
    crossings.push({t,x,y:a.y+(b.y-a.y)*t,end:true});
  }
  for(const y of [field.top,field.bottom]){
    if(y===field.top?b.y>=y:b.y<=y)continue;
    const t=(y-a.y)/(b.y-a.y);
    crossings.push({t,x:a.x+(b.x-a.x)*t,y,end:false});
  }
  return crossings.sort((u,v)=>u.t-v.t)[0];
}

// Convert the useful part of the squad ratings to a bounded response curve.
// Physics units are pitch units per second. Timing and input use real seconds.
const unit=(n:number)=>Math.max(0,Math.min(1,n));
export const quality=(rating:number)=>unit((rating-40)/55);
export function running(pace:number,stamina:number,dribbling:number,carrying:boolean){
  const fitness=unit(stamina/100),legSpeed=quality(pace),control=quality(dribbling);
  return {
    speed:(.69+.41*legSpeed)*(.74+.26*fitness)*(carrying?.82+.16*control:1),
    acceleration:(40+40*legSpeed)*(.59+.41*fitness),
    agility:carrying?control:.6*control+.4*legSpeed
  };
}

// Angular error affects both axes and grows for less skilled or rushed deliveries.
export function delivery(from:Point,receiver:Point,passing:number,power:number,rushed=0,roll=Math.random()){
  const dx=receiver.x-from.x,dy=receiver.y-from.y,d=Math.hypot(dx,dy);
  const skill=quality(passing),force=unit(power);
  const spread=(.009+.126*(1-skill)**1.45)*(1+.36*force+.55*unit(rushed));
  const theta=Math.atan2(dy,dx)+(2*roll-1)*spread;
  const speed=10+10*skill+Math.min(d,32)*.28+14*force;
  return {x:Math.cos(theta),y:Math.sin(theta),speed};
}
export function shotSpeed(shooting:number,power:number,charge:number){
  return 21+13*quality(shooting)+7*quality(power)+13*unit(charge);
}
export function shotVector(p:Point,direction:number,aim:Point,keeper:Point,shooting:number,rushed=0,roll=Math.random()){
  const line=ownGoal(-direction);
  const skill=quality(shooting);
  const lateral=Math.abs(aim.y)>.18?aim.y:(keeper.y>=32?-.45:.45);
  const target=32+lateral*(6.2+2.1*skill);
  const distance=Math.max(1,Math.abs(line-p.x));
  const lead=aim.x*direction;
  const assist=lead<-.25?0:lead<.20?.43+.12*skill:.77+.16*skill;
  const angle=Math.atan2(target-p.y,distance);
  const raw=Math.atan2(aim.y,lead);
  const delta=Math.atan2(Math.sin(angle-raw),Math.cos(angle-raw));
  const wide=Math.min(1,Math.abs(p.y-32)/distance);
  const spread=(.012+.166*(1-skill)**1.3)*(1+.45*wide+.5*unit(rushed));
  const theta=raw+assist*delta+(2*roll-1)*spread;
  return {x:direction*Math.cos(theta),y:Math.sin(theta)};
}
