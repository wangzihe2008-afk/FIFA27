// Pixel-art colours under neutral pitch lighting, matched to the squad portraits.
type Cut='crop'|'fade'|'curls'|'part'|'swept'|'braids'|'locks'|'buzz'|'bun'|'high'|'bald';
type Palette=readonly [skin:number,hair:number,cut:Cut];
export const appearances:Record<string,Palette>={
  'Mike Maignan':[0x9c624b,0x211b1c,'fade'],
  'Alexis Saelemaekers':[0xdab094,0x73553f,'part'],
  'Mario Gila':[0xc89e80,0x211b19,'fade'],
  'Matteo Gabbia':[0xd3a287,0x70482d,'crop'],
  'Pervis Estupiñán':[0x935d42,0x241d1b,'fade'],
  'Adrien Rabiot':[0xd4a489,0x322922,'buzz'],
  'Samuele Ricci':[0xd1a185,0x352621,'part'],
  'Luka Modrić':[0xd8ab8e,0x986343,'swept'],
  'Christian Pulisic':[0xcda083,0x37281e,'curls'],
  'Gonçalo Ramos':[0xd1a37f,0x28221f,'curls'],
  'Rafael Leão':[0x8c553e,0x271e1c,'braids'],
  'Ivan Provedel':[0xcba17e,0x4c3b29,'crop'],
  'Djed Spence':[0x8c553c,0x1a1618,'locks'],
  'Manuel Akanji':[0xad7758,0x272120,'braids'],
  'Alessandro Bastoni':[0xddb6a2,0x2b211d,'curls'],
  'Federico Dimarco':[0xd4ad8c,0xc4aa78,'buzz'],
  'Nicolò Barella':[0xcfa588,0x604736,'part'],
  'Hakan Çalhanoğlu':[0xc99a77,0x2b211d,'crop'],
  'Piotr Zieliński':[0xd5ab91,0x605043,'part'],
  'Luis Henrique':[0xaf7c60,0x372b23,'curls'],
  'Lautaro Martínez':[0xbc8f71,0x27201b,'fade'],
  'Marcus Thuram':[0x79503b,0x221d1c,'crop'],
  'Pietro Terracciano':[0xcea68a,0x382c25,'curls'],
  'Koni De Winter':[0xb77e58,0x312521,'crop'],
  'Davide Bartesaghi':[0xd1a488,0x29201b,'curls'],
  'Strahinja Pavlović':[0xd5ae99,0x5c4134,'buzz'],
  'Ardon Jashari':[0xc79778,0x392922,'part'],
  'Yunus Musah':[0x8f5c41,0x32251f,'buzz'],
  'Francesco Camarda':[0xd5a185,0x655144,'buzz'],
  'Josep Martínez':[0xd4ad91,0x806449,'part'],
  'Benjamin Pavard':[0xcaa085,0x4e382a,'curls'],
  'Yann Aurel Bisseck':[0x80513c,0x251b19,'braids'],
  'Petar Sučić':[0xdcbaa3,0x46362e,'crop'],
  'Henrikh Mkhitaryan':[0xc99b76,0x32251e,'buzz'],
  'Ange-Yoan Bonny':[0x794b37,0x241c1b,'buzz'],
  'Francesco Pio Esposito':[0xd8b49d,0x876348,'part'],
  'Johan Cruyff':[0xd9b397,0x59432f,'swept'],
  "Senne Lammens":[0xdbb695,0x7b542f,'crop'],
  "Diogo Dalot":[0xc29a7e,0x332820,'crop'],
  "Harry Maguire":[0xd6ae91,0x48372a,'crop'],
  "Lisandro Martínez":[0xc69a76,0x302720,'crop'],
  "Luke Shaw":[0xd5a88b,0x594231,'crop'],
  "Kobbie Mainoo":[0x85533f,0x272023,'crop'],
  "Youri Tielemans":[0xaf815d,0x38302a,'crop'],
  "Bruno Fernandes":[0xc79c7b,0x35251f,'crop'],
  "Bryan Mbeumo":[0x905c43,0x201b19,'crop'],
  "Matheus Cunha":[0xba8660,0x352c22,'crop'],
  "Marcus Rashford":[0x916347,0x2b221c,'crop'],
  "Tom Heaton":[0xd8ad8e,0x574431,'crop'],
  "Matthijs de Ligt":[0xd4a58a,0x604a36,'crop'],
  "Noussair Mazraoui":[0xbc9071,0x32271e,'crop'],
  "Leny Yoro":[0x996b4e,0x28201b,'crop'],
  "Manuel Ugarte":[0xce9a78,0x322720,'crop'],
  "Amad":[0x875c43,0x28201d,'crop'],
  "Benjamin Šeško":[0xcfaa8b,0x483526,'crop'],
  "Gianluigi Donnarumma":[0xc9a080,0x382d25,'crop'],
  "Matheus Nunes":[0xbf9573,0x32261f,'crop'],
  "Rúben Dias":[0xc49a7c,0x35281e,'crop'],
  "Marc Guéhi":[0x83533d,0x261e1d,'crop'],
  "Joško Gvardiol":[0xd4a889,0x392c22,'crop'],
  "Elliot Anderson":[0xd8ac88,0x715335,'crop'],
  "Nico González":[0xc99d7b,0x302821,'crop'],
  "Rayan Cherki":[0xc59972,0x30241f,'crop'],
  "Antoine Semenyo":[0x87583d,0x261f1b,'crop'],
  "Erling Haaland":[0xe8c3a7,0xd6bc79,'swept'],
  "Savinho":[0x87583d,0x231c1a,'crop'],
  "Gerónimo Rulli":[0xd8ad8e,0x574431,'crop'],
  "Abdukodir Khusanov":[0xd4a58a,0x604a36,'crop'],
  "Rayan Aït-Nouri":[0xbc9071,0x32271e,'crop'],
  "Rico Lewis":[0x996b4e,0x28201b,'crop'],
  "Mateo Kovačić":[0xce9a78,0x322720,'crop'],
  "Phil Foden":[0x875c43,0x28201d,'crop'],
  "Jérémy Doku":[0x89563d,0x2b2422,'crop']
};

