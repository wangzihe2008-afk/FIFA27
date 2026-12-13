// Outfield ratings: EA FC 27 Milano FC / Lombardia FC launch tables. Numbers: 2026–27 club squads.
// Keepers use their own attributes; their outfield values below are gameplay tuning values.
function player(name:string, number:number, overall:number, pace:number, shooting:number, passing:number, dribbling:number, defending:number){
  return {name,number,overall,pace,shooting,passing,dribbling,defending};
}
export const clubs=[
  {name:'AC Milan',kits:[0xc52a38,0xf5f3ea],squad:[
    player('Mike Maignan',16,87,56,25,81,45,32),
    player('Alexis Saelemaekers',56,80,78,67,76,82,74),
    player('Mario Gila',34,81,85,53,68,75,81),
    player('Matteo Gabbia',46,80,55,35,59,66,82),
    player('Pervis Estupiñán',2,78,73,57,76,78,74),
    player('Adrien Rabiot',12,85,81,79,81,81,78),
    player('Samuele Ricci',4,78,75,62,74,80,74),
    player('Luka Modrić',14,85,65,75,87,86,73),
    player('Christian Pulisic',11,83,87,83,81,84,47),
    player('Gonçalo Ramos',9,80,72,79,65,76,47),
    player('Rafael Leão',10,83,93,79,79,83,30)]},
  {name:'Inter',kits:[0x2456bc,0xe6ebf8],squad:[
    player('Ivan Provedel',49,83,47,19,82,36,29),
    player('Djed Spence',99,80,89,54,71,79,76),
    player('Manuel Akanji',25,83,75,48,70,74,84),
    player('Alessandro Bastoni',95,86,74,47,76,78,86),
    player('Federico Dimarco',32,86,81,78,85,81,80),
    player('Nicolò Barella',23,87,77,78,84,86,81),
    player('Hakan Çalhanoğlu',20,85,68,81,85,82,81),
    player('Piotr Zieliński',7,82,77,77,81,83,70),
    player('Luis Henrique',11,77,90,74,72,78,70),
    player('Lautaro Martínez',10,87,80,88,76,85,51),
    player('Marcus Thuram',9,85,86,83,75,81,50)]},
  {name:'Manchester United',kits:[0xd22538,0xf1eee4],squad:[
    player("Senne Lammens",1,82,47,18,73,37,30),
    player("Diogo Dalot",2,78,78,63,73,74,74),
    player("Harry Maguire",5,82,35,57,69,65,83),
    player("Lisandro Martínez",6,82,66,59,76,75,82),
    player("Luke Shaw",23,79,66,58,78,75,79),
    player("Kobbie Mainoo",37,81,66,70,77,83,78),
    player("Youri Tielemans",18,85,53,79,85,80,76),
    player("Bruno Fernandes",8,89,67,85,92,85,68),
    player("Bryan Mbeumo",19,84,89,83,78,86,49),
    player("Matheus Cunha",10,84,77,86,79,84,44),
    player("Marcus Rashford",9,82,92,83,78,81,33)]},
  {name:'Manchester City',kits:[0x78c9ee,0x283334],squad:[
    player("Gianluigi Donnarumma",1,89,47,18,73,37,30),
    player("Matheus Nunes",27,83,87,70,80,79,78),
    player("Rúben Dias",3,87,58,44,69,69,87),
    player("Marc Guéhi",6,85,69,46,70,72,85),
    player("Joško Gvardiol",24,85,78,70,76,77,85),
    player("Elliot Anderson",5,84,68,71,83,82,81),
    player("Nico González",14,81,65,70,79,77,78),
    player("Rayan Cherki",10,86,74,79,85,91,41),
    player("Antoine Semenyo",42,85,82,85,79,84,46),
    player("Erling Haaland",9,91,87,92,71,80,47),
    player("Savinho",26,80,87,72,76,84,34)]}
];

