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
