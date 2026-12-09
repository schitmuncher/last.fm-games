# Scrobble Showdown

Quiz games built from last.fm scrobbles. It runs entirely in the browser and installs on Android as an app.

## Modes

- **Higher or lower**: which artist, track or album has more scrobbles. The pairs get closer as your streak grows.
- **Pointless**: five rounds. Each round lists real answers (songs by an artist, artists from a year, artists first heard in a year) plus one trap. Pick the answer with the fewest plays: the most played answer scores 100, an answer you've barely played scores near 0, and the trap scores 100. Lowest total wins.
- **Year detective**: the number one artist of a year, the year you played an artist most, and an artist's most played song.
- **First contact**: which of two artists was scrobbled first.
- **Time attack**: as many higher or lower answers as you can in 60 seconds. A wrong answer costs 5 seconds.

Settings (in the Stats tab) cover the next-question speed (or tap to continue), sound effects, vibration, which items higher or lower uses, and 5 or 10 round Pointless games.

## Stats

The Stats tab is interactive. Pick All time or any year and everything updates:

- Summary tiles (scrobbles, artists, tracks, new artists, daily average, days with music, busiest month, top artist)
- Searchable top charts for artists, tracks and albums. Tap any row for an artist page with plays by year, best month, top songs and albums, and shortcuts to last.fm, a wallpaper or the month chart
- Every month: tap or drag across 13 years of monthly bars, and overlay any top-100 artist
- Calendar heatmap for each year, plus a listening clock (day of week × hour) with night-owl and weekend shares
- Artist race: an animated bar chart of your top artists building up month by month
- Records: longest streak, biggest day, one-song obsessions, best month, most loyal artist, one-song wonders, discovery years, longest break, first ever scrobble
- Compare two years: side by side numbers and taste overlap
- More last.fm fun: links to popular last.fm tools. Last.fm's own pages open with the username filled in; for other sites, tapping copies the username so you can paste it

## Export for Gemini

The Export tab builds a Gemini pack: one ZIP (fewer than 10 files, as Gemini allows) that Gemini can read and analyse.

- `README_FOR_GEMINI.md` explains every file and column
- `summary.md` (about 10,000 tokens) has the headline stats, top charts, every year and every month, so it fits even the free plan's context and can be pasted straight into a chat
- `scrobbles.csv` (full mode only) has every play, oldest first, in four columns
- `artists.csv`, `tracks.csv`, `albums.csv`, `daily.csv` and `monthly_artists.csv` are tidy tables for Gemini to analyse with code

Summary mode works from whatever is loaded. Full mode reads a last.fm CSV export on the device: a 27 MB export with 153,585 scrobbles becomes a 14.3 MB pack. The tab also has ready-made prompts (music autobiography, era charts, a Canvas timeline app, forgotten-favourites playlist, recommendations, pub quiz, festival poster, roast).

## Scrobble Records (VR record shop)

`vr.html` is a walk-in record shop stocked only with your albums. It works in VR (Quest and other WebXR headsets) and on a phone or computer.

