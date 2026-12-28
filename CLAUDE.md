# Antariksha: rules for every thread

Read this first, then `docs/PLAN.md` for status and open questions, and `docs/SOURCES.md` before adding any data. If these rules and the plan disagree, stop and ask the owner.

## What it is

A free static website that opens on the real sky above the visitor now, by modern astronomy, in a clean, modern look. Name: Antariksha (অন্তরীক্ষ). Address: https://antariksha-sky.github.io/.

`docs/PLAN.md` is the living plan. Nothing beyond the step in progress is built or scaffolded.

## How to work

- One thread and one step at a time. Stop after each step and wait for the owner's OK.
- Work on a sub-branch and run every check there, then merge to `main` and push. No pull requests. A push to `main` publishes the site. Never force-push `main`.
- If something is unclear, ask, with a recommended default for each question. The owner is not versed in astronomy: settle technical choices by the best source, and say in plain words what was chosen.
- Every report, and the step's record in `docs/PLAN.md`, lists separately what was verified (and how) and what was not. A thing counts as working only after the test most likely to break it.
- Changing one thing must not make another worse. If a trade-off is unavoidable, say what gets worse and let the owner decide.
- No hype, no invented facts, values or sources, in the site, the documents or commit messages.

## Copying from Khagola

- Source: https://github.com/khagola-sky/khagola-sky.github.io, public, same owner. Clone it outside this repo. Never push to it.
- Its CLAUDE.md, docs/PLAN.md and tests hold lessons already paid for on phones, privacy and loading. Read the parts that matter before building the same thing. On look, astronomy and content, follow this file instead.
- Copy what `docs/PLAN.md` lists, with its tests. Leave out what it says to leave out. Record the commit it came from in `docs/SOURCES.md`.
- After the copy neither site depends on, links to or mentions the other.

## Stack

- TypeScript, Vite, and our own small WebGL 1 code. No Three.js: it made loading too slow. Static, on GitHub Pages, base path `/`. No backend, no accounts.
- `src/engine` is pure functions, with no DOM or drawing, tested with Vitest. One core answers "where is this, from this place, at this time". Sun, Moon, planets, stars, events and the panjika are all expressions of that core, not separate systems.
- `.github/workflows/pages.yml` deploys `public/` on every push to `main`, and a placeholder is live. Keep it until step 1 is ready, then make the workflow run all checks, build and deploy `dist/`.
- A Content-Security-Policy meta tag allows only this site's own files: no inline styles or scripts, no `data:` URLs. Test on the built site, because the dev server runs without the policy.

## Look

- The sky fills the screen and looks natural, as an eye or a camera sees it: blue by day, coloured at dusk, stars as points of light, never cartoonish (owner, 2026-12-28). What it says by day is in `docs/PLAN.md`, "Settled".
- Near-black and soft white, with one calm blue that only marks what can be tapped or is selected. Reading pages follow the device's light or dark setting. No frames, textures or glow around what is written.
- Inter. No text under 12 px, most of it 15 px or more.
- Four places in one bar at the bottom: Sky, Today, Events, Space. One card at a time, from the bottom, closed by a swipe or a tap on the sky.
- Plain words first ("Low in the east"). Exact numbers are one tap further in.
- Red night mode turns the whole screen dim red.

## Astronomy

- Positions come from the `astronomy-engine` npm package. Never test it only against itself: use JPL data or a library built on it.
- The Moon's place depends on where the visitor stands. Use their place for the sky, and the Earth's centre for tithi, nakshatra, yoga and karana.
- For tithis and moon phases, use apparent longitudes from the core. Do not use the library's `SearchMoonPhase`: it leaves out the aberration of the Sun's light and ends each tithi up to 43 seconds late.
- Lift things near the horizon for refraction in the view, and test positions without it.
- Nakshatra and yoga use the starting point of the zodiac that the Rashtriya Panchang prints. Name it, with its source.
- A tithi's end is the same instant everywhere. Sunrise is not, so place decides which tithi rules a day.
- Ekadashi in Events is the tithi, not the day of the fast: the rules for fasts differ between traditions. Say, where it is easy to see, that for vrata and puja one should follow one's own panjika.
- Distances have errors. Say "about", and leave a value out when the error is too large. Every distance in Space has a source, and anything enlarged or drawn by us says so.

## Data and copyright

