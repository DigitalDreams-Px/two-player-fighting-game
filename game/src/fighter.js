// One fighter: its body, its state machine and its moves. No drawing and no match
// rules here — the world asks a fighter to step and reads back what happened.
// States: idle, walk, jump, block, punch, kick, special, hurt, blockstun, ko, win.
import { FIELD, FIGHTER, MOVES } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_BLOCK = 'block';
export const STATE_PUNCH = 'punch';
export const STATE_KICK = 'kick';
export const STATE_SPECIAL = 'special';
export const STATE_HURT = 'hurt';
export const STATE_BLOCKSTUN = 'blockstun';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

const ATTACK_STATES = new Set([STATE_PUNCH, STATE_KICK, STATE_SPECIAL]);

function moveOf(state) {
  if (state === STATE_PUNCH) return MOVES.punch;
  if (state === STATE_KICK) return MOVES.kick;
  if (state === STATE_SPECIAL) return MOVES.special;
  return null;
}

export function createFighter(def, startX, facing) {
  const fighter = {
    name: def.name,
    title: def.title,
    colors: def.colors,
    x: startX,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    width: FIGHTER.width,
    height: FIGHTER.height,
    health: FIGHTER.maxHealth,
    meter: 0,
    wins: 0,
    state: STATE_IDLE,
    stateTime: 0,
    attackHasHit: false,
    onGround: true,
    walkCycle: 0,
    landDust: false,
  };

  function setState(next) {
    fighter.state = next;
    fighter.stateTime = 0;
    fighter.attackHasHit = false;
  }

  function startAttack(state) {
    setState(state);
    fighter.vx = 0;
  }

  function tryAttack(presses) {
    if (presses.special && fighter.meter >= MOVES.special.meterCost) {
      fighter.meter -= MOVES.special.meterCost;
      startAttack(STATE_SPECIAL);
      return { fired: true };
    }
    if (presses.punch) {
      startAttack(STATE_PUNCH);
      return { fired: false };
    }
    if (presses.kick) {
      startAttack(STATE_KICK);
      return { fired: false };
    }
    return null;
  }

  /**
   * One fixed step. `held` is the player's movement/block keys, `presses` the attack
   * presses since the last step, `opponentX` where the other fighter stands. Returns
   * `{ firedSpecial }` when a fireball should be spawned, and `{ landed }` on landing.
   */
  function step(dt, held, presses, opponentX) {
    const out = { firedSpecial: false, landed: false };
    fighter.stateTime += dt;
    fighter.landDust = false;

    const busy = ATTACK_STATES.has(fighter.state)
      || fighter.state === STATE_HURT || fighter.state === STATE_BLOCKSTUN
      || fighter.state === STATE_KO || fighter.state === STATE_WIN;

    // Face the opponent whenever free on the ground.
    if (fighter.onGround && !busy) {
      fighter.facing = opponentX >= fighter.x ? 1 : -1;
    }

    if (fighter.state === STATE_KO || fighter.state === STATE_WIN) {
      fighter.vx = 0;
    } else if (busy) {
      // Knockback slides the fighter, then friction stops it.
      if ((fighter.state === STATE_HURT || fighter.state === STATE_BLOCKSTUN) && fighter.onGround) {
        fighter.vx *= Math.max(0, 1 - 10 * dt);
        if (Math.abs(fighter.vx) < 5) fighter.vx = 0;
      }
      const move = moveOf(fighter.state);
      if (move && fighter.stateTime >= move.startup + move.active + move.recovery) {
        setState(STATE_IDLE);
      } else if (fighter.state === STATE_HURT && fighter.stateTime >= fighter.stunTime) {
        setState(STATE_IDLE);
      } else if (fighter.state === STATE_BLOCKSTUN && fighter.stateTime >= fighter.stunTime) {
        setState(STATE_IDLE);
      }
      // A special fires its projectile the moment its active frames begin.
      if (fighter.state === STATE_SPECIAL && !fighter.attackHasHit
        && fighter.stateTime >= MOVES.special.startup && fighter.stateTime < MOVES.special.startup + MOVES.special.active) {
        fighter.attackHasHit = true;
        out.firedSpecial = true;
      }
    } else if (!fighter.onGround) {
      fighter.state = STATE_JUMP;
      const dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      fighter.vx = dir * FIGHTER.walkSpeed * 0.85;
    } else if (held.block) {
      setState(STATE_BLOCK);
      fighter.vx = 0;
    } else if (held.jump) {
      fighter.vy = -FIGHTER.jumpVelocity;
      fighter.onGround = false;
      fighter.state = STATE_JUMP;
      fighter.vx = ((held.right ? 1 : 0) - (held.left ? 1 : 0)) * FIGHTER.walkSpeed * 0.85;
    } else {
      const attack = tryAttack(presses);
      if (attack) {
        if (attack.fired) return out;
      } else {
        const dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
        fighter.vx = dir * FIGHTER.walkSpeed;
        if (dir !== 0) {
          fighter.state = STATE_WALK;
          fighter.walkCycle += dt * 11;
        } else if (fighter.state !== STATE_IDLE) {
          setState(STATE_IDLE);
        }
      }
    }

    // Gravity and the floor.
    if (!fighter.onGround) {
      fighter.vy += FIGHTER.gravity * dt;
      fighter.y += fighter.vy * dt;
      if (fighter.y >= FIELD.groundY) {
        fighter.y = FIELD.groundY;
        fighter.vy = 0;
        fighter.onGround = true;
        fighter.landDust = true;
        out.landed = true;
        if (fighter.state === STATE_JUMP) setState(STATE_IDLE);
      }
    }
    fighter.x += fighter.vx * dt;
    fighter.x = Math.max(40, Math.min(FIELD.width - 40, fighter.x));
    return out;
  }

  /** The fighter's body box, in field coordinates (x is the centre). */
  function bodyBox() {
    const crouch = fighter.state === STATE_BLOCK;
    const height = crouch ? fighter.height * 0.72 : fighter.height;
    return {
      x: fighter.x - fighter.width / 2,
      y: fighter.y - height,
      width: fighter.width,
      height,
    };
  }

  /** The attack's reach box while its active frames run, or null. */
  function attackBox() {
    const move = moveOf(fighter.state);
    if (!move || move.range === 0) return null;
    if (fighter.stateTime < move.startup || fighter.stateTime >= move.startup + move.active) return null;
    const reach = move.range;
    return {
      x: fighter.facing === 1 ? fighter.x + fighter.width / 2 - 6 : fighter.x - fighter.width / 2 + 6 - reach,
      y: fighter.y - fighter.height * 0.82,
      width: reach,
      height: 46,
    };
  }

  function takeHit(move, blocked) {
    if (blocked) {
      fighter.health = Math.max(1, fighter.health - 1);
      fighter.meter = Math.min(FIGHTER.maxMeter, fighter.meter + 5);
      fighter.stunTime = move.blockstun;
      setState(STATE_BLOCKSTUN);
      fighter.vx = fighter.facing * -140;
    } else {
      fighter.health = Math.max(0, fighter.health - move.damage);
      fighter.meter = Math.min(FIGHTER.maxMeter, fighter.meter + 5);
      fighter.stunTime = move.hitstun;
      setState(fighter.health === 0 ? STATE_KO : STATE_HURT);
      fighter.vx = fighter.facing * -move.knockback;
    }
  }

  function resetForRound(startX, nextFacing) {
    fighter.x = startX;
    fighter.y = FIELD.groundY;
    fighter.vx = 0;
    fighter.vy = 0;
    fighter.facing = nextFacing;
    fighter.health = FIGHTER.maxHealth;
    fighter.meter = 0;
    fighter.onGround = true;
    setState(STATE_IDLE);
  }

  return {
    fighter, step, bodyBox, attackBox, takeHit, resetForRound,
    get state() { return fighter.state; },
    get stateTime() { return fighter.stateTime; },
    get health() { return fighter.health; },
    get meter() { return fighter.meter; },
    get x() { return fighter.x; },
    get y() { return fighter.y; },
    get facing() { return fighter.facing; },
    get wins() { return fighter.wins; },
  };
}
