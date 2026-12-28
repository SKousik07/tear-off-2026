# Putting Tear-off 2026 on GitHub Pages

The site is just files: GitHub builds it and serves it. Photos are never uploaded. Everything happens on the phone that opens the page.

Phones only allow video making (WebCodecs) on **https** pages. GitHub Pages is https, so the phone test happens there, not over Wi-Fi to your Mac.

## 1. Make the repository (once)

1. On github.com, click **New repository**.
   - Name: `tear-off-2026`. The site will be at `https://<your-username>.github.io/tear-off-2026/`.
   - **Public.** Free GitHub Pages needs a public repository, so anyone can read the code. Your photos are never in it.
   - Don't add a README, .gitignore or licence. The project already has what it needs.
2. In Terminal, in this folder:

```bash
cd ~/Developer/tear-off-calendar
```

```bash
git init -b main
```

```bash
git add .
```

```bash
git commit -m "Tear-off 2026"
```

```bash
git remote add origin https://github.com/<your-username>/tear-off-2026.git
```

```bash
git push -u origin main
```

`.gitignore` keeps these on your computer only: `review/` (the test videos, 213 MB), `calendar-kit.zip`, `node_modules/`, `dist/` and `.claude/`.

## 2. Switch on Pages (once)

1. In the repository on github.com, go to **Settings → Pages**.
2. Under **Build and deployment → Source**, pick **GitHub Actions**.
3. Open the **Actions** tab. The run "Deploy to GitHub Pages" takes about a minute. If it ran before Pages was switched on and failed, click it, then **Re-run all jobs**.
4. When it's green, the address is shown on the run and in **Settings → Pages**.

From then on, every `git push` to `main` updates the site within a minute or two.

## 3. Test on one iPhone and one Android

Open the address on each phone: Safari on the iPhone, Chrome on the Android. Go through the list and note what happens.

| # | Do this | Expect |
|---|---------|--------|
| 1 | Open the page | "Tear-off 2026" with 12 month boxes, fonts look like the calendar |
| 2 | **Add photos**, pick about 15 from the gallery, from different months | Each lands in the month it was taken; the total shows "N photos · video X s" |
| 3 | Tap a photo | Its calendar page shows; drag and pinch move and zoom the photo |
| 4 | Type a note, change the date, switch the circle off and on | The page updates as you type |
| 5 | Close the browser fully, open the page again | All photos and edits are still there |
| 6 | **See my video**, press **Play** | The riffle, then each page tears, with sound |
| 7 | **Save video**, keep the screen on | The progress bar moves; at the end: "Done in … · … s video · … MB" |
| 8 | **Save to phone** → **Save Video** (iPhone) or save/share (Android) | The video is in Photos / Gallery and plays with sound |

**Please send me:**
- The "Done in …" line from each phone, which is the real export time.
- The phone model and iOS / Android version.
- Anything that looks wrong, ideally with a screenshot.

## Good to know

- **iPhone keeps your photos longer if the site is on the Home Screen:** Share → **Add to Home Screen**. Otherwise Safari may clear them after about 7 days without a visit.
- **iOS 17 or later is needed** to save the video (the browser's video encoder). Older iPhones can still preview.
- **HEIC photos:** on iPhone the photo picker converts them. On Android, Chrome may not open HEIC files; the page then says how many photos it could not open.
- **Start over** at the bottom of the first page removes everything from the phone.
