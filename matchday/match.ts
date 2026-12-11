import {crests} from './crests';
import Phaser from 'phaser';

import {Broadcast, type Footballer} from './broadcast';

import { clubs, cruyff } from './squads';
import {formation} from './formation';
import {supportRun,restartRun,crossTarget} from './movement';
import {cardPosition} from './board';
import {boxRun,predictLanding} from './shape';
import { field, ownGoal, boundary, mouth, shotSpeed, shotVector } from './football';

import { TeamSheet, type Profile, type PlayerRecord } from './matchday';
import { MatchMenu } from './match-menu';
type Player = Footballer & {
  bx:number, by:number, slot:number, profile:Profile, record:PlayerRecord,
  runSpeed:number, cooldown:number, windup:number, attempt:'poke'|'slide'|null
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
const guide=el<HTMLSelectElement>('inputGuide');
guide.onchange=()=>document.querySelectorAll<HTMLElement>('.controlGroup dd span').forEach((binding,i)=>{
  binding.hidden=i%2!==guide.selectedIndex;
});
type WebkitDocument=Document & {webkitFullscreenElement?:Element,webkitExitFullscreen?:()=>void};
const fullscreenDocument=document as WebkitDocument;
function enterStadium(){
  const root=document.documentElement as HTMLElement & {webkitRequestFullscreen?:()=>void};
  if(document.fullscreenElement||fullscreenDocument.webkitFullscreenElement)return;
  try{
    if(root.requestFullscreen)void root.requestFullscreen().catch(()=>{});
    else root.webkitRequestFullscreen?.();
  }catch{/* The stadium also fills the browser viewport. */}
}
setup.addEventListener('change',previewKits);
previewKits();

const clamp=Phaser.Math.Clamp;
const distance=(a:{x:number,y:number},b:{x:number,y:number})=>Math.hypot(a.x-b.x,a.y-b.y);

class Match extends Phaser.Scene {
  players:Player[]=[]; ball={x:50,y:32,vx:0,vy:0,z:0,vz:0}; owner:Player|null=null;
  selected!:Player; facing={x:1,y:0}; keys=new Set<string>(); screen!:Phaser.Textures.CanvasTexture; broadcast=new Broadcast();
  timePlayed=0; half=1; goals=[0,0]; active=false; charge=0; lock=0; aiTime=0;
  colors=[0,0]; names=['','']; prevButtons:boolean[]=[]; ready=false; lastKicker:Player|null=null;
  lastTouch=0; shot=false; flight=0; notice=''; noticeTime=0;
  crossHold=0; crossHolder:PlayerRecord|null=null; lastAttack:number|null=null; controlledSide=0;
  dead:{label:string, side:number, delay:number}|null=null;
  cross:{side:number, wingY:number, receiver:Player}|null=null;
  scorer:Player|null=null;
  celebration:{side:number, player:Player, remaining:number, label:string}|null=null;
  kickoffDelay=0;firstKick=0;
  picture!:Phaser.GameObjects.Image;
  resizeStadium(){
    if(!this.active&&!document.body.classList.contains('playing'))return;
    const pitch=el('pitch');
    const width=clamp(Math.round(584*pitch.clientWidth/Math.max(1,pitch.clientHeight)),1,this.broadcast.ground.width);
    if(width!==this.screen.width){
      this.scale.resize(width,584);this.screen.setSize(width,584);this.picture.setSizeToFrame();
    }
  }
  exchange:{old:Player,fresh:Player,elapsed:number,after:()=>void}|null=null;
  runExchanges(after:()=>void){
    const team=this.sheets[0],change=team.pending[0];
    if(!change){after();return}
    const slot=team.lineup.indexOf(change.outgoing),old=this.players[slot],p=change.incoming;
    const fresh={...old,profile:p.profile,record:p,number:p.profile.number,cheering:false,moving:false,
      runSpeed:0,cooldown:0,dive:0,jump:0,slide:0,windup:0,attempt:null,strike:0};
    this.keys.clear();this.charge=0;this.cancelCross();
    el('goalBanner').hidden=true;el('identity').style.visibility='hidden';
    this.exchange={old,fresh,elapsed:0,after};
  }
  animateExchange(dt:number){
    const scene=this.exchange!;scene.elapsed+=dt;
    this.broadcast.substitution(this.screen.context,scene.old,scene.fresh,this.colors,scene.elapsed);
    if(scene.elapsed<3.65)return;
    const team=this.sheets[0],slot=team.lineup.indexOf(scene.old.record);
    if(team.replace(slot,scene.fresh.record)){
      this.players[slot]=scene.fresh;
      if(this.owner===scene.old)this.owner=scene.fresh;
      if(this.selected===scene.old)this.selected=scene.fresh;
    }
    team.pending.shift();this.exchange=null;
    el('identity').style.visibility='';this.showMatch(0);
    this.runExchanges(scene.after);
  }
  sheets:TeamSheet[]=[];
  passFrom:Player|null=null;
  shotFrom:Player|null=null;
  menu=new MatchMenu({
    names:()=>this.names, sheets:()=>this.sheets,
    score:()=>this.names[0]+'  '+this.goals.join(' – ')+'  '+this.names[1]+'  ·  '+Math.floor(this.timePlayed/4)+'′',
    resume:reason=>{
      this.menu.close();
      if(reason==='interval')this.runExchanges(()=>{
        for(const team of this.sheets)for(const p of team.lineup)p.stamina=Math.min(p.fitnessLimit,p.stamina+12);
        this.half=2;this.lastAttack=null;this.restart(1-this.firstKick);
      });else if(this.dead)this.runExchanges(()=>{});
    },
    restart:()=>this.begin(), exit:()=>this.exitMatch(),
    reposition:(a,b)=>{
      const team=this.sheets[0];
      if(a===b||a===0||b===0)return;
      [team.lineup[a],team.lineup[b]]=[team.lineup[b],team.lineup[a]];
      const first=this.players[a],second=this.players[b];
      [first.bx,second.bx]=[second.bx,first.bx];
      [first.by,second.by]=[second.by,first.by];
      first.slot=b;second.slot=a;
      [this.players[a],this.players[b]]=[second,first];
      this.showMatch(0);
    },
    replace:(slot,incoming)=>{this.sheets[0].request(slot,incoming)}
  });
  pause(reason:'pause'|'interval'|'full'='pause'){
    if(this.exchange)return;
    this.keys.clear();this.charge=0;this.cancelCross();this.menu.open(reason);
  }
  exitMatch(){
    this.exchange=null;el('identity').style.visibility='';this.menu.close();this.active=false;this.keys.clear();this.charge=0;this.cancelCross();
    document.body.classList.remove('playing');this.screen.clear();
    setup.hidden=false;setup.style.display='';back.hidden=true;
    if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
    else if(fullscreenDocument.webkitFullscreenElement)fullscreenDocument.webkitExitFullscreen?.();
    el('goalBanner').hidden=true;hud.textContent='Select your clubs and kits.';
    menus[0].focus();
  }
  create(){
    this.screen=this.textures.createCanvas('broadcast',1000,584)!;this.picture=this.add.image(0,0,'broadcast').setOrigin(0);
    new ResizeObserver(()=>this.resizeStadium()).observe(el('pitch'));
    const fullscreenChanged=()=>{
      this.resizeStadium();
      if(this.active&&!this.menu.box.open&&!document.fullscreenElement&&!fullscreenDocument.webkitFullscreenElement)this.pause();
    };
    document.addEventListener('fullscreenchange',fullscreenChanged);
    document.addEventListener('webkitfullscreenchange',fullscreenChanged);
    window.addEventListener('keydown',(e:KeyboardEvent)=>{
      if(e.code!=='Escape'||!document.body.classList.contains('playing'))return;
      e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
      if(this.menu.box.open)this.menu.back();else if(this.active)this.pause();
    },true);
    this.input.keyboard?.on('keydown',(e:KeyboardEvent)=>{
      if(!this.active||this.menu.box.open||this.exchange||this.celebration||this.kickoffDelay>0)return;
      if(e.code.startsWith('Arrow'))e.preventDefault();
      this.keys.add(e.code);
      if(e.repeat)return;
      if(e.code==='KeyJ')this.pass();
      if(e.code==='KeyK')this.shootOrPoke();
      if(e.code==='KeyL')this.crossOrSlide();
      if(e.code==='KeyQ')this.switchPlayer();
    });
    this.input.keyboard?.on('keyup',(e:KeyboardEvent)=>{
      this.keys.delete(e.code);
      if(e.code==='KeyK'&&!this.menu.box.open)this.shoot();
      if(e.code==='KeyL'&&!this.menu.box.open)this.releaseCross();
    });
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown',(p:Phaser.Input.Pointer)=>{
      if(!this.active||this.menu.box.open||this.exchange||this.kickoffDelay>0)return;
      if(p.rightButtonDown())this.shootOrPoke();else this.pass();
    });
    this.input.on('pointerup',(p:Phaser.Input.Pointer)=>{if(p.button===2&&!this.menu.box.open)this.shoot()});
    window.addEventListener('blur',()=>{this.keys.clear();this.charge=0;this.cancelCross()});
    this.ready=true;
  }
  begin(){
    if(!this.ready)return;
    const [a,b]=menus.map(m=>m.selectedIndex);
    if(a===b){hud.textContent='Select two different clubs.';return}
    this.menu.close();
    this.exchange=null;el('identity').style.visibility='';this.sheets=[new TeamSheet(a,el<HTMLInputElement>('icon').checked),new TeamSheet(b,false)];
    this.names=[clubs[a].name,clubs[b].name];
    this.colors=[clubs[a].kits[el<HTMLSelectElement>('hk').selectedIndex],clubs[b].kits[el<HTMLSelectElement>('ak').selectedIndex]];
    [a,b].forEach((club,side)=>{
      const strip=el(side?'scoreAway':'scoreHome');
      strip.querySelector('img')!.src=crests[club];strip.setAttribute('aria-label',this.names[side]);
      strip.querySelector('span')!.textContent=['MIL','INT'][club];
      strip.style.setProperty('--strip','#'+this.colors[side].toString(16).padStart(6,'0'));
    });
    if(!document.body.classList.contains('playing'))enterStadium();
    this.celebration=null;this.notice='';this.noticeTime=0;this.lastAttack=null;this.timePlayed=0;this.half=1;this.goals=[0,0];this.active=true;this.keys.clear();
    document.body.classList.add('playing');setup.hidden=true;setup.style.display='none';back.hidden=false;back.textContent='Pause match';
    this.firstKick=Math.random()<.5?0:1;this.resizeStadium();this.restart(this.firstKick);
  }
  direction(side:number){return (side===0?1:-1)*(this.half===1?1:-1)}
  restart(side:number){
    this.players=[];this.broadcast.sprites.clear();this.broadcast.centre=this.broadcast.ground.width/2;
    for(let s=0;s<2;s++)formation.slots.forEach(({x,y:lane},i)=>{
      const dir=this.direction(s),y=32+dir*(lane-32)*(field.bottom-field.top)/64;
      const bx=50+dir*(x-50)*(field.right-field.left)/100;
      const buffer=(side===s?3:9.2)+(i===7?5:0);
      const kickoffX=50+dir*Math.min((bx-50)*dir,-buffer);
      const record=this.sheets[s].lineup[i],profile=record.profile;
      this.players.push({record,profile,runSpeed:0,dive:0,diveDir:1,cheering:false,jump:0,slot:i,keeper:i===0,slide:0,cooldown:0,windup:0,attempt:null,x:kickoffX,y,bx,by:y,side:s,number:profile.number,heading:this.direction(s)>0?0:Math.PI,stride:i,moving:false,strike:0});
    });
    this.controlledSide=side;this.cancelCross();this.passFrom=null;this.shotFrom=null;this.cross=null;el('goalBanner').hidden=true;this.scorer=null;this.dead=null;this.lastTouch=side;this.shot=false;
    const homeStarter=this.players.find(p=>p.side===0&&p.profile===cruyff)||this.players[9];
    this.owner=side===0?homeStarter:this.players[20];this.owner.x=50;this.owner.y=32;
    this.ball={x:50,y:32,vx:0,vy:0,z:0,vz:0};this.selected=homeStarter;
    this.facing={x:this.direction(0),y:0};this.aiTime=1;this.lock=.3;this.charge=0;this.lastKicker=null;
    this.keys.clear();this.kickoffDelay=2;this.noticeTime=0;this.showMatch(0);
  }
  switchPlayer(){
    if(!this.active)return;
    if(this.dead&&this.owner){
      const taker=this.owner;
      const candidates=this.players.filter(p=>p.side===0&&!p.keeper&&p!==taker)
        .sort((a,b)=>distance(a,taker)-distance(b,taker));
      if(taker.side===0)candidates.push(taker);
      this.selected=candidates[(candidates.indexOf(this.selected)+1)%candidates.length];return;
    }
    if(this.owner?.side===0)return;
    if(this.cross){
      const point=predictLanding(this.ball);
      const options=this.players.filter(p=>p.side===0&&!p.keeper).sort((a,b)=>distance(a,point)-distance(b,point));
      this.selected=options[0]===this.selected?options[1]:options[0];
    }else this.selected=this.closest(0,this.ball);
  }
  closest(side:number,target:{x:number,y:number}){
    return this.players.filter(p=>p.side===side).reduce((a,b)=>distance(a,target)<distance(b,target)?a:b);
  }
  kick(dx:number,dy:number,speed:number,lift=0,fromZ=0){
    if(!this.owner)return;
    const norm=Math.hypot(dx,dy)||1;
    this.cancelCross();this.controlledSide=this.owner.side;
    this.ball={x:this.owner.x,y:this.owner.y,vx:dx/norm*speed,vy:dy/norm*speed,z:fromZ,vz:lift};
    this.passFrom=null;this.shotFrom=null;this.cross=null;this.scorer=this.owner;this.lastTouch=this.owner.side;this.flight=0;this.shot=false;
    this.owner.heading=Math.atan2(dy,dx);this.owner.strike=.24;this.lastKicker=this.owner;this.owner=null;this.lock=.22;this.charge=0;
  }
  pass(){
    const p=this.owner;
    if(!this.active||this.exchange||(this.dead&&this.sheets[0].pending.length)||this.celebration||!p||p.side!==0||(!this.dead&&p!==this.selected))return;
    const mates=this.players.filter(t=>t.side===p.side&&t!==p);
    const cost=(t:Player)=>{
      const d=Math.max(.1,distance(t,p));
      const alignment=((t.x-p.x)*this.facing.x+(t.y-p.y)*this.facing.y)/d;
      return d*.38+29*(1-alignment);
    };
    const receiver=this.dead&&this.selected!==p?this.selected:mates.reduce((a,b)=>cost(a)<cost(b)?a:b);
    const throwIn=this.dead?.label==='Throw-in';this.dead=null;
    if(throwIn)this.liftPass(p,receiver,receiver,true);else this.deliver(p,receiver);
    this.selected=receiver;this.facing={x:this.direction(receiver.side),y:0};
  }
  cancelCross(){this.crossHold=0;this.crossHolder=null}
  releaseCross(){
    const p=this.owner,power=this.crossHold;
    if(this.exchange||(this.dead&&this.sheets[0].pending.length)||!p||p.record!==this.crossHolder||p.side!==0||this.menu.box.open||!this.active){this.cancelCross();return}
    let aim=this.facing;
    if(this.dead&&this.selected!==p){
      const d=Math.max(.01,distance(this.selected,p));
      aim={x:(this.selected.x-p.x)/d,y:(this.selected.y-p.y)/d};
    }else if(!this.dead&&Math.abs(p.y-32)>13&&this.direction(0)*(p.x-50)>8&&aim.x*this.direction(0)>.65){
      // A running winger holding forward gets assistance toward the box.
      const dx=ownGoal(-this.direction(0))-this.direction(0)*9-p.x,dy=32-p.y;
      const length=Math.hypot(dx,dy);aim={x:dx/length,y:dy/length};
    }
    const target=crossTarget(p,aim,power);
    const mates=this.players.filter(t=>t.side===0&&t!==p&&!t.keeper);
    const receiver=this.dead&&this.selected!==p?this.selected:mates.reduce((a,b)=>distance(a,target)<distance(b,target)?a:b);
    const throwIn=this.dead?.label==='Throw-in';this.dead=null;
    this.liftPass(p,receiver,target,throwIn);this.selected=receiver;
    this.facing={x:this.direction(0),y:0};
  }
  liftPass(p:Player,receiver:Player,target?:{x:number,y:number},throwIn=false){
    const dir=this.direction(p.side);
    const wide=Math.abs(p.y-32)>13 && dir*(p.x-50)>6;
    const route=wide?boxRun(receiver.slot,dir,p.y):receiver;
    const lead=Math.min(1,6/Math.max(.01,distance(route,receiver)));
    const dx=(target?.x??(receiver.x+(route.x-receiver.x)*lead))-p.x;
    const dy=(target?.y??(receiver.y+(route.y-receiver.y)*lead))-p.y;
    const d=Math.hypot(dx,dy),t=clamp(.68+d*.018,.8,1.65);
    const z=throwIn?1.8:.1;
    this.kick(dx,dy,d*.54/(1-Math.exp(-.54*t)),9*t-z/t,z);
    this.passFrom=p;p.record.attempts++;
    this.cross={side:p.side,wingY:p.y,receiver};
  }
  receivePass(p:Player){
    if(!this.passFrom)return;
    if(this.passFrom.side!==p.side)p.record.tackles++;
    else if(this.passFrom.record!==p.record)this.passFrom.record.passes++;
    this.passFrom=null;
  }
  aerialJump(p:Player){
    if(p.cooldown>0||p.jump>0)return;
    p.jump=.44;p.cooldown=.7;
  }
  deliver(p:Player,receiver:Player){
    const d=distance(p,receiver), skill=p.profile.passing;
    const lead=receiver.moving?Math.min(d*.07,2):0;
    const error=(Math.random()-.5)*(100-skill)*.002*d;
    this.kick(receiver.x-p.x+lead*Math.cos(receiver.heading),receiver.y-p.y+lead*Math.sin(receiver.heading)+error,19+d*.48+skill*.13);
    this.passFrom=p;p.record.attempts++;
  }
  crossOrSlide(){
    if(this.owner?.side===0&&(this.owner===this.selected||this.dead)){this.crossHolder=this.owner.record;this.crossHold=.01}
    else if(this.cross && this.cross.side!==0 && this.ball.z>.6)this.aerialJump(this.selected);
    else this.tackle(this.selected,'slide');
  }
  shootOrPoke(){
    if(!this.active||this.celebration||this.dead)return;
    if(this.owner===this.selected)this.charge=.01;
    else if(this.cross && this.cross.side===0 && this.ball.z>.6)this.aerialJump(this.selected);
    else if(!this.owner && this.ball.z>.65 && this.ball.z<2.5 && this.ball.vz<0 && distance(this.selected,this.ball)<2.4){
      const z=this.ball.z;this.receivePass(this.selected);this.owner=this.selected;this.selected.jump=.38;
      this.takeShot(this.selected,this.facing,.28,z);
    }else this.tackle(this.selected,'poke');
  }
  takeShot(p:Player,aim:{x:number,y:number},charge:number,fromZ=.12){
    const keeper=this.players[(1-p.side)*11];
    const vector=shotVector(p,this.direction(p.side),aim,keeper,p.profile.shooting);
    const power=p.profile===cruyff?84:p.profile.shooting;
    const speed=shotSpeed(p.profile.shooting,power,charge);
    const distanceToGoal=Math.abs((ownGoal(-this.direction(p.side)))-p.x);
    const time=clamp(-Math.log(Math.max(.08,1-.54*distanceToGoal/(speed*Math.max(.25,Math.abs(vector.x)))))/.54,.09,1.35);
    const targetHeight=.16+Math.min(1.35,charge)*2.55;
    const lift=clamp((targetHeight-fromZ)/time+9*time,0,16);
    this.kick(vector.x,vector.y,speed,lift,fromZ);
    this.shot=true;this.shotFrom=p;p.record.shots++;
  }
  shoot(){
    if(this.active&&this.charge>0&&this.owner===this.selected&&!this.dead)
      this.takeShot(this.selected,this.facing,this.charge);
    this.charge=0;
  }
  tackle(p:Player,kind:'slide'|'poke'){
    if(!this.active||this.celebration||this.dead||p.cooldown>0||this.owner?.side===p.side)return;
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
    if(forward<-.24||forward>reach||sideways>(kind==='slide'?1.05:.8)){
      const outsideBox=Math.abs(carrier.y-32)>20||Math.abs(carrier.x-ownGoal(this.direction(p.side)))>16.5;
      if(kind==='slide'&&outsideBox&&distance(p,carrier)<1.2)this.award('Free kick',carrier.side,carrier.x,carrier.y);
      return;
    }
    p.record.tackles++;this.controlledSide=p.side;this.owner=p;this.lastTouch=p.side;this.lock=.65;this.charge=0;this.shot=false;
    if(!p.side)this.selected=p;
  }
  award(label:string,side:number,x:number,y:number){
    this.cancelCross();this.cross=null;
    this.passFrom=null;this.shotFrom=null;
    const taker=label==='Goal kick'?this.players[side*11]:this.players.filter(p=>p.side===side&&!p.keeper).reduce((a,b)=>distance(a,{x,y})<distance(b,{x,y})?a:b);
    taker.x=x;taker.y=y;const aimX=label==='Corner'?ownGoal(-this.direction(side))-this.direction(side)*10:50;
    taker.heading=Math.atan2(32-y,aimX-x);
    for(const p of this.players){
      p.attempt=null;p.slide=0;p.moving=false;
      if(p.side!==side&&distance(taker,p)<6){
        const angle=taker.heading+(p.slot%5-2)*.24;
        const gap=7+Math.floor(p.slot/5)*2;
        p.x=clamp(x+Math.cos(angle)*gap,field.left+.5,field.right-.5);
        p.y=clamp(y+Math.sin(angle)*gap,field.top+.5,field.bottom-.5);
      }
    }
    this.owner=taker;this.shot=false;this.charge=0;this.ball={x,y,vx:0,vy:0,z:0,vz:0};
    this.lastTouch=side;this.lastKicker=null;this.lock=.5;
    this.dead={label,side,delay:label==='Corner'?3.2:2};
    if(!side){this.selected=taker;this.facing={x:Math.cos(taker.heading),y:Math.sin(taker.heading)}}
  }
  goal(side:number,player:Player){
    this.cancelCross();this.cross=null;this.goals[side]++;
    if(player.side===side)player.record.goals++;
    if(this.shotFrom?.side===side)this.shotFrom.record.onTarget++;
    this.shotFrom=null;this.passFrom=null;
    const minute=Math.min(90,Math.floor(this.timePlayed/4)+1);
    const label=minute+"′  #"+player.number+" "+player.profile.name+(player.side!==side?" (OG)":"");
    const banner=el('goalBanner');banner.textContent='GOAL   '+label;banner.hidden=false;
    this.celebration={side,player,remaining:2.65,label};
    this.owner=null;this.charge=0;this.shot=false;
    this.ball.vx=0;this.ball.vy=0;this.ball.vz=0;this.ball.z=0;
    this.notice="GOAL · "+this.names[side]+" · "+label;this.noticeTime=3;
    for(const p of this.players){p.cheering=p.side===side&&!p.keeper;p.moving=false}
  }
  showMatch(dt:number){
    const message=this.kickoffDelay>0?'Kick off · '+this.names[this.lastTouch]+' · '+Math.ceil(this.kickoffDelay):
      this.dead?this.dead.label+' · '+this.names[this.dead.side]:this.noticeTime>0&&!this.celebration?this.notice:'';
    const event=el('matchEvent');event.textContent=message;event.hidden=!message;
    const seconds=Math.floor(this.timePlayed*15);
    el('matchClock').textContent=!this.active?'FT':Math.floor(seconds/60).toString().padStart(2,'0')+':'+
      (seconds%60).toString().padStart(2,'0')+(this.lastAttack===null?'':'+');
    el('scoreNumbers').textContent=this.goals.join(' – ');
    const p=this.selected;
    el('identityName').textContent='#'+p.number+'  '+p.profile.name+' · '+p.profile.overall+' OVR';
    el('identityCard').style.backgroundPosition=cardPosition(p.profile);
    el<HTMLMeterElement>('energy').value=p.record.stamina;
    el('energyText').textContent=Math.round(p.record.stamina)+'%';
    this.broadcast.render(this.screen.context,this.players,this.ball,this.owner,this.selected,this.colors,Math.max(this.charge,this.crossHold),dt,this.cross&&this.ball.vz<0&&this.ball.z>.15?predictLanding(this.ball):null);
  }
  move(p:Player,x:number,y:number,speed:number,dt:number){
    const capacity=p.record.stamina/100;
    const target=speed*(.61+p.profile.pace*.005)*(.70+.30*capacity);
    p.runSpeed=Math.min(target,p.runSpeed+(22+52*capacity)*dt);
    const n=Math.hypot(x,y);
    if(n<.10){p.runSpeed=0;return}
    const step=Math.min(n,p.runSpeed*dt),before={x:p.x,y:p.y};
    p.x=clamp(p.x+x/n*step,field.left+.3,field.right-.3);p.y=clamp(p.y+y/n*step,field.top+.3,field.bottom-.3);
    const travel=distance(before,p);
    p.heading=Math.atan2(y,x);p.moving=travel>.001;p.stride+=travel*1.45;
    if(!this.celebration){
      // Distance run leaves lasting fatigue; a sprint also uses recoverable energy.
      p.record.fitnessLimit=Math.max(46,p.record.fitnessLimit-travel*(speed>=12?.034:.014));
      p.record.stamina=clamp(p.record.stamina+(speed>=12?-travel*.13:dt*.24-travel*.015),0,p.record.fitnessLimit);
    }
  }
  moveRestart(dx:number,dy:number,dt:number){
    const restart=this.dead!,taker=this.owner!;
    restart.delay-=dt;
    if(dx||dy){
      const n=Math.hypot(dx,dy);
      if(this.selected===taker){
        this.facing={x:dx/n,y:dy/n};taker.heading=Math.atan2(dy,dx);
      }else this.move(this.selected,dx*10,dy*10,11,dt);
    }
    for(const p of this.players){
      if(p===taker)continue;
      if(p!==this.selected){
        const spot=restartRun(p,taker,restart.label,this.direction(p.side),this.players.filter(q=>q.side!==p.side));
        this.move(p,spot.x-p.x,spot.y-p.y,10,dt);
      }
      if(p.side!==taker.side){
        const gap=restart.label==='Corner'||restart.label==='Free kick'?9:2;
        if(distance(p,taker)<gap){
          const angle=Math.atan2(p.y-taker.y,p.x-taker.x);
          p.x=clamp(taker.x+gap*Math.cos(angle),field.left+.3,field.right-.3);
          p.y=clamp(taker.y+gap*Math.sin(angle),field.top+.3,field.bottom-.3);
        }
        const dir=this.direction(taker.side),goal=ownGoal(dir);
        if(restart.label==='Goal kick'&&Math.abs(p.y-32)<20&&(p.x-goal)*dir<17)p.x=goal+17*dir;
      }
    }
    if(restart.side&&restart.delay<=0){
      const mates=this.players.filter(p=>p.side===1&&!p.keeper&&p!==taker);
      const target=restart.label==='Corner'?boxRun(9,this.direction(1),taker.y):taker;
      const receiver=mates.reduce((a,b)=>distance(a,target)<distance(b,target)?a:b);
      this.dead=null;
      if(restart.label==='Goal kick')this.deliver(taker,receiver);
      else this.liftPass(taker,receiver,restart.label==='Corner'?target:receiver,restart.label==='Throw-in');
    }
  }
  interval(){
    this.dead=null;this.lastAttack=null;this.notice='';this.noticeTime=0;
    this.timePlayed=180;this.pause('interval');
  }
  update(_:number,ms:number){
    if(document.hidden || (!this.active&&!this.menu.box.open))return;
    const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);
    const buttons=pad?.buttons.map(b=>b.pressed)||[];
    const previous=this.prevButtons;this.prevButtons=buttons;
    const pressed=(i:number)=>buttons[i]&&!previous[i];
    if(this.exchange){this.animateExchange(Math.min(ms/1000,.06));return}
    if(pressed(9)){
      if(this.menu.box.open)this.menu.back();else this.pause();
      return;
    }
    if(this.menu.box.open){
      if(this.menu.page==='subs'){
        if(pressed(12))this.menu.boardMove('up');
        if(pressed(13))this.menu.boardMove('down');
        if(pressed(14))this.menu.boardMove('left');
        if(pressed(15))this.menu.boardMove('right');
      }else{
        if(pressed(12)||pressed(14))this.menu.navigate(-1);
        if(pressed(13)||pressed(15))this.menu.navigate(1);
      }
      if(pressed(0))this.menu.choose();
      else if(pressed(1))this.menu.back();
      if(pad && Math.abs(pad.axes[3]||0)>.25)this.menu.box.scrollTop+=pad.axes[3]*ms*.55;
      return;
    }
    const dt=Math.min(ms/1000,.06);
    if(this.kickoffDelay>0){
      this.kickoffDelay=Math.max(0,this.kickoffDelay-dt);
      if(this.kickoffDelay===0&&this.owner?.side===1)this.deliver(this.owner,this.players[11+7]);
      this.showMatch(dt);return;
    }
    if(this.dead&&this.sheets[0].pending.length){this.runExchanges(()=>{});return}
    if(this.celebration){
      const c=this.celebration;c.remaining-=dt;
      for(const p of this.players){
        if(!p.cheering||p===c.player)continue;
        const angle=p.slot*2.4;
        this.move(p,c.player.x+Math.cos(angle)*2.5-p.x,c.player.y+Math.sin(angle)*2.5-p.y,11,dt);
      }
      this.showMatch(dt);
      if(c.remaining<=0){this.celebration=null;if(this.lastAttack!==null){el('goalBanner').hidden=true;this.interval()}else this.runExchanges(()=>this.restart(1-c.side))}
      return;
    }
    if(!this.dead){
      if(this.half===1&&this.lastAttack===null&&this.timePlayed+dt>=180)
        this.lastAttack=this.owner?.side??this.controlledSide;
      this.timePlayed=Math.min(this.half===1?180:360,this.timePlayed+dt);
    }
    for(const p of this.players){
      if(!p.moving){p.runSpeed=0;p.record.stamina=Math.min(p.record.fitnessLimit,p.record.stamina+.34*dt)}
      p.dive=Math.max(0,p.dive-dt);p.jump=Math.max(0,p.jump-dt);p.moving=false;p.strike=Math.max(0,p.strike-dt)}
    if(this.crossHolder && this.owner?.record!==this.crossHolder)this.cancelCross();
    if(this.crossHolder)this.crossHold=Math.min(1,this.crossHold+dt);
    if(!buttons[2]&&previous[2])this.releaseCross();
    if(pressed(0))this.pass();
    if(pressed(1))this.shootOrPoke();
    if(pressed(2))this.crossOrSlide();
    if(!buttons[1]&&previous[1])this.shoot();
    if(pressed(4))this.switchPlayer();
    const key=(...s:string[])=>Number(s.some(k=>this.keys.has(k)));
    let dx=key('ArrowRight','KeyD')-key('ArrowLeft','KeyA'),dy=key('KeyS','ArrowDown')-key('KeyW','ArrowUp');
    if(!dx&&!dy&&pad&&Math.hypot(pad.axes[0],pad.axes[1])>.2){dx=pad.axes[0];dy=pad.axes[1]}
    if(this.dead){
      this.moveRestart(dx,dy,dt);
      this.showMatch(dt);return;
    }
    this.noticeTime-=dt;
    for(const p of this.players){
      p.cooldown=Math.max(0,p.cooldown-dt);
      if(p.slide>0){p.slide-=dt;p.x=clamp(p.x+Math.cos(p.heading)*dt*10,field.left+.2,field.right-.2);p.y=clamp(p.y+Math.sin(p.heading)*dt*10,field.top+.2,field.bottom-.2)}
      if(p.attempt){p.windup-=dt;if(p.windup<=0)this.finishTackle(p)}
    }
    if(this.dead){
      if(this.lastAttack!==null)this.interval();
      this.showMatch(dt);return;
    }
    if((dx||dy)&&this.selected.slide<=0&&!this.selected.attempt&&this.selected.cooldown<.64){const n=Math.hypot(dx,dy);this.facing={x:dx/n,y:dy/n};this.move(this.selected,dx*10,dy*10,(key('ShiftLeft','ShiftRight')||buttons[7])?16:11,dt)}
    this.lock-=dt;this.aiTime-=dt;if(this.charge)this.charge+=dt;
    const hunters=[0,1].map(side=>this.players.filter(p=>p.side===side&&!p.keeper).reduce((a,b)=>distance(a,this.ball)<distance(b,this.ball)?a:b));
    const landing=this.cross?predictLanding(this.ball):null;
    const crossDefender=this.cross&&landing?this.players.filter(p=>p.side!==this.cross!.side&&!p.keeper)
      .reduce((a,b)=>distance(a,landing)<distance(b,landing)?a:b):null;
    for(const p of this.players){
      if(p.keeper&&p.dive>0){
        if(p.dive>.25)p.y=clamp(p.y+p.diveDir*dt*9,1,63);
        continue;
      }
      if(p===this.selected||p.slide>0||p.attempt||p.cooldown>.64)continue;
      const dir=this.direction(p.side);
      if(p===this.owner){
        if(p.keeper&&this.aiTime<=0){const mate=this.players[p.side*11+2];this.deliver(p,mate);continue}
        this.move(p,dir*18,(32-p.y)*.55,8,dt);
        if(this.aiTime<=0 && Math.abs(p.y-32)>16 && dir*(p.x-50)>22){
          const target=this.players[p.side*11+9];
          if(target!==p){this.liftPass(p,target);continue}
        }
        if(this.aiTime<=0 && Math.abs(p.x-ownGoal(-dir))<27)this.takeShot(p,{x:dir,y:0},.55);
        else if(this.aiTime<=0 && distance(p,this.selected)<8){
          const mates=this.players.filter(t=>t.side===p.side&&t!==p&&!t.keeper);
          const target=mates.reduce((a,b)=>distance(a,p)<distance(b,p)?a:b);
          this.deliver(p,target);
        }
      }else if(this.cross && landing && (p===crossDefender || p===this.cross.receiver)){
        this.move(p,landing.x-p.x,landing.y-p.y,12,dt);
        if(this.ball.vz<0 && this.ball.z<3.4 && distance(p,this.ball)<3.4)this.aerialJump(p);
      }else if(p.keeper){
        const goal=ownGoal(dir);
        if(landing && this.cross?.side!==p.side && Math.abs(landing.x-goal)<8 && Math.abs(landing.y-32)<11){
          this.move(p,landing.x-p.x,landing.y-p.y,9,dt);
          if(this.ball.vz<0&&this.ball.z<3.8&&distance(p,this.ball)<3)this.aerialJump(p);
          continue;
        }
        const arrival=(p.x-this.ball.x)/this.ball.vx;
        if(this.shot&&this.flight>.09&&arrival>-.02&&arrival<.25 && p.cooldown<=0){
          const intercept=this.ball.y+this.ball.vy*Math.max(0,arrival);
          if(Math.abs(intercept-p.y)<7){
            p.diveDir=intercept<p.y?-1:1;p.dive=.62;p.cooldown=.95;
            continue;
          }
        }
        const targetY=clamp(32+(this.ball.y-32)*.36,27,37);
        this.move(p,goal+dir*3.5-p.x,targetY-p.y,this.shot?4:6,dt);
      }else if(!this.cross && hunters[p.side]===p && this.owner?.side!==p.side){
        this.move(p,this.ball.x-p.x,this.ball.y-p.y,distance(p,this.ball)>6?13:10,dt);
        if(this.owner&&this.lock<=0&&distance(p,this.owner)<2.4)this.tackle(p,'poke');
      }else{
        const possession=this.owner?.side??this.cross?.side??this.lastTouch;
        const attacking=possession===p.side;
        const target=supportRun(p,dir,this.ball,attacking,this.players.filter(q=>q.side!==p.side),!!this.cross);
        const burst=attacking&&p.slot>=7&&dir*(this.ball.x-50)>12&&distance(p,target)>7;
        this.move(p,clamp(target.x,field.left+4,field.right-4)-p.x,target.y-p.y,burst?13:8,dt);
      }
    }
    if(this.owner){
      this.controlledSide=this.owner.side;
      this.ball.x=this.owner.x;this.ball.y=this.owner.y;
      const p=this.owner, touchY=p.y+Math.sin(p.heading)*.45,touchX=p.x+Math.cos(p.heading)*.45;
      if(p.moving && (touchY<field.top || touchY>field.bottom)){
        this.award('Throw-in',1-p.side,p.x,touchY<field.top?field.top:field.bottom);
      }else if(p.moving && (touchX<field.left || touchX>field.right)){
        const attacker=(touchX>field.right)===(this.direction(0)>0)?0:1;
        if(p.y>mouth.low&&p.y<mouth.high){this.goal(attacker,p)}
        else if(attacker===p.side)this.award('Goal kick',1-p.side,touchX>field.right?field.right-5:field.left+5,clamp(p.y,25,39));
        else this.award('Corner',attacker,touchX>field.right?field.right-.3:field.left+.3,p.y<32?field.top+.3:field.bottom-.3);
      }
    }
    else{
      const b=this.ball,oldX=b.x,oldY=b.y,oldZ=b.z;
      b.z+=b.vz*dt-9*dt*dt;b.vz-=18*dt;
      if(b.z<0){b.z=0;b.vz=b.vz< -2.8?-b.vz*.24:0}
      b.x+=b.vx*dt;b.y+=b.vy*dt;
      b.vx*=Math.exp(-.54*dt);b.vy*=Math.exp(-.54*dt);
      this.flight+=dt;
      const hit=boundary({x:oldX,y:oldY},b);
      // Test the moving ball at the nearest point on its flight segment. A player
      // behind a goal line cannot collect a ball that crossed the line first.
      const sx=b.x-oldX, sy=b.y-oldY, span=sx*sx+sy*sy;
      let contact:Player|null=null,when=Infinity;
      for(const candidate of this.players){
        if(candidate===this.lastKicker&&this.lock>0)continue;
        const t=span?clamp(((candidate.x-oldX)*sx+(candidate.y-oldY)*sy)/span,0,1):0;
        if(t>=when || (hit && t>=hit.t))continue;
        const z=oldZ+(b.z-oldZ)*t;
        const jumping=this.cross && candidate.jump>.07 && candidate.jump<.35 && b.vz<0;
        const limit=jumping?(candidate.keeper?3.6:2.75):candidate.keeper?(candidate.dive>.2?2.85:1.65):.75;
        if(z>=limit)continue;
        const reach=candidate.keeper&&this.shot?(this.flight>.17?1.55:.62):1.05+candidate.profile.dribbling*.003;
        if(Math.hypot(candidate.x-oldX-sx*t,candidate.y-oldY-sy*t)<reach+(candidate.dive>.2?.6:0)){
          contact=candidate;when=t;
        }
      }
      if(contact){
        const p=contact,speed=Math.hypot(b.vx,b.vy);
        this.receivePass(p);
        if(this.shotFrom){
          if(p.keeper && p.side!==this.shotFrom.side){p.record.saves++;this.shotFrom.record.onTarget++}
          this.shotFrom=null;
        }
        if(this.cross && b.z>.75 && p.jump>.07 && p.jump<.35 && b.vz<0){
          const attacking=p.side===this.cross.side;
          const underPressure=this.players.some(q=>q.side!==p.side && distance(q,p)<3);
          const z=b.z;this.owner=p;this.cross=null;
          if(p.keeper && !underPressure){
            b.z=0;b.vz=0;this.lastTouch=p.side;this.lock=.6;this.aiTime=.9;
            this.notice='Claimed';if(!p.side)this.selected=p;
          }else if(p.keeper||!attacking){
            this.kick(this.direction(p.side),p.y<32?-.6:.6,p.keeper?33:29,6,z);
            this.notice=p.keeper?'Punched clear':'Headed clear';
          }else{
            const aim=p===this.selected?this.facing:{x:this.direction(p.side),y:0};
            this.takeShot(p,aim,.28,z);this.notice='Header';
          }
          this.noticeTime=.9;
        }else if(p.keeper&&this.shot&&speed>22){
          b.x=oldX+sx*when;b.y=oldY+sy*when;b.z=oldZ+(b.z-oldZ)*when;
          this.lastTouch=p.side;this.lastKicker=p;this.lock=.45;this.shot=false;
          b.vy=(b.y>=p.y?1:-1)*speed*.80;b.vx*=.38;b.vz=2.6;
          p.diveDir=b.vy<0?-1:1;p.dive=Math.max(p.dive,.47);p.cooldown=.95;
          this.notice='Parried';this.noticeTime=1;
        }else{
          this.controlledSide=p.side;this.cross=null;this.owner=p;b.x=p.x;b.y=p.y;b.z=0;b.vz=0;this.lastTouch=p.side;this.lock=.42;this.aiTime=.85;this.shot=false;
          if(!p.side){this.selected=p;this.facing={x:Math.cos(p.heading),y:Math.sin(p.heading)}}
        }
      }else if(hit){
        const attacking=(hit.x===field.right)===(this.direction(0)>0)?0:1;
        if(!hit.end)this.award('Throw-in',1-this.lastTouch,clamp(hit.x,field.left+.5,field.right-.5),hit.y);
        else if(hit.y>mouth.low && hit.y<mouth.high && oldZ+(b.z-oldZ)*hit.t<mouth.height){
          this.goal(attacking,this.scorer||this.lastKicker||this.players[attacking*11+9]);
        }else if(this.lastTouch!==attacking)this.award('Corner',attacking,hit.x===field.right?field.right-.3:field.left+.3,hit.y<32?field.top+.3:field.bottom-.3);
        else this.award('Goal kick',1-attacking,hit.x===field.right?field.right-5:field.left+5,clamp(hit.y,25,39));
      }
    }
    if(this.celebration){this.showMatch(dt);return}
    if(this.lastAttack!==null&&(this.dead||(this.owner?.side??this.controlledSide)!==this.lastAttack))this.interval();
    if(this.timePlayed>=360){this.sheets[0].pending=[];this.timePlayed=360;this.active=false;back.textContent='Match summary';this.pause('full')}
    this.showMatch(dt);
  }
}
const scene=new Match();
new Phaser.Game({type:Phaser.CANVAS,width:1000,height:584,parent:'pitch',backgroundColor:'#162520',pixelArt:true,scene});
setup.onsubmit=e=>{e.preventDefault();scene.begin()};
back.onclick=()=>{if(scene.active)scene.pause();else scene.pause('full')};
