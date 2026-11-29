// Drawing only: the match state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Flat vector fighters, an arena crowd, canvas text for the HUD
// and the panels.
import { FIELD, FONT, PALETTE } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 940, line: 32 };

function limb(context, x1, y1, x2, y2, width, color) {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.stroke();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  let healthGhost = [1, 1];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawArena() {
    // Night sky and a lit arena floor.
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Crowd: rows of heads in the dark.
    for (let row = 0; row < 3; row += 1) {
      const y = 470 + row * 34;
      for (let x = 24 + (row % 2) * 18; x < FIELD.width - 20; x += 42) {
        const lift = ((x * 7 + row * 13) % 5) - 2;
        context.fillStyle = row % 2 ? PALETTE.crowdDark : PALETTE.crowdLight;
        context.beginPath();
        context.arc(x, y + lift, 11, 0, Math.PI * 2);
        context.fill();
        context.fillRect(x - 11, y + lift + 8, 22, 16);
      }
    }
    // String lights.
    context.strokeStyle = '#3d2b52';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, 120);
    context.quadraticCurveTo(FIELD.width / 2, 210, FIELD.width, 110);
    context.stroke();
    for (let index = 0; index <= 16; index += 1) {
      const t = index / 16;
      const x = t * FIELD.width;
      const y = 120 + (210 - 120) * 2 * t * (1 - t) * 2 - 40;
      context.fillStyle = index % 3 === 0 ? PALETTE.spotlight : index % 3 === 1 ? '#ff8fa3' : '#7fd4ff';
      context.beginPath();
      context.arc(x, y + 46, 5, 0, Math.PI * 2);
      context.fill();
    }
    // Floor.
    context.fillStyle = PALETTE.arenaFloor;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.arenaLine;
    context.fillRect(0, FIELD.groundY, FIELD.width, 4);
    context.fillRect(0, FIELD.groundY + 52, FIELD.width, 2);
    // Centre emblem.
    context.strokeStyle = '#4a2f52';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(FIELD.width / 2, FIELD.groundY + 50, 34, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#ffd166';
    context.beginPath();
    context.arc(FIELD.width / 2, FIELD.groundY + 50, 6, 0, Math.PI * 2);
    context.fill();
  }

  function drawFighter(fighter, opponentX, time) {
    const f = fighter.fighter;
    const c = f.colors;
    const dir = f.facing;
    const bob = f.state === 'idle' ? Math.sin(time * 3 + f.x) * 2 : 0;
    const height = f.height;
    const hipY = f.y - 62 + bob;
    const shoulderY = f.y - height + 26 + bob;
    const headY = f.y - height + 6 + bob;

    context.save();
    context.translate(f.x, 0);
    if (f.state === 'ko') {
      // Lying flat on the floor, feet toward the opponent.
      context.translate(0, f.y - 14);
      context.scale(dir, 1);
      context.fillStyle = c.dark;
      context.fillRect(-70, -12, 140, 24);
      context.fillStyle = c.skin;
      context.beginPath();
      context.arc(78, -6, 13, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = c.hair;
      context.beginPath();
      context.arc(78, -10, 13, Math.PI, 0);
      context.fill();
      context.restore();
      return;
    }
    context.scale(dir, 1);
    const lean = f.state === 'hurt' || f.state === 'blockstun' ? -0.22
      : f.state === 'walk' ? 0.08 : f.state === 'punch' || f.state === 'kick' ? 0.16 : 0;
    context.translate(0, f.y);
    context.rotate(lean);

    const crouch = f.state === 'block' || f.state === 'blockstun';
    const crouchDrop = crouch ? 16 : 0;
    const hip = hipY - f.y + crouchDrop;
    const shoulder = shoulderY - f.y + crouchDrop;
    const head = headY - f.y + crouchDrop;

    // Legs.
    const step = f.state === 'walk' ? Math.sin(f.walkCycle) * 14 : 0;
    const jumpTuck = f.state === 'jump';
    const backLegX = -12;
    const frontLegX = 12;
    if (f.state === 'kick') {
      // Back leg planted, front leg extended straight ahead.
      limb(context, 0, hip, backLegX - 4, 0, 13, c.dark);
      const extend = Math.min(1, Math.max(0, (f.stateTime - 0.13) / 0.05));
      const kickX = 10 + extend * 78;
      limb(context, 0, hip, kickX, -34, 13, c.skin);
      context.fillStyle = c.main;
      context.fillRect(kickX - 2, -46, 22, 14);
    } else {
      limb(context, 0, hip, backLegX + step, jumpTuck ? -18 : 0, 13, c.dark);
      limb(context, 0, hip, frontLegX - step, jumpTuck ? -18 : 0, 13, c.dark);
      // Boots.
      context.fillStyle = c.dark;
      context.fillRect(backLegX + step - 8, jumpTuck ? -26 : -8, 18, 9);
      context.fillRect(frontLegX - step - 8, jumpTuck ? -26 : -8, 18, 9);
    }

    // Torso: a gi top with a belt, wider on Bram.
    const bulk = f.name === 'BRAM' ? 1.18 : 1;
    context.fillStyle = c.main;
    const torsoW = 46 * bulk;
    context.beginPath();
    context.moveTo(-torsoW / 2, hip);
    context.lineTo(-torsoW / 2 - 4, shoulder + 12);
    context.lineTo(torsoW / 2 + 4, shoulder + 12);
    context.lineTo(torsoW / 2, hip);
    context.closePath();
    context.fill();
    context.fillStyle = c.accent;
    context.fillRect(-torsoW / 2, hip - 8, torsoW, 7);
    // Shoulder pad on Bram, sash on Kira.
    if (f.name === 'BRAM') {
      context.fillStyle = c.dark;
      context.beginPath();
      context.arc(6, shoulder + 14, 14, 0, Math.PI * 2);
      context.fill();
    } else {
      context.strokeStyle = c.accent;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(-torsoW / 2 + 4, shoulder + 14);
      context.lineTo(torsoW / 2 - 6, hip - 12);
      context.stroke();
    }

    // Arms.
    const guardY = shoulder + 22;
    if (f.state === 'win') {
      // Victory: one fist pumped high, the other on the hip.
      const bounce = Math.abs(Math.sin(time * 4)) * 8;
      limb(context, 4, guardY, 22, guardY - 52 - bounce, 11, c.skin);
      context.fillStyle = c.dark;
      context.beginPath();
      context.arc(22, guardY - 54 - bounce, 9, 0, Math.PI * 2);
      context.fill();
      limb(context, -4, guardY + 2, -20, guardY + 18, 11, c.skin);
    } else if (f.state === 'punch') {
      const extend = Math.min(1, Math.max(0, (f.stateTime - 0.07) / 0.04));
      limb(context, 4, guardY, 10 + extend * 58, guardY - 4, 11, c.skin);
      context.fillStyle = c.dark;
      context.beginPath();
      context.arc(12 + extend * 58, guardY - 4, 9, 0, Math.PI * 2);
      context.fill();
      limb(context, -4, guardY + 4, -18, guardY + 16, 11, c.skin);
    } else if (f.state === 'special') {
      const charge = Math.min(1, f.stateTime / 0.16);
      limb(context, 4, guardY, 26 + charge * 8, guardY - 6, 11, c.skin);
      limb(context, -4, guardY + 4, 22 + charge * 8, guardY + 10, 11, c.skin);
      if (charge > 0.4) {
        context.globalAlpha = 0.55 + charge * 0.45;
        context.fillStyle = c.accent;
        context.beginPath();
        context.arc(44, guardY + 2, 8 + charge * 12, 0, Math.PI * 2);
        context.fill();
        context.globalAlpha = 1;
      }
    } else if (crouch) {
      limb(context, 4, guardY, 26, guardY + 2, 11, c.skin);
      limb(context, -4, guardY + 2, 24, guardY + 14, 11, c.skin);
    } else {
      limb(context, 4, guardY, 24, guardY + 8, 11, c.skin);
      limb(context, -4, guardY + 2, 18, guardY + 20, 11, c.skin);
    }

    // Head with hair: Kira's headband and scarf, Bram's topknot.
    context.fillStyle = c.skin;
    context.beginPath();
    context.arc(2, head, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = c.hair;
    if (f.name === 'KIRA') {
      context.beginPath();
      context.arc(0, head - 3, 15, Math.PI, 0);
      context.fill();
      context.fillRect(-13, head - 6, 26, 4);
      context.fillStyle = c.accent;
      context.fillRect(-15, head - 8, 30, 5);
      // Scarf trailing behind.
      context.fillStyle = c.accent;
      context.beginPath();
      context.moveTo(-12, head + 8);
      context.lineTo(-30 - Math.sin(time * 5) * 4, head + 16);
      context.lineTo(-12, head + 16);
      context.closePath();
      context.fill();
    } else {
      context.beginPath();
      context.arc(0, head - 4, 15, Math.PI * 0.9, Math.PI * 2.05);
      context.fill();
      context.fillRect(-4, head - 24, 8, 12);
    }
    // Hurt flash: a white blink over the body.
    if (f.state === 'hurt' && f.stateTime < 0.08) {
      context.globalAlpha = 0.5;
      context.fillStyle = '#ffffff';
      context.fillRect(-torsoW / 2 - 6, shoulder, torsoW + 12, hip - shoulder + 8);
      context.globalAlpha = 1;
    }
    context.restore();
  }

  function drawProjectile(shot, time) {
    const flicker = 1 + Math.sin(time * 30 + shot.x) * 0.12;
    context.save();
    context.translate(shot.x, shot.y);
    context.globalAlpha = 0.9;
    context.fillStyle = shot.owner === 0 ? '#ff7b2f' : '#37e0d2';
    context.beginPath();
    context.arc(0, 0, 15 * flicker, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffe066';
    context.beginPath();
    context.arc(0, 0, 8 * flicker, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function healthBar(x, y, width, ratio, ghostRatio, flip) {
    context.save();
    context.beginPath();
    context.moveTo(x + (flip ? 10 : 0), y);
    context.lineTo(x + width - (flip ? 0 : 10), y);
    context.lineTo(x + width - (flip ? 10 : 0), y + 22);
    context.lineTo(x + (flip ? 0 : 10), y + 22);
    context.closePath();
    context.fillStyle = '#241a2e';
    context.fill();
    context.clip();
    const ghostWidth = width * ghostRatio;
    const fillWidth = width * ratio;
    context.fillStyle = PALETTE.healthGhost;
    if (flip) context.fillRect(x + width - ghostWidth, y, ghostWidth, 22);
    else context.fillRect(x, y, ghostWidth, 22);
    const color = ratio > 0.5 ? PALETTE.healthFull : ratio > 0.25 ? '#ffb703' : PALETTE.healthLow;
    context.fillStyle = color;
    if (flip) context.fillRect(x + width - fillWidth, y, fillWidth, 22);
    else context.fillRect(x, y, fillWidth, 22);
    context.restore();
    context.strokeStyle = '#f5efe6';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x + (flip ? 10 : 0), y);
    context.lineTo(x + width - (flip ? 0 : 10), y);
    context.lineTo(x + width - (flip ? 10 : 0), y + 22);
    context.lineTo(x + (flip ? 0 : 10), y + 22);
    context.closePath();
    context.stroke();
  }

  function drawHud(world, time) {
    const fighters = world.fighters;
    context.textBaseline = 'alphabetic';
    for (let index = 0; index < 2; index += 1) {
      const f = fighters[index].fighter;
      const ratio = f.health / 100;
      const ghost = healthGhost[index];
      healthGhost[index] = Math.max(ratio, ghost - 0.004);
      if (index === 0) {
        healthBar(36, 26, 480, ratio, healthGhost[0], false);
        text('KIRA', 36, 88, 22, PALETTE.text, 'left', 'bold');
        text('P1 · A D W S · F punch · G kick · H fireball', 36, 112, 14, PALETTE.muted, 'left');
      } else {
        healthBar(FIELD.width - 516, 26, 480, ratio, healthGhost[1], true);
        text('BRAM', FIELD.width - 36, 88, 22, PALETTE.text, 'right', 'bold');
        text('P2 · ← → ↑ ↓ · , punch · . kick · / fireball', FIELD.width - 36, 112, 14, PALETTE.muted, 'right');
      }
      // Round pips.
      for (let pip = 0; pip < 2; pip += 1) {
        const px = index === 0 ? 52 + pip * 26 : FIELD.width - 52 - pip * 26;
        context.fillStyle = pip < f.wins ? PALETTE.gold : '#3a2b4a';
        context.beginPath();
        context.arc(px, 132, 9, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 2;
        context.stroke();
      }
      // Meter bar.
      const meterRatio = f.meter / 100;
      const mx = index === 0 ? 36 : FIELD.width - 216;
      context.fillStyle = '#241a2e';
      context.fillRect(mx, FIELD.height - 34, 180, 12);
      context.fillStyle = meterRatio >= 1 ? PALETTE.meterFull : PALETTE.meter;
      context.fillRect(mx, FIELD.height - 34, 180 * meterRatio, 12);
      context.strokeStyle = '#f5efe6';
      context.lineWidth = 1.5;
      context.strokeRect(mx, FIELD.height - 34, 180, 12);
      text(meterRatio >= 1 ? 'FIREBALL READY' : 'METER', mx, FIELD.height - 42, 13, meterRatio >= 1 ? PALETTE.meterFull : PALETTE.muted, 'left', 'bold');
    }
    // Timer.
    context.fillStyle = '#241a2e';
    context.beginPath();
    context.arc(FIELD.width / 2, 48, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.stroke();
    text(String(Math.ceil(world.state.timeLeft)), FIELD.width / 2, 60, 30, PALETTE.text, 'center', 'bold');
    // Name tags over the fighters.
    for (let index = 0; index < 2; index += 1) {
      const f = fighters[index].fighter;
      if (f.state === 'ko') continue;
      text(index === 0 ? 'P1' : 'P2', f.x, f.y - f.height - 18, 15, PALETTE.muted, 'center', 'bold');
    }
  }

  function drawBanner(title, sub, big) {
    context.save();
    context.textBaseline = 'alphabetic';
    if (big) {
      context.globalAlpha = 0.92;
      context.fillStyle = '#0d0a14';
      context.fillRect(0, FIELD.height / 2 - 92, FIELD.width, 184);
      context.globalAlpha = 1;
    }
    text(title, FIELD.width / 2, FIELD.height / 2 + (big ? 16 : 0), big ? 84 : 64, big ? PALETTE.ko : PALETTE.gold, 'center', 'bold');
    if (sub) text(sub, FIELD.width / 2, FIELD.height / 2 + (big ? 62 : 48), 22, PALETTE.text, 'center');
    context.restore();
  }

  function drawPanel(title, lines, prompt) {
    const height = 150 + lines.length * PANEL.line + 76;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(13, 10, 20, 0.92)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 74, 52, PALETTE.gold, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 128 + index * PANEL.line, 21, PALETTE.text, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 22, PALETTE.spotlight, 'center', 'bold');
  }

  const TITLE_LINES = [
    'Two fighters. One keyboard. First to two rounds takes the match.',
    '',
    'P1 — KIRA:  A / D move · W jump · S block · F punch · G kick · H fireball',
    'P2 — BRAM:  ← / → move · ↑ jump · ↓ block · , punch · . kick · / fireball',
    '',
    'Block to cut damage to a scratch. Land hits to charge your meter —',
    'a full meter fires a fireball. Watch the clock: 60 seconds a round.',
  ];

  /** Paint one frame: the arena, the fighters, the HUD or a panel for the screen. */
  function draw(world, particles, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shake = world.state.shake || 0;
    const shakeX = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const shakeY = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawArena();
    const fighters = world.fighters;
    // Far fighter first so the nearer one overlaps.
    const order = fighters[0].fighter.x < fighters[1].fighter.x ? [0, 1] : [1, 0];
    for (const index of order) {
      drawFighter(fighters[index], fighters[1 - index].fighter.x, time);
    }
    for (const shot of world.projectiles) {
      if (shot.active) drawProjectile(shot, time);
    }
    particles.draw(context);

    if (screen === SCREEN_TITLE) {
      drawHud(world, time);
      drawPanel('EMBER CLASH', TITLE_LINES, 'Press Enter or click to start  ·  M mutes sound');
      return;
    }
    drawHud(world, time);
    const phase = world.state.phase;
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['Take a breath. The ember waits.'], 'Press P to resume');
    } else if (phase === PHASE_INTRO) {
      drawBanner(world.state.banner, world.state.bannerSub, false);
    } else if (phase === PHASE_FIGHT && world.state.phaseTime < 0.7 && world.state.banner === 'FIGHT!') {
      drawBanner('FIGHT!', '', false);
    } else if (phase === PHASE_ROUND_END) {
      drawBanner(world.state.banner, world.state.bannerSub, true);
    } else if (phase === PHASE_MATCH_END || screen === SCREEN_OVER) {
      const winner = world.state.matchWinner;
      const lines = winner >= 0
        ? [`${winner === 0 ? 'KIRA' : 'BRAM'} — ${winner === 0 ? 'Ember of the Laneway' : 'Storm of the Harbour'}`]
        : ['Nobody took the match.'];
      if (best > 0) lines.push(`Matches won on this machine: ${best}`);
      drawPanel(world.state.banner || 'MATCH OVER', lines, 'Press Enter for a rematch');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
