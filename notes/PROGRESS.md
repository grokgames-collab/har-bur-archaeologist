# Har-Bur Archaeologist build notes
- src/: game source modules; tools/build.py inlines into har-bur-archaeologist.html
- gen/: generated anime art (GenerateImage), cropped into assets
- audio engine based on where-is-brysa-melbey/js/audio.js (sibling feel)

## Status (Dec 6 ~20:25 ET)
- Game code done: src/core.js world.js render.js ui.js main.js style.css; build: `python3 tools/build.py`
- Tests: `python3 tests/test_game.py > shots/test_log.txt` (37 checks; all passed before last visual patch)
- Last patch: richer soil textures, softer far silhouettes, lighter darkness, bigger atlas pins + "many museums" list
- Remaining: rebuild+retest, push to GitHub grokgames-collab/har-bur-archaeologist (index.html copy, README, .nojekyll), enable Pages
- Pushed to github.com/grokgames-collab/har-bur-archaeologist, Pages enabled (main /)

## Round 2 (Bryan feedback pt1u, Dec 6 20:40 ET) — desktop only (mobile dropped by steering msg)
Plan:
1. Hero sprites: GenerateImage 4x3 pose sheet per hero w/ portrait ref (gen/sp_<id>.*) -> assets/spr/<id>_<n>.webp; frames: 0 idle,1-3 walk,4 pick up,5 pick down,6 shovel,7 shovel lift,8 trowel kneel,9 brush kneel,10 climb,11 celebrate. Strip-warp sway + rim light in render.
2. Tools sheet (gen/tools) -> HUD icons + lamp sprite.
3. REMOVE minimap, survey pulse/Q, glint. Hints radius 1 (meilin 2), faint flecks only; weak chime only when digging tile adjacent. Kenji perk->lamps, Zaid perk->brick.
4. Terrain: generated painterly strata textures per level (2x2 sheet), mirror-tiled world-aligned; shared rock/brick/bedrock/backwall sheet. Camp props sheet. Remove procedural silhouettes.
5. Tests at 1920x1080 & 1366x768; add check no #mini / no survey.
- sp_amara done (gen/sp_amara.jpg); same prompt w/ ref p_<id>.jpg for others
- sprite sheets saved gen/sp_*.jpg (all but elena good; liam = regenerated v2)
- sp_elena (v2) + tools.jpg (3x3: pick,shovel,trowel,brush,lantern,compass,journal,crate,loupe) saved. Next: terrain sheets ter_<lv>.jpg 3x3 (strata1-5, rock, brick, backwall, bedrock), camp props
- ter_<lv>.jpg saved (3x3: s1..s5, rock, brick, backwall, bedrock)
- assets/spr/ built by tools/process_r2.py (hero_<id>.webp strips 12x200px, src/sprmeta.json [bottom,top,headX]); tool_*, prop_*, ter_<lv>_<0-8>
- code: sprites/tools/props/terrain wired; survey+minimap removed; build.py includes spr + SPRMETA. NEXT: smoke screenshots, update tests
- tests/test_game.py now 1920x1080 + no-map/local-hint/sprite checks; tests/shot.py for gameplay shots (g3_* latest)

## Round 2 status (2026-12-06), done
- Dig progress uses corner brackets, a progress ring, darkening and procedural jagged cracks (the black spokes are gone).
- Surface steps limited to 1 tile per column, plus painted curved ramps with a grass/sand lip.
- Terrain swatch brightness capped (Greek marble no longer glows in the dark).
- Tests: 43/43 pass at 1920x1080 (shots/) and at 1366x768 (shots/768/). Gameplay shots are shots/g3_*.

## Camp props + toolbar (2026-12-06, after Bryan's Greece screenshot)
- Camp pad is now perfectly flat for x < CAMP (CAMP raised to 40 so the tripod has a 3-tile apron). Slopes begin after the equipment, blended in over 8 tiles.
- Every surface prop (barrels, lamppost, museum, sign, crates, sieve, tent, wheelbarrow, tripod) is drawn with its feet on Dig.footY() — the lowest live ground under its full footprint — so a prop settles if the dirt under it is ever missing (e.g. an old save).
- The top 3 tiles of the camp pad are undiggable ("Careful — that is the camp…"). Player spawn and "return to surface" sit on groundY.
- Toolbar: brush stays 4, lamp is L, with a small key badge so L cannot be read as 4. Test asserts ['1','2','3','4','L'].
- New tests: for all 5 sites, pad is flat, each prop's base matches ground height under its footprint, spawn is on the pad, camp surface cannot be dug. 64/64 pass at 1920x1080.
- Camp screenshots: shots/g4_camp_{meso,egypt,india,china,greece}.png (1920x1080).

## Grounding, jump shadow, proximity warning, sign text (2026-12-07)
- Camp props: measure the lowest opaque pixel row of each image, seat that row at groundY+4px (planted into dirt/grass). Tight soft AO ellipses at the contact, not hover drop-shadows.
- Player shadow uses groundY(px, feetY) so it stays on the floor in tunnels and on the surface; it shrinks and fades with jump height and never rides the sprite.
- Proximity: Chebyshev range 3. On entering range, a soft chime; while in range a heartbeat speeds up as you get closer. Amber HUD banner: "Artifact nearby / Switch to the Trowel (3) or Brush (4)". No direction or exact location. Tutorial + README updated.
- Museum sign: "MUSEUM" / "press M" centered on the board (source y 36–152).
- Tests: opaque base within 2px of ground+plant at all 5 sites; shadow stays at ground Y during a jump; warning on at 2–3 tiles, off outside, no direction. 73/73 pass.
- Shots: shots/g5_camp_greece.png, g5_camp_meso.png, g5_jump.png, g5_near.png (1920x1080).

## Round 5: planted props, Curator mode, replays (2026-12-07)
- Camp props: per-prop `foot`/`deep` source rows in CAMP_PROPS (perspective art has legs that end at different rows), shallowest foot seated PROP_SINK=6px below the ground line, so deeper legs/wheels end 6-25px below it. The camp is drawn BEFORE the tiles so the grass/dirt crust overlays the bases, plus a foreground `fringe()` of soil mounds, pebbles and grass blades. Wheelbarrow is tilted so both wheel and legs touch the ground. Pixel audit: no base column ends more than 1.5px above the ground line at any prop.
- Cheat "museum": global typed sequence (ignored in input fields, 2.5s idle reset, case-insensitive). Snapshot of prof in memory; Store.frozen blocks saveSlot/addScore/delSlot; unlocks all, 150 exhibits, 5 deeds (marked cheat:true), golden key. Typing again restores the snapshot and returns to the screen you were on (title, slots, the same dig with tiles and position, or the level list). 'Back to expeditions' is disabled while it is on.
- Museum buttons: #mDeed 'See deed!' (deed earned or cheat) and #mKey 'Golden Key' (Greece, key earned or cheat). Replays flow through victory/deed/goldenKey(replay=true): stored score/date, no saves, no initials, 'Back to the museum' and an early-exit button.
- Tests: 104/104 pass. Shots: shots/g8_zoom_*.png (camp crops), r5_museum_see_deed_and_golden_key_greece.png, r5_deed_replay.png, r5_goldenkey_replay.png (1920x1080; shots/ is git-ignored).
