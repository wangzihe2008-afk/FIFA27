import Phaser from 'phaser';

type Player = { x:number, y:number, bx:number, by:number, side:number, number:number };
const clubs = [
  {name:'Capital City', kits:[0xe22b49,0xf4ead2]},
  {name:'Harbour Rovers', kits:[0x3988ed,0xf8ae32]},
  {name:'Union Athletic', kits:[0x673fc6,0xf4e850]},
  {name:'North End', kits:[0xeeeeee,0x152033]}
];
const el = <T extends HTMLElement>(id:string) => document.getElementById(id) as T;
const menus = ['home','away'].map(id=>el<HTMLSelectElement>(id));
menus.forEach(menu=>clubs.forEach((club,i)=>menu.add(new Option(club.name,String(i)))));
menus[1].selectedIndex=1;
const hud=el('hud'), back=el<HTMLButtonElement>('back'), setup=el<HTMLFormElement>('setup');
function previewKits(){
    ['hk','ak'].forEach((id,i)=>{
      const club=clubs[menus[i].selectedIndex];
      const kit=club.kits[el<HTMLSelectElement>(id).selectedIndex];
      el(i===0?'homeShirt':'awayShirt').style.setProperty('--kit','#'+kit.toString(16).padStart(6,'0'));
    });
}
setup.addEventListener('change',previewKits);
previewKits();
const lineup=[[4,32],[22,9],[18,24],[18,40],[22,55],[42,12],[38,31],[42,50],[65,10],[56,32],[65,54]];
const clamp=Phaser.Math.Clamp;
const distance=(a:{x:number,y:number},b:{x:number,y:number})=>Math.hypot(a.x-b.x,a.y-b.y);

