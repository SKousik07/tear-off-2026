# Build: Tear-off 2026, a calendar video maker

Build a small static website (Vite, plain JavaScript, Three.js 0.170) in THIS folder. Do not touch my reels-editor project. It must run fully in the browser with no server, so it can go on GitHub Pages. Phone first.

## What is in this folder
- `scene.js`: the working 3D scene (wall, card, pad, metal strip, light, one sheet tearing). Keep its look, light, camera and tear motion. `render(t)` draws the tear at time t.
- `textures/`: wall, paper, metal, card and window-light images it loads. The scene loads them from `textures/`. `nov`, `dec`, `cover`, `end` are SAMPLE sheets.
- `sheet-layout-reference.py`: exact sheet layout (1560 x 2160), colours, fonts and positions. See `sheet()`, `cover()` and `end()`.
- `reference/`: approved frames, the tear clip, the rip sound and the upload screen design.

## What people do
1. Upload up to 12 photos, one per month (JPG, PNG, HEIC). Fill the month and date from the photo's EXIF date when it has one. Otherwise let them pick it.
2. Tap a photo to crop, change the date, and write a short handwritten note.
3. Edit the first-page text (default "My year in 12 photos") and last-page text (default "What's next for me?").
4. Preview, then tap "Make my video" and save an MP4.
Follow `reference/upload-screen.html`. No personal names or headings on the calendar. Keep the small "made with @kousiked" label on the card.

## Sheets
Draw each sheet on a canvas in the browser, matching `sheet-layout-reference.py`: photo on top, large date (Bowlby One), month, year and weekday (Archivo), blue pen circle and note (Covered By Your Grace). Work out the weekday from the date. Sundays are red #c3202b, other days green #1d5c40. Bundle the fonts. Shrink long notes to fit.

## Video (1080 x 1920, 30 fps, about 15 s for 12 photos)
- Cover holds 0.8 s, then tears.
- January holds longest (0.9 s). Holds shorten gradually to about 0.35 s by November, and later tears start before the last sheet has fully fallen.
- December holds 1.2 s, then tears to show 1 January 2027, which holds 1.5 s.
- Must also work with fewer than 12 photos.
- Very slow camera push-in. Tiny shake on each rip. Rip sound on every tear with small pitch changes. No music.

## Export
- Render frame by frame, not a screen recording. Encode H.264 MP4 with AAC using WebCodecs and the `mediabunny` package. Show a progress bar.
- `scene.js` averages many renders per frame and copies pixels on the CPU. That is too slow for phones. Do the averaging on the GPU with a float render target.
- Quality levels: 2 to 4 samples while still, 6 to 8 while tearing, chosen by a quick speed test. Reuse the still frame while nothing moves. Use a 2048 shadow map on phones, and 720 x 1280 as the fallback.
- If opened inside Instagram's browser, show "Open in Chrome or Safari to save your video" with a copy-link button.
- Photos never leave the device. No analytics and no uploads.

## Order of work: stop and show me after each step
1. The scene running with one tear and my own photo. Compare it side by side with `reference/`.
2. All sheets with the full timing, in preview.
3. Upload screen and editing.
4. MP4 export. Report the real export time on my computer.
5. Instructions to put it on GitHub Pages and test it on one iPhone and one Android phone.
