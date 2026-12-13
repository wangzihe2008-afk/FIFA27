// Pixel interpretations. Each strip encodes shirt, motif, trim, shorts and socks.
export const designs:Record<string,string>={
  "AC Milan":"rskwk wdrww",
  "Inter":"bskkk wtbww",
  "Manchester United":"rcwwk nvsnn",
  "Manchester City":"scnww kdssk",
  "AS Roma":"mgomm wgmww",
  "Atalanta":"bskkk slbss",
  "Bologna":"rhnwn kcrrk",
  "Cagliari":"rhnnn adraa",
  "Como":"bvwbb yvbyy",
  "Fiorentina":"pgwpp ytppy",
  "Frosinone":"ycbyy kgykk",
  "Genoa":"rhnnn klrkk",
  "Juventus":"wskwk ptwpp",
  "Lazio":"scwww nvsnn",
  "Lecce":"ysrrr nvynn",
  "Monza":"rcwrr ktrrk",
  "Parma":"wxkww mgwmm",
  "SSC Napoli":"scwss glsgg",
  "Sassuolo":"gskkk wcggw",
  "Torino":"mgwmm admaa",
  "Udinese":"wskkk bvwbb",
  "Venezia":"kvgkk ytkky",
  "AFC Bournemouth":"rskkk wgrww",
  "Arsenal":"rlwwr kgrkk",
  "Aston Villa":"mlsws wcmmw",
  "Brentford":"rswkk adraa",
  "Brighton":"bswbb wvbww",
  "Chelsea":"bvwbb wdbww",
  "Coventry City":"scnss kgskk",
  "Crystal Palace":"bsrbb slbss",
  "Everton":"bcwwb scbbs",
  "Fulham":"wckkw pdwpp",
  "Hull City":"oskkk wvoww",
  "Ipswich":"bcwwb ytbby",
  "Leeds United":"wvbww yvbyy",
  "Liverpool":"rcwrr wgrww",
  "Newcastle United":"kswkk gwwgg",
  "Nottingham Forest":"rcwww ndrnn",
  "Tottenham Hotspur":"wcnnw nvsnn",
  "Sunderland":"rswkk strrs",
  "Birmingham City":"bcwwb kgbkk",
  "Blackburn Rovers":"whbww nlwnn",
  "Bolton":"wcnnw bcwwb",
  "Bristol City":"rwwww adraa",
  "Burnley":"mlsws yvmyy",
  "Cardiff City":"bcwww ytbby",
  "Charlton Ath":"rcwww ngrnn",
  "Derby County":"wckkk blwbb",
  "Lincoln City":"rswkk scrrs",
  "Middlesbrough":"rcwww wdrww",
  "Millwall":"ncwnn wvnww",
  "Norwich":"ycggy btyyb",
  "Portsmouth":"bcwwb kgbkk",
  "Preston":"wvnww glwgg",
  "QPR":"wobww ncwwn",
  "Sheffield Utd":"rswkk ndrnn",
  "Southampton":"rswkk kvrkk",
  "Stoke City":"rswww strrs",
  "Swansea City":"wckww pgwpp",
  "Watford":"yskkk nlynn",
  "West Brom":"nswww wcnnw",
  "West Ham":"mlsws idmii",
  "Wolves":"ockkk wckww",
  "Wrexham":"rcwww wtrrw",
  "Athletic Club":"rswkk bcrbb",
  "Atlético de Madrid":"rswbr ncrnn",
  "CA Osasuna":"rcnnn scrrs",
  "Celta":"scwww pdspp",
  "D. Alavés":"bswbb yvbyy",
  "Elche CF":"whgww btwwb",
  "FC Barcelona":"bsmbb ydbyy",
  "Getafe CF":"bcwbb wlbww",
  "Levante UD":"bsrbb wcbbw",
  "Málaga CF":"sswss kdskk",
  "R. Racing Club":"gwwww kvgkk",
  "RC Deportivo":"bswbb wtbbw",
  "RCD Espanyol":"bswbb kgbkk",
  "Rayo Vallecano":"wdrww nlwnn",
  "Real Betis":"gswww kvgkk",
  "Real Madrid":"wgnww pgnpp",
  "Real Sociedad":"bswww yvbyy",
  "Sevilla FC":"wcrww ntwwn",
  "Valencia CF":"wckkk kgwkk",
  "Villarreal CF":"ygbyy blybb",
  "AD Ceuta FC":"wckww gcwwg",
  "Albacete BP":"wvwww pdwpp",
  "Burgos CF":"wckkk nvwnn",
  "CD Castellón":"kswww wtkkw",
  "CD Eldense":"mckmm kgmkk",
  "CD Leganés":"bswbb slbss",
  "CD Tenerife":"wcbbb ncwwn",
  "CE Sabadell FC":"whbbb kdwkk",
  "Celta Fortuna":"scwww bvsbb",
  "Cádiz CF":"ycbby gtyyg",
  "Córdoba CF":"gswgg wggww",
  "FC Andorra":"bvybb wlbww",
  "Girona FC":"rswrr kcrrk",
  "Granada CF":"rsbbb adraa",
  "R. Oviedo":"bvwbb wvbww",
  "R. Sporting":"rswbb wtrrw",
  "R. Valladolid CF":"pswww kgpkk",
  "RCD Mallorca":"rckkk klrkk",
  "Real Sociedad B":"bswbw scbbs",
  "SD Eibar":"bsrbb adbaa",
  "UD Almería":"rswrr wvrww",
  "UD Las Palmas":"ycbby btyyb",
  "1. FC Köln":"rcwrr agraa",
  "1. FSV Mainz 05":"rcwrr slrss",
  "Borussia Dortmund":"yskky kvykk",
  "FC Augsburg":"wcgrw kdwkk",
  "FC Bayern München":"rcwrr ncrnn",
  "FC Schalke 04":"bcwwb wtbbw",
  "Eintracht Frankfurt":"ksrkk wgkww",
  "Hamburger SV":"wbrbr nlwnn",
  "Bayer Leverkusen":"rckkk wcrww",
  "Borussia Mönchengladbach":"wcgww mdwmm",
  "RB Leipzig":"wcrrw gvwgg",
  "SC Freiburg":"rckkk wtrrw",
  "SC Paderborn 07":"bcbbb wgbww",
  "SV Elversberg":"wcwww blwbb",
  "SV Werder Bremen":"gcwww scggs",
  "TSG Hoffenheim":"bvwbb idbii",
  "Union Berlin":"rcwrr wvrww",
  "VfB Stuttgart":"whrww btwwb",
  "1. FC Magdeburg":"bcwwb kgbkk",
  "1. FC Nürnberg":"rckkk slrss",
  "Arminia Bielefeld":"bckkk scbbs",
  "Braunschweig":"ycbby kdykk",
  "Dynamo Dresden":"yckkk bvybb",
  "Energie Cottbus":"rcwrr strrs",
  "FC St. Pauli":"ecwee wgeww",
  "Fürth":"gcwww wlgww",
  "Hannover 96":"rckkk kcrrk",
  "Heidenheim":"rwbbr adraa",
  "Hertha BSC":"bswbw wvbww",
  "Holstein Kiel":"bcwrb wtbbw",
  "Kaiserslautern":"rcwrr ngrnn",
  "Karlsruher SC":"bcwbb slbss",
  "SV Darmstadt 98":"bcwwb scbbs",
  "VfL Bochum 1848":"bvwbb adbaa",
  "VfL Osnabrück":"pcwww yvpyy",
  "VfL Wolfsburg":"gcwgg ktggk",
  "AJ Auxerre":"wcbww mgwmm",
  "AS Monaco":"rdwww slrss",
  "Angers SCO":"kswkk wckkw",
  "ESTAC Troyes":"bvwbb idbii",
  "FC Lorient":"ockkk kvokk",
  "Havre AC":"shnnn gtssg",
  "LOSC Lille":"rcnnr wgrww",
  "Le Mans FC":"ysrrr nlynn",
  "OGC Nice":"ksrkk sckks",
  "Lyon":"wvrww mdwmm",
  "Marseille":"wcsww gvwgg",
  "Paris FC":"nvrnn ytnny",
  "Paris Saint-Germain":"ntrnn wtrww",
  "RC Lens":"ysrrr blybb",
  "Stade Brestois 29":"rcwww scrrs",
  "Stade Rennais FC":"rckkk wdrww",
  "Strasbourg":"bvwbb wvbww",
  "Toulouse FC":"pcwww wtppw",
  "AS Nancy Lorraine":"wcrww mgwmm",
  "AS Saint-Étienne":"gcwwg slgss",
  "Clermont Foot 63":"rcbbb wcrrw",
  "Dijon Football Côte d’Or":"rcwrr ndrnn",
  "En Avant Guingamp":"rcwkk kvrkk",
  "FC Annecy":"rcwrr strrs",
  "FC Metz":"mcwww wgmww",
  "FC Nantes":"ycgyy nlynn",
  "FC Sochaux-Montbéliard":"ycbby bcyyb",
  "Grenoble Foot 38":"bcbbb idbii",
  "Laval MFC":"ockkk svoss",
  "Montpellier":"nvonn wtnnw",
  "Pau FC":"ycbby kgykk",
  "Red Star FC":"gcwww klgkk",
  "Rodez AF":"rcyrr scrrs",
  "Stade de Reims":"rcwww wdrww",
  "US Boulogne":"rckkk wvrww",
  "USL Dunkerque":"bswww ytbby",
  "Arezzo":"mcwmm wgmww",
  "Ascoli":"wskkk glwgg",
  "Avellino":"gcwww wcggw",
  "Benevento":"ysrkk kdykk",
  "Carrarese Calcio":"bcybb wvbww",
  "Catanzaro":"rcyrr strrs",
  "Cesena":"wckkk pgwpp",
  "Cremonese":"rsarr wlrww",
  "Empoli":"bcwbb scbbs",
  "Entella":"sswss mdsmm",
  "Hellas Verona":"bcybb yvbyy",
  "L. R. Vicenza":"rswrr wtrrw",
  "Mantova":"wbrww kgwkk",
  "Modena":"ycbby blybb",
  "Padova":"wcwww gcwwg",
  "Palermo":"ickkk pdipp",
  "Pisa":"bskkk wvbww",
  "SS Juve Stabia":"ysbby btyyb",
  "Sampdoria":"bhrww kgbkk",
  "Südtirol":"wcrww glwgg",
};

