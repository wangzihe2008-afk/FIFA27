// Regression coverage for player switching and action recovery during restarts.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');
const compile = source => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;
require.extensions['.ts'] = (module, file) => module._compile(compile(fs.readFileSync(file, 'utf8')), file);
const element = { addEventListener() {}, dispatchEvent() {}, querySelectorAll() { return []; },
  classList: { toggle() {}, contains() { return false; } }, style: {}, hidden: false };
const hud=new Map();
const context = {
  console, Math, Set, Array, Number, String, Event: class {},
  document: { getElementById(id) { if(!hud.has(id))hud.set(id,{ ...element });return hud.get(id); }, querySelectorAll() { return []; }, documentElement: element },
  window: element, navigator: { getGamepads() { return []; } },
  Phaser: { Scene: class {}, Math: { Clamp: (value, min, max) => Math.max(min, Math.min(max, value)) } },
  StadiumAudio: class { play() {} ambience() {} }, Broadcast: class { sprites=new Map();ground={width:2840};celebrate() {} },
  MatchMenu: class { box = { open: false }; },
  lobby: { multiplayer: true, poll() {}, pads: [], sides:[0,1] }, readController: pad => pad, paintCard() {}, crests: []
};
for (const file of ['squads', 'football', 'matchday', 'shape', 'movement', 'formation', 'keeper-contact', 'discipline']) {
  Object.assign(context, require('./' + file + '.ts'));
}
let source = fs.readFileSync(__dirname + '/match.ts', 'utf8').replace(/^import .*;\n/gm, '');
source = source.slice(0, source.indexOf('const lobby=new Lobby')) + '\nglobalThis.Match=Match;';
vm.createContext(context);
vm.runInContext(compile(source), context);
function fixture() {
  const match = new context.Match();
  match.active = true;
  match.screen={context:{}};
  match.sheets = [new context.TeamSheet(0, false), new context.TeamSheet(1, false)];
  match.showMatch = () => {};
  match.players = match.sheets.flatMap((team, side) => team.lineup.map((record, slot) => ({
    profile: record.profile, record, side, slot, keeper: slot === 0, number: record.profile.number,
    x: side ? 80 : 20, y: slot * 6, bx: side ? 80 : 20, by: slot * 6,
    runSpeed: 0, cooldown: 0, dive: 0, diveDir: 1, jump: 0, slide: 0,
    windup: 0, attempt: null, strike: 0, stride: 0, heading: side ? Math.PI : 0, moving: false
  })));
  match.seats[0].selected = match.players[9];
  match.seats[1].selected = match.players[20];
  match.owner = match.players[20];
  match.aiTime = 100;
  return match;
}
for (const side of [0, 1]) {
  const match = fixture(), seat = match.seats[side];
  match.ball.x = seat.selected.x;
  match.ball.y = seat.selected.y;
  const current = seat.selected;
  seat.next = match.nextSwitch(side);
  assert.ok(seat.next && seat.next !== current, 'nearest current player must not be picked again');
  const preview = seat.next;
  match.switchPlayer(side);
  assert.equal(seat.selected, preview, 'switch must select the displayed preview');
  match.switchPlayer(side);
  assert.notEqual(seat.selected, preview, 'consecutive presses must change selection');
}
{
  const match = fixture(), seat = match.seats[0];
  seat.next = match.nextSwitch(0);
  const preview = seat.next, startX = preview.x;
  match.keys.add('KeyD');
  match.readSeat(0, undefined, [false, false, false, false, true], [], .016);
  assert.equal(seat.selected, preview, 'L1/LB must use the same preview');
  assert.ok(preview.x > startX, 'movement in the switching frame must drive the new player');
}
{
  const match = fixture(), player = match.selected;
  match.dead = { label: 'Throw-in', side: 1, delay: 100 };
  player.cooldown = 1.05;
  player.attempt = 'poke';
  player.windup = .1;
  const startX = player.x;
  match.keys.add('KeyD');
  for (let i = 0; i < 90; i++) match.update(0, 1000 / 60);
  assert.equal(player.attempt, null, 'restart must not leave a tackle pending forever');
  assert.equal(player.cooldown, 0, 'cooldowns must expire during a restart');
  assert.ok(player.x > startX + 3, 'selected player must move after recovery');
}
{
  const match = fixture(), player = match.selected;
  player.cooldown = 1;
  match.keys.add('KeyD');
  const startX = player.x;
  match.readSeat(0, undefined, [], [], .016);
  assert.ok(player.x > startX, 'action cooldown alone must not prevent running');
  player.attempt = 'slide'; player.cooldown = 1; player.slide = .4; player.dive = .3;
  match.award('Corner', 1, 113, -7);
  assert.equal(player.attempt, null);
  assert.equal(player.slide, 0);
  assert.equal(player.cooldown, 0);
  assert.equal(player.dive, 0);
}
console.log('Player switch preview, both sides, controller switching, dead-ball recovery and movement checks passed.');

