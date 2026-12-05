# Handoff

Read this first when continuing. Last updated 2026-12-06.

## Where things stand

Version 0.2.0 is written and passes `npm test` (28 app/website tests plus the control-script checks). Nothing has run on a real Kindle yet. It is public at https://github.com/mohitagw15856/inkhome-kindle, the site is on GitHub Pages at https://mohitagw15856.github.io/inkhome-kindle/ (the `Site` workflow runs the tests and deploys `web/` on every push to main), and release v0.2.0 carries `inkhome-device.zip` and `inkhome-device.tar.gz`.

0.2.0 added 15 device apps (`js/apps-life.js`: notes, count, mood, body, spend, tally, books; `js/apps-mind.js`: quotes, quiz, cal, timer, breathe, sudoku, review, frame), a paged home screen (12 tiles a page, Settings last), and on the site: `jailbreak.html`, `doctor.html` (check-up, book drop, full backup/restore zip), Calendar and Highlights tabs in Sync, starter packs in the installer (`inkhome/seed.json`), countdown and currently-reading wallpapers, and `assets/parsers.js` (clippings, .ics, unzip). README pictures are made with `test/shot.html` plus headless Chrome and ffmpeg; they live in `docs/img/`.

Known small gaps: the icon packs on `fonts.html` only cover the first 11 apps; the Sync highlights/calendar tabs and Doctor were checked for syntax and by unit tests of their parsers, not clicked through against a connected folder.

The user's Kindle: Paperwhite 10th generation. Firmware version not yet known; jailbreak status not yet known.

## Next steps, in order

1. **Get the firmware version** (Settings → Device options → Device info) and run it through `web/index.html#check`. Keep airplane mode on until jailbroken.
2. **Jailbreak** following KindleModding (WinterBreak if firmware is below 5.18.1).
3. **Host the site** so the installer and updater have an address. `web/` is static; GitHub Pages fits. Ask before creating a repository or deploying.
4. **First device run.** Install from the site, open Inkhome from the library, and check, in this order:
   - the app appears and starts (if not: hotfix / scriptlet support);
   - tile symbols render (if boxes: switch to the Letters icon set, or change the default glyphs in the `Ink.app({...})` calls);
   - text size is comfortable (`applyTheme` in `core.js` sets body font size to screen width / 30);
   - tapping, the on-screen keyboard in the habit, task and journal fields;
   - data survives closing and reopening; then `inkhome/backup/state.txt` appears on the USB drive after the second open;
   - "Inkhome Update" and "Inkhome Uninstall" from the library.
5. **Wallpapers.** Confirm which screensaver mod the Kindle uses and that it reads `screensaver/bg_ssNN.png`; adjust the folder or file names in `web/wallpaper.html` if not.
6. **Dashboard keep-awake.** Check whether the screen stays on; if not, wire it through whatever works on the device (`Ink.keepAwake` in `core.js`).

## Decisions already made

- One app holding every tool, rather than one registered app per tool: one registration, one backup, one update.
- The app never needs shell access to work. Anything needing a shell goes through `ctl`, run from a library launcher or the KUAL menu.
- `ctl` copies over the installed app instead of deleting it first, and never replaces a backup with an empty one, so an update cannot lose data.
- The checker makes no firmware claims beyond the two the KindleModding wiki states; the wizard is linked as the authority.
- No agents: the user asked for work to be done directly, without subagents.

## Not built, by choice or because it cannot be verified yet

- Replacing the Kindle's own home screen (Inkhome is opened from the library).
- A live lock screen (see README, Known limits).
- Book-cover wallpapers and a weather wallpaper (weather is live on the dashboard instead).
- Telegram / Second Brain hookup for the digest and inbox. The feed address in Settings is the hook: serve `planner.json`, `digest.json` and `inbox/` from any URL.
- EPUB output for inbox articles (they open in Inkhome's own reader).
