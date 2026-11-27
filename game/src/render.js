// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Every sprite is drawn from flat canvas shapes — the
// turkey, the farmer, the oven, the knives — in one warm autumn palette, so the
// game ships no image files. Text that holds a number is rebuilt only when the
// number changes, so a frame allocates nothing.
import { FIELD, FONT, GOAL_DISTANCE, LIVES, PALETTE, STAGES } from './config.js';
import { KIND_CLEAVER, KIND_CORN, KIND_FEATHER, KIND_FENCE, KIND_HAY, KIND_KNIFE, KIND_MUD, KIND_OVEN, KIND_PIE, KIND_PUMPKIN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CAUGHT = 'caught';
export const SCREEN_ESCAPED = 'escaped';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };
const HEART_SIZE = 22;
const HEART_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const distLabel = cachedLabel('');
  const finalLabel = cachedLabel('Score ');
  const finalDistLabel = cachedLabel('Distance ');
  const finalBestLabel = cachedLabel('Best ');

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

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold, baseline) {
    const key = size + (bold ? 'b' : '');
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  /** The sky, the sun, drifting clouds and the parallax farm, barn or kitchen. */
  function drawBackground(state) {
    const stage = STAGES[state.stage];
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, stage.sky[0]);
    gradient.addColorStop(0.55, stage.sky[1]);
    gradient.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);

    // Sun.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(1120, 96, 44, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 217, 122, 0.35)';
    context.beginPath();
    context.arc(1120, 96, 62, 0, Math.PI * 2);
    context.fill();

    // Clouds, drifting slowly.
    context.fillStyle = PALETTE.cloud;
    for (let index = 0; index < 4; index += 1) {
      const cx = ((index * 340 + 120 - state.scroll * 0.08) % 1400 + 1400) % 1400 - 80;
      const cy = 70 + index * 52;
      context.beginPath();
      context.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44, cy + 8, 44, 16, 0, 0, Math.PI * 2);
      context.ellipse(cx - 44, cy + 8, 40, 14, 0, 0, Math.PI * 2);
      context.fill();
    }

    // Far layer: trees and the barn, scrolling slowest.
    const far = state.scroll * 0.2;
    context.fillStyle = PALETTE.farTree;
    for (let index = 0; index < 9; index += 1) {
      const tx = ((index * 190 - far) % 1400 + 1400) % 1400 - 80;
      context.beginPath();
      context.arc(tx, FIELD.groundY - 46, 46, 0, Math.PI * 2);
      context.fill();
      context.fillRect(tx - 5, FIELD.groundY - 50, 10, 54);
    }
    context.fillStyle = PALETTE.farBarn;
    const barnX = ((640 - far * 0.6) % 1400 + 1400) % 1400 - 140;
    context.fillRect(barnX, FIELD.groundY - 110, 150, 110);
    context.beginPath();
    context.moveTo(barnX - 12, FIELD.groundY - 110);
    context.lineTo(barnX + 75, FIELD.groundY - 158);
    context.lineTo(barnX + 162, FIELD.groundY - 110);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.woodDark;
    context.fillRect(barnX + 58, FIELD.groundY - 62, 34, 62);

    // Near layer: a fence line, scrolling faster.
    const near = state.scroll * 0.45;
    context.fillStyle = PALETTE.fence;
    for (let x = -((near % 120) + 120) % 120; x < FIELD.width + 120; x += 120) {
      context.fillRect(x, FIELD.groundY - 58, 10, 58);
      context.fillRect(x + 10, FIELD.groundY - 50, 110, 8);
      context.fillRect(x + 10, FIELD.groundY - 30, 110, 8);
    }

    // The ground.
    if (state.stage === 2) {
      context.fillStyle = PALETTE.tile;
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      context.fillStyle = PALETTE.tileDark;
      for (let x = 0; x < FIELD.width; x += 64) {
        context.fillRect(x, FIELD.groundY, 2, FIELD.height - FIELD.groundY);
      }
      context.fillRect(0, FIELD.groundY + 26, FIELD.width, 2);
    } else {
      context.fillStyle = PALETTE.ground;
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      context.fillStyle = PALETTE.groundDark;
      context.fillRect(0, FIELD.groundY, FIELD.width, 6);
      context.fillStyle = PALETTE.grass;
      const grass = state.scroll * 0.9;
      for (let index = 0; index < 40; index += 1) {
        const gx = ((index * 97 - grass) % 1400 + 1400) % 1400 - 40;
        context.fillRect(gx, FIELD.groundY + 4, 3, 10);
        context.fillRect(gx + 8, FIELD.groundY + 2, 3, 12);
      }
    }
    if (state.stage === 1) {
      // Barn beams across the top.
      context.fillStyle = PALETTE.woodDark;
      context.fillRect(0, 0, FIELD.width, 26);
      context.fillRect(0, 120, FIELD.width, 14);
      context.fillStyle = PALETTE.wood;
      for (let x = 60; x < FIELD.width; x += 220) {
        context.fillRect(x, 0, 18, 134);
      }
    }
  }

  /** The turkey, facing right: a fan of tail feathers, a round body, a small
   *  head with a beak and a red wattle, and legs that run, tuck in a jump, or
   *  fold in a slide. */
  function drawTurkey(player, time) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const duck = player.ducking;
    const running = player.onGround && !duck;
    const legSwing = running ? Math.sin(player.runPhase * 6) * 10 : 0;
    const bodyH = duck ? player.height * 0.62 : player.height * 0.72;
    const bodyY = base - bodyH * 0.55;

    // Tail fan.
    for (let index = 0; index < 4; index += 1) {
      context.fillStyle = PALETTE.turkeyTail[index];
      context.save();
      context.translate(cx - player.width * 0.28, base - bodyH * 0.45);
      context.rotate(-0.9 + index * 0.45);
      context.beginPath();
      context.ellipse(0, -26, 9, 30, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, bodyY, player.width * 0.36, bodyH * 0.55, 0, 0, Math.PI * 2);
    context.fill();
    // Breast.
    context.fillStyle = PALETTE.turkeyBreast;
    context.beginPath();
    context.ellipse(cx + player.width * 0.14, bodyY + 4, player.width * 0.2, bodyH * 0.36, 0, 0, Math.PI * 2);
    context.fill();
    // Wing.
    context.fillStyle = PALETTE.turkeyTail[0];
    const wingFlap = player.onGround ? 0 : -0.5;
    context.save();
    context.translate(cx - 2, bodyY - 2);
    context.rotate(wingFlap + (running ? Math.sin(player.runPhase * 6) * 0.12 : 0));
    context.beginPath();
    context.ellipse(0, 0, 20, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Legs.
    context.strokeStyle = PALETTE.turkeyBeak;
    context.lineWidth = 4;
    context.lineCap = 'round';
    if (duck) {
      context.beginPath();
      context.moveTo(cx - 8, base - 6);
      context.lineTo(cx - 14, base);
      context.moveTo(cx + 8, base - 6);
      context.lineTo(cx + 14, base);
      context.stroke();
    } else if (!player.onGround) {
      context.beginPath();
      context.moveTo(cx - 8, base - 8);
      context.lineTo(cx - 12, base + 2);
      context.moveTo(cx + 8, base - 8);
      context.lineTo(cx + 12, base + 2);
      context.stroke();
    } else {
      context.beginPath();
      context.moveTo(cx - 8, base - 10);
      context.lineTo(cx - 8 + legSwing, base);
      context.moveTo(cx + 8, base - 10);
      context.lineTo(cx + 8 - legSwing, base);
      context.stroke();
    }
    // Head, beak and wattle.
    const headX = cx + player.width * 0.3;
    const headY = duck ? bodyY - bodyH * 0.28 : bodyY - bodyH * 0.62;
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(headX, headY, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(headX + 8, headY - 2);
    context.lineTo(headX + 20, headY + 2);
    context.lineTo(headX + 8, headY + 6);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.turkeyWattle;
    context.beginPath();
    context.ellipse(headX + 6, headY + 10, 4, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.textDark;
    context.beginPath();
    context.arc(headX + 4, headY - 3, 2, 0, Math.PI * 2);
    context.fill();
    // Dash feathers trailing.
    if (player.dashTime > 0) {
      context.fillStyle = 'rgba(232, 163, 60, 0.7)';
      for (let index = 0; index < 3; index += 1) {
        context.beginPath();
        context.ellipse(cx - 34 - index * 16, base - 18 - index * 4, 7, 4, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
    void time;
  }

  /** The farmer, running behind the turkey with a pitchfork and a straw hat.
   *  He is drawn only when close enough to see; the nearer he is, the bigger
   *  the danger. */
  function drawFarmer(state) {
    const gap = state.farmerGap;
    const width = 58;
    const height = 96;
    const x = state.player.x - gap - width;
    if (x < -width - 20 || x > FIELD.width) return;
    const y = FIELD.groundY - height;
    const phase = state.player.runPhase * 6 + 1.2;
    const legSwing = Math.sin(phase) * 12;
    const armSwing = Math.cos(phase) * 10;

    // Legs.
    context.strokeStyle = PALETTE.farmerPants;
    context.lineWidth = 9;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x + 24, y + 58);
    context.lineTo(x + 24 + legSwing, FIELD.groundY);
    context.moveTo(x + 34, y + 58);
    context.lineTo(x + 34 - legSwing, FIELD.groundY);
    context.stroke();
    // Body: shirt and overalls.
    context.fillStyle = PALETTE.farmerShirt;
    roundRect(x + 12, y + 26, 36, 36, 8);
    context.fill();
    context.fillStyle = PALETTE.farmerPants;
    context.fillRect(x + 14, y + 48, 32, 14);
    // Arms, one holding the pitchfork.
    context.strokeStyle = PALETTE.farmerSkin;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(x + 16, y + 34);
    context.lineTo(x + 4, y + 46 + armSwing * 0.4);
    context.moveTo(x + 44, y + 34);
    context.lineTo(x + 54, y + 20 - armSwing * 0.3);
    context.stroke();
    // Pitchfork.
    context.strokeStyle = PALETTE.woodDark;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x + 54, y + 22);
    context.lineTo(x + 62, y - 26);
    context.stroke();
    context.strokeStyle = PALETTE.knife;
    context.lineWidth = 3;
    for (let index = -1; index <= 1; index += 1) {
      context.beginPath();
      context.moveTo(x + 62 + index * 6, y - 26);
      context.lineTo(x + 62 + index * 6, y - 40);
      context.stroke();
    }
    // Head and straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(x + 30, y + 14, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(x + 30, y + 6, 24, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(x + 18, y - 6, 24, 12);
    context.fillStyle = PALETTE.textDark;
    context.beginPath();
    context.arc(x + 36, y + 12, 2, 0, Math.PI * 2);
    context.fill();
    // A shout when he is nearly on the turkey.
    if (gap < 110) {
      text('GOBBLE!', x + 30, y - 52, 22, PALETTE.danger, 'center', true);
    }
  }

  function drawHay(item) {
    context.fillStyle = '#d9a441';
    roundRect(item.x, item.y, item.width, item.height, 10);
    context.fill();
    context.strokeStyle = '#a87c2e';
    context.lineWidth = 2;
    for (let index = 1; index < 4; index += 1) {
      context.beginPath();
      context.moveTo(item.x + 6, item.y + (item.height / 4) * index);
      context.lineTo(item.x + item.width - 6, item.y + (item.height / 4) * index);
      context.stroke();
    }
    context.strokeStyle = '#e8c98a';
    context.beginPath();
    context.moveTo(item.x + 10, item.y - 6);
    context.lineTo(item.x + 18, item.y - 16);
    context.moveTo(item.x + item.width - 12, item.y - 4);
    context.lineTo(item.x + item.width - 20, item.y - 14);
    context.stroke();
  }

  function drawFence(item) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(item.x, item.y, 8, item.height);
    context.fillRect(item.x + item.width - 8, item.y, 8, item.height);
    context.fillRect(item.x - 4, item.y + 14, item.width + 8, 9);
    context.fillRect(item.x - 4, item.y + 40, item.width + 8, 9);
  }

  function drawPumpkin(item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    context.fillStyle = '#d2691e';
    context.beginPath();
    context.ellipse(cx, cy, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#a34a12';
    context.lineWidth = 2;
    for (let index = -1; index <= 1; index += 1) {
      context.beginPath();
      context.ellipse(cx + index * 10, cy, item.width / 2 - 8, item.height / 2, 0, 0, Math.PI);
      context.stroke();
    }
    context.fillStyle = '#5a7a3a';
    context.fillRect(cx - 3, item.y - 10, 6, 12);
    context.fillStyle = PALETTE.textDark;
    context.beginPath();
    context.arc(cx - 8, cy - 4, 3, 0, Math.PI * 2);
    context.arc(cx + 8, cy - 4, 3, 0, Math.PI * 2);
    context.fill();
  }

  function drawMud(item) {
    context.fillStyle = PALETTE.mud;
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2 + 4, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#7a5a36';
    context.beginPath();
    context.ellipse(item.x + item.width * 0.3, item.y + item.height / 2, 12, 4, 0, 0, Math.PI * 2);
    context.ellipse(item.x + item.width * 0.68, item.y + item.height / 2 + 2, 16, 4, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawKnife(item) {
    // A carving knife flying blade-first, low enough that only a slide clears it.
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(item.x, item.y + 4);
    context.lineTo(item.x + item.width - 26, item.y);
    context.lineTo(item.x + item.width, item.y + item.height / 2);
    context.lineTo(item.x + item.width - 26, item.y + item.height);
    context.lineTo(item.x, item.y + item.height - 4);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeHandle;
    roundRect(item.x - 22, item.y + 2, 24, item.height - 4, 4);
    context.fill();
    context.strokeStyle = 'rgba(255, 243, 214, 0.8)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(item.x - 30, item.y + item.height / 2);
    context.lineTo(item.x - 58, item.y + item.height / 2);
    context.stroke();
  }

  function drawOven(item, time) {
    context.fillStyle = PALETTE.oven;
    roundRect(item.x, item.y, item.width, item.height, 8);
    context.fill();
    context.fillStyle = PALETTE.ovenDoor;
    roundRect(item.x + 12, item.y + 34, item.width - 24, 52, 6);
    context.fill();
    // The glowing door.
    const glow = 0.55 + Math.sin(time * 5 + item.x) * 0.2;
    context.fillStyle = `rgba(255, 122, 42, ${glow.toFixed(2)})`;
    roundRect(item.x + 20, item.y + 42, item.width - 40, 36, 4);
    context.fill();
    context.fillStyle = PALETTE.textDark;
    for (let index = 0; index < 3; index += 1) {
      context.beginPath();
      context.arc(item.x + 26 + index * 22, item.y + 16, 4, 0, Math.PI * 2);
      context.fill();
    }
    // Smoke.
    context.fillStyle = 'rgba(232, 224, 208, 0.55)';
    for (let index = 0; index < 3; index += 1) {
      const sy = item.y - 12 - ((time * 22 + index * 18 + item.x) % 54);
      context.beginPath();
      context.arc(item.x + item.width - 18 + index * 4, sy, 7, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.danger;
    text('HOT', item.x + item.width / 2, item.y - 10, 16, PALETTE.danger, 'center', true);
  }

  function drawCleaver(item, time) {
    if (item.state === 1) {
      // Telegraph: a shadow and a warning where it will land.
      context.fillStyle = 'rgba(42, 26, 14, 0.35)';
      context.beginPath();
      context.ellipse(item.x + item.width / 2, FIELD.groundY + 4, 26, 6, 0, 0, Math.PI * 2);
      context.fill();
      text('!', item.x + item.width / 2, item.y + 8, 34, PALETTE.danger, 'center', true);
      context.fillStyle = PALETTE.knife;
      context.fillRect(item.x, item.y, item.width, item.height);
      context.fillStyle = PALETTE.knifeHandle;
      context.fillRect(item.x + 4, item.y - 16, item.width - 8, 16);
      void time;
      return;
    }
    // Stuck in the ground, blade down, handle up.
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(item.x, item.y + 10);
    context.lineTo(item.x + item.width, item.y + 10);
    context.lineTo(item.x + item.width - 4, item.y + item.height);
    context.lineTo(item.x + 4, item.y + item.height);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeHandle;
    roundRect(item.x - 2, item.y - 14, item.width + 4, 16, 4);
    context.fill();
  }

  function drawObstacle(item, time) {
    if (item.kind === KIND_HAY) drawHay(item);
    else if (item.kind === KIND_FENCE) drawFence(item);
    else if (item.kind === KIND_PUMPKIN) drawPumpkin(item);
    else if (item.kind === KIND_MUD) drawMud(item);
    else if (item.kind === KIND_KNIFE) drawKnife(item);
    else if (item.kind === KIND_OVEN) drawOven(item, time);
    else if (item.kind === KIND_CLEAVER) drawCleaver(item, time);
  }

  function drawPickup(item, time) {
    const bob = Math.sin(item.bob) * 4;
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + bob;
    if (item.kind === KIND_CORN) {
      context.fillStyle = PALETTE.cornHusk;
      context.beginPath();
      context.ellipse(cx - 10, cy + 8, 8, 12, -0.5, 0, Math.PI * 2);
      context.ellipse(cx + 10, cy + 8, 8, 12, 0.5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.corn;
      context.beginPath();
      context.ellipse(cx, cy, 11, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#d9a441';
      for (let index = -1; index <= 1; index += 1) {
        context.fillRect(cx + index * 6 - 1, cy - 10, 2, 20);
      }
    } else if (item.kind === KIND_FEATHER) {
      context.fillStyle = PALETTE.feather;
      context.save();
      context.translate(cx, cy);
      context.rotate(-0.5 + Math.sin(time * 2 + item.bob) * 0.15);
      context.beginPath();
      context.ellipse(0, 0, 7, 16, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#d9a441';
      context.fillRect(-1, 10, 2, 12);
      context.restore();
      context.fillStyle = 'rgba(255, 217, 122, 0.5)';
      context.beginPath();
      context.arc(cx, cy, 22 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
      context.fill();
    } else if (item.kind === KIND_PIE) {
      context.fillStyle = PALETTE.pie;
      context.beginPath();
      context.moveTo(cx - 16, cy + 10);
      context.lineTo(cx + 16, cy + 10);
      context.lineTo(cx, cy - 14);
      context.closePath();
      context.fill();
      context.strokeStyle = '#f2c94c';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx - 10, cy + 4);
      context.lineTo(cx + 10, cy + 4);
      context.moveTo(cx - 5, cy - 4);
      context.lineTo(cx + 5, cy - 4);
      context.stroke();
    }
    void time;
  }

  function drawHeart(x, y, filled) {
    context.fillStyle = filled ? PALETTE.heart : 'rgba(42, 26, 14, 0.5)';
    context.beginPath();
    context.moveTo(x + HEART_SIZE / 2, y + HEART_SIZE * 0.85);
    context.bezierCurveTo(x, y + HEART_SIZE * 0.4, x + HEART_SIZE * 0.2, y, x + HEART_SIZE / 2, y + HEART_SIZE * 0.3);
    context.bezierCurveTo(x + HEART_SIZE * 0.8, y, x + HEART_SIZE, y + HEART_SIZE * 0.4, x + HEART_SIZE / 2, y + HEART_SIZE * 0.85);
    context.fill();
  }

  /** Score, distance with its progress bar, lives, stage and the dash meter.
   *  Each cluster sits on a dark backing so it reads over any background. */
  function drawHud(state, best) {
    const distance = Math.min(GOAL_DISTANCE, Math.floor(state.distance));
    // Backings.
    context.fillStyle = 'rgba(42, 26, 14, 0.45)';
    roundRect(12, 10, 210, 46, 10);
    context.fill();
    roundRect(FIELD.width / 2 - 232, 10, 464, 64, 10);
    context.fill();
    roundRect(FIELD.width - 222, 10, 210, 108, 10);
    context.fill();
    text(scoreLabel(state.score), 24, 18, 28, PALETTE.text, 'left', true, 'top');
    // Distance and the progress bar.
    const barX = FIELD.width / 2 - 220;
    const barY = 22;
    const barW = 440;
    text(distLabel(distance + ' m / ' + GOAL_DISTANCE + ' m'), FIELD.width / 2, 46, 20, PALETTE.text, 'center', true, 'top');
    context.fillStyle = 'rgba(42, 26, 14, 0.55)';
    roundRect(barX, barY, barW, 14, 7);
    context.fill();
    context.fillStyle = PALETTE.safe;
    const frac = distance / GOAL_DISTANCE;
    if (frac > 0) {
      roundRect(barX, barY, Math.max(14, barW * frac), 14, 7);
      context.fill();
    }
    // Stage markers on the bar.
    context.fillStyle = PALETTE.panelEdge;
    for (let index = 1; index < STAGES.length; index += 1) {
      const mx = barX + (STAGES[index].from / GOAL_DISTANCE) * barW;
      context.fillRect(mx - 1, barY - 3, 2, 20);
    }
    // The turkey's spot on the bar, and the farmer behind it.
    const turkeyX = barX + frac * barW;
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.arc(turkeyX, barY + 7, 8, 0, Math.PI * 2);
    context.fill();
    const farmerFrac = Math.max(0, frac - state.farmerGap / 900);
    context.fillStyle = PALETTE.farmerShirt;
    context.beginPath();
    context.arc(barX + farmerFrac * barW, barY + 7, 6, 0, Math.PI * 2);
    context.fill();
    // Lives, stage and dash.
    const firstHeart = FIELD.width - 24 - LIVES * (HEART_SIZE + HEART_GAP) + HEART_GAP;
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(firstHeart + life * (HEART_SIZE + HEART_GAP), 20, life < state.lives);
    }
    text(STAGES[state.stage].name, FIELD.width - 24, 52, 20, PALETTE.text, 'right', true, 'top');
    const dashReady = state.player.dashCooldown <= 0;
    const dashFrac = dashReady ? 1 : 1 - state.player.dashCooldown / 4;
    context.fillStyle = 'rgba(42, 26, 14, 0.55)';
    roundRect(FIELD.width - 148, 78, 124, 10, 5);
    context.fill();
    context.fillStyle = dashReady ? PALETTE.safe : PALETTE.muted;
    if (dashFrac > 0) {
      roundRect(FIELD.width - 148, 78, Math.max(10, 124 * dashFrac), 10, 5);
      context.fill();
    }
    text(dashReady ? 'DASH READY  [Shift]' : 'DASH…', FIELD.width - 24, 92, 14, dashReady ? PALETTE.safe : PALETTE.muted, 'right', false, 'top');
    if (state.farmerGap < 110) {
      text('HE IS RIGHT BEHIND YOU!', FIELD.width / 2, 84, 22, PALETTE.danger, 'center', true, 'top');
    }
  }

  /** The stage banner, shown briefly when the turkey enters a new stage. */
  function drawBanner(state) {
    if (state.stageBanner <= 0) return;
    const alpha = Math.min(1, state.stageBanner / 0.6);
    context.globalAlpha = alpha;
    text(STAGES[state.stage].name.toUpperCase(), FIELD.width / 2, 210, 54, PALETTE.text, 'center', true);
    const sub = state.stage === 0 ? 'The farmyard — run!' : state.stage === 1 ? 'The barn — darker, faster, sharper.' : 'The kitchen — ovens and knives. Almost free!';
    text(sub, FIELD.width / 2, 252, 22, PALETTE.muted, 'center');
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(x, y, PANEL.width, height, 16);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 46, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.corn, 'center', true);
  }

  /** Paint one frame: the field, the farmer, the HUD or a panel for the screen. */
  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#2a1a0e';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackground(state);
    const items = state.obstacles;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (item.active) drawObstacle(item, time);
    }
    const pickups = state.pickups;
    for (let index = 0; index < pickups.length; index += 1) {
      const item = pickups[index];
      if (item.active) drawPickup(item, time);
    }
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) drawTurkey(player, time);
    drawFarmer(state);
    if (screen === SCREEN_TITLE) {
      drawPanel(
        'GOBBLE DASH',
        [
          'Thanksgiving Escape — the farmer is coming for dinner.',
          'Run 1000 m to the woods. Jump the hay and the oven,',
          'slide under the carving knife, dash when he gets close.',
          'Space / ↑ jump · ↓ slide · Shift dash · P pause · M mute',
          bestLabel(best),
        ],
        'Press Space or click to start',
      );
      return;
    }
    drawHud(state, best);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer will wait. The oven will not cool down.'], 'Press P to resume');
    } else if (screen === SCREEN_CAUGHT) {
      drawPanel(
        'CAUGHT!',
        [
          'The farmer got you — Thanksgiving dinner it is.',
          finalLabel(state.score),
          finalDistLabel(Math.floor(state.distance) + ' m of ' + GOAL_DISTANCE + ' m'),
          finalBestLabel(best),
        ],
        'Press Space or click to try again',
      );
    } else if (screen === SCREEN_ESCAPED) {
      drawPanel(
        'ESCAPED!',
        [
          'You made it to the woods — free, and still delicious.',
          finalLabel(state.score),
          finalDistLabel(GOAL_DISTANCE + ' m — the whole run'),
          finalBestLabel(best),
        ],
        'Press Space or click to run again',
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