const keeper={x:110,y:32,dive:0,diveDir:1};
const shot=(y,z)=>context.keeperContact({x:106,y,z},{x:115,y,z},keeper);
assert.notEqual(shot(32,1),null,'a shot into the torso must be blocked');
assert.equal(shot(32.9,1),null,'a shot outside the visible body must pass');
assert.equal(shot(32,2.5),null,'standing keeper must not cover the top corner');
keeper.dive=.4;keeper.diveHeight=.45;
assert.equal(shot(32,2.5),null,'a low dive must leave space above it');
assert.equal(shot(30.8,.5),null,'a right dive must not also save to the left');
assert.notEqual(shot(33.35,.45),null,'a ball reaching the extended glove can be saved');
console.log('Keeper torso, side clearance, high shots, opposite side and glove contact checks passed.');

// Controlled directional touches are edge-triggered, independent for each seat.
for (const side of [0, 1]) for (const direction of [[-1,0],[1,0],[0,-1],[0,1]]) {
  const match=fixture(),p=match.seats[side].selected;
  match.owner=p;match.ball={x:p.x,y:p.y,z:0,vx:0,vy:0,vz:0};
  const pad={axes:[0,0,...direction]};
  match.readSeat(side,pad,[],[],.016);
  assert.equal(match.owner,p,'a flick retains ownership');
  assert.equal(match.seats[side].selected,p);
  const firstTouch=match.dribbleTouch;
  const touched=match.controlledTouch(p,{x:p.x+.38,y:p.y},.14);
  assert.ok((touched.x-p.x)*direction[0]+(touched.y-p.y)*direction[1]>1);
  assert.ok(Math.hypot(touched.x-p.x,touched.y-p.y)<1.5);
  match.seats[side].skillCooldown=0;
  match.readSeat(side,pad,[],[],.016);
  assert.equal(match.dribbleTouch,firstTouch,'holding right stick must not repeat a skill');
  match.readSeat(side,{axes:[0,0,0,0]},[],[],.016);
  match.readSeat(side,pad,[],[],.016);
  assert.notEqual(match.dribbleTouch,firstTouch,'returning to centre rearms the next flick');
  assert.equal(match.owner,p);
}
{
  const match=fixture(),old=match.selected;
  const replacement={...old};match.players[9]=replacement;
  replacement.slide=-.01;replacement.dive=NaN;replacement.runSpeed=NaN;replacement.attempt='poke';replacement.windup=0;
  match.repairControl();assert.equal(match.selected,replacement);
  match.keys.add('KeyD');match.readSeat(0,undefined,[],[],.016);
  assert.ok(replacement.x>old.x,'replacement and stale action state must recover');
}
for(const dir of [1,-1]){
  const goal=context.ownGoal(dir),victim={x:goal+dir*8,y:32},offender={x:victim.x-dir*.8,y:32};
  const ball={x:victim.x+dir*1.5,y:32};
  const decision=context.foulDecision(offender,victim,ball,dir>0?0:Math.PI,'slide',dir);
  assert.equal(decision.penalty,true);assert.equal(decision.caution,true);
  assert.equal(context.foulDecision(offender,victim,offender,0,'slide',dir),null,'ball first is legal');
  victim.x=goal+dir*25;offender.x=victim.x-dir*.8;ball.x=victim.x+dir*1.5;
  assert.equal(context.foulDecision(offender,victim,ball,dir>0?0:Math.PI,'slide',dir).penalty,false);
}
{
  const match=fixture(),offender=match.players[12],victim=match.selected;
  match.names=['AC Milan','Inter'];
  match.commitFoul(offender,victim,true,false);
  assert.equal(hud.get('disciplineBanner').hidden,false);
  assert.ok(hud.get('bookingPlayer').textContent.includes(offender.profile.name));
  assert.ok(hud.get('bookingTeam').textContent.includes('Inter'));
  assert.equal(offender.record.yellowCards,1);assert.equal(match.dead.label,'Free kick');
  match.dead.delay=0;match.shootOrPoke(0);match.shoot(0);
  assert.equal(match.dead,null);assert.equal(match.shot,true);assert.equal(match.owner,null);
  match.commitFoul(offender,victim,true,true);
  assert.equal(offender.record.status,'Sent off');assert.ok(!match.onPitch().includes(offender));
  assert.equal(match.dead.label,'Penalty');
  assert.equal(match.ball.x,context.penaltySpot(match.direction(0)).x);
  const taker=match.owner;match.keys.add('KeyD');match.readSeat(0,undefined,[],[],.016);
  assert.equal(taker.x,match.ball.x,'penalty taker stays on the spot while aiming');
  match.dead.delay=0;match.shootOrPoke(0);match.shoot(0);
  assert.equal(match.dead,null);assert.equal(match.shot,true);
  assert.ok(match.ball.vx>0);
}
{
  const match=fixture();let wide=0,close=0,finished=false;
  match.showMatch=()=>wide++;match.broadcast.celebrate=()=>close++;
  match.runExchanges=()=>{finished=true};
  const scorer=match.selected;match.goal(0,scorer);const before={x:scorer.x,y:scorer.y};
  match.animateGoal(1.9);assert.equal(close,0);assert.equal(wide,1);
  assert.ok(scorer.x!==before.x||scorer.y!==before.y);
  match.animateGoal(.11);assert.equal(close,1,'close-up starts at two seconds regardless of distance');
  match.animateGoal(3.4);assert.equal(match.celebration,null);assert.equal(finished,true);
  const first=match.lastCelebration;match.goal(0,scorer);assert.notEqual(match.lastCelebration,first);
}
const {readController:normalise}=require('./controllers.ts');
{
  const raw={id:'DualSense 054c',index:0,mapping:'',buttons:Array.from({length:18},()=>({pressed:false,value:0})),axes:[.2,.3,.8,-1,0,-.7]};
  assert.deepEqual(normalise(raw).axes,[.2,.3,.8,-.7]);
  const standard={...raw,mapping:'standard'};assert.equal(normalise(standard),standard);
}
console.log('Skills, stale selection recovery, fouls in both directions, two yellows, free kicks, penalties, celebration timing and Sony axes passed.');

