export const VIEW_W = 640;
export const VIEW_H = 360;
export const WORLD_W = 1500;
export type Rect = { x: number; y: number; w: number; h: number };
export type Item = { x: number; y: number; kind: 'star' | 'carrot' | 'key'; collected: boolean };
export type Input = { left: boolean; right: boolean; jump: boolean };
export type GameState = {
  bunny: Rect & { vx: number; vy: number; grounded: boolean; facing: number };
  items: Item[]; bridge: boolean; won: boolean; camera: number; time: number;
  jumpHeld: boolean; stars: number; carrots: number; key: boolean;
  message: string; messageUntil: number;
  particles: { x: number; y: number; life: number; kind: string }[];
};
export const PLATFORMS: Rect[] = [
  { x: 0, y: 300, w: 810, h: 60 },
  { x: 1010, y: 300, w: 490, h: 60 },
  { x: 240, y: 254, w: 110, h: 16 },
  { x: 355, y: 210, w: 115, h: 16 },
  { x: 480, y: 168, w: 120, h: 16 },
  { x: 1100, y: 252, w: 100, h: 16 },
  { x: 1230, y: 210, w: 110, h: 16 },
];
export const BRIDGE: Rect = { x: 810, y: 290, w: 200, h: 12 };
export const SWITCH: Rect = { x: 726, y: 294, w: 32, h: 6 };
export const EXIT: Rect = { x: 1390, y: 248, w: 34, h: 52 };
export function createGame(): GameState {
  return {
    bunny: { x: 66, y: 274, w: 20, h: 26, vx: 0, vy: 0, grounded: true, facing: 1 },
    items: [
      { x: 302, y: 230, kind: 'star', collected: false },
      { x: 580, y: 145, kind: 'star', collected: false },
      { x: 1270, y: 187, kind: 'star', collected: false },
      { x: 160, y: 280, kind: 'carrot', collected: false },
      { x: 410, y: 189, kind: 'carrot', collected: false },
      { x: 660, y: 280, kind: 'carrot', collected: false },
      { x: 1060, y: 280, kind: 'carrot', collected: false },
      { x: 1160, y: 230, kind: 'carrot', collected: false },
      { x: 525, y: 145, kind: 'key', collected: false },
    ],
    bridge: false, won: false, camera: 0, time: 0, jumpHeld: false,
    stars: 0, carrots: 0, key: false, message: 'A little hop is all it takes. Follow the forest path!', messageUntil: 5,
    particles: [],
  };
}
export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
export function step(g: GameState, input: Input, dt: number): string[] {
  if (g.won) return [];
  dt = Math.min(dt, 1 / 30);
  g.time += dt;
  const sounds: string[] = [];
  const b = g.bunny;
  const tell = (message: string) => { g.message = message; g.messageUntil = g.time + 4; };
  b.vx = (Number(input.right) - Number(input.left)) * 135;
  if (b.vx) b.facing = Math.sign(b.vx);
  if (input.jump && !g.jumpHeld && b.grounded) {
    b.vy = -310; b.grounded = false; sounds.push('jump');
  }
  g.jumpHeld = input.jump;
  const solids = g.bridge ? [...PLATFORMS, BRIDGE] : PLATFORMS;
  b.x = Math.max(0, Math.min(WORLD_W - b.w, b.x + b.vx * dt));
  for (const p of solids) {
    if (overlaps(b, p)) b.x = b.vx > 0 ? p.x - b.w : b.vx < 0 ? p.x + p.w : b.x;
  }
  const oldBottom = b.y + b.h;
  b.vy += 850 * dt;
  b.y += b.vy * dt;
  b.grounded = false;
  for (const p of solids) {
    if (overlaps(b, p)) {
      if (b.vy >= 0 && oldBottom <= p.y + 2) { b.y = p.y - b.h; b.vy = 0; b.grounded = true; }
      else if (b.vy < 0) { b.y = p.y + p.h; b.vy = 0; }
    }
  }
  if (b.y > 390) {
    b.x = 680; b.y = 274; b.vy = 0;
    tell('Oops, a little tumble! Your treasures are safe.'); sounds.push('fall');
  }
  for (const item of g.items) {
    if (!item.collected && overlaps(b, { x: item.x - 8, y: item.y - 9, w: 16, h: 18 })) {
      item.collected = true; sounds.push(item.kind);
      if (item.kind === 'star') g.stars++;
      if (item.kind === 'carrot') g.carrots++;
      if (item.kind === 'key') { g.key = true; tell('You found the woodland key! Now find the pink switch.'); }
      for (let n = 0; n < 7; n++) g.particles.push({ x: item.x + (n - 3) * 3, y: item.y, life: .7 + n * .04, kind: item.kind });
    }
  }
  if (!g.bridge && b.grounded && overlaps(b, { ...SWITCH, y: SWITCH.y - 4, h: 10 })) {
    g.bridge = true; sounds.push('switch'); tell('The bridge is awake! Your way through is open.');
  }
  if (overlaps(b, EXIT)) {
    if (g.key && g.bridge) { g.won = true; sounds.push('win'); }
    else tell(g.key ? 'Wake up the bridge with the pink switch first.' : 'This door needs the woodland key. Look up in the treetops!');
  }
  g.camera = Math.max(0, Math.min(WORLD_W - VIEW_W, b.x - VIEW_W * .35));
  for (const p of g.particles) { p.life -= dt; p.y -= 25 * dt; }
  g.particles = g.particles.filter(p => p.life > 0);
  return sounds;
}