class Match extends Phaser.Scene {
  players:Player[]=[]; ball={x:50,y:32,vx:0,vy:0}; owner:Player|null=null;
  selected!:Player; facing={x:1,y:0}; keys=new Set<string>(); gfx!:Phaser.GameObjects.Graphics;
  timePlayed=0; half=1; goals=[0,0]; active=false; charge=0; lock=0; aiTime=0;
  colors=[0,0]; names=['','']; prevButtons:boolean[]=[]; ready=false; lastKicker:Player|null=null;
  create(){
    this.gfx=this.add.graphics();
    this.input.keyboard?.on('keydown',(e:KeyboardEvent)=>{
      if(!this.active)return;
      if(e.code.startsWith('Arrow'))e.preventDefault();
      this.keys.add(e.code);
      if(e.repeat)return;
      if(e.code==='KeyJ')this.passOrTackle();
      if(e.code==='KeyK')this.startShot();
      if(e.code==='KeyQ')this.switchPlayer();
    });
    this.input.keyboard?.on('keyup',(e:KeyboardEvent)=>{
      this.keys.delete(e.code);
      if(e.code==='KeyK')this.shoot();
    });
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown',(p:Phaser.Input.Pointer)=>{
      if(p.rightButtonDown())this.startShot();else this.passOrTackle();
    });
    this.input.on('pointerup',(p:Phaser.Input.Pointer)=>{if(p.button===2)this.shoot()});
    window.addEventListener('blur',()=>{this.keys.clear();this.charge=0});
    this.ready=true;
  }
  begin(){
    if(!this.ready)return;
    const [a,b]=menus.map(m=>m.selectedIndex);
    if(a===b){hud.textContent='Select two different clubs.';return}
    this.names=[clubs[a].name,clubs[b].name];
    this.colors=[clubs[a].kits[el<HTMLSelectElement>('hk').selectedIndex],clubs[b].kits[el<HTMLSelectElement>('ak').selectedIndex]];
    this.timePlayed=0;this.half=1;this.goals=[0,0];this.active=true;this.keys.clear();
    document.body.classList.add('playing');setup.hidden=true;setup.style.display='none';back.hidden=false;this.restart(0);
  }
  direction(side:number){return (side===0?1:-1)*(this.half===1?1:-1)}
  restart(side:number){
    this.players=[];
    for(let s=0;s<2;s++)lineup.forEach(([x,y],i)=>{
      const bx=this.direction(s)>0?x:100-x;
      this.players.push({x:bx,y,bx,by:y,side:s,number:i+1});
    });
    this.owner=this.players[side*11+9];this.owner.x=50;this.owner.y=32;
    this.ball={x:50,y:32,vx:0,vy:0};this.selected=this.players[9];
    this.facing={x:this.direction(0),y:0};this.aiTime=1;this.lock=.3;this.charge=0;this.lastKicker=null;
  }
  switchPlayer(){
    if(!this.active||this.owner?.side===0)return;
    this.selected=this.closest(0,this.ball);
  }
  closest(side:number,target:{x:number,y:number}){
    return this.players.filter(p=>p.side===side).reduce((a,b)=>distance(a,target)<distance(b,target)?a:b);
  }
  kick(dx:number,dy:number,speed:number){
    if(!this.owner)return;
    const norm=Math.hypot(dx,dy)||1;
    this.ball={x:this.owner.x,y:this.owner.y,vx:dx/norm*speed,vy:dy/norm*speed};
    this.lastKicker=this.owner;this.owner=null;this.lock=.22;this.charge=0;
  }
  passOrTackle(){
    if(!this.active)return;
    if(this.owner===this.selected){
      const p=this.selected;
      const candidates=this.players.filter(t=>t.side===0&&t!==p);
      const cost=(t:Player)=>distance(t,p)-18*((t.x-p.x)*this.facing.x+(t.y-p.y)*this.facing.y)/Math.max(1,distance(t,p));
      const t=candidates.reduce((a,b)=>cost(a)<cost(b)?a:b);
      this.kick(t.x-p.x,t.y-p.y,33);this.selected=t;
    }else if(this.owner?.side===1&&distance(this.selected,this.owner)<4&&this.lock<=0){
      this.owner=this.selected;this.lock=.5;
    }
  }
  startShot(){if(this.active&&this.owner===this.selected)this.charge=.01}
  shoot(){if(this.active&&this.charge>0&&this.owner===this.selected)this.kick(this.facing.x,this.facing.y,33+Math.min(1,this.charge)*22);this.charge=0}
  move(p:Player,x:number,y:number,speed:number,dt:number){
    const n=Math.hypot(x,y);
    if(n>0){p.x=clamp(p.x+x/n*Math.min(n,speed*dt),.3,99.7);p.y=clamp(p.y+y/n*Math.min(n,speed*dt),.3,63.7)}
  }
  update(_:number,ms:number){
    if(!this.active || document.hidden)return;
    const dt=Math.min(ms/1000,.06);
    const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);
    const buttons=pad?.buttons.map(b=>b.pressed)||[];
    if(buttons[0]&&!this.prevButtons[0])this.passOrTackle();
    if(buttons[1]&&!this.prevButtons[1])this.startShot();
    if(!buttons[1]&&this.prevButtons[1])this.shoot();
    if(buttons[4]&&!this.prevButtons[4])this.switchPlayer();
    this.prevButtons=buttons;
    const key=(...s:string[])=>Number(s.some(k=>this.keys.has(k)));
    let dx=key('ArrowRight','KeyD')-key('ArrowLeft','KeyA'),dy=key('KeyS','ArrowDown')-key('KeyW','ArrowUp');
    if(!dx&&!dy&&pad&&Math.hypot(pad.axes[0],pad.axes[1])>.2){dx=pad.axes[0];dy=pad.axes[1]}
    if(dx||dy){const n=Math.hypot(dx,dy);this.facing={x:dx/n,y:dy/n};this.move(this.selected,dx*10,dy*10,(key('ShiftLeft','ShiftRight')||buttons[7])?16:11,dt)}
    this.lock-=dt;this.aiTime-=dt;if(this.charge)this.charge+=dt;
    const hunters=[this.closest(0,this.ball),this.closest(1,this.ball)];
    for(const p of this.players){
      if(p===this.selected)continue;
      const dir=this.direction(p.side);
      if(p===this.owner){
        this.move(p,dir*18,(32-p.y)*.55,8,dt);
        if(this.aiTime<=0 && (dir>0?p.x>79:p.x<21))this.kick(dir>0?100-p.x:-p.x,32+Phaser.Math.Between(-4,4)-p.y,37);
        else if(this.aiTime<=0 && distance(p,this.selected)<8){
          const mates=this.players.filter(t=>t.side===p.side&&t!==p&&t.number!==1);
          const target=mates.reduce((a,b)=>distance(a,p)<distance(b,p)?a:b);
          this.kick(target.x-p.x,target.y-p.y,27);
        }
      }else if(hunters[p.side]===p && this.owner?.side!==p.side){
        this.move(p,this.ball.x-p.x,this.ball.y-p.y,10,dt);
        if(this.owner&&this.lock<=0&&distance(p,this.owner)<1.4){this.owner=p;this.lock=.75;this.aiTime=1;if(!p.side)this.selected=p}
      }else{
        const shift=p.number===1?0:(this.ball.x-50)*.36;
        this.move(p,p.bx+shift-p.x,p.by+(this.ball.y-32)*.22-p.y,7,dt);
      }
    }
    if(this.owner){this.ball.x=this.owner.x;this.ball.y=this.owner.y}
    else{
      const b=this.ball,oldX=b.x,oldY=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;
      b.vx*=Math.exp(-.54*dt);b.vy*=Math.exp(-.54*dt);
      if(b.x<0||b.x>100){
        const line=b.x<0?0:100,y=oldY+(b.y-oldY)*(line-oldX)/(b.x-oldX);
        if(y>27&&y<37){const scorer=(line===100)===(this.direction(0)>0)?0:1;this.goals[scorer]++;this.restart(1-scorer)}
        else{b.x=clamp(b.x,0,100);b.vx*=-.45}
      }
      if(b.y<0||b.y>64){b.y=clamp(b.y,0,64);b.vy*=-.6}
      if(!this.owner){
        const candidates=this.players.filter(p=>p!==this.lastKicker||this.lock<=0).sort((a,c)=>distance(a,b)-distance(c,b));
        if(candidates.length&&distance(candidates[0],b)<1.35){this.owner=candidates[0];this.lock=.45;this.aiTime=.9;if(!this.owner.side)this.selected=this.owner}
      }
    }
    this.timePlayed+=dt;
    if(this.timePlayed>=180&&this.half===1){this.half=2;this.restart(1)}
    if(this.timePlayed>=360)this.active=false;
    hud.textContent=this.names[0]+'   '+this.goals.join(' – ')+'   '+this.names[1]+'   ·   '+(this.active?Math.floor(this.timePlayed/4)+'′  ·  Attack '+(this.direction(0)>0?'right':'left'):'Full time');
    this.draw();
  }
  draw(){
    const g=this.gfx;g.clear();const project=(x:number,y:number)=>({x:500+(x-50)*(13+y*.05)-(this.ball.x-50)*9.3,y:52+y*6});
    const line=(x:number,y:number,u:number,v:number)=>{const a=project(x,y),b=project(u,v);g.lineBetween(a.x,a.y,b.x,b.y)};
    for(let i=0;i<10;i++){g.fillStyle(i%2?0x247349:0x298151);g.fillPoints([project(i*10,0),project(i*10+10,0),project(i*10+10,64),project(i*10,64)],true)}
    g.fillStyle(0x29352d);g.fillRect(0,0,1000,34);
    for(let row=0;row<3;row++)for(let n=0;n<106;n++){
      g.fillStyle([0x889980,0x586a64,0x859390,0xa6ac84][(n*7+row*3)%4]);
      g.fillRect(n*10+row%2*4,3+row*9,4,4);
    }
    g.fillStyle(0x8af648);g.fillRect(0,32,1000,4);
    g.lineStyle(2,0xe4f3dc);line(0,0,100,0);line(0,64,100,64);line(50,0,50,64);
    for(const x of [0,100]){const d=x===0?1:-1;line(x,0,x,64);line(x,13,x+d*16,13);line(x+d*16,13,x+d*16,51);line(x+d*16,51,x,51);line(x,27,x-d,27);line(x-d,27,x-d,37);line(x-d,37,x,37)}
    const mid=project(50,32);g.strokeEllipse(mid.x,mid.y,238,94);
    for(const p of [...this.players].sort((a,b)=>a.y-b.y)){
      const {x,y}=project(p.x,p.y);g.fillStyle(0x12281d,.45);g.fillEllipse(x,y,15,5);g.fillStyle(0x151b25);g.fillRect(x-4,y-6,3,6);g.fillRect(x+1,y-6,3,6);
      g.fillStyle(p.number===1?0xffae38:this.colors[p.side]);g.fillRect(x-5,y-14,10,8);g.fillStyle(0xcd9572);g.fillRect(x-3,y-20,6,6);
      const stride=Math.sin(this.timePlayed*13+p.number)*2;
      g.fillStyle(0xffffff);g.fillRect(x-5,y-3+stride,3,3);g.fillRect(x+1,y-3-stride,3,3);
      g.fillStyle(0x29241f);g.fillRect(x-3,y-21,6,2);
      if(p===this.selected){g.lineStyle(2,0xcfff52);g.strokeEllipse(x,y+1,20,7);
      if(this.charge>0){g.fillStyle(0x10251a);g.fillRect(x-14,y-38,28,4);g.fillStyle(0xdfff51);g.fillRect(x-14,y-38,28*Math.min(1,this.charge),4)}
      g.fillStyle(0xceff38);g.fillTriangle(x-5,y-29,x+5,y-29,x,y-23)}
    }
    const b=project(this.ball.x,this.ball.y);g.fillStyle(0xffffff);g.fillCircle(b.x,b.y-2,4);
  }
}
const scene=new Match();
new Phaser.Game({type:Phaser.CANVAS,width:1000,height:470,parent:'pitch',backgroundColor:'#162520',pixelArt:true,scene});
setup.onsubmit=e=>{e.preventDefault();scene.begin()};
back.onclick=()=>{document.body.classList.remove('playing');scene.active=false;scene.keys.clear();scene.gfx.clear();setup.hidden=false;setup.style.display='';back.hidden=true;hud.textContent='Select your clubs and kits.'};
