import { FormationBoard, paintCard } from './board';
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
    buttons[(index+delta+buttons.length)%buttons.length]?.focus();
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
  main(){
    this.reset('main',this.reason==='interval'?'Half-time':this.reason==='full'?'Full-time':'Match paused');
    if(this.reason!=='full')this.button(this.reason==='interval'?'Start second half':'Resume match',()=>this.actions.resume(this.reason));
    if(this.reason!=='full')this.button('Substitutions',()=>this.subs());
    const facts=this.button('Match facts',()=>{this.reset('facts','Match facts · Overview');this.button('Back',()=>this.main());this.facts(false);this.first()});
    const ratings=this.button('Player performance',()=>this.roster(0));
    this.button('Restart match',this.actions.restart);
    this.button('Exit to Kick Off',this.actions.exit);
    const preview=document.createElement('aside');preview.className='matchPreview';this.body.append(preview);
    const update=(b:HTMLElement)=>{
      preview.replaceChildren();
      if(b===ratings){
        const top=this.actions.sheets().flatMap(t=>t.roster).filter(p=>p.status!=='Bench').sort((a,b)=>Number(rating(b))-Number(rating(a))).slice(0,5);
        for(const p of top){const row=document.createElement('p');row.textContent='#'+p.profile.number+'  '+p.profile.name+'   ·   '+rating(p);const face=document.createElement('i');paintCard(face,p.profile);row.prepend(face);preview.append(row)}
      }else this.facts(true,preview);
    };
    this.body.querySelectorAll('button').forEach(b=>{b.onfocus=b.onmouseenter=()=>update(b)});
    this.first();
  }
  facts(compact:boolean,target:HTMLElement=this.body){
    const table=document.createElement('table');table.className='facts';
    const heading=table.insertRow();for(const v of [document.querySelector('#scoreHome span')!.textContent,'Overview',document.querySelector('#scoreAway span')!.textContent])heading.insertCell().textContent=v;
    this.actions.facts().filter((_,i)=>!compact||[0,2,4].includes(i)).forEach(values=>{const row=table.insertRow();for(const v of values)row.insertCell().textContent=v});
    target.append(table);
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
    this.reset('roster','Player performance · Overview');
    this.button('Back',()=>this.main());
    this.button('View '+names[1-side],()=>this.roster(1-side));
    this.label(names[side]);
    const table=document.createElement('table');
    const row=(values:string[],header=false)=>{
      const tr=table.insertRow();
      for(const value of values){
        const cell=document.createElement(header?'th':'td');cell.textContent=value;tr.append(cell);
      }
    };
    row(['Player','Status','Rating','Goals','Passes¹','Shots²','Ball wins','Saves'],true);
    for(const p of [...team.lineup,...team.roster.filter(x=>x.status!=='Playing')]){
      row(['#'+p.profile.number+' '+p.profile.name,p.status,rating(p),String(p.goals),p.passes+'/'+p.attempts,p.onTarget+'/'+p.shots,String(p.tackles),String(p.saves)]);
    }
    const wrap=document.createElement('div');wrap.className='statTable';wrap.append(table);this.body.append(wrap);
    const note=document.createElement('p');note.textContent='¹ Completed / attempted    ² On target / attempted';this.body.append(note)
    this.first();
  }
}
