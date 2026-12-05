<h1 align="center">Inkhome for Kindle</h1>

<p align="center"><b>Your Kindle already holds a thousand books. Now it holds your whole day.</b><br>
25 quiet little apps for a jailbroken Kindle, and a website that installs them over USB.</p>

<p align="center">
  <a href="https://mohitagw15856.github.io/inkhome-kindle/"><b>Open the installer →</b></a>
  &nbsp;·&nbsp; <a href="https://mohitagw15856.github.io/inkhome-kindle/jailbreak.html">Jailbreak guide</a>
  &nbsp;·&nbsp; <a href="https://github.com/mohitagw15856/inkhome-kindle/releases/latest">Latest release</a>
</p>

<p align="center"><img src="docs/img/tour.gif" width="380" alt="A tour of Inkhome screens: home, habits, flashcards, sudoku, calendar, mood, dashboard"></p>

No ads. No account. No cloud. No notifications. Just e-ink, doing what e-ink does best: sitting there calmly and not buzzing.

> **Honest status:** version 0.2.0 passes 28 automated tests and runs in a browser set up to behave like the Kindle, but it has **not yet been run on a real Kindle**. Expect rough edges on the first device run, and please open an issue with what you see.

![Home, Habits, Sudoku and the desk dashboard](docs/img/hero.png)

## What is in the box

**On the Kindle (25 apps, pick the ones you want):**

| | App | What it does |
|---|---|---|
| ✓ | **Habits** | Tap to tick. Streaks and a 26-week heat map. |
| ≡ | **Reading streak** | Minutes and pages per day; imports KOReader statistics. |
| ◔ | **Focus timer** | A pomodoro that repaints once a minute, so it sips battery. |
| ☐ | **Planner** | Today's tasks, typed on the Kindle or synced from the site. |
| ✎ | **Journal** | One prompt a day. Exports to Markdown for Obsidian. |
| 字 | **Flashcards** | Spaced repetition with HSK 1 and 2 built in, plus your own decks. |
| ☀ | **Morning digest** | Calendar, tasks and anything you send, on one page. |
| ✉ | **Inbox** | Articles you send, paged for offline reading. |
| ▣ | **Desk dashboard** | Big clock, habits, tasks, next countdown. For a docked Kindle. |
| ▨ | **Wallpapers** | Browse the sleep-screen pictures you installed. |
| ☰ | **Notes** | Quick notes. Export to Markdown. |
| ⧖ | **Countdowns** | Days until the trip, the exam, the thing. |
| ☺ | **Mood** | One tap a day, and a year in pixels. |
| ⚖ | **Body** | Weight trend and glasses of water. |
| ¤ | **Spending** | Type an amount, tap a category, see the month. |
| # | **Counters** | Count anything. Press-ups. Cups of tea. Birds. |
| ◫ | **Books** | To read, reading, finished, ratings and a yearly goal. |
| ❝ | **Highlights** | One of your own Kindle highlights, resurfaced every day. |
| ? | **Quiz** | Ten-question Mandarin rounds from the HSK decks. |
| ▦ | **Calendar** | Your events, imported from any `.ics` file. |
| ⏱ | **Timer** | A countdown timer and a stopwatch. |
| ◌ | **Breathe** | Box breathing, 4-7-8 and 5-5. |
| ▩ | **Sudoku** | Endless puzzles in three levels, each with exactly one solution. |
| ∑ | **Week** | This week against last week, across everything. |
| ▢ | **Photo frame** | Your wallpapers as a slow slideshow. |

![Mood, Calendar, Flashcards and the weekly review](docs/img/more.png)

**On the website (nothing to install on your computer):**

- **Checker** tells you which jailbreak method fits your firmware.
- **Jailbreak guide** walks through it, step by step.
- **Installer** copies Inkhome to the Kindle over USB, with starter packs (Reader, Language learner, Productivity, Wellbeing, Minimal).
- **Wallpaper Studio** turns any picture into a 16-grey sleep screen, or generates one: year progress, moon phase, calendar, habit board, quote, countdown, currently reading.
- **Sync** sends tasks, articles, decks, your calendar and your Kindle highlights; exports the journal and notes as Markdown and everything else as CSV.
- **Fonts & icons** adds reading fonts and home-screen icon sets.
- **Doctor** runs a check-up, drops books onto the Kindle, and makes a full backup zip you can restore onto another Kindle.

![The website](docs/img/site-install.png)

## Get it in three steps

