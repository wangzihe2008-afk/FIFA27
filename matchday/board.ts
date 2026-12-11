import { benches, clubs, cruyff } from './squads';
import { formation } from './formation';
import type { PlayerRecord,TeamSheet } from './matchday';

// Artwork combines FC 27 FUTWIZ item backs and player faces. Cruyff uses his FUT.GG Base Icon portrait.
// The atlas is ordered like the club and bench lists in squads.ts.
const milanCards=[cruyff,...clubs.slice(0,2).flatMap(c=>c.squad),...benches.slice(0,2).flat()];
const manchesterCards=clubs.slice(2).flatMap((c,i)=>[...c.squad,...benches[i+2]]);
const cards=[...milanCards,...manchesterCards];
export function paintCard(el:HTMLElement,profile:PlayerRecord['profile']){
  const manchester=manchesterCards.indexOf(profile);
  el.classList.toggle('manchesterCard',manchester>=0);
  if(manchester>=0){el.style.backgroundPosition=(manchester%6)*20+'% '+Math.floor(manchester/6)*20+'%';return}
  const index=cards.indexOf(profile);
  el.style.backgroundPosition=(index%8)/7*100+'% '+Math.floor(index/8)/4*100+'%';
}
const benchRoles=[['GK','CB','LB','CB','DM','CM','ST'],['GK','CB','CB','CM','CM','ST','ST'],['GK','CB','RB','CB','DM','RW','ST'],['GK','CB','LB','RB','CM','CAM','LW']];
function node(tag:string,cls:string,text=''){
  const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
}

export class FormationBoard {
  selected:PlayerRecord|null=null;
  hint=node('p','swapHint');
  changes=node('span','changeCount');
  constructor(private body:HTMLElement,private sheets:TeamSheet[],private names:string[],
    private substitute:(slot:number,p:PlayerRecord)=>void,private reposition:(a:number,b:number)=>void,
    private leave:()=>void){}
  control(label:string,act:()=>void){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=act;return b;
  }
  jump(bench:boolean){
    const area=this.body.querySelector(bench?'.benchSection':'.pitchSection')!;
    const first=area.querySelector<HTMLButtonElement>('button[data-player]');
    if(first)first.focus({preventScroll:true});
    area.scrollIntoView({block:'start'});
  }
  draw(focus?:PlayerRecord,message=''){
    const oldScroll=this.body.closest('dialog')!.scrollTop;
    this.body.replaceChildren();
    const nav=node('div','boardNav');
    nav.append(this.control('Back',this.leave),this.control('Starting XI',()=>this.jump(false)),
      this.control('Bench',()=>this.jump(true)),this.changes);
    this.changes.textContent=this.sheets[0].changes+' / 5 used · '+this.sheets[0].pending.length+' queued';
    this.hint.setAttribute('role','status');
    this.hint.textContent=message||'Select two players to swap. You can start on the pitch or the bench.';
    this.body.append(nav,this.hint);
    const team=this.sheets[0];
    team.pending.forEach(change=>{
      this.body.append(this.control('Cancel change · '+change.outgoing.profile.name+' off / '+change.incoming.profile.name+' on',()=>{
        team.pending=team.pending.filter(x=>x!==change);this.selected=null;this.draw();
      }));
    });
    for(const bench of [false,true]){
      const group=node('div','teamPair '+(bench?'benchSection':'pitchSection'));
      this.body.append(group);
      this.sheets.forEach((team,side)=>{
        const panel=node('section','squadPanel');
        const head=node('div','boardHeading');
        head.append(node('h3','',this.names[side]),node('span','',bench?'Bench':formation.name+(side?' · Opponent':' · Your team')));
        panel.append(head);group.append(panel);
        if(bench){
          const row=node('div','benchCards');panel.append(row);
          for(const reserve of team.roster.filter(p=>p.status!=='Playing')){
            const change=team.pending.find(c=>c.incoming===reserve),p=change?.outgoing??reserve;
            const club=clubs.findIndex(c=>c.name===this.names[side]);
            const idx=benches[club].indexOf(p.profile);
            row.append(this.card(p,side,change||p.status==='Off'?'OFF':benchRoles[club][idx],change?'off':undefined));
          }
        }else{
          const pitch=node('div','formationPitch');panel.append(pitch);
          for(const slots of formation.rows){
            const row=node('div','tacticRow');pitch.append(row);
            slots.forEach(slot=>{
              const starter=team.lineup[slot],change=team.pending.find(c=>c.outgoing===starter);
              row.append(this.card(change?.incoming??starter,side,formation.slots[slot].role,change?'on':undefined));
            });
          }
        }
      });
      if(!bench)this.body.append(this.control('Go to bench',()=>this.jump(true)));
    }
    const id=focus?cards.indexOf(focus.profile):-1;
    const target=this.body.querySelector<HTMLButtonElement>('.squadPanel [data-player="'+id+'"]')||
      this.body.querySelector<HTMLButtonElement>('.pitchSection button')!;
    target.focus({preventScroll:true});this.body.closest('dialog')!.scrollTop=oldScroll;
    target.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  card(p:PlayerRecord,side:number,role:string,change?:"on"|"off"){
    const index=cards.indexOf(p.profile),editable=side===0&&p.status!=='Off'&&!this.sheets[side].reserved(p);
    const card=editable?this.control('',()=>this.pick(p)):node('div','');
    card.className='lineupCard';card.dataset.player=String(index);
    const label='#'+p.profile.number+' '+p.profile.name+' · '+role;
    card.title=label;card.setAttribute('aria-label',label+(change?' · Pending '+change:''));
    if(change){card.dataset.change=change;card.tabIndex=-1}
    if(editable)card.setAttribute('aria-pressed',String(this.selected===p));
    const image=node('span','cardArt');
    paintCard(image,p.profile);
    image.setAttribute('aria-hidden','true');
    card.append(image,node('span','slotLabel','#'+p.profile.number+' · '+role));
    if(change)card.append(node('span','changeName',p.profile.name),node('span','changeLabel',change==='on'?'↑ ON':'↓ OFF'));
    const bar=document.createElement('meter');bar.min=0;bar.max=100;bar.low=32;bar.high=65;bar.optimum=100;bar.value=p.stamina;bar.setAttribute('aria-label','Stamina');
    card.append(bar);card.title=label+' · Stamina '+Math.round(p.stamina)+'%';
    return card;
  }
  pick(p:PlayerRecord){
    const team=this.sheets[0],first=this.selected;
    if(!first||first===p){this.selected=first?null:p;this.draw(p,first?'Selection cleared.':p.profile.name+' selected. Choose a second player.');return}
    const a=team.lineup.indexOf(first),b=team.lineup.indexOf(p);
    if(a<0&&b<0){this.selected=p;this.draw(p,p.profile.name+' selected. Choose a player on the pitch.');return}
    if(first.keeper!==p.keeper){this.draw(p,'Choose another goalkeeper for the goalkeeper slot.');return}
    if(a>=0&&b>=0){
      this.reposition(a,b);this.selected=null;this.draw(p,first.profile.name+' and '+p.profile.name+' swapped positions.');return;
    }
    if(team.changes+team.pending.length>=5){this.draw(p,'Five changes are used or queued.');return}
    const incoming=a<0?first:p,outgoing=a<0?p:first;
    this.substitute(a<0?b:a,incoming);this.selected=null;
    this.draw(incoming,'Queued for a stoppage · '+incoming.profile.name+' on / '+outgoing.profile.name+' off');
  }
}
