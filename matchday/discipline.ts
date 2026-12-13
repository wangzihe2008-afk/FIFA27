import {field,ownGoal} from './football';
type Point={x:number,y:number};
// Only player contact after missing the ball is a foul; a clean ball-first tackle stays legal.
export function foulDecision(tackler:Point,victim:Point,ball:Point,heading:number,kind:string,defendingDirection:number){
  const contact=Math.hypot(tackler.x-victim.x,tackler.y-victim.y);
  const ballGap=Math.hypot(tackler.x-ball.x,tackler.y-ball.y);
  if(kind!=='slide'||contact>1.02||ballGap<contact+.60)return null;
  const behind=(tackler.x-victim.x)*Math.cos(heading)+(tackler.y-victim.y)*Math.sin(heading)<-.3;
  const depth=(victim.x-ownGoal(defendingDirection))*defendingDirection;
  return {penalty:depth>=0&&depth<=16.5&&Math.abs(victim.y-32)<=19,
    caution:kind==='slide'&&behind};
}
export function penaltySpot(attackingDirection:number){return {x:ownGoal(-attackingDirection)-attackingDirection*10.5,y:32}}
