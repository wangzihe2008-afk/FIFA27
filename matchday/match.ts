import {slideContact,foulDecision,penaltySpot} from './discipline';
import {keeperContact} from './keeper-contact';
import {StadiumAudio} from './stadium-audio';
import {readController} from './controllers';
import {Lobby} from './lobby';
import {crests} from './crests';
import Phaser from 'phaser';

import {Broadcast, type Footballer} from './broadcast';

import { clubs, codes } from './squads';
import {formation} from './formation';
import {supportRun,restartRun,crossTarget} from './movement';
import {paintCard} from './board';
import {boxRun,predictLanding} from './shape';
import { field, ownGoal, boundary, mouth, shotSpeed, shotVector, delivery, running, quality } from './football';

import { TeamSheet, type Profile, type PlayerRecord } from './matchday';
import { MatchMenu } from './match-menu';
type Player = Footballer & {
  bx:number, by:number, slot:number, profile:Profile, record:PlayerRecord,
  diveTarget?:number, diveHeight?:number, runSpeed:number, cooldown:number, windup:number, attempt:'poke'|'slide'|null
};
const el = <T extends HTMLElement>(id:string) => document.getElementById(id) as T;
const back=el<HTMLButtonElement>('back');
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
guide.dispatchEvent(new Event('change'));

const sound=new StadiumAudio();
for(const event of ['pointerdown','keydown'])window.addEventListener(event,()=>sound.unlock(),{once:true,capture:true});
const clamp=Phaser.Math.Clamp;
const distance=(a:{x:number,y:number},b:{x:number,y:number})=>Math.hypot(a.x-b.x,a.y-b.y);

