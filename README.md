# FIFA27 · Kick Off

Control your team in a real-time 11 v 11 match. Pick two development squads, preview their kits, then use the player marked in green to pass and shoot. Each half lasts three minutes.

[Download Kick Off for Mac or Windows](https://github.com/wangzihe2008-afk/FIFA27/raw/refs/heads/main/downloads/FIFA27-Kick-Off.zip). Extract and open FIFA27-Kick-Off.html in a browser. The game works offline.

## Start in VS Code

Open the repository folder and press Cmd+Shift+B on Mac or Ctrl+Shift+B on Windows. This opens the bundled game without installing Java or Node. You can also open offline/FIFA27.html directly.

## Develop

The TypeScript/Phaser game lives in matchday. With Node installed, run the VS Code task **FIFA27: Run editable TypeScript game**. To reproduce the offline release, run `npm ci`, `npm run build` and `python3 package-offline.py` in matchday; copy the resulting HTML to offline/FIFA27.html and the ZIP to downloads.

Current scope: single-player Kick Off with development clubs. Career modes, licensed season data and native desktop packaging are pending.
