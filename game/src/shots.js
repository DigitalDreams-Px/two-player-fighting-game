// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (walk into range, strike when close, block sometimes, fire a fireball
// when the meter is full), so the frame is what a real match looks like and the
// same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_ROUND_END, PHASE_MATCH_END } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 8;

/** Decide one player's held keys and attack presses for this step. */
function autopilot(fighter, opponent, random, aggression) {
  const f = fighter.fighter;
  const foe = opponent.fighter;
  const gap = foe.x - f.x;
  const distance = Math.abs(gap);
  const direction = gap >= 0 ? 1 : -1;
  const held = { left: false, right: false, jump: false, block: false };
  const pressed = { punch: false, kick: false, special: false };
  const busy = f.state === 'punch' || f.state === 'kick' || f.state === 'special'
    || f.state === 'hurt' || f.state === 'blockstun' || f.state === 'ko';
  if (busy || f.state === 'win') return { held, presses: pressed };
  const roll = random();
  if (distance > 130) {
    if (direction > 0) held.right = true;
    else held.left = true;
    if (roll < 0.02) held.jump = true;
  } else if (distance > 95) {
    if (roll < 0.55) pressed.kick = true;
    else if (roll < 0.8) pressed.punch = true;
    else if (direction > 0) held.right = true;
    else held.left = true;
  } else {
    if (f.meter >= 50 && roll < 0.25 * aggression) pressed.special = true;
    else if (roll < 0.45 * aggression) pressed.punch = true;
    else if (roll < 0.7 * aggression) pressed.kick = true;
    else if (roll < 0.78) held.block = true;
    else if (roll < 0.84) held.jump = true;
    else if (direction > 0) held.right = true;
    else held.left = true;
  }
  return { held, presses: pressed };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it and the matches won to show.
 */
export function stageShot(name, world, random) {
  world.resetMatch();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, [
        { held: { left: false, right: false, jump: false, block: false }, presses: { punch: false, kick: false, special: false } },
        { held: { left: false, right: false, jump: false, block: false }, presses: { punch: false, kick: false, special: false } },
      ]);
    }
    return { screen: SCREEN_TITLE, best: 3 };
  }
  const aggression = name === 'end' ? 1.6 : 1.0;
  const limit = name === 'end' ? 600 : PLAY_SECONDS;
  let events = 0;
  for (let stepIndex = 0; stepIndex < limit / STEP; stepIndex += 1) {
    const inputs = [
      autopilot(world.fighters[0], world.fighters[1], random, aggression),
      autopilot(world.fighters[1], world.fighters[0], random, aggression),
    ];
    events = world.step(STEP, inputs);
    if (name === 'end' && (events & EVENT_ROUND_END)) break;
    if (world.state.phase === PHASE_MATCH_END) break;
  }
  if (name === 'end') {
    // Let the KO banner settle for a moment.
    for (let index = 0; index < 0.9 / STEP; index += 1) {
      world.step(STEP, [
        { held: { left: false, right: false, jump: false, block: false }, presses: { punch: false, kick: false, special: false } },
        { held: { left: false, right: false, jump: false, block: false }, presses: { punch: false, kick: false, special: false } },
      ]);
    }
    return { screen: SCREEN_PLAY, best: 3 };
  }
  return { screen: SCREEN_PLAY, best: 3 };
}