const colours:Record<string,number>={
 r:0xd51f35,w:0xf7f6ee,k:0x161820,b:0x194abf,n:0x10244d,s:0x76cdf4,
 m:0x8c2141,g:0x108657,y:0xffd328,o:0xf27d20,p:0x633499,e:0x593934,
 a:0x9eacb5,i:0xffadca,h:0x121c39
};
const accents:Record<string,number>={'Real Madrid':0xe6bd65,'Manchester United':0x9cc7f7,'AC Milan':0xd92031,'FC Barcelona':0xa82246,'Manchester City':0x192f55};
function strip(name:string,code:string,away:number){
  const [base,motif,trim,shorts,socks]=code;
  const shirt=colours[base],edge=motif==='g'?0xecc567:colours[trim];
  const accent=(away||name==='FC Barcelona')?accents[name]??edge:edge;
  const sleeves=motif==='l'?accent:shirt;
  const ink=((shirt>>16)*.299+((shirt>>8)&255)*.587+(shirt&255)*.114)>154?0x152035:0xfff8df;
  return {shirt,motif,accent,sleeves,shorts:colours[shorts],socks:colours[socks],ink};
}
export type Strip=ReturnType<typeof strip>;
const wardrobe=new WeakMap<object,Strip[]>();
export function assignKits(name:string,players:object[]){
  const pair=designs[name].split(' ').map((code,i)=>strip(name,code,i));
  for(const p of players)wardrobe.set(p,pair);
  return pair.map(k=>k.shirt);
}
export function uniform(profile:object,shirt:number,keeper=false):Strip{
  const kit=!keeper&&wardrobe.get(profile)?.find(k=>k.shirt===shirt);
  return kit||{shirt,motif:'v',sleeves:shirt,shorts:0x152035,socks:shirt,accent:0x152035,ink:0x152035};
}
export function pattern(c:CanvasRenderingContext2D,k:Strip){
  // Shirt-local coordinates, shared by the kit rack and the moving torso.
  c.save();
  c.fillStyle=c.strokeStyle='#'+k.accent.toString(16).padStart(6,'0');
  c.globalAlpha=.94;
  const bars=(start:number,step:number,width:number)=>{
    for(let x=start;x<5;x+=step)c.fillRect(x,-7,width,16);
  };
  switch(k.motif){
    case 's':bars(-4.4,3.6,1.7);break;
    case 'h':c.fillRect(0,-7,6,16);break;
    case 'o':for(let y=-4;y<9;y+=4)c.fillRect(-6,y,12,2);break;
    case 't':c.fillRect(-1.5,-7,3,16);c.fillStyle='#fff';bars(-2,3.8,.35);break;
    case 'b':c.fillRect(-6,-1,12,2.6);break;
    case 'd':c.rotate(.58);c.fillRect(-.7,-12,2.6,28);break;
    case 'x':c.fillRect(-6,-2,12,2);c.fillRect(-1,-7,2,16);break;
    case 'v':c.beginPath();c.moveTo(-6,-5);c.lineTo(0,-1);c.lineTo(6,-5);c.lineWidth=1.45;c.stroke();break;
    case 'w':case 'g':c.globalAlpha=.38;bars(-3.5,2.3,.5);break;
    default:c.fillRect(-5,-6,10,1.55);c.fillRect(-5,6,10,.85);
  }
  c.restore();
}
export function shirtPreview(profile:object,colour:number){
  const k=uniform(profile,colour),canvas=document.createElement('canvas');
  canvas.width=120;canvas.height=128;
  const c=canvas.getContext('2d')!,hex=(v:number)=>'#'+v.toString(16).padStart(6,'0');
  c.fillStyle=hex(k.sleeves);c.fillRect(0,0,120,128);
  c.fillStyle=hex(k.shirt);c.fillRect(30,0,60,128);
  c.save();c.translate(60,56);c.scale(6,9);c.beginPath();c.rect(-5,-7,10,16);c.clip();pattern(c,k);c.restore();
  c.fillStyle=hex(k.accent);c.fillRect(0,46,30,5);c.fillRect(90,46,30,5);
  c.beginPath();c.arc(60,0,18,0,Math.PI);c.fill();c.fillStyle=hex(k.ink);c.fillRect(70,30,10,11);
  return 'url('+canvas.toDataURL()+')';
}
