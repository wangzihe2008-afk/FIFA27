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
  StadiumAudio: class { play() {} ambience() {} }, Broadcast: class {},
  MatchMenu: class { box = { open: false }; },
  lobby: { multiplayer: true, poll() {}, pads: [] }, readController: pad => pad, paintCard() {}, crests: []
};
for (const file of ['squads', 'football', 'matchday', 'shape', 'movement', 'formation', 'keeper-contact']) {
  Object.assign(context, require('./' + file + '.ts'));
}
let source = fs.readFileSync(__dirname + '/match.ts', 'utf8').replace(/^import .*;\n/gm, '');
source = source.slice(0, source.indexOf('const lobby=new Lobby')) + '\nglobalThis.Match=Match;';
vm.createContext(context);
vm.runInContext(compile(source), context);
function fixture() {
  const match = new context.Match();
  match.active = true;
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
