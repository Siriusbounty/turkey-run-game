// The game's rules and state, with no drawing and no browser in it: the turkey's
// run, jump, slide, dash and hide; the farmer closing in behind; hazards,
// pickups and haystacks; three stages from the farmyard to the kitchen; score,
// lives and escape. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.
import {
  FARMER, FIELD, LIVES, PLAYER, POOL_SIZE, PX_PER_METRE, RUN, SCORE,
  SPAWN, STAGE_COUNT, STAGE_LENGTH_M,
} from './config.js';

export const HAZARD_FENCE = 0;
export const HAZARD_BALE = 1;
export const HAZARD_FOX = 2;
export const HAZARD_MUD = 3;
export const HAZARD_KNIFE = 4;
export const HAZARD_OVEN = 5;
export const HAZARD_PIN = 6;

export const PICKUP_CORN = 0;
export const PICKUP_PUMPKIN = 1;
export const PICKUP_FEATHER = 2;

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_OVER = 4;
export const EVENT_STAGE = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_SPOTTED = 32;
export const EVENT_HIDE = 64;

export const KNIFE_ROPE = 520;
export const KNIFE_BLADE = 64;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function stageOf(distanceM) {
  return Math.min(STAGE_COUNT, 1 + Math.floor(distanceM / STAGE_LENGTH_M));
}

