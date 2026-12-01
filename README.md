# Word Wizard – vocabulary practice

A small phone and tablet web app that helps a 4th grader practice weekly vocabulary words.
It's plain HTML, CSS and JS with no build step, no server and no outside libraries.
All data stays in the browser on the device (localStorage). There are no ads, no accounts and no outside links.

## Modes
- **Flashcards**: tap the card to flip it from the word to its meaning and example sentence. **🔊 Hear it** reads the word aloud (and the meaning too when the card is flipped). After each card, tap **I know it!** or **Still learning**. Words she's still learning come back more often. Getting a word right 3 times in a row masters it (🏆 and +3 stars).
- **Match Game**: up to 6 words and meanings. Tap a word, then its meaning. There's a timer and a best time for each list, plus confetti at the end (+5 stars).
- **Hear & Spell**: the app says a word out loud and she types it, then presses Enter or **Check**. When she's right she hears a chime, gets +1 star and moves on. When she's wrong she hears a buzz, the box turns red, it shows her try next to the correct spelling (the letters she missed are highlighted), says the word again and waits for **Next** (or Enter). Rounds are 10 words, or the whole list if it's shorter. Missed words come back more often. Spelling right also counts toward mastering a word, and a miss sends it back to "still learning". If the browser can't speak, it shows the meaning as a clue instead.
- **My Stars**: stars today, the day streak, words mastered, the best match time, best spelling score, a 7-day star chart and progress for each word.
- **🔒 Grown-ups**: add, edit and delete words; paste many words at once; make several named lists ("Week of Dec 1") and pick which one she practices; set an optional 4-digit PIN; reset progress.

Bulk paste format, one word per line: `word - meaning`, with an optional `| example sentence` at the end.
A `:` or a tab also works as the separator.

## Voice
- **Starter words** play natural recorded clips (Microsoft neural voice `en-US-JennyNeural`, made with `edge-tts`) from `audio/`. Each word has `word.mp3` (spoken slightly slow), `word-m.mp3` (the meaning) and `word-s.mp3` (the example sentence). A meaning or sentence clip is only used while that text still matches what was recorded. Otherwise the device voice reads the edited text.
- **Words a grown-up adds** use the device voice. The app picks the clearest English voice it can find (Enhanced/Premium/Neural/Natural, Google US English, Samantha, Ava and so on) and skips the robotic novelty voices. In Grown-ups, under **Voice**, you can pick a voice, change the speed and test it.
- **Your own voice:** tap ✏️ on a word, then 🎙️ Record. The clip is stored on this device (IndexedDB) and is used before any other voice.
- Order used: your recording → recorded clip → device voice. If a clip can't play, it falls back to the device voice.
- To regenerate clips after changing the starter list: `/workspace/vocab_tools/make_audio.py` (on the build box).

## Files
`index.html`, `styles.css`, `app.js`, `manifest.json`, `sw.js` (offline and add-to-home-screen), `icon.svg`, `icon-192.png`, `icon-512.png`, `audio/*.mp3` (36 clips).
All paths are relative, so it works from a subfolder such as `https://mummerone.github.io/vocab_app/`.

## Updating
When you change files, bump `?v=N` in `index.html`, the matching entries in `sw.js`, and `CACHE` in `sw.js`, so phones pick up the new version.

## Run locally
`python3 -m http.server 8000`, then open http://localhost:8000/
