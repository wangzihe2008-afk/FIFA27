import {ownGoal} from './football';
type Point={x:number,y:number};

// First intersection along the leading boot's path, in pitch units.
function entry(start:Point,end:Point,target:Point,radius:number){
  const x=target.x-start.x,y=target.y-start.y;
  const dx=end.x-start.x,dy=end.y-start.y,len=Math.hypot(dx,dy);
  if(Math.hypot(x,y)<=radius)return 0;
  if(!len)return Infinity;
  const along=(x*dx+y*dy)/len,offset=(x*dy-y*dx)/len;
  if(along<0||Math.abs(offset)>radius)return Infinity;
  const first=along-Math.sqrt(Math.max(0,radius*radius-offset*offset));
  return first<=len?first:Infinity;
}
export function slideContact(start:Point,end:Point,feet:Point,ball:Point){
  const ballAt=entry(start,end,ball,.51),feetAt=entry(start,end,feet,.46);
  if(ballAt===Infinity&&feetAt===Infinity)return 'miss';
  return ballAt<=feetAt?'ball':'feet';
}
export function foulDecision(tackler:Point,victim:Point,ball:Point,heading:number,kind:string,defendingDirection:number,end:Point=victim){
  if(kind!=='slide'||slideContact(tackler,end,victim,ball)!=='feet')return null;
  const behind=(tackler.x-victim.x)*Math.cos(heading)+(tackler.y-victim.y)*Math.sin(heading)<-.3;
  const depth=(victim.x-ownGoal(defendingDirection))*defendingDirection;
  return {penalty:depth>=0&&depth<=16&&Math.abs(victim.y-32)<=19,caution:behind};
}
export function penaltySpot(attackingDirection:number){return {x:ownGoal(-attackingDirection)-attackingDirection*10.5,y:32}}
