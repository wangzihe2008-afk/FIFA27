import { benches, clubs, cruyff } from './squads';

export type Profile = typeof cruyff;
export type PlayerRecord = {
  profile:Profile, keeper:boolean, status:'Playing'|'Bench'|'Off',
  goals:number, attempts:number, passes:number, shots:number, onTarget:number, tackles:number, saves:number
};

export class TeamSheet {
  lineup:PlayerRecord[];
  roster:PlayerRecord[];
  changes=0;
  constructor(club:number, icon:boolean){
    const starters=clubs[club].squad.map(p=>p);
    if(icon)starters[club===0?7:9]=cruyff;
    this.roster=[...starters,...benches[club]].map((profile,i)=>({
      profile, keeper:i===0||i===11, status:i<11?'Playing':'Bench',
      goals:0, attempts:0, passes:0, shots:0, onTarget:0, tackles:0, saves:0
    }));
    this.lineup=this.roster.slice(0,11);
  }
  eligible(slot:number){
    const outgoing=this.lineup[slot];
    return this.roster.filter(p=>p.status==='Bench' && p.keeper===outgoing.keeper);
  }
  replace(slot:number,incoming:PlayerRecord){
    if(this.changes>=5 || !this.eligible(slot).includes(incoming))return false;
    this.lineup[slot].status='Off';
    incoming.status='Playing';
    this.lineup[slot]=incoming;
    this.changes++;
    return true;
  }
}

export function rating(p:PlayerRecord){
  if(p.status==='Bench')return '—';
  const passing=Math.min(.8,p.passes*.09)-Math.min(.6,(p.attempts-p.passes)*.07);
  const attack=p.goals*1.25+Math.min(.6,p.onTarget*.13)-Math.min(.4,(p.shots-p.onTarget)*.04);
  const defence=Math.min(1.4,p.tackles*.3)+Math.min(1.8,p.saves*.35);
  return Math.min(10,Math.max(1,6+passing+attack+defence)).toFixed(1);
}
