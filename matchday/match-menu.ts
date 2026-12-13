import { FormationBoard, paintCard } from './board';
import { formation } from './formation';
import { rating, type PlayerRecord, type TeamSheet } from './matchday';

type Reason='pause'|'interval'|'full';
type Actions={
  facts:()=>string[][], names:()=>string[], score:()=>string, sheets:()=>TeamSheet[],
  resume:(reason:Reason)=>void, restart:()=>void, exit:()=>void,
  reposition:(a:number,b:number)=>void,
  replace:(slot:number,incoming:PlayerRecord)=>void
};
export class MatchMenu {
  box=document.querySelector<HTMLDialogElement>('#matchMenu')!;
  body=this.box.querySelector<HTMLElement>('.menuBody')!;
  reason:Reason='pause';
  page='main';
  constructor(private actions:Actions){
    this.box.addEventListener('cancel',e=>{e.preventDefault();this.back()});
    this.box.addEventListener('keydown',e=>{
      if(this.page==='subs' && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();this.boardMove(e.key.slice(5).toLowerCase());return;
      }
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();this.navigate(e.key==='ArrowUp'?-1:1);
      }
    });
  }
  open(reason:Reason){
    this.reason=reason;
    if(!this.box.open)this.box.showModal();
    this.main();
  }
  close(){if(this.box.open)this.box.close()}
  navigate(delta:number){
    const buttons=Array.from(this.body.querySelectorAll<HTMLButtonElement>('button:enabled'));
    const index=buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next=buttons[(index+delta+buttons.length)%buttons.length];next?.focus();next?.scrollIntoView({block:'nearest'});
  }
  choose(){if(this.box.contains(document.activeElement))(document.activeElement as HTMLElement).click()}
  back(){
    if(this.page!=='main'||this.reason==='full'){this.main();return}
    this.actions.resume(this.reason);
  }
  reset(page:string,title:string){
    this.page=page;this.box.dataset.page=page;this.box.classList.toggle('withBoard',page==='subs');
    this.box.querySelector('h2')!.textContent=title;
    const score=this.box.querySelector('.scoreline')!;
    score.replaceChildren(document.querySelector('#scoreHome img')!.cloneNode(),this.actions.score(),document.querySelector('#scoreAway img')!.cloneNode());
    this.body.replaceChildren();this.box.scrollTop=0;
  }
  button(label:string,action:()=>void){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;
    this.body.append(b);return b;
  }
  label(text:string){
    const h=document.createElement('h3');h.textContent=text;this.body.append(h);
  }
  first(){this.body.querySelector('button')?.focus()}
  card(p:PlayerRecord){
    const face=document.createElement('i');face.className='menuCard';paintCard(face,p.profile);face.setAttribute('aria-label',p.profile.name);return face;
  }
  ring(value:string,label:string,side=0,max=100){
    const wrap=document.createElement('div');wrap.className='metricRing';wrap.dataset.side=String(side);
    const circle=document.createElement('strong');circle.textContent=value;
    circle.style.setProperty('--fill',String(Number.parseFloat(value)/max*100||0)+'%');
    const text=document.createElement('span');text.textContent=label;wrap.append(circle,text);return wrap;
  }
  crest(side:number){
    return document.querySelector(side?'#scoreAway img':'#scoreHome img')!.cloneNode() as HTMLImageElement;
  }
  pitch(heat?:number[],slot?:number){
    const canvas=document.createElement('canvas');canvas.className=heat?'heatPitch':'previewPitch';
    canvas.width=heat?340:600;canvas.height=heat?500:230;
    const c=canvas.getContext('2d')!,w=canvas.width,h=canvas.height;
    c.fillStyle='#17352a66';c.fillRect(0,0,w,h);
    if(heat){
      const peak=Math.max(1,...heat);
      for(let y=0;y<20;y++)for(let x=0;x<10;x++){
        const intensity=heat[y*10+x]/peak;if(!intensity)continue;
        c.fillStyle='rgba(0,255,120,'+(.15+intensity*.65)+')';
        c.beginPath();c.ellipse((y+.5)/20*w,(1-(x+.5)/10)*h,w/14,h/15,0,0,Math.PI*2);c.fill();
      }
    }
    c.strokeStyle='#c0cfc899';c.lineWidth=1.5;c.strokeRect(2,2,w-4,h-4);
    c.beginPath();c.moveTo(heat?0:w/2,heat?h/2:0);c.lineTo(heat?w:w/2,heat?h/2:h);c.stroke();
    c.beginPath();c.ellipse(w/2,h/2,heat?w*.17:w*.09,heat?h*.11:h*.28,0,0,Math.PI*2);c.stroke();
    for(const end of [0,1]){
      if(heat){c.strokeRect(w*.2,end?h*.83:0,w*.6,h*.17);c.strokeRect(w*.36,end?h*.94:0,w*.28,h*.06)}
      else{c.strokeRect(end?w*.84:0,h*.19,w*.16,h*.62);c.strokeRect(end?w*.94:0,h*.35,w*.06,h*.30)}
    }
    if(heat)formation.slots.forEach((p,i)=>{
      const x=p.y/64*w,y=(1-p.x/100)*h;
      c.fillStyle=i===slot?'#f3fff8':'#13221b';c.beginPath();c.arc(x,y,i===slot?11:7,0,Math.PI*2);c.fill();c.stroke();
    });
    return canvas;
  }
  main(){
    this.reset('main',this.reason==='interval'?'Half-time':this.reason==='full'?'Full-time':'FIFA27 · Kick Off');
    const nav=document.createElement('nav');nav.className='pauseNav';this.body.append(nav);
    const add=(label:string,action:()=>void)=>{const b=this.button(label,action);nav.append(b);return b};
    if(this.reason!=='full')add(this.reason==='interval'?'Start second half':'Resume match',()=>this.actions.resume(this.reason));
    if(this.reason!=='full')add('Team management',()=>this.subs());
    const facts=add('Match facts',()=>this.factsPage());
    const ratings=add('Player performance',()=>this.roster(0));
    add('Restart match',this.actions.restart);add('Exit to Kick Off',this.actions.exit);
    const preview=document.createElement('aside');preview.className='matchPreview';this.body.append(preview);
    const update=(b:HTMLElement)=>{
      nav.querySelectorAll('button').forEach(button=>button.classList.toggle('selected',button===b));
      preview.replaceChildren();
      if(b===ratings){
        const top=this.actions.sheets().flatMap((t,side)=>t.roster.map(p=>({p,side}))).filter(({p})=>p.status!=='Bench')
          .sort((a,b)=>Number(rating(b.p))-Number(rating(a.p))).slice(0,5);
        for(const {p,side} of top){
          const row=document.createElement('div');row.className='topPlayer';
          const role=document.createElement('span');role.textContent=p.keeper?'GK':formation.slots[Math.max(0,this.actions.sheets()[side].lineup.indexOf(p))].role;
          role.className='playerRole';role.dataset.side=String(side);
          const name=document.createElement('strong');name.textContent=p.profile.name;
          row.append(role,this.card(p),name,this.ring(rating(p),'',side,10));preview.append(row);
        }
      }else this.factsPreview(preview);
    };
    nav.querySelectorAll('button').forEach(b=>{b.onfocus=b.onmouseenter=()=>update(b)});
    this.footer();this.first();
  }
  footer(){
    const foot=document.createElement('div');foot.className='menuFooter';
    foot.textContent='✕ / A / Enter  Select      ○ / B / Esc  Back      ↑ ↓  Navigate';this.body.append(foot);
  }
  factsPreview(target:HTMLElement){
    const facts=this.actions.facts();
    const hero=document.createElement('div');hero.className='possessionPreview';
    for(const side of [0,1]){
      const group=document.createElement('div');const value=document.createElement('strong');value.textContent=facts[0][side*2];
      group.append(this.crest(side),value);hero.append(group);
    }
    const label=document.createElement('span');label.textContent='Possession %';hero.insertBefore(label,hero.lastChild);target.append(hero,this.pitch());
    const table=document.createElement('table');table.className='facts';
    for(const index of [2,4,5]){const row=table.insertRow();for(const value of facts[index])row.insertCell().textContent=value}
    target.append(table);
  }
  factsPage(){
    this.reset('facts','Match facts');this.button('Back',()=>this.main()).className='detailBack';
    const title=document.createElement('h3');title.className='overviewTitle';title.textContent='Overview';this.body.append(title);
    const layout=document.createElement('div');layout.className='factsLayout';this.body.append(layout);
    const facts=this.actions.facts(),teams=this.actions.sheets();
    const totals=teams.map(t=>t.roster.reduce((v,p)=>({passes:v.passes+p.passes,attempts:v.attempts+p.attempts,shots:v.shots+p.shots,onTarget:v.onTarget+p.onTarget}),{passes:0,attempts:0,shots:0,onTarget:0}));
    const percent=(n:number,d:number)=>d?Math.round(n/d*100)+'%':'—';
    for(const side of [0,1]){
      const rings=document.createElement('aside');rings.className='sideMetrics';rings.dataset.side=String(side);
      const t=totals[side];rings.append(this.ring(facts[0][side*2],'Possession',side),this.ring(percent(t.onTarget,t.shots),'Shot accuracy',side),this.ring(percent(t.passes,t.attempts),'Pass accuracy',side));
      layout.append(rings);
    }
    const table=document.createElement('table');table.className='facts fullFacts';
    for(const values of facts){const row=table.insertRow();for(const v of values)row.insertCell().textContent=v}
    layout.insertBefore(table,layout.lastChild);this.footer();this.first();
  }
  subs(){
    this.reset('subs','Team management');
    new FormationBoard(this.body,this.actions.sheets(),this.actions.names(),this.actions.replace,
      this.actions.reposition,()=>this.main()).draw();
  }
  boardMove(direction:string){
    const buttons=Array.from(this.body.querySelectorAll<HTMLButtonElement>('button:enabled'));
    const current=document.activeElement as HTMLElement;
    if(!this.body.contains(current)){buttons[0]?.focus();return}
    const centre=(el:HTMLElement)=>{
      const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};
    };
    const origin=centre(current),vertical=direction==='up'||direction==='down';
    const sign=direction==='up'||direction==='left'?-1:1;
    const options=buttons.filter(b=>b!==current).map(b=>{
      const point=centre(b),dx=point.x-origin.x,dy=point.y-origin.y;
      return {b,forward:sign*(vertical?dy:dx),lateral:Math.abs(vertical?dx:dy)};
    }).filter(v=>v.forward>4 && (vertical || v.lateral<20))
      .sort((a,b)=>(a.forward+a.lateral*.8)-(b.forward+b.lateral*.8));
    options[0]?.b.focus();
  }
  roster(side:number){
    const names=this.actions.names(),team=this.actions.sheets()[side];
    this.reset('roster','Player performance');
    const controls=document.createElement('div');controls.className='performanceNav';this.body.append(controls);
    controls.append(this.button('Back',()=>this.main()),this.button('View '+names[1-side],()=>this.roster(1-side)));
    const layout=document.createElement('div');layout.className='performanceLayout';this.body.append(layout);
    const list=document.createElement('section');list.className='performanceList';
    const hero=document.createElement('div');hero.className='performanceHero';list.append(hero);
    const header=document.createElement('div');header.className='playerRow rowHeading';for(const label of ['POS','PLAYER','RATING','GOALS']){const cell=document.createElement('span');cell.textContent=label;header.append(cell)}list.append(header);
    const rows=document.createElement('div');rows.className='performanceRows';list.append(rows);
    const map=document.createElement('section');map.className='performanceMap';
    const details=document.createElement('section');details.className='performanceDetails';layout.append(list,map,details);
    const select=(p:PlayerRecord,button:HTMLButtonElement)=>{
      rows.querySelectorAll('button').forEach(b=>b.classList.toggle('selected',b===button));
      hero.replaceChildren(this.card(p));const name=document.createElement('strong');name.textContent=p.profile.name;hero.append(name,this.ring(rating(p),'Rating',side,10));
      map.replaceChildren();const title=document.createElement('h3');title.textContent='Overview';
      const caption=document.createElement('p');caption.textContent='Position heat map';map.append(title,this.pitch(p.heat,team.lineup.indexOf(p)),caption);
      details.replaceChildren();const heading=document.createElement('h3');heading.textContent=names[side];details.append(heading);
      const values=[['Goals',p.goals],['Shots',p.shots],['Shots on target',p.onTarget],['Pass attempts',p.attempts],['Pass accuracy',p.attempts?Math.round(p.passes/p.attempts*100)+'%':'—'],['Ball wins',p.tackles],['Saves',p.saves],['Stamina',Math.round(p.stamina)+'%'],['Minutes played',Math.min(90,Math.floor(p.seconds/2))],['Distance covered',(p.distance/1000).toFixed(2)+' km'],['Status',p.status]];
      const table=document.createElement('table');table.className='playerDetails';for(const [label,value] of values){const tr=table.insertRow();tr.insertCell().textContent=String(label);tr.insertCell().textContent=String(value)}details.append(table);
    };
    for(const p of [...team.lineup,...team.roster.filter(p=>p.status==='Off')]){
      const b=document.createElement('button');b.className='playerRow';
      const slot=team.lineup.indexOf(p);const role=slot>=0?formation.slots[slot].role:'OFF';
      for(const value of [role,p.profile.name,rating(p),String(p.goals)]){const span=document.createElement('span');span.textContent=value;b.append(span)}
      b.onfocus=b.onmouseenter=b.onclick=()=>select(p,b);rows.append(b);
    }
    this.footer();const first=rows.querySelector('button')!;first.focus();first.click();
  }
}