{
  const match=fixture();context.lobby.pads=[0,null];
  let connected=true,index=0;
  context.navigator.getGamepads=()=>connected?Array.from({length:index+1},(_,i)=>i===index?{index,id:'DualSense test',axes:[1,0,0,0],buttons:[]}:null):[];
  context.lobby.poll=devices=>{if(context.lobby.pads[0]!==null&&!devices[context.lobby.pads[0]])context.lobby.pads[0]=null};
  match.update(0,16);assert.equal(match.padIds[0],'DualSense test');
  connected=false;match.update(0,16);assert.equal(context.lobby.pads[0],null);
  connected=true;index=2;const x=match.selected.x;match.update(0,16);
  assert.equal(context.lobby.pads[0],2);assert.ok(match.selected.x>x,'reconnected controller resumes movement at its new index');
  context.navigator.getGamepads=()=>[];context.lobby.poll=()=>{};context.lobby.pads=[];
}
{
  const match=fixture();match.owner=null;match.ball={x:50,y:32,z:0,vx:0,vy:0,vz:0};
  match.keys.add('KeyD');
  for(let frame=0;frame<3600;frame++){
    if(frame%90===0){match.keys.clear();match.keys.add(frame%180?'KeyA':'KeyD');match.switchPlayer(0)}
    if(frame%145===0)match.tackle(match.selected,'slide');
    match.update(0,1000/60);
    for(const p of match.onPitch())assert.ok(Number.isFinite(p.x+p.y+p.runSpeed+p.slide+p.dive),'all player state stays finite through a simulated minute');
    assert.ok(match.onPitch().includes(match.selected),'controlled player remains in the active squad');
  }
}
console.log('Controller disconnect/reconnect and a simulated minute of movement, switching and sliding passed.');

