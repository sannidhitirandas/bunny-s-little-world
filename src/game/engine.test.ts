import { describe, expect, it } from 'vitest';
import { createGame, step, SWITCH, EXIT } from './engine';
const idle = { left: false, right: false, jump: false };
describe('Woodland game rules', () => {
  it('moves, jumps, and lands on safe ground', () => {
    const g = createGame();
    step(g, { ...idle, right: true, jump: true }, 1/60);
    expect(g.bunny.x).toBeGreaterThan(66);
    expect(g.bunny.y).toBeLessThan(274);
    for(let i=0;i<90;i++)step(g,idle,1/60);
    expect(g.bunny.y).toBe(274);
    expect(g.bunny.grounded).toBe(true);
  });
  it('does not allow midair jumps', () => {
    const g=createGame();step(g,{...idle,jump:true},1/60);step(g,idle,1/60);
    const speed=g.bunny.vy;step(g,{...idle,jump:true},1/60);
    expect(g.bunny.vy).toBeGreaterThan(speed);
  });
  it('collects each treasure only once', () => {
    const g=createGame();g.bunny.x=150;step(g,idle,1/60);step(g,idle,1/60);
    expect(g.carrots).toBe(1);
    g.bunny.x=515;g.bunny.y=132;step(g,idle,1/60);
    expect(g.key).toBe(true);
  });
  it('latches the bridge when the bunny steps on the pressure plate', () => {
    const g=createGame();g.bunny.x=SWITCH.x;step(g,idle,1/60);
    expect(g.bridge).toBe(true);
    g.bunny.x=800;step(g,idle,1/60);expect(g.bridge).toBe(true);
  });
  it('requires both the key and switch to complete the level', () => {
    for(const [key,bridge,won] of [[false,false,false],[true,false,false],[false,true,false],[true,true,true]]) {
      const g=createGame();g.key=Boolean(key);g.bridge=Boolean(bridge);g.bunny.x=EXIT.x;
      step(g,idle,1/60);expect(g.won).toBe(won);
    }
  });
  it('rescues a fallen bunny without removing collected treasures', () => {
    const g=createGame();g.carrots=2;g.key=true;g.bunny.y=400;
    step(g,idle,1/60);expect(g.bunny.x).toBe(680);expect(g.carrots).toBe(2);expect(g.key).toBe(true);
  });
  it('allows walking across the activated bridge', () => {
    const g=createGame();g.bridge=true;g.bunny.x=780;
    for(let i=0;i<130;i++)step(g,{...idle,right:true},1/60);
    expect(g.bunny.x).toBeGreaterThan(1050);expect(g.bunny.y).toBeLessThan(300);
  });
});