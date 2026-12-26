# Station Four

A first-person winter horror game that runs in your browser.

**[Play it here](https://station-four-game.vercel.app/)** (needs a computer with a keyboard and mouse; headphones recommended)

You are the winter caretaker of an old fire tower. Relief arrives after seven nights.

![The title screen: a lit fire tower above a snowbound forest at dusk](docs/title.jpg)

| | |
|---|---|
| ![Inside the cabin, with the station computer, stove and windows](docs/cabin.jpg) | ![The fire tower seen from the snow below](docs/tower.jpg) |

## My role

I came up with the game and directed how it was built: the fire tower setting, the trail-camera anomalies, the trade-off between watching and listening, the storms, and the winter look. I playtested it, decided what to change or cut, and published it. The code was written by Claude Code, an AI coding tool, working from my direction and feedback.

## How it plays

- **By day:** cut wood, eat, and check the trail cameras. Near cameras send pictures to the station computer; far ones you walk to. Flag anything that differs from the reference photograph.
- **By night:** feed the stove and watch the windows. When something appears, put the binoculars on it and report it over the radio.
- **In a storm:** pull the shutters down. One may be left cracked to peek.

On the first day, Dispatch talks you through the job.

## Controls

| Action | Key |
|---|---|
| Move | W A S D |
| Look | Mouse |
| Use | E |
| Lamp | F |
| Binoculars | Hold B or the right mouse button |
| Report by radio | R |
| Run (outside) | Shift |
| Photo mode | P |
| Frame rate | O |
| Music on or off | M |
| Pause | Esc |

## Run it on your computer

Plain HTML and JavaScript, with [Three.js](https://threejs.org) loaded from a CDN. There is no build step.

    python3 -m http.server 5173

Then open http://localhost:5173

## Publishing changes

The live site is hosted on Vercel and linked to this repository. Push to `main` and it updates.

## Where things live

| File | What it does |
|---|---|
| `src/main.js` | Start-up, movement, rendering and frame-rate control |
| `src/game.js` | Rules, night schedule, storms and endings |
| `src/story.js` | Journal, radio lines and the day-one walkthrough script |
| `src/tutorial.js` | Runs the day-one walkthrough |
| `src/cameras.js`, `src/sightings.js` | Trail cameras, anomalies and things seen from the windows |
| `src/world.js`, `src/sky.js`, `src/tower.js` | Land, sky and the fire tower |
| `src/landmarks.js`, `src/night.js` | Lake shack, dock, night windows and tracks |
| `src/cabin.js`, `src/props.js`, `src/fabric.js` | Cabin objects and cloth |
| `src/glass.js`, `src/snow.js`, `src/atmosphere.js` | Window frost, snow drifts, smoke, mist and ravens |
| `src/figure.js`, `src/death.js` | The visitor and what happens when a night goes wrong |
| `src/woodlot.js` | Tree felling |
| `src/audio.js`, `src/score.js` | Sound effects, radio playback, music and wildlife |
| `src/textures.js`, `src/assets.js` | Painted textures and loading of downloaded ones |

`RULES.md` has the full numbers for the rules and pacing.

## Credits

- Textures, models and sky: [Poly Haven](https://polyhaven.com), CC0.
- Fire, wind, wolf and snow footstep recordings: CC0 or public domain, listed in [assets/sounds/CREDITS.md](assets/sounds/CREDITS.md).
- Other sound effects and the music are generated in code.
- Radio voices were made with the macOS `say` command (`node tools/make-voices.mjs`).