export function createWorld(random) {
  const player = {
    x: PLAYER.x, y: FIELD.groundY - PLAYER.height, width: PLAYER.width,
    height: PLAYER.height, vy: 0, grounded: true, sliding: false,
    hidden: false, hideTimer: 0, invulnerable: 0, dashTimer: 0, dashCooldown: 0,
    slowTimer: 0, runPhase: 0,
  };
  const hazards = [];
  const pickups = [];
  const haystacks = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    hazards.push({ active: false, kind: HAZARD_FENCE, x: 0, y: 0, width: 0, height: 0, extra: 0, phase: 0, passed: false, applied: false });
    pickups.push({ active: false, kind: PICKUP_CORN, x: 0, y: 0, width: 0, height: 0 });
  }
  for (let index = 0; index < 8; index += 1) {
    haystacks.push({ active: false, x: 0, y: 0, width: 0, height: 0 });
  }
  const state = {
    player, hazards, pickups, haystacks,
    score: 0, lives: LIVES, stage: 1, distanceM: 0, scroll: 0,
    elapsed: 0, corn: 0, pumpkins: 0, dodged: 0,
    farmerGap: FARMER.startGap, caught: false, escaped: false,
    hazardTimer: 1.2, cornTimer: 1.4, hayTimer: 6, clusterCount: 0,
    spotted: false, speed: RUN.baseSpeed,
  };

  function reset() {
    player.x = PLAYER.x;
    player.y = FIELD.groundY - PLAYER.height;
    player.vy = 0;
    player.grounded = true;
    player.sliding = false;
    player.hidden = false;
    player.hideTimer = 0;
    player.invulnerable = 0;
    player.dashTimer = 0;
    player.dashCooldown = 0;
    player.slowTimer = 0;
    player.runPhase = 0;
    for (const item of hazards) item.active = false;
    for (const item of pickups) item.active = false;
    for (const item of haystacks) item.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.stage = 1;
    state.distanceM = 0;
    state.scroll = 0;
    state.elapsed = 0;
    state.corn = 0;
    state.pumpkins = 0;
    state.dodged = 0;
    state.farmerGap = FARMER.startGap;
    state.caught = false;
    state.escaped = false;
    state.hazardTimer = 1.2;
    state.cornTimer = 1.4;
    state.hayTimer = 6;
    state.clusterCount = 0;
    state.spotted = false;
    state.speed = RUN.baseSpeed;
  }

  function freeHazard() {
    for (let index = 0; index < hazards.length; index += 1) {
      if (!hazards[index].active) return hazards[index];
    }
    return null;
  }

  function freePickup() {
    for (let index = 0; index < pickups.length; index += 1) {
      if (!pickups[index].active) return pickups[index];
    }
    return null;
  }

  function freeHaystack() {
    for (let index = 0; index < haystacks.length; index += 1) {
      if (!haystacks[index].active) return haystacks[index];
    }
    return null;
  }

  function hazardInterval() {
    const interval = SPAWN.baseInterval + SPAWN.intervalPerStage * (state.stage - 1);
    return Math.max(SPAWN.minInterval, interval);
  }

  function pickHazardKind() {
    const roll = random();
    if (state.stage === 1) {
      if (roll < 0.34) return HAZARD_FENCE;
      if (roll < 0.62) return HAZARD_BALE;
      if (roll < 0.84) return HAZARD_MUD;
      return HAZARD_FOX;
    }
    if (state.stage === 2) {
      if (roll < 0.24) return HAZARD_FENCE;
      if (roll < 0.44) return HAZARD_BALE;
      if (roll < 0.58) return HAZARD_MUD;
      if (roll < 0.8) return HAZARD_FOX;
      return HAZARD_KNIFE;
    }
    if (roll < 0.22) return HAZARD_OVEN;
    if (roll < 0.42) return HAZARD_PIN;
    if (roll < 0.62) return HAZARD_KNIFE;
    if (roll < 0.8) return HAZARD_FOX;
    if (roll < 0.92) return HAZARD_FENCE;
    return HAZARD_BALE;
  }

  function spawnHazard() {
    const item = freeHazard();
    if (item === null) return;
    const kind = pickHazardKind();
    item.active = true;
    item.kind = kind;
    item.x = FIELD.width + 40;
    item.passed = false;
    item.applied = false;
    item.phase = random() * Math.PI * 2;
    item.extra = 0;
    if (kind === HAZARD_FENCE) { item.width = 46; item.height = 72; }
    else if (kind === HAZARD_BALE) { item.width = 74; item.height = 58; }
    else if (kind === HAZARD_FOX) { item.width = 66; item.height = 42; item.extra = 130; }
    else if (kind === HAZARD_MUD) { item.width = 96; item.height = 14; }
    else if (kind === HAZARD_KNIFE) { item.width = 30; item.height = KNIFE_BLADE; }
    else if (kind === HAZARD_OVEN) { item.width = 92; item.height = 112; }
    else { item.width = 58; item.height = 30; item.extra = 170; }
    item.y = kind === HAZARD_KNIFE ? 0 : FIELD.groundY - item.height;
  }

  function spawnPickupCluster() {
    state.clusterCount += 1;
    const feather = state.clusterCount % SPAWN.featherEvery === 0;
    const kind = feather ? PICKUP_FEATHER : (random() < 0.22 ? PICKUP_PUMPKIN : PICKUP_CORN);
    const count = kind === PICKUP_CORN ? 3 + Math.floor(random() * 3) : 1;
    const arc = random() < 0.5;
    const startX = FIELD.width + 60 + random() * 120;
    for (let index = 0; index < count; index += 1) {
      const item = freePickup();
      if (item === null) return;
      item.active = true;
      item.kind = kind;
      item.width = kind === PICKUP_CORN ? 30 : 40;
      item.height = item.width;
      item.x = startX + index * 52;
      const lift = arc ? Math.sin((index / Math.max(1, count - 1)) * Math.PI) * 130 : 0;
      item.y = FIELD.groundY - 46 - lift - (kind === PICKUP_PUMPKIN ? 10 : 0);
    }
  }

  function spawnHaystack() {
    const item = freeHaystack();
    if (item === null) return;
    item.active = true;
    item.width = 110;
    item.height = 84;
    item.x = FIELD.width + 40;
    item.y = FIELD.groundY - item.height;
  }

  /** The swinging knife's blade box, from its pivot at the top of the screen. */
  function knifeBlade(item) {
    const angle = Math.sin(state.elapsed * 2.1 + item.phase) * 0.5;
    const cx = item.x + Math.sin(angle) * KNIFE_ROPE;
    const cy = Math.cos(angle) * KNIFE_ROPE;
    return { x: cx - 13, y: cy - KNIFE_BLADE / 2, width: 26, height: KNIFE_BLADE, angle };
  }

  function playerBox() {
    return {
      x: player.x + 4, y: player.y, width: player.width - 8,
      height: player.sliding ? PLAYER.slideHeight : PLAYER.height,
    };
  }

  /**
   * One fixed step. `input` is { jump (edge), duck (held), dash (edge) }.
   * With `harmless` set (the title screen's backdrop) things scroll but nothing
   * touches the player and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;

    const speed = Math.min(
      RUN.maxSpeed,
      RUN.baseSpeed + RUN.speedPerStage * (state.stage - 1) + RUN.speedPerMetre * state.distanceM,
    ) + (player.dashTimer > 0 ? RUN.dashBoost : 0);
    const effectiveSpeed = player.slowTimer > 0 ? speed * 0.8 : speed;
    state.speed = effectiveSpeed;

    // Jump, dash, slide, hide.
    if (input.jump && player.grounded && !player.hidden) {
      player.vy = -PLAYER.jumpSpeed;
      player.grounded = false;
      player.sliding = false;
    }
    if (input.dash && player.dashCooldown <= 0 && !player.hidden) {
      player.dashTimer = RUN.dashSeconds;
      player.dashCooldown = RUN.dashCooldown;
      if (!harmless) state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + FARMER.dashGain);
    }
    if (player.dashTimer > 0) player.dashTimer -= dt;
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.slowTimer > 0) player.slowTimer -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;

    player.sliding = input.duck && player.grounded && !player.hidden;

    // Hiding: duck inside a haystack and the farmer runs straight past.
    if (player.hidden) {
      player.hideTimer -= dt;
      if (!harmless) state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + (FARMER.hideGain / 2.2) * dt);
      if (player.hideTimer <= 0 || !input.duck) player.hidden = false;
    } else if (input.duck && player.grounded && !harmless) {
      for (const hay of haystacks) {
        if (hay.active && overlaps(playerBox(), hay)) {
          player.hidden = true;
          player.hideTimer = 2.2;
          player.sliding = false;
          events |= EVENT_HIDE;
          break;
        }
      }
    }

    // Vertical physics.
    if (!player.grounded) {
      player.vy += PLAYER.gravity * dt;
      player.y += player.vy * dt;
      if (player.y >= FIELD.groundY - PLAYER.height) {
        player.y = FIELD.groundY - PLAYER.height;
        player.vy = 0;
        player.grounded = true;
      }
    }
    player.runPhase += effectiveSpeed * dt * 0.045;

    // The world scrolls; the turkey stays put on screen.
    state.scroll += effectiveSpeed * dt;
    const distanceM = state.scroll / PX_PER_METRE;
    if (!harmless) {
      const gained = Math.floor(distanceM) - Math.floor(state.distanceM);
      if (gained > 0) state.score += gained * SCORE.perMetre;
    }
    state.distanceM = distanceM;
    const stage = stageOf(distanceM);
    if (!harmless && stage !== state.stage) {
      state.stage = stage;
      state.score += SCORE.stageClear;
      events |= EVENT_STAGE;
    } else {
      state.stage = stage;
    }

    // The farmer: clean running opens the gap again; stumbles close it.
    if (!harmless && !state.caught && !state.escaped) {
      state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + FARMER.regenPerSecond * dt);
      if (state.farmerGap <= FARMER.spottedGap && !state.spotted) {
        state.spotted = true;
        events |= EVENT_SPOTTED;
      } else if (state.farmerGap > FARMER.spottedGap + 40) {
        state.spotted = false;
      }
    }

    // Spawning.
    state.hazardTimer -= dt;
    if (state.hazardTimer <= 0) {
      spawnHazard();
      state.hazardTimer += hazardInterval() * (0.85 + random() * 0.4);
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnPickupCluster();
      state.cornTimer += SPAWN.cornInterval + random() * SPAWN.cornJitter;
    }
    state.hayTimer -= dt;
    if (state.hayTimer <= 0) {
      spawnHaystack();
      state.hayTimer += SPAWN.hayInterval + random() * SPAWN.hayJitter;
    }

    // Hazards scroll left and collide.
    const box = playerBox();
    for (let index = 0; index < hazards.length; index += 1) {
      const item = hazards[index];
      if (!item.active) continue;
      item.x -= (effectiveSpeed + item.extra) * dt;
      if (item.x + item.width < -80) {
        item.active = false;
        continue;
      }
      if (!item.passed && item.x + item.width < player.x) {
        item.passed = true;
        if (!harmless && !player.hidden) {
          state.score += SCORE.dodge;
          state.dodged += 1;
          state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + 2);
        }
      }
      if (harmless || player.hidden || player.invulnerable > 0) continue;
      if (item.kind === HAZARD_MUD) {
        if (!item.applied && overlaps(box, item)) {
          item.applied = true;
          player.slowTimer = 0.8;
          state.farmerGap = Math.max(0, state.farmerGap - FARMER.mudLoss);
        }
        continue;
      }
      const hitBox = item.kind === HAZARD_KNIFE ? knifeBlade(item) : item;
      if (overlaps(box, hitBox)) {
        item.active = false;
        state.lives -= 1;
        player.invulnerable = PLAYER.invulnerable;
        state.farmerGap = Math.max(0, state.farmerGap - FARMER.stumbleLoss);
        events |= EVENT_HIT;
        if (state.lives <= 0) {
          state.caught = true;
          events |= EVENT_OVER;
          break;
        }
      }
    }

    // Pickups.
    for (let index = 0; index < pickups.length; index += 1) {
      const item = pickups[index];
      if (!item.active) continue;
      item.x -= effectiveSpeed * dt;
      if (item.x + item.width < -80) {
        item.active = false;
        continue;
      }
      if (harmless || player.hidden) continue;
      if (overlaps(box, item)) {
        item.active = false;
        if (item.kind === PICKUP_CORN) {
          state.score += SCORE.corn;
          state.corn += 1;
          state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + FARMER.cornGain);
        } else if (item.kind === PICKUP_PUMPKIN) {
          state.score += SCORE.pumpkin;
          state.pumpkins += 1;
        } else {
          state.score += SCORE.feather;
          player.invulnerable = Math.max(player.invulnerable, 2.5);
        }
        events |= EVENT_PICKUP;
      }
    }

    // Haystacks scroll left.
    for (let index = 0; index < haystacks.length; index += 1) {
      const item = haystacks[index];
      if (!item.active) continue;
      item.x -= effectiveSpeed * dt;
      if (item.x + item.width < -120) item.active = false;
    }

    // Caught by the farmer, or escaped to the woods.
    if (!harmless && !state.caught && !state.escaped) {
      if (state.farmerGap <= 0) {
        state.caught = true;
        events |= EVENT_OVER;
      } else if (state.distanceM >= STAGE_LENGTH_M * STAGE_COUNT) {
        state.escaped = true;
        state.score += SCORE.escape;
        events |= EVENT_ESCAPED | EVENT_OVER;
      }
    }

    return events;
  }

  reset();
  return { state, reset, step, knifeBlade };
}
