# Scrobble Showdown

Quiz games built from last.fm scrobbles. It runs entirely in the browser and installs on Android as an app.

## Modes

- **Higher or lower**: which artist, track or album has more scrobbles. The pairs get closer as your streak grows.
- **Pointless**: five rounds. Each round lists real answers (songs by an artist, artists from a year, artists first heard in a year) plus one trap. Pick the answer with the fewest plays: the most played answer scores 100, an answer you've barely played scores near 0, and the trap scores 100. Lowest total wins.
- **Year detective**: the number one artist of a year, the year you played an artist most, and an artist's most played song.
- **First contact**: which of two artists was scrobbled first.
- **Time attack**: as many higher or lower answers as you can in 60 seconds. A wrong answer costs 5 seconds.

Settings (in the Stats tab) cover the next-question speed (or tap to continue), sound effects, vibration, which items higher or lower uses, and 5 or 10 round Pointless games.

## Album art wallpaper

The Wallpaper tab turns your top albums (all time, a single year, or one artist) into a wallpaper. There are ten styles: Grid, Mosaic, Photomosaic (your #1 cover rebuilt from your other covers), Galaxy, Polaroids, Record crate, Turntable, Spines (a record shelf), Spotlight and Barcode. Options include colour filters and duotones, backgrounds, rainbow ordering, tilt, rank badges, vignette, film grain, room for the lock screen clock and caption placement, plus Surprise me. Sizes cover this screen, phones, desktops up to 4K, and square. Big tiles use 1200px covers so they stay sharp. Covers come from the Cover Art Archive using the album IDs in your scrobbles, then Apple's iTunes search. Any album with no cover found gets a printed sleeve instead. Save it, or share it straight to your gallery, then set it as your wallpaper from Photos.

Correct answers move on automatically after a short countdown, and you can tap to skip it. Best scores are saved for each username.

## Playing with any username

- **Live lookup** (optional): since December 2026, last.fm API keys need a Pro account. If you have one, put the key in `config.js` and a username box appears. You can also link straight to a user: `.../?user=NAME`.
- **CSV export**: load a `recenttracks-USER-….csv` export. It's processed on the device, nothing is uploaded.

`data.json` is the default library (Samdiddysam's scrobbles, as play counts only). To rebuild it from a new export:

```sh
node -e "const A=require('./agg.js'),fs=require('fs');fs.writeFileSync('data.json',JSON.stringify(A.fromCSV(fs.readFileSync('export.csv','utf8'),'Samdiddysam')))"
```

## Install on Android

Open the GitHub Pages address in Chrome and tap **Install on Android** (or ⋮ menu, then **Install app**). It opens full screen and works offline.

## Files

| File | What it does |
|---|---|
| `index.html` | Page layout and styles |
| `game.js` | Game modes, stats, loading and install |
| `wall.js` | Album art wallpaper maker |
| `agg.js` | Turns a CSV export or last.fm API pages into the game's data |
| `data.json` | Default scrobble library |
| `config.js` | Optional last.fm API key |
| `manifest.webmanifest`, `sw.js`, `icons/` | Android install and offline support |
