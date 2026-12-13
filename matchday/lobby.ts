import {connectCardFolder} from './board';
import {shirtPreview} from './kit-data';
import { clubs,leagueNames,leagueIds,adjacent,divisions } from './squads';
import { crests, leagueCrests } from './crests';
import { makeSprite } from './broadcast';

const get=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;

// Club stars are Kick Off ratings. United's live ATT / MID / DEF match the supplied matchday capture.
const ratings=[[4,80,79,79],[4.5,83,83,81],[4.5,87,83,80],[5,87,84,84]];
const venues=['San Siro','San Siro','Old Trafford','Etihad Stadium'];
const hex=(n:number)=>'#'+n.toString(16).padStart(6,'0');
type Screen='home'|'settings'|'sides'|'teams'|'kits'|'arrival'|'match';
export class Lobby {
  screen:Screen='home';
  sides=[0,1]; strips=[0,0];
  pads:(number|null)[]=[null,null];
  keyboardHome=false;
  editing=0;
  previous=new Map<number,boolean[]>();
  pane=get('lobbyBody');

  constructor(private start:()=>void,private fullscreen:()=>void,private stadium:()=>HTMLCanvasElement){
    connectCardFolder();this.show('home');
    window.addEventListener('keydown',e=>{
      if(this.screen==='match'||e.repeat)return;
      const actions:Record<string,string>={Escape:'back',ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};
      if(actions[e.key]){e.preventDefault();this.action(actions[e.key]);}
      else if(e.key==='Enter'&&!(document.activeElement instanceof HTMLButtonElement)&&!(document.activeElement instanceof HTMLInputElement)){e.preventDefault();this.action('confirm')}
    });
  }
  get multiplayer(){return this.pads[1]!==null}
  button(label:string,action:()=>void,cls=''){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.onclick=action;return b;
  }
  show(page:Screen){
    this.screen=page;get('lobbyHint').textContent='';
    get('lobby').dataset.page=page;this.pane.replaceChildren();
    get('controls').hidden=page!=='settings';
    get('stageTitle').textContent=({home:'',settings:'Settings',sides:'Select sides',teams:'Select clubs',kits:'Select kits',arrival:'Matchday',match:''})[page];
    if(page==='home'){
      const nav=document.createElement('nav');nav.className='homeNav';
      nav.append(this.button('Kick Off',()=>{this.fullscreen();this.show('sides')}),this.button('Settings',()=>this.show('settings')));
      const hero=document.createElement('div');hero.className='heroTitle';hero.innerHTML='<span>CLASSIC MATCH</span><h2>Kick Off</h2>';
      nav.lastElementChild!.addEventListener('focus',()=>{hero.innerHTML='<span>CONTROLS</span><h2>Settings</h2>'});
      nav.firstElementChild!.addEventListener('focus',()=>{hero.innerHTML='<span>CLASSIC MATCH</span><h2>Kick Off</h2>'});
      this.pane.append(nav,hero);nav.querySelector('button')!.focus();return;
    }
    if(page==='settings'){this.pane.append(this.button('Back',()=>this.show('home')));this.pane.querySelector('button')!.focus();return}
    if(page==='match')return;
    if(page==='arrival'){
      const club=this.sides[0];
      this.pane.innerHTML='<div class="arrival"><img alt=""><div><small>HOME GROUND</small><h2></h2><p></p></div></div>';
      const stadium=this.stadium();stadium.className='arrivalStadium';stadium.setAttribute('aria-hidden','true');this.pane.prepend(stadium);
      this.pane.querySelector('img')!.src=crests[club];this.pane.querySelector('h2')!.textContent=venues[club]??clubs[club].name;
      this.pane.querySelector('p')!.textContent=this.sides.map(i=>clubs[i].name).join('  v  ');
      window.setTimeout(()=>{if(this.screen==='arrival'){this.screen='match';this.start()}},1150);return;
    }
    const pair=document.createElement('div');pair.className='sidePair';this.pane.append(pair);
    for(let side=0;side<2;side++){
      const panel=document.createElement('section');panel.className='sidePane';pair.append(panel);
      const club=this.sides[side],home=side===0;
      panel.classList.toggle('current',page==='sides'||this.editing===side);
      const tag=document.createElement('small');tag.className='sideTag';tag.textContent=home?'Home':'Away';panel.append(tag);
      if(page==='sides'){
        const human=home||this.multiplayer;
        const device=human?(this.pads[side]===null?'Keyboard & mouse':'Controller '+(side+1)):'Computer';
        panel.insertAdjacentHTML('beforeend','<div class="device">'+(human?(this.pads[side]===null?'⌨':'<i class="padIcon" aria-label="Controller"><b>✚</b><em>⠿</em></i>'):'AI')+'</div><h2>'+(human?'Player '+(side+1):'AI opponent')+'</h2><p>'+device+'</p>');
      }else if(page==='teams'){
        const league=leagueIds[club];
        const mean=(a:number,b:number)=>Math.round(clubs[club].squad.slice(a,b).reduce((sum,p)=>sum+p.overall,0)/(b-a));
        const rank=ratings[club]??[Math.max(1,Math.min(5,Math.round((mean(0,11)-46)/4)/2)),mean(8,11),mean(5,8),mean(0,5)];
        panel.innerHTML+='<h2>'+clubs[club].name+'</h2>';
        const clubRow=this.selector(side,'club',d=>this.cycleClub(side,d));
        const img=document.createElement('img');img.className='clubBadge';img.alt=clubs[club].name;img.src=crests[club];clubRow.insertBefore(img,clubRow.lastChild);panel.append(clubRow);
        const stats=document.createElement('div');stats.className='clubStats';
        stats.innerHTML='<div class="stars" aria-label="'+rank[0]+' stars"><span style="width:'+rank[0]*20+'%">★★★★★</span>★★★★★</div><dl>'+['ATT','MID','DEF'].map((s,i)=>'<div><dt>'+s+'</dt><dd>'+rank[i+1]+'</dd></div>').join('')+'</dl>';panel.append(stats);
        const leagues=this.selector(side,'league',d=>this.cycleLeague(side,d));leagues.classList.add('leagueRow');
        const brand=document.createElement('span');brand.className='leagueBrand';brand.innerHTML='<img alt=""><b>'+leagueNames[league]+'</b>';brand.querySelector('img')!.src=leagueCrests[league];
        leagues.insertBefore(brand,leagues.lastChild);panel.append(leagues);
      }else{
        const kit=this.strips[side],profile=clubs[club].squad[9];
        const figure=makeSprite({profile,side,number:profile.number,keeper:false,cheering:false,dive:0},clubs[club].kits[kit],home?1.14:2.0,0,false,false);
        figure.className='kitFigure';figure.setAttribute('aria-label',profile.name+' wearing the '+(kit?'away':'home')+' kit');
        panel.append(figure);const carousel=this.selector(side,'kit',()=>this.cycleKit(side));
        const rack=document.createElement('span');rack.className='kitRack';
        for(const k of [1-kit,kit,1-kit]){
          const shirt=document.createElement('i');shirt.style.backgroundColor=hex(clubs[club].kits[k]);shirt.style.backgroundImage=shirtPreview(profile,clubs[club].kits[k]);
          shirt.style.backgroundSize='100% 100%';rack.append(shirt);
        }
        carousel.insertBefore(rack,carousel.lastChild);panel.append(carousel);
        panel.insertAdjacentHTML('beforeend','<h3>'+clubs[club].name+'</h3><p>'+(kit?'Away kit':'Home kit')+'</p>');
      }
    }
    const footer=document.createElement('div');footer.className='lobbyFoot';this.pane.append(footer);
    footer.append(this.button('Back',()=>this.back()));
    if(page==='sides'){
      if(!this.pads.some(p=>p!==null))footer.append(this.button(this.keyboardHome?'Keyboard selected':'Use keyboard for home',()=>{this.keyboardHome=!this.keyboardHome;this.show('sides')}));
      const msg=document.createElement('span');msg.textContent='Press × / A on a controller to join.';footer.append(msg);
    }
    if(page==='teams'){
      const i=this.sides[this.editing],group=divisions[leagueIds[i]];
      const count=document.createElement('span');count.textContent=(group.indexOf(i)+1)+' / '+group.length+' clubs · 90s per half';footer.append(count);
    }
    if(page==='teams'||page==='kits'){
      const hint=document.createElement('span');hint.textContent=page==='teams'?'← → Club   ·   ↑ ↓ League':'← → Change kit';
      footer.append(hint);
    }
    footer.append(this.button(page==='sides'?'Continue':page==='kits'&&this.editing===1?'Start match':this.editing?'Confirm away':'Confirm home',()=>this.next(),'primary'));
    footer.querySelector<HTMLElement>('.primary')!.focus({preventScroll:true});
  }
  selector(side:number,label:string,change:(direction:number)=>void){
    const row=document.createElement('div');row.className='picker '+label;
    for(const sign of ['‹','›']){
      const b=this.button(sign,()=>change(sign==="‹"?-1:1));b.setAttribute('aria-label',(side?'Away ':'Home ')+label+(sign==='‹'?' previous':' next'));
      b.disabled=side!==this.editing;row.append(b);
    }
    return row;
  }
  cycleClub(side:number,d=1){this.sides[side]=adjacent(this.sides[side],d);this.show('teams')}
  cycleLeague(side:number,d=1){this.sides[side]=adjacent(this.sides[side],d,true);this.show('teams')}
  cycleKit(side:number){this.strips[side]^=1;this.show('kits')}
  next(){
    if(this.screen==='sides'){this.editing=0;this.show('teams');return}
    if(this.screen==='teams'){
      if(!this.editing){this.editing=1;if(this.sides[0]===this.sides[1])this.sides[1]=adjacent(this.sides[0],1)}
      else if(this.sides[0]!==this.sides[1]){this.editing=0;
        const [a,b]=this.sides.map(id=>clubs[id].kits);
        this.strips=[0,b[0]===a[0]?1:0];
        this.show('kits');return}
      else {get('lobbyHint').textContent='Choose two different clubs.';return}
      this.show('teams');return;
    }
    if(this.screen==='kits'){if(!this.editing){this.editing=1;this.show('kits')}else{this.fullscreen();this.show('arrival')}}
  }
  back(){
    if(this.screen==='settings'||this.screen==='sides')this.show('home');
    else if(this.screen==='teams'||this.screen==='kits'){
      if(this.editing){this.editing=0;this.show(this.screen)}
      else if(this.screen==='teams')this.show('sides');else{this.editing=1;this.show('teams')}
    }
  }
  action(key:string){
    get('lobbyHint').textContent='';
    if(key==='back'){this.back();return}
    if(this.screen==='home'||this.screen==='settings'){
      if(key==='confirm'){(document.activeElement as HTMLElement)?.click();return}
      if(this.screen==='settings'){
        const select=get<HTMLSelectElement>('inputGuide');
        select.selectedIndex=1-select.selectedIndex;select.dispatchEvent(new Event('change'));return;
      }
      const list=Array.from(this.pane.querySelectorAll('button'));list[(list.indexOf(document.activeElement as HTMLButtonElement)+1)%list.length]?.focus();return;
    }
    if(key==='confirm'){this.next();return}
    if(this.screen==='teams'){
      if(key==='left'||key==='right')this.cycleClub(this.editing,key==='left'?-1:1);else this.cycleLeague(this.editing,key==='up'?-1:1);
    }else if(this.screen==='kits'&&(key==='left'||key==='right'))this.cycleKit(this.editing);
  }
  poll(devices:(Pick<Gamepad,'index'|'id'|'axes'|'buttons'>|null)[]){
    const visible=this.screen!=='match';
    if(this.screen==='sides'){
      const hint=get('lobbyHint');
      const names=devices.filter(d=>d!==null).map(d=>d!.id||'Controller');
      const message=names.length?'Detected · '+names.join(' / '):'Press a controller button to make it visible to the browser.';
      if(hint.textContent!==message)hint.textContent=message;
    }
    for(let side=0;side<2;side++){
      const id=this.pads[side];
      if(id!==null&&!devices[id]){this.pads[side]=null;this.previous.delete(id);if(this.screen==='sides')this.show('sides')}
    }
    for(const pad of devices){
      if(!pad)continue;
      const buttons=pad.buttons.map(b=>b.pressed);
      const now=[buttons[0],buttons[1],buttons[14]||pad.axes[0]<-.55,buttons[15]||pad.axes[0]>.55,buttons[12]||pad.axes[1]<-.55,buttons[13]||pad.axes[1]>.55];
      const before=this.previous.get(pad.index)||[];this.previous.set(pad.index,now);
      if(!visible)continue;
      let side=this.pads.indexOf(pad.index);
      if(side<0&&now[0]&&!before[0]&&(this.screen==='home'||this.screen==='sides')){
        side=this.pads.findIndex((p,i)=>p===null&&(!this.keyboardHome||i===1));
        if(side<0)continue;this.pads[side]=pad.index;
        if(this.screen==='sides'){this.show('sides');continue}
      }
      if(side<0&&this.screen!=='home'&&this.screen!=='settings')continue;
      if(side===1&&((this.screen==='teams'||this.screen==='kits')&&this.editing!==1))continue;
      const keys=['confirm','back','left','right','up','down'];
      const i=now.findIndex((v,i)=>v&&!before[i]);if(i>=0)this.action(keys[i]);
    }
  }
}
