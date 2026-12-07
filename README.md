# ⛏️ Har-Bur Archaeologist

An anime-styled archaeology adventure for upper-middle-school players, inspired by DiG-iT! Games' *Excavate!* ("Dig It!") series. Dig up **150 real artifacts** from ancient **Mesopotamia, Egypt, India, China and Greece**, read about each one, answer the curator's question, and build five museums.

**▶ Play:** https://grokgames-collab.github.io/har-bur-archaeologist/
**⬇ Single-file download:** [`har-bur-archaeologist.html`](har-bur-archaeologist.html). It is one self-contained HTML file with all art, fonts, music and sound inside, so it works offline.

## Features
- Title screen, then a level list (Mesopotamia → Egypt → India → China → Greece). Only Mesopotamia starts unlocked; the other sites unlock with codes typed on that screen.
- Hand-painted anime look: every archaeologist is an animated sprite (idle, walk, pick, shovel, trowel, brush, climb, celebrate) with rim light and hair sway. Tools, terrain strata, camp props and lamps are painted, and digs throw chips, sparks and dust.
- No map, radar or detector. The only clues are faint flecks in the soil right next to a find (which look just like the natural debris everywhere) and an occasional hollow sound when you strike next to one.
- 10 playable archaeologists, each with a backstory and a field talent.
- Each site is a huge excavation, 360 × 96 tiles, with strata, rock, buried mud-brick ruins and caverns. Thirty artifacts are hidden in it, and finding all of them should take about an hour or more.
- **Gentle technique:** look for flecks of pottery, charcoal and bone in freshly exposed soil. When you step or aim within a few blocks of a buried find, a soft chime and an amber "Artifact nearby" warning appear — they do not point the way, they only tell you something is close, so you can switch to the **Trowel** to expose it and the **Brush** to lift it out. A shovel blow on an artifact, or a pickaxe swing right beside one, cracks it loose and it gets re-buried somewhere else.
- Museums: each find goes to the Curator's Desk for a question. A wrong answer re-buries the artifact at random. A right answer puts it in an interactive exhibit you can turn, zoom and read.
- Scoring rewards fast finds, right answers, total time and accuracy. Three save slots, autosave, a victory deed cutscene, initials and a Hall of Fame.
- Earn all five deeds to get the **Golden Key** cutscene and the Hall of All Museums, which includes an atlas of the real museums that hold each artifact.
- **Replays:** once you earn a museum's deed, a **See deed!** button appears in that museum to rewatch the cutscene. In the Greece museum a **Golden Key** button replays the key cutscene once you have the key. Replays never change your score, saves or the Hall of Fame, and skip the initials step.
- **Curator mode (preview cheat):** type `museum` on any screen (not inside a text box) to unlock all five sites and show all 150 artifacts, every deed and the Golden Key. Nothing is written to save slots or high scores. Type `museum` again to put everything back exactly as it was. While it is on, "Visit site" opens the sites with every artifact already on display.
- Camp props (tent, sign, crates, barrels, lamppost, sieve, wheelbarrow, tripod) are planted into the ground, with grass/dirt drawn over their bases, so nothing floats.

Built for a desktop browser with keyboard and mouse (it opens straight from file://).

Controls: A/D move · Space jump · W/S climb trench walls · hold mouse to dig · 1–4 tools · L lamp · M museum · Esc pause · N mute.

Artifact illustrations are artistic renderings of the real objects. Source modules are in `src/`, and `tools/build.py` builds the single file.
