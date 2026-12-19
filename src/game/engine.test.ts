import { describe, expect, it } from "vitest";
import {
  BRIDGE,
  CHECKPOINT,
  createGame,
  EXIT,
  FIXED_STEP,
  PLATFORMS,
  START,
  step,
  SWITCH,
} from "./engine";

const idle = { left: false, right: false, jump: false };
const right = { ...idle, right: true };

function advance(g: ReturnType<typeof createGame>, frames: number, input = idle) {
  for (let i = 0; i < frames; i++) step(g, input, FIXED_STEP);
}

describe("Woodland movement and collisions", () => {
  it("moves, jumps, and lands on safe ground", () => {
    const g = createGame();
    step(g, { ...right, jump: true }, FIXED_STEP);
    expect(g.bunny.x).toBeGreaterThan(START.x);
    expect(g.bunny.y).toBeLessThan(START.y);
    expect(g.bunny.animation).toBe("jump");
    advance(g, 90);
    expect(g.bunny.y).toBe(274);
    expect(g.bunny.grounded).toBe(true);
    expect(g.bunny.animation).toBe("idle");
  });

  it("does not allow a held jump or a second midair press to jump again", () => {
    const g = createGame();
    step(g, { ...idle, jump: true }, FIXED_STEP);
    const firstSpeed = g.bunny.vy;
    advance(g, 2, { ...idle, jump: true });
    expect(g.bunny.vy).toBeGreaterThan(firstSpeed);
    step(g, idle, FIXED_STEP);
    const beforePress = g.bunny.vy;
    step(g, { ...idle, jump: true }, FIXED_STEP);
    expect(g.bunny.vy).toBeGreaterThan(beforePress);
  });

  it("allows one short coyote-time jump after leaving a ledge", () => {
    const g = createGame();
    g.bunny.x = 798;
    g.bunny.y = 274;
    step(g, right, FIXED_STEP);
    step(g, { ...idle, jump: true }, FIXED_STEP);
    expect(g.bunny.vy).toBeLessThan(0);
    expect(g.bunny.animation).toBe("jump");
  });

  it("lands on a raised platform instead of tunnelling through it", () => {
    const g = createGame();
    const platform = PLATFORMS[2]!;
    g.bunny.x = platform.x + 20;
    g.bunny.y = platform.y - g.bunny.h - 8;
    g.bunny.vy = 250;
    g.bunny.grounded = false;
    step(g, idle, 1 / 30);
    expect(g.bunny.y).toBe(platform.y - g.bunny.h);
    expect(g.bunny.grounded).toBe(true);
  });

  it("bumps the bunny's head on a platform underside", () => {
    const g = createGame();
    const platform = PLATFORMS[2]!;
    g.bunny.x = platform.x + 20;
    g.bunny.y = platform.y + platform.h + 2;
    g.bunny.vy = -180;
    g.bunny.grounded = false;
    step(g, idle, FIXED_STEP);
    expect(g.bunny.y).toBe(platform.y + platform.h);
    expect(g.bunny.vy).toBeGreaterThanOrEqual(0);
  });

  it("walks across the activated bridge without catching on either seam", () => {
    const g = createGame();
    g.bridge = true;
    g.bunny.x = 780;
    advance(g, 130, right);
    expect(g.bunny.x).toBeGreaterThan(1050);
    expect(g.bunny.y).toBe(274);
    expect(BRIDGE.y).toBe(PLATFORMS[0]!.y);
  });
});

