import {uniform,pattern} from './kit-data';
import {paletteFor} from './appearance';
import {mouth,field} from './football';
// All dimensions in this renderer are visual units. Match physics stays in pitch coordinates.
export type Footballer = {
  x:number, y:number, side:number, number:number, profile:{name:string},
  lean?:number, visualHeading?:number, dive:number, diveDir:number, diveHeight?:number, cheering:boolean, jump:number, keeper:boolean, slide:number, heading:number, stride:number, moving:boolean, strike:number
};
type Point = {x:number, y:number};
const width=4000, height=1060;
function surface(w:number,h:number){
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  return canvas;
}
export function pitch(x:number,y:number):Point{
  const depth=y-field.top;
  return {x:width/2+(x-50)*(14.5+depth*.115), y:196+depth*4.6+depth*depth*.035};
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
  // Individual spectators sit on stepped terraces with concrete aisles and railings.
  // Render once per home/away kit combination, so a fuller stadium costs no per-frame work.
  const neutral=['#333b44','#c0c1bd','#6f7779','#222a35','#867c6d'];
  function fan(x:number,y:number,kit:number,scale:number){
    const skin=['#e4bda0','#c19776','#956e50','#674c3b'][Math.floor(random()*4)];
    const shirt=random()<.72?tint(kit,.64+random()*.47):neutral[Math.floor(random()*neutral.length)];
    c.save();c.translate(x,y);c.scale(scale,scale);
    c.fillStyle='#0c131b99';c.fillRect(-3,0,7,10);
    c.fillStyle='#303943';c.fillRect(-3,7,2.5,5);c.fillRect(1,7,2.5,5);
    c.fillStyle=shirt;c.beginPath();c.moveTo(-3.6,1);c.quadraticCurveTo(0,-1,3.6,1);c.lineTo(3,8);c.lineTo(-3,8);c.fill();
    c.strokeStyle=shirt;c.lineWidth=2;c.lineCap='round';
    const raised=random()<.13;
    path(c,[{x:-3,y:2},{x:-5,y:raised?-4:5}],undefined,shirt);
    path(c,[{x:3,y:2},{x:5,y:raised?-4:5}],undefined,shirt);
    oval(c,0,-1.6,2.1,2.6,skin);
    c.fillStyle=random()<.16?'#a58a57':'#292521';c.fillRect(-2,-4,4,1.5);
    if(random()<.13){c.fillStyle='#ddd7c0';c.fillRect(-3.5,1,7,1)}
    c.restore();
  }
  // Every tier follows one continuous rounded perimeter. Project the four
  // quarter turns with the same depth and pitch width as the straight runs.
  const sides=4;
  function ring(segment:number,t:number,r:number){
    const right=segment===1||segment===2;
    const sign=right?1:-1;
    const depth=segment===0?0:segment===2?80:80*(right?t:1-t);
    const breadth=14.5+depth*.115;
    const edge=pitch(50,field.top+depth);
    const nx=[0,1,0,-1][segment],ny=[-1,0,1,0][segment];
    const along=segment===0?2*t-1:segment===2?1-2*t:sign;
    const surround=62+r*13;
    const rise=r*1.7;
    const flare=segment===0?1.55:segment===2?.72:0;
    return {x:edge.x+(64*breadth+ny*flare*(30+r*8.7))*along+surround*nx,
      y:edge.y+(30+r*8.7)*ny-rise};
  }
  function place(segment:number,t:number,r:number){
    if(t<=1)return ring(segment,t,r);
    const base=ring(segment,1,r),a=(segment-1)*Math.PI/2,b=a+(t-1)*Math.PI/2;
    const shear=[1.55,.72,-.72,-1.55][segment];
    return {x:base.x+(62+r*13)*(Math.cos(b)-Math.cos(a))+shear*(30+r*8.7)*(Math.sin(b)-Math.sin(a)),
      y:base.y+(30+r*8.7)*(Math.sin(b)-Math.sin(a))};
  }
  function outline(r:number){
    const pts:Point[]=[];
    for(let s=0;s<sides;s++)for(let i=0;i<80;i++)pts.push(place(s,i/40,r));
    pts.push(pts[0]);return pts;
  }
  const border=outline(0);
  c.beginPath();c.rect(0,0,width,height);c.moveTo(border[0].x,border[0].y);
  for(const pt of border)c.lineTo(pt.x,pt.y);
  c.fillStyle='#101823';c.fill('evenodd');
  function ribbon(a:number,b:number,face:string,edge:string){
    const inner=outline(a),outer=outline(b);
    path(c,[...inner,...outer.reverse()],face);
    c.lineWidth=1.3;path(c,inner,undefined,edge);
  }
  ribbon(-.95,0,'#27343d','#c1d2d4');
  // Draw the stepped concrete, then spectators by depth. Aisles widen
  // around corners and line up across decks.
  const people:{x:number,y:number,kit:number,size:number}[]=[];
  for(let level=0;level<3;level++){
    const start=[0,10,22][level],rows=[8,10,12][level];
    for(let i=0;i<rows;i++){
      const r=start+i;
      ribbon(r,r+1,i%2?'#263543':'#303f4a','#4a5862');
      for(let s=0;s<sides;s++)for(const curve of [false,true]){
        const blocks=curve?2:[9,4,13,4][s];
        const count=curve?Math.round((70+r*16)/10):[225,76,299,76][s];
        const places=Math.max(4,Math.round(count/blocks));
        for(let j=0;j<places*blocks;j++){
          const t=Number(curve)+(j+.35+.3*(i%2))/(places*blocks);
          const pt=place(s,t,r+.5);
          if(pt.x<0||pt.x>width||pt.y<0||pt.y>height)continue;
          if(j%places<2){
            c.fillStyle='#87929b';c.fillRect(pt.x-4,pt.y,8,2);continue;
          }
          const kit=(curve?s===0||s===1:s===1)?away:home;
          const size=.67+pt.y/3000-level*.045;
          c.fillStyle=tint(kit,.48);c.fillRect(pt.x-3,pt.y-3,6,6);
          if(random()>.045)people.push({...pt,size,kit});
        }
      }
    }
  }
  people.sort((a,b)=>a.y-b.y);
  for(const p of people)fan(p.x,p.y-3*p.size,p.kit,p.size);
  for(const r of [8,20,34]){
    ribbon(r,r+2,'#101a25','#aab9ca');
    ribbon(r+.35,r+.56,'#6fdac4','#4db4ab');
    for(let s=0;s<sides;s++){
      const blocks=[9,4,13,4][s];
      for(let j=0;j<blocks;j++){
        const pos=place(s,(j+.04)/blocks,r+1);
        c.fillStyle='#060e17';c.fillRect(pos.x-12,pos.y-9,24,17);
        c.fillStyle='#b0c4c8';c.fillRect(pos.x-13,pos.y-10,26,2);
        c.fillStyle='#76f2c7';c.fillRect(pos.x-4,pos.y-7,8,2);
      }
    }
  }
  ribbon(36,41,'#243342','#536977');
  ribbon(40,41,'#192331','#8099a2');
  for(const s of [1,3]){
    for(let j=0;j<35;j++){
      const p=place(s,(j+.5)/35,37);
      oval(c,p.x,p.y,12,9,'#c4ecff27');
      for(const offset of [-4,0,4]){
        c.fillStyle='#eafaff';c.fillRect(p.x+offset-1,p.y-1,3,3);
      }
    }
  }
  for(const s of [0,2]){
    const panels=s===0?14:22;
    for(let j=0;j<panels;j++){
      const p=place(s,(j+.5)/panels,0);
      const half=Math.abs(place(s,1,0).x-place(s,0,0).x)/(2*panels);
      c.fillStyle=j%2?'#152235':tint(home,.84);c.fillRect(p.x-half,p.y-7,half*2-1,14);
      c.fillStyle='#f2f5ef';c.font='italic bold 11px Arial';c.fillText('FIFA27',p.x-22,p.y+4);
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
export function makeSprite(player:Pick<Footballer,"side"|"profile"|"number"|"keeper"|"cheering"|"dive">,kit:number,angle:number,phase:number,kicking:boolean,running:boolean,pose=-1,poseTime=0,lean=0,kickPhase=kicking?1:0,sliding=0,cradle=false){
  const canvas=surface(48,56),c=canvas.getContext('2d')!;
  c.lineCap='round';c.lineJoin='round';
  const sine=Math.sin(angle),cosine=Math.cos(angle);
  const swing=running?Math.sin(phase):0;
  const [skin,hair,cut]=paletteFor(player.profile.name);
  const strip=uniform(player.profile,kit,player.keeper),shorts=strip.shorts;
  const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)};
  const sway=running?Math.cos(phase):0;
  const open=smooth((poseTime-.06)/.54);
  const kneel=pose===1?smooth(poseTime/.38):0;
  const landing=pose===0?smooth((poseTime-.69)/.18):0;
  const compress=pose===0?Math.exp(-(((poseTime-.9)/.14)**2))*4:0;
  const breathing=pose>=0?Math.sin(4*poseTime)*.6:0;
  const wave=pose===6?open*Math.sin(5*poseTime):0;
  const robot=pose===7?open*Math.tanh(6*Math.sin(6*poseTime)):0;
  lean+=wave*.9+robot*.38;
  const rise=-(pose===6?open*5+wave*1.8:0)-kneel*9-compress+(running?Math.abs(sway)*1.35:0);
  const torsion=swing*1.25+kickPhase*1.1;
  // Project the spine and pelvis separately so shoulders counter-rotate with the hips.
  function point(forward:number,across:number,z:number):Point{
    const spine=smooth((z-rise-17)/17);
    const leanForward=(running?2.5:0)-kneel*3.5+kickPhase*1.6;
    forward+=spine*(leanForward-across*torsion*.27);
    across+=spine*lean*4;
    z+=spine*(breathing-across*lean*.18);
    // Drop the hips and brace the arms behind the extended leading leg.
    if(sliding){
      const low=Math.max(0,19-z),high=Math.max(0,z-19);
      const lead=across>0;
      forward+=(low*(lead?1:.52)-high*.7-3)*sliding;
      z+=sliding*(5+high*.65-low*(lead?.17:.09)-z+
        (!lead&&low>5&&low<13?7:0));
    }
    return {x:24+forward*cosine-across*sine,y:51+(forward*sine+across*cosine)*.42-z};
  }
  const mix=(a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  function limb(a:Point,b:Point,r:number,color:number){
    c.lineWidth=r+1.1;path(c,[a,b],undefined,tint(color,.58));c.lineWidth=r;path(c,[a,b],undefined,tint(color,.97));
    c.lineWidth=Math.max(.75,r*.35);path(c,[{x:a.x-.7,y:a.y-.4},{x:b.x-.7,y:b.y-.4}],undefined,tint(color,1.15));
  }
  const sides=cosine>0?[-1,1]:[1,-1];
  function leg(s:number){
    const stride=kicking?(s===1?1.65*kickPhase:-.38):s*swing;
    const recovery=Math.max(0,-s*sway);
    const spread=(pose===6?open*5:0)+2.6+landing*3+(s*lean>0?Math.abs(lean)*2:0);
    const hip=point(s*torsion*.78,s*2.35,19+rise);
    const knee=point(stride*4+1+recovery*3,s*spread,11+rise+Math.max(0,stride)*2);
    const kneeFinal=mix(knee,point(3,s*3,2),kneel);
    const heelLift=running?recovery*(3+Math.max(0,-stride)*4):0;
    const footZ=2.6+heelLift+(kicking&&s===1?7*kickPhase:0);
    const footX=stride*7-recovery*2;
    const ankle=mix(point(footX,s*spread,footZ),point(-5,s*3,2),kneel);
    const toe=mix(point(footX+2.9,s*spread,Math.max(1.4,footZ-1.2-recovery*1.6)),point(-7,s*3,1.5),kneel);
    limb(hip,kneeFinal,3.65,skin);limb(hip,mix(hip,kneeFinal,.55),5,shorts);
    limb(kneeFinal,ankle,3,strip.socks);limb(mix(kneeFinal,ankle,.15),mix(kneeFinal,ankle,.22),3.25,strip.accent);
    limb(ankle,toe,2.65,0x222935);
  }
  function arm(s:number){
    const shoulder=point(.45,s*4.6,32+rise);
    const balance=lean*s>0?Math.abs(lean)*4:0;
    let elbow=point(-2-s*swing*3,s*(5.4+balance),26+rise+balance);
    let hand=point(1-s*swing*5,s*(6+balance*1.5),22+rise+Math.abs(swing)*3+balance);
    if(pose>=0){
      let targetElbow:Point,targetHand:Point;
      const pulse=Math.sin(poseTime*4+s*.2);
      if(pose===0){
        targetElbow=point(0,s*8,38-12*landing+rise);
        targetHand=point(0,s*(7+6*landing),45-25*landing+rise+pulse);
      }else if(pose===1){
        targetElbow=point(-2,s*9,32+rise);targetHand=point(-2,s*14,36+rise+2*pulse);
      }else if(pose===2){
        targetElbow=point(0,s*6,39);targetHand=point(0,s*6,46+pulse*.5);
      }else if(pose===3){
        targetElbow=point(0,s*10,32+pulse);targetHand=point(0,s*17,32+1.5*pulse);
      }else if(pose===6){
        targetElbow=point(0,s*10,31+rise+wave*s*4);
        targetHand=point(1,s*16,30+rise+wave*s*8);
      }else if(pose===7){
        targetElbow=point(0,s*10,31+2*s*robot);
        targetHand=point(1,s*10,31+10*s*robot);
      }else if(pose===4){
        const pump=s===1?Math.sin(poseTime*9):0;
        targetElbow=point(0,s*8,31+4*pump);targetHand=point(1,s*5,37+6*pump);
      }else{
        targetElbow=point(3,s*7,27);targetHand=point(4,s*1.4,32+pulse*.4);
      }
      const lift=pose===0?smooth(poseTime/.24):open;
      elbow=mix(elbow,targetElbow,lift);hand=mix(hand,targetHand,lift);
    }else if(player.cheering||player.dive>0){
      elbow=point(1,s*7,37);hand=point(2,s*7,44+Math.sin(phase+s)*1.4);
    }
    if(sliding){
      elbow=mix(elbow,point(-5,s*8,25),sliding);
      hand=mix(hand,point(-10,s*9,19),sliding);
    }
    if(cradle){
      elbow=point(1,s*7,22);
      hand=point(5,s*3,24);
    }
    const wrist=mix(elbow,hand,.82);
    limb(shoulder,elbow,3.2,skin);limb(shoulder,mix(shoulder,elbow,.63),4,strip.sleeves);
    limb(mix(shoulder,elbow,.53),mix(shoulder,elbow,.61),3.45,strip.accent);
    limb(elbow,wrist,2.45,skin);limb(wrist,hand,2.6,skin);
    if(player.keeper)oval(c,hand.x,hand.y,2.4,1.9,'#e8ebdc');
    if(pose===2&&open>.8)limb(hand,{x:hand.x,y:hand.y-2.6},1,skin);
    if(pose===5&&open>.85){
      const top={x:hand.x+s*1.6,y:hand.y-1.9};
      limb(hand,top,1.1,skin);limb(top,{x:24,y:hand.y-.7},1,skin);
      limb(hand,{x:24,y:hand.y+2.3},1,skin);
    }
  }
  leg(sides[0]);leg(sides[1]);arm(sides[0]);
  const torso=point(.6,0,28+rise),waist=point(0,0,20+rise),neck=point(.8,0,35+rise);
  limb(waist,point(.35,0,28+rise),8,kit);
  limb(torso,neck,3.6,skin);
  c.save();c.translate(torso.x,torso.y);c.rotate(Math.atan2(neck.x-waist.x,waist.y-neck.y));c.translate(-torso.x,-torso.y);
  const cloth=c.createLinearGradient(torso.x-6,0,torso.x+6,0);
  cloth.addColorStop(0,tint(kit,.68));cloth.addColorStop(.32,tint(kit,1.12));cloth.addColorStop(.62,tint(kit,1));cloth.addColorStop(1,tint(kit,.64));
  c.fillStyle=cloth;c.beginPath();c.moveTo(torso.x-5,torso.y-5);c.quadraticCurveTo(torso.x,torso.y-8,torso.x+5,torso.y-5);c.lineTo(torso.x+4,torso.y+8);c.lineTo(torso.x-4.5,torso.y+8);c.closePath();c.fill();
  c.save();c.clip();c.translate(torso.x,torso.y);pattern(c,strip);c.restore();
  c.fillStyle=tint(strip.accent,1);c.fillRect(torso.x-1.8,torso.y-6,3.6,1.2);
  if(sine<-.25){
    c.font='bold 7px monospace';c.textAlign='center';c.lineWidth=1.1;
    c.strokeStyle=tint(kit,.68);c.fillStyle=tint(strip.ink,1);
    c.strokeText(String(player.number),torso.x,torso.y+3);c.fillText(String(player.number),torso.x,torso.y+3);
  }else{
    c.fillStyle=tint(strip.ink,1);c.fillRect(torso.x+1.6,torso.y-3,1.9,2.2);
    c.fillRect(torso.x-3.2,torso.y-2.6,1.8,.8);
    c.fillStyle=tint(strip.accent,1);c.fillRect(torso.x+2,torso.y-2.6,.9,1.2);
  }
  c.restore();arm(sides[1]);
  const face=point(1.5,0,38+rise);oval(c,face.x,face.y+1,3.8,4.7,tint(skin,.85));oval(c,face.x-.6,face.y,3.2,3.9,tint(skin,1.12));
  const hx=face.x-cosine*.7,hy=face.y-2,colour=tint(hair,1);
  if(cut!=='bald')oval(c,hx,hy,3.8,cut==='buzz'?1.25:2.2,colour);
  if(cut==='bun'){
    oval(c,hx-cosine*1.5,hy-1,3.7,2,colour);
    oval(c,hx-cosine*4,hy-2.5,2.2,2,colour);
    c.fillStyle=tint(hair,1.32);c.fillRect(hx-cosine*4-1,hy-3.8,2,.75);
  }else if(cut==='high'){
    oval(c,hx,hy-1.8,4.6,3.2,colour);
    for(let i=-3;i<=3;i+=1.5)oval(c,hx+i,hy-3.7+Math.abs(i)*.32,1.55,1.4,colour);
  }else if(cut==='part'){
    oval(c,hx+1.1,hy-1,3.25,1.65,colour);
    c.fillStyle=tint(skin,.72);c.fillRect(hx-1.6,hy-2.8,.75,2.2);
  }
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
  }else if(cut==='fade'){
    oval(c,hx+cosine,hy-1.1,2.6,1.4,tint(hair,1.18));
  }
  if(sine>-.6){c.fillStyle=tint(skin,1.15);c.fillRect(face.x+cosine*2.8,face.y+.6,1.5,1.5)}
  if(sine>-.15){
    const fx=face.x+cosine*1.8;
    c.fillStyle='#30221e';
    for(const side of [-1,1]){
      if(Math.abs(cosine)>.78&&side*cosine<0)continue;
      c.fillRect(fx+side*1.35-.45,face.y+.6,.95,1);
    }
    if(sine>.45){
      c.fillStyle=pose>=0||player.cheering?'#fff3dc':tint(skin,.66);
      c.fillRect(fx-1,face.y+2.8,2,pose>=0?.85:.55);
    }
  }
  return canvas;
}
export function frameCamera(focus:Point,view:number,zoom:number,corner:boolean){
  const half=Math.min(width/2,view/(2*zoom)),vertical=292/zoom;
  const inset=corner?Math.sign(width/2-focus.x)*Math.min(245,half*.56):0;
  const lift=corner?(focus.y>height/2?-124:133):-55;
  return {x:Math.max(half,Math.min(width-half,focus.x+inset)),
    y:Math.max(vertical,Math.min(height-vertical,focus.y+lift))};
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
  celebrate(ctx:CanvasRenderingContext2D,hero:Footballer,mates:Footballer[],colours:number[],pose:number,time:number){
    const w=ctx.canvas.width,h=584,push=1-Math.exp(-time*1.3),zoom=2.45+.51*push,focus=pitch(hero.x,hero.y);
    const sx=Math.max(0,Math.min(width-w/zoom,focus.x-w/(2*zoom)+14*(1-push)));
    const sy=Math.max(0,Math.min(height-h/zoom,focus.y-h*.68/zoom));
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.drawImage(this.ground,sx,sy,w/zoom,h/zoom,0,0,w,h);
    const shade=ctx.createLinearGradient(0,0,0,h);shade.addColorStop(0,'#08152266');shade.addColorStop(.55,'#08152200');shade.addColorStop(1,'#081522aa');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    const cx=w/2,cy=h*.71,scale=Math.min(4.05+.65*push,w/180);
    for(const [i,p] of mates.entries()){
      const delay=i*.26,t=Math.max(0,time-delay),walk=1-(1-Math.min(1,t/1.5))**2;
      const x=cx+[-126,144,-209][i]*(1.95-walk*.95),y=cy-22-i*13-6*walk*Math.abs(Math.sin(5*t+i));
      const sprite=makeSprite({...p,cheering:t>1.22},colours[p.side],Math.PI/2+(x<cx?-.42:.42),t*10,false,t<1.22,t>1.22?[4,3,2][i]:-1,t-1.22);
      oval(ctx,x+4,y,8*scale,2.2*scale,'#10251c55');
      ctx.drawImage(sprite,x-24*scale*.73,y-51*scale*.73,48*scale*.73,56*scale*.73);
    }
    const jump=pose===0&&time<.85?Math.sin(time/.85*Math.PI)*65:0;
    const slide=pose===6?24*Math.sin(time*2.8):pose===1?40-100*(1-Math.min(1,time/1.35))**3:0;
    const turn=pose===0&&time<.85?Math.PI/2+Math.PI*2*time/.85:pose===1?.87:Math.PI/2+Math.sin(time*2)*.1;
    const sprite=makeSprite({...hero,cheering:false},colours[hero.side],turn,0,false,false,pose,time);
    oval(ctx,cx+slide,cy,23*scale/2,7*scale/2,'#10251c77');
    if(pose===6){
      ctx.save();ctx.translate(cx+slide,cy+3);ctx.rotate(.085*Math.sin(5*time));
      oval(ctx,0,0,17*scale,2.7*scale,'#137886');
      oval(ctx,0,-3,17*scale,2.4*scale,'#e3fff6');
      oval(ctx,0,-3,15*scale,.8*scale,'#20c8bc');ctx.restore();
    }
    ctx.drawImage(sprite,cx+slide-24*scale,cy-51*scale-jump,48*scale,56*scale);
    if(pose===1&&time<1.4){
      for(let i=0;i<24;i++){
        const age=(time*2.2+i*.13)%1;
        ctx.fillStyle=i%2?'#88b64d':'#416433';
        ctx.fillRect(cx+slide-age*(30+i*3),cy-10-35*Math.sin(age*Math.PI)*(i%5)/5,4,2);
      }
    }
    // The match HUD already shows the scorer, number and minute.
    const tail=Math.min(1,Math.max(0,(time-3.12)/.28));
    if(tail){ctx.fillStyle='rgba(8,16,19,'+tail+')';ctx.fillRect(0,0,w,h)}
    ctx.restore();
  }
  render(ctx:CanvasRenderingContext2D,players:Footballer[],ball:Point & {z:number},owner:Footballer|null,selected:Footballer,colors:number[],charge:number,dt:number,marker:Point|null=null,guest?:Footballer,guestCharge=0,next:Footballer|null=null,guestNext:Footballer|null=null,tracking:Point=ball,corner=false,holding=false){
    const focus=pitch(tracking.x,tracking.y);
    const view=ctx.canvas.width,half=view/2;
    const zoom=corner?.91:1.16;
    const bounds=frameCamera(focus,view,zoom,corner);
    const follow=corner?1:1-Math.exp(-6*dt);
    this.centre+=(bounds.x-this.centre)*follow;
    this.cameraY+=(bounds.y-this.cameraY)*follow;
    const left=Math.round(this.centre-half),top=Math.round(this.cameraY-292);
    ctx.save();ctx.translate(half,292);ctx.scale(zoom,zoom);ctx.translate(-half,-292);
    ctx.save();ctx.translate(-left,-top);
    ctx.imageSmoothingEnabled=false;ctx.drawImage(this.ground,0,0);
    if(marker){
      const mark=pitch(marker.x,marker.y);
      ctx.strokeStyle='#f5f3a8';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(mark.x,mark.y,10,4,0,0,Math.PI*2);ctx.stroke();
    }
    const ordered=[...players].sort((a,b)=>a.y-b.y);
    for(const p of ordered){
      const pos=pitch(p.x,p.y),scale=.62+p.y*.0035;
      oval(ctx,pos.x+5,pos.y,10*scale,3.2*scale,'#152b2680');
      if(p===selected||p===guest){ctx.strokeStyle=p===guest?'#54dbff':'#e6ff93';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(pos.x,pos.y,11*scale,3.6*scale,0,0,Math.PI*2);ctx.stroke()}
      const prev=p.visualHeading??p.heading;
      const delta=Math.atan2(Math.sin(p.heading-prev),Math.cos(p.heading-prev));
      p.visualHeading=prev+delta*(1-Math.exp(-24*dt));
      const slideFrame=Math.round(6*Math.max(0,Math.min(1,(.42-p.slide)/.09,p.slide/.11)));
      const dir=(Math.round((p.slide>0?p.heading:p.visualHeading)*8/Math.PI)%16+16)%16;
      const frame=p.moving?Math.floor(p.stride*2)%16:0;
      const lean=Math.round((p.lean??0)*2)/2;
      const strike=p.strike>0?Math.ceil(p.strike*20):0;
      const kit=p.keeper?(p.side===0?0xe5a72f:0x46c9b9):colors[p.side];
      const armsUp=p.cheering||(p.keeper&&p.jump>0);
      const key=[p.profile.name,p.side,p.number,kit,dir,frame,slideFrame,+(holding&&p===owner),+p.moving,strike,lean,+armsUp,+(p.dive>0)].join('/');
      let sprite=this.sprites.get(key);
      if(!sprite){
        const follow=[0,.15,.48,.84,1,.66,.34][strike]??0;
        sprite=makeSprite(armsUp?{...p,cheering:true}:p,kit,dir*Math.PI/8,frame*Math.PI/8,strike>0&&!slideFrame,p.moving&&!slideFrame,-1,0,slideFrame?0:lean,slideFrame?0:follow,slideFrame/6,holding&&p===owner);
        if(this.sprites.size>=2048)this.sprites.delete(this.sprites.keys().next().value!);
        this.sprites.set(key,sprite);
      }
      ctx.save();
      if(p.dive>0){
        const stretch=Math.min(1,(.63-p.dive)*6,p.dive*5);
        ctx.translate(pos.x,pos.y-(12+Math.max(0,(p.diveHeight??.75)-.75)*14)*stretch);ctx.rotate(p.diveDir*stretch*1.24);ctx.translate(-pos.x,-pos.y);
      }else if(p.cheering||p.jump>0){
        ctx.translate(0,p.jump>0?-10*Math.sin(p.jump/.38*Math.PI):-4*Math.abs(Math.sin(performance.now()*.009+p.number)));
      }
      if(slideFrame){
        for(let i=1;i<=6;i++){
          const trail=pitch(p.x-Math.cos(p.heading)*i*.24,p.y-Math.sin(p.heading)*i*.24);
          oval(ctx,trail.x,trail.y+Math.sin(i*7)*2,2,1,i%2?'#bed37c':'#294f26');
        }
      }
      ctx.drawImage(sprite,Math.round(pos.x-24*scale),Math.round(pos.y-51*scale),48*scale,56*scale);
      ctx.restore();
      if((p===next||p===guestNext)&&p!==selected&&p!==guest){
        const y=pos.y-48*scale;
        ctx.strokeStyle=p===guestNext?'#54dbff':'#edf7ee';ctx.lineWidth=1.8;
        ctx.strokeRect(pos.x-4.5,y-8,9,9);
      }
      if(p===selected||p===guest){
        const power=p===guest?guestCharge:charge;
        const y=pos.y-46*scale;
        path(ctx,[{x:pos.x-4,y:y-5},{x:pos.x+4,y:y-5},{x:pos.x,y}],p===guest?'#54dbff':'#d0ff62');
        if(power>0){ctx.fillStyle='#1c2b27';ctx.fillRect(pos.x-15,y-11,30,4);ctx.fillStyle='#e8fd74';ctx.fillRect(pos.x-14,y-10,28*Math.min(1,power),2)}
      }
    }
    if(holding&&owner){
      const pos=pitch(owner.x,owner.y),scale=.62+owner.y*.0035;
      const x=pos.x+Math.cos(owner.heading)*4*scale,y=pos.y-24*scale;
      for(const sign of [-1,1]){
        oval(ctx,x+sign*3.5,y,2,2.4,'#f1f4e9');
      }
      oval(ctx,x,y,3.9,3.9,'#faf9ef');oval(ctx,x+1,y-1,1.6,1.5,'#253242');
      ctx.restore();ctx.restore();return;
    }
    const ballPoint=pitch(ball.x,ball.y),bx=ballPoint.x,by=ballPoint.y;
    oval(ctx,bx+1.5,by,4+ball.z*.35,1.8,'#19342790');
    ctx.translate(0,-ball.z*14);oval(ctx,bx,by-3,3.8,3.8,'#eaeada');oval(ctx,bx+.9,by-2.4,1.4,1.2,'#444c48');oval(ctx,bx-1.6,by-4.4,.9,.9,'#627068');
    ctx.restore();ctx.restore();
  }
}
