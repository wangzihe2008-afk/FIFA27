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
    player('Marcus Thuram',9,85,86,83,75,81,50)]}
];
