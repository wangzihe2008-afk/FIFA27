# FIFA27 · Kick Off

Control your team in a real-time 11 v 11 match. Choose from 198 clubs in ten divisions. Switch leagues with Up and Down and clubs with Left and Right. Play against the computer or a local opponent. Each half lasts 90 seconds of play, with time for the final first-half attack. Restarts, celebrations and pauses add real time.

[Download Kick Off for Mac or Windows](https://github.com/wangzihe2008-afk/FIFA27/raw/refs/heads/main/downloads/FIFA27-Kick-Off.zip). Extract and open FIFA27-Kick-Off.html in a browser. The game works offline.

## Start in VS Code

Open the repository folder and press Cmd+Shift+B on Mac or Ctrl+Shift+B on Windows. This opens the bundled game without installing Java or Node. You can also open offline/FIFA27.html directly.

## Develop

The TypeScript/Phaser game lives in matchday. With Node installed, run the VS Code task **FIFA27: Run editable TypeScript game**. To reproduce the offline release, run `npm ci`, `npm run build` and `python3 package-offline.py` in matchday; copy the resulting HTML to offline/FIFA27.html and the ZIP to downloads.

## Squads and gameplay

Kick Off uses 18-player match squads without legends. The four original clubs keep their existing lineups. The other 194 squads are selected for the game's 4-2-3-1 from the [September 12, 2026 FC 27 ratings snapshot](https://github.com/LakshmiKanth11/EA_FC_ANALYSIS). Some reserves for Eldense, Sabadell, Celta Fortuna, Ascoli, Benevento, Juve Stabia and Südtirol have estimated attributes. New shirt numbers, home and away colours, player appearances, club strengths and initials-based badges are approximations. Gold portraits are drawn locally using the match sprites.

Ball winners get half a second of protection. Playing the ball ends protection immediately. Only sliding challenges can result in a foul. Eight celebrations rotate without replacement.

Run `node controls.test.cjs --full` inside matchday after installing dependencies to include simulated matches.