class Match extends Phaser.Scene {
  players:Player[]=[]; ball={x:50,y:32,vx:0,vy:0,z:0,vz:0}; owner:Player|null=null;
  seats=[0,1].map(side=>({selected:null as unknown as Player,next:null as Player|null,facing:{x:side?-1:1,y:0},
    charge:0,throughHeld:false,passHold:0,passer:null as PlayerRecord|null,crossHold:0,crossHolder:null as PlayerRecord|null,skillReady:true,skillCooldown:0}));
  get selected(){return this.seats[0].selected}
  set selected(p:Player){this.seats[0].selected=p}
  human(side:number){return side===0||lobby.multiplayer}
  mark(p:Player){if(this.human(p.side)){const seat=this.seats[p.side];seat.selected=p;seat.facing={x:Math.cos(p.heading),y:Math.sin(p.heading)}}}
  isSelected(p:Player){return this.human(p.side)&&this.seats[p.side].selected===p}
  clearActions(){for(const seat of this.seats){seat.charge=0;seat.throughHeld=false;seat.passHold=0;seat.passer=null;seat.crossHold=0;seat.crossHolder=null}}
   keys=new Set<string>(); screen!:Phaser.Textures.CanvasTexture; broadcast=new Broadcast();
  timePlayed=0; half=1; goals=[0,0]; active=false; lock=0; aiTime=0;
  colors=[0,0]; names=['','']; prevButtons:boolean[]=[]; ready=false; lastKicker:Player|null=null;
  bookingTime=0;
  handTime=0;
  runOn:{receiver:Player,x:number,y:number}|null=null;
  inBox(p:Player,target:{x:number,y:number}=p){
    const dir=this.direction(p.side),depth=(target.x-ownGoal(dir))*dir;
    return depth>=0&&depth<=16&&Math.abs(target.y-32)<=19;
  }
  catchBall(p:Player){
    this.owner=p;this.controlledSide=this.lastTouch=p.side;
    this.secureRecovery(p);this.handTime=8;
    p.dive=0;p.jump=0;p.moving=false;p.heading=this.direction(p.side)>0?0:Math.PI;
    this.mark(p);this.ball={x:p.x,y:p.y,vx:0,vy:0,vz:0,z:1.25};
    this.cross=null;this.shot=false;this.aiTime=.95;
    this.notice='Keeper claims';this.noticeTime=1;
  }
  through(side:number,power:number){
    const seat=this.seats[side],p=this.owner;
    if(!this.active||this.dead||this.celebration||this.exchange||this.kickoffDelay>0||this.menu.box.open||!p||p.side!==side||seat.selected!==p)return;
    const dir=this.direction(side),aim=seat.facing;
    const peers=this.onPitch().filter(t=>t.side===side&&t!==p&&!t.keeper);
    const rivals=this.onPitch().filter(t=>t.side!==side);
    const options=peers.map(receiver=>{
      const d=distance(p,receiver),stride=clamp(receiver.runSpeed/14,0,1);
      const lead=clamp(1.7+d*.10+stride+power*7,2,13);
      const x=clamp(receiver.x+lead*(dir*.78+Math.cos(receiver.heading)*stride*.32),field.left+1,field.right-1);
      const y=clamp(receiver.y+lead*(aim.y*.32+Math.sin(receiver.heading)*stride*.58),field.top+1,field.bottom-1);
      const dx=x-p.x,dy=y-p.y,range=Math.hypot(dx,dy)||1;
      const space=Math.min(8,...rivals.map(r=>Math.hypot(x-r.x,y-r.y)));
      const score=28*(dx*aim.x+dy*aim.y)/range+space*.6-Math.abs(range-(12+power*23))*.52+stride*2-(dx*dir<1?24:0);
      return {x,y,receiver,score,range};
    }).sort((a,b)=>b.score-a.score);
    const best=options[0];if(!best)return;
    const pass=delivery(this.ball,best,p.profile.passing,power,(p.runSpeed-8)/8);
    this.kick(pass.x,pass.y,Math.min(43,Math.max(pass.speed*(.82+.24*power),best.range*.54+4+power*5)));
    this.runOn=best;this.passFrom=p;p.record.attempts++;sound.play('pass');
    seat.selected=best.receiver;seat.next=null;
  }
  lastTouch=0; shot=false; flight=0; notice=''; noticeTime=0;
  awayPrevious:boolean[]=[]; lastAttack:number|null=null; controlledSide=0;
  dead:{label:string, side:number, delay:number}|null=null;
  cross:{side:number, wingY:number, receiver:Player}|null=null;
  scorer:Player|null=null;
  dribbleTouch:{player:Player,dx:number,dy:number,startX:number,startY:number,elapsed:number}|null=null;
  celebration:{side:number, player:Player, remaining:number, elapsed:number, pose:number, label:string}|null=null;
  kickoffDelay=0;firstKick=0;lastCelebration=-1;poses:number[]=[];nextSlide=[0,0];padIds=['',''];
  onPitch(){return this.players.filter(p=>p.record.status!=='Sent off')}
  repairControl(){
    for(let side=0;side<2;side++){
      const seat=this.seats[side],eligible=this.onPitch().filter(p=>p.side===side);
      if(!eligible.includes(seat.selected)){seat.selected=eligible.find(p=>p.record===seat.selected?.record)||eligible.find(p=>!p.keeper)||eligible[0];seat.next=null;this.clearActions()}
    }
    for(const p of this.onPitch()){
      // Recover stale action flags and non-finite state before they can lock an input frame.
      for(const key of ['slide','dive','jump','cooldown','windup','runSpeed','strike'] as const)if(!Number.isFinite(p[key]))p[key]=0;
      p.slide=clamp(p.slide,0,.42);p.dive=clamp(p.dive,0,.63);
      if(p.attempt&&p.windup<=0)p.attempt=null;
      if(!Number.isFinite(p.x)||!Number.isFinite(p.y)){p.x=p.bx;p.y=p.by;p.runSpeed=0}
    }
  }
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
  managementSide=0;
  held=[0,0];recoveries=[0,0];regainSeconds=[0,0];xg=[0,0];lastSide=-1;spell=0;
  facts(){
    const total=this.held[0]+this.held[1],home=total?Math.round(100*this.held[0]/total):0;
    const values=this.sheets.map((t,i)=>[total?(i?100-home:home)+'%':'—',this.recoveries[i]?(this.regainSeconds[i]/this.recoveries[i]).toFixed(1)+' s':'—',
      String(t.roster.reduce((n,p)=>n+p.shots,0)),this.xg[i].toFixed(2),String(t.roster.reduce((n,p)=>n+p.attempts,0)),String(t.roster.reduce((n,p)=>n+p.tackles,0)),String(t.roster.reduce((n,p)=>n+p.fouls,0)),String(t.roster.reduce((n,p)=>n+p.yellowCards,0))]);
    return ['Possession','Average regain time','Shots','Expected goals','Pass attempts','Ball wins','Fouls','Yellow cards'].map((label,i)=>[values[0][i],label,values[1][i]]);
  }
  get pendingChanges(){return this.sheets.some(team=>team.pending.length>0)}
  runExchanges(after:()=>void){
    const side=this.sheets.findIndex(t=>t.pending.length);
    if(side<0){after();return}
    const team=this.sheets[side],change=team.pending[0];
    const slot=team.lineup.indexOf(change.outgoing),old=this.players[side*11+slot],p=change.incoming;
    const fresh={...old,profile:p.profile,record:p,number:p.profile.number,cheering:false,moving:false,
      runSpeed:0,cooldown:0,dive:0,jump:0,slide:0,windup:0,attempt:null,strike:0};
    this.keys.clear();this.clearActions();
    el('matchEvent').hidden=true;el('disciplineBanner').hidden=true;
    el('goalBanner').hidden=true;el('identity').style.visibility='hidden';
    const overlay=el('subBug');overlay.replaceChildren();
    const label=document.createElement('strong'),badge=document.createElement('img');
    badge.src=crests[lobby.sides[side]];badge.alt='';
    label.append(badge,'SUBSTITUTION  ·  '+this.names[side]);overlay.append(label);
    for(const [index,record] of [fresh,old].entries()){
      const line=document.createElement('div'),card=document.createElement('i'),tag=document.createElement('b');
      card.className='cardArt';paintCard(card,record.profile);
      tag.textContent=index?'↓ OUT':'↑ IN';
      line.append(tag,'#'+record.number+'  '+record.profile.name);overlay.append(line,card);
    }
    overlay.hidden=false;
    this.exchange={old,fresh,elapsed:0,after};
  }
  animateExchange(dt:number){
    const scene=this.exchange!;scene.elapsed+=dt;
    this.broadcast.substitution(this.screen.context,scene.old,scene.fresh,this.colors,scene.elapsed);
    if(scene.elapsed<3.65)return;
    const side=scene.old.side,team=this.sheets[side],slot=team.lineup.indexOf(scene.old.record);
    if(team.replace(slot,scene.fresh.record)){
      this.players[side*11+slot]=scene.fresh;
      if(this.owner===scene.old)this.owner=scene.fresh;
      if(this.seats[side].selected===scene.old)this.seats[side].selected=scene.fresh;
    }
    team.pending.shift();this.exchange=null;el('subBug').hidden=true;el('disciplineBanner').hidden=this.bookingTime<=0;
    el('identity').style.visibility='';this.showMatch(0);
    this.runExchanges(scene.after);
  }
  sheets:TeamSheet[]=[];
  passFrom:Player|null=null;
  shotFrom:Player|null=null;
  menu=new MatchMenu({
    names:()=>this.managementSide?[this.names[1],this.names[0]]:this.names,
    sheets:()=>this.managementSide?[this.sheets[1],this.sheets[0]]:this.sheets,
    facts:()=>this.facts(),
    score:()=>this.names[0]+'  '+this.goals.join(' – ')+'  '+this.names[1]+'  ·  '+Math.floor(this.timePlayed/2)+':'+String(Math.floor(this.timePlayed*30)%60).padStart(2,'0')+' · '+(this.half===1?'1st half':'2nd half'),
    resume:reason=>{
      this.menu.close();sound.ambience(.035);
      if(reason==='interval')this.runExchanges(()=>{
        for(const team of this.sheets)for(const p of team.lineup)p.stamina=Math.min(p.fitnessLimit,p.stamina+12);
        this.half=2;this.lastAttack=null;this.restart(1-this.firstKick);
      });else if(this.dead)this.runExchanges(()=>{});
    },
    restart:()=>this.begin(), exit:()=>this.exitMatch(),
    reposition:(a,b)=>{
      const team=this.sheets[this.managementSide],offset=this.managementSide*11;
      if(a===b||a===0||b===0||team.lineup[a].status==='Sent off'||team.lineup[b].status==='Sent off')return;
      [team.lineup[a],team.lineup[b]]=[team.lineup[b],team.lineup[a]];
      const first=this.players[offset+a],second=this.players[offset+b];
      [first.bx,second.bx]=[second.bx,first.bx];
      [first.by,second.by]=[second.by,first.by];
      first.slot=b;second.slot=a;
      [this.players[offset+a],this.players[offset+b]]=[second,first];
      this.showMatch(0);
    },
    replace:(slot,incoming)=>{this.sheets[this.managementSide].request(slot,incoming)}
  });
  pause(reason:'pause'|'interval'|'full'='pause',side=0){
    if(this.exchange)return;
    this.managementSide=side;this.keys.clear();this.clearActions();sound.ambience(.009);this.menu.open(reason);
  }
  exitMatch(){
    this.exchange=null;el('identity').style.visibility='';this.menu.close();this.active=false;this.keys.clear();this.clearActions();
    document.body.classList.remove('playing');this.screen.clear();
    lobby.show('home');sound.ambience(0);back.hidden=true;
    if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
    else if(fullscreenDocument.webkitFullscreenElement)fullscreenDocument.webkitExitFullscreen?.();
    el('goalBanner').hidden=true;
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
      if(e.code==='KeyJ')this.startPass();
      if(e.code==='KeyI')this.startPass(0,true);
      if(e.code==='KeyK')this.shootOrPoke();
      if(e.code==='KeyL')this.crossOrSlide();
      if(e.code==='KeyQ')this.switchPlayer();
      const flick:Record<string,[number,number]>={KeyF:[-1,0],KeyH:[1,0],KeyT:[0,-1],KeyG:[0,1]};
      if(flick[e.code])this.skillMove(0,...flick[e.code]);
    });
    this.input.keyboard?.on('keyup',(e:KeyboardEvent)=>{
      this.keys.delete(e.code);
      if(e.code==='KeyI'&&!this.menu.box.open)this.releasePass(0,true);
      if(e.code==='KeyJ'&&!this.menu.box.open)this.releasePass();
      if(e.code==='KeyK'&&!this.menu.box.open)this.shoot();
      if(e.code==='KeyL'&&!this.menu.box.open)this.releaseCross();
    });
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown',(p:Phaser.Input.Pointer)=>{
      if(!this.active||this.menu.box.open||this.exchange||this.kickoffDelay>0)return;
      if(p.rightButtonDown())this.shootOrPoke();else this.startPass();
    });
    this.input.on('pointerup',(p:Phaser.Input.Pointer)=>{if(this.menu.box.open)return;if(p.button===2)this.shoot();else if(p.button===0)this.releasePass()});
    window.addEventListener('blur',()=>{this.keys.clear();this.clearActions()});
    // Track movement independently of canvas focus and Phaser's action-key listeners.
    window.addEventListener('keydown',e=>{if(this.active&&!this.menu.box.open&&/^(Key[WASD]|Arrow|Shift)/.test(e.code))this.keys.add(e.code)});
    window.addEventListener('keyup',e=>this.keys.delete(e.code));
    this.ready=true;
  }
  begin(){
    if(!this.ready)return;
    const [a,b]=lobby.sides;
    if(a===b)return;
    this.menu.close();
    this.exchange=null;el('identity').style.visibility='';this.sheets=[new TeamSheet(a),new TeamSheet(b)];
    this.held=[0,0];this.recoveries=[0,0];this.regainSeconds=[0,0];this.xg=[0,0];this.spell=0;this.lastSide=-1;
    this.names=[clubs[a].name,clubs[b].name];
    this.colors=lobby.sides.map((club,i)=>clubs[club].kits[lobby.strips[i]]);
    sound.ambience(.035);this.broadcast.loadGround(clubs[a].kits[0],clubs[b].kits[0]);
    [a,b].forEach((club,side)=>{
      const strip=el(side?'scoreAway':'scoreHome');
      strip.querySelector('img')!.src=crests[club];strip.setAttribute('aria-label',this.names[side]);
      strip.querySelector('span')!.textContent=codes[club];
      strip.style.setProperty('--strip','#'+this.colors[side].toString(16).padStart(6,'0'));
    });
    
    this.celebration=null;this.notice='';this.noticeTime=0;this.lastAttack=null;this.nextSlide=[0,0];this.timePlayed=0;this.half=1;this.goals=[0,0];this.active=true;this.keys.clear();
    document.body.classList.add('playing');back.hidden=false;back.textContent='Pause match';
    this.firstKick=Math.random()<.5?0:1;this.resizeStadium();this.restart(this.firstKick);
  }
  direction(side:number){return (side===0?1:-1)*(this.half===1?1:-1)}
  restart(side:number){
    this.handTime=0;this.runOn=null;
    this.dribbleTouch=null;this.bookingTime=0;
    this.lastSide=-1;this.spell=0;
    sound.ambience(.035);
    this.players=[];this.broadcast.sprites.clear();this.broadcast.centre=this.broadcast.ground.width/2;
    for(let s=0;s<2;s++)formation.slots.forEach(({x,y:lane},i)=>{
      const dir=this.direction(s),y=32+dir*(lane-32)*(field.bottom-field.top)/64;
      const bx=50+dir*(x-50)*(field.right-field.left)/100;
      const buffer=(side===s?3:9.2)+(i===7?5:0);
      const kickoffX=50+dir*Math.min((bx-50)*dir,-buffer);
      const record=this.sheets[s].lineup[i],profile=record.profile;
      this.players.push({record,profile,runSpeed:0,dive:0,diveDir:1,cheering:false,jump:0,slot:i,keeper:i===0,slide:0,cooldown:0,windup:0,attempt:null,x:kickoffX,y,bx,by:y,side:s,number:profile.number,heading:this.direction(s)>0?0:Math.PI,stride:i,moving:false,strike:0});
    });
    this.controlledSide=side;this.clearActions();this.passFrom=null;this.shotFrom=null;this.cross=null;el('goalBanner').hidden=true;el('disciplineBanner').hidden=true;this.scorer=null;this.dead=null;this.lastTouch=side;this.shot=false;
    const homeStarter=this.onPitch().find(p=>p.side===0&&!p.keeper)!;
    const awayStarter=this.onPitch().find(p=>p.side===1&&!p.keeper)!;
    this.owner=side===0?homeStarter:awayStarter;this.owner.x=50;this.owner.y=32;
    this.ball={x:50,y:32,vx:0,vy:0,z:0,vz:0};this.selected=homeStarter;
    this.seats[1].selected=awayStarter;
    this.seats.forEach((seat,i)=>{seat.skillReady=true;seat.skillCooldown=0;seat.facing={x:this.direction(i),y:0};seat.next=null});this.aiTime=1;this.lock=.3;this.clearActions();this.lastKicker=null;
    this.keys.clear();this.kickoffDelay=2;this.noticeTime=0;this.showMatch(0);
  }
  nextSwitch(side:number){
    const seat=this.seats[side];
    if(!this.active||this.exchange||this.celebration||this.kickoffDelay>0||this.dead?.label==='Penalty')return null;
    const target=this.cross?predictLanding(this.ball):this.ball;
    const candidates=this.onPitch().filter(p=>p.side===side&&p!==seat.selected&&
      (!p.keeper||this.owner===p));
    if(!candidates.length)return null;
    // Returning to a teammate on the ball is always useful, including a restart taker.
    if(this.owner?.side===side&&candidates.includes(this.owner))return this.owner;
    candidates.sort((a,b)=>distance(a,target)-distance(b,target)||a.slot-b.slot);
    const previous=seat.next;
    // Keep the preview steady when two teammates are almost equally well placed.
    if(previous&&candidates.includes(previous)&&distance(previous,target)<=distance(candidates[0],target)+1.2)return previous;
    return candidates[0];
  }
  switchPlayer(side=0){
    if(!this.active||this.exchange||this.celebration||this.kickoffDelay>0||this.dead?.label==='Penalty')return;
    const seat=this.seats[side];
    const preview=seat.next;
    const next=preview&&this.onPitch().includes(preview)&&preview.side===side&&preview!==seat.selected?preview:this.nextSwitch(side);
    if(!next)return;
    seat.charge=0;seat.throughHeld=false;seat.passHold=0;seat.passer=null;seat.crossHold=0;seat.crossHolder=null;
    this.mark(next);seat.next=null;seat.next=this.nextSwitch(side);
  }
  closest(side:number,target:{x:number,y:number}){
    return this.onPitch().filter(p=>p.side===side).reduce((a,b)=>distance(a,target)<distance(b,target)?a:b);
  }
  kick(dx:number,dy:number,speed:number,lift=0,fromZ=0){
    this.handTime=0;this.runOn=null;
    if(!this.owner)return;
    this.dribbleTouch=null;
    const norm=Math.hypot(dx,dy)||1;
    this.clearActions();this.controlledSide=this.owner.side;
    this.ball={x:this.ball.x,y:this.ball.y,vx:dx/norm*speed,vy:dy/norm*speed,z:fromZ,vz:lift};
    this.passFrom=null;this.shotFrom=null;this.cross=null;this.scorer=this.owner;this.lastTouch=this.owner.side;this.flight=0;this.shot=false;
    this.owner.heading=Math.atan2(dy,dx);this.owner.strike=.24;this.lastKicker=this.owner;this.owner=null;this.lock=.22;
  }
  startPass(side=0,through=false){
    if(through&&(this.dead||this.owner!==this.seats[side].selected))return;
    if(this.owner?.side!==side||this.celebration||this.dead?.label==='Penalty')return;
    const seat=this.seats[side];seat.passer=this.owner.record;seat.throughHeld=through;seat.passHold=.015;
  }
  releasePass(side=0,through=false){
    const seat=this.seats[side],power=seat.passHold;
    if(through!==seat.throughHeld)return;
    const valid=!!seat.passer&&seat.passer===this.owner?.record;
    seat.passHold=0;seat.passer=null;seat.throughHeld=false;
    if(valid){if(through)this.through(side,power);else this.pass(side,power)}
  }
  pass(side=0,power=.4){
    const seat=this.seats[side];
    const p=this.owner;
    if(!this.active||this.exchange||(this.dead&&this.pendingChanges)||this.celebration||!p||p.side!==side||(!this.dead&&p!==seat.selected))return;
    const mates=this.onPitch().filter(t=>t.side===p.side&&t!==p);
    const cost=(t:Player)=>{
      const d=Math.max(.1,distance(t,p));
      const alignment=((t.x-p.x)*seat.facing.x+(t.y-p.y)*seat.facing.y)/d;
      return d*.38+29*(1-alignment);
    };
    const receiver=this.dead&&seat.selected!==p?seat.selected:mates.reduce((a,b)=>cost(a)<cost(b)?a:b);
    const throwIn=this.dead?.label==='Throw-in';this.dead=null;
    if(throwIn)this.liftPass(p,receiver,receiver,true);else this.deliver(p,receiver,power);
    seat.selected=receiver;seat.facing={x:this.direction(receiver.side),y:0};
  }
  releaseCross(side=0){
    const seat=this.seats[side];
    const p=this.owner,power=seat.crossHold;
    if(this.exchange||(this.dead&&this.pendingChanges)||!p||p.record!==seat.crossHolder||p.side!==side||this.menu.box.open||!this.active){seat.crossHold=0;seat.crossHolder=null;return}
    let aim=seat.facing;
    if(this.dead&&seat.selected!==p){
      const d=Math.max(.01,distance(seat.selected,p));
      aim={x:(seat.selected.x-p.x)/d,y:(seat.selected.y-p.y)/d};
    }else if(!this.dead&&Math.abs(p.y-32)>13&&this.direction(side)*(p.x-50)>8&&aim.x*this.direction(side)>.65){
      // A running winger holding forward gets assistance toward the box.
      const dx=ownGoal(-this.direction(side))-this.direction(side)*9-p.x,dy=32-p.y;
      const length=Math.hypot(dx,dy);aim={x:dx/length,y:dy/length};
    }
    const target=crossTarget(p,aim,power);
    const mates=this.onPitch().filter(t=>t.side===side&&t!==p&&!t.keeper);
    const receiver=this.dead&&seat.selected!==p?seat.selected:mates.reduce((a,b)=>distance(a,target)<distance(b,target)?a:b);
    const throwIn=this.dead?.label==='Throw-in';this.dead=null;
    this.liftPass(p,receiver,target,throwIn);seat.selected=receiver;
    seat.facing={x:this.direction(side),y:0};
  }
  liftPass(p:Player,receiver:Player,target?:{x:number,y:number},throwIn=false){
    const dir=this.direction(p.side);
    const wide=Math.abs(p.y-32)>13 && dir*(p.x-50)>6;
    const route=wide?boxRun(receiver.slot,dir,p.y):receiver;
    const lead=Math.min(1,6/Math.max(.01,distance(route,receiver)));
    const dx=(target?.x??(receiver.x+(route.x-receiver.x)*lead))-p.x;
    const dy=(target?.y??(receiver.y+(route.y-receiver.y)*lead))-p.y;
    const d=Math.hypot(dx,dy),t=clamp(.77+d*.021+.18*(1-quality(p.profile.passing)),.88,2.02);
    const flight=delivery(p,{x:p.x+dx,y:p.y+dy},p.profile.passing,.55,(p.runSpeed-8)/8);
    const z=throwIn?1.8:.1;
    this.kick(flight.x,flight.y,d*.54/(1-Math.exp(-.54*t)),9*t-z/t,z);
    sound.play('pass');this.passFrom=p;p.record.attempts++;
    this.cross={side:p.side,wingY:p.y,receiver};
  }
  receivePass(p:Player){
    this.runOn=null;
    if(!this.passFrom)return;
    if(this.passFrom.side!==p.side)p.record.tackles++;
    else if(this.passFrom.record!==p.record)this.passFrom.record.passes++;
    this.passFrom=null;
  }
  aerialJump(p:Player){
    if(p.cooldown>0||p.jump>0)return;
    p.jump=.44;p.cooldown=.7;
  }
  deliver(p:Player,receiver:Player,power=.5){
    const d=distance(p,receiver), skill=p.profile.passing;
    const lead=receiver.moving?Math.min(d*.07,2):0;
    const aim={x:receiver.x+lead*Math.cos(receiver.heading),y:receiver.y+lead*Math.sin(receiver.heading)};
    const pass=delivery(this.ball,aim,skill,power,(p.runSpeed-8)/8);
    this.kick(pass.x,pass.y,pass.speed);
    sound.play('pass');this.passFrom=p;p.record.attempts++;
  }
  skillMove(side:number,dx:number,dy:number){
    const seat=this.seats[side],p=seat.selected;
    if(!this.active||this.menu.box.open||this.dead||this.celebration||this.exchange||this.kickoffDelay>0||this.handTime>0||this.owner!==p||seat.skillCooldown>0||p.slide>0||p.attempt)return;
    const n=Math.hypot(dx,dy);if(n<.1)return;
    dx/=n;dy/=n;seat.facing={x:dx,y:dy};
    // A skill is a controlled touch, not a pass: ownership and selection stay on this player.
    this.dribbleTouch={player:p,dx,dy,startX:this.ball.x-p.x,startY:this.ball.y-p.y,elapsed:0};
    p.heading=Math.atan2(dy,dx);this.ball.vx=0;this.ball.vy=0;this.ball.vz=0;
    seat.skillCooldown=.48;p.strike=.3;this.clearActions();sound.play('touch');
  }
  controlledTouch(p:Player,normal:{x:number,y:number},dt:number){
    const touch=this.dribbleTouch;
    if(!touch)return normal;
    if(touch.player!==p){this.dribbleTouch=null;return normal}
    touch.elapsed+=dt;
    const range=1.47-.25*quality(p.profile.dribbling);
    const peak={x:touch.dx*range,y:touch.dy*range};
    const recovery=.36-.14*quality(p.profile.dribbling);
    const out=touch.elapsed<.14;
    const t=clamp(out?touch.elapsed/.14:(touch.elapsed-.14)/recovery,0,1),ease=t*t*(3-2*t);
    const from=out?{x:touch.startX,y:touch.startY}:peak;
    const to=out?peak:{x:normal.x-p.x,y:normal.y-p.y};
    const point={x:p.x+from.x+(to.x-from.x)*ease,y:p.y+from.y+(to.y-from.y)*ease};
    this.ball.z=.06*Math.sin(Math.min(1,touch.elapsed/(.14+recovery))*Math.PI);
    if(touch.elapsed>=.14+recovery){this.dribbleTouch=null;this.ball.z=0}
    return point;
  }
  crossOrSlide(side=0){
    if(this.dead?.label==='Penalty')return;
    const seat=this.seats[side];
    if(this.owner?.side===side&&(this.owner===seat.selected||this.dead)){seat.crossHolder=this.owner.record;seat.crossHold=.01}
    else if(this.cross && this.cross.side!==side && this.ball.z>.6)this.aerialJump(seat.selected);
    else this.tackle(seat.selected,'slide');
  }
  shootOrPoke(side=0){
    const seat=this.seats[side];
    if(!this.active||this.celebration||this.exchange||this.kickoffDelay>0)return;
    if(this.dead){if(['Free kick','Penalty'].includes(this.dead.label)&&this.owner?.side===side){if(seat.selected!==this.owner)this.mark(this.owner);seat.charge=.01}return}
    if(this.owner===seat.selected)seat.charge=.01;
    else if(this.cross && this.cross.side===side && this.ball.z>.6)this.aerialJump(seat.selected);
    else if(!this.owner && this.shotFrom?.side!==side && this.ball.z>.65 && this.ball.z<2.5 && this.ball.vz<0 && distance(seat.selected,this.ball)<2.4){
      const z=this.ball.z;this.receivePass(seat.selected);this.owner=seat.selected;seat.selected.jump=.38;
      this.takeShot(seat.selected,seat.facing,.28,z);
    }else this.tackle(seat.selected,'poke');
  }
  takeShot(p:Player,aim:{x:number,y:number},charge:number,fromZ=.12){
    const keeper=this.players[(1-p.side)*11];
    const vector=shotVector(p,this.direction(p.side),aim,keeper,p.profile.shooting,(p.runSpeed-8)/8);
    const power=p.profile.shooting;
    const speed=shotSpeed(p.profile.shooting,power,charge);
    const distanceToGoal=Math.abs((ownGoal(-this.direction(p.side)))-p.x);
    this.xg[p.side]+=clamp(.85*Math.exp(-Math.hypot(distanceToGoal,p.y-32)/17)/(1+Math.abs(p.y-32)/24),.01,.85);
    const time=clamp(-Math.log(Math.max(.08,1-.54*distanceToGoal/(speed*Math.max(.25,Math.abs(vector.x)))))/.54,.09,1.35);
    const targetHeight=.16+Math.min(1.35,charge)*2.55;
    const lift=clamp((targetHeight-fromZ)/time+9*time,0,16);
    this.kick(vector.x,vector.y,speed,lift,fromZ);
    sound.play('shot');this.shot=true;this.shotFrom=p;p.record.shots++;
  }
  shoot(side=0){
    const seat=this.seats[side];
    if(this.active&&!this.exchange&&!this.menu.box.open&&seat.charge>0&&this.owner===seat.selected){
      if(!this.dead)this.takeShot(seat.selected,seat.facing,seat.charge);
      else if(this.dead.delay<=0&&['Free kick','Penalty'].includes(this.dead.label)){
        const penalty=this.dead.label==='Penalty';this.dead=null;
        if(penalty)this.takePenalty(seat.selected,seat.facing,seat.charge);
        else this.takeShot(seat.selected,seat.facing,seat.charge);
      }
    }
    seat.charge=0;
  }
  takePenalty(p:Player,aim:{x:number,y:number},charge:number){
    const dir=this.direction(p.side),goal=ownGoal(-dir),target=32+clamp(aim.y,-1,1)*8;
    const speed=shotSpeed(p.profile.shooting,p.profile.shooting,charge);
    const t=Math.hypot(goal-p.x,target-p.y)/speed;
    this.kick(goal-p.x,target-p.y,speed,(.4+Math.min(1,charge)*2.3)/t+9*t,.1);
    this.shot=true;this.shotFrom=p;p.record.shots++;this.xg[p.side]+=.76;sound.play('shot');
  }
  commitFoul(p:Player,victim:Player,caution:boolean,penalty:boolean){
    p.record.fouls++;
    if(caution||p.record.fouls%3===0)p.record.yellowCards++;
    const booked=caution||p.record.fouls%3===0;
    if(p.record.yellowCards>=2){p.record.status='Sent off';this.sheets[p.side].pending=this.sheets[p.side].pending.filter(c=>c.outgoing!==p.record);this.repairControl()}
    const spot=penalty?penaltySpot(this.direction(victim.side)):victim;
    this.award(penalty?'Penalty':'Free kick',victim.side,spot.x,spot.y);
    if(booked){
      this.bookingTime=5;
      const banner=el('disciplineBanner'),second=p.record.yellowCards>=2;
      banner.classList.toggle('dismissal',second);
      el('bookingType').textContent=second?'SECOND YELLOW · SENT OFF':'YELLOW CARD';
      el('bookingPlayer').textContent='#'+p.number+'  '+p.profile.name;
      el('bookingTeam').textContent=this.names[p.side]+'  ·  '+Math.min(90,Math.floor(this.timePlayed/2)+1)+'′';
      el<HTMLImageElement>('bookingBadge').src=crests[lobby.sides[p.side]];
      banner.hidden=false;
    }
  }
  secureRecovery(p:Player){
    // The winner can steer immediately. A pass or shot resets lock in kick().
    this.lock=.5;this.aiTime=.55;this.dribbleTouch=null;
    p.slide=0;p.strike=0;
    this.clearActions();
    for(const q of this.onPitch()){q.attempt=null;q.windup=0}
  }
  tackle(p:Player,kind:'slide'|'poke'){
    if(this.handTime>0||(this.owner&&this.lock>0)||!this.active||this.celebration||this.dead||p.cooldown>0||this.owner?.side===p.side)return;
    if(kind==='slide')sound.play('slide');
    p.attempt=kind;p.windup=kind==='poke'?.10:.34;
    p.cooldown=kind==='poke'?.55:1.05;
    p.slide=kind==='slide'?.42:0;
    p.strike=.25;
  }
  finishTackle(p:Player,start={x:p.x,y:p.y}){
    const kind=p.attempt;
    p.attempt=null;
    const carrier=this.owner;
    if(this.handTime>0||!kind||!carrier||carrier.side===p.side||this.lock>0)return;
    const dx=Math.cos(p.heading),dy=Math.sin(p.heading);
    if(kind==='slide'){
      const end={x:p.x+dx*.76,y:p.y+dy*.76};
      const hit=slideContact(start,end,carrier,this.ball);
      if(hit==='miss'){
        if(p.windup>0)p.attempt='slide';
        return;
      }
      if(hit==='feet'){
        const foul=foulDecision(start,carrier,this.ball,carrier.heading,kind,this.direction(p.side),end);
        if(foul)this.commitFoul(p,carrier,foul.caution,foul.penalty);
        return;
      }
    }else{
      const tx=this.ball.x-p.x,ty=this.ball.y-p.y;
      const forward=tx*dx+ty*dy;
      if(forward<-.24||forward>1.7+p.profile.defending*.009||Math.abs(ty*dx-tx*dy)>.8)return;
    }
    p.record.tackles++;this.controlledSide=p.side;this.owner=p;this.lastTouch=p.side;this.secureRecovery(p);this.shot=false;
    this.mark(p);
  }
  award(label:string,side:number,x:number,y:number){
    this.handTime=0;this.runOn=null;
    this.dribbleTouch=null;
    this.clearActions();this.cross=null;
    this.passFrom=null;this.shotFrom=null;
    const taker=label==='Goal kick'?this.players[side*11]:this.onPitch().filter(p=>p.side===side&&!p.keeper).reduce((a,b)=>distance(a,{x,y})<distance(b,{x,y})?a:b);
    taker.x=x;taker.y=y;const aimX=label==='Corner'?ownGoal(-this.direction(side))-this.direction(side)*10:50;
    taker.heading=Math.atan2(32-y,(['Free kick','Penalty'].includes(label)?ownGoal(-this.direction(side)):aimX)-x);
    for(const p of this.onPitch()){
      p.attempt=null;p.windup=0;p.slide=0;p.cooldown=0;p.dive=0;p.jump=0;p.moving=false;
      if(label==='Corner'&&p!==taker&&!p.keeper){
        const spot=restartRun(p,taker,label,this.direction(p.side),this.onPitch().filter(q=>q.side!==p.side));
        p.x=clamp(spot.x,field.left+.5,field.right-.5);p.y=clamp(spot.y,field.top+.5,field.bottom-.5);
      }
      if(p.side!==side&&distance(taker,p)<6){
        const angle=taker.heading+(p.slot%5-2)*.24;
        const gap=7+Math.floor(p.slot/5)*2;
        p.x=clamp(x+Math.cos(angle)*gap,field.left+.5,field.right-.5);
        p.y=clamp(y+Math.sin(angle)*gap,field.top+.5,field.bottom-.5);
      }
    }
    this.owner=taker;this.shot=false;this.clearActions();this.ball={x,y,vx:0,vy:0,z:0,vz:0};
    this.lastTouch=side;this.lastKicker=null;this.lock=.5;
    this.dead={label,side,delay:label==='Penalty'?1.2:label==='Free kick'?.65:label==='Corner'?3.2:2};
    if(label==='Free kick'||label==='Penalty')this.placeSetPiece();
    if(label==='Penalty')this.mark(this.players[(1-side)*11]);
    this.mark(taker);
  }
  goal(side:number,player:Player){
    this.dribbleTouch=null;
    this.clearActions();this.cross=null;el('disciplineBanner').hidden=true;this.goals[side]++;sound.ambience(.085);
    if(player.side===side)player.record.goals++;
    if(this.shotFrom?.side===side)this.shotFrom.record.onTarget++;
    this.shotFrom=null;this.passFrom=null;
    const minute=Math.min(90,Math.floor(this.timePlayed/2)+1);
    const label=minute+"′  #"+player.number+" "+player.profile.name+(player.side!==side?" (OG)":"");
    const banner=el('goalBanner');banner.textContent='GOAL   '+label;banner.hidden=false;
    // Shuffle without replacement. Feature the jump early, including across short matches.
    if(!this.poses.length){
      this.poses=[1,2,3,4,5,6,7];
      for(let i=6;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [this.poses[i],this.poses[j]]=[this.poses[j],this.poses[i]];
      }
      this.poses.splice(Math.floor(Math.random()*3),0,0);
      if(this.poses[0]===this.lastCelebration)[this.poses[0],this.poses[1]]=[this.poses[1],this.poses[0]];
    }
    const pose=this.poses.shift()!;this.lastCelebration=pose;
    const hero=player.side===side?player:this.onPitch().find(p=>p.side===side&&!p.keeper)!;
    this.celebration={side,player:hero,remaining:5.4,elapsed:0,pose,label};
    this.owner=null;this.clearActions();this.shot=false;
    this.ball.vx=0;this.ball.vy=0;this.ball.vz=0;this.ball.z=0;
    this.notice="GOAL · "+this.names[side]+" · "+label;this.noticeTime=3;
    for(const p of this.onPitch()){p.cheering=false;p.moving=false}
  }
  animateGoal(dt:number){
    const c=this.celebration!;c.elapsed+=dt;c.remaining=Math.max(0,5.4-c.elapsed);
    if(c.elapsed<2){
      const target={x:ownGoal(-this.direction(c.side))-this.direction(c.side)*3,y:c.player.y<32?field.top+3:field.bottom-3};
      for(const p of this.onPitch())if(p.side===c.side&&!p.keeper){
        this.move(p,(p===c.player?target.x:c.player.x)-p.x,(p===c.player?target.y:c.player.y+(p.slot%3-1)*3)-p.y,16,dt);
      }
      this.showMatch(dt);
    }else{
      this.broadcast.celebrate(this.screen.context,c.player,this.onPitch().filter(p=>p.side===c.side&&p!==c.player&&!p.keeper).slice(0,3),this.colors,c.pose,c.elapsed-2);
    }
    if(c.remaining<=0){this.celebration=null;if(this.lastAttack!==null){el('goalBanner').hidden=true;this.interval()}else this.runExchanges(()=>this.restart(1-c.side))}
  }
  showMatch(dt:number){
    const message=this.handTime>0?'Keeper holding · '+Math.ceil(this.handTime)+' s':this.kickoffDelay>0?'Kick off · '+this.names[this.lastTouch]+' · '+Math.ceil(this.kickoffDelay):
      this.dead?this.dead.label+' · '+this.names[this.dead.side]+(['Free kick','Penalty'].includes(this.dead.label)?(this.dead.delay>0?' · Get ready':' · Aim: left stick / WASD · Hold ○ / B / K to shoot'):' · Pass or cross to restart'):this.noticeTime>0&&!this.celebration?this.notice:'';
    const event=el('matchEvent');event.textContent=message;event.hidden=!message;
    const seconds=Math.floor(this.timePlayed*30);
    el('matchClock').textContent=!this.active?'FT':Math.floor(seconds/60).toString().padStart(2,'0')+':'+
      (seconds%60).toString().padStart(2,'0')+(this.lastAttack===null?'':'+');
    el('scoreNumbers').textContent=this.goals.join(' – ');
    const p=this.selected;
    el('identityName').textContent='#'+p.number+'  '+p.profile.name+' · '+p.profile.overall+' OVR';
    paintCard(el('identityCard'),p.profile);
    el<HTMLMeterElement>('energy').value=p.record.stamina;
    el('energyText').textContent=Math.round(p.record.stamina)+'%'+(p.record.yellowCards?' · 🟨':'');
    const guest=lobby.multiplayer?this.seats[1]:null;
    const guestHud=el('guestIdentity');guestHud.hidden=!guest;
    if(guest){
      const away=guest.selected;
      el('guestName').textContent='#'+away.number+' '+away.profile.name+(away.record.yellowCards?' · 🟨':'');
      el<HTMLMeterElement>('guestEnergy').value=away.record.stamina;
    }
    for(let side=0;side<2;side++)this.seats[side].next=this.human(side)?this.nextSwitch(side):null;
    this.broadcast.render(this.screen.context,this.onPitch(),this.ball,this.owner,this.selected,this.colors,Math.max(this.seats[0].charge,this.seats[0].crossHold,this.seats[0].passHold),dt,this.cross&&this.ball.vz<0&&this.ball.z>.15?predictLanding(this.ball):null,guest?.selected,guest?Math.max(guest.charge,guest.crossHold,guest.passHold):0,this.seats[0].next,this.seats[1].next,this.celebration?.player||this.ball,this.dead?.label==='Corner',this.handTime>0);
  }
  move(p:Player,x:number,y:number,speed:number,dt:number){
    const motion=running(p.profile.pace,p.record.stamina,p.profile.dribbling,this.owner===p);
    const n=Math.hypot(x,y);
    if(n<.10){p.runSpeed=0;return}
    const heading=Math.atan2(y,x);
    const turn=Math.atan2(Math.sin(heading-p.heading),Math.cos(heading-p.heading));
    // Plant the outside foot and brake on a cut, without delaying a change of input.
    const brake=(1-Math.cos(turn))*(.34-.19*motion.agility);
    p.lean=clamp((p.lean??0)+Math.sin(turn)*p.runSpeed/11,-1,1);
    p.runSpeed=Math.min(speed*motion.speed,p.runSpeed*(1-brake)+motion.acceleration*dt);
    const step=Math.min(n,p.runSpeed*dt),before={x:p.x,y:p.y};
    p.x=clamp(p.x+x/n*step,field.left+.3,field.right-.3);p.y=clamp(p.y+y/n*step,field.top+.3,field.bottom-.3);
    const travel=distance(before,p);
    if(!this.celebration&&!this.dead)p.record.distance+=travel;
    if(this.owner===p&&!this.dead&&Math.floor((p.stride+travel*1.45)/5)!==Math.floor(p.stride/5))sound.play('touch');
    // Any positive first step counts. A fixed per-frame cutoff kept resetting
    // acceleration when a fatigued runner started on a fast display.
    p.heading=heading;p.moving=travel>0;p.stride+=travel*1.45;
    if(!this.celebration){
      // Distance run leaves lasting fatigue; a sprint also uses recoverable energy.
      p.record.fitnessLimit=Math.max(46,p.record.fitnessLimit-travel*(speed>=12?.034:.014));
      p.record.stamina=clamp(p.record.stamina+(speed>=12?-travel*.13:dt*.24-travel*.015),0,p.record.fitnessLimit);
    }
  }
  placeSetPiece(){
    const restart=this.dead!,taker=this.owner!,dir=this.direction(taker.side),goal=ownGoal(-dir);
    const penalty=restart.label==='Penalty';
    const defenders=this.onPitch().filter(p=>p.side!==taker.side&&!p.keeper);
    for(const p of this.onPitch()){
      if(p===taker)continue;
      if(p.keeper){if(p.side!==taker.side){p.x=goal-dir*.35;p.y=32}continue}
      if(penalty){p.x=goal-dir*(20+(p.slot%3)*3);p.y=18+(p.slot*3)%28}
      else if(defenders.slice(0,3).includes(p)){
        const dx=goal-taker.x,dy=32-taker.y,n=Math.hypot(dx,dy),lane=defenders.indexOf(p)-1;
        p.x=taker.x+dx/n*9.15-dy/n*lane*1.25;p.y=taker.y+dy/n*9.15+dx/n*lane*1.25;
      }
    }
  }
  moveRestart(dt:number){
    const restart=this.dead!,taker=this.owner!;
    restart.delay-=dt;
    if(restart.label==='Penalty'){
      const keeper=this.players[(1-taker.side)*11];
      const pad=readController(navigator.getGamepads?.()[lobby.pads[keeper.side]??-1]??null);
      if(this.human(keeper.side)){const keyboard=keeper.side===0?Number(this.keys.has('KeyD')||this.keys.has('ArrowRight'))-Number(this.keys.has('KeyA')||this.keys.has('ArrowLeft')):0;const dy=keyboard||(pad?.axes[0]??0);keeper.y=clamp(keeper.y+dy*dt*10,mouth.low+.6,mouth.high-.6)}
      if(!this.human(restart.side)&&restart.delay<=0){this.dead=null;this.takePenalty(taker,{x:this.direction(taker.side),y:Math.random()*1.7-.85},.35+Math.random()*.35)}
      return;
    }
    for(const p of this.onPitch()){
      if(p===taker)continue;
      if(restart.label==='Free kick'&&p.side!==taker.side)continue;
      if(!this.isSelected(p)){
        const spot=restartRun(p,taker,restart.label,this.direction(p.side),this.onPitch().filter(q=>q.side!==p.side));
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
    if(!this.human(restart.side)&&restart.delay<=0){
      const mates=this.onPitch().filter(p=>p.side===1&&!p.keeper&&p!==taker);
      const target=restart.label==='Corner'?boxRun(9,this.direction(1),taker.y):taker;
      const receiver=mates.reduce((a,b)=>distance(a,target)<distance(b,target)?a:b);
      this.dead=null;
      if(restart.label==='Free kick'&&Math.abs(taker.x-ownGoal(-this.direction(taker.side)))<38){this.takeShot(taker,{x:this.direction(taker.side),y:.35},.55);return}
      if(restart.label==='Goal kick')this.deliver(taker,receiver);
      else this.liftPass(taker,receiver,restart.label==='Corner'?target:receiver,restart.label==='Throw-in');
    }
  }
  interval(){
    this.dead=null;this.lastAttack=null;this.notice='';this.noticeTime=0;
    this.timePlayed=90;this.pause('interval');
  }
  readSeat(side:number,pad:ReturnType<typeof readController>|undefined,buttons:boolean[],previous:boolean[],dt:number){
    const seat=this.seats[side],pressed=(i:number)=>buttons[i]&&!previous[i];
    seat.skillCooldown=Math.max(0,seat.skillCooldown-dt);
    const rx=pad?.axes[2]??0,ry=pad?.axes[3]??0,magnitude=Math.hypot(rx,ry);
    if(magnitude<.3)seat.skillReady=true;
    if(magnitude>.7&&seat.skillReady){seat.skillReady=false;this.skillMove(side,Math.abs(rx)>Math.abs(ry)?Math.sign(rx):0,Math.abs(ry)>=Math.abs(rx)?Math.sign(ry):0)}
    if(seat.crossHolder&&seat.crossHolder!==this.owner?.record){seat.crossHold=0;seat.crossHolder=null}
    if(seat.crossHolder)seat.crossHold=Math.min(1,seat.crossHold+dt);
    if(seat.passer!==this.owner?.record){seat.passer=null;seat.throughHeld=false;seat.passHold=0}
    if(seat.passer)seat.passHold=Math.min(1,seat.passHold+dt*(seat.throughHeld?1.25:1));
    if(seat.charge)seat.charge+=dt;
    const key=(...codes:string[])=>Number(side===0&&codes.some(k=>this.keys.has(k)));
    let dx=key('ArrowRight','KeyD')-key('ArrowLeft','KeyA'),dy=key('KeyS','ArrowDown')-key('KeyW','ArrowUp');
    if(!dx&&!dy&&pad&&Math.hypot(pad.axes[0],pad.axes[1])>.2){dx=pad.axes[0];dy=pad.axes[1]}
    if(pressed(4))this.switchPlayer(side);
    const p=seat.selected;
    if((dx||dy)&&this.dead?.label!=='Penalty'&&!p.attempt&&p.slide<=0&&p.dive<=0){
      const n=Math.hypot(dx,dy);seat.facing={x:dx/n,y:dy/n};
      if((this.dead||this.handTime>0)&&p===this.owner)p.heading=Math.atan2(dy,dx);
      else this.move(p,dx*10,dy*10,(key('ShiftLeft','ShiftRight')||buttons[7])?16:11,dt);
    }
    if(this.runOn&&(this.flight>=2.3||this.owner))this.runOn=null;
    if(this.runOn?.receiver===p){
      if(dx||dy)this.runOn=null;
      else if(!this.owner&&this.flight<2.3){
        const target=distance(p,this.runOn)>1?this.runOn:this.ball;
        this.move(p,target.x-p.x,target.y-p.y,16,dt);
      }
    }
    if(this.dead?.label==='Penalty'&&this.owner?.side===side&&(dx||dy)){seat.facing={x:this.direction(side),y:clamp(dy,-1,1)}}
    if(pressed(3))this.startPass(side,true);
    if(!buttons[3]&&previous[3])this.releasePass(side,true);
    if(pressed(0))this.startPass(side);
    if(!buttons[0]&&previous[0])this.releasePass(side);
    if(pressed(1))this.shootOrPoke(side);
    if(pressed(2))this.crossOrSlide(side);
    if(!buttons[1]&&previous[1])this.shoot(side);
    if(!buttons[2]&&previous[2])this.releaseCross(side);
  }
  update(_:number,ms:number){
    if(document.hidden)return;
    const devices=Array.from(navigator.getGamepads?.()||[],readController);
    for(let side=0;side<2;side++){
      const pad=devices[lobby.pads[side]??-1];if(pad)this.padIds[side]=pad.id;
    }
    const hadGuest=lobby.multiplayer;lobby.poll(devices);
    if(this.active)for(let side=0;side<2;side++)if(lobby.pads[side]===null&&this.padIds[side]){
      const replacement=devices.find(p=>p&&p.id===this.padIds[side]&&!lobby.pads.includes(p.index));
      if(replacement){lobby.pads[side]=replacement.index;this.prevButtons=[];this.awayPrevious=[];this.clearActions()}
    }
    if(!this.active&&!this.menu.box.open)return;
    if(hadGuest&&!lobby.multiplayer){
      this.clearActions();this.prevButtons=[];
      if(this.menu.box.open&&this.managementSide===1){this.managementSide=0;this.menu.main()}
    }
    const pad=devices[lobby.pads[0]??-1],awayPad=devices[lobby.pads[1]??-1];
    const away=awayPad?.buttons.map(b=>b.pressed)||[];
    const oldAway=this.awayPrevious;this.awayPrevious=away;
    const buttons=pad?.buttons.map(b=>b.pressed)||[];
    const previous=this.prevButtons;this.prevButtons=buttons;
    const pressed=(i:number)=>buttons[i]&&!previous[i];
    if(this.exchange){this.animateExchange(Math.min(ms/1000,.06));return}
    if(pressed(9)||(away[9]&&!oldAway[9])){
      if(this.menu.box.open)this.menu.back();else this.pause('pause',pressed(9)?0:1);
      return;
    }
    if(this.menu.box.open){
      const driver=this.managementSide&&awayPad?awayPad:pad;
      const menuPress=this.managementSide&&awayPad?(i:number)=>away[i]&&!oldAway[i]:pressed;
      if(this.menu.page==='subs'){
        if(menuPress(12))this.menu.boardMove('up');
        if(menuPress(13))this.menu.boardMove('down');
        if(menuPress(14))this.menu.boardMove('left');
        if(menuPress(15))this.menu.boardMove('right');
      }else{
        if(menuPress(12)||menuPress(14))this.menu.navigate(-1);
        if(menuPress(13)||menuPress(15))this.menu.navigate(1);
      }
      if(menuPress(0))this.menu.choose();
      else if(menuPress(1))this.menu.back();
      if(driver && Math.abs(driver.axes[3]||0)>.25)this.menu.box.scrollTop+=driver.axes[3]*ms*.55;
      return;
    }
    const dt=Math.min(ms/1000,.06);
    if(!(dt>0))return;
    if(this.dribbleTouch&&this.dribbleTouch.player!==this.owner)this.dribbleTouch=null;
    this.repairControl();
    if(this.kickoffDelay>0){
      this.kickoffDelay=Math.max(0,this.kickoffDelay-dt);
      if(this.kickoffDelay===0&&!this.human(1)&&this.owner?.side===1)this.deliver(this.owner,this.onPitch().find(p=>p.side===1&&p!==this.owner&&!p.keeper)!);
      this.showMatch(dt);return;
    }
    if(this.dead&&this.pendingChanges){this.runExchanges(()=>{});return}
    if(this.celebration){this.animateGoal(dt);return}
    if(!this.dead){
      if(this.owner){
        const side=this.owner.side;
        if(side!==this.lastSide){
          if(this.lastSide>=0 && this.held[side]>0){this.recoveries[side]++;this.regainSeconds[side]+=this.spell}
          this.lastSide=side;this.spell=0;
        }
        this.held[side]+=dt;
      }
      this.spell+=dt;
      if(this.half===1&&this.lastAttack===null&&this.timePlayed+dt>=90)
        this.lastAttack=this.owner?.side??this.controlledSide;
      this.timePlayed=Math.min(this.half===1?90:180,this.timePlayed+dt);
    }
    for(const p of this.onPitch()){
      if(!this.dead){
        p.record.seconds+=dt;
        const hx=clamp(Math.floor((p.x-field.left)/(field.right-field.left)*10),0,9);
        const hy=clamp(Math.floor((p.y-field.top)/(field.bottom-field.top)*20),0,19);
        p.record.heat[hy*10+hx]+=dt;
      }
      if(!p.moving){p.runSpeed=0;p.record.stamina=Math.min(p.record.fitnessLimit,p.record.stamina+.34*dt)}
      p.lean=(p.lean??0)*Math.exp(-8*dt);
      p.dive=Math.max(0,p.dive-dt);p.jump=Math.max(0,p.jump-dt);p.moving=false;p.strike=Math.max(0,p.strike-dt)}
    if(!this.dead)this.lock=Math.max(0,this.lock-dt-1e-12);
    this.readSeat(0,pad,buttons,previous,dt);
    if(lobby.multiplayer)this.readSeat(1,awayPad,away,oldAway,dt);
    this.noticeTime-=dt;
    if(this.bookingTime>0){
      this.bookingTime=Math.max(0,this.bookingTime-dt);
      if(!this.bookingTime)el('disciplineBanner').hidden=true;
    }
    for(const p of this.onPitch()){
      p.cooldown=Math.max(0,p.cooldown-dt);
      if(p.slide>0){
        const start={x:p.x,y:p.y},step=Math.min(dt,p.slide);
        const travel=step*(5+10*(p.slide-step/2)/.42);
        p.slide-=step;
        p.x=clamp(p.x+Math.cos(p.heading)*travel,field.left+.2,field.right-.2);
        p.y=clamp(p.y+Math.sin(p.heading)*travel,field.top+.2,field.bottom-.2);
        if(p.attempt==='slide'){
          p.windup-=step;
          this.finishTackle(p,start);
          if(this.dead)break;
        }
      }else if(p.attempt){p.windup-=dt;if(p.windup<=0)this.finishTackle(p)}
    }
    if(this.dead){
      if(this.lastAttack!==null)this.interval();
      else this.moveRestart(dt);
      this.showMatch(dt);return;
    }
    if(this.handTime>0&&this.owner){
      this.handTime-=dt;
      if(this.handTime<=0){
        const p=this.owner,dir=this.direction(p.side);
        this.award('Corner',1-p.side,ownGoal(dir)+dir*.3,p.y<32?field.top+.3:field.bottom-.3);
        this.showMatch(dt);return;
      }
    }
    this.aiTime-=dt;
    const hunters=[0,1].map(side=>this.onPitch().filter(p=>p.side===side&&!p.keeper&&!this.isSelected(p))
      .sort((a,b)=>distance(a,this.ball)-distance(b,this.ball)).slice(0,2));
    const landing=this.cross?predictLanding(this.ball):null;
    const crossDefender=this.cross&&landing?this.onPitch().filter(p=>p.side!==this.cross!.side&&!p.keeper)
      .reduce((a,b)=>distance(a,landing)<distance(b,landing)?a:b):null;
    for(const p of this.onPitch()){
      if(p.keeper&&p.dive>0){
        if(p.dive>.14){
          const destination=p.diveTarget??p.y+p.diveDir*3;
          p.y=clamp(p.y+clamp(destination-p.y,-dt*10,dt*10),field.top,field.bottom);
        }
        continue;
      }
      if(this.isSelected(p)||p.slide>0||p.attempt)continue;
      const dir=this.direction(p.side);
      if(p===this.owner){
        if(p.keeper&&this.aiTime<=0){const mate=this.onPitch().find(q=>q.side===p.side&&q!==p&&!q.keeper)!;this.deliver(p,mate);continue}
        if(p.keeper)continue;
        // Break diagonally into space instead of turning back through the challenger.
        const pressure=this.lock>0&&!p.keeper?this.onPitch().find(q=>q.side!==p.side&&distance(q,p)<4):null;
        if(pressure){
          const lateral=p.y<field.top+5?1:p.y>field.bottom-5?-1:p.y>=pressure.y?1:-1;
          this.move(p,dir*10,lateral*12,13,dt);
        }else this.move(p,dir*18,(32-p.y)*.55,8,dt);
        if(this.aiTime<=0 && Math.abs(p.y-32)>16 && dir*(p.x-50)>22){
          const target=this.onPitch().filter(q=>q.side===p.side&&q!==p&&!q.keeper).sort((a,b)=>Math.abs(a.y-32)-Math.abs(b.y-32))[0];
          if(target!==p){this.liftPass(p,target);continue}
        }
        if(this.aiTime<=0 && Math.abs(p.x-ownGoal(-dir))<27)this.takeShot(p,{x:dir,y:0},.55);
        else if(this.aiTime<=0 && (distance(p,this.selected)<8||this.aiTime< -1.3)){
          const mates=this.onPitch().filter(t=>t.side===p.side&&t!==p&&!t.keeper);
          const opposition=this.onPitch().filter(t=>t.side!==p.side);
          const option=(t:Player)=>Math.min(13,...opposition.map(q=>distance(q,t)))+
            clamp((t.x-p.x)*dir,-14,20)*.55-Math.abs(distance(p,t)-17)*.5;
          const target=mates.reduce((a,b)=>option(a)>option(b)?a:b);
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
        const attacker=this.owner&&this.owner.side!==p.side?this.owner:null;
        const depth=(this.ball.x-goal)*dir;
        if(attacker&&depth<25&&Math.abs(attacker.y-32)<25){
          // Stay between the ball and the centre of the goal while closing the angle.
          // Near the six-yard area, attack the next touch rather than trailing the runner.
          const close=depth<10;
          const lead=close?.14:.25;
          const nextY=attacker.y+Math.sin(attacker.heading)*attacker.runSpeed*lead;
          const nextX=attacker.x+Math.cos(attacker.heading)*attacker.runSpeed*lead;
          const targetDepth=close?Math.max(.6,(nextX-goal)*dir-1):clamp(depth*.44,3,8);
          const fraction=close?1:targetDepth/Math.max(1,depth);
          const targetY=clamp(32+(nextY-32)*fraction,mouth.low-.8,mouth.high+.8);
          this.move(p,goal+dir*targetDepth-p.x,targetY-p.y,close?17:13,dt);
          const reach=distance(p,this.ball);
          if(reach<1.15&&p.cooldown<=0&&this.lock<=0){
            p.diveDir=this.ball.y<p.y?-1:1;p.diveTarget=p.y;p.diveHeight=.55;p.dive=.35;p.cooldown=.65;
            p.record.tackles++;this.owner=p;this.lastTouch=p.side;this.mark(p);
            if(this.inBox(p)&&this.inBox(p,this.ball))this.catchBall(p);
            else {p.dive=0;this.ball.z=0;this.ball.vz=0;this.secureRecovery(p)}
          }
          continue;
        }
        if(!this.owner&&this.lastTouch===p.side){
          if(this.passFrom&&distance(p,this.ball)<10)this.move(p,this.ball.x-p.x,this.ball.y-p.y,8,dt);
          continue;
        }
        const travel=(p.x-this.ball.x)/this.ball.vx;
        // Horizontal velocity decays in flight. Use actual arrival time for a slower ball.
        const arrival=travel>0&&travel<1/.54?-Math.log1p(-.54*travel)/.54:Infinity;
        const approaching=!this.owner&&this.ball.vx*dir<0&&arrival>0&&arrival<1.5;
        const readFlight=approaching&&this.flight>.20+(90-p.profile.overall)*.003;
        const intercept=readFlight?this.ball.y+this.ball.vy*travel:32+(this.ball.y-32)*.55;
        const targetY=clamp(intercept,32-5.4,32+5.4);
        if(readFlight&&arrival<.26&&p.cooldown<=0){
          const gap=Math.abs(intercept-p.y);
          const interceptZ=this.ball.z+this.ball.vz*arrival-9*arrival*arrival;
          if(gap<.65&&interceptZ>1.85&&arrival<.2&&interceptZ<2.7)this.aerialJump(p);
          if(gap>1.1&&gap<5&&intercept>mouth.low-1&&intercept<mouth.high+1){
            p.diveDir=intercept<p.y?-1:1;
            const reach=1.35*Math.min(1,arrival*6);
            p.diveTarget=clamp(intercept-p.diveDir*Math.min(gap,reach),32-5.4,32+5.4);
            p.diveHeight=clamp(interceptZ,.35,2.4);p.dive=.62;p.cooldown=.82;
            continue;
          }
        }
        // Tracking begins as soon as the flight is readable. The keeper can recover across
        // the mouth, but a fast close-range shot still beats their finite travel speed.
        this.move(p,goal+dir*(approaching?2.6:3.5)-p.x,targetY-p.y,readFlight?9.5:8,dt);
      }else if(!this.handTime && !this.cross && hunters[p.side].includes(p) && this.owner?.side!==p.side){
        const carrier=this.owner;
        const primary=hunters[p.side][0]===p;
        const lead=carrier?Math.min(.32,distance(p,carrier)/50):.1;
        const velocity=carrier?{x:Math.cos(carrier.heading)*carrier.runSpeed,y:Math.sin(carrier.heading)*carrier.runSpeed}:{x:this.ball.vx,y:this.ball.vy};
        const targetX=this.ball.x+velocity.x*lead+(primary?0:this.direction(p.side)*-3);
        const targetY=this.ball.y+velocity.y*lead+(primary?0:(p.by<32?-3:3));
        this.move(p,targetX-p.x,targetY-p.y,distance(p,this.ball)>4?16:12,dt);
        if(carrier&&this.lock<=0&&p.cooldown<=0&&this.ball.z<.6){
          const gap=distance(p,this.ball);
          const exposed=distance(p,carrier) > gap+.25;
          const nearBox=(p.x-ownGoal(dir))*dir<18 && Math.abs(p.y-32)<20;
          const slide=primary && (exposed || (gap<3.55 && Math.abs(distance(p,carrier)-gap)<.2 && carrier.runSpeed>8)) && gap>=2.75 && gap<=4.35 &&
            !nearBox && !p.record.yellowCards && this.timePlayed>=this.nextSlide[p.side];
          if(slide || gap<2.55){
            const lead=slide?.085:0;
            p.heading=Math.atan2(this.ball.y+velocity.y*lead-p.y,this.ball.x+velocity.x*lead-p.x);
            this.tackle(p,slide?'slide':'poke');
            if(slide)this.nextSlide[p.side]=this.timePlayed+7;
          }
        }
      }else{
        const possession=this.owner?.side??this.cross?.side??this.lastTouch;
        const attacking=possession===p.side;
        const target=supportRun(p,dir,this.ball,attacking,this.onPitch().filter(q=>q.side!==p.side),!!this.cross);
        const burst=attacking&&p.slot>=7&&dir*(this.ball.x-50)>12&&distance(p,target)>7;
        this.move(p,clamp(target.x,field.left+4,field.right-4)-p.x,target.y-p.y,burst?13:8,dt);
      }
    }
    if(this.handTime>0&&this.owner){
      this.ball.x=this.owner.x;this.ball.y=this.owner.y;this.ball.z=1.25;
    }else if(this.owner){
      this.controlledSide=this.owner.side;
      const p=this.owner,cycle=(p.stride%5)/5;
      const lead=p.moving?.35+(1-cycle)*(p.runSpeed>12?1.95:.85)*(1.24-.36*quality(p.profile.dribbling)):.38;
      const touch=this.controlledTouch(p,{x:p.x+Math.cos(p.heading)*lead,y:p.y+Math.sin(p.heading)*lead},dt);
      const touchX=touch.x,touchY=touch.y;
      this.ball.x=touchX;this.ball.y=touchY;
      if((p.moving||this.dribbleTouch) && (touchY<field.top || touchY>field.bottom)){
        this.award('Throw-in',1-p.side,p.x,touchY<field.top?field.top:field.bottom);
      }else if((p.moving||this.dribbleTouch) && (touchX<field.left || touchX>field.right)){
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
      // A live shot cannot trigger an automated first touch by the shooting side.
      // A parry clears shotFrom, making the rebound available to either side.
      if(this.shotFrom&&b.z<.15&&Math.hypot(b.vx,b.vy)<4.5){
        this.shotFrom=null;this.shot=false;
      }
      const shootingSide=this.shotFrom?.side;
      for(const candidate of this.onPitch()){
        if(candidate.side===shootingSide)continue;
        if(candidate===this.lastKicker&&this.lock>0)continue;
        if(candidate.keeper&&candidate.side!==this.lastTouch&&this.inBox(candidate)&&this.inBox(candidate,b)){
          const t=keeperContact({x:oldX,y:oldY,z:oldZ},b,candidate);
          if(t!==null&&t<when&&(!hit||t<hit.t)){contact=candidate;when=t}
          continue;
        }
        const t=span?clamp(((candidate.x-oldX)*sx+(candidate.y-oldY)*sy)/span,0,1):0;
        if(t>=when || (hit && t>=hit.t))continue;
        const z=oldZ+(b.z-oldZ)*t;
        const jumping=!candidate.keeper && this.cross && candidate.jump>.07 && candidate.jump<.35 && b.vz<0;
        const limit=jumping?2.75:.75;
        if(z>=limit)continue;
        const samePass=this.passFrom?.side===candidate.side;
        const reach=1.05+candidate.profile.dribbling*.003+(samePass?.26:0);
        if(Math.hypot(candidate.x-oldX-sx*t,candidate.y-oldY-sy*t)<reach){
          contact=candidate;when=t;
        }
      }
      if(contact){
        const p=contact,speed=Math.hypot(b.vx,b.vy);
        const turnover=p.side!==this.lastTouch;
        const gloves=p.keeper&&turnover&&this.inBox(p)&&this.inBox(p,b);
        this.receivePass(p);
        if(this.shotFrom){
          if(p.keeper && p.side!==this.shotFrom.side){p.record.saves++;this.shotFrom.record.onTarget++}
          this.shotFrom=null;
        }
        if((!p.keeper||gloves)&&this.cross && b.z>.75 && p.jump>.07 && p.jump<.35 && b.vz<0){
          const attacking=p.side===this.cross.side;
          const underPressure=this.onPitch().some(q=>q.side!==p.side && distance(q,p)<3);
          const z=b.z;this.owner=p;this.cross=null;
          if(p.keeper && !underPressure){
            this.catchBall(p);
          }else if(p.keeper||!attacking){
            this.kick(this.direction(p.side),p.y<32?-.6:.6,p.keeper?33:29,6,z);
            this.notice=p.keeper?'Punched clear':'Headed clear';
          }else{
            const aim=this.isSelected(p)?this.seats[p.side].facing:{x:this.direction(p.side),y:0};
            this.takeShot(p,aim,.28,z);this.notice='Header';
          }
          this.noticeTime=.9;
        }else if(gloves&&speed>22){
          b.x=oldX+sx*when;b.y=oldY+sy*when;b.z=oldZ+(b.z-oldZ)*when;
          this.lastTouch=p.side;this.lastKicker=p;this.lock=.45;this.shot=false;
          b.vy=(b.y>=p.y?1:-1)*speed*.80;b.vx=this.direction(p.side)*speed*.4;b.vz=2.6;
          p.diveDir=b.vy<0?-1:1;p.diveTarget=p.y+p.diveDir*2;p.diveHeight=clamp(b.z,.35,2.4);p.dive=Math.max(p.dive,.47);p.cooldown=.95;
          this.notice='Parried';this.noticeTime=1;
        }else{
          if(gloves){this.catchBall(p);this.showMatch(dt);return}
          this.controlledSide=p.side;this.cross=null;this.owner=p;b.x=p.x;b.y=p.y;b.z=0;b.vz=0;this.lastTouch=p.side;this.lock=.42;this.aiTime=.85;this.shot=false;
          if(turnover)this.secureRecovery(p);
          else if(p.keeper){this.lock=0;p.dive=0;p.jump=0;this.notice='Back pass · Feet';this.noticeTime=.9}
          this.mark(p);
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
    if(this.timePlayed>=180){this.sheets.forEach(t=>t.pending=[]);this.timePlayed=180;this.active=false;back.textContent='Match summary';this.pause('full')}
    this.showMatch(dt);
  }
}
const lobby=new Lobby(()=>scene.begin(),()=>{sound.unlock();enterStadium()},()=>{
  const [home,away]=lobby.sides;return scene.broadcast.loadGround(clubs[home].kits[0],clubs[away].kits[0]);
});
const scene=new Match();
new Phaser.Game({type:Phaser.CANVAS,width:1000,height:584,parent:'pitch',backgroundColor:'#162520',pixelArt:true,scene});

back.onclick=()=>{if(scene.active)scene.pause();else scene.pause('full')};