describe("Woodland puzzle and progress", () => {
  it("patrols woodland critters and reverses at their boundaries", () => {
    const g = createGame();
    const enemy = g.enemies[0]!;
    const start = enemy.x;
    advance(g, 30);
    expect(enemy.x).toBeGreaterThan(start);
    enemy.x = enemy.maxX - enemy.w;
    enemy.vx = Math.abs(enemy.vx);
    step(g, idle, FIXED_STEP);
    expect(enemy.vx).toBeLessThan(0);
  });

  it("lets the bunny stomp a critter safely from above", () => {
    const g = createGame();
    const enemy = g.enemies[0]!;
    g.bunny.x = enemy.x;
    g.bunny.y = enemy.y - g.bunny.h - 2;
    g.bunny.vy = 100;
    g.bunny.grounded = false;
    step(g, idle, FIXED_STEP);
    expect(enemy.alive).toBe(false);
    expect(g.health).toBe(3);
    expect(g.bunny.vy).toBeLessThan(0);
  });

  it("damages the bunny on a side collision and grants brief invulnerability", () => {
    const g = createGame();
    const enemy = g.enemies[0]!;
    g.bunny.x = enemy.x;
    g.bunny.y = enemy.y;
    g.bunny.grounded = false;
    g.bunny.vy = 0;
    step(g, idle, FIXED_STEP);
    expect(g.health).toBe(2);
    const health = g.health;
    g.bunny.x = enemy.x;
    g.bunny.y = enemy.y;
    g.bunny.vy = 0;
    step(g, idle, FIXED_STEP);
    expect(g.health).toBe(health);
  });

  it("respawns with full hearts after losing the last heart", () => {
    const g = createGame();
    const enemy = g.enemies[0]!;
    g.health = 1;
    g.bunny.x = enemy.x;
    g.bunny.y = enemy.y;
    g.bunny.grounded = false;
    g.bunny.vy = 0;
    step(g, idle, FIXED_STEP);
    expect(g.health).toBe(3);
    expect(g.bunny.x).toBe(START.x);
  });

  it("collects each treasure only once", () => {
    const g = createGame();
    g.bunny.x = 150;
    advance(g, 2);
    expect(g.carrots).toBe(1);
    g.bunny.x = 515;
    g.bunny.y = 132;
    step(g, idle, FIXED_STEP);
    expect(g.key).toBe(true);
    expect(g.stars).toBe(0);
  });

  it("latches the bridge when the grounded bunny steps on the pressure plate", () => {
    const g = createGame();
    g.bunny.x = SWITCH.x;
    step(g, idle, FIXED_STEP);
    expect(g.bridge).toBe(true);
    g.bunny.x = 800;
    step(g, idle, FIXED_STEP);
    expect(g.bridge).toBe(true);
  });

  it("does not activate the pressure plate from midair", () => {
    const g = createGame();
    g.bunny.x = SWITCH.x;
    g.bunny.y = 240;
    g.bunny.grounded = false;
    step(g, idle, FIXED_STEP);
    expect(g.bridge).toBe(false);
  });

  it("requires both the key and switch to complete the level", () => {
    for (const [key, bridge, won] of [
      [false, false, false],
      [true, false, false],
      [false, true, false],
      [true, true, true],
    ]) {
      const g = createGame();
      g.key = Boolean(key);
      g.bridge = Boolean(bridge);
      g.bunny.x = EXIT.x;
      step(g, idle, FIXED_STEP);
      expect(g.won).toBe(won);
    }
  });

  it("freezes completion and returns no further sounds after winning", () => {
    const g = createGame();
    g.key = true;
    g.bridge = true;
    g.bunny.x = EXIT.x;
    step(g, idle, FIXED_STEP);
    const time = g.time;
    expect(step(g, right, FIXED_STEP)).toEqual([]);
    expect(g.time).toBe(time);
    expect(g.bunny.x).toBe(EXIT.x);
  });
});

describe("Checkpoint and restart", () => {
  it("activates the midpoint waypoint on safe ground", () => {
    const g = createGame();
    g.bunny.x = CHECKPOINT.triggerX;
    step(g, idle, FIXED_STEP);
    expect(g.checkpoint).toBe(true);
  });

  it("respawns at the start before the checkpoint", () => {
    const g = createGame();
    g.bunny.y = 400;
    step(g, idle, FIXED_STEP);
    expect(g.bunny.x).toBe(START.x);
    expect(g.bunny.y).toBe(START.y);
  });

  it("respawns at the checkpoint with treasures and puzzle progress intact", () => {
    const g = createGame();
    g.checkpoint = true;
    g.carrots = 2;
    g.stars = 1;
    g.key = true;
    g.bridge = true;
    g.bunny.y = 400;
    step(g, idle, FIXED_STEP);
    expect(g.bunny.x).toBe(CHECKPOINT.x);
    expect(g.bunny.y).toBe(CHECKPOINT.y);
    expect(g.carrots).toBe(2);
    expect(g.stars).toBe(1);
    expect(g.key).toBe(true);
    expect(g.bridge).toBe(true);
  });

  it("creates a fresh level for a full restart", () => {
    const played = createGame();
    played.checkpoint = true;
    played.bridge = true;
    played.key = true;
    played.items[0]!.collected = true;
    played.stars = 1;
    const fresh = createGame();
    expect(fresh.checkpoint).toBe(false);
    expect(fresh.bridge).toBe(false);
    expect(fresh.key).toBe(false);
    expect(fresh.stars).toBe(0);
    expect(fresh.items.every((item) => !item.collected)).toBe(true);
    expect(fresh.bunny.x).toBe(START.x);
  });
});
