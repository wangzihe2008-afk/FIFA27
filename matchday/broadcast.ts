import {appearances} from './appearance';
import {mouth,field} from './football';
// All dimensions in this renderer are visual units. Match physics stays in pitch coordinates.
export type Footballer = {
  x:number, y:number, side:number, number:number, profile:{name:string},
  dive:number, diveDir:number, cheering:boolean, jump:number, keeper:boolean, slide:number, heading:number, stride:number, moving:boolean, strike:number
};
type Point = {x:number, y:number};
const width=2840, height=840;
function surface(w:number,h:number){
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  return canvas;
}
function pitch(x:number,y:number):Point{
  const depth=y-field.top;
  return {x:width/2+(x-50)*(14.5+depth*.115), y:108+depth*4.6+depth*depth*.035};
}

function path(ctx:CanvasRenderingContext2D,points:Point[],fill?:string,stroke?:string){
  ctx.beginPath(); ctx.moveTo(points[0].x,points[0].y);
  for(const point of points.slice(1))ctx.lineTo(point.x,point.y);
  if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}
}
function oval(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,fill:string){
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
function makeGround(home=0xc52a38,away=0x2456bc){
  const canvas=surface(width,height),c=canvas.getContext('2d')!;
  let seed=27;
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  const turf=c.createLinearGradient(0,80,0,height);
  turf.addColorStop(0,'#416842');turf.addColorStop(.4,'#578446');turf.addColorStop(1,'#58823d');
  c.fillStyle=turf;c.fillRect(0,0,width,height);
  for(let x=field.left;x<field.right;x+=12.5){
    const end=Math.min(x+6.25,field.right);
    path(c,[pitch(x,field.top),pitch(end,field.top),pitch(end,field.bottom),pitch(x,field.bottom)],'#dae98416');
  }
  for(let i=0;i<130000;i++){
    const x=random()*width,y=95+random()*(height-95);
    c.fillStyle=random()<.5?'#19392320':'#c6d68826';c.fillRect(x,y,1+random()*2,1);
  }
  const line=(points:number[][])=>path(c,points.map(([x,y])=>pitch(x,y)),undefined,'#e1e9cbd9');
  const arc=(x:number,y:number,r:number,a:number,b:number)=>{
    const pts=[];for(let i=0;i<=48;i++){const t=a+(b-a)*i/48;pts.push([x+r*Math.cos(t),y+r*Math.sin(t)])}line(pts);
  };
  c.lineWidth=2;line([[field.left,field.top],[field.right,field.top],[field.right,field.bottom],[field.left,field.bottom],[field.left,field.top]]);line([[50,field.top],[50,field.bottom]]);
  arc(50,32,8.7,0,2*Math.PI);
  for(const x of [field.left,field.right]){
    const d=x===field.left?1:-1;
    for(const [depth,span] of [[16,19],[5.4,9]]){
      line([[x,32-span],[x+d*depth,32-span],[x+d*depth,32+span],[x,32+span]]);
    }
    arc(x+d*10.5,32,8.6,x===field.left?-.875:Math.PI-.875,x===field.left?.875:Math.PI+.875);
    const dot=pitch(x+d*10.5,32);oval(c,dot.x,dot.y,2.5,1.5,'#f0eed9');
    for(const y of [field.top,field.bottom]){
      const f=pitch(x,y);c.fillStyle='#efebd3';c.fillRect(f.x,f.y-15,1.5,15);
      path(c,[{x:f.x,y:f.y-16},{x:f.x+8,y:f.y-14},{x:f.x,y:f.y-11}],'#eaa340');
    }
  }
  const centre=pitch(50,32);oval(c,centre.x,centre.y,2.5,1.5,'#eef2d9');
  c.fillStyle='#27333e';c.fillRect(0,0,width,82);
  const shirts=[tint(home,.85),tint(home,1.1),tint(home,.7),tint(home,1),tint(away,.9),'#c9c9bf','#444652'];
  for(let row=0;row<8;row++){
    c.fillStyle='#161f2a';c.fillRect(0,row*10+8,width,3);
    for(let x=-8;x<width;x+=7){
      if((x+26)%287<19||random()<.06)continue;
      const px=x+random()*3,py=row*10+random()*2;
      const sector=Math.floor(x/285);
      c.fillStyle=random()<.87?tint(sector>=8?away:home,.75+random()*.42):shirts[5+Math.floor(random()*2)];c.fillRect(px,py+2,5,5);
      c.fillStyle=random()<.55?'#c89a7f':'#896c5b';c.fillRect(px+1,py,3,3);
    }
  }
  const shade=c.createLinearGradient(0,0,0,83);shade.addColorStop(0,'#111924aa');shade.addColorStop(1,'#14262120');
  c.fillStyle=shade;c.fillRect(0,0,width,83);
  for(let x=0;x<width;x+=142){
    const bright=(x/142)%2===0;c.fillStyle=bright?tint(home,.77):'#18232d';c.fillRect(x,82,141,15);
    c.fillStyle='#fafaf3';c.font='italic bold 12px Arial';c.fillText('FIFA27',x+48,94);
  }
  c.fillStyle='#25302c';c.fillRect(0,98,width,3);
  // Keep a run-off lane behind the net. The right-hand terrace belongs to the visitors.
  for(const end of [-1,1]){
    const kit=end<0?home:away,edge=end<0?field.left:field.right;
    for(let y=101;y<height;y+=9){
      const boundary=pitch(edge,field.top+(-4.6+Math.sqrt(4.6*4.6+.14*(y-108)))/.07).x+end*59;
      const start=end<0?0:boundary,span=end<0?boundary:width-boundary;
      c.fillStyle=tint(kit,.31);c.fillRect(start,y,span,9);
      for(let x=start+3;x<start+span-4;x+=8){
        if(y%99<9||Math.floor(x/14)%16===0||random()<.035)continue;
        const px=x+random()*2;
        c.fillStyle=random()<.82?tint(kit,.65+random()*.55):'#a6a6a1';c.fillRect(px,y+3,5,5);
        c.fillStyle=random()<.56?'#c29a7a':'#845c48';c.fillRect(px+1,y+1,3,3);
      }
      c.fillStyle=tint(kit,.64);c.fillRect(boundary-3,y,6,9);
    }
  }
  for(const x of [field.left,field.right]){
    const d=x===field.left?-1:1;
    const bar=mouth.height*14;
    const goal=(depth:number,y:number,z:number)=>{const p=pitch(x+d*depth,y);p.y-=z;return p};
    path(c,[goal(0,mouth.low,bar),goal(2,mouth.low,bar*.72),goal(2,mouth.high,bar*.72),goal(0,mouth.high,bar)],'#e6f3ee36');
    path(c,[goal(2,mouth.low,bar*.72),goal(2,mouth.high,bar*.72),goal(2,mouth.high,0),goal(2,mouth.low,0)],'#bcd5c22b');
    c.lineWidth=.8;
    for(let y=mouth.low;y<=mouth.high;y+=.7)path(c,[goal(0,y,bar),goal(2,y,bar*.72),goal(2,y,0)],undefined,'#e1ece796');
    for(let z=0;z<=bar*.72;z+=4)path(c,[goal(2,mouth.low,z),goal(2,mouth.high,z)],undefined,'#d6ded6a0');
    c.lineWidth=2.5;path(c,[goal(0,mouth.low,0),goal(0,mouth.low,bar),goal(0,mouth.high,bar),goal(0,mouth.high,0)],undefined,'#f3f4de');
  }
  return canvas;
}
function tint(hex:number,factor:number){
  const channels=[(hex>>16)&255,(hex>>8)&255,hex&255];
  return 'rgb('+channels.map(v=>Math.min(255,Math.round(v*factor))).join(',')+')';
}

// Pose a small articulated figure in local 3D space, then project it onto a low-resolution sprite.
export function makeSprite(player:Pick<Footballer,"side"|"profile"|"number"|"keeper"|"cheering"|"dive">,kit:number,angle:number,phase:number,kicking:boolean,running:boolean){
  const canvas=surface(48,56),c=canvas.getContext('2d')!;
  c.lineCap='round';c.lineJoin='round';
  const sine=Math.sin(angle),cosine=Math.cos(angle);
  const swing=running?Math.sin(phase):0;
  const [skin,hair,cut]=appearances[player.profile.name];
  const shorts=player.side===0?0x263447:0xe2e5d9;
  const rise=running?Math.abs(swing)*1.25:0;
  function point(forward:number,across:number,z:number):Point{
    return {x:24+forward*cosine-across*sine,y:51+(forward*sine+across*cosine)*.42-z};
  }
  function limb(a:Point,b:Point,r:number,color:number){
    c.lineWidth=r+1.3;path(c,[a,b],undefined,tint(color,.6));c.lineWidth=r;path(c,[a,b],undefined,tint(color,.9));
    c.lineWidth=Math.max(1,r*.4);path(c,[{x:a.x-1,y:a.y-1},{x:b.x-1,y:b.y-1}],undefined,tint(color,1.12));
  }
  const sides=cosine>0?[-1,1]:[1,-1];
  function leg(s:number){
    const stride=kicking?(s===1?1.65:-.45):s*swing;
    const knee=point(stride*5+1,s*2.4,11+rise+Math.max(0,stride)*3);
    const ankle=point(stride*7-(stride<0?3:0),s*2.6,3+Math.max(0,-stride)*4+(kicking&&s===1?7:0));
    const hip=point(0,s*2.4,19+rise);
    limb(hip,knee,4.2,skin);limb(hip,point(stride*3,s*2.5,15+rise),5.5,shorts);
    limb(knee,ankle,3.4,kit);limb(ankle,point(stride*7+2.6,s*2.7,ankle.y<43?8:2),3,0x25292c);
  }
  function arm(s:number){
    const shoulder=point(.8,s*4.5,32+rise),elbow=point(-2-s*swing*3,s*5.5,26+rise);
    const hand=point(1-s*swing*5,s*6,22+rise+Math.abs(swing)*2);
    if(player.cheering || player.dive>0){
      const reach=player.cheering?point(1,s*8,44+rise):point(3,s*6,43+rise);
      const lifted=point(1,s*7,37+rise);
      limb(shoulder,lifted,4,kit);limb(lifted,reach,3,skin);
      if(player.keeper)oval(c,reach.x,reach.y,2.8,2.2,'#e8ebdc');
      return;
    }
    limb(elbow,hand,2.7,skin);limb(shoulder,elbow,3.9,kit);
  }
  leg(sides[0]);leg(sides[1]);arm(sides[0]);
  const torso=point(.6,0,28+rise);
  const cloth=c.createLinearGradient(torso.x-6,0,torso.x+6,0);
  cloth.addColorStop(0,tint(kit,.68));cloth.addColorStop(.32,tint(kit,1.12));cloth.addColorStop(.62,tint(kit,1));cloth.addColorStop(1,tint(kit,.64));
  c.fillStyle=cloth;c.beginPath();c.moveTo(torso.x-5,torso.y-5);c.quadraticCurveTo(torso.x,torso.y-8,torso.x+5,torso.y-5);c.lineTo(torso.x+4,torso.y+8);c.lineTo(torso.x-4.5,torso.y+8);c.closePath();c.fill();
  if(!player.keeper){
    c.fillStyle=kit===0xc52a38||kit===0x2456bc?'#172027':'#657594';c.globalAlpha=.68;
    c.fillRect(torso.x-3,torso.y-4,1,11);c.fillRect(torso.x+2,torso.y-4,1,11);c.globalAlpha=1;
  }
  if(sine<-.25){c.fillStyle=kit>0xdddd00?'#263342':'#fff2df';c.font='bold 7px monospace';c.textAlign='center';c.fillText(String(player.number),torso.x,torso.y+2)}
  else{c.fillStyle='#f2e6c9';c.fillRect(torso.x+1,torso.y-3,2,2)}
  arm(sides[1]);
  const face=point(1.5,0,38+rise);oval(c,face.x,face.y+1,3.8,4.7,tint(skin,.85));oval(c,face.x-.6,face.y,3.2,3.9,tint(skin,1.12));
  const hx=face.x-cosine*.7,hy=face.y-2,colour=tint(hair,1);
  oval(c,hx,hy,3.8,cut==='buzz'?1.25:2.2,colour);
  if(cut==='swept'||cut==='locks'||cut==='braids'){
    const back=hx-cosine*2.4;
    oval(c,back,hy+2.1,2,cut==='locks'?5:3.3,colour);
    if(cut==='swept')oval(c,hx-.7,hy-.5,3.1,1.1,tint(hair,1.25));
    else for(const offset of [-2,0,2]){
      c.fillStyle=tint(hair,offset===0?1.4:1);
      c.fillRect(back+offset,hy+2,1.4,cut==='locks'?6:3.5);
    }
  }else if(cut==='curls'){
    for(const offset of [-2.5,0,2.3])oval(c,hx+offset,hy-1.6,1.7,1.6,tint(hair,1+offset*.045));
  }else if(cut==='part'||cut==='fade'){
    oval(c,hx+cosine,hy-1.1,cut==='part'?3:2.6,1.4,tint(hair,1.18));
  }
  if(sine>-.6){c.fillStyle=tint(skin,1.15);c.fillRect(face.x+cosine*2.8,face.y+.6,1.5,1.5)}
  return canvas;
}
export class Broadcast {
  ground=makeGround();
  private groundKey='';
  loadGround(home:number,away:number){
    const key=home+'/'+away;
    if(this.groundKey!==key){this.ground=makeGround(home,away);this.groundKey=key}
    return this.ground;
  }
  sprites=new Map<string,HTMLCanvasElement>();
  centre=width/2;
  cameraY=height/2;
  substitution(ctx:CanvasRenderingContext2D,outgoing:Footballer,incoming:Footballer,colours:number[],time:number){
    const line=pitch(50,field.top);
    const zoom=2.6;
    ctx.save();ctx.imageSmoothingEnabled=false;
    const w=ctx.canvas.width;
    ctx.drawImage(this.ground,line.x-w/2/zoom,line.y-270/zoom,w/zoom,584/zoom,0,0,w,584);
    const fit=Math.min(1,w/1000);
    ctx.translate((w-1000*fit)/2,270*(1-fit));ctx.scale(fit,fit);
    // The far touchline is at screen y=270. The replacement waits behind it until the exit completes.
    const off=Math.min(1,time/1.7),on=Math.min(1,Math.max(0,(time-1.85)/1.65));
    const walk=(p:Footballer,x:number,y:number,angle:number,moving:boolean)=>{
      const frame=moving?Math.floor(time*9)%8:0,kit=p.keeper?(p.side===0?0xe5a72f:0x46c9b9):colours[p.side];
      const key=['sub',p.profile.name,kit,p.side,p.number,angle,frame,moving].join('/');
      let sprite=this.sprites.get(key);
      if(!sprite){sprite=makeSprite(p,kit,angle,frame*Math.PI/4,false,moving);this.sprites.set(key,sprite)}
      oval(ctx,x+5,y,19,6,'#192e2280');ctx.drawImage(sprite,x-48,y-102,96,112);
    };
    walk(incoming,540+on*53,243+on*133,on>0?Math.PI/3:-Math.PI/2,on>0&&on<1);
    walk(outgoing,400+off*80,367-off*131,-Math.PI/3,off<1);
    ctx.fillStyle='#101b18f2';ctx.fillRect(48,431,904,121);
    ctx.fillStyle='#c6dbce';ctx.font='bold 15px system-ui';ctx.fillText('SUBSTITUTION',70,459);
    for(const [i,p] of [outgoing,incoming].entries()){
      const x=70+i*447;ctx.fillStyle=i?'#adff78':'#ffad9f';ctx.font='bold 18px system-ui';ctx.fillText(i?'ON':'OFF',x,488);
      ctx.fillStyle='#ffffff';ctx.font='bold 23px system-ui';ctx.fillText('#'+p.number+'  '+p.profile.name,x,525,420);
    }
    ctx.restore();
  }
  render(ctx:CanvasRenderingContext2D,players:Footballer[],ball:Point & {z:number},owner:Footballer|null,selected:Footballer,colors:number[],charge:number,dt:number,marker:Point|null=null,guest?:Footballer,guestCharge=0){
    const focus=pitch(ball.x,ball.y);
    const view=ctx.canvas.width,half=view/2;
    const target=Math.max(half,Math.min(width-half,focus.x));
    this.centre+=(target-this.centre)*(1-Math.exp(-6*dt));
    const left=Math.round(Math.max(0,Math.min(width-view,this.centre-half)));
    ctx.save();ctx.translate(half,292);ctx.scale(1.16,1.16);ctx.translate(-half,-292);
    const targetY=Math.max(292,Math.min(height-292,focus.y-55));
    this.cameraY+=(targetY-this.cameraY)*(1-Math.exp(-4*dt));
    const top=Math.round(this.cameraY-292);
    ctx.imageSmoothingEnabled=false;ctx.drawImage(this.ground,left,top,view,584,0,0,view,584);
    ctx.save();ctx.translate(-left,-top);
    if(marker){
      const mark=pitch(marker.x,marker.y);
      ctx.strokeStyle='#f5f3a8';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(mark.x,mark.y,10,4,0,0,Math.PI*2);ctx.stroke();
    }
    const ordered=[...players].sort((a,b)=>a.y-b.y);
    for(const p of ordered){
      const pos=pitch(p.x,p.y),scale=.62+p.y*.0035;
      oval(ctx,pos.x+5,pos.y,10*scale,3.2*scale,'#152b2680');
      if(p===selected||p===guest){ctx.strokeStyle=p===guest?'#54dbff':'#e6ff93';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(pos.x,pos.y,11*scale,3.6*scale,0,0,Math.PI*2);ctx.stroke()}
      const dir=(Math.round(p.heading/(Math.PI/4))+8)%8,frame=p.moving?Math.floor(p.stride)%8:0;
      const kit=p.keeper?(p.side===0?0xe5a72f:0x46c9b9):colors[p.side];
      const key=[p.profile.name,p.side,p.number,kit,dir,frame,+p.moving,+(p.strike>0),+p.cheering,+(p.dive>0)].join('/');
      let sprite=this.sprites.get(key);
      if(!sprite){sprite=makeSprite(p,kit,dir*Math.PI/4,frame*Math.PI/4,p.strike>0,p.moving);this.sprites.set(key,sprite)}
      ctx.save();
      if(p.dive>0){
        const stretch=Math.min(1,(.63-p.dive)*6,p.dive*5);
        ctx.translate(pos.x,pos.y-12*stretch);ctx.rotate(p.diveDir*stretch*1.24);ctx.translate(-pos.x,-pos.y);
      }else if(p.cheering||p.jump>0){
        ctx.translate(0,p.jump>0?-10*Math.sin(p.jump/.38*Math.PI):-4*Math.abs(Math.sin(performance.now()*.009+p.number)));
      }
      if(p.slide>0){ctx.translate(pos.x,pos.y);ctx.rotate(Math.cos(p.heading)*.94);ctx.translate(-pos.x,-pos.y)}
      ctx.drawImage(sprite,Math.round(pos.x-24*scale),Math.round(pos.y-51*scale),48*scale,56*scale);
      ctx.restore();
      if(p===selected||p===guest){
        const power=p===guest?guestCharge:charge;
        const y=pos.y-46*scale;
        path(ctx,[{x:pos.x-4,y:y-5},{x:pos.x+4,y:y-5},{x:pos.x,y}],p===guest?'#54dbff':'#d0ff62');
        if(power>0){ctx.fillStyle='#1c2b27';ctx.fillRect(pos.x-15,y-11,30,4);ctx.fillStyle='#e8fd74';ctx.fillRect(pos.x-14,y-10,28*Math.min(1,power),2)}
      }
    }
    const bx=focus.x,by=focus.y;
    oval(ctx,bx+1.5,by,4+ball.z*.35,1.8,'#19342790');
    ctx.translate(0,-ball.z*14);oval(ctx,bx,by-3,3.8,3.8,'#eaeada');oval(ctx,bx+.9,by-2.4,1.4,1.2,'#444c48');oval(ctx,bx-1.6,by-4.4,.9,.9,'#627068');
    ctx.restore();ctx.restore();
  }
}