// The complete update path must retain possession throughout the touch, without a loose-ball phase.
for(const side of [0,1])for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
  const match=fixture(),p=match.seats[side].selected;
  for(const other of match.players){other.x=other.side===side?10:100;other.y=60;}
  p.x=50;p.y=32;match.owner=p;match.ball={x:50.38,y:32,z:0,vx:0,vy:0,vz:0};
  match.skillMove(side,dx,dy);
  for(let i=0;i<40;i++){
    match.update(0,1000/60);
    assert.equal(match.owner,p,'possession survives every flick/recovery frame');
    assert.equal(match.seats[side].selected,p);
    assert.ok(Math.hypot(match.ball.x-p.x,match.ball.y-p.y)<1.6);
  }
  assert.equal(match.dribbleTouch,null);
  assert.equal(p.record.attempts,0);assert.equal(p.record.shots,0);
  match.skillMove(side,dx,dy);match.shootOrPoke(side);match.shoot(side);
  assert.equal(match.dribbleTouch,null);assert.equal(match.owner,null);assert.equal(match.shot,true,'shooting remains available during a flick');
}
{
  const match=fixture(),carrier=match.selected,defender=match.players[12];
  carrier.x=50;carrier.y=32;match.owner=carrier;match.ball={x:50.38,y:32,z:0,vx:0,vy:0,vz:0};match.lock=0;
  match.skillMove(0,1,0);const pos=match.controlledTouch(carrier,{x:50.38,y:32},.14);Object.assign(match.ball,pos);
  defender.x=match.ball.x+.8;defender.y=match.ball.y;defender.heading=Math.PI;
  match.tackle(defender,'poke');match.finishTackle(defender);
  assert.equal(match.owner,defender,'flicks do not grant tackle immunity');
  match.controlledTouch(defender,defender,.016);assert.equal(match.dribbleTouch,null,'a turnover cancels the old controlled touch');
}
console.log('Flicks retain possession in all directions for both players, preserve shooting, and remain tackleable.');

// A tired player's first step may be smaller than 0.001 pitch units at high refresh
// rates. Test distance over time, including when control passes between AI and a seat.
for (const fps of [60,120,240,360]) {
  const match=fixture(), runner=match.players[10];
  runner.record.stamina=10;
  runner.x=20;runner.y=32;runner.bx=45;runner.by=32;
  match.owner=match.players[20];
  match.owner.x=80;match.owner.y=32;
  match.ball.x=80;match.ball.y=32;
  const runHalfSecond=()=>{
    const before=runner.x;
    for(let i=0;i<fps/2;i++)match.update(0,1000/fps);
    return runner.x-before;
  };
  assert.ok(runHalfSecond()>1, 'tired AI runner must accelerate at '+fps+' Hz');
  match.mark(runner);
  match.update(0,1000/fps);
  match.keys.add('KeyD');
  assert.ok(runHalfSecond()>2.5,'a tired runner must restart after switching at '+fps+' Hz');
  match.keys.clear();
  match.update(0,1000/fps);
  match.mark(match.players[8]);
  assert.ok(runHalfSecond()>1,'returning to AI must not freeze the runner at '+fps+' Hz');
}
{
  const match=fixture(), dismissed=match.players[6];
  dismissed.record.status='Sent off';
  match.owner=null;
  match.ball={x:dismissed.x,y:dismissed.y,vx:12,vy:0,z:0,vz:0};
  match.update(0,1000/60);
  assert.equal(match.owner,null,'a dismissed player cannot trap the ball off screen');
}
console.log('Tired AI and manual movement at 60–360 Hz, control handoffs and dismissed-player collisions passed.');

