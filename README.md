# FIFA27 · Kick Off

Control your team in a real-time 11 v 11 match. Choose from 198 clubs in ten divisions. Switch leagues with Up and Down and clubs with Left and Right. Play against the computer or a local opponent. Each half lasts 90 seconds of play, with time for the final first-half attack. Restarts, celebrations and pauses add real time.

[Download Kick Off for Mac or Windows](https://github.com/wangzihe2008-afk/FIFA27/raw/refs/heads/main/downloads/FIFA27-Kick-Off.zip). Extract and open FIFA27-Kick-Off.html in a browser. The game works offline.

## Start in VS Code

Open the repository folder and press Cmd+Shift+B on Mac or Ctrl+Shift+B on Windows. This opens the bundled game without installing Java or Node. You can also open offline/FIFA27.html directly.

## Develop

The TypeScript/Phaser game lives in matchday. With Node installed, run the VS Code task **FIFA27: Run editable TypeScript game**. To reproduce the offline release, run `npm ci`, `npm run build` and `python3 package-offline.py` in matchday; copy the resulting HTML to offline/FIFA27.html and the ZIP to downloads.

## Squads and gameplay

Kick Off uses 18-player match squads without legends. The four original clubs keep their existing lineups. The other 194 squads are selected for the game's 4-2-3-1 from the [September 12, 2026 FC 27 ratings snapshot](https://github.com/LakshmiKanth11/EA_FC_ANALYSIS). Some reserves for Eldense, Sabadell, Celta Fortuna, Ascoli, Benevento, Juve Stabia and Südtirol have estimated attributes. New shirt numbers, kits, player appearances and club strengths are approximations. AC Milan, Inter and the two Manchester clubs use the existing project card sheets. Other players use pixel portraits unless a local card is supplied. Under Settings, choose Load player cards and select a folder of your own PNG, JPEG or WebP cards named after each player. For repeated names, use subfolders named after the club. Images stay local for this session.

Club and competition marks are bundled for offline use. The four original clubs keep their existing badges. Added marks come from [football-logos](https://github.com/JoseArroyave/football-logos) and [Global Football Database](https://github.com/leminh249/Global-Football-Database) for Südtirol. Celta Fortuna and Real Sociedad B use their parent club marks.

Ball winners get half a second of protection. Playing the ball ends protection immediately. A slide that hits the ball first is clean. A slide into the carrier’s feet first awards a free kick or penalty. Standing tackles and ordinary movement never trigger fouls. Eight celebrations rotate without replacement.

Run `node controls.test.cjs --full` inside matchday after installing dependencies to include simulated matches.

