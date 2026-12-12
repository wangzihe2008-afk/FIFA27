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
  classList: { contains() { return false; } }, style: {}, hidden: false };
const context = {
  console, Math, Set, Array, Number, String, Event: class {},
  document: { getElementById() { return { ...element }; }, querySelectorAll() { return []; }, documentElement: element },
  window: element, navigator: { getGamepads() { return []; } },
  Phaser: { Scene: class {}, Math: { Clamp: (value, min, max) => Math.max(min, Math.min(max, value)) } },
  StadiumAudio: class { play() {} ambience() {} }, Broadcast: class { sprites=new Map();ground={width:2840};celebrate() {} },
  MatchMenu: class { box = { open: false }; },
  lobby: { multiplayer: true, poll() {}, pads: [] }, readController: pad => pad, paintCard() {}, crests: []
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
  match.commitFoul(offender,victim,true,false);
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