// Simulate the full clock with human and computer opponents. Check movement
// over a time window as well as valid coordinates on every open-play frame.
function playMatch(fps,club,multi){
  const match=fixture(),pad={index:0,id:'Test',axes:[1,0,0,0],buttons:[]};
  context.lobby.multiplayer=multi;
  context.lobby.pads=multi?[null,0]:[null,null];
  context.navigator.getGamepads=()=>multi?[pad]:[];
  match.sheets=[new context.TeamSheet(club,false),new context.TeamSheet(club+1,false)];
  match.menu.open=reason=>{match.menu.reason=reason;match.menu.box.open=true};
  match.menu.close=()=>match.menu.box.open=false;
  let checked=0,last=0,seed=23;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  context.Math=Object.create(Math);context.Math.random=random;
  const move=match.move.bind(match);
  const slow=new Map();
  match.move=(p,x,y,speed,dt)=>{
    const sx=p.x,sy=p.y;
    move(p,x,y,speed,dt);
    if(match.dead||match.celebration||Math.hypot(x,y)<.11||sx<-13.6||sx>113.6||sy<-7.6||sy>71.6)return;
    const travel=Math.hypot(p.x-sx,p.y-sy);
    if(match.isSelected(p))checked++;
    const n=travel/dt<.4?(slow.get(p)||0)+1:0;
    slow.set(p,n);
    assert.ok(n<fps*.4,'Stalled runner at '+fps+' Hz: '+p.profile.name);
  };
  match.restart(0);
  for(let frame=0;frame<fps*800&&match.active;frame++){
    const t=frame/fps;
    if(match.menu.box.open&&match.menu.reason==='interval'){
      assert.equal(match.timePlayed,90);match.menu.close();match.half=2;match.lastAttack=null;match.restart(1);
    }
    if(match.dead&&match.human(match.dead.side)&&match.dead.delay<0){
      const side=match.dead.side;
      if(match.dead.label==='Penalty'){match.shootOrPoke(side);match.shoot(side)}else match.pass(side);
    }
    if(!match.celebration&&!match.dead&&!match.kickoffDelay&&t>=last){
      last=t+.8;const p=match.selected;
      match.keys.clear();match.keys.add(p.x>88?'KeyA':p.x<14?'KeyD':random()>.5?'KeyD':'KeyA');
      match.keys.add(p.y>32?'KeyW':'KeyS');match.keys.add('ShiftLeft');
      pad.axes=[match.seats[1].selected.x>50?-1:1,match.seats[1].selected.y>32?-1:1,0,0];
      for(const side of multi?[0,1]:[0]){
        if(match.owner?.side===side){
          if(random()<.6)match.pass(side);
          else if(random()<.6)match.takeShot(match.owner,{x:match.direction(side),y:0},.58);
          else match.skillMove(side,0,1);
        }else if(random()<.6)match.switchPlayer(side);
        else match.tackle(match.seats[side].selected,random()<.4?'slide':'poke');
      }
    }
    match.update(0,1000/fps);
    for(const p of match.onPitch())assert.ok(Number.isFinite(p.x+p.y+p.record.stamina+p.record.fitnessLimit+p.stride+p.runSpeed));
    if(match.owner)assert.ok(match.onPitch().includes(match.owner));
  }
  assert.equal(match.menu.reason,'full');assert.equal(match.timePlayed,180);
  assert.ok(checked>fps*75);
  console.log('Full match passed', {fps,club,multi,seconds:match.timePlayed,movementFrames:checked});
}
if(process.argv.includes('--full'))for(const args of [[60,0,false],[120,2,true],[240,156,true],[60,196,false]])playMatch(...args);

// Hold position, power, fatigue, target, and error samples constant across profiles.
{
  const all=context.clubs.flatMap(team=>team.squad);
  function sample(name){
    const p=all.find(p=>p.name===name);
    const shot=context.shotSpeed(p.shooting,p.shooting,.5);
    const start={x:94,y:32},end={x:114,y:32},aim={x:1,y:.4};
    const pass=context.delivery(start,end,p.passing,.5,0,.5);
    const angle=roll=>{
      const v=context.shotVector(start,1,aim,end,p.shooting,0,roll);
      return Math.atan2(v.y,v.x)*180/Math.PI;
    };
    const maxPassError=context.delivery(start,end,p.passing,.5,0,1);
    const sprint=context.running(p.pace,100,p.dribbling,false).speed*16;
    return {name,sprint,shot,pass:pass.speed,shotDeviation:(angle(1)-angle(0))/2,
      passDeviation:20*maxPassError.y/maxPassError.x};
  }
  const [striker,defender,creator,winger]=['Erling Haaland','Harry Maguire','Bruno Fernandes','Rafael Leão'].map(sample);
  assert.ok(striker.shot>defender.shot*1.3&&striker.shot<52);
  assert.ok(striker.shotDeviation<defender.shotDeviation*.4);
  assert.ok(creator.pass>striker.pass*1.1&&creator.pass<35);
  assert.ok(creator.passDeviation<striker.passDeviation*.55);
  assert.ok(winger.sprint>defender.sprint*1.3);
  console.table([striker,defender,creator,winger].map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(2):v]))));
}

