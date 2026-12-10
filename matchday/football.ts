export const mouth={low:23, high:41, height:3.05};
type Point={x:number,y:number};
export function boundary(a:Point,b:Point){
  const crossings:{t:number,x:number,y:number,end:boolean}[]=[];
  for(const x of [0,100]){
    if(x===0?b.x>=0:b.x<=100)continue;
    const t=(x-a.x)/(b.x-a.x);
    crossings.push({t,x,y:a.y+(b.y-a.y)*t,end:true});
  }
  for(const y of [0,64]){
    if(y===0?b.y>=0:b.y<=64)continue;
    const t=(y-a.y)/(b.y-a.y);
    crossings.push({t,x:a.x+(b.x-a.x)*t,y,end:false});
  }
  return crossings.sort((u,v)=>u.t-v.t)[0];
}
export function shotSpeed(shooting:number,power:number,charge:number){
  return 23+shooting*.19+power*.12+Math.min(1,charge)*19;
}
export function shotVector(p:Point,direction:number,aim:Point,keeper:Point,shooting:number){
  const line=direction>0?100:0;
  const lateral=Math.abs(aim.y)>.18?aim.y:(keeper.y>=32?-.45:.45);
  const target=32+lateral*6;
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
