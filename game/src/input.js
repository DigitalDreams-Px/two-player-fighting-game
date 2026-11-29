// Keyboard input for two players on one keyboard, plus a virtual input the
// screenshot autopilot drives. Held keys give movement and blocking; attack presses
// are queued as one-shot flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice.
//
// Player 1 — move A/D, jump W, block S, punch F, kick G, special H.
// Player 2 — move ←/→, jump ↑, block ↓, punch ,, kick ., special /.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  punch: 'KeyF', kick: 'KeyG', special: 'KeyH',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  punch: 'Comma', kick: 'Period', special: 'Slash',
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

function blankHeld() {
  return { left: false, right: false, jump: false, block: false };
}

export function createInput(target) {
  const held = [blankHeld(), blankHeld()];
  const pressed = [{ punch: false, kick: false, special: false }, { punch: false, kick: false, special: false }];
  let actions = 0;

  function keyFor(code) {
    for (let index = 0; index < 2; index += 1) {
      const keys = index === 0 ? P1_KEYS : P2_KEYS;
      for (const [name, key] of Object.entries(keys)) {
        if (key === code) return { player: index, name };
      }
    }
    return null;
  }

  window.addEventListener('keydown', (event) => {
    const hit = keyFor(event.code);
    if (hit) {
      if (hit.name === 'punch' || hit.name === 'kick' || hit.name === 'special') {
        if (!event.repeat) pressed[hit.player][hit.name] = true;
      } else {
        held[hit.player][hit.name] = true;
      }
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const hit = keyFor(event.code);
    if (hit && hit.name !== 'punch' && hit.name !== 'kick' && hit.name !== 'special') {
      held[hit.player][hit.name] = false;
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held[0] = blankHeld();
    held[1] = blankHeld();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Held movement/block keys for player 0 or 1. */
    held(player) {
      return held[player];
    },
    /** The attack presses since the last call, as { punch, kick, special }. */
    takePresses(player) {
      const taken = { ...pressed[player] };
      pressed[player] = { punch: false, kick: false, special: false };
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Drive player input from code (the screenshot autopilot): same shape as the real thing. */
    drive(player, nextHeld, nextPressed) {
      held[player] = { ...nextHeld };
      if (nextPressed.punch) pressed[player].punch = true;
      if (nextPressed.kick) pressed[player].kick = true;
      if (nextPressed.special) pressed[player].special = true;
    },
  };
}