// Use actual flight updates. Test the same interception point for both shooting
// directions, a pass, an opposing block, and a genuine loose-ball rebound.
for(const side of [0,1]){
  function flight(){
    const match=fixture(),dir=match.direction(side),p=match.seats[side].selected;
    for(const q of match.players){q.x=20;q.y=60}
    p.x=50;p.y=32;match.ball={x:50,y:32,z:0,vx:0,vy:0,vz:0};match.owner=p;
    const mate=match.players[side*11+7],opponent=match.players[(1-side)*11+3];
    mate.x=50+dir*1.25;mate.y=32;
    return {match,dir,p,mate,opponent};
  }
  {
    const {match,dir,p}=flight();
    match.takeShot(p,{x:dir,y:0},.5);
    for(let i=0;i<6;i++)match.update(0,1000/60);
    assert.equal(match.owner,null);
    assert.equal(match.shotFrom,p);
    assert.ok((match.ball.x-50)*dir>3);
  }
  {
    const {match,dir,p,opponent}=flight();
    opponent.x=50+dir*1.4;opponent.y=32;
    match.takeShot(p,{x:dir,y:0},.5);match.update(0,1000/60);
    assert.equal(match.owner,opponent);
  }
  {
    const {match,p,mate}=flight();
    match.deliver(p,mate,.4);match.update(0,1000/60);
    assert.equal(match.owner,mate);
  }
  {
    const {match,dir,p,mate}=flight();
    const keeper=match.players[(1-side)*11];p.x=context.ownGoal(-dir)-dir*6;match.ball.x=p.x;
    keeper.x=p.x+dir*.65;keeper.y=32;
    match.takeShot(p,{x:dir,y:0},.5);match.ball.z=1;match.update(0,1000/60);
    assert.equal(keeper.record.saves,1);assert.equal(match.shotFrom,null);
    p.x=50;mate.x=match.ball.x;mate.y=match.ball.y;match.ball.z=0;
    match.update(0,1000/60);assert.equal(match.owner,mate,'parried shots remain playable');
  }
}
console.log('Both directions: no teammate trapping a shot, normal pass reception, blocks and rebounds passed.');

{
  const {clubs,adjacent,divisions,TeamSheet}=context;
  assert.equal(clubs.length,198);
  assert.deepEqual(divisions.map(g=>g.length),[20,20,24,20,22,18,18,18,18,20]);
  for(const group of divisions){
    const visited=new Set();let id=group[0];
    for(let j=0;j<group.length;j++){
      visited.add(id);
      const team=new TeamSheet(id);
      assert.equal(team.lineup.length,11);
      assert.equal(team.roster.length,18);
      assert.equal(new Set(team.roster.map(p=>p.profile.number)).size,18,clubs[id].name);
      assert.equal(new Set(team.roster.map(p=>p.profile.name)).size,18,clubs[id].name);
      assert.ok(team.roster.every(p=>p.profile.name&&!p.profile.name.includes('Cruyff')));
      assert.ok(team.replace(0,team.roster[11]));
      assert.ok(team.replace(7,team.roster[13]));
      assert.equal(adjacent(adjacent(id,1),-1),id);
      id=adjacent(id,1);
    }
    assert.equal(visited.size,group.length);assert.equal(id,group[0]);
  }
  const match=fixture();
  for(let i=0;i<25;i++){
    const poses=[];
    for(let j=0;j<8;j++){
      const prev=match.lastCelebration;
      match.goal(0,match.selected);
      assert.notEqual(prev,match.lastCelebration);
      poses.push(match.lastCelebration);
    }
    assert.equal(new Set(poses).size,8);
    assert.ok(poses.slice(0,3).includes(0));
  }
  assert.equal(context.foulDecision({x:4,y:32},{x:4.6,y:32},{x:6,y:32},0,'poke',1),null);
  context.lobby.multiplayer=false;context.lobby.pads=[null,null];context.navigator.getGamepads=()=>[];
  const duel=fixture(),def=duel.players[14],owner=duel.selected;
  duel.owner=owner;owner.x=50;owner.y=32;def.x=54.5;def.y=32;duel.ball={x:51,y:32,z:0,vx:0,vy:0,vz:0};
  duel.update(0,1000/60);assert.equal(def.attempt,'slide');
  console.log('198 lineups, substitutions, navigation, eight poses, standing challenges and AI slides passed.');
}

