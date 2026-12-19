export const VIEW_W = 640;
export const VIEW_H = 360;
export const WORLD_W = 1500;
export const FIXED_STEP = 1 / 60;

export type Rect = { x: number; y: number; w: number; h: number };
export type Item = { x: number; y: number; kind: "star" | "carrot" | "key"; collected: boolean };
export type Enemy = {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  minX: number;
  maxX: number;
  alive: boolean;
};
export type Input = { left: boolean; right: boolean; jump: boolean };
export type BunnyAnimation = "idle" | "walk" | "jump" | "fall" | "land";

export type GameState = {
  level: 1 | 2;
  switchStage: number;
  bunny: Rect & {
    vx: number;
    vy: number;
    grounded: boolean;
    facing: number;
    animation: BunnyAnimation;
    animationTime: number;
    landingTime: number;
  };
  items: Item[];
  enemies: Enemy[];
  health: number;
  invulnerable: number;
  bridge: boolean;
  checkpoint: boolean;
  won: boolean;
  camera: number;
  time: number;
  jumpHeld: boolean;
  jumpBuffer: number;
  coyoteTime: number;
  stars: number;
  carrots: number;
  key: boolean;
  message: string;
  messageUntil: number;
  particles: { x: number; y: number; life: number; kind: string }[];
};

export const START = { x: 66, y: 274 };
export const CHECKPOINT = { x: 676, y: 274, triggerX: 640 };
export const PLATFORMS: Rect[] = [
  { x: 0, y: 300, w: 810, h: 60 },
  { x: 1010, y: 300, w: 490, h: 60 },
  { x: 240, y: 254, w: 110, h: 16 },
  { x: 355, y: 210, w: 115, h: 16 },
  { x: 480, y: 168, w: 120, h: 16 },
  { x: 1100, y: 252, w: 100, h: 16 },
  { x: 1230, y: 210, w: 110, h: 16 },
];
// The bridge meets both ground platforms at y=300, avoiding a blocking side seam.
export const BRIDGE: Rect = { x: 810, y: 300, w: 200, h: 12 };
export const SWITCH: Rect = { x: 726, y: 294, w: 32, h: 6 };
export const EXIT: Rect = { x: 1390, y: 248, w: 34, h: 52 };

