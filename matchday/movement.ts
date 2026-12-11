import { field, ownGoal } from './football';
import { backFour, boxRun } from './shape';

type Point={x:number,y:number};
type Runner=Point & {bx:number,by:number,slot:number,side:number,keeper:boolean};
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));

export function supportRun(p:Runner,dir:number,ball:Point,attacking:boolean,opponents:Runner[],cross:boolean){
  const base={x:p.bx+(ball.x-50)*.48,y:p.by+(ball.y-32)*.17};
  if(!attacking){
    if(p.slot<=4)return backFour(p.slot,dir,ball,opponents,cross);
    if(p.slot===5||p.slot===6){
      const lane=p.by<32?-1:1;
      return {x:ball.x-dir*10,y:32+(ball.y-32)*.55+lane*5};
    }
    return base;
  }
  const wing=Math.abs(ball.y-32)>13,progress=dir*(ball.x-50);
  if((cross||wing&&progress>12)&&p.slot>=7){
    if((p.slot===8||p.slot===10)&&(p.by-32)*(ball.y-32)>0)
      return {x:ball.x-dir*6,y:ball.y+(ball.y<32?6:-6)};
    return boxRun(p.slot,dir,ball.y);
  }
  if(p.slot===5||p.slot===6)return {x:ball.x-dir*(p.slot===5?10:17),y:base.y};
  if(p.slot===7)return {x:ball.x+dir*8,y:32+(ball.y<32?6:-6)};
  if(p.slot===9){
    const line=opponents.filter(q=>q.slot>=1&&q.slot<=4).map(q=>dir*q.x);
    const shoulder=line.length?Math.max(...line):dir*base.x;
    return {x:dir*Math.min(dir*ball.x+20,Math.max(dir*base.x,shoulder+1)),y:32+(ball.y<32?-5:5)};
  }
  if(p.slot>=8)return {x:base.x+dir*9,y:p.by};
  return base;
}

export function restartRun(p:Runner,taker:Runner,label:string,dir:number,opponents:Runner[]){
  const attack=p.side===taker.side;
  if(p.keeper)return {x:ownGoal(dir)+dir*3.5,y:32};
  if(label==='Corner'){
    if(attack){
      const goal=ownGoal(-dir),wing=taker.y<32?-1:1;
      const targets:Record<number,[number,number]>={2:[8,-4],3:[12,1],6:[15,-8],7:[13,8],8:[6,6],9:[8,2],10:[9,-8]};
      const lane=targets[p.slot];if(lane)return {x:goal-dir*lane[0],y:32+wing*lane[1]};
      if(p.slot===5)return {x:taker.x-dir*6,y:taker.y+(taker.y<32?8:-8)};
      return {x:50+dir*(p.slot===1?12:4),y:p.by};
    }else if(p.slot<=6){
      const goal=ownGoal(dir);
      const y=[0,18,27,37,46,24,40][p.slot];
      return {x:goal+dir*(p.slot<=4?8:15),y};
    }
  }
  if(label==='Throw-in'&&attack){
    const ahead=(p.slot%3-1)*12;
    if(Math.abs(p.by-taker.y)<30||p.slot===7)
      return {x:taker.x+dir*ahead,y:taker.y+(taker.y<32?1:-1)*(5+p.slot%3*3)};
  }
  if(label==='Goal kick'&&attack&&p.slot<=4){
    return {x:taker.x+dir*(p.slot===1||p.slot===4?20:10),y:p.by};
  }
  return supportRun(p,dir,taker,attack,opponents,false);
}

export function crossTarget(from:Point,aim:Point,power:number){
  const range=13+clamp(power,0,1)*39;
  return {x:clamp(from.x+aim.x*range,field.left+1,field.right-1),
    y:clamp(from.y+aim.y*range,field.top+1,field.bottom-1)};
}