- **The Stacks**: a hall of crate tables holding every album you've ever played (13,900 for Samdiddysam) A to Z by artist, plus 7-inch singles for tracks with no album. Flip through each crate record by record; covers load for the crates near you
- Every song: sleeve backs list the songs you've played from that album, the listening room board lets you pick which one to hear, and Find searches every album and song
- Racks for your top 18, every genre (sorted using MusicBrainz tags, with iTunes as a fallback, and remembered on the device), your own custom shelves on the island, and "Old flames" from artists you loved years ago. Arrows on the signs flip through pages
- Real album art from the Cover Art Archive and iTunes, saved on the device (small JPEGs in IndexedDB) so shelves fill instantly next time. While you're in the shop it quietly collects every cover you haven't seen yet, racks first and then The Stacks by plays, and remembers covers that don't exist. The Posters panel shows progress and can clear them
- Pick a record up, slide the vinyl out of its sleeve, carry it to the Listening room and drop it on the turntable. It spins, the tonearm moves, a 30-second iTunes preview plays, and the album opens in Spotify (as a search, which works without signing in)
- Find any album and walk straight to it, and manage custom shelves
- Posters printed from your scrobbles (a festival line-up of your top artists, your big numbers, your biggest obsession, your top 9), plus any pictures you hang yourself. Images in `posters/` hang for everyone
- VR controls: grip holds a record (reach in, or point), trigger or A/X slides the vinyl out, or pull it out with your other hand; letting go of the vinyl puts it back in the sleeve, and letting go over the turntable (a green ring shows when it's close) plays it. Left stick walks, right stick turns or aims a teleport arc, floor pads jump between rooms, B/Y adds to your shelf or flips a crate back. The left menu button (or a left thumbstick click) opens a quick menu: rooms, home, lucky dip, random record, song skip, volume, shift actions, telly, wallpaper, snap/smooth turning, seated mode, height, quality (High, Balanced, Fast, Potato), brightness and exit. Height and quality are also in the ? panel on screen. Each controller shows a live guide, records show their name when you point at them, and haptics confirm every step

### Work a shift (work.js)

Clock in at the chalkboard above the till (or the **Work** button) and run the shop. Customers walk in, queue at the counter and ask for records from your own library: a named album, anything by an artist, "the one with this song on it", a genre, "something like…" recommendations, 7-inch singles from The Stacks, the most obscure record you've got, and half-remembered records with clues (first letter, number of words, cover colour). Find it, pick it up and hand it over: tap the customer or **Give**, or in VR point the trigger at them or let go of the record next to them.

- Seven shifts that unlock as you go (the shop floor now has 14 racks, including two double-sided islands, so more genres get their own section): Saturday morning, Weekday afternoon, Throwback Night, Rainy Friday night, Era Wars, Obsession Night and Record Store Day. Each one has more customers, shorter patience and better tips
- Tips depend on how exact and how quick you are, with a streak bonus. Wrong records cost patience; three strikes and they walk out. **Another clue** and **Ask the till** help but cut the tip, and so does using Find
- Customers are real low-poly characters from [100Avatars](https://github.com/ToxSam/open-source-avatars) by Polygonal Mind (CC0), matched to each type (`avatars.js`). They load from Arweave as glTF and walk with simple bone animation; if a model can't load, a blocky stand-in is used
- Clocking in puts you behind the counter, which stands out from the wall with room to walk round behind it; customers queue in front
- Happy customers can come back as regulars who remember what you sold them
- Shift reports, a star rating and your wallet are saved on the device. In VR the current order shows on a ticket on your left wrist
- The **staff box** on the counter sells you any record at a staff price for your home collection

- Customers talk like real people and tell you *why* a record is wrong ("that's Rock, I'm after Jazz"). Matching forgives editions and remasters, "The", collaborations, near-miss genres, and artists whose genre isn't known yet
- Speech bubbles have buttons: **Chat** (calms them, sometimes lets slip a clue), **Tell me more** (a hint, small tip cut) and **Ask the till**. Happy customers may ask you to recommend a second record
- **Sellers** bring records in to sell: haggle and they go straight into your collection. **Browsers** wander the shop, and sometimes one is a shoplifter: tap them before they reach the door
- **Shop music sets the mood**: play a customer's genre on the turntable and they wait longer and tip more. **Shop shuffle** plays random records in full while you're on shift
- Two **daily goals** per shift pay bonuses. Avatars are planned and preloaded when you clock in, cached on the device, and customers only walk in once theirs is ready
- **Owning records matters**: records you own (bought in the staff box or from sellers) play in full; anything else gets a 30-second listening-post preview. Free play in settings brings back the old play-anything behaviour

- **Name that tune**: some customers hum a few seconds of the song (a real clip, from where they stand) and you have to find the record. **Musicians** from your own top artists sometimes walk in and sign their record for your collection. Some customers ask for **your favourite** and react to your real play counts
- **Coach parties** arrive mid-shift with quick, double-tip customers. Ring the **bell** on the counter to call the next customer instead of waiting
- **Staff ranks** (Saturday Kid to Record Shop Legend) from XP, each with a perk; confetti for streaks and promotions
- Albums start from track 1 unless you pick a song; next and previous follow the real album order

- **Between customers**: tidy **returns** left on the counter and island (+£0.50 each, and a daily goal). Set three **Staff Picks** on the stand by the door: customers who share that taste tip 15% more, and some come in asking for them
- **Tighter shifts**: less patience, and **Ask the till** works only twice a shift (three times on Saturdays); Find counts too. Queued customers show a small pill with their mood until they reach the front, where a ring on the floor marks the spot and glows green when the record in your hand is close enough to hand over
- **Shop upgrades** on the board by the counter (also in the Work panel): Auto DJ (shop shuffle keeps playing), bargain bin, listening booth, coffee machine, window neon and a backroom annex for collectors. Each one shows up in the shop
- **Reputation** grows with customers served: Scruffy Corner Shop, Local Word-of-Mouth, Cult Favourite, Nantwich Institution. The annex needs Cult Favourite
- **Regulars** have a story: they come back wanting something deeper in their genre, then become **VIPs** who tip double
- **Throwback Night** picks a random year from your history, and customers want what you were playing then
- **Era Wars** pits two years of your listening against each other (play one side's era and the other moans), and **Obsession Night** is all your most-played records
- **More jobs between customers**: dust off dusty returns (rub with your other hand in VR), re-file misfiled records in The Stacks (red tabs), stamp sleeves before handing them over, dig in the **mystery crate** for lucky-dip customers, and watch coins drop into the tip jar
- **Price tags**: mark any record as bargain (easier sale, less commission), collector's press (big commission, picky buyers) or staff favourite (+10% tip). Records with 1–3 plays are your last copy: double commission, then they sell out and customers have to **order it in** and come back for it
- **Mixtapes**: some customers want three records in a genre, handed over one at a time. If a customer hears the right record on the turntable, **sell what's playing** straight off the deck
- **Sorry, can't help** sends a customer on their way politely (no walk-out, no tip) when you don't know their record
- **DJ bits**: queue up to 3 records by the turntable and they crossfade into each other, tap the spinning record to drop the needle on a track (outer edge = track 1), and in VR grip near the platter and move your hand round it to scratch. The platter glows when a record is close enough to drop
- Customers argue about genres in the queue, show floating reactions, and VIP regulars get their own catchphrase. Shoplifter mistakes get a warning first
- **First week**: the first shift has unlimited till lookups and an opening-day bonus, Find gets vaguer on busy shifts, and every 7 shifts there's a weekly recap. **Milestones** and a **Hall of Fame** board in your bedroom track the long game
- Higher ranks walk faster, and everyone moves faster in The Stacks. Crate flips give a haptic tick in VR

### The Stacks directory (stacks.js)

A board at the Stacks entrance: tap a letter, then a second-letter tab (Ba, Be, Bl…) and an artist, and you're taken to the crate with their records, opened at the first one. Also a 7-inch singles button and a lucky dip. In VR it's in the quick menu under Go, and on screen as **Directory** in The Stacks.

### Finding records and knowing what's yours

- Every record has an outline: **green** means it's in your collection and plays in full, **red** means it isn't yours yet, so the turntable only plays a 30-second preview. Turn the outlines off in Comfort or the ? panel.
- While a record plays, a sign over the turntable (and a badge on the phone) says **PREVIEW 0:23** with a countdown, or **FULL ALBUM**.
- **RecordFinder 95**: the shop computer on the desk behind the counter, and another at the entrance to The Stacks (also **Find** on the phone and **Record lookup** in the VR quick menu). In VR, grip the window to move it; it never opens inside a wall. Type on its keyboard and pick a result: a green arrow, beam, distance label and floor ring appear on the exact record. **GO** walks you there too.

### Your room (passthrough mixed reality, mr.js)

On Quest, tap **Your room (passthrough)** on the page (or pick **Your room** in the VR quick menu's Settings, then tap the button). The shop disappears and you see your real room, with a starter set: a sideboard, a turntable, a shelf of the records you own, speakers, a poster and a lava lamp.

- Open the quick menu's **Room** tab to **add** things (turntable, record shelf, CRT telly with the console game, posters, neon sign, lava lamp, disco ball, speakers and KayKit furniture: sofa, armchair, lamps, shelves, tables, rugs, plants and more), **move** them, **remove** them, or **undo**.
- To move something, point at it and pull the trigger. It follows your pointer and snaps to real floors, tables and walls when the headset can see them. Right stick left and right turns it; up and down raises it or pushes it away. Pull the trigger again to put it down.
- The layout is saved on the headset. Where Quest supports anchors it stays in place between visits. Otherwise use **Room here** to line it up with where you're standing.
- Records play on your own turntable in full if you own them, a preview if not. Speakers you place play the music in 3D.

### Comfort

- Turning: snap 30°, 45° or 90°, or smooth turning at slow, medium or fast (it eases in as you push the stick).
- A comfort vignette darkens the edges of your view while you smooth-turn or glide. On by default; switch it off in the quick menu's **Comfort** tab.
- Real Quest controller models (through three.js's controller model factory) replace the simple stand-ins when the headset is online.

### Time, popularity and DJ nights

- **Calendar and clock**: the game starts on today's date. A wall calendar by the counter, the top bar and the chalkboard show the day, date and time. The clock runs slowly while you wander (15 game minutes a real minute), the shop window turns from night to day and back, and sleeping at home (**Sleep till morning**) starts the next day.
- **Shifts on set days**: Saturday morning on Saturdays, weekday afternoons Monday to Friday, Throwback Night on Wednesdays and Thursdays, Friday night, Era Wars on Saturday evenings, Obsession Night on Sundays. Clocking in skips ahead to the next one.
- **Popularity** (5–100%) starts low: a quiet backstreet shop with only a few customers a shift. Serving people well raises it, walk-outs drop it, and it slowly fades if you don't work. Higher popularity means more customers and quicker arrivals; it also sets your reputation (Scruffy Corner Shop up to Nantwich Institution).
- **DJ nights** (chalkboard → Host a DJ night, the Work panel, or the VR quick menu): 25+ nights, including Indie Disco, Britpop, Northern Soul, Disco & Funk, House & Techno, Drum & Bass, UK Garage, Grime, Golden Era Hip-Hop, Punk, Emo, 90s Alternative, Metal, Shoegaze, Synth-pop, 60s Mod, Jazz, Folk, Country, Reggae & Dub, Latin, Afrobeat, Ambient, 80s Pop, a night of your own top records, nights for your own biggest genres, and **your Spotify playlists** (reconnect Spotify once so the DJ can read them). The DJ builds a crossfaded set from your records that fit plus classics of the genre, a booth and coloured lights appear, the crowd pays £1.50 on the door and dances, and people come to the counter asking for what the DJ just played. Hosting costs money (free in free play), raises popularity and keeps the shop busier for three days.

### Records and the arcade

- **Flip a record over** to read the back: the tracklist split into side A and B with your plays per song, when the artist came into your life, and a barcode. B/Y in VR, **Flip it over** on the phone.
- **Recently played**: a rack of the records you've played in the shop, topped up with your latest scrobbles.
- **Scrobble Arcade**: a cabinet by the listening room door with all the mini games: Higher or lower, Time attack, Pointless, Year detective, First contact and Showdown '96, with high scores.

### Off the clock: regulars who know your music

When you're not on shift, three regulars hang around: **Dave** the crate digger (hidden gems: albums by artists you love that you've barely played), **Priya** the DJ (recommendations in your favourite genres) and **Marge** the retired music teacher (old flames you haven't played in years). Walk up to them and ask, or ask for a **deep cut** (the least-played song on an album you love). **Show me** puts the green arrow on the record.

### Music in the shop

- Customers react to whatever's on the turntable: natural dancers and anyone who likes it dance (arms up, bouncing to the beat), others nod along, and people who hate it shake their heads and moan. The regulars dance too.
- Volume: the amp next to the listening-room turntable has − and + buttons, the phone shows 🔉/🔊 while a record plays, and the VR quick menu's Music tab has Volume down and up. When a customer hums a song, the music drops automatically so you can hear them.
- **My collection**: the records you own sit on their own rack on the far wall of the listening room, ready to play in full.

### Shifts have a countdown

Each shift has a time limit, shown at the top of the screen, on the chalkboard and on your wrist ticket (it goes amber in the last minute). At closing time the door locks: serve whoever's still in the queue and the shift ends.

### Money

Records cost £16–£37 (singles £6) and shifts pay less, so a good shift buys about one record. Upgrades are a longer-term goal.

### A real shop's rhythm

Customers no longer arrive like clockwork. Each shift has its own shape (a slow start, a rush, a lull), gaps vary from a couple of seconds to the best part of a minute, friends sometimes come in together, and if the shop's been empty for a few seconds someone soon wanders in. Silhouettes walk past the shop window, some stop to look in, and whoever's about to come in walks up to the door first.

Buy **shop speakers** in three tiers (by the window, the back of the shop, then The Stacks). The record on the turntable then plays from every speaker in 3D, and the whole queue enjoys the music, not just the person at the front.

### Sound (sound.js)

Every sound is made in code, so there are no audio files to licence: the door bell, the till, coins, needle drops and crackle, sleeves and crate flips, customers' footsteps and Animal Crossing-style babble voices, and rain on Friday nights. Sounds are placed in 3D (the bell at the door, voices from customers, the preview from the turntable) and both 3D sound and sound effects can be switched off in settings.

### Your bedroom (home.js)

A 90s bedroom across town, done up in sage pinstripe with a patterned border, coving, a drum lampshade, a KayKit bed with a bedside lamp and clock, an armchair by the window, and the telly on a proper cabinet with a VCR so the screen is at eye height (tap **Go home**, or the floor pad by the door). Records you buy fill your record wall and play on your own record player. The CRT telly and console run *Scrobble Showdown '96*, a higher-or-lower game about your plays with a shrinking timer, a streak multiplier and double points for close calls, paying a bonus for a new high score. Tap the poster frames to change them, and spend your wages from the wish list pinboard (grouped into lighting, furniture, and walls and decor) on upgrades: glow stars, a lava lamp, rug, fairy lights, bean bag, disco ball, a neon name sign, a fish tank, big hi-fi speakers (they pulse with your records) and four wallpapers. A Hall of Fame board by the door shows your best shift, VIP regulars, signed records and milestones. The room is built from simple shapes and canvas textures so it can be restyled later.

### Spotify

With a Spotify app's Client ID in `config.js` (`window.SPOTIFY_CLIENT_ID`), the shop's **Spotify** button signs in with Authorization Code + PKCE (no client secret, nothing stored on a server). Then:

- each record is matched to its album (or track, for singles) on Spotify, and the match is remembered
- dropping the needle plays the album from the chosen song, either in the browser through the Web Playback SDK ("the turntable") or on any Spotify Connect device such as a phone or speaker, so it keeps playing in the background
- tapping a song on the listening room board jumps to it, Stop pauses, and "Open in Spotify" opens the exact album

Spotify's Development Mode rules apply: the app owner needs Premium, and up to five accounts must be added under User Management in the Spotify dashboard. Redirect URIs to register: `https://schitmuncher.github.io/last.fm-games/vr.html` and `https://schitmuncher.github.io/last.fm-games/`.

three.js r160 is bundled in `lib/` so the shop also works offline.


### Steady VR height, stairs fix, solid bodies (v49)

- **No more bobbing up and down in VR, and the stairs lift you:** the game sets your VR height every frame (from the height and seated settings), and the stairs code was pushing it the other way every frame. They fought, which caused the jitter, and the climb never happened. They're now one height. On the stairs it also follows where your head is, not the middle of your play space.
- **People don't go through things:** carried, thrown and shoved people now have their own collision. Racks, counters and the stairs are solid, walls can't be crossed, and heads stay under the ceiling (in the shop and your bedroom). Before, anyone near a wall counted as "already somewhere odd" and could then go anywhere.
- **Band speech bubbles:** band members (and people on the dance floor) only show a bubble while they're actually saying something. The bubble with the band's name on it is gone.

### Stairs to your room, bullies and bouncing (v48)

- **Stairs up to your room:** seven steps up the far wall of the listening room lead to a landing and a door marked "MY ROOM". Walk through it (or tap it) and you're in your bedroom, coming in by the corner where the bass used to hang. That door takes you back out at the top of the stairs. The bass now hangs on the black wall where the old door was, and the tapestry and ivy have shifted to clear the new door.
- **No more walking through walls:** walls now have solid lines that no step can cross. Before, leaning into a rack or a wall edge in VR let the stick carry you straight through.
- **Drink and anger on DJ nights:** tap anyone on the floor to see a card with their drink level (sober, tipsy, drunk, wasted) and an anger meter. Anger rises while they're drunk, when you refuse them a drink, push them, or leave them waiting at the bar.
- **Clear warning signs:** 🍺 over someone's head shows how drunk they are, 💢 and an orange ring on the floor mean they're about to kick off, and a 😡 with a flashing red ring marks a bully.
- **KO bullies:** a bully keeps picking fights until you deal with them. Three or four punches or pushes (a big VR swing counts double) knock them out cold, seeing stars for 30 seconds. On a phone, "👊 Punch" appears when you're next to one.
- **Throw them out:** pick up a KO'd bully (or anyone) and carry them to the front door, or throw them through it. On a phone, "🚪 Throw out" appears when you're carrying someone near the door. The crowd cheers and the night's energy goes up. A hired bouncer still goes after bullies too.
- **Bargain bin:** the "Go home" floor pad next to it (which read backwards from the shop side) is gone. The stairs and the "Go home" button replace it.

### Clearer pointer, button highlights and painted boards (v47)

- The VR laser is now a solid beam instead of a hairline. It turns green when it's on something you can use and flashes white when you press the trigger.
- A reticle (a ring with a dark outline) sits flat on whatever you're aiming at, and stays the same size on screen however far away the target is.
- Boards with buttons (the staff rota chalkboard, shop upgrades, the DJ console, the quick menu and the Record Lookup) draw a glowing box around the exact button you're pointing at. It flashes when you press it, and your controller gives a small buzz when you move onto a new button.
- On desktop the mouse gets the same highlight and a hand cursor. On phones, the button you tap flashes briefly.
- New board art made with Gemini: a real slate chalkboard with faint chalk doodles round the edges for the staff rota, a painted green sign with gold-leaf "SHOP UPGRADES" lettering, and a beige 90s CRT monitor around the Record Lookup window in VR. The live text is still written on top by the game.

### Fixes from a second audit (v46)

- Record Store Day customers now accept the exclusive they asked for. Before, they checked it against a different random album.
- Tapping a Saturday shift on Record Store Day with no DJ gig booked no longer crashes.
- A customer you shove out twice, or who leaves when you take over the decks, now leaves the queue properly, so the queue doesn't freeze.
- "Be the DJ" in the Work panel books the night you picked. Before, it was off by the number of bands.
- A third wrong record ends the customer straight away, so you can't be penalised twice.
- People leaving now free their figure, speech bubble and hitbox. The DJ booth and its console are freed after each night, so they don't stack up. Records you put back or hand over free their back-cover texture.
- Turning Free play mode off restores your own "play anything" setting.

### Fixes from a code audit (v45)
I checked each point in an outside audit against the code. These were real and are fixed:
- **Two shifts had the id `rsd`.** The older every-Saturday event clashed with the new monthly Record Store Day. It's now **Big Saturday**, and it's blocked on Record Store Day itself.
- **The DJ booth's turntables stayed in the deck list after the night ended,** because the booth was forgotten before they were removed. They're now removed first.
- **30-second listening-post previews:** a timer left over from the first track you previewed could cut off a later track on the same record. Each preview now has its own timer.
- **The "close enough" genre check never matched.** It used old genre family names, and genres are now fine-grained (like "heavy metal" or "dream pop"). It now compares genre families: Punk & Metal, Rock, Indie & Alternative and so on.
- **Floating "+£" text leaked graphics memory.** Each popup's texture and material are now freed when it fades, which matters on busy nights on the Quest.
- **The shop asked for posters 5 and 6,** which don't exist. It now only loads posters 1–4.
- **The bedroom still imported a furniture module** it no longer uses. The import is gone.

### Free play mode, for testing (v44)
Switch it on at the top of the **Work** panel. The HUD shows 🧪 FREE PLAY while it's on.
- **Everything is unlocked:** unlimited money, every shift and upgrade, every hired DJ, staff and bands free, 85% popularity.
- **Start anything right now:** any shift, Record Store Day, any hosted DJ night or band, or your own DJ set. No booking and no waiting for the right day.
- **During a shift or night:**
  - send in a story regular, a collector with a crate, a seller, a celebrity or a shoplifter;
  - make everyone drunk, or start a fight;
  - call a wall of death (and GO) or a circle pit.
- **Any time:** change the game speed (1×, 3×, 8×), cycle the weather, make a mess, write a random review, set the cat loose, skip to morning, or add £10,000.
- **In VR:** the quick menu has DJ night now, Band now, Be the DJ now, Record Store Day and Speed.
- **Your real progress is safe:** it's put aside when you switch free play on, and comes back exactly as it was when you switch it off (the page reloads).
- **Fixed:** ending your own DJ night early turned your wallet into NaN, because the wage was divided by zero customers. A wallet that's already broken is repaired when it next loads.

### Your real bedroom (v43)
Home mode is now Sam's old room, rebuilt from his photos and videos:
- **Behind the bed:** a black wall with a white-framed window, beige and brown striped curtains, and a shelf with a speaker, a red candle and an ornament. There's a subwoofer in the corner and a low dark double bed with white bedding.
- **Right wall:** a white mandala tapestry with ivy trailing along the top, over a black lower wall, and the orange bass hanging by the door.
- **Door:** a white door with the green jacket hanging on it.
- **The black wall:** your record collection, with a flat telly and the games console on pine drawers below it, and a keyboard leant against the wall.
- **The white wall:** a pine desk with two studio monitors, a mirror and your record player; an office chair; the electronic drum kit; the WELCOME sign; a t-shirt hung up with ivy; the cat tree with its little grey house; and a big leafy plant in the corner.
- **Floor and ceiling:** honey-coloured laminate floor and a big round ceiling light.
- **The cats:** the black cat is curled up on the bed, the tabby-and-white one is on the pillows, and the ginger-and-white one is up the cat tree. They breathe as they sleep; tap one for a purr. Tap the bed to sleep till morning.
- **Posters:** the poster frames show the game's own art (album covers and your stats), not copies of the real film posters.
- **Walls:** "My old room" is the default wall finish. The other wallpapers are still on the wish list, and the upgrades have moved to fit the new layout.

### Polish for the v41 features (v42)
- **Bands:** the guitarist and bassist play proper guitars, which stay visible once the avatars load. Name tags now say vocals, guitar, bass and drums, plus the band's name.
- **Record Store Day:** the HUD tells you the queue is waiting until you ring the bell to open the doors.
- **The Nantwich Needle on the counter:** the latest review lies there as a newspaper. Tap it to read the review.
- **Side B, the shop cat, stays out of the way** on DJ nights and on Record Store Day: she naps on the counter instead of wandering through the crowd.
- **Used stock:** the USED VINYL crate's sign shows how many records are in it, the cheapest price and 💎 if there's a gem. It updates as you change prices.
- **Regulars:** story customers have a 📖 on their request. On Mr Okafor's second visit his wife joins him for the dance.
- **Umbrellas:** on rainy days, customers come in with umbrellas, put them down once they're inside, and apologise for dripping.
- **Shop upgrades board:** it lays the upgrades out in two columns, so all twenty fit and can be read.

### Record Store Day, live bands, the shop cat, used stock, stories, weather and thicker walls (v41)
- **📀 Record Store Day:** the third Saturday of every month in the shop's calendar, 8am to 2pm.
  - Before opening there's a queue round the block, which you can see through the window. Ring the bell to open the doors and the first wave rushes in.
  - An "RSD exclusives" rack holds eight limited releases, one to three copies each. Most customers want one of them.
  - Tips are doubled.
  - When the last copy of something sells, whoever else wanted it kicks off at the buyer.
- **🎸 Live bands** (book them on the DJ board like a hosted night):
  - The bands: The Weaver Kids (indie), Crewe Death Council (metal), The Nantwich Rejects (punk) and The Cheshire Set (folk).
  - The booth turns into a stage with a drum kit, amps, a mic stand and a banner, and the band soundchecks before they start.
  - Bands pull 30% bigger crowds, and the mosh pit matches the genre.
- **🐈 Side B, the shop cat:** she sleeps on the counter (or in her bed, if you buy one), wanders about and goes to say hello to customers, who love her. Now and then she knocks a record off a rack: tap it to put it back. Tap her for a purr.
- **📦 Used stock:**
  - Collectors now come in with whole crates (6 to 10 records) to sell. Buy or haggle.
  - Every record has a condition grade from Mint to Poor, and some crates hide a rare gem.
  - Price each record yourself in the Work panel (−, +, Fair). They sell from the new USED VINYL crate by the window, and you keep the whole price. Overprice them and browsers walk away.
- **📖 Regulars with stories:**
  - **Dave** has been hunting one first pressing for twenty years. Keep an eye on the collectors' crates.
  - **Maggie** brings in her late husband Ron's collection over three visits.
  - **Jaz** starts a band, Static Cul-de-sac, and wants to play the shop: book them for free once she asks.
  - **Mr Okafor** is looking for his wedding song, and comes back with it for a dance.
  - Progress is in the Work panel under Regulars.
- **📰 Reviews:** after every DJ night or gig, The Nantwich Needle reviews it out of five stars. The score depends on crowd energy, numbers, the bar, fights and your staff. A good review means bigger crowds for a week; a bad one means smaller.
- **📻 New this week:** a rack at the front of the shop holds what you've actually been listening to lately, including records you've never scrobbled before. It uses your last.fm username and your own API key (set them in the Music panel), or Spotify's recently played (reconnect Spotify once to allow it). It refreshes every six hours.
- **🌦 Weather:** every day has its own weather, matched to the season, and you can see it through the shop window.
  - Rain brings in browsers who linger, and you hear it on the window.
  - Sunny Saturdays are rammed.
  - Snow keeps people home, but the ones who come tip well.
  - Customers comment on it.
- **🏈 Shoplifters run:** if a thief gets to the door, the tag alarm goes off and they leg it. Shove them, throw something at them or grab them to tackle them. You get the record back and a £10 reward.
- **New upgrades:** a pro sound system, a bigger dance floor, a second (headphone) listening booth, neon signs and a cat bed.
- **Thicker walls:** walls have real depth now, with solid edges at doorways and wall ends, so they no longer look like paper.

### Polish for the bar, the mop and browsing (v40)
- **On DJ nights the HUD has a bar line.** It shows the bar takings, how many people are waiting to be served (and that you can tap them), and the number of scuffles. Serve, water and refuse buttons appear the moment someone reaches the bar. A drink icon pops up over each waiting customer so you can see what they want.
- **Drinking pace.** Clubbers get their first drink sooner, then space out the rest, so the crowd gets merrier over the night instead of drunk straight away. If someone gets barged away from the bar while waiting, they walk back to their spot.
- **The mop on the phone.** You can now see the mop in your hands at the bottom of the screen; it swings while you scrub. Walking over a mess cleans it faster, and soap bubbles fly up as you scrub. The HUD and the staff rota board both tell you how many messes are left, and the HUD also reminds you on the day of your own DJ night.
- **Browsers look at what they're browsing.** People in The Stacks face the crates, and people in the listening room face the record player, rather than staring at you (unless you walk right up to them).
- **Fixed overlaps.** The ♪ FULL ALBUM / PREVIEW badge now sits below the HUD instead of covering it. The BAR neon sign hangs over the bar instead of in front of the posters.

### The bar, staff, the morning after and smarter customers (v39)
- **A bar on DJ nights.** A pop-up bar opens at the back right of the shop. Clubbers get thirsty and queue at it, asking for pints, ciders, cocktails, shots or water. Tap someone at the bar (or use the buttons) to serve them, give them water, or refuse them. Drinks money goes in the night's takings.
- **Drunks.** Every drink makes people louder and wobblier: they slur, sway, fall over, and sometimes throw up (cartoon style). Past a point some of them start on someone, or on you if you refuse them.
- **Hire staff and DJs** (Work panel, under Staff for DJ nights):
  - **Bar staff** (£25 a night) serve the drinks and cut people off when they've had enough.
  - **A bouncer** (£30 a night) breaks up fights and walks troublemakers out.
  - **Better DJs** pull a bigger crowd: DJ Crewe Cut, DJ Vinyl Vic, DJ Nightingale, and MC Big Sal, who needs a shop that's 40% popular.
  - Without a bouncer, more than two drunken scuffles costs you popularity.
- **The morning after.** After a DJ night the floor is covered in spilt beer, cups, broken glass, confetti and blood from the pit. Grab the mop and bucket by the left wall near the counter. In VR, sweep it over the mess; on the phone, tap a mess or walk over it. If you open with the floor still dirty, customers have less patience and popularity drops.
- **Scheduling.** The staff rota lists shifts soonest first and shows the date of each one. Once you've booked your own DJ night, shifts that come after it are locked until you've played it, and you can't sleep through it either. The morning of your night, you get a reminder.
- **Customers use the whole shop.** Browsers now wander into The Stacks and the listening room, not just the main floor. Some pick a record off the shelf and bring it to the till: just ring it up. Some ask to use the listening booth: say yes and they'll put a record on themselves (or hand them a record to try), then often buy it.
- **Fighting back actually lands.**
  - Customers wind up, lunge and hit you with a comic POW!
  - You're knocked back (never through walls), the view shakes, and you may drop the record you're holding.
  - Three quick hits floor you, and you see stars for a couple of seconds.
  - NPCs hit each other harder too.
- **Carrying people.** People you pick up can't pass through walls, racks or the counter, and they bump into things. They swing with your movement like a ragdoll, and they knock over anyone you swing them into. Hard throws bounce and leave people flat on the floor.
- **Wall of death, on your cue.** Calling a wall of death now splits the crowd and holds them there. Press **💥 GO!** (on the console, in the Work panel or in the VR quick menu) when you want them to charge.
- **Fixes:**
  - You no longer get stuck behind the DJ booth: there's more room back there, and collisions are checked where your head is.
  - Using the shop computer can no longer grab records through the wall.
  - The booth stays solid on later DJ nights in the same session.
- **The old Stacks directory board is gone.** "Stacks computer" takes you to the RecordFinder PC there instead.
- **More avatars:**
  - New customer types: ravers, metalheads, punks and pensioners. Metal nights pull more metalheads and punks; party nights pull ravers.
  - A wider crowd from the free Grifters Squaddies avatars.
  - Christmas chibis turn up in December, and Halloween monsters in October.

### Test pass and polish (v38)
- **The phone action bar scrolls** when there are lots of buttons. On short screens the top buttons used to end up behind the menu bar, where you couldn't press them.
- **📦 Add to DJ crate is only offered when it's useful:** off shift, on DJ nights, or when you're standing by the crate. That keeps the action bar short while you're serving.
- Ran the browser tests again; every one passes except a few early ones that no longer match the game. Ordering through Spotify was tested against a stand-in for the Spotify API.

### Order it in, a DJ crate and real scratches (v37)
- **Order it in.** If a record isn't on the shelves, search for it on the lookup computer and press **🛒 ORDER IT IN** (on the phone, use **Order it in** in RecordFinder). This searches Spotify's whole catalogue, or iTunes if Spotify isn't connected. The record turns up straight away on the **Special orders** rack with its real cover and track list. It's searchable and it plays like anything else, and it stays stocked between visits. On the phone you can send an order back with **Return**.
- **My DJ crate.** A record box beside the DJ booth that you can fill at any time. Drop a record into it, tap it while holding a record, or choose **📦 Add to DJ crate** from the quick menu. The crate holds copies, so the shop's records stay on the shelves. On a DJ night, tap the front record to load it onto the free deck (◀ ▶ flip through, ✕ removes). The console's Crate tab also lists your crate, with ✨ to switch to the quick picks.
- **MIX sounds.** The harsh needle thump has gone. Hitting MIX now plays one of seven DJ scratches (baby, chirp, transformer, flare, tear, spinback or turntable brake), never the same one twice in a row. The 🎚 button on the console picks one, chooses random, or turns them off.
- **Fixed the bargain bin sign.** Its two sides were in the same place and flickered through each other. Signs drawn before the web fonts load now redraw once the fonts arrive.

### Dark club lighting, pit calls, fights and cartoon gore (v36)
- **Ending a DJ set stops the music.**
- **Events are dark now.** When the club lights come on, the room lights fade right down and haze fills the room, so the lighting rig does the work. New fixtures: wall washes, two audience blinders that flash on drops, and an LED pixel bar on the front of the booth. New presets: **Metal** (deep red and white, blinders and strobe on the hits) and **Concert** (warm side washes, slow moving heads). The normal shop lighting comes back when the night ends.
- **The bell opens and closes the till.** On DJ nights the till starts closed, so customers only come to the counter after you ring the bell. Ring it again to stop serving. The HUD shows whether the till is open.
- **The DJ's speech bubble only shows while the DJ is talking.**
- **Some people push back.** About 1 in 3 customers (half of the goths, crate diggers and dads) will come after you if you shove them. If you're behind the counter they lean over it to get you. If they shove you, the screen edge flashes red, or your controllers buzz in VR. NPCs fight each other too, and people standing nearby chant "FIGHT! FIGHT!".
- **New breakdancing moves:** toprock, six-step, backspin, headspin, windmill, flare, worm, air freeze, kip-up, turtle and moonwalk.
- **Pit calls.** You can call a pit on any DJ night from the console (⚔️ Wall / 🌀 Circle buttons), the Work panel or the VR quick menu: "Wall of death!", "Circle pit!" or "Open the pit!". The crowd splits and then charges, with the hype shout, fog and confetti.
- **Heavier pit physics.** Bigger people are harder to move. Hard hits can lift people off their feet, and people knocked down fall backwards away from whoever hit them.
- **Cartoon blood and bruises.** Hard hits throw blood drops that leave splats on the floor (the splats fade after about a minute). Anyone knocked down sees dizzy stars, and after a few knocks they get a black eye and then a plaster on their head. To turn this off, untick **Cartoon blood and bruises** in Settings.

### Every DJ track through the record player; pick people up (v35)
- All DJ music now goes through the same record player as the listening room (so if a record plays in full there, it plays in full at the booth): records you put on the decks, the console's quick picks, and the resident DJ, who now puts real records on the decks: your own albums that fit the night (starting on your most-played song) plus the night's classics.
- Pick people up: grip someone in VR (from up to 6 m away) and move them; let go mid-swing to throw them. On a phone, “Pick up” carries them in front of you, then “Put down” or “Throw”. Thrown people fly, land, and may end up flat on their back. Dancers dance where you put them; queueing customers walk back to the counter. Grabbing the resident DJ hands you the decks.

### Real decks, Freestyle Night, pit chaos, throwing records, bargain bin (v34)
- **The DJ decks are real turntables:** take any record off any shelf, take the vinyl out and put it on a deck (VR), or hold it and tap “Put on deck A/B” (phone). It plays through the same record player as the listening room, in full on DJ nights (Spotify/YouTube when set up, previews otherwise). With a record already playing, the next one is cued on the other deck: pick the exact track on the console, then MIX. Tap a deck on the console to choose any track off the live record too. Fixes nights stuck on 30-second previews (Spotify's player is now woken up at the moment you tap or let go, and one failed track no longer turns full songs off for the night).
- **Freestyle Night:** play anything; well-loved records get the biggest cheer.
- **Mosh pit:** pit moves from real hardcore dancing (windmills, spin kicks, flying kicks, picking up change, swatting flies, bike fists, shoulder barges, the hardcore two-step) that actually land on whoever's in front, you included. People get knocked flat on their back and their neighbours stop to help them up. Circle pits and walls of death break out when the energy's high.
- **Throw records:** fling a record in VR (or tap Throw it): it spins through the air, can knock people over, then finds its way back to its shelf.
- **Hype:** “OK LET'S GO!” through the PA, loud with reverb, plus fog cannons and a confetti burst. The resident DJ does it now and then too.
- **Just hands:** no instruction panels or controller models in VR; messages still pop up briefly when needed.
- **Bargain bin:** your least-played albums in a crate by the front window, £2.99 each.
- **Pick your resident DJ** from every avatar in the shop (chalkboard DJ board, or the Work panel).

### Better genre racks (v33)
- About 40 specific genres in 11 families (Shoegaze & Dream Pop, Britpop & Madchester, Post-Punk & New Wave, Indie Pop & Twee, Psych & Prog, House & Techno, Soul & Motown, Grime & UK Rap…).
- Every tag is scored with whole-word matching and the most specific keyword winning ("indie pop" beats "pop"); tags that aren't genres ("seen live", "female vocalists", "british", decades) are ignored. The old loose matching put "female vocalists" under Jazz and "modern" under Mod.
- The genre racks are built from your top 1,200 albums instead of 300, so each has several pages. When there are more genres than racks, narrow genres fold into their family first ("More Indie & Alternative"); whole families only fold into "Everything else" as a last resort.
- With Spotify connected, its artist micro-genres are added when it returns them (the game stops asking if Spotify sends back nothing). Playlist names still help, and iTunes fills gaps for your top albums.
- Tags are kept on the device, so genres can be re-sorted without asking again.

### Mosh pits, pushing, taking the decks, lighting desk, real hands (v32)
- **Real hands in VR:** skinned hands (the WebXR generic-hand model, W3C licence, in assets/hands) hold the controllers, and the fingers follow what you touch: index curls on the trigger and points when you lift it off, the others squeeze with grip, the thumb drops onto the buttons. Put the controllers down and hand tracking drives the same hands. Skin tone (or gloves) in Settings.
- **28 dance moves:** headbang, pogo, skank, disco point, the twist, YMCA, robot, running man, vogue, sprinkler, air guitar, shuffle, floss, lasso, body roll, hip roll, shoulder shimmy, spins and more. Each genre has its own set, every dancer has favourites, and they change move every few bars. The DJ actually DJs: hand on the headphones, hand on the deck.
- **Pushing:** walk into people, shove them with your hands in VR, or use the Push button. They stagger, grumble and walk back. Shove a customer at the counter twice and they storm out.
- **Mosh pits:** on punk, metal, grunge and emo nights with the energy up, the middle of the floor becomes a mosh pit: moshers bounce off each other, and off you (controllers buzz in VR).
- **The DJ keeps the song to themselves** unless you ask (point at them, or "Ask the DJ what's playing").
- **Push the DJ off the decks** and they're yours: the music keeps going, their set becomes your crate, and the counter closes for the night.
- **Real records on the decks:** drop a record on a platter (VR), or hold one and tap "Put on deck A/B". Its track list appears on the console: pick the song to cue, then MIX.
- **Lighting desk:** on the console's Lights tab, the Work panel, or the VR quick menu. 10 presets (Auto, Party, Rave, Chill, Disco, Laser show, Spotlights, UV glow, Rainbow, Strobe), 10 colour palettes, mirror ball / beams / lasers / LED floor on or off, speed, brightness and how dark the room goes. Saved per genre. Strobe is off unless you pick it.
- **DJ console screen:** no longer cut off at the bottom; grab it with grip to move it, or use the ▲ ▼ ⟲ ⟳ buttons on it (↺ resets). Its position is remembered.

### Spotify playlists and faster genres (v30)
- **Your playlists in the shop:** with Spotify connected, the playlists you own (or collaborate on) sync once a day, or on demand from Music → Sync playlists now. They share one “Your playlists” rack: its arrows flip from playlist to playlist. Albums you've scrobbled are your own records; anything else turns up as a guest record you can play.
- **Genres, faster:** MusicBrainz is asked about 12 artists per request instead of one, so a new library's genre racks fill in under a minute. iTunes still fills any gaps, and playlist names (“Indie bangers”, “Sunday jazz”) hint at genres for artists nobody else could place.
- Updated for Spotify's 2026 Development Mode changes: playlist songs are read from the new address, and track details are fetched one at a time.

### Your own last.fm CSV (v29)
- Load a CSV on the quiz page (Who's playing) or straight from the record shop (How it works → Your scrobbles → Load a last.fm CSV). Everything uses it: the quiz, the shop's racks and Stacks, customers' requests, DJ nights and your own nights, the arcade and home.
- It's kept on the device (IndexedDB), so it's still loaded next time, and big histories fit. Tested with a 450,000-scrobble file. "Back to the built-in library" or Reset undoes it.
- Reads the common exports: lastfm.ghan.nl (recenttracks-USER-….csv, with uts/utc_time), benjaminbenben's lastfm-to-csv (no header: artist, album, track, date), and other header layouts (Artist/Artist Name, Track/Title/Song, Album, Date/Played At/Timestamp), separated by commas, semicolons or tabs, with or without a byte-order mark. A file with no dates still makes a library.
- Each library keeps its own shop progress, so loading a friend's file doesn't touch yours.
- The needle-drop crackle now plays for the first few seconds and fades out under the music.

### Club nights, being the DJ, and YouTube (v28)
- **Club lighting on DJ nights:** a mirror ball throwing spots round the walls, four moving-head beams on a truss, a laser fan, an LED dance floor and thumping speaker stacks. The house lights dim, colours and movement suit the genre (chill nights are slow and warm, metal and drum & bass are fast and red), and everything follows the beat: the real bass when it can be measured, otherwise the night's tempo. Dancers move on the beat.
- **Full songs:** with Spotify Premium or YouTube set up, the hired DJ plays whole songs (about 18 minutes for a set). Playlist nights (Spotify or YouTube) play full songs too. Without either, it's 30-second previews as before. Switch on the chalkboard or in the Work panel.
- **Be the DJ:** chalkboard → DJ nights → Be the DJ yourself (or the Work panel). Pick a genre and how hard to promote it: word of mouth tonight (free), flyers or posters for tomorrow, or posters plus a local radio advert in two days. Posters go up inside and facing the street, customers talk about it (more hype, bigger crowd), and if you don't turn up, popularity drops.
- **On the night** you're behind the decks with a console: your crate (tracks that fit the night, plus a few wildcards from your own top records), two decks, MIX, Hype and End night. On-genre tracks, smooth mixes and shouted requests raise the energy; off-genre tracks, repeats and dead air drop it. Energy drives the dancing, the lights, tips for the DJ and the popularity you get. When it's dead, people leave.
- **Dancers keep their own spot** on a loose grid across the floor, spilling round the edges when it's packed.
- **YouTube:** Music button → YouTube. Add your own YouTube Data API key (free, stays on your device) and owned records, DJ nights and your own nights can play from YouTube. A YouTube playlist link gives you a playlist DJ night without a key. Choose Spotify or YouTube under “Full songs from”.
- **SCROBBLE TV:** a double-sided screen hangs between the counter and the dance floor. On phones and computers the real music video is laid over it; in VR it shows each video's picture and title, because headsets can't show web videos inside the 3D shop.

### Polish (v27)
- The chalkboard's DJ night and Spotify playlist pages now actually draw (they used to stay on the rota).
- The VR quick menu's Work & home tab lists the three shifts coming up soonest, with their day and time.
- Rota and Work panel show each shift's days, next slot and roughly how many customers to expect at your popularity.
- The phone HUD no longer blocks taps, and the preview badge sits clear of it on small screens.
- The passthrough button only shows on headsets that support both AR and VR.
- Customers no longer share names with the off-shift regulars (Dave, Priya, Marge).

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
| `stats.js` | Interactive stats |
| `export.js` | Gemini pack export |
| `vr.html`, `shop.js`, `lib/` | Scrobble Records VR shop (three.js r160) |
| `sound.js`, `stacks.js` | Generated 3D sound effects; The Stacks directory board |
| `avatars.js` | Customer avatars (100Avatars, CC0) grouped by customer type |
| `arcade.js` | The arcade cabinet and its six games |
| `mr.js`, `props.js` | Passthrough room mode, and the loader for open-source 3D props |
| `assets/kaykit/` | [KayKit Furniture Bits](https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0) by Kay Lousberg (CC0): furniture for the bedroom and your room |
| `assets/boombox/` | Boom Box from the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets) (CC0), textures shrunk to 512px for Quest |
| `lib/addons/` | three.js r160 add-ons (MIT): GLTFLoader, RoomEnvironment, RoundedBoxGeometry, XRControllerModelFactory with motion-controllers |
| `work.js`, `home.js` | Work mode (shifts and customers) and your bedroom, plugged into `shop.js` through its `EXT` hooks |
| `spotify.js` | Spotify sign-in, matching and playback for the shop |
| `catalog.json` | Every album (with its songs) and single, for the shop. Rebuild with `Agg.catalogue(csvText)` |
| `textures/` | Photo textures made with Gemini (floor, brick, plaster, rack wood, concrete, velvet, rug) with bump maps; the shop falls back to drawn textures until they load |
| `posters/` | Optional shop posters for everyone |
| `agg.js` | Turns a CSV export or last.fm API pages into the game's data |
| `data.json` | Default scrobble library |
| `config.js` | Optional last.fm API key and the Spotify Client ID |
| `manifest.webmanifest`, `sw.js`, `icons/` | Android install and offline support |
