// The match: two fighters, rounds, the timer, projectiles and hit resolution.
// No drawing and no browser in it. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react with sound and particles.
import { FIELD, FIGHTER, MOVES, ROUND_TIME, WINS_TO_TAKE_MATCH } from './config.js';
import { createFighter, STATE_KO, STATE_WIN } from './fighter.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_MATCH_END = 16;
export const EVENT_SPECIAL = 32;
export const EVENT_LAND = 64;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_SECONDS = 1.4;
const ROUND_END_SECONDS = 2.0;
const PROJECTILE_SIZE = 26;

export const FIGHTERS = [
  {
    name: 'KIRA',
    title: 'Ember of the Laneway',
    colors: { main: '#ff4d3d', dark: '#a11f16', skin: '#f2b28c', hair: '#2b1a12', accent: '#ffd166' },
  },
  {
    name: 'BRAM',
    title: 'Storm of the Harbour',
    colors: { main: '#2ec4b6', dark: '#0f6f68', skin: '#c98d5f', hair: '#101820', accent: '#e0fbfc' },
  },
];

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const fighters = [
    createFighter(FIGHTERS[0], FIELD.width * 0.32, 1),
    createFighter(FIGHTERS[1], FIELD.width * 0.68, -1),
  ];
  const projectiles = [];
  const state = {
    phase: PHASE_INTRO,
    phaseTime: 0,
    round: 1,
    timeLeft: ROUND_TIME,
    hitstop: 0,
    shake: 0,
    roundWinner: -1,
    matchWinner: -1,
    banner: 'ROUND 1',
    bannerSub: 'First to 2 rounds takes the match',
    lastHit: null,
  };

  function resetMatch() {
    fighters[0].fighter.wins = 0;
    fighters[1].fighter.wins = 0;
    state.round = 1;
    state.matchWinner = -1;
    startRound();
  }

  function startRound() {
    fighters[0].resetForRound(FIELD.width * 0.32, 1);
    fighters[1].resetForRound(FIELD.width * 0.68, -1);
    projectiles.length = 0;
    state.phase = PHASE_INTRO;
    state.phaseTime = 0;
    state.timeLeft = ROUND_TIME;
    state.hitstop = 0;
    state.shake = 0;
    state.roundWinner = -1;
    state.banner = `ROUND ${state.round}`;
    state.bannerSub = 'First to 2 rounds takes the match';
  }

  function endRound(winner, reason) {
    state.phase = PHASE_ROUND_END;
    state.phaseTime = 0;
    state.roundWinner = winner;
    if (winner >= 0) {
      fighters[winner].fighter.wins += 1;
      state.banner = reason === 'time' ? 'TIME UP' : 'K.O.!';
      state.bannerSub = `${FIGHTERS[winner].name} takes round ${state.round}`;
    } else {
      state.banner = 'DRAW';
      state.bannerSub = 'Nobody takes the round — fight it again';
    }
    if (winner >= 0 && fighters[winner].fighter.wins >= WINS_TO_TAKE_MATCH) {
      state.matchWinner = winner;
      fighters[winner].fighter.state = STATE_WIN;
    } else if (winner >= 0) {
      fighters[winner].fighter.state = STATE_WIN;
    }
    if (winner >= 0) {
      const loser = 1 - winner;
      if (fighters[loser].fighter.health === 0) fighters[loser].fighter.state = STATE_KO;
    }
  }

  function fireProjectile(owner) {
    const shooter = fighters[owner].fighter;
    projectiles.push({
      x: shooter.x + shooter.facing * (FIGHTER.width / 2 + 18),
      y: shooter.y - FIGHTER.height * 0.62,
      vx: shooter.facing * MOVES.special.projectileSpeed,
      owner,
      damage: MOVES.special.damage,
      active: true,
      life: 2.5,
    });
  }

  function resolveAttack(attackerIndex, events) {
    const attacker = fighters[attackerIndex];
    const defender = fighters[1 - attackerIndex];
    if (attacker.fighter.attackHasHit) return events;
    const box = attacker.attackBox();
    if (!box) return events;
    const body = defender.bodyBox();
    if (!overlaps(box, body)) return events;
    const move = attacker.fighter.state === 'punch' ? MOVES.punch
      : attacker.fighter.state === 'kick' ? MOVES.kick : MOVES.special;
    const blocked = defender.fighter.state === 'block' && defender.fighter.facing === -attacker.fighter.facing;
    attacker.fighter.attackHasHit = true;
    attacker.fighter.meter = Math.min(FIGHTER.maxMeter, attacker.fighter.meter + move.meterGain);
    defender.takeHit(move, blocked);
    const hitBox = box;
    state.lastHit = {
      damage: blocked ? 1 : move.damage,
      x: hitBox.x + hitBox.width / 2,
      y: hitBox.y + hitBox.height / 2,
      blocked,
    };
    state.hitstop = move.hitstop;
    state.shake = blocked ? 3 : move.damage >= 10 ? 7 : 4;
    events |= blocked ? EVENT_BLOCKED : EVENT_HIT;
    if (defender.fighter.health === 0) events |= EVENT_KO;
    return events;
  }

  function resolveProjectiles(dt, events) {
    for (let index = 0; index < projectiles.length; index += 1) {
      const shot = projectiles[index];
      if (!shot.active) continue;
      shot.x += shot.vx * dt;
      shot.life -= dt;
      if (shot.life <= 0 || shot.x < -40 || shot.x > FIELD.width + 40) {
        shot.active = false;
        continue;
      }
      const target = fighters[1 - shot.owner];
      const body = target.bodyBox();
      const box = { x: shot.x - PROJECTILE_SIZE / 2, y: shot.y - PROJECTILE_SIZE / 2, width: PROJECTILE_SIZE, height: PROJECTILE_SIZE };
      if (overlaps(box, body)) {
        shot.active = false;
        const blocked = target.fighter.state === 'block' && target.fighter.facing === -fighters[shot.owner].fighter.facing;
        target.takeHit(MOVES.special, blocked);
        state.lastHit = { damage: blocked ? 1 : MOVES.special.damage, x: shot.x, y: shot.y, blocked };
        state.hitstop = MOVES.special.hitstop;
        state.shake = blocked ? 3 : 6;
        events |= blocked ? EVENT_BLOCKED : EVENT_HIT;
        if (target.fighter.health === 0) events |= EVENT_KO;
      }
    }
    // Two fireballs that meet cancel each other out.
    for (let a = 0; a < projectiles.length; a += 1) {
      for (let b = a + 1; b < projectiles.length; b += 1) {
        const first = projectiles[a];
        const second = projectiles[b];
        if (first.active && second.active && first.owner !== second.owner
          && Math.abs(first.x - second.x) < PROJECTILE_SIZE && Math.abs(first.y - second.y) < PROJECTILE_SIZE) {
          first.active = false;
          second.active = false;
          events |= EVENT_BLOCKED;
        }
      }
    }
    return events;
  }

  /**
   * One fixed step. `inputs` is [{ held, presses }, { held, presses }] for the two
   * players. During hitstop the fighters freeze but the timer still ticks down.
   */
  function step(dt, inputs) {
    let events = 0;
    state.phaseTime += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);

    if (state.phase === PHASE_INTRO) {
      if (state.phaseTime >= INTRO_SECONDS) {
        state.phase = PHASE_FIGHT;
        state.phaseTime = 0;
        state.banner = 'FIGHT!';
        state.bannerSub = '';
      }
      return events;
    }
    if (state.phase === PHASE_ROUND_END) {
      if (state.phaseTime >= ROUND_END_SECONDS) {
        if (state.matchWinner >= 0) {
          state.phase = PHASE_MATCH_END;
          state.phaseTime = 0;
          state.banner = `${FIGHTERS[state.matchWinner].name} WINS`;
          state.bannerSub = `${FIGHTERS[state.matchWinner].title} — press Enter for a rematch`;
        } else {
          if (state.roundWinner >= 0) state.round += 1;
          startRound();
        }
      }
      return events;
    }
    if (state.phase === PHASE_MATCH_END) return events;

    // PHASE_FIGHT
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      return events;
    }
    state.timeLeft -= dt;
    for (let index = 0; index < 2; index += 1) {
      const result = fighters[index].step(dt, inputs[index].held, inputs[index].presses, fighters[1 - index].fighter.x);
      if (result.firedSpecial) {
        fireProjectile(index);
        events |= EVENT_SPECIAL;
      }
      if (result.landed) events |= EVENT_LAND;
    }
    events = resolveAttack(0, events);
    events = resolveAttack(1, events);
    events = resolveProjectiles(dt, events);

    // Keep the fighters from walking through each other.
    const a = fighters[0].fighter;
    const b = fighters[1].fighter;
    const minGap = FIGHTER.width * 0.9;
    const gap = b.x - a.x;
    if (Math.abs(gap) < minGap && a.y > FIELD.groundY - FIGHTER.height && b.y > FIELD.groundY - FIGHTER.height) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      a.x = Math.max(40, a.x - push * dir);
      b.x = Math.min(FIELD.width - 40, b.x + push * dir);
    }

    if (a.health === 0 || b.health === 0) {
      endRound(a.health === 0 ? 1 : 0, 'ko');
      events |= EVENT_ROUND_END;
    } else if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      if (a.health === b.health) endRound(-1, 'time');
      else endRound(a.health > b.health ? 0 : 1, 'time');
      events |= EVENT_ROUND_END;
    }
    return events;
  }

  resetMatch();
  return {
    state, fighters, projectiles, step, resetMatch,
    get phase() { return state.phase; },
  };
}
