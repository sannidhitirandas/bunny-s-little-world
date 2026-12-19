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
  it("keeps exactly two patrols clear of spawn and puzzle-critical objects", () => {
    const g = createGame();
    expect(g.enemies).toHaveLength(2);
    for (const enemy of g.enemies) {
      for (const x of [START.x, CHECKPOINT.x, SWITCH.x, EXIT.x]) {
        expect(x < enemy.minX - 30 || x > enemy.maxX + 30).toBe(true);
      }
      advance(g, 600);
      expect(enemy.x).toBeGreaterThanOrEqual(enemy.minX);
      expect(enemy.x + enemy.w).toBeLessThanOrEqual(enemy.maxX);
      enemy.x = enemy.minX;
      enemy.vx = -Math.abs(enemy.vx);
      step(g, idle, FIXED_STEP);
      expect(enemy.vx).toBeGreaterThan(0);
    }
  });

  it("detects a fast stomp even when ground resolution would stop the fall", () => {
    const g = createGame();
    const enemy = g.enemies[1]!;
    g.bunny.x = enemy.x;
    g.bunny.y = enemy.y - g.bunny.h - 2;
    g.bunny.vy = 900;
    g.bunny.grounded = false;
    expect(step(g, idle, 1 / 30)).toContain("stomp");
    expect(enemy.alive).toBe(false);
    expect(g.bunny.y + g.bunny.h).toBe(enemy.y);
    expect(g.health).toBe(3);
    expect(g.bunny.animation).toBe("jump");
    expect(g.particles.filter((p) => p.kind === "stomp").length).toBeGreaterThan(1);
    const x = enemy.x;
    advance(g, 20);
    expect(enemy.x).toBe(x);
    expect(g.health).toBe(3);
  });

  it("does not turn a low side collision into a stomp", () => {
    const g = createGame();
    const enemy = g.enemies[0]!;
    g.bunny.x = enemy.x;
    g.bunny.y = enemy.y - g.bunny.h + 6;
    g.bunny.vy = 100;
    g.bunny.grounded = false;
    expect(step(g, idle, FIXED_STEP)).toContain("hurt");
    expect(enemy.alive).toBe(true);
    expect(g.health).toBe(2);
    expect(g.particles.some((p) => p.kind === "hurt")).toBe(true);
  });

  it("cannot use coyote time to replace the stomp bounce with another jump", () => {
    const g = createGame();
    const enemy = g.enemies[0]!;
    g.bunny.x = enemy.x;
    g.bunny.y = enemy.y - g.bunny.h - 2;
    g.bunny.vy = 220;
    g.bunny.grounded = false;
    step(g, idle, FIXED_STEP);
    const bounce = g.bunny.vy;
    expect(step(g, { ...idle, jump: true }, FIXED_STEP)).not.toContain("jump");
    expect(g.bunny.vy).toBeGreaterThan(bounce);
  });

  it("blocks repeat damage until invulnerability ends", () => {
    const g = createGame();
    const enemy = g.enemies[0]!;
    const collide = () => {
      g.bunny.x = enemy.x;
      g.bunny.y = 274;
      g.bunny.vy = 0;
      return step(g, idle, FIXED_STEP);
    };
    expect(collide()).toContain("hurt");
    expect(g.invulnerable).toBeGreaterThan(1);
    for (let frame = 0; frame < 60; frame++) {
      expect(collide()).not.toContain("hurt");
      expect(g.health).toBe(2);
    }
    g.bunny.x = START.x;
    advance(g, 15);
    expect(g.invulnerable).toBe(0);
    expect(collide()).toContain("hurt");
    expect(g.health).toBe(1);
  });

  it("restores hearts at the checkpoint after lethal damage without losing progress", () => {
    const g = createGame();
    g.checkpoint = true;
    g.key = true;
    g.bridge = true;
    g.stars = 2;
    g.carrots = 3;
    g.items[0]!.collected = true;
    g.enemies[0]!.alive = false;
    g.health = 1;
    const enemy = g.enemies[1]!;
    g.bunny.x = enemy.x;
    g.bunny.y = 274;
    expect(step(g, idle, FIXED_STEP)).toEqual(expect.arrayContaining(["hurt", "fall"]));
    expect(g.health).toBe(3);
    expect(g.bunny.x).toBe(CHECKPOINT.x);
    expect(g.bunny.y).toBe(CHECKPOINT.y);
    expect(g.invulnerable).toBeGreaterThan(0);
    expect(g.key && g.bridge && g.items[0]!.collected).toBe(true);
    expect(g.stars).toBe(2);
    expect(g.carrots).toBe(3);
    expect(g.enemies[0]!.alive).toBe(false);
    const fresh = createGame();
    expect(fresh.health).toBe(3);
    expect(fresh.invulnerable).toBe(0);
    expect(fresh.enemies.every((e) => e.alive)).toBe(true);
  });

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
    g.bunny.vy = 220;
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

describe("Enchanted Mushroom Grove level", () => {
  it("starts with fresh collectibles, hearts, enemies, and two ordered runestones", () => {
    const grove = createGame(2);
    expect(grove.level).toBe(2);
    expect(grove.switchStage).toBe(0);
    expect(grove.health).toBe(3);
    expect(grove.items.every((item) => !item.collected)).toBe(true);
    expect(grove.enemies.every((enemy) => enemy.alive)).toBe(true);
    expect(grove.bridge).toBe(false);
  });

  it("requires the first runestone before the second and opens the grove bridge only after both", () => {
    const grove = createGame(2);
    grove.enemies.forEach((enemy) => {
      enemy.alive = false;
    });
    grove.bunny.x = 726;
    step(grove, idle, FIXED_STEP);
    expect(grove.switchStage).toBe(0);
    expect(grove.bridge).toBe(false);
    grove.bunny.x = 405;
    step(grove, idle, FIXED_STEP);
    expect(grove.switchStage).toBe(1);
    expect(grove.bridge).toBe(false);
    grove.bunny.x = 726;
    step(grove, idle, FIXED_STEP);
    expect(grove.switchStage).toBe(2);
    expect(grove.bridge).toBe(true);
  });

  it("requires the grove key as well as both runestones to finish Level 2", () => {
    const grove = createGame(2);
    grove.enemies.forEach((enemy) => {
      enemy.alive = false;
    });
    grove.switchStage = 2;
    grove.bridge = true;
    grove.bunny.x = EXIT.x;
    step(grove, idle, FIXED_STEP);
    expect(grove.won).toBe(false);
    grove.key = true;
    step(grove, idle, FIXED_STEP);
    expect(grove.won).toBe(true);
  });

  it("keeps Level 1 puzzle behavior independent from Level 2 runestone state", () => {
    const forest = createGame(1);
    expect(forest.level).toBe(1);
    expect(forest.switchStage).toBe(0);
    forest.bunny.x = SWITCH.x;
    step(forest, idle, FIXED_STEP);
    expect(forest.bridge).toBe(true);
    expect(forest.switchStage).toBe(0);
    const freshGrove = createGame(2);
    expect(freshGrove.bridge).toBe(false);
    expect(freshGrove.switchStage).toBe(0);
  });
});
