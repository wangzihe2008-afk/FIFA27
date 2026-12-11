import {formation} from './formation';
import {field, ownGoal} from './football';
type Point={x:number,y:number};
const cap=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));

// Distances are measured from the defending team's own end, so the shape mirrors at halftime.
export function backFour(slot:number,dir:number,ball:Point,opponents:Point[],cross:boolean){
  const own=ownGoal(dir), depth=(ball.x-own)*dir;
  const centreBack=slot===2||slot===3;
  const line=cap(.65*depth-3,11,43);
  const lane=formation.slots[slot].y;
  let y=32+dir*(lane-32)*(field.bottom-field.top)/64+cap((ball.y-32)*.21,-6,6);
  let x=own+dir*(line+(centreBack?0:3));
  if(depth<31||cross){
    // Each defender protects a distinct lane, even when the whole attack moves to one wing.
    const intruder=opponents.filter(p=>Math.abs(p.y-y)<8 && (p.x-own)*dir<30)
      .sort((a,b)=>(a.x-b.x)*dir)[0];
    if(intruder){
      x=own+dir*cap((intruder.x-own)*dir-2,7,line+3);
      y+=cap(intruder.y-y,-4,4);
    }
  }
  return {x,y};
}
export function boxRun(slot:number,dir:number,wingY:number){
  const goal=ownGoal(-dir),wing=wingY<32?-1:1;
  if(slot===9)return {x:goal-dir*11,y:32+wing*5.8};
  if(slot>=8)return {x:goal-dir*12.5,y:32-wing*6.5};
  return {x:goal-dir*21,y:32+wing*3};
}
export function predictLanding(b:Point & {z:number,vz:number,vx:number,vy:number}){
  const seconds=(b.vz+Math.sqrt(b.vz*b.vz+36*Math.max(0,b.z)))/18;
  const travel=(1-Math.exp(-.54*seconds))/.54;
  const x=b.x+b.vx*travel,y=b.y+b.vy*travel;
  return {x:cap(x,field.left,field.right),y:cap(y,field.top,field.bottom),seconds};
}
