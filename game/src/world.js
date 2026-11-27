// The game's rules and state, with no drawing and no browser in it: the turkey,
// the farmer chasing it, the pool of obstacles and pickups, spawning, physics,
// collisions, score, lives and stages. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import { FARMER, FIELD, GOAL_DISTANCE, LIVES, OBSTACLES, PICKUPS, PLAYER, PX_PER_METRE, SPAWN, STAGES } from './config.js';
import { pick } from './random.js';

export const KIND_HAY = 0;
export const KIND_FENCE = 1;
export const KIND_PUMPKIN = 2;
export const KIND_MUD = 3;
export const KIND_KNIFE = 4;
export const KIND_OVEN = 5;
export const KIND_CLEAVER = 6;
export const KIND_CORN = 10;
export const KIND_FEATHER = 11;
export const KIND_PIE = 12;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_FEATHER = 4;
export const EVENT_PIE = 8;
export const EVENT_DASH = 16;
export const EVENT_STAGE = 32;
export const EVENT_FARMER = 64;
export const EVENT_OVER = 128;

export const POOL_OBSTACLES = 24;
export const POOL_PICKUPS = 32;

/** Which obstacles each stage throws at the turkey. */
const STAGE_OBSTACLES = [
  [KIND_HAY, KIND_FENCE, KIND_PUMPKIN, KIND_MUD],
  [KIND_HAY, KIND_FENCE, KIND_PUMPKIN, KIND_MUD, KIND_KNIFE, KIND_OVEN],
  [KIND_HAY, KIND_FENCE, KIND_PUMPKIN, KIND_MUD, KIND_KNIFE, KIND_OVEN, KIND_CLEAVER],
];

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    x: PLAYER.x,
    y: FIELD.groundY - PLAYER.height,
    vy: 0,
    width: PLAYER.width,
    height: PLAYER.height,
    onGround: true,
    ducking: false,
    dashTime: 0,
    dashCooldown: 0,
    invulnerable: 0,
    runPhase: 0,
    inMud: false,
  };
  const obstacles = [];
  for (let index = 0; index < POOL_OBSTACLES; index += 1) {
    obstacles.push({ active: false, kind: KIND_HAY, x: 0, y: 0, width: 0, height: 0, speed: 0, state: 0, timer: 0, scored: false });
  }
  const pickups = [];
  for (let index = 0; index < POOL_PICKUPS; index += 1) {
    pickups.push({ active: false, kind: KIND_CORN, x: 0, y: 0, width: 0, height: 0, bob: 0 });
  }
  const state = {
    player,
    obstacles,
    pickups,
    farmerGap: FARMER.startGap,
    score: 0,
    pickupScore: 0,
    lives: LIVES,
    distance: 0,
    elapsed: 0,
    stage: 0,
    stageBanner: 0,
    speed: STAGES[0].speed,
    spawnTimer: 1.1,
    pieTimer: 22,
    scroll: 0,
    over: null,
    best: 0,
  };

  function reset() {
    player.y = FIELD.groundY - PLAYER.height;
    player.vy = 0;
    player.width = PLAYER.width;
    player.height = PLAYER.height;
    player.onGround = true;
    player.ducking = false;
    player.dashTime = 0;
    player.dashCooldown = 0;
    player.invulnerable = 0;
    player.runPhase = 0;
    player.inMud = false;
    for (const item of obstacles) item.active = false;
    for (const item of pickups) item.active = false;
    state.farmerGap = FARMER.startGap;
    state.score = 0;
    state.pickupScore = 0;
    state.lives = LIVES;
    state.distance = 0;
    state.elapsed = 0;
    state.stage = 0;
    state.stageBanner = 0;
    state.speed = STAGES[0].speed;
    state.spawnTimer = 1.1;
    state.pieTimer = 22;
    state.scroll = 0;
    state.over = null;
  }

  function freeObstacle() {
    for (let index = 0; index < obstacles.length; index += 1) if (!obstacles[index].active) return obstacles[index];
    return null;
  }

  function freePickup() {
    for (let index = 0; index < pickups.length; index += 1) if (!pickups[index].active) return pickups[index];
    return null;
  }

  /** The rightmost active obstacle's x, or -Infinity when the field is clear. */
  function rightmostObstacleX() {
    let x = -Infinity;
    for (const item of obstacles) if (item.active && item.x > x) x = item.x;
    return x;
  }

  function spawnObstacle(kind) {
    const item = freeObstacle();
    if (item === null) return null;
    const spec = [
      OBSTACLES.hay, OBSTACLES.fence, OBSTACLES.pumpkin, OBSTACLES.mud,
      OBSTACLES.knife, OBSTACLES.oven, OBSTACLES.cleaver,
    ][kind];
    item.active = true;
    item.kind = kind;
    item.width = spec.width;
    item.height = spec.height;
    item.x = FIELD.width + 80;
    item.speed = 0;
    item.state = 0;
    item.timer = 0;
    item.scored = false;
    if (kind === KIND_MUD) {
      item.y = FIELD.groundY - spec.height;
    } else if (kind === KIND_KNIFE) {
      item.y = FIELD.groundY - OBSTACLES.knife.heightAboveGround;
    } else if (kind === KIND_CLEAVER) {
      item.y = -spec.height - 20;
      item.state = 1; // 1 = telegraphing above, 0 = falling/stuck
      item.timer = 0.7;
    } else {
      item.y = FIELD.groundY - spec.height;
    }
    return item;
  }

  function spawnPickup(kind, x, y) {
    const item = freePickup();
    if (item === null) return;
    const spec = kind === KIND_CORN ? PICKUPS.corn : kind === KIND_FEATHER ? PICKUPS.feather : PICKUPS.pie;
    item.active = true;
    item.kind = kind;
    item.width = spec.size;
    item.height = spec.size;
    item.x = x;
    item.y = y;
    item.bob = random() * Math.PI * 2;
  }

  /** A little trail of corn, sometimes arcing over the obstacle just spawned. */
  function spawnCornTrail(obstacle) {
    const count = 3;
    const baseY = FIELD.groundY - 46;
    const high = obstacle !== null && (obstacle.kind === KIND_HAY || obstacle.kind === KIND_FENCE || obstacle.kind === KIND_OVEN);
    for (let index = 0; index < count; index += 1) {
      const x = (obstacle === null ? FIELD.width + 120 : obstacle.x + obstacle.width / 2) + (index - 1) * 56;
      const y = high && index === 1 ? baseY - 96 : baseY;
      spawnPickup(KIND_CORN, x, y);
    }
  }

  function stageOf(distance) {
    if (distance >= STAGES[2].from) return 2;
    if (distance >= STAGES[1].from) return 1;
    return 0;
  }

  function loseLife(events, reason) {
    state.lives -= 1;
    player.invulnerable = PLAYER.invulnerable;
    if (state.lives <= 0) {
      state.over = 'caught';
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  /**
   * One fixed step. `jump` is true on the frame the jump key goes down (the
   * caller edge-detects it), `duck` while the duck key is held, `dash` on the
   * frame the dash key goes down. With `harmless` set (the title screen's
   * backdrop) things scroll but nothing touches the player and nothing scores.
   */
  function step(dt, jump, duck, dash, harmless) {
    let events = 0;
    if (state.over !== null) return events;
    state.elapsed += dt;

    const stage = stageOf(state.distance);
    if (stage !== state.stage) {
      state.stage = stage;
      state.stageBanner = 2.2;
      events |= EVENT_STAGE;
    }
    state.stageBanner = Math.max(0, state.stageBanner - dt);

    // The turkey's run speed: the stage's base, faster while dashing, slower in mud.
    let speed = STAGES[state.stage].speed;
    if (player.dashTime > 0) speed *= PLAYER.dashMultiplier;
    if (player.inMud) speed *= OBSTACLES.mud.slowFactor;
    state.speed = speed;

    // Jump, duck and dash.
    if (jump && player.onGround) {
      player.vy = PLAYER.jumpVel;
      player.onGround = false;
      player.ducking = false;
    }
    const wantDuck = duck && player.onGround;
    player.ducking = wantDuck;
    player.height = wantDuck ? PLAYER.duckHeight : PLAYER.height;
    if (player.onGround) player.y = FIELD.groundY - player.height;
    if (dash && player.dashCooldown <= 0 && player.dashTime <= 0) {
      player.dashTime = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      state.farmerGap = Math.min(340, state.farmerGap + FARMER.dashGain);
      events |= EVENT_DASH;
    }
    player.dashTime = Math.max(0, player.dashTime - dt);
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);

    // Gravity and the ground.
    if (!player.onGround) {
      player.vy += PLAYER.gravity * dt;
      player.y += player.vy * dt;
      if (player.y + player.height >= FIELD.groundY) {
        player.y = FIELD.groundY - player.height;
        player.vy = 0;
        player.onGround = true;
      }
    }
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.runPhase += dt * (player.onGround ? speed / 34 : 0);

    // Distance and score: one point per metre run, plus pickups.
    const metres = (speed * dt) / PX_PER_METRE;
    state.distance += metres;
    state.scroll += speed * dt;

    // The farmer closes in; mud lets him gain faster.
    state.farmerGap -= FARMER.drift * dt;
    if (player.inMud) state.farmerGap -= FARMER.mudGain * dt;
    if (state.farmerGap <= 0) {
      state.farmerGap = FARMER.resetGap;
      events |= EVENT_FARMER;
      events = loseLife(events, 'farmer');
      if (state.over !== null) return events;
    }

    // Reached the woods: escaped.
    if (state.distance >= GOAL_DISTANCE) {
      state.over = 'escaped';
      return events | EVENT_OVER;
    }

    // Spawning: an obstacle, and often a trail of corn with it.
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      state.spawnTimer = SPAWN.interval[state.stage] + random() * SPAWN.jitter;
      if (rightmostObstacleX() < FIELD.width - SPAWN.minGap) {
        const kind = pick(random, STAGE_OBSTACLES[state.stage]);
        const obstacle = spawnObstacle(kind);
        if (obstacle !== null && random() < 0.55) spawnCornTrail(obstacle);
        else if (random() < 0.12) spawnCornTrail(null);
      }
    }
    // A golden feather sometimes, floating high over the path.
    if (random() < dt * 0.09) {
      spawnPickup(KIND_FEATHER, FIELD.width + 80, FIELD.groundY - 150 - random() * 60);
    }
    // A pie slice, rarely, for a life back.
    state.pieTimer -= dt;
    if (state.pieTimer <= 0) {
      state.pieTimer = 20 + random() * 12;
      if (state.lives < LIVES) spawnPickup(KIND_PIE, FIELD.width + 80, FIELD.groundY - 60);
    }

    // Move and collide with the obstacles.
    player.inMud = false;
    for (let index = 0; index < obstacles.length; index += 1) {
      const item = obstacles[index];
      if (!item.active) continue;
      item.x -= speed * dt;
      if (item.kind === KIND_PUMPKIN) item.x -= OBSTACLES.pumpkin.rollSpeed * dt;
      if (item.kind === KIND_CLEAVER) {
        if (item.state === 1) {
          item.timer -= dt;
          if (item.timer <= 0) {
            item.state = 0;
            item.y = -item.height;
          }
        } else if (item.y + item.height < FIELD.groundY) {
          item.y += 1500 * dt;
          if (item.y + item.height >= FIELD.groundY) item.y = FIELD.groundY - item.height;
        } else {
          item.timer += dt;
          if (item.timer > 1.4) item.active = false;
        }
      }
      if (item.x + item.width < -40) {
        item.active = false;
        continue;
      }
      if (harmless) continue;
      if (item.kind === KIND_MUD) {
        if (player.onGround && player.x + player.width > item.x + 6 && player.x < item.x + item.width - 6) {
          player.inMud = true;
        }
        continue;
      }
      if (item.kind === KIND_CLEAVER && item.state === 1) continue; // telegraphing: no hit yet
      if (player.invulnerable === 0 && overlaps(item, player)) {
        item.active = false;
        events = loseLife(events, 'obstacle');
        if (state.over !== null) return events;
      }
    }

    // Move and collect the pickups.
    for (let index = 0; index < pickups.length; index += 1) {
      const item = pickups[index];
      if (!item.active) continue;
      item.x -= speed * dt;
      item.bob += dt * 4;
      if (item.x + item.width < -40) {
        item.active = false;
        continue;
      }
      if (harmless) continue;
      if (overlaps(item, player)) {
        item.active = false;
        if (item.kind === KIND_CORN) {
          state.pickupScore = (state.pickupScore || 0) + PICKUPS.corn.points;
          state.farmerGap = Math.min(340, state.farmerGap + FARMER.cornGain);
          events |= EVENT_CORN;
        } else if (item.kind === KIND_FEATHER) {
          state.pickupScore = (state.pickupScore || 0) + PICKUPS.feather.points;
          state.farmerGap = Math.min(340, state.farmerGap + FARMER.featherGain);
          events |= EVENT_FEATHER;
        } else {
          state.pickupScore = (state.pickupScore || 0) + PICKUPS.pie.points;
          state.lives = Math.min(LIVES, state.lives + 1);
          events |= EVENT_PIE;
        }
      }
    }
    state.score = Math.floor(state.distance) + (state.pickupScore || 0);
    return events;
  }

  reset();
  return { state, reset, step };
}