// Stable pixel palettes for squad members without a custom portrait.
export function paletteFor(name:string):Palette{
  if(appearances[name])return appearances[name];
  const seed=Array.from(name).reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,17);
  const cuts:Cut[]=['crop','fade','curls','part','swept','braids','locks','buzz','bun','high','bald'];
  return [[0xd8a582,0xb47a5c,0x88553e,0xedc4a2,0xc39171][seed%5],
    [0x251c19,0x47342a,0x161518,0x30221a,0x946844][(seed>>>6)%5],cuts[(seed>>>12)%cuts.length]];
}

// Individual art direction for the new squads. Grouped by shared palette and silhouette.
function setLook(skin:number,hair:number,cut:Cut,names:string){
  for(const name of names.split('|'))appearances[name]=[skin,hair,cut];
}
setLook(0x925a40,0x21191a,'buzz','Kylian Mbappé|Antonio Rüdiger|Dayot Upamecano|Ibrahima Konaté|Serhou Guirassy|Bryan Mbeumo|Evan Ndicka|Donyell Malen|Marc Guéhi|Ousmane Dembélé');
setLook(0x7f4b36,0x221e20,'fade','Bukayo Saka|Vini Jr.|Nuno Mendes|Nico Williams|Moisés Caicedo|Kobbie Mainoo|William Saliba|Ademola Lookman|Aurélien Tchouaméni|Alexander Isak|Boubacar Kamara|Amad|Yan Diomande');
setLook(0xa86b4a,0x211819,'fade','Rodrygo|Gabriel|Éder Militão|Hugo Ekitiké|Ollie Watkins|Reece James|Piero Hincapié|Willian Pacho|Jude Bellingham|Jonathan Tah|Marcus Rashford|Jamal Musiala|Bremer|Jurriën Timber|Trent Alexander-Arnold');
setLook(0xb5764e,0x231d1b,'curls','Lamine Yamal|Jules Koundé|Rico Lewis|João Pedro|Désiré Doué|Sergio Camello|Marquinhos|Savinho|Matheus Cunha|Luis Díaz|Morgan Rogers|Serge Gnabry|Rayan Cherki|Marcelo');
setLook(0x87513b,0x201b1c,'braids','Jérémy Doku|Eberechi Eze|Michael Olise|Leny Yoro|Eduardo Camavinga|Bradley Barcola|Ryan Gravenberch');
setLook(0xbc825a,0x28211e,'bun','Virgil van Dijk|Raphinha|Darwin Núñez');
setLook(0xe9bd98,0xdcc082,'bun','Erling Haaland');
setLook(0xe4b996,0xbf9657,'part','Frenkie de Jong|Martin Ødegaard|Matthijs de Ligt|Nico Schlotterbeck|Scott McTominay|Dani Olmo|Viktor Gyökeres|Joshua Kimmich|Alexander Sørloth|Konrad Laimer|Cole Palmer|Senne Lammens');
setLook(0xe5b594,0xc37a3e,'swept','Kevin De Bruyne|Alexis Mac Allister');
setLook(0xe1b593,0x835541,'swept','Harry Kane|Florian Wirtz|Declan Rice|Jack Grealish|Gavi|Fermín|Benjamin Šeško|Pau Cubarsí|Marcos Llorente|Stanislav Lobotka|Morten Hjulmand');
setLook(0xdfaf8d,0x463128,'buzz','Phil Foden|Jordan Pickford|Granit Xhaka|Luke Shaw');
setLook(0xd5a17d,0x38261d,'part','Federico Valverde|Kenan Yıldız|Vitinha|Paulo Dybala|Dominik Szoboszlai|Pablo Barrios|Pedro Porro|Arda Güler|Bruno Fernandes|Sandro Tonali|Manuel Locatelli|Khvicha Kvaratskhelia|Mikel Merino|Bruno Guimarães|Dávid Hancko|Christian Pulisic');
setLook(0xd09a76,0x30221d,'curls','João Neves|Pedri|Rodri|David Raya|Alisson|Bernardo Silva|Emiliano Martínez|Fabián Ruiz|Julián Alvarez|João Cancelo|Ferran Torres|Álex Baena');
setLook(0xd6a781,0x39291e,'locks','Cucurella');
setLook(0xb57852,0x241c1b,'crop','Achraf Hakimi|Ismael Saibari|Noussair Mazraoui');
setLook(0xd1a17e,0x211f1e,'crop','Kim Min Jae|Thibaut Courtois|Jan Oblak|Unai Simón|Gianluca Mancini|Mile Svilar|Gregor Kobel|Aleksandar Pavlović|Eric García|Marco Carnesecchi|Joan García');
