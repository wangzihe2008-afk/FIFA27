// Outfield ratings: EA FC 27 Milano FC / Lombardia FC launch tables. Numbers: 2026–27 club squads.
// Keepers use their own attributes; their outfield values below are gameplay tuning values.
function player(name:string, number:number, overall:number, pace:number, shooting:number, passing:number, dribbling:number, defending:number){
  return {name,number,overall,pace,shooting,passing,dribbling,defending};
}
export const cruyff=player('Johan Cruyff',14,93,90,91,90,94,42); // Base Icon, not a promo card.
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
    player("Diogo Dalot",2,78,85,63,74,77,76),
    player("Harry Maguire",5,82,35,57,70,65,80),
    player("Lisandro Martínez",6,82,67,59,75,75,81),
    player("Luke Shaw",23,79,69,57,78,75,79),
    player("Kobbie Mainoo",37,81,68,69,74,81,73),
    player("Youri Tielemans",18,85,82,77,81,83,65),
    player("Bruno Fernandes",8,89,67,83,89,83,65),
    player("Bryan Mbeumo",19,84,88,84,79,84,49),
    player("Matheus Cunha",10,84,77,85,79,84,44),
    player("Marcus Rashford",9,82,87,82,77,80,33)]},
  {name:'Manchester City',kits:[0x78c9ee,0x283334],squad:[
    player("Gianluigi Donnarumma",1,89,47,18,73,37,30),
    player("Matheus Nunes",27,83,85,70,76,79,73),
    player("Rúben Dias",3,87,59,39,69,69,86),
    player("Marc Guéhi",6,85,82,59,81,83,82),
    player("Joško Gvardiol",24,85,78,71,75,78,84),
    player("Elliot Anderson",5,84,81,76,80,82,64),
    player("Enzo Fernández",17,86,68,75,85,81,73),
    player("Rayan Cherki",10,86,75,75,80,88,21),
    player("Antoine Semenyo",42,85,82,77,81,83,65),
    player("Erling Haaland",9,91,86,91,70,80,45),
    player("Iliman Ndiaye",7,82,79,74,78,80,62)]}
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
    player("Matthijs de Ligt",4,82,62,61,62,67,82),
    player("Noussair Mazraoui",3,80,75,66,76,80,77),
    player("Leny Yoro",15,80,69,41,60,64,79),
    player("Manuel Ugarte",25,77,62,65,72,76,77),
    player("Amad",16,80,85,74,75,83,54),
    player("Benjamin Šeško",30,82,83,80,65,78,46)
  ],
  [
    player("Gerónimo Rulli",28,80,47,18,73,37,30),
    player("Abdukodir Khusanov",45,82,85,39,59,64,77),
    player("Rayan Aït-Nouri",21,81,84,53,76,84,77),
    player("Rico Lewis",82,77,76,54,74,79,73),
    player("Mateo Kovačić",8,81,67,74,81,83,73),
    player("Phil Foden",47,84,81,81,82,89,57),
    player("Jérémy Doku",11,84,91,71,72,87,32)
  ]
];
