# Recallo

A Windows desktop app for a Korean speaker learning English: save writing as Texts, collect unknown Words, and Review them. Terms are defined in [GLOSSARY.md](GLOSSARY.md); the plan is in [issue #1](https://github.com/elitedev0403/Recallo/issues/1).

## Run

Needs Node.js 22.16 or later.

```
npm install
npm start        # build and open the app
npm run dev      # open the app and reload the interface as you edit
```

## Check

```
npm test             # Core tests, using temporary databases
npm run typecheck
```

## Structure

- `src/core`: all behaviour and storage, with no knowledge of Electron. Tests go through its interface.
- `src/main`: the Electron Shell. It opens windows and passes calls to the Core.
- `src/preload` and `src/bridge.ts`: the only route from the interface to the Core.
- `src/renderer`: the interface.

Your data is kept in `%APPDATA%\Recallo\recallo.db`, outside this folder.
