# Space Explorer

A browser game that teaches children of about 7 how the solar system works. Build a spaceship, fly from stop to stop, and try something at each one. It speaks English, Dutch and German, and has the look of [Tour Bus](https://github.com/rajeevan/TourBus).

## Build

You need Node 20+.

```
npm install
npm run build   # writes the whole game to dist/index.html
npm test        # plays every stop with a real mouse in Chrome, and checks that texts fit
```

`npm test -- moon,layout` runs only some checks. `node tools/shots.mjs out-dir 412 892 nl` photographs every screen. Both expect Chrome at `/usr/bin/google-chrome`; `npm test` also takes another path in `CHROME`.

## Where things are

- `src/lang/texts.js` holds every text in all languages.
- `src/planets.js` holds the list of stops, their order in the tour, and the painted planets.
- `src/stops.js` holds what you can do at each stop and when a task is done.
- `src/flight.js` is the flight between stops, `src/ship.js` the spaceship and pilot, `src/porthole.js` the little window with the city, Moon and seasons.
- `src/hud.js` holds the buttons, cards, map, passport and spaceship builder.
- `src/land.json` holds the continents. `node tools/land.mjs` makes it again.

## What is simplified

Sizes in "Next to Earth" are to scale, rounded for the biggest planets. Distances are not to scale anywhere. Jupiter has no ground to jump from. The jump is 30 cm on Earth, and the other heights follow from the gravity of each world.

## Online version

`.github/workflows/pages.yml` tests the game and puts it on GitHub Pages after every push to `main`. This needs one setting, once: Settings, Pages, Source: **GitHub Actions**.

Fonts: Lilita One and Nunito (SIL Open Font License). three.js is MIT licensed. Continents: Natural Earth (public domain).