1. **Jailbreak the Kindle.** See below, or the [guide on the site](https://mohitagw15856.github.io/inkhome-kindle/jailbreak.html).
2. **Plug it in** and open the [installer](https://mohitagw15856.github.io/inkhome-kindle/install.html) in Chrome or Edge on a computer (these browsers can write to a USB drive; Safari and Firefox cannot).
3. **Eject**, then open **Inkhome** from the Kindle library.

No Chrome? Download `inkhome-device.zip` from the [latest release](https://github.com/mohitagw15856/inkhome-kindle/releases/latest), unzip it, and copy the `documents` and `extensions` folders onto the Kindle drive.

## Jailbreak steps

A Kindle cannot be "flashed" from a web page the way some e-readers can, so Inkhome rides on a jailbreak. The methods are the work of the [KindleModding](https://kindlemodding.org/jailbreaking/) community. This is a summary written on 6 December 2026; their guides are the authority, so follow them where the two differ.

**First, always:** turn on **airplane mode** and leave it on. Find your firmware under Settings → Device options → Device info. Charge the Kindle. Jailbreaking is outside Amazon's terms and a mistake can leave a Kindle unusable, so follow the steps exactly.

### Method A: WinterBreak (firmware below 5.18.1)

1. Airplane mode on; restart the Kindle.
2. Download [WinterBreak.tar.gz](https://github.com/KindleModding/WinterBreak/releases/latest/download/WinterBreak.tar.gz) and extract it on the computer.
3. Copy everything inside to the top level of the Kindle drive, including the hidden `.active_content_sandbox` folder (on a Mac press Cmd+Shift+. to see it).
4. Eject. Open the Kindle Store and say **Yes** to turning airplane mode off.
5. Tap the **WinterBreak** icon and wait about 30 seconds.
6. Airplane mode back on. Delete any `.bin` files from the top level of the Kindle drive.

[Official WinterBreak guide](https://kindlemodding.org/jailbreaking/WinterBreak/)

### Method B: AdBreak (newer firmware; registered Kindle with lock-screen ads)

1. Download [adbreak.zip](https://github.com/KindleModding/AdBreak/releases/latest/download/adbreak.zip).
2. Stay on Wi-Fi until an ad shows on the lock screen, then airplane mode on.
3. On the Kindle, choose **View all ads** from the menu once.
4. Copy the hidden `system/.assets` folder to the computer and put the contents of adbreak.zip inside it.
5. Run `replace.bat` (Windows), or in a terminal: `find . -name 'details.html' -exec cp adbreak.html {} \;`
6. Replace the Kindle's `.assets` folder with your modified one. Eject.
7. Tap an ad, go through the pop-ups, press **Close** on “Bang!”.

[Official AdBreak guide](https://kindlemodding.org/jailbreaking/AdBreak/)

### Neither fits?

Use the [KindleModding wizard](https://kindlemodding.org/jailbreak-wizard.html). It picks a method from your serial number and firmware.

### After the jailbreak

1. **Hotfix** (not needed after WinterBreak): copy [Update_hotfix_universal.bin](https://github.com/KindleModding/Hotfix/releases/latest/download/Update_hotfix_universal.bin) to the Kindle, choose Settings → Update Your Kindle, then open **Run Hotfix** in the library.
2. **KUAL and MRPI** (recommended): see the [official guide](https://kindlemodding.org/jailbreaking/Legacy/post-jailbreak/installing-kual-mrpi/).
3. **Block updates** (not needed after WinterBreak or AdBreak): see the [official guide](https://kindlemodding.org/jailbreaking/Legacy/post-jailbreak/disable-ota.html).
4. **Optional:** a custom-screensaver mod (needed for wallpapers) and `utild` (one-tap updates), both from [KindleForge](https://github.com/KindleTweaks/KindleForge).

Then [install Inkhome](https://mohitagw15856.github.io/inkhome-kindle/install.html).

## Questions people ask

**Will this brick my Kindle?** Inkhome itself only copies files into `documents`, `extensions` and its own `inkhome` folder, and registers one app. "Inkhome Uninstall" in the library removes it. The jailbreak is the risky part; that is why the guide is strict.

**Where is my data?** On the Kindle, in the `inkhome` folder, and nowhere else. A backup is written every time you open Inkhome. Doctor can zip the lot.

**Does it work on other Kindles?** It is built for the Paperwhite 10th generation (PW4). The layout scales with the screen, so other touch Kindles on 5.x firmware should work, but none has been tested.

**Do wallpapers remove the ads?** No. Custom sleep screens need a screensaver mod and a Kindle without lock-screen ads.

## For developers

```sh
npm test         # builds the bundle, then runs 28 tests plus the control-script checks
npm run serve    # http://127.0.0.1:8765/web/ for the site, /test/preview.html for the Kindle app
```

- `device/` is what lands on the Kindle. Its JavaScript is ES5 only, because the Kindle's browser engine is about as old as Safari 5; a test enforces this.
- `web/` is the site. `scripts/build.mjs` packs `device/` into `web/bundle/`.
- `test/shot.html?go=habits` shows any screen with demo data in a Kindle frame; the pictures here were made with it.
- `HANDOFF.md` has the state of the project and what to do next.

No dependencies, no framework, no build step beyond one Node script.

## Thanks

To the [KindleModding](https://kindlemodding.org) community for the jailbreaks, the hotfix and the documentation that make any of this possible, and to the Illusion project for showing how a web app can live in the Kindle library.

## Licence

MIT. Inkhome is an independent project, not affiliated with or endorsed by Amazon or KindleModding. Kindle is a trademark of Amazon.
