// Renders every radio line to audio/ with the macOS `say` voices.
// To use your own recordings instead, replace a file in audio/ and keep its name.
import { execFileSync } from 'node:child_process';
import { mkdirSync, existsSync } from 'node:fs';
import { DISPATCH, STATIC_LINES, RADIO, SIDE_CALLS, SIGHTING_LINES, TUTORIAL, DAY_CALLS, clipName } from '../src/story.js';

mkdirSync('audio', { recursive: true });
const lines = new Set([...DISPATCH.flat(), ...STATIC_LINES, ...Object.values(RADIO), ...Object.values(SIDE_CALLS), ...Object.values(SIGHTING_LINES), ...TUTORIAL.map((t) => t.say), ...Object.values(DAY_CALLS)]);
for (const text of lines) {
  const whisper = STATIC_LINES.includes(text);
  const voice = whisper ? 'Whisper' : text.includes('YOUR voice') ? 'Reed (English (US))' : 'Daniel';
  const spoken = text.replace(/["]/g, '').replace('That is YOUR voice.', '[[slnc 900]] That was your voice.').replace(/\.\.\./g, ' [[slnc 500]] ');
  const out = `audio/${clipName(text)}.m4a`;
  if (existsSync(out) && !process.argv.includes('--all')) continue;     // keep clips already there
  execFileSync('say', ['-v', voice, '-r', whisper ? '120' : '165', '-o', out, '--data-format=aac', spoken]);
}
console.log(lines.size, 'clips');