// 2026–27 club shirt numbers and EA base outfield ratings. First bench slot is the keeper.
export const benches=[
  [
    player('Pietro Terracciano',1,76,41,20,72,40,30),
    player('Koni De Winter',5,75,73,40,60,67,76),
    player('Davide Bartesaghi',33,74,78,58,67,66,70),
    player('Strahinja Pavlović',31,78,72,50,60,70,76),
    player('Ardon Jashari',30,76,75,67,75,73,72),
    player('Yunus Musah',80,73,88,69,71,78,70),
    player('Francesco Camarda',73,66,76,66,51,66,24)
  ],[
    player('Josep Martínez',1,76,26,19,69,40,30),
    player('Benjamin Pavard',28,80,75,66,75,70,81),
    player('Yann Aurel Bisseck',31,78,78,57,64,72,77),
    player('Petar Sučić',8,78,73,71,77,81,64),
    player('Henrikh Mkhitaryan',22,81,69,77,81,82,72),
    player('Ange-Yoan Bonny',14,78,87,76,73,78,33),
    player('Francesco Pio Esposito',94,77,59,78,71,73,38)
  ],
  [
    player("Tom Heaton",22,67,47,18,73,37,30),
    player("Matthijs de Ligt",4,82,60,59,66,67,82),
    player("Noussair Mazraoui",3,80,74,64,76,78,78),
    player("Leny Yoro",15,78,69,41,60,65,79),
    player("Manuel Ugarte",25,77,59,64,71,73,76),
    player("Amad",16,79,83,75,74,83,54),
    player("Benjamin Šeško",30,82,85,82,67,78,46)
  ],
  [
    player("Gerónimo Rulli",28,80,47,18,73,37,30),
    player("Abdukodir Khusanov",45,82,88,39,64,68,83),
    player("Rayan Aït-Nouri",21,81,84,52,76,84,77),
    player("Rico Lewis",82,77,75,55,74,79,74),
    player("Mateo Kovačić",8,81,57,74,80,81,73),
    player("Phil Foden",47,84,77,82,82,88,57),
    player("Jérémy Doku",11,84,91,75,78,88,40)
  ]
];

import { teams } from './league-data';
export const leagueNames=['Serie A','Premier League','Championship','La Liga','La Liga 2','Bundesliga','2. Bundesliga','Ligue 1','Ligue 2','Serie B'];
export const leagueIds=[0,0,1,1],codes=['MIL','INT','MUN','MCI'];
export const roles:string[][]=[];
const numbers=[1,2,4,5,3,6,8,10,7,9,11,13,12,15,16,17,19,21];
const known:Record<string,number>={'Kylian Mbappé':10,'Vini Jr.':7,'Jude Bellingham':5,'Lamine Yamal':10,'Harry Kane':9,'Bukayo Saka':7,'Ousmane Dembélé':10,'Jamal Musiala':10,'Pedri':8,'Raphinha':11};
for(const [league,name,code,home,rows] of teams){
  const reserved=new Set(rows.map(r=>known[r[0]]).filter(Boolean));
  const available=numbers.filter(n=>!reserved.has(n));
  const roster=rows.map(([name,role,overall,pace,shooting,passing,dribbling,defending],i)=>{
    const number=known[name]??(available.includes(numbers[i])?numbers[i]:available[0]);
    if(available.includes(number))available.splice(available.indexOf(number),1);
    return player(name,number,overall,pace,shooting,passing,dribbling,defending);
  });
  roles[clubs.length]=rows.map(r=>r[1]);
  clubs.push({name,kits:[home,[0xf6f5ed,0xffd330,0x72c4eb].includes(home)?0x162846:0xf6f5ed],squad:roster.slice(0,11)});
  benches.push(roster.slice(11));leagueIds.push(league);codes.push(code);
}
export const divisions=leagueNames.map((_,i)=>leagueIds.flatMap((id,j)=>id===i?[j]:[]));
export function adjacent(club:number,direction:number,league=false){
  const id=leagueIds[club],group=divisions[id];
  if(league)return divisions[(id+direction+divisions.length)%divisions.length][0];
  return group[(group.indexOf(club)+direction+group.length)%group.length];
}

import {assignKits} from './kit-data';
clubs.forEach((c,i)=>{c.kits=assignKits(c.name,[...c.squad,...benches[i]])});
