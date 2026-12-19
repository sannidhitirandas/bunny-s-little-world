import {
  BRIDGE,
  CHECKPOINT,
  EXIT,
  PLATFORMS,
  SWITCH,
  VIEW_H,
  VIEW_W,
  type BunnyAnimation,
  type Enemy,
  type GameState,
} from "./engine";

// Original artwork drawn on an integer pixel grid. No external images or antialiased shapes.
const C = {
  sky: "#dceee6",
  mist: "#eaf2dd",
  cloud: "#fff9e9",
  far: "#b8d5bb",
  leaf: "#8bb594",
  green: "#649978",
  shade: "#477b65",
  dark: "#365e53",
  grass: "#82ad72",
  light: "#b9ce88",
  dirt: "#c9ac85",
  soil: "#ad8d71",
  bark: "#a78e74",
  wood: "#bd9b7b",
  cream: "#fff8e9",
  pink: "#ed9eac",
  rose: "#ca758b",
  yellow: "#ffe194",
  orange: "#e8a776",
  lavender: "#b8a4c8",
  water: "#a2c9c5",
  white: "#fffcf1",
  outline: "#696755",
};

type Ctx = CanvasRenderingContext2D;

function block(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function cloud(c: Ctx, x: number, y: number, s = 1) {
  block(c, x, y, 44 * s, 8 * s, C.cloud);
  block(c, x + 8 * s, y - 6 * s, 28 * s, 8 * s, C.cloud);
  block(c, x + 16 * s, y - 12 * s, 12 * s, 8 * s, C.cloud);
}

function tree(c: Ctx, x: number, y: number, s: number, color = C.green) {
  block(c, x - 5 * s, y - 72 * s, 10 * s, 72 * s, C.bark);
  block(c, x - 2 * s, y - 56 * s, 3 * s, 56 * s, C.wood);
  const tiers = [
    [-21, -112, 42, 15],
    [-32, -99, 64, 22],
    [-40, -80, 80, 24],
    [-33, -57, 66, 14],
  ];
  for (const [dx = 0, dy = 0, w = 0, h = 0] of tiers)
    block(c, x + dx * s, y + dy * s, w * s, h * s, color);
  if (color === C.green || color === C.leaf) {
    for (let i = 0; i < 13; i++) {
      const dx = ((i * 17) % 63) - 31;
      const dy = -93 + ((i * 13) % 39);
      block(c, x + dx * s, y + dy * s, 6 * s, 3 * s, C.leaf);
    }
    block(c, x - 29 * s, y - 57 * s, 58 * s, 5 * s, C.shade);
  }
}

function pine(c: Ctx, x: number, y: number, s: number, color: string) {
  block(c, x - 3 * s, y - 90 * s, 6 * s, 90 * s, C.bark);
  for (let i = 0; i < 5; i++)
    block(c, x - (8 + i * 6) * s, y - (100 - i * 17) * s, (16 + i * 12) * s, 20 * s, color);
}

function flower(c: Ctx, x: number, y: number, pink: boolean, sway = 0) {
  block(c, x, y - 7, 2, 7, C.green);
  block(c, x - 3, y - 4, 3, 2, C.leaf);
  const color = pink ? C.pink : C.cream;
  block(c, x - 3 + sway, y - 11, 7, 3, color);
  block(c, x - 1 + sway, y - 13, 3, 7, color);
  block(c, x + sway, y - 10, 2, 2, C.yellow);
}

function mushroom(c: Ctx, x: number, y: number, s = 1) {
  block(c, x - 2 * s, y - 7 * s, 4 * s, 7 * s, C.cream);
  block(c, x - 8 * s, y - 11 * s, 16 * s, 5 * s, C.rose);
  block(c, x - 5 * s, y - 15 * s, 10 * s, 5 * s, C.pink);
  block(c, x - 4 * s, y - 12 * s, 3 * s, 2 * s, C.cream);
  block(c, x + 3 * s, y - 10 * s, 2 * s, 2 * s, C.cream);
}

function bush(c: Ctx, x: number, y: number, s = 1) {
  block(c, x - 17 * s, y - 10 * s, 34 * s, 10 * s, C.shade);
  block(c, x - 12 * s, y - 17 * s, 24 * s, 11 * s, C.green);
  block(c, x - 5 * s, y - 22 * s, 12 * s, 8 * s, C.green);
  block(c, x - 11 * s, y - 14 * s, 6 * s, 3 * s, C.leaf);
}

export function bunny(
  c: Ctx,
  x: number,
  y: number,
  facing = 1,
  state: BunnyAnimation = "idle",
  frame = 0,
  scale = 1,
) {
  c.save();
  c.translate(Math.round(x + 10 * scale), Math.round(y));
  c.scale(facing * scale, scale);

  const walking = state === "walk";
  const landing = state === "land";
  const jumping = state === "jump";
  const falling = state === "fall";
  const bob = landing ? 2 : walking && frame % 2 === 1 ? 1 : !walking && frame % 4 === 3 ? 1 : 0;
  const bodyY = 8 + bob;
  const bodyH = landing ? 15 : 17;
  const earShift = jumping ? 2 : falling ? -1 : landing ? 3 : 0;

  // Ears keep the same anchor and width in every pose; only their pixel silhouette changes.
  block(c, -6, earShift + bob, 5, 13 - earShift, C.outline);
  block(c, 1, -2 + earShift + bob, 5, 14 - earShift, C.outline);
  block(c, -5, 1 + earShift + bob, 3, 12 - earShift, C.white);
  block(c, 2, -1 + earShift + bob, 3, 13 - earShift, C.white);
  block(c, -4, 3 + earShift + bob, 1, 7, C.pink);
  block(c, 3, 1 + earShift + bob, 1, 8, C.pink);

  block(c, -7, bodyY, 15, bodyH, C.outline);
  block(c, -9, bodyY + 5, 19, landing ? 8 : 10, C.outline);
  block(c, -6, bodyY + 1, 13, bodyH - 2, C.white);
  block(c, -8, bodyY + 6, 17, landing ? 6 : 8, C.white);
  block(c, 4, 14 + bob, 2, 3, C.dark);
  block(c, 7, 18 + bob, 2, 1, C.rose);
  block(c, 1, 19 + bob, 3, 2, C.pink);
  block(c, -10, 20 + bob, 4, 4, C.cream);

  if (jumping) {
    block(c, -5, 22, 6, 3, C.outline);
    block(c, 3, 21, 5, 3, C.outline);
  } else if (falling) {
    block(c, -6, 24, 5, 3, C.outline);
    block(c, 3, 24, 6, 3, C.outline);
  } else if (landing) {
    block(c, -8, 25, 7, 2, C.outline);
    block(c, 3, 25, 8, 2, C.outline);
  } else {
    const stepOffset = walking ? (frame % 4 === 1 ? 2 : frame % 4 === 3 ? -2 : 0) : 0;
    block(c, -5 + stepOffset, 24 + bob, 5, 2, C.outline);
    block(c, 3 - stepOffset, 24 + bob, 6, 2, C.outline);
  }
  c.restore();
}

export function itemArt(c: Ctx, x: number, y: number, kind: string) {
  if (kind === "star") {
    block(c, x - 2, y - 8, 4, 16, C.yellow);
    block(c, x - 8, y - 2, 16, 4, C.yellow);
    block(c, x - 5, y - 5, 10, 10, C.yellow);
    block(c, x - 2, y - 5, 2, 4, C.cream);
  } else if (kind === "carrot") {
    block(c, x - 2, y - 8, 2, 5, C.green);
    block(c, x + 1, y - 10, 2, 6, C.grass);
    block(c, x + 3, y - 8, 3, 2, C.green);
    block(c, x - 4, y - 3, 9, 5, C.orange);
    block(c, x - 3, y + 2, 6, 3, C.orange);
    block(c, x - 2, y + 5, 3, 3, C.orange);
    block(c, x - 4, y - 2, 3, 2, C.yellow);
  } else {
    block(c, x - 7, y - 6, 9, 9, C.yellow);
    block(c, x - 5, y - 4, 5, 5, C.soil);
    block(c, x + 1, y - 2, 11, 3, C.yellow);
    block(c, x + 7, y, 3, 4, C.yellow);
    block(c, x + 11, y, 2, 3, C.yellow);
  }
}

function ground(c: Ctx, x: number, y: number, w: number, h: number, floating = false) {
  block(c, x, y, w, h, C.dirt);
  block(c, x, y, w, 5, C.green);
  block(c, x, y + 5, w, 5, C.grass);
  for (let n = 0; n < w; n += 10) block(c, x + n, y + 8, 5, 3, C.light);
  for (let n = 0; n < w; n += 17) block(c, x + n + 3, y - 3, 2, 4, C.grass);
  for (let n = 0; n < w; n += 22) {
    block(c, x + n + 7, y + 18, 4, 3, C.soil);
    if (h > 30) block(c, x + n + 2, y + 39, 5, 3, C.wood);
  }
  if (floating) {
    block(c, x + 4, y + h, w - 8, 3, C.soil);
    block(c, x + 12, y + h + 3, w - 24, 3, C.bark);
  }
}

function door(c: Ctx, x: number, y: number, open: boolean) {
  block(c, x - 8, y - 17, 51, 69, C.bark);
  block(c, x - 4, y - 21, 43, 8, C.wood);
  block(c, x - 10, y - 23, 55, 5, C.green);
  block(c, x - 5, y - 28, 45, 6, C.grass);
  block(c, x, y, 34, 52, open ? C.dark : C.soil);
  block(c, x + 4, y + 3, 26, 49, open ? C.shade : C.wood);
  if (!open) {
    for (let i = 0; i < 3; i++) block(c, x + 7 + i * 8, y + 3, 2, 46, C.bark);
    block(c, x + 23, y + 27, 4, 4, C.yellow);
  }
  block(c, x + 11, y + 9, 12, 12, open ? C.yellow : C.cream);
  block(c, x + 13, y + 11, 8, 8, open ? C.cream : C.pink);
  bush(c, x - 10, y + 52, 0.6);
  flower(c, x + 43, y + 52, true);
}

function checkpoint(c: Ctx, active: boolean, t: number) {
  const x = CHECKPOINT.x + 5;
  block(c, x, 259, 3, 41, C.bark);
  block(c, x + 3, 260, 18, 11, active ? C.pink : C.cream);
  block(c, x + 3, 271, 12, 3, active ? C.rose : C.soil);
  block(c, x + 7, 264, 4, 4, active ? C.yellow : C.green);
  if (active) {
    const sparkle = Math.floor(t * 3) % 2;
    block(c, x + 22, 258 + sparkle, 3, 3, C.yellow);
    block(c, x - 5, 266 - sparkle, 2, 2, C.cream);
  }
}

function water(c: Ctx, x: number, y: number, w: number, h: number, t: number) {
  block(c, x, y, w, h, C.water);
  block(c, x + 4, y, w - 8, 3, C.sky);
  const phase = Math.floor(t * 3) % 3;
  for (let i = 0; i < Math.floor(w / 22); i++) {
    block(c, x + 7 + i * 22 + phase * 2, y + 10 + (i % 3) * 4, 12, 2, C.sky);
  }
}

function shadow(c: Ctx, g: GameState) {
  const b = g.bunny;
  let floor = Number.POSITIVE_INFINITY;
  const solids = g.bridge ? [...PLATFORMS, BRIDGE] : PLATFORMS;
  for (const p of solids) {
    if (b.x + b.w / 2 >= p.x && b.x + b.w / 2 <= p.x + p.w && p.y >= b.y + b.h - 1)
      floor = Math.min(floor, p.y);
  }
  if (!Number.isFinite(floor)) return;
  const distance = Math.max(0, floor - (b.y + b.h));
  const width = Math.max(8, 22 - Math.floor(distance / 8));
  block(c, b.x + 10 - width / 2, floor + 2, width, 2, C.shade);
}

function critter(c: Ctx, enemy: Enemy, t: number, lavender: boolean) {
  const stride = Math.floor(t * 6) % 2;
  const body = lavender ? C.lavender : C.pink;
  c.save();
  c.translate(Math.round(enemy.x + enemy.w / 2), Math.round(enemy.y));
  c.scale(enemy.vx < 0 ? -1 : 1, 1);
  // Rounded woodland puff with leaf ears, a forward-facing eye, and tiny feet.
  block(c, -7, 3, 14, 12, C.outline);
  block(c, -10, 7, 20, 9, C.outline);
  block(c, -6, 4, 12, 11, body);
  block(c, -9, 8, 18, 7, body);
  block(c, -5, 0, 4, 4, C.green);
  block(c, -2, 1, 4, 3, C.light);
  block(c, -5, 6, 5, 2, C.cream);
  block(c, 4, 7, 2, 3, C.dark);
  block(c, 7, 11, 3, 2, C.rose);
  block(c, 1, 11, 3, 2, C.cream);
  block(c, -7 + stride, 16, 5, 2, C.dark);
  block(c, 3 - stride, 16, 5, 2, C.dark);
  c.restore();
}

export function render(c: Ctx, g: GameState, title = false) {
  c.imageSmoothingEnabled = false;
  block(c, 0, 0, VIEW_W, VIEW_H, !title && g.level === 2 ? "#242044" : C.sky);
  const cam = title ? 0 : g.camera;
  const t = g.time;

  for (let i = 0; i < 7; i++)
    cloud(
      c,
      ((((i * 137 - cam * 0.12 + t * 1.5) % 850) + 850) % 850) - 70,
      32 + (i % 3) * 18,
      0.8 + (i % 2) * 0.4,
    );
  for (let i = -1; i < 17; i++) pine(c, i * 76 - cam * 0.2, 259, 1.7 + (i % 3) * 0.2, C.far);
  block(c, 0, 266, VIEW_W, 94, !title && g.level === 2 ? "#393354" : C.mist);
  for (let i = -1; i < 15; i++)
    tree(c, i * 115 - cam * 0.45, 292, 1.15 + (Math.abs(i) % 3) * 0.3, C.leaf);

  c.save();
  c.translate(-Math.round(cam), 0);
  for (const x of [24, 193, 636, 1030, 1470]) tree(c, x, 300, 1.6);
  for (const x of [112, 455, 1120, 1350]) pine(c, x, 300, 1.25, C.green);

  if (title) {
    ground(c, 0, 300, 640, 60);
    water(c, 395, 309, 160, 30, t);
    ground(c, 432, 280, 82, 18, true);
    bunny(c, 464, 254, 1, "idle", Math.floor(t * 2) % 4, 1.4);
    mushroom(c, 570, 300, 2);
    mushroom(c, 550, 300, 1.2);
    bush(c, 85, 300, 1.5);
    bush(c, 596, 300, 1.6);
    for (let i = 0; i < 20; i++)
      flower(c, 20 + i * 31, 300, i % 3 !== 0, Math.round(Math.sin(t * 1.4 + i) * 0.6));
    itemArt(c, 530, 250 + Math.sin(t) * 3, "star");
    block(c, 475, 284, 6, 3, C.pink);
  } else {
    if (g.level === 1) water(c, 810, 326, 200, 34, t);
    else block(c, 810, 326, 200, 34, "#51466f");
    for (const p of PLATFORMS) ground(c, p.x, p.y, p.w, p.h, p.h < 30);
    for (let i = 0; i < 50; i++) {
      const x = i * 31 + 12;
      if (x > 805 && x < 1015) continue;
      const sway = Math.round(Math.sin(t * 1.5 + i * 0.7) * 0.7);
      if (i % 5 === 0) mushroom(c, x, 300, 1 + (i % 2) * 0.3);
      else if (i % 7 === 0) bush(c, x, 300, 0.8);
      else if (i % 2 === 0) flower(c, x, 300, i % 3 === 0, sway);
    }

    if (g.bridge) {
      block(c, BRIDGE.x, BRIDGE.y, BRIDGE.w, 9, C.wood);
      for (let i = 0; i < 20; i++) block(c, BRIDGE.x + i * 10, BRIDGE.y, 2, 9, C.soil);
      for (const x of [811, 860, 910, 960, 1006]) block(c, x, 282, 3, 24, C.bark);
      block(c, 810, 284, 200, 2, C.wood);
    } else {
      for (const x of [810, 1007]) block(c, x, 282, 3, 24, C.bark);
      c.fillStyle = C.shade;
      c.font = "8px monospace";
      c.textAlign = "center";
      c.fillText("a sleepy bridge...", 910, 340);
    }
    if (g.level === 1) {
      block(c, SWITCH.x - 2, 296, 36, 4, C.soil);
      block(c, SWITCH.x, g.bridge ? 297 : 292, 32, g.bridge ? 3 : 6, g.bridge ? C.light : C.pink);
      block(c, SWITCH.x + 12, 273, 8, 8, g.bridge ? C.light : C.pink);
    } else {
      for (const [index, x] of [405, 726].entries()) {
        const awake = index < g.switchStage;
        block(c, x - 2, 296, 38, 4, "#62527d");
        block(c, x, awake ? 297 : 292, 34, awake ? 3 : 6, awake ? "#a8f0dc" : "#a58ad5");
        block(c, x + 12, 273, 9, 8, awake ? "#d4fff0" : "#bd9bea");
      }
    }
    checkpoint(c, g.checkpoint, t);
    door(c, EXIT.x, EXIT.y, g.key && g.bridge);

    for (const [x, label] of [
      [190, "UP ↑"],
      [705, "STEP ON"],
      [1355, "HOME →"],
    ] as const) {
      block(c, x, 280, 3, 20, C.bark);
      block(c, x - 17, 266, 39, 16, C.wood);
      c.fillStyle = C.dark;
      c.font = "7px monospace";
      c.textAlign = "center";
      c.fillText(label, x + 2, 277);
    }

    for (const i of g.items)
      if (!i.collected) itemArt(c, i.x, i.y + Math.sin(t * 3 + i.x) * 2, i.kind);
    for (const [index, enemy] of g.enemies.entries()) {
      if (!enemy.alive) continue;
      critter(c, enemy, t, index === 1);
    }
    for (const p of g.particles)
      block(
        c,
        p.x,
        p.y,
        2,
        2,
        p.kind === "carrot"
          ? C.orange
          : p.kind === "hurt"
            ? C.rose
            : p.kind === "stomp"
              ? C.pink
              : C.yellow,
      );
    const b = g.bunny;
    shadow(c, g);
    const frame = Math.floor(b.animationTime * (b.animation === "walk" ? 10 : 3)) % 4;
    if (g.invulnerable > 0 && Math.floor(t * 14) % 2 === 0) c.globalAlpha = 0.42;
    bunny(c, b.x, b.y, b.facing, b.animation, frame);
    c.globalAlpha = 1;
  }
  c.restore();

  if (!title && g.level === 2) {
    c.save();
    c.translate(-Math.round(cam), 0);
    const groveMushrooms = [
      [95, 300, 3, "#b58ce8"],
      [330, 254, 2, "#e49acb"],
      [560, 210, 2, "#8fd9d0"],
      [875, 300, 3, "#b58ce8"],
      [1125, 252, 2, "#e49acb"],
      [1390, 300, 3, "#8fd9d0"],
    ] as const;
    for (const [x, y, scale, cap] of groveMushrooms) {
      block(c, x - 3 * scale, y - 18 * scale, 6 * scale, 18 * scale, "#eee2d6");
      block(c, x - 12 * scale, y - 20 * scale, 24 * scale, 7 * scale, cap);
      block(c, x - 8 * scale, y - 25 * scale, 16 * scale, 6 * scale, cap);
      block(c, x - 5 * scale, y - 19 * scale, 4 * scale, 2 * scale, "#fff4c7");
    }
    c.restore();
    c.fillStyle = "rgba(22, 16, 48, 0.22)";
    c.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // Slow square petals and tiny fireflies add life without per-frame allocation or assets.
  for (let i = 0; i < 9; i++) {
    const x = (i * 83 + t * (4 + (i % 3))) % 650;
    const y = 80 + ((i * 37) % 205) + Math.sin(t + i) * 7;
    block(c, x, y, 3, 2, i % 2 ? C.cream : C.pink);
  }
  if (!title) {
    for (let i = 0; i < 6; i++) {
      const x = (i * 107 + 80 - cam * 0.7 + Math.sin(t * 0.8 + i) * 8 + 640) % 640;
      const y = 172 + (i % 3) * 29 + Math.sin(t * 1.3 + i) * 4;
      if (Math.floor(t * 2 + i) % 3 !== 0) block(c, x, y, 2, 2, C.yellow);
    }
  }
}
