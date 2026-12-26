export const JOURNAL = [
  'Took the winter post. The agency wants wind, snow depth and temperature twice a day. Easy money. Odd that they asked whether I have family.',
  'The cameras are good company. Compare each picture with the first one. The woods do not rearrange themselves.',
  'If a picture has red on the lens, look twice. It only smears the ones it means.',
  'Saw my own hatch lying in the snow. Barred it that night and heard it try the handle until four.',
  'It likes the lamp. When the picture shows it carrying mine, I sit in the dark and it cannot find the bed.',
  'The voice on the radio is very kind. When I find the radio in a photograph, I do not switch it on.',
  'Relief is a man named Aldous. He has a limp. If Aldous does not limp, do not go down.',
];

export const DISPATCH = [
  ['Station Four, this is Dispatch. You settling in up there?', 'It is getting colder out there. Keep that stove fed.', 'Flag anything odd on those cameras. Wildlife, and so on.'],
  ['Evening, Four. Ridge tower reports a light on the north side. Not ours.', 'You are the only post between here and the pass.'],
  ['Four, blizzard rolling in tonight. Shutters down when it hits.', 'Ridge tower missed their check-in. Probably ice on the antenna.'],
  ['Four, did you go out to the spring today? Someone did.', 'Keep your hatch in mind tonight.'],
  ['Station Four, this is Dispatch. You settling in up there?', 'Four, this is Dispatch. You settling in up there?', 'Come down, would you? We are at the bottom.'],
  ['"...wind north-west, visibility nil, I am fine, do not send anyone." That is YOUR voice.', 'Four, we never had a ridge tower.'],
  ['Relief is coming at first light. Unbar everything so he can get in.', 'Open the hatch, Four. It is so cold.'],
];

const MORE = [['Four, what is your snow depth? ... Never mind. Stay by the window.', 'When you see something, put the glasses on it and call it in.', 'Old keeper used to talk to me all night. I liked that.', 'Quiet out there? Quiet is fine. Quiet is normal.', 'Check in with me, Four. Anything moving?'], ['Morning readings were off, Four. Your camera recorded at an hour that does not exist.', 'Trappers say the ridge is empty this time of year.', 'You still with me? Tap the key if you are.', 'If you see a person on the lake, do not call out to them.', 'I have you down as one occupant. Confirm that for me.'], ['Barometer is dropping fast. Fill that stove.', 'I can hear your wind through the handset.', 'Another lookout used to work your south side. Used to.', 'Count your tins, Four. Storms run long up there.', 'Did you knock just now? Something knocked on your end.'], ['Somebody logged a report from your station at noon. Was that you?', 'Keep the hatch in your sight line.', 'The relief man says he already met you.', 'Four, your voice sounds different tonight.', 'Do not go down for anything. Not until light.'], ['I have been calling Station Four for an hour. Who has been answering?', 'It is warm down here. You would like it.', 'Look south, Four. Please look south.', 'You never told us your name. Tell me your name.'], ['This is Dispatch. The other voice is not Dispatch.', 'Four, we never had a ridge tower.', 'Stop reporting them. They can hear where you are looking.', 'Keep reporting. It is the only thing that keeps them still.'], ['Last night, Four. Stay at the windows.', 'Aldous left at midnight. Walking. He should not be there yet.', 'Whatever comes up the stairs before light is not him.', 'You did well up there. Nearly done.']];
MORE.forEach((lines, i) => DISPATCH[i].push(...lines));

export const STATIC_LINES = ['...breathing, close to the microphone...', '...three slow taps...', '...someone humming the song you hum...', '...your name, pronounced slightly wrong...'];

export const MORNINGS = [
  'Day 1. These first pictures are your reference. Study them: this is what normal looks like.',
  'Day 2. Go check the camera cards for movement through the night.',
  'Day 3. The sky has that yellow weight. A storm is coming.',
  'Day 4. You slept with your boots on.',
  'Day 5. The radio was warm when you woke.',
  'Day 6. Your reference photographs do not look the way you remember.',
  'Day 7. One more night.',
];

export const RADIO = {
  nothing: 'Say again, Four? Nothing on that bearing.',
  have: 'Copy, we have that one.',
  there: 'There you are.',
  whiteout: 'Whiteout coming, Four. Shutters down, now.',
  logged: 'Copy. Bearing logged. ...Four, it is looking at you.',
  light: 'Copy, light on the north ridge. ...Four, there is nobody up there.',
};

// Voice clips are named by a hash of their line, so editing a line means re-running tools/make-voices.mjs.
export const clipName = (text) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7).toString(36);

export const SIDE_CALLS = {
  north: 'Four, something on your north side. Take a look.',
  south: 'Four, check your south window. Something is out there.',
  east: 'Four, eyes east. Tell me what you see.',
  west: 'Four, look west, toward the spring.',
};
export const SIGHTING_LINES = {
  lantern: 'Copy, a lantern walking. Nobody is signed out tonight.',
  flare: 'Copy, red flare. We did not issue you neighbors.',
  campfire: 'Copy, campfire. In this weather? Keep your distance.',
  eyes: 'Copy, eyes. How high off the ground, Four? ... No. Do not tell me.',
  underice: 'Copy, light under the ice. That lake is twelve feet deep.',
  redcoat: 'Copy, red coat. Four, where is your coat right now?',
  window: 'Copy, lit windows. There is no cabin there.',
  greens: 'Copy, three green lights. That was the old signal for help.',
  pale: 'Copy, tall and pale. Do not take the glasses off it until it goes.',
  torch: 'Copy, flashlight aimed at you. Do not signal back.',
};

// Day one: Dispatch talks a new keeper through the job. A line with `until` waits for you to do it.
export const TUTORIAL = [
  { say: 'Station Four, this is Dispatch. Welcome up. Before it gets dark, let me walk you through the job.', task: 'Listen to Dispatch.' },
  { say: 'First, the windows. Go to a shutter and press E to close it. Press again to crack it, and once more to open it.', task: 'Try a window shutter [E], then leave it open.', until: 'shutter' },
  { say: 'Good. When a storm comes in, they all come down. Now the computer on the desk. Study the camera pictures. That is what normal looks like.', task: 'Check the pictures on the station computer.', until: 'computer' },
  { say: 'Next, wood. Go down the hatch and follow the trail south east to the dead trees. Chop one, split it, and carry it up.', task: 'Fetch wood: hatch, then the trail south-east.', until: 'wood' },
  { say: 'That will do. Feed the stove, and never let it go out at night.', task: 'Feed the stove [E].', until: 'stove' },
  { say: 'If you get hungry, there are tins on the shelf.', task: 'Eat from the shelf when you are hungry.' },
  { say: 'After dark, watch the windows. Hold B for your binoculars, center what you see, and press R to report it.', task: 'At night: hold B, center it, press R.' },
  { say: 'When you are ready, get some rest on the bed. Good luck, Four.', task: 'Rest on the bed when you are ready.' },
];

// Said over the radio as a given day begins.
export const DAY_CALLS = {
  2: 'Morning, Four. Go check the cards for any movement through the night. The near cameras send to your computer. The far ones you have to walk to.',
};
