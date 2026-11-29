// Ember Clash — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long before the higher health wins on time. */
export const ROUND_TIME = 60;
/** Round wins needed to take the match. */
export const WINS_TO_TAKE_MATCH = 2;

export const FIGHTER = {
  width: 56,
  height: 148,
  walkSpeed: 310,
  jumpVelocity: 860,
  gravity: 2500,
  maxHealth: 100,
  maxMeter: 100,
};

/** One move's timing (seconds), reach, damage and feel, per move. */
export const MOVES = {
  punch: { startup: 0.07, active: 0.08, recovery: 0.14, range: 84, damage: 6, knockback: 190, hitstop: 0.05, hitstun: 0.32, blockstun: 0.22, meterGain: 9 },
  kick: { startup: 0.13, active: 0.09, recovery: 0.22, range: 118, damage: 10, knockback: 340, hitstop: 0.07, hitstun: 0.42, blockstun: 0.28, meterGain: 12 },
  special: { startup: 0.16, active: 0.05, recovery: 0.28, range: 0, damage: 12, knockback: 260, hitstop: 0.06, hitstun: 0.38, blockstun: 0.26, meterGain: 10, meterCost: 50, projectileSpeed: 560 },
};

/** Chip damage and meter a blocked hit still gives. */
export const BLOCK = { chipDamage: 1, meterGain: 4, takenMeterGain: 5 };

export const PALETTE = {
  backdrop: '#0d0a14',
  skyTop: '#241533',
  skyBottom: '#120d1e',
  arenaFloor: '#2b1d33',
  arenaLine: '#4a2f52',
  crowdDark: '#1a1226',
  crowdLight: '#33244a',
  spotlight: '#ffd166',
  text: '#f5efe6',
  muted: '#b8a8c8',
  gold: '#ffc53d',
  kira: '#ff4d3d',
  kiraDark: '#a11f16',
  kiraSkin: '#f2b28c',
  kiraHair: '#2b1a12',
  bram: '#2ec4b6',
  bramDark: '#0f6f68',
  bramSkin: '#c98d5f',
  bramHair: '#101820',
  spark: '#ffe066',
  sparkHot: '#ff7b2f',
  blockSpark: '#7fd4ff',
  healthFull: '#7ee081',
  healthLow: '#ff5a4e',
  healthGhost: '#f5efe6',
  meter: '#ffb703',
  meterFull: '#ffea00',
  ko: '#ff3b30',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match-win tally is kept between visits (this browser only). */
export const BEST_KEY = 'ember-clash.wins';