export function createGame(level: 1 | 2 = 1): GameState {
  return {
    level,
    switchStage: 0,
    bunny: {
      x: START.x,
      y: START.y,
      w: 20,
      h: 26,
      vx: 0,
      vy: 0,
      grounded: true,
      facing: 1,
      animation: "idle",
      animationTime: 0,
      landingTime: 0,
    },
    items:
      level === 1
        ? [
            { x: 302, y: 230, kind: "star", collected: false },
            { x: 580, y: 145, kind: "star", collected: false },
            { x: 1270, y: 187, kind: "star", collected: false },
            { x: 160, y: 280, kind: "carrot", collected: false },
            { x: 410, y: 189, kind: "carrot", collected: false },
            { x: 660, y: 280, kind: "carrot", collected: false },
            { x: 1060, y: 280, kind: "carrot", collected: false },
            { x: 1160, y: 230, kind: "carrot", collected: false },
            { x: 525, y: 145, kind: "key", collected: false },
          ]
        : [
            { x: 300, y: 230, kind: "star", collected: false },
            { x: 575, y: 145, kind: "star", collected: false },
            { x: 1270, y: 187, kind: "star", collected: false },
            { x: 165, y: 280, kind: "carrot", collected: false },
            { x: 420, y: 189, kind: "carrot", collected: false },
            { x: 660, y: 280, kind: "carrot", collected: false },
            { x: 1060, y: 280, kind: "carrot", collected: false },
            { x: 1160, y: 230, kind: "carrot", collected: false },
            { x: 525, y: 145, kind: "key", collected: false },
          ],
    enemies: [
      { x: 390, y: 282, w: 22, h: 18, vx: 38, minX: 365, maxX: 455, alive: true },
      { x: 1120, y: 282, w: 22, h: 18, vx: -42, minX: 1080, maxX: 1205, alive: true },
    ],
    health: 3,
    invulnerable: 0,
    bridge: false,
    checkpoint: false,
    won: false,
    camera: 0,
    time: 0,
    jumpHeld: false,
    jumpBuffer: 0,
    coyoteTime: 0.1,
    stars: 0,
    carrots: 0,
    key: false,
    message:
      level === 1
        ? "A little hop is all it takes. Follow the forest path!"
        : "Welcome to the Mushroom Grove! Find the glowing key and wake both runestones in order.",
    messageUntil: 5,
    particles: [],
  };
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function updateAnimation(g: GameState, dt: number) {
  const b = g.bunny;
  let next: BunnyAnimation;
  if (b.grounded) {
    if (b.landingTime > 0) next = "land";
    else if (Math.abs(b.vx) > 1) next = "walk";
    else next = "idle";
  } else {
    next = b.vy < 0 ? "jump" : "fall";
  }
  b.animationTime = b.animation === next ? b.animationTime + dt : 0;
  b.animation = next;
}

function respawn(g: GameState) {
  const b = g.bunny;
  const point = g.checkpoint ? CHECKPOINT : START;
  b.x = point.x;
  b.y = point.y;
  b.vx = 0;
  b.vy = 0;
  b.grounded = true;
  b.landingTime = 0.14;
  b.animation = "land";
  g.health = 3;
  g.invulnerable = 1.1;
  b.animationTime = 0;
  g.jumpBuffer = 0;
  g.coyoteTime = 0.1;
  g.message = g.checkpoint
    ? "Back at the little waypoint. Your treasures are safe!"
    : "Oops, a little tumble! Your treasures are safe.";
  g.messageUntil = g.time + 4;
}

export function step(g: GameState, input: Input, dt: number): string[] {
  if (g.won) return [];
  dt = Math.max(0, Math.min(dt, 1 / 30));
  g.time += dt;
  g.invulnerable = Math.max(0, g.invulnerable - dt);
  for (const enemy of g.enemies) {
    if (!enemy.alive) continue;
    enemy.x += enemy.vx * dt;
    if (enemy.x <= enemy.minX) {
      enemy.x = enemy.minX;
      enemy.vx = Math.abs(enemy.vx);
    } else if (enemy.x + enemy.w >= enemy.maxX) {
      enemy.x = enemy.maxX - enemy.w;
      enemy.vx = -Math.abs(enemy.vx);
    }
  }
  const sounds: string[] = [];
  const b = g.bunny;
  const tell = (message: string) => {
    g.message = message;
    g.messageUntil = g.time + 4;
  };

  b.landingTime = Math.max(0, b.landingTime - dt);
  if (b.grounded) g.coyoteTime = 0.1;
  else g.coyoteTime = Math.max(0, g.coyoteTime - dt);
  if (input.jump && !g.jumpHeld) g.jumpBuffer = 0.12;
  else g.jumpBuffer = Math.max(0, g.jumpBuffer - dt);
  g.jumpHeld = input.jump;

  const direction = Number(input.right) - Number(input.left);
  b.vx = direction * 135;
  if (direction) b.facing = Math.sign(direction);
  if (g.jumpBuffer > 0 && g.coyoteTime > 0) {
    b.vy = -310;
    b.grounded = false;
    b.landingTime = 0;
    g.jumpBuffer = 0;
    g.coyoteTime = 0;
    sounds.push("jump");
  }

  const solids = g.bridge ? [...PLATFORMS, BRIDGE] : PLATFORMS;
  const oldX = b.x;
  b.x = Math.max(0, Math.min(WORLD_W - b.w, b.x + b.vx * dt));
  for (const p of solids) {
    if (!overlaps(b, p)) continue;
    if (b.vx > 0 && oldX + b.w <= p.x + 1) {
      b.x = p.x - b.w;
      b.vx = 0;
    } else if (b.vx < 0 && oldX >= p.x + p.w - 1) {
      b.x = p.x + p.w;
      b.vx = 0;
    }
  }

  const wasGrounded = b.grounded;
  const oldY = b.y;
  const oldBottom = oldY + b.h;
  b.vy += 850 * dt;
  const impactSpeed = b.vy;
  b.y += b.vy * dt;
  // Keep the swept foot position before ground resolution can cancel a fast fall.
  const fallingBottom = b.y + b.h;
  b.grounded = false;
  for (const p of solids) {
    if (!overlaps(b, p)) continue;
    if (b.vy >= 0 && oldBottom <= p.y + 1) {
      b.y = p.y - b.h;
      b.vy = 0;
      b.grounded = true;
      if (!wasGrounded && impactSpeed > 70) b.landingTime = 0.11;
    } else if (b.vy < 0 && oldY >= p.y + p.h - 1) {
      b.y = p.y + p.h;
      b.vy = 0;
    }
  }

  if (b.y > 390) {
    respawn(g);
    sounds.push("fall");
  }

  for (const enemy of g.enemies) {
    if (!enemy.alive) continue;
    const stomp =
      impactSpeed > 0 &&
      oldBottom <= enemy.y + 1 &&
      fallingBottom >= enemy.y &&
      b.x < enemy.x + enemy.w &&
      b.x + b.w > enemy.x;
    if (!stomp && !overlaps(b, enemy)) continue;
    if (stomp) {
      enemy.alive = false;
      b.y = enemy.y - b.h;
      b.vy = -190;
      b.grounded = false;
      b.landingTime = 0;
      g.coyoteTime = 0;
      g.jumpBuffer = 0;
      sounds.push("stomp");
      for (let n = 0; n < 7; n++) {
        g.particles.push({
          x: enemy.x + enemy.w / 2 + (n - 3) * 4,
          y: enemy.y - (n % 3) * 3,
          life: 0.4 + n * 0.03,
          kind: "stomp",
        });
      }
      tell("Boing! A perfect little hop!");
    } else if (g.invulnerable <= 0) {
      g.health = Math.max(0, g.health - 1);
      g.invulnerable = 1.15;
      b.vx = b.x + b.w / 2 < enemy.x + enemy.w / 2 ? -125 : 125;
      b.vy = -145;
      b.grounded = false;
      b.landingTime = 0;
      g.coyoteTime = 0;
      g.jumpBuffer = 0;
      sounds.push("hurt");
      for (let n = 0; n < 5; n++) {
        g.particles.push({
          x: b.x + b.w / 2 + (n - 2) * 4,
          y: b.y + 10 - (n % 2) * 4,
          life: 0.3 + n * 0.04,
          kind: "hurt",
        });
      }
      tell(
        g.health > 0
          ? "Ouch! Watch out for the woodland critters."
          : "Let's try that again from your waypoint!",
      );
      if (g.health === 0) {
        respawn(g);
        sounds.push("fall");
      }
    }
  }

  if (!g.checkpoint && b.grounded && b.x >= CHECKPOINT.triggerX) {
    g.checkpoint = true;
    tell("Waypoint found! A tumble will bring you back here.");
    sounds.push("checkpoint");
  }

  for (const item of g.items) {
    if (!item.collected && overlaps(b, { x: item.x - 8, y: item.y - 9, w: 16, h: 18 })) {
      item.collected = true;
      sounds.push(item.kind);
      if (item.kind === "star") g.stars++;
      if (item.kind === "carrot") g.carrots++;
      if (item.kind === "key") {
        g.key = true;
        tell("You found the woodland key! Now find the pink switch.");
      }
      for (let n = 0; n < 7; n++) {
        g.particles.push({
          x: item.x + (n - 3) * 3,
          y: item.y,
          life: 0.7 + n * 0.04,
          kind: item.kind,
        });
      }
    }
  }

  if (g.level === 1) {
    if (!g.bridge && b.grounded && overlaps(b, { ...SWITCH, y: SWITCH.y - 4, h: 10 })) {
      g.bridge = true;
      sounds.push("switch");
      tell("The bridge is awake! Your way through is open.");
    }
  } else {
    const groveSwitches = [
      { x: 405, y: 294, w: 34, h: 10 },
      { x: 726, y: 294, w: 32, h: 10 },
    ];
    const target = groveSwitches[g.switchStage];
    if (target && b.grounded && overlaps(b, target)) {
      g.switchStage += 1;
      sounds.push("switch");
      tell(
        g.switchStage === 1
          ? "First runestone awakened! Find the second one further along."
          : "Both runestones are glowing! The grove gate is open.",
      );
      if (g.switchStage === 2) g.bridge = true;
    } else if (
      target &&
      b.grounded &&
      groveSwitches.some((plate, index) => index > g.switchStage && overlaps(b, plate))
    ) {
      tell("This runestone is asleep. Awaken the earlier one first!");
    }
  }
  if (overlaps(b, EXIT)) {
    if (g.key && g.bridge) {
      g.won = true;
      sounds.push("win");
    } else {
      tell(
        g.key
          ? g.level === 1
            ? "Wake up the bridge with the pink switch first."
            : "Wake both runestones in order to open the grove gate."
          : g.level === 1
            ? "This door needs the woodland key. Look up in the treetops!"
            : "The grove gate needs its glowing key. Look among the mushrooms!",
      );
    }
  }

  g.camera = Math.max(0, Math.min(WORLD_W - VIEW_W, b.x - VIEW_W * 0.35));
  for (const p of g.particles) {
    p.life -= dt;
    p.y -= 25 * dt;
  }
  g.particles = g.particles.filter((p) => p.life > 0);
  updateAnimation(g, dt);
  return sounds;
}