for(const kind of ['slide','poke'])for(const fps of [60,120,240]){
  context.lobby.multiplayer=true;
  const m=fixture(),winner=m.selected,loser=m.owner;
  winner.x=50;winner.y=32;winner.heading=0;loser.x=52;loser.y=32;
  m.ball={x:51,y:32,z:0,vx:0,vy:0,vz:0};
  m.tackle(winner,kind);m.finishTackle(winner);
  assert.equal(m.owner,winner);assert.equal(winner.slide,0);
  m.keys.add('KeyA');
  for(let frame=1;frame<=fps/2;frame++){
    m.tackle(loser,'poke');assert.equal(loser.attempt,null);
    m.update(0,1000/fps);
    assert.equal(m.owner,winner);
  }
  assert.ok(winner.x<49);
  m.tackle(loser,'poke');assert.equal(loser.attempt,'poke');
  m.takeShot(winner,{x:1,y:0},.6);assert.equal(m.owner,null);
}
console.log('Half-second counter-tackle protection, immediate steering and expiry passed.');

{
  const {clubs,benches}=context;
  const {uniform}=require('./kit-data.ts');
  const {crests,leagueCrests}=require('./crests.ts');
  const {paletteFor,appearances}=require('./appearance.ts');
  assert.equal(crests.length,clubs.length);assert.equal(leagueCrests.length,10);
  assert.deepEqual(clubs[2].kits,[0xd51f35,0x10244d]);
  for(const img of [...crests,...leagueCrests])assert.ok(/^data:image\/(png|webp);base64,/.test(img)&&img.length>600);
  let custom=0;
  clubs.forEach((club,i)=>{
    assert.notEqual(club.kits[0],club.kits[1]);
    for(const p of [...club.squad,...benches[i]]){
      if(appearances[p.name])custom++;
      const [skin,hair,cut]=paletteFor(p.name);
      assert.ok(skin&&hair&&cut);
      for(const colour of club.kits){
        const k=uniform(p,colour);
        for(const field of ['shirt','sleeves','shorts','socks','ink','accent'])assert.ok(Number.isFinite(k[field]),club.name+' '+field);
      }
    }
  });
  console.log('198 crests, ten league marks, 396 kits and '+custom+' custom roster looks passed');
}

{
  const {pitch,frameCamera}=require('./broadcast.ts');
  for(const view of [730,1038,1384])for(const x of [-13.7,113.7])for(const y of [-7.7,71.7]){
    const kick=pitch(x,y),cam=frameCamera(kick,view,.91,true);
    for(const p of [kick,pitch(x<0?-4:104,32)]){
      const sx=view/2+(p.x-cam.x)*.91,sy=292+(p.y-cam.y)*.91;
      assert.ok(sx>45&&sx<view-45&&sy>70&&sy<485,JSON.stringify({x,y,sx,sy}));
    }
  }
  console.log('All corners and penalty spots inside camera margins on three aspect ratios.');
}
for(const fps of [30,60,120,240])for(const dir of [1,-1])for(const first of ['feet','ball','miss','poke','walk']){
  context.lobby.multiplayer=true;
  const m=fixture(),p=m.selected,q=m.owner;
  Object.assign(p,{x:50,y:first==='miss'?33.4:32,heading:dir===1?0:Math.PI});
  Object.assign(q,{x:50+dir*3,y:32,heading:(first==='ball')===(dir===1)?Math.PI:0});
  Object.assign(m.ball,{x:q.x+Math.cos(q.heading)*.38,y:32,z:0});
  if(first!=='walk')m.tackle(p,first==='poke'?'poke':'slide');
  for(let i=0;i<fps*.43&&!m.dead&&m.owner===q;i++)m.update(0,1000/fps);
  assert.equal(p.record.fouls,Number(first==='feet'),first+' at '+fps);
  if(first==='ball')assert.equal(m.owner===p,true,'clean recovery');
  if(first==='feet')assert.equal(m.dead.label,'Free kick');
}
console.log('Live slide contact, miss, standing tackle and walk checks passed at 30–240 Hz.');

