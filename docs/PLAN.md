# Plan

Last updated 2026-12-28. This is the living copy of the owner's plan of 27 December 2026. Rules for working are in [CLAUDE.md](../CLAUDE.md), sources and terms in [SOURCES.md](SOURCES.md).

| Step | Status | Needs first |
|---|---|---|
| 0. Plan and rules | Done 2026-12-27 | Nothing |
| 1. The sky | Live since 2026-12-28. Waits for the owner's check on their phone, and their OK | Step 0 |
| 2. Today and Events | Not started | Step 1, the panchang file, a source for meteor showers |
| 3. Point at the sky | Not started | Step 1 |
| 4. Birth sky, returns, birthdays, sharing | Not started | Steps 1 and 2 |
| 5. Space | Not started | Step 1 |

Each step ends with something the owner can open on their phone. The next starts only after their OK.

## What the visitor gets

It opens straight on the real sky above Kanchrapara, at this moment. Four places, always in the same bar at the bottom:

- **Sky.** The Sun, Moon, all the planets, the named stars and the constellations. Drag, pinch, and slide through time. Tap anything for a short card.
- **Today.** Sunrise, sunset, the Moon, the day's panjika by modern positions, and one line on what to look for tonight.
- **Events.** Eclipses, full and new moons, Ekadashi, meteor showers, and planets passing close to each other. Each one opens the sky at that moment.
- **Space.** A flight from Earth past the planets and nearby stars, out of the Milky Way to the other galaxies.

**Point at the sky** is one button for both the motion lock and the camera. Birth sky, sky returns, tithi birthdays and sharing sit inside Today, Events and the cards, so the first screen stays clear.

## Look

The sky fills the screen, and everything else stays quiet around it.

- **Colour:** near-black and soft white, with one calm blue that only marks what can be tapped or is selected. Reading pages follow the phone's light or dark setting. The sky has its natural colours, day and night.
- **Type:** Inter. No text under 12 px, most of it 15 px or more.
- **No decoration:** no frames, textures or glow around what is written. The sky itself is drawn as an eye or a camera sees it (owner, 2026-12-28, who found the first one cartoonish). Space and size do the separating.
- **One thing at a time:** a card slides up from the bottom and goes away with a swipe or a tap on the sky.
- **Plain words:** "Low in the east", not "altitude 17°, azimuth 82°". The exact numbers are one tap further in.
- **Red night mode:** the whole screen turns dim red, so that eyes stay used to the dark outdoors.
- **Reach:** the main controls sit where a thumb reaches, each at least 44 px.
- **Language:** English only, until the owner explicitly brings Bengali back (owner, 2026-12-27).

The plan's drawing shows three phone screens for Kanchrapara at 10 pm on 27 December 2026:

1. **Sky.** The place at the top left, search at the top right. Stars joined by thin lines, with only a few names. Compass letters on the horizon, over darker ground. "Point at the sky" as a rounded button at the lower right. Below it a panel with the time large, the date small, "Now" in blue, and a slider. At the bottom the bar: Sky, Today, Events, Space, each an icon with its word.
2. **A card**, on Jupiter. The chosen body is ringed in blue. The card has a short handle, the name, two plain sentences, and four rows: Rises 8:42 pm, Distance 69.7 crore km, Its light left 39 minutes ago, In front of Leo. One wide blue button: Fly there.
3. **Today**, in light colours. The date and place, Sun 6:15 am to 4:59 pm, Moon rises 8:42 pm, 82% lit. Then Panjika, with tithi, nakshatra and yoga, each with its end. Then "Look up tonight" in one or two sentences.

"Fly there" leads into Space, so the button first appears in step 5.

## Settled

### 1. What the sky shows at noon

**The sky is as light as the hour** (owner, 2026-12-28: "do daylight properly"). Until then it stayed dark at every hour. Its colours are worked out from the Sun's height at the place and time shown. Stars, planets and the Milky Way fade out at dawn and come back at dusk. The line above the time stays:

