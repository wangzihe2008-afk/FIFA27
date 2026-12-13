import { benches, clubs, codes, roles } from './squads';
import { formation } from './formation';
import type { PlayerRecord,TeamSheet } from './matchday';

import {makeSprite} from './broadcast';
const cards=clubs.flatMap((club,i)=>[...club.squad,...benches[i]]);
const portraits=new Map<PlayerRecord['profile'],string>();
const displayed=new WeakMap<HTMLElement,PlayerRecord['profile']>();
function goldCard(p:PlayerRecord['profile']){
  const index=cards.indexOf(p),club=Math.floor(index/18),slot=index%18;
  const role=roles[club]?.[slot]??formation.slots[slot]?.role??benchRoles[club][slot-11];
  const canvas=document.createElement('canvas');canvas.width=288;canvas.height=356;
  const c=canvas.getContext('2d')!;c.scale(2,2);
  const gold=c.createLinearGradient(0,0,132,178);
  ['#ad7126','#ffe7a2','#fff2c6','#d39b41','#ffde86'].forEach((v,i)=>gold.addColorStop(i/4,v));
  c.beginPath();c.moveTo(2,19);c.lineTo(24,5);c.lineTo(121,5);c.lineTo(142,19);
  c.lineTo(142,150);c.lineTo(72,176);c.lineTo(2,150);c.closePath();
  c.fillStyle=gold;c.fill();c.strokeStyle='#fff0b4';c.lineWidth=3;c.stroke();c.clip();
  c.fillStyle='#fff9cd66';
  for(let i=0;i<5;i++){c.save();c.translate(60+i*20,0);c.rotate(.52);c.fillRect(0,-80,5,220);c.restore()}
  const art=makeSprite({profile:p,side:0,number:p.number,keeper:role==='GK',cheering:false,dive:0},clubs[club].kits[0],Math.PI/2,0,false,false);
  c.imageSmoothingEnabled=false;c.drawImage(art,13,6,22,22,40,11,98,98);
  c.fillStyle='#302310';c.textAlign='center';c.font='900 32px Arial';c.fillText(String(p.overall),27,49);
  c.font='bold 15px Arial';c.fillText(role,27,68);
  c.fillStyle='#24241f';c.fillRect(2,106,140,28);c.fillStyle='#ffecaf';c.font='bold 19px Arial';
  c.fillText(p.name.split(' ').slice(-1)[0],72,126,132);
  c.fillStyle='#36240f';c.font='bold 14px Arial';c.fillText(codes[club]+'  ·  #'+p.number,72,151);
  return 'url("'+canvas.toDataURL()+'")';
}
type Profile=PlayerRecord['profile'];
const matchKey=(name:string)=>name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const imported=new Map<Profile,string>();
const byName=new Map<string,Profile|null>();
const byClub=new Map<string,Profile>();
cards.forEach((p,i)=>{
  const name=matchKey(p.name),club=matchKey(clubs[Math.floor(i/18)].name);
  byName.set(name,byName.has(name)?null:p);
  byClub.set(club+'/'+name,p);
});
export function connectCardFolder(){
  const input=document.querySelector<HTMLInputElement>('#cardFiles')!;
  const report=document.getElementById('cardReport')!;
  input.onchange=async()=>{
    const files=Array.from(input.files??[]);input.disabled=true;
    let count=0;
    try{
      for(const file of files){
        if(!/\.(png|webp|jpe?g)$/i.test(file.name))continue;
        const name=matchKey(file.name.replace(/\.[^.]+$/,''));
        const parent=matchKey(file.webkitRelativePath.split('/').slice(-2,-1)[0]??'');
        const p=byClub.get(parent+'/'+name)??byName.get(name);
        if(!p)continue;
        const url=URL.createObjectURL(file),image=new Image();
        image.src=url;
        try{await image.decode()}catch{URL.revokeObjectURL(url);continue}
        const old=imported.get(p);if(old)URL.revokeObjectURL(old);
        imported.set(p,url);count++;report.textContent=count+' loaded';
      }
    }finally{
      input.value='';input.disabled=false;
      report.textContent=imported.size+' custom cards active for this session. '+(files.length-count)+' files skipped.';
    }
  };
}
// Legacy sheet one reserves slot zero. The two Manchester squads use a separate 6×6 sheet.
const legacyMilan=[...clubs.slice(0,2).flatMap(c=>c.squad),...benches.slice(0,2).flat()];
const legacyManchester=cards.slice(36,72);
export function paintCard(el:HTMLElement,profile:Profile){
  const url=imported.get(profile);
  if(displayed.get(el)===profile&&el.dataset.custom===(url??''))return;
  const milan=legacyMilan.indexOf(profile)+1,manchester=legacyManchester.indexOf(profile);
  el.style.backgroundRepeat='no-repeat';
  el.style.backgroundPosition='center';el.style.backgroundSize='contain';
  el.classList.remove('milanSheet','manchesterSheet');
  el.style.backgroundImage='';
  if(url)el.style.backgroundImage='url("'+url+'")';
  else if(milan||manchester>=0){
    const i=milan||manchester,cols=milan?8:6,rows=milan?5:6;
    el.classList.add(milan?'milanSheet':'manchesterSheet');
    el.style.backgroundSize=cols*100+'% '+rows*100+'%';
    el.style.backgroundPosition=(i%cols)/(cols-1)*100+'% '+Math.floor(i/cols)/(rows-1)*100+'%';
  }else{
    if(!portraits.has(profile))portraits.set(profile,goldCard(profile));
    el.style.backgroundImage=portraits.get(profile)!;
  }
  el.dataset.custom=url??'';displayed.set(el,profile);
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
            row.append(this.card(p,side,change||p.status==='Off'?'OFF':(roles[club]?.[idx+11]??benchRoles[club]?.[idx]??"SUB"),change?'off':undefined));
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
