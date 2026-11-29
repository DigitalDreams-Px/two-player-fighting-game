// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what
// is there. The game moves between four screens: title, play, paused and match over.
//
// ?seed=N fixes the match's randomness. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCKED, EVENT_HIT, EVENT_KO, EVENT_LAND, EVENT_ROUND_END, EVENT_SPECIAL, PHASE_FIGHT, PHASE_MATCH_END } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createParticles } from './particles.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const particles = createParticles(random);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the tally then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, random);
  let painted = 0;
  function paint() {
    renderer.draw(world, particles, scene.screen, scene.best, 1.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.resetMatch();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Ember Clash. Kira versus Bram. First to two rounds.');
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) {
      audio.punch();
      const hit = world.state.lastHit;
      const hitX = hit ? hit.x : (world.fighters[0].fighter.x + world.fighters[1].fighter.x) / 2;
      const hitY = hit ? hit.y : Math.min(world.fighters[0].fighter.y, world.fighters[1].fighter.y) - 100;
      particles.hit(hitX, hitY, hit ? hit.blocked : false);
      particles.damageNumber(hitX, hitY - 30, hit ? hit.damage : 6, hit && hit.blocked ? '#7fd4ff' : '#ffe066');
    }
    if (events & EVENT_BLOCKED) audio.block();
    if (events & EVENT_SPECIAL) audio.special();
    if (events & EVENT_LAND) {
      for (const fighter of world.fighters) {
        if (fighter.fighter.landDust) particles.puff(fighter.fighter.x, fighter.fighter.y);
      }
    }
    if (events & EVENT_KO) {
      audio.ko();
      const loser = world.fighters[0].fighter.health === 0 ? world.fighters[0].fighter : world.fighters[1].fighter;
      particles.koBurst(loser.x, loser.y - 80);
    }
    if (events & EVENT_ROUND_END) {
      if (world.state.phase === 'roundEnd') audio.bell();
      if (world.state.matchWinner >= 0) {
        best += 1;
        saveBest(best);
        screen = SCREEN_OVER;
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    // M toggles the sound; handled here because it is a plain key, not an action.
    if (window.__mutePressed) {
      window.__mutePressed = false;
      announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    if (screen === SCREEN_PAUSED) return;
    const inputs = [
      { held: input.held(0), presses: input.takePresses(0) },
      { held: input.held(1), presses: input.takePresses(1) },
    ];
    const events = world.step(STEP, inputs);
    particles.step(STEP);
    handleEvents(events);
    if (world.state.phase === PHASE_MATCH_END && screen !== SCREEN_OVER) {
      screen = SCREEN_OVER;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY || screen === SCREEN_OVER) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen === SCREEN_TITLE) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, particles, screen, best, now / 1000);
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM' && !event.repeat) window.__mutePressed = true;
  });

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
