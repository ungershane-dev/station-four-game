// Walks through TUTORIAL over the radio, moving on as each job gets done.
import { TUTORIAL } from './story.js';

export function createTutorial(radioSay) {
  let step = -1, wait = 0;
  const done = new Set();
  const say = (i) => radioSay(TUTORIAL[i].say);
  return {
    start() { step = 0; wait = -1; done.clear(); },       // the first line waits for the controls card to close
    stop() { step = -1; },
    get active() { return step >= 0; },
    get task() { return step >= 0 ? TUTORIAL[step].task : ''; },
    did(what) { if (step >= 0) done.add(what); },
    update(dt, shuttersOpen) {
      if (step < 0) return;
      if (wait < 0) { say(step); wait = 0; return; }
      wait += dt;
      const need = TUTORIAL[step].until;
      // a job already done early counts; the windows only count once they are open again
      const finished = need ? done.has(need) && (need !== 'shutter' || shuttersOpen) && wait > 4 : wait > 9;
      if (finished) {
        if (++step >= TUTORIAL.length) step = -1; else { wait = 0; say(step); }
      } else if (need && wait > 60) { wait = 5; say(step); }          // a gentle reminder
    },
  };
}
