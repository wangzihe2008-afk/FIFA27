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
export function shotSpeed(shooting:number,power:number,charge:number){
  return 23+shooting*.19+power*.12+Math.min(1,charge)*19;
}
export function shotVector(p:Point,direction:number,aim:Point,keeper:Point,shooting:number){
  const line=ownGoal(-direction);
  const lateral=Math.abs(aim.y)>.18?aim.y:(keeper.y>=32?-.45:.45);
  const target=32+lateral*8.3;
  const distance=Math.max(1,Math.abs(line-p.x));
  // A deliberate touchline/back-pass direction can never turn into an automatic goal.
  const lead=aim.x*direction;
  const assist=lead<-.25?0:lead<.20?.48:.86;
  const angle=Math.atan2(target-p.y,distance);
  const raw=Math.atan2(aim.y,lead);
  const delta=Math.atan2(Math.sin(angle-raw),Math.cos(angle-raw));
  const spread=(Math.random()-.5)*(100-shooting)*.0018;
  const theta=raw+assist*delta+spread;
  return {x:direction*Math.cos(theta),y:Math.sin(theta)};
}
