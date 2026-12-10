import {crests} from './crests';
import Phaser from 'phaser';

import {Broadcast, type Footballer} from './broadcast';

import { clubs, cruyff } from './squads';
import { boundary, mouth, shotSpeed, shotVector } from './football';

type Profile = typeof cruyff;
type Player = Footballer & {
  bx:number, by:number, slot:number, profile:Profile,
  cooldown:number, windup:number, attempt:'poke'|'slide'|null
};
const el = <T extends HTMLElement>(id:string) => document.getElementById(id) as T;
const menus = ['home','away'].map(id=>el<HTMLSelectElement>(id));
menus.forEach(menu=>clubs.forEach((club,i)=>menu.add(new Option(club.name,String(i)))));
menus[1].selectedIndex=1;
const hud=el('hud'), back=el<HTMLButtonElement>('back'), setup=el<HTMLFormElement>('setup');
function previewKits(){
    ['hk','ak'].forEach((id,i)=>{
      const club=clubs[menus[i].selectedIndex];
      const kit=club.kits[el<HTMLSelectElement>(id).selectedIndex];
      const shirt=el(i===0?'homeShirt':'awayShirt');
      shirt.classList.toggle('away',el<HTMLSelectElement>(id).selectedIndex===1);
      const card=shirt.parentElement!;
      let badge=card.querySelector<HTMLImageElement>('.crest');
      if(!badge){badge=document.createElement('img');badge.className='crest';badge.alt='';card.prepend(badge)}
      badge.src=crests[menus[i].selectedIndex];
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
  selected!:Player; facing={x:1,y:0}; keys=new Set<string>(); screen!:Phaser.Textures.CanvasTexture; broadcast=new Broadcast();
  timePlayed=0; half=1; goals=[0,0]; active=false; charge=0; lock=0; aiTime=0;
  colors=[0,0]; names=['','']; prevButtons:boolean[]=[]; ready=false; lastKicker:Player|null=null;
  lastTouch=0; shot=false; flight=0; notice=''; noticeTime=0;
  dead:{label:string, side:number, delay:number}|null=null;
  create(){
    this.screen=this.textures.createCanvas('broadcast',1000,584)!;this.add.image(0,0,'broadcast').setOrigin(0);
    this.input.keyboard?.on('keydown',(e:KeyboardEvent)=>{
      if(!this.active)return;
      if(e.code.startsWith('Arrow'))e.preventDefault();
      this.keys.add(e.code);
      if(e.repeat)return;
      if(e.code==='KeyJ')this.pass();
      if(e.code==='KeyK')this.shootOrPoke();
      if(e.code==='KeyL')this.tackle(this.selected,'slide');
      if(e.code==='KeyQ')this.switchPlayer();
    });
    this.input.keyboard?.on('keyup',(e:KeyboardEvent)=>{
      this.keys.delete(e.code);
      if(e.code==='KeyK')this.shoot();
    });
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown',(p:Phaser.Input.Pointer)=>{
      if(p.rightButtonDown())this.shootOrPoke();else this.pass();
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
    this.notice='';this.noticeTime=0;this.timePlayed=0;this.half=1;this.goals=[0,0];this.active=true;this.keys.clear();
    document.body.classList.add('playing');setup.hidden=true;setup.style.display='none';back.hidden=false;this.restart(0);
  }
  direction(side:number){return (side===0?1:-1)*(this.half===1?1:-1)}
  restart(side:number){
    this.players=[];this.broadcast.sprites.clear();this.broadcast.centre=1024;
    for(let s=0;s<2;s++)lineup.forEach(([x,y],i)=>{
      const startX=Math.min(x,47);
      const bx=this.direction(s)>0?x:100-x;
      let profile=clubs[menus[s].selectedIndex].squad[i];
      const iconSlot=menus[s].selectedIndex===0?7:9;
      if(s===0&&i===iconSlot&&el<HTMLInputElement>('icon').checked)profile=cruyff;
      this.players.push({profile,slot:i,keeper:i===0,slide:0,cooldown:0,windup:0,attempt:null,x:this.direction(s)>0?startX:100-startX,y,bx,by:y,side:s,number:profile.number,heading:this.direction(s)>0?0:Math.PI,stride:i,moving:false,strike:0});
    });
    this.dead=null;this.lastTouch=side;this.shot=false;
    const homeStarter=this.players.find(p=>p.side===0&&p.profile===cruyff)||this.players[9];
    this.owner=side===0?homeStarter:this.players[20];this.owner.x=50;this.owner.y=32;
    this.ball={x:50,y:32,vx:0,vy:0};this.selected=homeStarter;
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
    this.lastTouch=this.owner.side;this.flight=0;this.shot=false;
    this.owner.heading=Math.atan2(dy,dx);this.owner.strike=.24;this.lastKicker=this.owner;this.owner=null;this.lock=.22;this.charge=0;
  }
  pass(){
    if(!this.active||this.owner!==this.selected)return;
    if(this.dead && (this.dead.side!==0||this.dead.delay>0))return;
    const p=this.selected;
    const candidates=this.players.filter(t=>t.side===p.side&&t!==p);
    const cost=(t:Player)=>{
      const d=Math.max(.1,distance(t,p));
      const alignment=((t.x-p.x)*this.facing.x+(t.y-p.y)*this.facing.y)/d;
      return d*.38+29*(1-alignment);
    };
    const receiver=candidates.reduce((a,b)=>cost(a)<cost(b)?a:b);
    this.dead=null;
    this.deliver(p,receiver);
    this.selected=receiver;
  }
  deliver(p:Player,receiver:Player){
    const d=distance(p,receiver), skill=p.profile.passing;
    const lead=receiver.moving?Math.min(d*.07,2):0;
    const error=(Math.random()-.5)*(100-skill)*.002*d;
    this.kick(receiver.x-p.x+lead*Math.cos(receiver.heading),receiver.y-p.y+lead*Math.sin(receiver.heading)+error,19+d*.48+skill*.13);
  }
  shootOrPoke(){
    if(!this.active||this.dead)return;
    if(this.owner===this.selected)this.charge=.01;
    else this.tackle(this.selected,'poke');
  }
  takeShot(p:Player,aim:{x:number,y:number},charge:number){
    const keeper=this.players[(1-p.side)*11];
    const vector=shotVector(p,this.direction(p.side),aim,keeper,p.profile.shooting);
    const power=p.profile===cruyff?84:p.profile.shooting;
    this.kick(vector.x,vector.y,shotSpeed(p.profile.shooting,power,charge));
    this.shot=true;
  }
  shoot(){
    if(this.active&&this.charge>0&&this.owner===this.selected&&!this.dead)
      this.takeShot(this.selected,this.facing,this.charge);
    this.charge=0;
  }
  tackle(p:Player,kind:'slide'|'poke'){
    if(!this.active||this.dead||p.cooldown>0||this.owner?.side===p.side)return;
    p.attempt=kind;p.windup=kind==='poke'?.10:.16;
    p.cooldown=kind==='poke'?.55:1.05;
    p.slide=kind==='slide'?.42:0;
    p.strike=.25;
  }
  finishTackle(p:Player){
    const kind=p.attempt;
    p.attempt=null;
    const carrier=this.owner;
    if(!kind||!carrier||carrier.side===p.side||this.lock>0)return;
    const tx=carrier.x+Math.cos(carrier.heading)*.55-p.x;
    const ty=carrier.y+Math.sin(carrier.heading)*.55-p.y;
    const reach=(kind==='slide'?2.65:1.7)+p.profile.defending*.009;
    const forward=tx*Math.cos(p.heading)+ty*Math.sin(p.heading);
    const sideways=Math.abs(ty*Math.cos(p.heading)-tx*Math.sin(p.heading));
    if(forward<-.24||forward>reach||sideways>(kind==='slide'?1.05:.8))return;
    this.owner=p;this.lastTouch=p.side;this.lock=.65;this.charge=0;this.shot=false;
    if(!p.side)this.selected=p;
  }
  award(label:string,side:number,x:number,y:number){
    const taker=label==='Goal kick'?this.players[side*11]:this.players.filter(p=>p.side===side&&!p.keeper).reduce((a,b)=>distance(a,{x,y})<distance(b,{x,y})?a:b);
    taker.x=x;taker.y=y;taker.heading=Math.atan2(32-y,50-x);
    for(const p of this.players){
      p.attempt=null;p.slide=0;p.moving=false;
      if(p.side!==side&&distance(taker,p)<6){p.x=clamp(x+Math.cos(taker.heading)*7,.5,99.5);p.y=clamp(y+Math.sin(taker.heading)*7,.5,63.5)}
    }
    this.owner=taker;this.shot=false;this.charge=0;this.ball={x,y,vx:0,vy:0};
    this.lastTouch=side;this.lastKicker=null;this.lock=.5;
    this.dead={label,side,delay:.65};
    if(!side){this.selected=taker;this.facing={x:Math.cos(taker.heading),y:Math.sin(taker.heading)}}
  }
  showMatch(dt:number){
    const message=this.dead?this.dead.label+' · '+this.names[this.dead.side]+(this.dead.side===0?' · Press pass':''):this.noticeTime>0?this.notice:'';
    hud.textContent=this.names[0]+'   '+this.goals.join(' – ')+'   '+this.names[1]+'   ·   '+(this.active?Math.floor(this.timePlayed/4)+'′  ·  Attack '+(this.direction(0)>0?'right':'left'):'Full time')+(message?'   ·   '+message:'');
    const p=this.selected;
    el('identity').textContent='#'+p.number+'  '+p.profile.name+'   ·   '+p.profile.overall+' OVR';
    this.broadcast.render(this.screen.context,this.players,this.ball,this.owner,this.selected,this.colors,this.charge,dt);
  }
  move(p:Player,x:number,y:number,speed:number,dt:number){
    speed*=.61+p.profile.pace*.005;
    const n=Math.hypot(x,y);
    if(n>.12){p.heading=Math.atan2(y,x);p.moving=true;p.stride+=Math.min(n,speed*dt)*1.45;}
    if(n>0){p.x=clamp(p.x+x/n*Math.min(n,speed*dt),.3,99.7);p.y=clamp(p.y+y/n*Math.min(n,speed*dt),.3,63.7)}
  }
  update(_:number,ms:number){
    if(!this.active || document.hidden)return;
    const dt=Math.min(ms/1000,.06);
    for(const p of this.players){p.moving=false;p.strike=Math.max(0,p.strike-dt)}
    const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);
    const buttons=pad?.buttons.map(b=>b.pressed)||[];
    if(buttons[0]&&!this.prevButtons[0])this.pass();
    if(buttons[1]&&!this.prevButtons[1])this.shootOrPoke();
    if(buttons[2]&&!this.prevButtons[2])this.tackle(this.selected,'slide');
    if(!buttons[1]&&this.prevButtons[1])this.shoot();
    if(buttons[4]&&!this.prevButtons[4])this.switchPlayer();
    this.prevButtons=buttons;
    const key=(...s:string[])=>Number(s.some(k=>this.keys.has(k)));
    let dx=key('ArrowRight','KeyD')-key('ArrowLeft','KeyA'),dy=key('KeyS','ArrowDown')-key('KeyW','ArrowUp');
    if(!dx&&!dy&&pad&&Math.hypot(pad.axes[0],pad.axes[1])>.2){dx=pad.axes[0];dy=pad.axes[1]}
    if(this.dead){
      const restart=this.dead;restart.delay-=dt;
      if(!restart.side&&(dx||dy)){const n=Math.hypot(dx,dy);this.facing={x:dx/n,y:dy/n}}
      if(restart.side && restart.delay<=0 && this.owner){
        const taker=this.owner, mates=this.players.filter(p=>p.side===1&&p!==taker&&!p.keeper);
        this.dead=null;this.deliver(taker,mates.reduce((a,b)=>distance(taker,a)<distance(taker,b)?a:b));
      }
      this.showMatch(dt);return;
    }
    this.noticeTime-=dt;
    for(const p of this.players){
      p.cooldown=Math.max(0,p.cooldown-dt);
      if(p.slide>0){p.slide-=dt;p.x=clamp(p.x+Math.cos(p.heading)*dt*10,.2,99.8);p.y=clamp(p.y+Math.sin(p.heading)*dt*10,.2,63.8)}
      if(p.attempt){p.windup-=dt;if(p.windup<=0)this.finishTackle(p)}
    }
    if((dx||dy)&&this.selected.slide<=0&&!this.selected.attempt&&this.selected.cooldown<.64){const n=Math.hypot(dx,dy);this.facing={x:dx/n,y:dy/n};this.move(this.selected,dx*10,dy*10,(key('ShiftLeft','ShiftRight')||buttons[7])?16:11,dt)}
    this.lock-=dt;this.aiTime-=dt;if(this.charge)this.charge+=dt;
    const hunters=[0,1].map(side=>this.players.filter(p=>p.side===side&&!p.keeper).reduce((a,b)=>distance(a,this.ball)<distance(b,this.ball)?a:b));
    for(const p of this.players){
      if(p===this.selected||p.slide>0||p.attempt||p.cooldown>.64)continue;
      const dir=this.direction(p.side);
      if(p===this.owner){
        if(p.keeper&&this.aiTime<=0){const mate=this.players[p.side*11+2];this.deliver(p,mate);continue}
        this.move(p,dir*18,(32-p.y)*.55,8,dt);
        if(this.aiTime<=0 && (dir>0?p.x>79:p.x<21))this.takeShot(p,{x:dir,y:0},.55);
        else if(this.aiTime<=0 && distance(p,this.selected)<8){
          const mates=this.players.filter(t=>t.side===p.side&&t!==p&&t.number!==1);
          const target=mates.reduce((a,b)=>distance(a,p)<distance(b,p)?a:b);
          this.deliver(p,target);
        }
      }else if(p.keeper){
        const goal=dir===1?0:100;
        const targetY=clamp(32+(this.ball.y-32)*.36,27,37);
        this.move(p,goal+dir*3.5-p.x,targetY-p.y,this.shot?4:6,dt);
      }else if(hunters[p.side]===p && this.owner?.side!==p.side){
        this.move(p,this.ball.x-p.x,this.ball.y-p.y,10,dt);
        if(this.owner&&this.lock<=0&&distance(p,this.owner)<2.4)this.tackle(p,'poke');
      }else{
        const attack=this.owner?.side===p.side;
        const shift=(this.ball.x-50)*.48;
        const support=p.slot>=8&&attack?dir*11:p.slot<=4&&!attack?-dir*3:0;
        const lane=attack&&p.slot===9?32:p.by+(this.ball.y-32)*.17;
        this.move(p,clamp(p.bx+shift+support,3,97)-p.x,lane-p.y,7,dt);
      }
    }
    if(this.owner){
      this.ball.x=this.owner.x;this.ball.y=this.owner.y;
      const p=this.owner, touchY=p.y+Math.sin(p.heading)*.45,touchX=p.x+Math.cos(p.heading)*.45;
      if(p.moving && (touchY<0 || touchY>64)){
        this.award('Throw-in',1-p.side,p.x,touchY<0?0:64);
      }else if(p.moving && (touchX<0 || touchX>100)){
        const attacker=(touchX>100)===(this.direction(0)>0)?0:1;
        if(p.y>mouth.low&&p.y<mouth.high){this.goals[attacker]++;this.notice='Goal · '+this.names[attacker];this.noticeTime=2;this.restart(1-attacker)}
        else if(attacker===p.side)this.award('Goal kick',1-p.side,touchX>100?95:5,clamp(p.y,25,39));
        else this.award('Corner',attacker,touchX>100?99.7:.3,p.y<32?.3:63.7);
      }
    }
    else{
      const b=this.ball,oldX=b.x,oldY=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;
      b.vx*=Math.exp(-.54*dt);b.vy*=Math.exp(-.54*dt);
      this.flight+=dt;
      const hit=boundary({x:oldX,y:oldY},b);
      if(hit){
        const attacking=(hit.x===100)===(this.direction(0)>0)?0:1;
        if(!hit.end)this.award('Throw-in',1-this.lastTouch,clamp(hit.x,1,99),hit.y);
        else if(hit.y>mouth.low && hit.y<mouth.high){
          this.goals[attacking]++;
          this.notice='Goal · '+this.names[attacking];this.noticeTime=2;this.restart(1-attacking);
        }else if(this.lastTouch!==attacking)this.award('Corner',attacking,hit.x===100?99.7:.3,hit.y<32?.3:63.7);
        else this.award('Goal kick',1-attacking,hit.x===100?95:5,clamp(hit.y,25,39));
      }else{
        const candidates=this.players.filter(p=>p!==this.lastKicker||this.lock<=0).sort((a,c)=>distance(a,b)-distance(c,b));
        const p=candidates[0];
        const speed=Math.hypot(b.vx,b.vy);
        const reach=p.keeper&&this.shot?(this.flight>.17?1.55:.62):1.05+p.profile.dribbling*.003;
        if(distance(p,b)<reach){
          if(p.keeper&&this.shot&&speed>22){
            this.lastTouch=p.side;this.lastKicker=p;this.lock=.45;this.shot=false;
            b.vy=(b.y>=p.y?1:-1)*speed*.80;b.vx*=.38;
            this.notice='Parried';this.noticeTime=1;
          }else{
            this.owner=p;this.lastTouch=p.side;this.lock=.42;this.aiTime=.85;this.shot=false;
            if(!p.side){this.selected=p;this.facing={x:Math.cos(p.heading),y:Math.sin(p.heading)}}
          }
        }
      }
    }
    this.timePlayed+=dt;
    if(this.timePlayed>=180&&this.half===1){this.half=2;this.restart(1)}
    if(this.timePlayed>=360)this.active=false;
    this.showMatch(dt);
  }
}
const scene=new Match();
new Phaser.Game({type:Phaser.CANVAS,width:1000,height:584,parent:'pitch',backgroundColor:'#162520',pixelArt:true,scene});
setup.onsubmit=e=>{e.preventDefault();scene.begin()};
back.onclick=()=>{document.body.classList.remove('playing');scene.active=false;scene.keys.clear();scene.screen.clear();setup.hidden=false;setup.style.display='';back.hidden=true;hud.textContent='Select your clubs and kits.'};
