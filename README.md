# Station Four

A first-person winter horror game that runs in the browser. Plain HTML and JavaScript with Three.js loaded from a CDN, so there is no build step.

## Play locally

    python3 -m http.server 5173

Then open http://localhost:5173

## Put it online with Vercel

    npx vercel

Sign in when asked, accept the defaults, and choose no framework. `npx vercel --prod` publishes the public address.

## Where things live

- `src/game.js`: rules, night schedule, storms, endings
- `src/cameras.js`: trail cameras and anomalies
- `src/story.js`: journal and radio writing
- `src/world.js`, `src/sky.js`, `src/tower.js`: scenery
- `src/audio.js`: sound effects, generated in code, and radio playback
- `audio/`: radio voice clips, made by `node tools/make-voices.mjs` on a Mac
- `src/textures.js`: every texture, painted at load
- `src/woodlot.js`: tree felling
- `assets/`: textures and models from [Poly Haven](https://polyhaven.com), licensed CC0; `src/assets.js` loads them
- `src/figure.js`, `src/glass.js`, `src/snow.js`, `src/props.js`, `src/fabric.js`: the people, window reflections and frost, snow drifts, small objects and cloth
- `src/death.js`: the stair climb, hatch and lunge when a night goes wrong
- `src/atmosphere.js`, `src/cabin.js`: breath, smoke, mist, ravens, moon and the cab clutter
- `src/score.js`: the generated music and wildlife sounds (M mutes the music)
- `src/night.js`: the lit windows seen from outside, and the tracks that appear after nights
- `src/landmarks.js`: the fishing shack, dock, boat, wind gauge and mast lamp
- `src/tutorial.js`: Dispatch talks you through day one
