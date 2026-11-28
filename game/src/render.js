// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Every shape is drawn with canvas paths (an original
// Thanksgiving scene: the turkey, the farmer, the fox, the oven, the farm, the
// cornfield and the kitchen), canvas text for the HUD and the panels. All
// animation is driven by the world's elapsed time and scroll, so the same seed
// always paints the same frame.
import {
  FARMER, FIELD, FONT, LIVES, PALETTE, PLAYER, STAGE_NAMES,
} from './config.js';
import {
  HAZARD_BALE, HAZARD_FENCE, HAZARD_FOX, HAZARD_KNIFE, HAZARD_MUD,
  HAZARD_OVEN, HAZARD_PIN, KNIFE_BLADE, KNIFE_ROPE,
  PICKUP_CORN, PICKUP_FEATHER, PICKUP_PUMPKIN,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

const CLOUDS = [
  { x: 120, y: 90, s: 1.0 }, { x: 480, y: 60, s: 0.7 }, { x: 820, y: 120, s: 1.2 },
  { x: 1080, y: 70, s: 0.8 }, { x: 660, y: 150, s: 0.6 },
];

function stagePalette(stage) {
  if (stage === 2) {
    return {
      skyTop: PALETTE.cornSkyTop, skyBottom: PALETTE.cornSkyBottom,
      far: PALETTE.cornFar, mid: PALETTE.cornMid,
      ground: PALETTE.cornGround, dirt: PALETTE.cornDirt, sun: '#fff3b0',
    };
  }
  if (stage === 3) {
    return {
      skyTop: PALETTE.kitchenSkyTop, skyBottom: PALETTE.kitchenSkyBottom,
      far: PALETTE.kitchenFar, mid: PALETTE.kitchenMid,
      ground: PALETTE.kitchenGround, dirt: PALETTE.kitchenDirt, sun: '#fff3b0',
    };
  }
  return {
    skyTop: PALETTE.farmSkyTop, skyBottom: PALETTE.farmSkyBottom,
    far: PALETTE.farmFar, mid: PALETTE.farmMid,
    ground: PALETTE.farmGround, dirt: PALETTE.farmDirt, sun: '#fff3b0',
  };
}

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
  const distanceLabel = cachedLabel('');
  const stageLabel = cachedLabel('');
  const cornLabel = cachedLabel('🌽 ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');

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
  function text(value, x, y, size, color, align, weight) {
    const key = size + (weight || '');
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function ellipse(x, y, rx, ry) {
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawCloud(x, y, scale) {
    context.fillStyle = 'rgba(255,255,255,0.85)';
    ellipse(x, y, 42 * scale, 20 * scale);
    ellipse(x - 30 * scale, y + 6 * scale, 28 * scale, 16 * scale);
    ellipse(x + 32 * scale, y + 6 * scale, 30 * scale, 16 * scale);
  }

  function drawBarn(x, baseY, scale) {
    context.fillStyle = '#a83c2a';
    context.fillRect(x, baseY - 110 * scale, 130 * scale, 110 * scale);
    context.beginPath();
    context.moveTo(x - 10 * scale, baseY - 110 * scale);
    context.lineTo(x + 65 * scale, baseY - 165 * scale);
    context.lineTo(x + 140 * scale, baseY - 110 * scale);
    context.closePath();
    context.fillStyle = '#7e2c1e';
    context.fill();
    context.fillStyle = '#fff6e0';
    context.fillRect(x + 50 * scale, baseY - 70 * scale, 30 * scale, 70 * scale);
    context.strokeStyle = '#fff6e0';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x + 50 * scale, baseY - 70 * scale);
    context.lineTo(x + 80 * scale, baseY);
    context.moveTo(x + 80 * scale, baseY - 70 * scale);
    context.lineTo(x + 50 * scale, baseY);
    context.stroke();
  }

  function drawScarecrow(x, baseY) {
    context.strokeStyle = '#6b4a2f';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(x, baseY);
    context.lineTo(x, baseY - 110);
    context.moveTo(x - 34, baseY - 88);
    context.lineTo(x + 34, baseY - 88);
    context.stroke();
    context.fillStyle = '#4a6fa5';
    context.fillRect(x - 34, baseY - 96, 68, 34);
    context.fillStyle = '#e8b88a';
    context.beginPath();
    context.arc(x, baseY - 112, 16, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9b13b';
    context.beginPath();
    context.moveTo(x - 24, baseY - 120);
    context.lineTo(x + 24, baseY - 120);
    context.lineTo(x, baseY - 140);
    context.closePath();
    context.fill();
  }

  function drawBackground(state) {
    const palette = stagePalette(state.stage);
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, palette.skyTop);
    gradient.addColorStop(1, palette.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);

    // Sun.
    context.fillStyle = palette.sun;
    context.beginPath();
    context.arc(1120, 96, 44, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,243,176,0.35)';
    context.beginPath();
    context.arc(1120, 96, 62, 0, Math.PI * 2);
    context.fill();

    if (state.stage !== 3) {
      for (const cloud of CLOUDS) {
        const span = FIELD.width + 400;
        const cx = (((cloud.x - state.scroll * 0.12) % span) + span) % span - 200;
        drawCloud(cx, cloud.y, cloud.s);
      }
    }

    // Far layer: hills, barn or corn rows or kitchen window.
    context.fillStyle = palette.far;
    if (state.stage === 3) {
      // Kitchen wall with a window and hanging pots.
      context.fillRect(0, 0, FIELD.width, FIELD.groundY);
      context.fillStyle = '#fff6e0';
      context.fillRect(90, 90, 220, 170);
      context.fillStyle = '#8ecae6';
      context.fillRect(102, 102, 196, 146);
      context.fillStyle = '#fff3b0';
      context.beginPath();
      context.arc(250, 150, 30, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#8a6a4a';
      context.beginPath();
      context.arc(880, 130, 34, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(1000, 130, 34, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#5a4030';
      context.beginPath();
      context.arc(880, 130, 34, Math.PI * 0.15, Math.PI * 0.85);
      context.fill();
      context.beginPath();
      context.arc(1000, 130, 34, Math.PI * 0.15, Math.PI * 0.85);
      context.fill();
      context.fillStyle = '#2c2f33';
      context.fillRect(876, 130, 8, 44);
      context.fillRect(996, 130, 8, 44);
    } else {
      context.beginPath();
      context.moveTo(0, FIELD.groundY);
      for (let x = 0; x <= FIELD.width; x += 160) {
        const hill = 40 + 26 * Math.sin((x + state.scroll * 0.05) * 0.004);
        context.lineTo(x, FIELD.groundY - 90 - hill);
      }
      context.lineTo(FIELD.width, FIELD.groundY);
      context.closePath();
      context.fill();
      if (state.stage === 1) {
        const span = 900;
        const bx = (((200 - state.scroll * 0.2) % span) + span) % span - 200;
        drawBarn(bx, FIELD.groundY - 40, 1);
        context.fillStyle = '#c9ced6';
        context.fillRect(bx + 220, FIELD.groundY - 190, 46, 150);
        context.beginPath();
        context.arc(bx + 243, FIELD.groundY - 190, 28, Math.PI, 0);
        context.fill();
      } else {
        // Cornfield: rows of tall stalks on the horizon.
        context.fillStyle = palette.far;
        for (let x = 0; x < FIELD.width; x += 46) {
          const sway = Math.sin(state.elapsed * 1.4 + x * 0.05) * 4;
          const top = FIELD.groundY - 150 - ((x * 7) % 40);
          context.fillRect(x + sway, top, 7, FIELD.groundY - top);
          ellipse(x + 3 + sway, top, 16, 10);
        }
        const span = 1100;
        const sx = (((500 - state.scroll * 0.25) % span) + span) % span - 150;
        drawScarecrow(sx, FIELD.groundY - 30);
      }
    }

    // Mid layer: fence posts (farm), corn stalks (field), table edge (kitchen).
    context.fillStyle = palette.mid;
    if (state.stage === 1) {
      const spacing = 130;
      const offset = -(state.scroll * 0.55 % spacing);
      for (let x = offset; x < FIELD.width; x += spacing) {
        context.fillRect(x, FIELD.groundY - 64, 10, 64);
        context.fillRect(x - 60, FIELD.groundY - 56, 130, 7);
        context.fillRect(x - 60, FIELD.groundY - 34, 130, 7);
      }
    } else if (state.stage === 2) {
      const spacing = 90;
      const offset = -(state.scroll * 0.7 % spacing);
      for (let x = offset; x < FIELD.width; x += spacing) {
        const sway = Math.sin(state.elapsed * 2 + x * 0.08) * 5;
        context.fillRect(x + sway, FIELD.groundY - 120, 8, 120);
        ellipse(x + 4 + sway, FIELD.groundY - 128, 20, 12);
      }
    } else {
      context.fillStyle = '#8a5f36';
      context.fillRect(0, FIELD.groundY - 26, FIELD.width, 26);
      context.fillStyle = '#a97c50';
      context.fillRect(0, FIELD.groundY - 26, FIELD.width, 6);
    }

    // Ground.
    context.fillStyle = palette.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = palette.dirt;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    if (state.stage === 3) {
      // Checkered kitchen floor.
      context.fillStyle = 'rgba(255,246,224,0.25)';
      for (let x = 0; x < FIELD.width; x += 80) {
        for (let y = FIELD.groundY + 10; y < FIELD.height; y += 56) {
          if (((x / 80) + (y / 56)) % 2 < 1) context.fillRect(x, y, 80, 56);
        }
      }
    } else {
      // Grass tufts and pebbles scrolling with the world.
      context.fillStyle = palette.dirt;
      const spacing = 170;
      const offset = -(state.scroll % spacing);
      for (let x = offset; x < FIELD.width; x += spacing) {
        ellipse(x, FIELD.groundY + 42, 16, 5);
        ellipse(x + 80, FIELD.groundY + 84, 12, 4);
      }
      context.strokeStyle = 'rgba(0,0,0,0.18)';
      context.lineWidth = 3;
      for (let x = offset + 40; x < FIELD.width; x += spacing) {
        context.beginPath();
        context.moveTo(x, FIELD.groundY + 18);
        context.lineTo(x - 6, FIELD.groundY + 6);
        context.moveTo(x + 8, FIELD.groundY + 18);
        context.lineTo(x + 12, FIELD.groundY + 6);
        context.stroke();
      }
    }
  }

  /** The turkey: a fan of tail feathers, a brown body, a head with a wattle, and
      running legs. Jumping tucks the legs and spreads a wing; sliding flattens
      the whole bird. */
  function drawTurkey(player, elapsed) {
    const cx = player.x + player.width / 2;
    const base = player.y + PLAYER.height;
    const bob = player.grounded ? Math.sin(player.runPhase * 2) * 2 : 0;
    const blink = player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0;
    if (blink) return;

    context.save();
    context.translate(cx, base + bob);
    if (player.sliding) context.scale(1.25, 0.55);
    else if (!player.grounded) context.scale(1.05, 0.95);

    // Tail fan.
    for (let index = 0; index < 5; index += 1) {
      const angle = -Math.PI / 2 + (index - 2) * 0.42;
      const spread = player.sliding ? 0.3 : 1;
      context.fillStyle = PALETTE.tail[index];
      context.beginPath();
      context.ellipse(
        Math.cos(angle) * 30 * spread, -18 - Math.abs(Math.sin(angle)) * 26,
        13, 30, angle * 0.4, 0, Math.PI * 2,
      );
      context.fill();
    }
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(0, -20, 26, 22, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(6, -12, 18, 12, 0, 0, Math.PI * 2);
    context.fill();
    // Wing.
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(-4, -22, 14, 9, player.grounded ? -0.3 : -0.9, 0, Math.PI * 2);
    context.fill();
    // Head, beak, wattle, eye.
    context.fillStyle = PALETTE.head;
    context.beginPath();
    context.arc(20, -46, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(28, -48);
    context.lineTo(42, -44);
    context.lineTo(28, -40);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(30, -36, 4, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#222';
    context.beginPath();
    context.arc(23, -49, 2.5, 0, Math.PI * 2);
    context.fill();
    // Legs.
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 4;
    if (player.grounded) {
      const swing = Math.sin(player.runPhase * 2) * 10;
      context.beginPath();
      context.moveTo(-6, -4);
      context.lineTo(-6 + swing, 0);
      context.moveTo(6, -4);
      context.lineTo(6 - swing, 0);
      context.stroke();
    } else {
      context.beginPath();
      context.moveTo(-6, -4);
      context.lineTo(-10, 2);
      context.moveTo(6, -4);
      context.lineTo(10, 2);
      context.stroke();
    }
    context.restore();
  }

  /** The farmer: straw hat, angry face, overalls and a pitchfork, running hard
      from the left. His screen x comes from the gap behind the turkey. */
  function drawFarmer(state, elapsed) {
    const gap = state.farmerGap;
    const x = Math.max(PLAYER.x - gap - 76, -58);
    const baseY = FIELD.groundY;
    const run = Math.sin(elapsed * 14) * 6;
    context.save();
    context.translate(x, baseY);
    // Legs.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(28, -52);
    context.lineTo(28 + run, 0);
    context.moveTo(44, -52);
    context.lineTo(44 - run, 0);
    context.stroke();
    // Body: overalls over a checked shirt.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(16, -104, 52, 54);
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(20, -88, 44, 38);
    context.fillStyle = '#d9b13b';
    context.fillRect(20, -88, 44, 6);
    // Arm + pitchfork, reaching forward.
    context.strokeStyle = PALETTE.farmerSkin;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(60, -92);
    context.lineTo(84, -70);
    context.stroke();
    context.strokeStyle = '#8a6a3c';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(78, -44);
    context.lineTo(96, -118);
    context.stroke();
    context.strokeStyle = '#c9ced6';
    context.lineWidth = 3;
    for (let prong = -1; prong <= 1; prong += 1) {
      context.beginPath();
      context.moveTo(96 + prong * 7, -118);
      context.lineTo(100 + prong * 9, -138);
      context.stroke();
    }
    // Head.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(44, -122, 17, 0, Math.PI * 2);
    context.fill();
    // Straw hat.
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(44, -134, 30, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(30, -150, 28, 16);
    // Angry brows, moustache, open shouting mouth.
    context.strokeStyle = '#3a2a1a';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(48, -128);
    context.lineTo(58, -124);
    context.moveTo(66, -128);
    context.lineTo(58, -124);
    context.stroke();
    context.fillStyle = '#3a2a1a';
    context.fillRect(50, -114, 16, 4);
    context.fillStyle = '#7a2a1a';
    context.beginPath();
    context.ellipse(58, -106, 5, 4, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawFox(item, elapsed) {
    const x = item.x;
    const y = item.y + item.height;
    const bob = Math.sin(elapsed * 12 + item.phase) * 2;
    context.fillStyle = PALETTE.fox;
    // Tail.
    context.beginPath();
    context.ellipse(x - 8, y - 18 + bob, 22, 10, 0.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.foxCream;
    context.beginPath();
    context.ellipse(x - 26, y - 14 + bob, 9, 7, 0.5, 0, Math.PI * 2);
    context.fill();
    // Body and head.
    context.fillStyle = PALETTE.fox;
    context.beginPath();
    context.ellipse(x + 30, y - 20 + bob, 30, 16, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(x + 56, y - 32 + bob, 12, 0, Math.PI * 2);
    context.fill();
    // Ears, snout, eye.
    context.beginPath();
    context.moveTo(x + 48, y - 40 + bob);
    context.lineTo(x + 50, y - 52 + bob);
    context.lineTo(x + 56, y - 42 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.foxCream;
    context.beginPath();
    context.moveTo(x + 62, y - 34 + bob);
    context.lineTo(x + 76, y - 28 + bob);
    context.lineTo(x + 62, y - 24 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = '#222';
    context.beginPath();
    context.arc(x + 58, y - 36 + bob, 2.5, 0, Math.PI * 2);
    context.fill();
    // Legs.
    context.strokeStyle = PALETTE.fox;
    context.lineWidth = 5;
    const swing = Math.sin(elapsed * 16) * 8;
    context.beginPath();
    context.moveTo(x + 12, y - 10);
    context.lineTo(x + 12 + swing, y);
    context.moveTo(x + 48, y - 10);
    context.lineTo(x + 48 - swing, y);
    context.stroke();
  }

  function drawKnife(item, state, world) {
    const blade = world.knifeBlade(item);
    const pivotX = item.x;
    // The ceiling mount the rope hangs from.
    context.fillStyle = '#5a4030';
    context.beginPath();
    context.arc(pivotX, 2, 8, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#8a6a3c';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(pivotX, -10);
    context.lineTo(blade.x + 13, blade.y + KNIFE_BLADE / 2);
    context.stroke();
    context.save();
    context.translate(blade.x + 13, blade.y + KNIFE_BLADE / 2);
    context.rotate(blade.angle);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-7, -KNIFE_BLADE / 2 - 16, 14, 18);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-13, -KNIFE_BLADE / 2 + 2);
    context.lineTo(13, -KNIFE_BLADE / 2 + 2);
    context.lineTo(0, KNIFE_BLADE / 2);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawOven(item, elapsed) {
    const x = item.x;
    const y = item.y;
    context.fillStyle = PALETTE.oven;
    context.fillRect(x, y, item.width, item.height);
    context.fillStyle = '#2c2f33';
    context.fillRect(x - 6, y - 8, item.width + 12, 10);
    // Door window with flickering fire.
    const flicker = 0.7 + 0.3 * Math.sin(elapsed * 9 + x);
    context.fillStyle = '#1a1c1e';
    context.fillRect(x + 12, y + 26, item.width - 24, 46);
    context.fillStyle = PALETTE.ovenFire;
    context.globalAlpha = flicker;
    context.beginPath();
    context.moveTo(x + 22, y + 66);
    context.quadraticCurveTo(x + 30, y + 34, x + 46, y + 52);
    context.quadraticCurveTo(x + 62, y + 34, x + 70, y + 66);
    context.closePath();
    context.fill();
    context.globalAlpha = 1;
    // Chimney smoke.
    context.fillStyle = 'rgba(200,200,200,0.5)';
    for (let puff = 0; puff < 3; puff += 1) {
      const t = ((elapsed * 0.5 + puff / 3) % 1);
      ellipse(x + 70 + t * 18, y - 18 - t * 40, 8 + t * 8, 6 + t * 6);
    }
    // Danger sign: a turkey leg on the door.
    context.fillStyle = '#e8e0d0';
    context.fillRect(x + item.width / 2 - 2, y + 84, 4, 14);
    ellipse(x + item.width / 2, y + 84, 9, 6);
  }

  function drawHazard(item, state, world, elapsed) {
    if (item.kind === HAZARD_FENCE) {
      context.fillStyle = '#8a5a24';
      context.fillRect(item.x, item.y, 8, item.height);
      context.fillRect(item.x + item.width - 8, item.y, 8, item.height);
      context.fillRect(item.x - 6, item.y + 12, item.width + 12, 8);
      context.fillRect(item.x - 6, item.y + 40, item.width + 12, 8);
    } else if (item.kind === HAZARD_BALE) {
      context.fillStyle = PALETTE.hay;
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#c9a13b';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width / 4, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width / 8, 0, Math.PI * 2);
      context.stroke();
    } else if (item.kind === HAZARD_FOX) {
      drawFox(item, elapsed);
    } else if (item.kind === HAZARD_MUD) {
      context.fillStyle = PALETTE.mud;
      context.beginPath();
      context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.25)';
      ellipse(item.x + item.width * 0.3, item.y + 4, 8, 3);
      ellipse(item.x + item.width * 0.65, item.y + 8, 6, 2);
    } else if (item.kind === HAZARD_KNIFE) {
      drawKnife(item, state, world);
    } else if (item.kind === HAZARD_OVEN) {
      drawOven(item, elapsed);
    } else if (item.kind === HAZARD_PIN) {
      const angle = elapsed * 6 + item.x * 0.02;
      context.save();
      context.translate(item.x + item.width / 2, item.y + item.height / 2);
      context.rotate(angle);
      context.fillStyle = '#d9b380';
      context.fillRect(-item.width / 2, -11, item.width, 22);
      context.fillStyle = '#8a6a3c';
      context.fillRect(-item.width / 2 - 10, -5, 12, 10);
      context.fillRect(item.width / 2 - 2, -5, 12, 10);
      context.restore();
    }
  }

  function drawPickup(item, elapsed) {
    const bob = Math.sin(elapsed * 3 + item.x * 0.02) * 4;
    const x = item.x + item.width / 2;
    const y = item.y + item.height / 2 + bob;
    if (item.kind === PICKUP_CORN) {
      context.fillStyle = '#3f7a2e';
      context.beginPath();
      context.moveTo(x - 12, y + 12);
      context.lineTo(x - 2, y - 14);
      context.lineTo(x + 4, y + 12);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.corn;
      context.beginPath();
      context.ellipse(x, y, 11, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#d9a62e';
      context.lineWidth = 2;
      for (let row = -1; row <= 1; row += 1) {
        context.beginPath();
        context.moveTo(x - 8, y + row * 8);
        context.lineTo(x + 8, y + row * 8);
        context.stroke();
      }
    } else if (item.kind === PICKUP_PUMPKIN) {
      context.fillStyle = PALETTE.pumpkin;
      context.beginPath();
      context.ellipse(x, y, 18, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#b85a1e';
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(x, y, 9, 15, 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#3f7a2e';
      context.fillRect(x - 2, y - 20, 5, 8);
    } else {
      // Golden feather, glowing.
      context.fillStyle = 'rgba(255,217,76,0.35)';
      context.beginPath();
      context.arc(x, y, 24, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.feather;
      context.beginPath();
      context.ellipse(x, y, 8, 18, 0.5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#d9a62e';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x, y + 16);
      context.lineTo(x + 10, y + 24);
      context.stroke();
    }
  }

  function drawHaystack(item, state) {
    const x = item.x;
    const y = item.y;
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.moveTo(x, y + item.height);
    context.quadraticCurveTo(x + item.width / 2, y - 16, x + item.width, y + item.height);
    context.closePath();
    context.fill();
    context.strokeStyle = '#c9a13b';
    context.lineWidth = 3;
    for (let line = 0; line < 4; line += 1) {
      context.beginPath();
      context.moveTo(x + 16 + line * 22, y + item.height - 8);
      context.lineTo(x + 26 + line * 20, y + 22);
      context.stroke();
    }
    if (state.player.hidden) {
      // Tail feathers poking out of the hay: the turkey is in there.
      for (let index = 0; index < 3; index += 1) {
        context.fillStyle = PALETTE.tail[index + 1];
        context.beginPath();
        context.ellipse(x + item.width / 2 - 16 + index * 16, y + 2, 7, 16, (index - 1) * 0.3, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawHeart(x, y, filled) {
    context.fillStyle = filled ? PALETTE.wattle : 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.moveTo(x, y + 8);
    context.bezierCurveTo(x - 12, y - 4, x - 6, y - 12, x, y - 5);
    context.bezierCurveTo(x + 6, y - 12, x + 12, y - 4, x, y + 8);
    context.fill();
  }

  function drawHud(state, best, muted) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 30, PALETTE.text, 'left', '700');
    text(`DISTANCE ${Math.floor(state.distanceM)} m`, 24, 54, 20, PALETTE.muted, 'left', '600');
    text(`STAGE ${state.stage} — ${STAGE_NAMES[state.stage - 1]}`, FIELD.width / 2, 18, 26, PALETTE.text, 'center', '700');
    text(`${Math.floor(state.distanceM)} / ${1800} m TO THE WOODS`, FIELD.width / 2, 50, 16, PALETTE.muted, 'center', '600');
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(FIELD.width - 36 - life * 34, 30, life < state.lives);
    }
    text(cornLabel(state.corn), FIELD.width - 30, 62, 20, PALETTE.corn, 'right', '700');

    // The farmer meter: how far behind the farmer is, bottom left.
    const meterX = 24;
    const meterY = FIELD.height - 52;
    const meterW = 260;
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(meterX - 6, meterY - 22, meterW + 12, 44);
    text('FARMER', meterX, meterY - 18, 13, PALETTE.text, 'left', '700');
    context.fillStyle = 'rgba(255,255,255,0.25)';
    context.fillRect(meterX, meterY, meterW, 10);
    const gapRatio = state.farmerGap / FARMER.maxGap;
    context.fillStyle = gapRatio < 0.37 ? PALETTE.danger : '#7dd069';
    context.fillRect(meterX, meterY, meterW * gapRatio, 10);
    text('🐔', meterX + meterW - 4, meterY - 14, 16, PALETTE.text, 'center');
    text('👨‍🌾', meterX + 4, meterY - 14, 16, PALETTE.text, 'center');
    if (state.player.dashCooldown > 0) {
      const dashRatio = 1 - state.player.dashCooldown / 2.5;
      context.fillStyle = 'rgba(255,255,255,0.25)';
      context.fillRect(FIELD.width - 190, FIELD.height - 40, 160, 8);
      context.fillStyle = '#8ecae6';
      context.fillRect(FIELD.width - 190, FIELD.height - 40, 160 * dashRatio, 8);
      text('DASH', FIELD.width - 196, FIELD.height - 46, 13, PALETTE.text, 'right', '700');
    } else {
      text('DASH READY — SHIFT', FIELD.width - 30, FIELD.height - 46, 13, '#8ecae6', 'right', '700');
    }
    if (muted) text('MUTED (M)', FIELD.width - 30, FIELD.height - 76, 13, PALETTE.muted, 'right', '600');
  }

  function drawPanel(title, lines, prompt, best) {
    const width = 640;
    const lineHeight = 32;
    const height = 150 + lines.length * lineHeight + 76;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 4;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center', '800');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 124 + index * lineHeight, 21, PALETTE.muted, 'center');
    }
    if (best !== null && best !== undefined) {
      text(bestLabel(best), FIELD.width / 2, y + 124 + lines.length * lineHeight, 21, PALETTE.corn, 'center', '700');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 23, PALETTE.corn, 'center', '700');
  }

  function drawSpotted(state) {
    if (!state.spotted || state.caught || state.escaped) return;
    const pulse = 0.25 + 0.15 * Math.sin(state.elapsed * 8);
    const gradient = context.createRadialGradient(
      FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.35,
      FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.75,
    );
    gradient.addColorStop(0, 'rgba(229,83,75,0)');
    gradient.addColorStop(1, `rgba(229,83,75,${pulse})`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.textBaseline = 'top';
    text('⚠ THE FARMER IS CLOSE! ⚠', FIELD.width / 2, 96, 26, PALETTE.danger, 'center', '800');
  }

  /** Paint one frame: the field, the farmer, the turkey, then the HUD or a panel. */
  function draw(state, screen, best, world, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#2b1a0c';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackground(state);

    for (const hay of state.haystacks) {
      if (hay.active) drawHaystack(hay, state);
    }
    for (const item of state.pickups) {
      if (item.active) drawPickup(item, state.elapsed);
    }
    for (const item of state.hazards) {
      if (item.active) drawHazard(item, state, world, state.elapsed);
    }

    drawFarmer(state, state.elapsed);
    if (!state.player.hidden) drawTurkey(state.player, state.elapsed);

    if (screen === SCREEN_TITLE) {
      drawPanel(
        'GOBBLE ESCAPE!',
        [
          'Thanksgiving is coming — and YOU are the dinner.',
          'Outrun Farmer Gus through the farmyard, the cornfield',
          'and the kitchen. Jump fences, dodge foxes and knives,',
          'grab corn, hide in haystacks, and reach the woods!',
          'Jump: SPACE / ↑ / W / tap    Duck: ↓ / S    Dash: SHIFT',
          'Hide in a haystack: hold ↓ inside one. Pause: P    Sound: M',
        ],
        'Press SPACE or tap to start',
        best,
      );
      return;
    }
    drawHud(state, best, muted);
    drawSpotted(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The farmer waits for no turkey.'], 'Press P to keep running', null);
    } else if (screen === SCREEN_OVER) {
      drawPanel(
        state.caught ? 'CAUGHT!' : 'GAME OVER',
        [
          `Farmer Gus got you at ${Math.floor(state.distanceM)} m.`,
          `Score ${state.score} — ${state.corn} corn, ${state.pumpkins} pumpkins, ${state.dodged} dodges.`,
          'The oven was already warm. Better luck next Thanksgiving!',
        ],
        'Press SPACE or tap to run again',
        best,
      );
    } else if (screen === SCREEN_ESCAPED) {
      drawPanel(
        'ESCAPED! 🦃',
        [
          `You made it ${Math.floor(state.distanceM)} m to the woods!`,
          `Score ${state.score} — ${state.corn} corn, ${state.pumpkins} pumpkins, ${state.dodged} dodges.`,
          'Farmer Gus is still looking under haystacks. Gobble gobble!',
        ],
        'Press SPACE or tap to run again',
        best,
      );
    } else if (state.elapsed < 6 && state.distanceM < 60) {
      context.textBaseline = 'top';
      text('SPACE / TAP to jump — ↓ to duck — SHIFT to dash', FIELD.width / 2, FIELD.height - 96, 20, PALETTE.text, 'center', '600');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
