// Particles only: hit sparks, landing dust and floating damage numbers. The world
// tells it where a hit landed; the renderer asks it to draw and to age.
import { FIELD } from './config.js';

export function createParticles(random) {
  const sparks = [];
  const numbers = [];
  const dust = [];

  function burst(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const power = speed * (0.4 + random() * 0.6);
      sparks.push({
        x, y,
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power - 60,
        life: 0.28 + random() * 0.22,
        age: 0,
        size: 3 + random() * 5,
        color,
      });
    }
  }

  function hit(x, y, blocked) {
    burst(x, y, blocked ? '#7fd4ff' : '#ffe066', blocked ? 8 : 16, blocked ? 320 : 520);
    burst(x, y, '#ff7b2f', blocked ? 3 : 6, 260);
  }

  function koBurst(x, y) {
    burst(x, y, '#ffe066', 34, 640);
    burst(x, y, '#ff4d3d', 22, 480);
  }

  function puff(x, y) {
    for (let index = 0; index < 6; index += 1) {
      dust.push({
        x: x + (random() - 0.5) * 44,
        y,
        vx: (random() - 0.5) * 90,
        vy: -20 - random() * 40,
        life: 0.4 + random() * 0.2,
        age: 0,
        size: 6 + random() * 8,
      });
    }
  }

  function damageNumber(x, y, value, color) {
    numbers.push({ x, y, value: String(value), color, life: 0.8, age: 0 });
  }

  function step(dt) {
    for (const list of [sparks, dust, numbers]) {
      for (let index = list.length - 1; index >= 0; index -= 1) {
        const item = list[index];
        item.age += dt;
        if (item.age >= item.life) {
          list.splice(index, 1);
          continue;
        }
        if (item.vx !== undefined) {
          item.x += item.vx * dt;
          item.y += item.vy * dt;
          item.vy += 900 * dt;
        } else {
          item.y -= 46 * dt;
        }
      }
    }
  }

  function draw(context) {
    for (const mote of dust) {
      const fade = 1 - mote.age / mote.life;
      context.globalAlpha = fade * 0.35;
      context.fillStyle = '#d8cbb8';
      context.beginPath();
      context.arc(mote.x, mote.y, mote.size * fade + 2, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    for (const spark of sparks) {
      const fade = 1 - spark.age / spark.life;
      context.globalAlpha = fade;
      context.fillStyle = spark.color;
      context.fillRect(spark.x - spark.size / 2, spark.y - spark.size / 2, spark.size, spark.size);
    }
    context.globalAlpha = 1;
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    for (const number of numbers) {
      const fade = 1 - number.age / number.life;
      context.globalAlpha = fade;
      context.font = `bold 26px system-ui, sans-serif`;
      context.fillStyle = number.color;
      context.fillText(number.value, number.x, number.y);
    }
    context.globalAlpha = 1;
  }

  return { hit, koBurst, puff, damageNumber, step, draw };
}
