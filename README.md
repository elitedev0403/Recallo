# Recallo

A Windows desktop app for a Korean speaker learning English: save writing as Texts, collect unknown Words, and Review them. Terms are defined in [GLOSSARY.md](GLOSSARY.md); the plan is in [issue #1](https://github.com/elitedev0403/Recallo/issues/1).

## Install

1. Download `Recallo-Setup-1.0.0.exe` from [Releases](https://github.com/elitedev0403/Recallo/releases) and run it.
2. The installer isn't signed, so Windows may warn you. Choose **More info**, then **Run anyway**.
3. For automatic Meanings, Examples and Chunks, [set up the AI](#set-up-the-ai).

Recallo then starts with Windows and waits in the tray.

## Run from source

Needs Node.js 22.16 or later.

```
npm install
npm start        # build and open the app
npm run dev      # open the app and reload the interface as you edit
npm run package  # make the Windows installer in dist/
```

Only one Recallo runs at a time, so quit an installed copy from its tray icon before using `npm start` or `npm run dev`.

## Set up the AI

Recallo fills in Meanings, Examples and Chunks with a model that runs on your PC through [Ollama](https://ollama.com). Everything else works without it.

1. Install Ollama and make sure it is running.
2. Run `ollama pull gemma4:e4b-it-qat` (6.1 GB). It uses about 3.7 GB of graphics memory while it works.

The model runs only while the main window is open and Words are waiting for Details, and is then unloaded. You can choose another model in Settings.

## Use

Recallo stays in the tray when you close its window; quit it from the tray icon. Once installed, it also starts with Windows. You can turn that off in the Startup apps settings of Windows.

- **Ctrl+Alt+S** saves the writing selected in any program as a Text. Programs running as administrator don't allow this, and some editors copy the whole line when nothing is selected.
- **Ctrl+Alt+A** opens a small popup for adding a Word. It may not appear over games in exclusive fullscreen; borderless mode works.

You can change both hotkeys in Settings. Recallo tells you what it saved through Windows notifications, which Do Not Disturb hides.

## Check

```
npm test             # Core tests, using temporary databases
npm run typecheck
```

## Structure

- `src/core`: all behaviour and storage, with no knowledge of Electron. Tests go through its interface.
- `src/main`: the Electron Shell. It has the tray, windows, hotkeys, notifications and the connection to Ollama, and passes calls to the Core.
- `src/preload` and `src/bridge.ts`: the only route from the interface to the Core. The interface shares a few pure functions with it, but no storage.
- `src/renderer`: the interface.

Your data is kept in `%APPDATA%\Recallo\recallo.db`, outside this folder.

## Backups

The first time Recallo runs each day it writes a copy of your data to `%APPDATA%\Recallo\backups`, keeping the latest 14. **Open backup folder** in Settings takes you there.

To restore one:

1. Quit Recallo from its tray icon.
2. In `%APPDATA%\Recallo`, rename `recallo.db` to `recallo-old.db`. If there is a `recallo.db-journal`, rename it too.
3. Copy the backup you want, such as `backups\recallo-2026-12-24.db`, into `%APPDATA%\Recallo` and rename the copy to `recallo.db`.
4. Start Recallo. Once you have checked your Words, you can delete the renamed files.
