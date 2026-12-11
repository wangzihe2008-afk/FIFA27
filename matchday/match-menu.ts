import { FormationBoard } from './board';
import { rating, type PlayerRecord, type TeamSheet } from './matchday';

type Reason='pause'|'interval'|'full';
type Actions={
  names:()=>string[], score:()=>string, sheets:()=>TeamSheet[],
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
    this.page=page;this.box.classList.toggle('withBoard',page==='subs');
    this.box.querySelector('h2')!.textContent=title;
    this.box.querySelector('.scoreline')!.textContent=this.actions.score();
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
    this.button('Team sheets',()=>this.roster(0,false));
    this.button('Player ratings',()=>this.roster(0,true));
    this.button('Restart match',this.actions.restart);
    this.button('Exit to Kick Off',this.actions.exit);this.first();
  }
  subs(){
    this.reset('subs','Team management');
    new FormationBoard(this.body,this.actions.sheets(),this.actions.names(),this.actions.replace,
      this.actions.reposition,()=>this.main()).draw();
  }
  boardMove(direction:string){
    const buttons=Array.from(this.body.querySelectorAll<HTMLButtonElement>('button:enabled'));
    const current=document.activeElement as HTMLElement;
    if(!buttons.includes(current as HTMLButtonElement)){buttons[0]?.focus();return}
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
  roster(side:number,ratings:boolean){
    const names=this.actions.names(),team=this.actions.sheets()[side];
    this.reset('roster',ratings?'Player ratings':'Team sheets');
    this.button('Back',()=>this.main());
    this.button('View '+names[1-side],()=>this.roster(1-side,ratings));
    this.label(names[side]);
    const table=document.createElement('table');
    const row=(values:string[],header=false)=>{
      const tr=table.insertRow();
      for(const value of values){
        const cell=document.createElement(header?'th':'td');cell.textContent=value;tr.append(cell);
      }
    };
    row(ratings?['Player','Status','Rating','Goals','Passes¹','Shots²','Ball wins','Saves']:['No.','Player','Status','OVR'],true);
    for(const p of [...team.lineup,...team.roster.filter(x=>x.status!=='Playing')]){
      row(ratings?['#'+p.profile.number+' '+p.profile.name,p.status,rating(p),String(p.goals),p.passes+'/'+p.attempts,p.onTarget+'/'+p.shots,String(p.tackles),String(p.saves)]:[String(p.profile.number),p.profile.name,p.status,String(p.profile.overall)]);
    }
    const wrap=document.createElement('div');wrap.className='statTable';wrap.append(table);this.body.append(wrap);
    if(ratings){const note=document.createElement('p');note.textContent='¹ Completed / attempted    ² On target / attempted';this.body.append(note)}
    this.first();
  }
}
