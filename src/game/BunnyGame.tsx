import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, Check, ChevronRight, Heart, HelpCircle, KeyRound, Leaf, Maximize, Pause, Play, RotateCcw, Sparkles, Star, Volume2, VolumeX, X } from 'lucide-react';
import { createGame, step, VIEW_H, VIEW_W, type Input } from './engine';
import { render } from './art';

type Screen = 'title' | 'playing' | 'paused' | 'complete' | 'soon';
const emptyInput = (): Input => ({ left: false, right: false, jump: false });
function BunnyMark({ large = false }: { large?: boolean }) {
  return <svg className={large ? 'bunny-mark large' : 'bunny-mark'} viewBox="0 0 32 32" shapeRendering="crispEdges" aria-hidden="true"><path className="bunny-body" d="M8 2h5v13H8zm11 0h5v13h-5zM6 13h20v14H6zM4 17h24v8H4z"/><path className="bunny-pink" d="M10 4h2v9h-2zm11 0h2v9h-2zM7 22h5v2H7zm13 0h5v2h-5z"/><path className="bunny-face" d="M10 18h2v3h-2zm10 0h2v3h-2zm-5 4h2v2h-2z"/></svg>;
}
function CarrotIcon() {
  return <svg viewBox="0 0 20 24" className="carrot-icon" shapeRendering="crispEdges" aria-hidden="true"><path className="carrot-leaf" d="M8 1h3v7H8zm4 2h3v5h-3zm-7 1h3v3H5z"/><path className="carrot-body" d="M4 8h12v5H4zm2 5h8v4H6zm2 4h4v4H8zm1 4h2v2H9z"/></svg>;
}
function ControlsHelp() {
  return <div className="controls-help"><span><kbd>←</kbd><kbd>→</kbd> <span>or</span> <kbd>A</kbd><kbd>D</kbd> <b>Move</b></span><span><kbd>SPACE</kbd> <span>or</span> <kbd>↑</kbd><kbd>W</kbd> <b>Jump</b></span><span><kbd>ESC</kbd> <b>Pause</b></span></div>;
}
export function BunnyGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef(createGame());
  const inputRef = useRef<Input>(emptyInput());
  const screenRef = useRef<Screen>('title');
  const tutorialRef = useRef(false);
  const muteRef = useRef(false);
  const audioRef = useRef<AudioContext | null>(null);
  const [screen, setScreen] = useState<Screen>('title');
  const [tutorial, setTutorial] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState(false);
  const [hud, setHud] = useState({ stars: 0, carrots: 0, key: false, bridge: false, message: '', time: 0 });
  const zoomRef = useRef({ scale: 1, x: 0, y: 0 });
  const changeScreen = useCallback((value: Screen) => {
    screenRef.current = value; inputRef.current = emptyInput(); setScreen(value);
  }, []);
  const sound = useCallback((kind: string) => {
    if (muteRef.current) return;
    try {
      const a = audioRef.current;
      if (!a || a.state !== 'running') return;
      const notes: Record<string, number[]> = { jump: [380, 560], star: [660, 880, 1100], carrot: [520, 690], key: [660, 830, 990], switch: [330, 440, 550, 660], win: [523, 659, 784, 1047, 784, 1047], fall: [300, 240] };
      (notes[kind] ?? [440]).forEach((frequency, i) => {
        const o = a.createOscillator(); const v = a.createGain();
        o.type = 'sine'; o.frequency.value = frequency;
        const start = a.currentTime + i * .085;
        v.gain.setValueAtTime(0, start); v.gain.linearRampToValueAtTime(.055, start + .01); v.gain.exponentialRampToValueAtTime(.001, start + .16);
        o.connect(v); v.connect(a.destination); o.start(start); o.stop(start + .18);
      });
    } catch { /* Sound is optional on browsers without Web Audio. */ }
  }, []);
  const unlockAudio = () => {
    try { if (!audioRef.current) audioRef.current = new AudioContext(); void audioRef.current.resume(); } catch { /* Graceful silent fallback. */ }
  };
  const fitView = useCallback(() => {
    zoomRef.current = { scale: 1, x: 0, y: 0 };
    if(canvasRef.current) canvasRef.current.style.transform = '';
  }, []);
  const start = (showTutorial: boolean) => {
    unlockAudio(); gameRef.current = createGame(); fitView();
    setHud({ stars: 0, carrots: 0, key: false, bridge: false, message: '', time: 0 });
    tutorialRef.current = showTutorial; setTutorial(showTutorial); changeScreen('playing');
  };
  const closeTutorial = () => { unlockAudio(); tutorialRef.current = false; setTutorial(false); inputRef.current = emptyInput(); };
  const toggleMute = () => { unlockAudio(); muteRef.current = !muteRef.current; setMuted(muteRef.current); };

  useEffect(() => {
    setReady(true);
    const canvas = canvasRef.current;
    const c = canvas?.getContext('2d');
    if(!canvas || !c) return;
    let frame = 0, last = 0, hudTime = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min((now-last)/1000,1/30) : 1/60; last = now;
      const g = gameRef.current;
      if(screenRef.current === 'playing' && !tutorialRef.current) {
        for(const s of step(g,inputRef.current,dt)) sound(s);
        if(g.won)changeScreen('complete');
      } else if(screenRef.current === 'title') g.time += dt;
      render(c,g,screenRef.current === 'title');
      if(now - hudTime > 80) {
        hudTime = now;
        setHud({ stars:g.stars,carrots:g.carrots,key:g.key,bridge:g.bridge,message:g.time<g.messageUntil?g.message:'',time:g.time });
        canvas.setAttribute('data-player-x',g.bunny.x.toFixed(1));
        canvas.setAttribute('data-player-y',g.bunny.y.toFixed(1));
        canvas.setAttribute('data-grounded',String(g.bunny.grounded));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const onKey = (e: KeyboardEvent, down: boolean) => {
      const k = e.key.toLowerCase();
      const keys = ['arrowleft','arrowright','arrowup','a','d','w',' '];
      if(screenRef.current === 'playing' || screenRef.current === 'paused') {
        if(keys.includes(k) || k === 'escape') e.preventDefault();
        if(down && !e.repeat && (k === 'escape' || k === 'p') && !tutorialRef.current) {
          changeScreen(screenRef.current === 'playing' ? 'paused' : 'playing'); return;
        }
        if(screenRef.current !== 'playing' || tutorialRef.current) return;
        if(k === 'a' || k === 'arrowleft')inputRef.current.left = down;
        if(k === 'd' || k === 'arrowright')inputRef.current.right = down;
        if(k === 'w' || k === 'arrowup' || k === ' ')inputRef.current.jump = down;
      }
    };
    const keydown = (e: KeyboardEvent) => onKey(e,true);
    const keyup = (e: KeyboardEvent) => onKey(e,false);
    const blur = () => {
      inputRef.current = emptyInput();
      if(screenRef.current === 'playing' && !tutorialRef.current) changeScreen('paused');
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const parent = canvas.parentElement?.getBoundingClientRect();
      if(!parent) return;
      const z = zoomRef.current;
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      const next = Math.max(1,Math.min(1.6,z.scale*Math.exp(-dy*.0015)));
      const px = e.clientX-parent.left, py = e.clientY-parent.top;
      const k = next/z.scale;
      z.x = px-(px-z.x)*k; z.y = py-(py-z.y)*k; z.scale = next;
      z.x = Math.min(0,Math.max(parent.width*(1-next),z.x));
      z.y = Math.min(0,Math.max(parent.height*(1-next),z.y));
      canvas.style.transform = `translate(${z.x}px,${z.y}px) scale(${z.scale})`;
      void r;
    };
    const pointers = new Map<number,{x:number;y:number}>();
    let pinchDistance = 0;
    const pointerDown = (e: PointerEvent) => { pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId); };
    const pointerMove = (e: PointerEvent) => {
      if(!pointers.has(e.pointerId))return;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const points=[...pointers.values()];const a=points[0],b=points[1];
      if(!a||!b)return;
      const distance=Math.hypot(a.x-b.x,a.y-b.y);
      if(pinchDistance)wheel(new WheelEvent('wheel',{deltaY:-Math.log(distance/pinchDistance)/.0015,clientX:(a.x+b.x)/2,clientY:(a.y+b.y)/2,cancelable:true}));
      pinchDistance=distance;
    };
    const pointerUp = (e: PointerEvent) => { pointers.delete(e.pointerId);pinchDistance=0; };
    window.addEventListener('keydown',keydown); window.addEventListener('keyup',keyup); window.addEventListener('blur',blur);
    canvas.addEventListener('wheel',wheel,{passive:false});
    canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',pointerUp);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown',keydown); window.removeEventListener('keyup',keyup); window.removeEventListener('blur',blur);
      canvas.removeEventListener('wheel',wheel);canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointermove',pointerMove);canvas.removeEventListener('pointerup',pointerUp);canvas.removeEventListener('pointercancel',pointerUp);
      void audioRef.current?.close();audioRef.current = null;
    };
  },[changeScreen,sound]);

  const touchButton = (name: string, action: keyof Input, icon: React.ReactNode) => <button aria-label={name} className={`touch-button ${action==='jump'?'touch-jump':''}`} onPointerDown={e => { e.preventDefault();unlockAudio();e.currentTarget.setPointerCapture(e.pointerId);inputRef.current[action]=true; }} onPointerUp={() => { inputRef.current[action]=false; }} onPointerCancel={() => { inputRef.current[action]=false; }} onLostPointerCapture={() => { inputRef.current[action]=false; }}>{icon}</button>;
  const inGame = screen !== 'title';
  return <div className="little-world">
    <header className="site-header"><a href="/" className="brand" aria-label="Bunny's Little World home"><span className="brand-icon"><BunnyMark /></span><span>BUNNY'S LITTLE WORLD<span className="brand-subtitle">a pocket-sized adventure</span></span></a><div className="header-note"><span className="little-dot" /> A little world. A lot of heart.</div></header>
    <main className="game-main">
      <div className="intro-line"><span className="intro-spark">✦</span> Leave the busy world behind for a little while. <span className="intro-spark">✦</span></div>
      <section className="game-shell" aria-label="Bunny's Little World game">
        <div className="game-toolbar"><div className="level-label"><span className="flower-symbol">✿</span>{inGame ? <><span>01</span><span className="toolbar-divider" /> Whispering Woods</> : <>A LITTLE PLACE TO PLAY</>}</div><div className="toolbar-actions"><span className="sound-label">{muted?'Sound off':'Sound on'}</span><button className="icon-button" onClick={toggleMute} aria-label={muted?'Unmute sound':'Mute sound'} title={muted?'Unmute sound':'Mute sound'}>{muted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button>{inGame&&<><button className="icon-button" onClick={() => start(false)} aria-label="Restart level" title="Restart level"><RotateCcw size={17}/></button><button className="icon-button" onClick={() => changeScreen(screen === 'paused'?'playing':'paused')} aria-label={screen==='paused'?'Resume game':'Pause game'} disabled={screen==='complete'||screen==='soon'}>{screen==='paused'?<Play size={17}/>:<Pause size={17}/>}</button></>}</div></div>
        <div className={`scene ${screen==='title'?'title-scene':''}`}>
          <canvas ref={canvasRef} width={VIEW_W} height={VIEW_H} aria-label="Pixel-art woodland adventure. Move with A and D, jump with Space." className="game-canvas" />
          {screen==='title'&&<div className="title-content"><div className="adventure-badge"><Sparkles size={13}/> A COZY PIXEL ADVENTURE</div><h1>Bunny's<br/><span>Little World</span></h1><p>A little bunny. A big, beautiful world.<br/>Find your way home, one hop at a time.</p><button className="pixel-button play-button" disabled={!ready} onClick={() => start(true)}><Play size={18} fill="currentColor"/> Let's play <ChevronRight size={18}/></button><span className="title-caption">Small paws. Wonderful possibilities.</span></div>}
          {inGame&&<><div className="hud"><span className="hud-item star-count"><Star size={17} fill="currentColor"/><b>{hud.stars}</b><span>/ 3</span></span><span className="hud-separator"/><span className="hud-item"><CarrotIcon/><b>{hud.carrots}</b><span>/ 5</span></span><span className="hud-separator"/><span className={`hud-item key-status ${hud.key?'is-done':''}`}><KeyRound size={18}/><span>{hud.key?'Key found':'Find the key'}</span></span></div><div className={`bridge-status ${hud.bridge?'is-done':''}`}>{hud.bridge?<Check size={14}/>:<span className="little-dot"/>}{hud.bridge?'Bridge awake':'Bridge asleep'}</div>{!tutorial&&screen==='playing'&&hud.message&&<div className="game-message" role="status"><BunnyMark/><span>{hud.message}</span></div>}<button className="fit-view" onClick={fitView} aria-label="Fit game view" title="Reset zoom"><Maximize size={14}/></button></>}
          {tutorial&&screen==='playing'&&<div className="modal-veil"><div className="pixel-panel tutorial-panel"><span className="panel-eyebrow">WELCOME, LITTLE EXPLORER</span><BunnyMark large/><h2>A hop away from home</h2><p>The woodland gate is locked.<br/>A little curiosity will lead you through.</p><div className="tutorial-steps"><span><KeyRound/> Find the key in the treetops</span><span><Leaf/> Step on the pink bridge switch</span><span><Heart/> Follow the path to the woodland gate</span></div><button className="pixel-button" onClick={closeTutorial}>Off we hop! <ArrowRight size={17}/></button><small>Stars & carrots are little bonus treasures.</small></div></div>}
          {screen==='paused'&&<div className="modal-veil"><div className="pixel-panel"><span className="panel-eyebrow">TAKE YOUR TIME</span><span className="pause-flower">✿</span><h2>A little breather</h2><p>The forest will be right here.</p><button className="pixel-button" onClick={() => changeScreen('playing')}><Play size={16}/> Keep exploring</button><button className="text-button" onClick={() => { tutorialRef.current=false;setTutorial(false);changeScreen('title');fitView(); }}>Back to the title</button></div></div>}
          {screen==='complete'&&<div className="modal-veil"><div className="pixel-panel completion-panel"><span className="panel-eyebrow">WHISPERING WOODS · COMPLETE</span><div className="victory-bunny"><span>✦</span><BunnyMark large/><span>✦</span></div><h2>Home, sweet burrow!</h2><p>A brave little hop. A lovely little adventure.<br/>You made the forest a little brighter.</p><div className="completion-treasures"><span><Star fill="currentColor"/> {hud.stars} / 3 stars</span><span><CarrotIcon/> {hud.carrots} / 5 carrots</span></div><button className="pixel-button" onClick={() => changeScreen('soon')}>What's next? <ArrowRight size={17}/></button><button className="text-button" onClick={() => start(false)}><RotateCcw size={14}/> Play this level again</button></div></div>}
          {screen==='soon'&&<div className="modal-veil"><div className="pixel-panel"><span className="panel-eyebrow">THE NEXT CHAPTER</span><span className="pause-flower">✧</span><h2>A world still growing</h2><p>Moonflower Meadow is coming soon.<br/>There are more little wonders on the way.</p><button className="pixel-button" onClick={() => start(false)}>Back to the woods <ArrowRight size={16}/></button><button className="text-button" onClick={() => changeScreen('title')}>Return to title</button></div></div>}
          {screen==='title'&&<div className="scene-corner-note"><Heart size={12}/> Made for your happy place</div>}
        </div>
        <div className="game-bottom-bar"><span className="bottom-note"><span className="little-dot"/>{inGame?'Explore. Be curious. Find your way home.':'No timers. No worries. Just one more hop.'}</span><span className="chapter-note">{inGame?'LEVEL 01 OF A GROWING WORLD':'CHAPTER 01 · WHISPERING WOODS'}</span></div>
      </section>
      {inGame&&<div className="touch-controls" aria-label="Touch controls"><div>{touchButton('Move left','left',<ArrowLeft/>)}{touchButton('Move right','right',<ArrowRight/>)}</div>{touchButton('Jump','jump',<><ArrowUp/><span>HOP</span></>)}</div>}
      <section className="below-game"><div className="controls-heading"><span>EVERY ADVENTURE STARTS WITH A LITTLE HOP</span><button onClick={() => { if(screen==='title')start(true);else { tutorialRef.current=true;setTutorial(true);changeScreen('playing'); } }} aria-label="Show controls and tutorial"><HelpCircle size={15}/> How to play</button></div><ControlsHelp/><div className="feature-row"><div className="feature"><span className="feature-icon treasure-icon"><Star size={22}/></span><div><h3>A few little treasures</h3><p>Collect stars and crunchy carrots.<br/>Every discovery is a small delight.</p></div></div><div className="feature"><span className="feature-icon puzzle-icon"><KeyRound size={22}/></span><div><h3>A touch of curiosity</h3><p>A hidden key. A sleepy bridge.<br/>A path waiting to be found.</p></div></div><div className="feature"><span className="feature-icon cozy-icon"><Leaf size={22}/></span><div><h3>At your own pace</h3><p>Take a breath and wander a little.<br/>This world is in no hurry.</p></div></div></div></section>
      <footer className="site-footer"><span>Handcrafted pixels. Heartfelt little adventures.</span><span><Heart size={12}/> A little joy, just for you.</span></footer>
    </main>
  </div>;
}