- Nothing goes in until its own terms have been read and clearly allow our use. Record source, link, terms, date read and required credit in `docs/SOURCES.md`. One page on the site carries all credits.
- Never use a source that needs the owner to write to anyone, to ask permission or report back (owner, 2026-12-27). Use another, or leave the thing out.
- The site stays free, with no ads and nothing for sale. The star list's terms (CC BY-NC) require it.
- This repo is public. The Rashtriya Panchang's text and tables must never be committed to it, not even as test data. That includes the difference for each single time, since our time plus the difference gives the printed one. Compare privately, and commit only our own totals, such as the largest difference. How is in `docs/PLAN.md`, "Settled".

## Location and privacy (hard requirements)

1. Never ask for location on load. The first view is Kanchrapara, and the place button says "Your location is not in use".
2. "Use my location" first opens our own short panel: what is read, why, that it stays in this tab, and "Choose 'Allow this time' if your browser offers it". Only its Continue button calls the browser.
3. One reading per tap, by getCurrentPosition. "Refresh location" makes one new reading. Nothing refreshes by itself.
4. Show "Reading your location now" while reading, then "Read once at HH:MM. Not being accessed now", the coordinates in use, and "Forget location".
5. Round to 2 decimals at once and drop the raw reading. Memory only: never in storage, cookies, the URL, logs, a request or a shared picture.
6. Every page load starts without a location, even if the browser still holds a permission. Clear it on pagehide too.
7. A website cannot revoke a browser permission. Never claim it expired. Say how to remove it.
8. Always offer manual entry and the bundled town list. Refusal and failure get a clear message, and the site keeps working.
9. The only thing ever stored is that the introduction was seen. No analytics, trackers, remote fonts or third-party requests at runtime. The privacy note says GitHub, as host, can see visitors' IP addresses.
10. Live location, motion lock and the camera keep the rules below. Nothing typed for a birth is saved or sent.
11. Automated tests prove 1, 3, 5, 6 and 10.

A permission belongs to the whole address, so host nothing unrelated at antariksha-sky.github.io.

### Live location (step 3)

1. A button of its own opens a screen of its own, which names battery, heat, how often and how exact. That it stays off until accepted, and the button to accept, are always in view there. Only "I accept, turn it on" starts it, and the screen shows every time.
2. Only this mode uses watchPosition, and only it keeps 5 decimals, while it is on. A web page cannot set a polling rate, so never claim one.
3. While on, the place button says so, with how far off it may be. "Stop live location" ends it and rounds the last place to 2 decimals.
4. It rests while the page is hidden, Space is open or a birth is shown, and goes on after. Picking another place, forgetting or leaving the page ends it.
5. Only the latest reading is kept, in memory. No trail, and never in a store, a request, a log or a shared picture.

### Motion lock (step 3)

1. Listen to the sensors only after a tap. Stop on unlock and when the page is left. While the page is hidden or Space is open, listen to nothing.
2. Keep readings in memory only, and never send or store them.
3. Locking never reads the location. It may offer "Use my location", which opens the usual panel.
4. Phones without a compass, or that refuse, get a clear message, and dragging keeps working.

### Camera (step 3)

1. Open it only after a tap. The first tap on each visit shows our own panel, which says where the picture goes and how far off the drawing may be.
2. Once open it stays until the visitor closes it or leaves. Shut it while the page is hidden or Space is open, and open it again after.
3. The picture goes from the browser straight to the screen. Never read, record, store or send it, and never ask for sound.
4. Refusal, no back camera and a camera in use each get a clear message, and the sky keeps working.
5. Keep it light: 1280x720 at 30 frames at most, no faint stars or Milky Way over it, and its code fetched on the first tap.

## Phones and laptops (equal)

- Design at 360 px wide first, then scale up so a laptop gets a real layout, not a stretched phone. Everything works by touch and by mouse and keyboard. No hover-only features, targets at least 44 px, safe areas, dvh units, both orientations, no sideways scroll.
- Target phone: Samsung Galaxy F16 in Chrome, 30 fps or better. The owner's laptops have only integrated graphics. Pixel ratio at most 2. Draw only when something moves, and never while the tab is hidden.
- It must work on all phones, in Safari's and Firefox's engines too. Keep Khagola's size tests.
- It must load fast: the first screen shows before any code, and what one panel needs loads when it opens. A test holds the size limit.
- Every change to the UI needs screenshots at 360x800, 800x360 and 1440x900. Emulation is not a real phone: say so, and give the owner a short checklist for theirs.
- Without WebGL, show a readable table. Respect prefers-reduced-motion.

## Language

English only. Bengali is out until the owner explicitly brings it back (owner, 2026-12-27): no Bengali words, page or font, and no work on them. All text still goes through one function, `t` in `src/ui/text.ts`, so that it can come back without a rewrite.

## Definition of done

The plan's own "done when" for the step is met, all checks, the production build and screenshots pass, and the report says plainly what remains unproven.