context.lobby.multiplayer=true;
for(const side of [0,1])for(const half of [1,2]){
  function receive(back,speed=17,z=0,depth=5){
    const m=fixture();m.half=half;
    const k=m.players[side*11],d=m.direction(side),source=m.seats[back?side:1-side].selected;
    Object.assign(k,{x:context.ownGoal(d)+depth*d,y:32});m.mark(k);
    m.owner=null;m.lastTouch=source.side;m.lastKicker=source;m.lock=.22;
    if(back)m.passFrom=source;else m.shotFrom=source;
    m.ball={x:k.x+.36*d,y:32,z,vx:-d*speed,vy:0,vz:0};
    m.update(0,16);
    return {m,k,d,opponent:m.seats[1-side].selected};
  }
  {
    const {m,k,d,opponent:q}=receive(true,34);
    assert.equal(m.owner===k,true);assert.equal(m.handTime,0);assert.equal(m.ball.z,0);
    Object.assign(q,{x:k.x+d,y:32,heading:d>0?Math.PI:0});
    m.tackle(q,'poke');m.finishTackle(q);assert.equal(m.owner===q,true);
    assert.equal(receive(true,12,1.5).m.owner,null);
    assert.equal(receive(false,12,1.5,22).m.owner,null);
  }
  {
    const {m,k,opponent:q}=receive(false);
    assert.equal(m.owner===k,true);assert.equal(k.record.saves,1);
    for(let i=0;i<90;i++)m.update(0,1000/60);
    assert.ok(m.ball.z>1);assert.equal(m.lock,0);
    for(const action of ['slide','poke']){m.tackle(q,action);assert.equal(q.attempt,null)}
    m.pass(side);assert.equal(m.handTime,0);assert.equal(m.owner,null);
    const timed=receive(false).m;timed.handTime=.001;timed.update(0,16);
    assert.equal(timed.dead.label,'Corner');assert.equal(timed.dead.side,1-side);
  }
  {
    const m=fixture();m.half=half;
    const d=m.direction(side),p=m.seats[side].selected,r=m.players[side*11+8];
    for(const q of m.players){q.x=50-d*25;q.y=60}
    p.x=50;p.y=32;m.owner=p;m.ball.x=50;m.ball.y=32;
    Object.assign(r,{x:50+15*d,y:32,heading:Math.PI/2,runSpeed:12});
    m.seats[side].facing={x:d,y:0};
    m.readSeat(side,null,[false,false,false,true],[],1/60);
    assert.equal(m.owner===p,true);
    m.readSeat(side,null,[],[false,false,false,true],1/60);
    assert.equal(m.owner,null);assert.equal(m.runOn.receiver===r,true);
    assert.ok((m.runOn.x-r.x)*d>3&&m.runOn.y>r.y);
    assert.equal(p.record.attempts,1);assert.ok(m.ball.vx*d>0);
    m.readSeat(side,{axes:[0,-1,0,0]},[],[],1/60);assert.equal(m.runOn,null);
  }
}
console.log('Keeper possession, challenge eligibility, eight-second corners and through balls passed for both sides and halves.');
function weighted(frames,cancel=false){
  const m=fixture(),p=m.selected,r=m.players[8];
  for(const q of m.players){q.x=12;q.y=60}
  m.owner=p;p.x=50;p.y=32;r.x=65;r.y=32;
  m.startPass(0,true);
  for(let i=0;i<frames;i++)m.readSeat(0,null,[],[],1/60);
  if(cancel)m.switchPlayer(0);
  m.releasePass(0,true);
  if(cancel){assert.equal(m.runOn,null);return}
  return [Math.hypot(m.ball.vx,m.ball.vy),m.runOn.x];
}
const weights=[1,20,48,90].map(f=>weighted(f));
for(const i of [0,1]){
  assert.ok(weights[0][i]<weights[1][i]&&weights[1][i]<weights[2][i]);
  assert.ok(Math.abs(weights[2][i]-weights[3][i])<.001);
}
weighted(20,true);console.log('Through-ball speed, lead, cap and cancellation passed',weights);