| Sun | Line |
|---|---|
| Up | "It is daytime. The stars are there, but you can't see them now." |
| Down by less than 6° | "It is still too bright for most stars." |
| Lower | No line |

- If the Moon is well up by day, a second sentence says "The Moon may be visible."
- "See tonight" moves the time to when the Sun is 16° down, or as dark as that night gets.
- What gets worse: a visit by day opens on a sky with no stars. "See tonight", the search, which rings a thing even if it cannot be seen, and "Show stars" beside the line, which turns daylight off, make up for it.
- Red night mode keeps the sky dark at every hour, since a bright sky would defeat it.

### 2. Repeating the trial against the Rashtriya Panchang

**Yes, it can be repeated for step 2.** Our half already has been: from JPL's DE440, 402 tithis end between 22 March 2026 and 21 April 2027, the same number as in the first trial, and `astronomy-engine` agrees with each within 12 seconds. The panchang's half has not: its website offers the 2026-27 edition for download, but this environment is refused access to it.

**How it stays private**

1. The owner downloads [the English edition](https://packolkata.imd.gov.in/rashtriya-panchang-english.php) and attaches it to the project. The project's files are private to the owner and are not in this repository. If other people are ever invited to the project they could open it, so it is removed first.
2. The printed times are read into a file that also stays in the project's files or outside the repository's folder, and the comparison script reads it from there by a path given on the command line.
3. Only totals are committed: how many times were compared, over which dates, and the largest and typical difference. No printed time, and no difference for a single tithi, since our time plus the difference would give the printed one.
4. The tests that run in public compare with our own values from JPL's data, not with the panchang.
5. Before each push in step 2, the changes are searched for the panchang's file names and for the list of printed times.

**How exact it can be:** the panchang prints whole minutes, so up to a minute of difference is rounding. The plan's limit for step 2 is 2 minutes. Nakshatra and yoga ends are compared in the same way, with the starting point of the zodiac the panchang prints.

**Alternative:** allow the host packolkata.imd.gov.in in the project's environment, so that a thread can download it. Attaching the file is simpler, and is the default.

## The steps

### Step 1. The sky

The new site is live with the new look, real positions, named stars, constellations, time and place.

**Done when** positions match a second, independent source and it runs smoothly on the owner's phone.

**Must be ready first**

| What | Ready? |
|---|---|
| Position library and its accuracy | Yes: see [Checks](#checks-made-in-step-0) |
| Terms of every source for this step | Yes, read |
| Drawing code, town list, Milky Way picture | Yes, in Khagola |
| Star list with distances and colours | Yes, fetched from ESA 2026-12-27 |
| Star names, constellation charts | Yes. The IAU's site was down, so the charts came from Wikimedia Commons |

**Files touched**

- New: `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.engine.json`, `eslint.config.js`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `.gitignore`, `index.html`
- `src/engine/`: the core (where is this, from this place, at this time), rise and set, constellation of a place, plain words for a direction
- `src/data/`: stars, names, constellation lines, towns
- `src/sky/`, `src/ui/`, `src/location/`, `src/main.ts`, `src/style.css`
- `scripts/`: how the star data is made
- `tests/`: engine against JPL's values, location, text, and browser tests
- `public/`: icon, licences, robots, sitemap. `public/index.html` is removed in the change that switches the workflow
- `.github/workflows/`: `pages.yml` runs all checks and deploys `dist/`, `browsers.yml` tests Safari's and Firefox's engines

**What could break**

| Risk | What we do |
|---|---|
| The placeholder clashes with the real page, or a broken page is published | Switch the workflow and remove the placeholder in one change, after all checks |
| Slow loading. The position library is needed at once, where Khagola fetched it later | Only the parts used are bundled: a trial bundle was 53 KB, 23 KB compressed. The limit is Khagola's: 150 KB of code, uncompressed, before the sky shows, held by a test. Star data that is not needed at first comes after |
| 8,874 stars and lines are too much for the phone | Bright stars first, fainter ones when zoomed in, fewer pixels while moving on slow phones |
| The Moon drawn for the Earth's centre, up to 1° off | Test from several places on Earth, not only Kanchrapara |
| Star places not moved from 1991 to now | Apply each star's own motion and precession. Test against Skyfield for years far apart |
| Near the horizon, drawn and tested heights differ | Refraction is a separate, last step. Tests run without it |
| A location rule is lost in the copy | Khagola's privacy tests come with the code |
| A sky with no stars at noon taken for a fault | The daytime line and "See tonight" |

**Tests before the phone:** the owner's seven bodies for 2 January 2027, 5:00 am; about 120 years and four places against DE440; stars against Skyfield; sizes and screenshots.

**On the owner's phone**

1. Open the site in Chrome. The sky should show within a few seconds, without asking for the location.
2. Drag, pinch and slide the time. Is it smooth?
3. After dark, go outside. Are the Moon and the brightest planets where the site shows them?
4. By day, does it say that it is daytime?
5. Tap the place, "Use my location", Continue. The phone should ask only now. Reload: it should be back at Kanchrapara.
6. Turn the phone on its side. Is anything cut off?
7. Try red night mode in the dark.

**Chosen while building**

- The bar at the bottom is left out until step 2, because only Sky exists. "Point at the sky" comes in step 3 and "Fly there" in step 5. A menu at the top right holds red night mode, privacy and credits.
- Dates run from 1900 to 2100, the years that were checked.
- A star's distance is shown only when its error is 10% or less. Otherwise the card says "Not well measured".
- Rising and setting show the minute a clock would show, not the nearest minute.
- The names of constellations appear when the view is fine enough for them, so a phone shows them after a pinch.

**Changed after the owner's first look, 2026-12-28**

They asked for proper daylight and an introduction, found the drawing cartoonish, and could not find the search.

- Daylight, dusk and dawn, by the Sun's height.
- Stars and planets are points of light, brighter or dimmer, not discs. Planets no longer grow into globes here.
- The Moon shows its real face, from NASA's map, turned and lit as computed.
- The Milky Way comes from the photograph in finer detail and its own colours. The photograph turned out to lie 3.8° off, so the first version had it out of place. It is now fitted to 63 bright stars.
- The ground is solid. What has set shows through it only while it is chosen.
- After a second look the owner wanted Khagola's background. The colours of its sky, night and land are now used as they are: a deep blue night, more small stars, and land that fades into haze instead of green fields and trees.
- An introduction on the first visit, and again from the menu. That it was seen is the one thing the site stores.
- Search is a labelled bar under the place name.

**Record**

Verified:

- Positions: the owner's seven bodies for 2 January 2027, 5:00 am, within 0.02°. 968 places of nine bodies, 1900 to 2100, from four places on Earth, against JPL's DE440: within half an arcminute, and the Moon within 1.2 after 2040. 13 stars at 60 moments each against Skyfield: within 0.1.
- For 27 December 2026: sunrise 6:15 am, sunset 4:59 pm, moonrise 8:42 pm, each within a minute of the owner's source. Jupiter's card gives the plan's figures.
- Constellation lines: a program matched the stars on each of the 89 charts with ours, and found which stars the lines join. Every figure was then looked at over its chart, and those the program read wrongly were put right by hand. The charts of Mensa and Microscopium have no lines.
- The location rules 1 to 9, by tests on the built site.
- 22 screen sizes from 240x320 to 1440x900, larger text, and the engines of Chrome, Safari and Firefox, all emulated. Screenshots at 360x800, 800x360 and 1440x900.
- Daylight, dusk, night and the daylight switch, by the colours on the screen. The turn of the Moon's face, against the library's separate reckoning of libration on 35 dates, within 0.5°.
- The Milky Way's place: 58 of the 63 stars found in the photograph fall within 0.2° of the catalogue, and the Magellanic Clouds, the Andromeda galaxy and the Pleiades within half a degree.
- The code before the sky shows is 149 KB, and a test holds it under 150. The cards' code comes just after. There is little room left, so what later steps add must load when it is opened.

Not verified:

- Any real phone: smoothness, heat, and how it looks outdoors at night. With the processor slowed six times, our code took about 2 ms a frame while dragging and 5 ms while sliding time (30 frames a second allow 33). The drawing itself was timed only without a graphics chip: the new sky takes about a third longer than the first by night and twice as long by day. On a slow phone the site draws fewer pixels while moving.
- The sky by eye against the real one.
- Whether a screen reader finds the site comfortable to use.
- Dates before 1900 or after 2100, which the site does not offer.

### Step 2. Today and Events

The panjika, eclipses, moon phases, close pairs and meteor showers.

**Done when** a full year of tithis matches the Rashtriya Panchang within 2 minutes.

**Must be ready first**

| What | Ready? |
|---|---|
| Step 1's core | No |
| The Rashtriya Panchang 2026-27, privately | No. The owner attaches it |
| A source for meteor showers with clear terms | No: question 1 below |
| How the Bengali date is reckoned | No: question 2 below |
| Eclipses, sunrise and sunset | Yes, in Khagola |

**Files touched:** `src/engine/` (tithi, nakshatra, yoga, karana, moon phases, close pairs), `src/modern/` or its place in the engine (eclipses, sunrise), `src/panjika/`, `src/ui/` (Today, Events, calendar), `src/data/` (meteor showers), `src/text/`, `tests/panjika/`, `tests/events/`, `tests/ui/`, `docs/VERIFICATION.md`.

**What could break**

| Risk | What we do |
|---|---|
| Tithi ends late by up to 43 seconds | The library's `SearchMoonPhase` leaves out the aberration of the Sun's light. Find the ends from the core instead |
| The wrong starting point of the zodiac shifts nakshatra and yoga | Read it in the panchang, name it, and test both |
| The day's tithi wrong near sunrise, or a tithi with no sunrise | Test tithis that touch two sunrises and none |
| Ekadashi taken for the day of the fast | It is named as the tithi, with the notice on vrata and puja beside it |
| Panchang data published by mistake | The five points above |
| Finding events holds up the page | Work in short slices, and fetch the code when the panel opens |

**On the owner's phone:** compare a day in Today with a Bisuddhasiddhanta panjika or a newspaper. Open Events, tap the next full moon and an eclipse, and see that the sky goes to that moment and back.

### Step 3. Point at the sky

Motion, camera and live location in one place.

**Done when** the drawn Moon sits on the real Moon through the camera, as closely as the phone's compass allows.

**Must be ready first**

| What | Ready? |
|---|---|
| Step 1 | No |
| Code and privacy rules | Yes, in Khagola |
| Compass correction | Yes, its terms are read. Valid to the end of 2029 |
| How well Khagola's camera view fits on the owner's phone | Not known. Khagola's plan lists it as not yet tried on a real phone |

**Files touched:** `src/sky/motion.ts`, `src/sky/viewfinder.ts`, `src/location/session.ts`, `src/modern/declination.ts`, `src/modern/wmm-2025.ts`, `src/ui/` (one panel for all three), `src/text/`, and their tests.

**What could break**

| Risk | What we do |
|---|---|
| North is wrong because of metal or an uncalibrated compass | Say so, offer the figure of eight, and let a sideways drag correct it |
| Browsers do not tell how wide the camera sees. Khagola assumes 66° | Measure on the owner's phone with the Moon at the middle and at the edge |
| Someone points the phone at the Sun | A warning not to look at the Sun, before the camera opens by day |
| One button for three things hides what is switched on | Each states whether it is on, and each keeps its own panel and rules |
| Heat and battery | The picture limits in CLAUDE.md, and nothing runs while hidden |

**On the owner's phone:** outdoors, away from metal, with their own place set. Point at the Moon and note how far the drawn one is from it, in Moon widths. Pinch. Turn the phone on its side. Close the camera: the phone's camera sign should go out. Walk with live location on, then stop it: the location sign should go out.

### Step 4. Birth sky, returns, birthdays and sharing

**Done when** nothing typed is saved or sent, as on Khagola.

**Must be ready first**

| What | Ready? |
|---|---|
| The panjika of step 2 | No |
| The features' code and tests | Yes, in Khagola, on its own numbers |
| The rules for tithi birthdays, read in two old books | Yes, recorded in Khagola's sources. They do not depend on the Surya Siddhanta |

**Files touched:** `src/panjika/` (lunar month, tithi birthday, returns), `src/ui/` (birth, returns, birthday, share), `src/text/`, `public/share/`, `scripts/share-image.mjs`, and their tests.

**What could break**

| Risk | What we do |
|---|---|
| A birth's date, time or place leaks into a picture, a link or storage | Khagola's tests, run on the built site. Birth details are hidden in pictures unless ticked |
| Results differ from Khagola's | Expected, by up to 6 hours in a tithi. Returns are searched again on the new positions |
| Dates far in the past or future are less sure | Limit how far the search goes, and say what is uncertain. Checks so far cover 1900 to 2100 only |
| The clock at births in India before 1948 | Keep the warning |

**On the owner's phone:** enter a birth, look, go back. Reload: nothing typed should remain. Compare a tithi birthday with a date the family keeps. Share a picture to WhatsApp and check that no birth details are in it.

### Step 5. Space

The flight from Earth to the galaxies.

**Done when** every distance shown has a source and it runs smoothly on the owner's phone.

**Must be ready first**

| What | Ready? |
|---|---|
| Step 1 | No |
| Terms of SDSS, DESI, Wikidata and Solar System Scope | Yes, read |
| Which planet maps have invented ground, and a NASA map for each | No. The source says that some do, without saying where, and lists Ceres, Haumea, Makemake and Eris as fictional |
| Which galaxies, chosen from about 3.9 lakh | No |

**Files touched:** `src/space/` (new), `src/data/` or `public/` (galaxies, planet maps), `scripts/`, `src/ui/` (the bar, "Fly there"), `src/text/`, credits, `tests/space/`, `tests/ui/space.spec.ts`.

**What could break**

| Risk | What we do |
|---|---|
| The leap from planets to galaxies is too great for a phone's number precision, and things shake | Draw each scale about its own centre |
| Pictures and galaxies make the download heavy | Fetch only on opening Space, small pictures first |
| A shader that Windows refuses without a word, as happened on Khagola | Its test on a Windows machine comes across |
| Far stars with distances too uncertain to place | Leave out the distance where the error is too large, and say "about" |
| Empty parts of the sky taken for empty space | Say that the surveys cover only part of the sky |
| Our own drawing of the Milky Way taken for a photograph | Say on screen what is drawn or enlarged by us |

**On the owner's phone:** fly from Earth to the last galaxy and back. Is it smooth, and does the phone get hot? Read the sources on three cards.

## Open questions

None of these holds up step 1. Unless the owner says otherwise, the default is used when its step starts.

| # | Question | Recommended default | Needed by |
|---|---|---|---|
| 1 | Where do meteor shower dates come from? NASA's page takes them from the American Meteor Society, which allows no copying without permission | Look in step 2 for a published list with clear terms. If there is none, Events has no meteor showers. Nobody is written to for permission (owner, 2026-12-27) | Step 2 |
| 2 | Khagola's Bengali calendar takes its months from the Surya Siddhanta's Sun, and that engine is left out. With the modern Sun, 9 of the 24 months of 2026 and 2027 begin a day earlier than in the published calendar it was tested on. Which should the site show? | The modern Sun, as in the rest of the panjika, after comparing with a Bisuddhasiddhanta panjika. What gets worse: some dates would differ by a day from other calendars in use in West Bengal. Step 1 shows the English date only | Step 2 |
| 3 | Does the panjika mark barbela, kalbela and the like? The plan does not name them. The rules come from an old book, not from the Surya Siddhanta | Yes, one tap further in, since Khagola's panjika has them and the plan keeps everything Khagola does | Step 2 |
| 4 | Traditional meanings of nakshatras and tithis: kept? The plan does not say | Yes, on the cards in Today, with their books named, for the same reason | Step 2 |
| 5 | In whose time zone are times shown? | The chosen place's own, named wherever it differs from the device's | Step 1 |
| 6 | What licence does this repository carry? | None, until the owner chooses | Any time |

**Following the plan's suggestions unless the owner says otherwise:** the panjika stays, inside Today, and Space takes the place of the cosmos, as the last step.

## What is copied from Khagola

From https://github.com/khagola-sky/khagola-sky.github.io at commit `1e3d87f` (2026-12-27). "Copied" means the code comes across with only names and colours changed. "Adapted" means that it works on Khagola's engine or look and is changed to fit ours. Everything goes with its tests. Khagola's name is taken out of all of it.

### Copied

| File | Reason | Step |
|---|---|---|
| `src/sky/gl.ts` | The small WebGL code that replaced Three.js | 1 |
| `src/sky/look.ts` | Drag, pinch and glide | 1 |
| `src/ui/pace.ts` | Fewer pixels on slow phones, full sharpness at rest | 1 |
| `src/ui/dialog.ts`, `dom.ts`, `make.ts` | Panels that also work on old iPhones | 1 |
| `src/ui/text.ts` | All words through one function. Its Bengali half is left out | 1 |
| `src/location/session.ts` | The only code that reads the location, with its rules. Its live mode stays unused until step 3 | 1 |
| `src/data/cities.ts`, `towns.ts`, `find-town.ts`, `scripts/towns.py` | The town list, from GeoNames. The comment on Ujjain's meridian goes | 1 |
| `src/assets/milky-way.webp` | Made from ESO's panorama. Terms are clear | 1 |
| `tsconfig.json`, `tsconfig.engine.json`, `eslint.config.js`, `vitest.config.ts`, `playwright.config.ts`, `.gitignore` | Working settings, among them the rule that keeps the engine pure | 1 |
| `tests/location/session.test.ts`, `tests/data/towns.test.ts`, `tests/sky/gl.test.ts`, `tests/ui/pace.test.ts`, `tests/ui/undrawn.ts` | Tests of the above | 1 |
| `src/modern/sunrise.ts`, `src/modern/eclipse.ts` | Already modern astronomy | 1 and 2 |
| `src/panjika/parts.ts` | Barbela and the rest, by a rule that needs only sunrise and sunset. Question 3 | 2 |
| `src/ui/time-fields.ts` | Picking a time without the browser's own field | 2 |
| `tests/fixtures/nasa-eclipses.ts` | NASA's catalogue, to test eclipses. Its terms are read before it is copied | 2 |
| `src/sky/motion.ts`, `src/sky/viewfinder.ts` | The only code for the sensors and the camera, with their rules | 3 |
| `src/modern/declination.ts`, `src/modern/wmm-2025.ts` | True north from the compass | 3 |
| `tests/sky/motion.test.ts`, `tests/sky/viewfinder.test.ts`, `tests/modern/declination.test.ts` | Tests of the above | 3 |

### Adapted

| File | What changes | Step |
|---|---|---|
| `index.html`, `src/style.css`, `src/main.ts` | The way they load and measure the screen stays. Look, layout and words are new | 1 |
| `package.json`, `package-lock.json`, `vite.config.ts` | Name and fonts. The Bengali page is left out | 1 |
| `.github/workflows/pages.yml`, `browsers.yml` | The Windows test of the cosmos comes back in step 5, for Space | 1 |
| `src/sky/frame.ts` | Vectors and directions stay. The Surya Siddhanta's places and stars go, and positions come from the new core | 1 |
| `src/sky/scene.ts`, `src/sky/shaders.ts` | The drawing stays. Threads, text stars, daylight and glow go. Constellation lines and star colours are added | 1 |
| `src/ui/place-dialog.ts`, `format.ts`, `names.ts`, `card.ts`, `facts.ts`, `table.ts`, `tape.ts` | New look and content. The strip of time becomes the plan's slider | 1 |
| `src/sky/tonight.ts` | From a tour of the grahas to the line on what to look for tonight | 1 and 2 |
| `scripts/sky-data.py` | Makes all stars to the eye's limit, with distance, colour and number, not only faint ones | 1 |
| `public/licences.txt`, `robots.txt`, `sitemap.xml` | Our credits and address | 1 |
| `tests/sky/frame.test.ts`, `tests/ui/format.test.ts` | New expected values | 1 |
| `tests/ui/app.spec.ts`, `privacy.spec.ts`, `sizes.spec.ts` | The same rules and screen sizes on the new screens | 1 |
| `src/engine/divisions.ts`, `names.ts` | Dividing the zodiac and the names stay as an idea. The longitudes are new | 2 |
| `src/panjika/bengali-date.ts` | The midnight rule stays, the Sun changes. Question 2 | 2 |
| `src/panjika/spans.ts`, `coming.ts`, `risen.ts`, `src/sky/best-time.ts` | They ask Khagola's engine for tithis. Here they ask the new core | 2 |
| `src/ui/panjika.ts`, `calendar.ts`, `coming.ts`, `meaning.ts`, `grahan.ts`, `grahan.css` | New look. Eclipses show the real times only | 2 |
| `src/sky/shadow.ts` | Draws an eclipse from the text's reckoning. Here from the real one | 2 |
| `src/data/traditions.ts` | Question 4 | 2 |
| `tests/panjika/bengali-date.test.ts`, `coming.test.ts`, `panjika.test.ts`, `parts.test.ts`, `tests/data/traditions.test.ts`, `tests/grahan/grahan.test.ts`, `tests/ui/grahan.spec.ts` | New expected values | 2 |
| `src/ui/motion.ts`, `camera.ts` | One button and new screens. The notice that places are the Surya Siddhanta's goes | 3 |
| `tests/ui/motion.spec.ts`, `camera.spec.ts`, `live.spec.ts` | The same rules on the new screens. Where they say cosmos, Space | 3 and 5 |
| `src/panjika/lunar-month.ts`, `tithi-birthday.ts`, `returns.ts` | The rules stay, the positions are new | 4 |
| `src/ui/birth-dialog.ts`, `birth-card.ts`, `birthday.ts`, `birthday.css`, `returns.ts`, `returns.css`, `share.ts` | New look and numbers. The privacy rules stay | 4 |
| `scripts/share-image.mjs`, `public/share/` | The script stays. The pictures are made again from our sky | 4 |
| `tests/panjika/lunar-month.test.ts`, `tithi-birthday.test.ts`, `returns.test.ts`, `tests/text/share.test.ts`, `tests/ui/birth.spec.ts`, `birthday.spec.ts`, `returns.spec.ts`, `share.spec.ts` | New expected values | 4 |

### Not copied

| File | Reason |
|---|---|
| `src/engine/ahargana.ts`, `angle.ts`, `ayanamsha.ts`, `bija.ts`, `clock.ts`, `constants.ts`, `eclipse.ts`, `grahas.ts`, `index.ts`, `longitudes.ts`, `manda.ts`, `method.ts`, `sighra.ts`, `sine.ts`, `stars.ts` | The Surya Siddhanta engine. Positions here are modern |
| `src/modern/both.ts` | Sets the text's eclipses beside the real ones. Here there are only real ones |
| `src/cli/main.ts`, `report.ts`, `tests/cli/report.test.ts` | Print the Surya Siddhanta's results |
| All of `src/cosmos/`, `tests/cosmos/`, `tests/ui/cosmos.spec.ts` | The Bhagavatam cosmos. Space takes its place. How it draws fewer pixels while moving (`detail.ts`, `plate.ts`) is worth reading before step 5 |
| `src/ui/verses.ts` | Verses of the Surya Siddhanta |
| `src/data/stars.ts` | Faint stars only, without names or distances. Made again from ESA |
| `src/assets/palm-night.webp`, `scripts/palm-night.py` | The palm-leaf look |
| `src/assets/khagola-wordmark.woff2`, `bangla-word.woff2`, `tiro-devanagari-names.woff2`, and the Mukta and Tiro typefaces | Khagola's name and typefaces. Here Inter |
| `src/text/bn.ts`, `page.ts`, `words-bn.ts`, `tests/text/words.test.ts` | Bengali, which waits until the owner brings it back |
| `public/favicon.svg` | Khagola's icon |
| `tests/engine/`, `tests/panjika/compare.ts`, `tests/grahan/compare.ts` | Test the Surya Siddhanta engine |
| `tests/fixtures/gupta-press.ts`, `machinnamasta.ts`, `october-2026.ts`, `uttaradi-math.ts` | Times by the Surya Siddhanta, which ours should not match |
| `README.md`, `CLAUDE.md`, `docs/` | Ours are written new. Theirs are read for their lessons |

## Checks made in step 0

Made with throwaway code outside this repository. A copy is in the project's files, in `step-0-checks`.

**Verified**

- The reference (JPL's DE421 through Skyfield) gives all 14 of the owner's figures for 2 January 2027, 5:00 am, to the last digit. DE440 gives the same to two decimals.
- `astronomy-engine` 2.1.19 against DE440, in altitude and azimuth without refraction: 1,206 random moments from 1900 to 2100, from Kanchrapara, Sydney, Reykjavik and 0° N 0° E. Largest difference in arcminutes:

| | Sun | Moon | Mercury | Venus | Mars | Jupiter | Saturn | Uranus | Neptune |
|---|---|---|---|---|---|---|---|---|---|
| 1900 to 2039 | 0.04 | 0.17 | 0.16 | 0.35 | 0.20 | 0.20 | 0.38 | 0.33 | 0.34 |
| 2040 to 2100 | 0.11 | 1.12 | 0.23 | 0.26 | 0.22 | 0.22 | 0.36 | 0.21 | 0.32 |

  The Moon grows less sure after 2040. The likely cause is that the two sources forecast the slowing of the Earth's turning differently, which nobody can know in advance. 1 arcminute is about a thirtieth of the Moon's width.
- For 27 December 2026 at Kanchrapara `astronomy-engine` gives sunrise 6:15 am, sunset 4:59 pm and moonrise 8:42 pm, as the owner's source does. The tithi ends at 5:13:42 pm by DE440, also as theirs. The plan's drawing has the nakshatra ending at 6:05 pm and the yoga at 8:54 pm, and DE440 gives both to the minute with the starting point named in [SOURCES.md](SOURCES.md#compared-with-never-copied).
- All 402 tithi ends of 22 March 2026 to 21 April 2027: `astronomy-engine`, used with apparent longitudes, is 0 to 12 seconds early against DE440. Its ready-made `SearchMoonPhase` is 0 to 43 seconds late.

**Not verified**

- Anything against the Rashtriya Panchang itself. It could not be downloaded here.
- The plan's count of 8,874 stars, and any star's place.
- The day of the Bengali months against a printed panjika. The comparison in question 2 is with a website's calendar, copied from Khagola's tests.
- Any time before 1900 or after 2100.
- Any phone. Nothing is built yet.
