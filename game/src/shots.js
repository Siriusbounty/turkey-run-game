// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (jump the low hazards in time, slide under the swinging
// knives, duck into a haystack when the farmer is close), so the frame is what
// a real game looks like and the same seed always gives the same frame.
import { FIELD, PLAYER, STEP } from './config.js';
import {
  EVENT_OVER, HAZARD_FOX, HAZARD_KNIFE, HAZARD_MUD, HAZARD_PIN,
} from './world.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 18;
const KITCHEN_SECONDS = 150;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** The autopilot's lookahead, in seconds: far for a good run, near for a doomed one. */
const HORIZON_PLAY = 0.45;
const HORIZON_END = 0.05;

/**
 * Decide one step's input for the world: jump the low hazard that is about to
 * arrive, slide under a swinging knife, and hide when the farmer is close and
 * a haystack is at hand.
 */
function autopilot(world, horizon) {
  const state = world.state;
  const player = state.player;
  const input = { jump: false, duck: false, dash: false };
  const playerRight = player.x + player.width;
  const speed = state.speed;

  // Hide: the farmer is close and a haystack is right here.
  if (state.farmerGap < 90) {
    for (const hay of state.haystacks) {
      if (hay.active && hay.x < playerRight + 30 && hay.x + hay.width > player.x - 10) {
        input.duck = true;
        return input;
      }
    }
  }

  // The nearest hazard that can still reach the turkey.
  let nearest = null;
  let nearestDistance = Infinity;
  for (const item of state.hazards) {
    if (!item.active) continue;
    const closing = speed + item.extra;
    const distance = item.x - playerRight;
    if (distance < -item.width) continue;
    const time = distance / Math.max(1, closing);
    if (time < nearestDistance) {
      nearestDistance = time;
      nearest = item;
    }
  }
  if (nearest === null) return input;

  if (nearest.kind === HAZARD_KNIFE) {
    const blade = world.knifeBlade(nearest);
    const bladeNear = blade.x > player.x - 60 && blade.x < playerRight + 120;
    if (bladeNear && nearestDistance < horizon + 0.35) input.duck = true;
    return input;
  }
  if (nearest.kind === HAZARD_MUD) {
    // Mud only slows: jump it when it is close, else run on.
    if (player.grounded && nearestDistance < Math.min(0.22, horizon)) input.jump = true;
    return input;
  }
  // Low hazards (fence, bale, fox, oven, rolling pin): jump in time. A short
  // horizon means the pilot reacts too late, as a hurried player does.
  const jumpWindow = nearest.kind === HAZARD_FOX || nearest.kind === HAZARD_PIN ? 0.3 : 0.26;
  if (player.grounded && nearestDistance < Math.min(jumpWindow, horizon) && nearestDistance > 0) input.jump = true;
  return input;
}

/**
 * Set `world` to the named scene (start, play, kitchen or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { jump: false, duck: false, dash: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'kitchen') {
    // Run until the kitchen stage, then a little further in, with the good pilot.
    for (let index = 0; index < KITCHEN_SECONDS / STEP; index += 1) {
      const input = autopilot(world, HORIZON_PLAY);
      const events = world.step(STEP, input, false);
      if (events & EVENT_OVER) break;
      if (world.state.stage === 3 && world.state.distanceM > 1250) break;
    }
    const over = world.state.lives === 0 || world.state.caught;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  for (let index = 0; index < limit / STEP; index += 1) {
    const input = autopilot(world, horizon);
    if (world.step(STEP, input, false) & EVENT_OVER) break;
  }
  const over = world.state.caught || world.state.lives === 0;
  if (name === 'end' && !over && !world.state.escaped) {
    // The short-sighted pilot survived: force the end screen by running it
    // blind until the farmer catches up.
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, { jump: false, duck: false, dash: false }, false) & EVENT_OVER) break;
    }
  }
  if (world.state.escaped) return { screen: SCREEN_ESCAPED, best: world.state.score };
  if (world.state.caught || world.state.lives === 0) return { screen: SCREEN_OVER, best: world.state.score };
  return { screen: SCREEN_PLAY, best: world.state.score };
}

// Referenced so the import list stays honest about what the pilot reads.
void FIELD;
void PLAYER;
