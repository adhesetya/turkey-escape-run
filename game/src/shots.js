// The screenshot scenes behind ?shot=title|play|kitchen|end. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by a simple
// autopilot (jump the obstacles it can see, slide under the flying knives, dash
// when the farmer gets close), so the frame is what a real game looks like and
// the same seed always gives the same frame. The end scene's pilot is clumsy on
// purpose, so the farmer catches the turkey, as a hurried player is caught.
import { FIELD, GOAL_DISTANCE, STEP } from './config.js';
import { EVENT_OVER, KIND_CLEAVER, KIND_KNIFE, KIND_MUD } from './world.js';
import { SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = 1 / 60;
const TITLE_SECONDS = 6;

/** How far ahead, in px, the pilot starts its jump, scaled by the run speed:
 *  timed so the turkey is at its jump's peak as the obstacle's centre passes
 *  under it (the lookahead shrinks by half the obstacle's width). */
function jumpLookahead(speed, width) {
  return speed * 0.35 - width / 2;
}

/** The autopilot: jump the jumpable, slide under the knives, dash when the
 *  farmer is breathing down the turkey's neck. `skill` 1 is a good run. */
function autopilot(state, skill) {
  const player = state.player;
  const speed = state.speed;
  let nearest = null;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active) continue;
    if (item.x + item.width < player.x) continue;
    if (nearest === null || item.x < nearest.x) nearest = item;
  }
  let jump = false;
  let duck = false;
  let dash = false;
  if (nearest !== null) {
    const dist = nearest.x - (player.x + player.width);
    const look = skill >= 1 ? jumpLookahead(speed, nearest.width) : 70;
    if (nearest.kind === KIND_KNIFE) {
      if (skill >= 1 && dist < 200 && player.onGround) duck = true;
    } else if (nearest.kind === KIND_MUD) {
      if (dist < look && player.onGround) jump = true;
    } else if (nearest.kind === KIND_CLEAVER) {
      if (nearest.state === 0 && dist < look && player.onGround) jump = true;
    } else if (dist < look && player.onGround) {
      jump = true;
    }
  }
  if (skill >= 1 && state.farmerGap < 130 && player.dashCooldown <= 0) dash = true;
  return { jump, duck, dash };
}

/** Run the world forward for `seconds` (or until it ends), steered by the pilot. */
function playForward(world, seconds, skill) {
  const limit = Math.floor(seconds / SAMPLE);
  for (let index = 0; index < limit; index += 1) {
    const pilot = autopilot(world.state, skill);
    const events = world.step(SAMPLE, pilot.jump, pilot.duck, pilot.dash, false);
    if (events & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (title, play, kitchen or end; any other name
 * is title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play' || name === 'kitchen') {
    const target = name === 'kitchen' ? 800 : 120;
    const limit = name === 'kitchen' ? 300 : 60;
    const steps = Math.floor(limit / SAMPLE);
    for (let index = 0; index < steps; index += 1) {
      if (world.state.distance >= target) break;
      const pilot = autopilot(world.state, 1);
      const events = world.step(SAMPLE, pilot.jump, pilot.duck, pilot.dash, false);
      if (events & EVENT_OVER) break;
    }
    const over = world.state.over;
    return { screen: over === 'escaped' ? SCREEN_ESCAPED : over === 'caught' ? SCREEN_CAUGHT : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    playForward(world, 600, 0);
    const over = world.state.over;
    return { screen: over === 'escaped' ? SCREEN_ESCAPED : SCREEN_CAUGHT, best: world.state.score };
  }
  for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) {
    world.step(STEP, false, false, false, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}

void FIELD;
void GOAL_DISTANCE;
