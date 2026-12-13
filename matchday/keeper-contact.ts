type Point3 = { x:number, y:number, z:number };
type Keeper = { x:number, y:number, dive:number, diveDir:number, diveHeight?:number, jump?:number };

// Intersect the actual ball flight segment with an ellipsoid. Radii include the ball radius.
// Return the first contact time so a save cannot happen after the ball crosses the goal line.
function intersect(start:Point3,end:Point3,centre:Point3,radius:Point3){
  const px=(start.x-centre.x)/radius.x,py=(start.y-centre.y)/radius.y,pz=(start.z-centre.z)/radius.z;
  const dx=(end.x-start.x)/radius.x,dy=(end.y-start.y)/radius.y,dz=(end.z-start.z)/radius.z;
  const a=dx*dx+dy*dy+dz*dz,b=2*(px*dx+py*dy+pz*dz),c=px*px+py*py+pz*pz-1;
  if(c<=0)return 0;
  if(a<1e-10)return null;
  const discriminant=b*b-4*a*c;
  if(discriminant<0)return null;
  const time=(-b-Math.sqrt(discriminant))/(2*a);
  return time>=0&&time<=1?time:null;
}
export function keeperContact(start:Point3,end:Point3,keeper:Keeper):number|null{
  const stretch=keeper.dive>0?Math.max(0,Math.min(1,(.63-keeper.dive)*6,keeper.dive*5)):0;
  const height=keeper.diveHeight??.75;
  const centre={x:keeper.x,y:keeper.y+keeper.diveDir*stretch*.42,z:1+(Math.max(.4,height-.65)-1)*stretch};
  const body=intersect(start,end,centre,{x:.46,y:.58+stretch*.27,z:1.06-stretch*.52});
  if(stretch<.25){
    if(!keeper.jump||keeper.jump>.39||keeper.jump<.07)return body;
    const high=intersect(start,end,{x:keeper.x,y:keeper.y,z:1.92+.43*Math.sin(keeper.jump/.44*Math.PI)},{x:.31,y:.34,z:.34});
    return high===null?body:body===null?high:Math.min(body,high);
  }
  const gloves={x:keeper.x,y:keeper.y+keeper.diveDir*stretch*1.35,z:1.6+(height-1.6)*stretch};
  const hand=intersect(start,end,gloves,{x:.32,y:.34,z:.34});
  if(body===null)return hand;
  return hand===null?body:Math.min(body,hand);
}
