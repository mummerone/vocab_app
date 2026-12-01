# Word Wizard – vocabulary practice

A small phone and tablet web app that helps a 4th grader practice weekly vocabulary words.
It's plain HTML, CSS and JS with no build step, no server and no outside libraries.
All data stays in the browser on the device (localStorage). There are no ads, no accounts and no outside links.

## Modes
- **Flashcards**: tap the card to flip it from the word to its meaning and example sentence. **🔊 Hear it** reads the word aloud (and the meaning too when the card is flipped). After each card, tap **I know it!** or **Still learning**. Words she's still learning come back more often. Getting a word right 3 times in a row masters it (🏆 and +3 stars).
- **Match Game**: up to 6 words and meanings. Tap a word, then its meaning. There's a timer and a best time for each list, plus confetti at the end (+5 stars).
- **My Stars**: stars today, the day streak, words mastered, the best match time, a 7-day star chart and progress for each word.
- **🔒 Grown-ups**: add, edit and delete words; paste many words at once; make several named lists ("Week of Dec 1") and pick which one she practices; set an optional 4-digit PIN; reset progress.

Bulk paste format, one word per line: `word - meaning`, with an optional `| example sentence` at the end.
A `:` or a tab also works as the separator.

## Files
`index.html`, `styles.css`, `app.js`, `manifest.json`, `sw.js` (offline and add-to-home-screen), `icon.svg`, `icon-192.png`, `icon-512.png`.
All paths are relative, so it works from a subfolder such as `https://mummerone.github.io/vocab_app/`.

## Updating
When you change files, bump `?v=1` in `index.html`, the matching entries in `sw.js`, and `CACHE` in `sw.js`, so phones pick up the new version.

## Run locally
`python3 -m http.server 8000`, then open http://localhost:8000/
