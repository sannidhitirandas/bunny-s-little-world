import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronRight,
  Clock3,
  Flag,
  Heart,
  HelpCircle,
  KeyRound,
  Leaf,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { createGame, FIXED_STEP, step, VIEW_H, VIEW_W, type Input } from "./engine";
import { render } from "./art";
import {
  EMPTY_BEST,
  formatTime,
  getBrowserStorage,
  readBest,
  updateBest,
  writeBest,
  type BestScores,
} from "./persistence";

type Screen = "title" | "playing" | "paused" | "complete" | "soon";
const emptyInput = (): Input => ({ left: false, right: false, jump: false });
const emptyHud = {
  stars: 0,
  carrots: 0,
  key: false,
  bridge: false,
  switchStage: 0,
  checkpoint: false,
  health: 3,
  message: "",
  time: 0,
};

function BunnyMark({ large = false }: { large?: boolean }) {
  return (
    <svg
      className={large ? "bunny-mark large" : "bunny-mark"}
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path className="bunny-body" d="M8 2h5v13H8zm11 0h5v13h-5zM6 13h20v14H6zM4 17h24v8H4z" />
      <path className="bunny-pink" d="M10 4h2v9h-2zm11 0h2v9h-2zM7 22h5v2H7zm13 0h5v2h-5z" />
      <path className="bunny-face" d="M10 18h2v3h-2zm10 0h2v3h-2zm-5 4h2v2h-2z" />
    </svg>
  );
}

function CarrotIcon() {
  return (
    <svg viewBox="0 0 20 24" className="carrot-icon" shapeRendering="crispEdges" aria-hidden="true">
      <path className="carrot-leaf" d="M8 1h3v7H8zm4 2h3v5h-3zm-7 1h3v3H5z" />
      <path className="carrot-body" d="M4 8h12v5H4zm2 5h8v4H6zm2 4h4v4H8zm1 4h2v2H9z" />
    </svg>
  );
}

function ControlsHelp() {
  return (
    <div className="controls-help">
      <span>
        <kbd>←</kbd>
        <kbd>→</kbd> <span>or</span> <kbd>A</kbd>
        <kbd>D</kbd> <b>Move</b>
      </span>
      <span>
        <kbd>SPACE</kbd> <span>or</span> <kbd>↑</kbd>
        <kbd>W</kbd> <b>Jump</b>
      </span>
      <span>
        <kbd>ESC</kbd> <b>Pause</b>
      </span>
    </div>
  );
}

export function BunnyGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fullscreenRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef(createGame());
  const inputRef = useRef<Input>(emptyInput());
  const screenRef = useRef<Screen>("title");
  const tutorialRef = useRef(false);
  const muteRef = useRef(false);
  const audioRef = useRef<AudioContext | null>(null);
  const ambienceRef = useRef<GainNode | null>(null);
  const bestRef = useRef<BestScores>({ ...EMPTY_BEST });
  const zoomRef = useRef({ scale: 1, x: 0, y: 0 });
  const [screen, setScreen] = useState<Screen>("title");
  const [tutorial, setTutorial] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [best, setBest] = useState<BestScores>({ ...EMPTY_BEST });
  const [hud, setHud] = useState(emptyHud);
  const [level2Unlocked, setLevel2Unlocked] = useState(false);
  const [currentLevel, setCurrentLevel] = useState<1 | 2>(1);

  const setAmbience = useCallback((level: number) => {
    const audio = audioRef.current;
    const gain = ambienceRef.current;
    if (!audio || !gain) return;
    gain.gain.setTargetAtTime(muteRef.current ? 0 : level, audio.currentTime, 0.18);
  }, []);

  const changeScreen = useCallback(
    (value: Screen) => {
      screenRef.current = value;
      inputRef.current = emptyInput();
      setScreen(value);
      setAmbience(value === "playing" ? 0.045 : 0.018);
    },
    [setAmbience],
  );

  const sound = useCallback((kind: string) => {
    if (muteRef.current) return;
    try {
      const audio = audioRef.current;
      if (!audio || audio.state !== "running") return;
      const notes: Record<string, number[]> = {
        jump: [380, 560],
        land: [260],
        star: [660, 880, 1100],
        carrot: [520, 690],
        key: [660, 830, 990],
        checkpoint: [440, 660, 880],
        switch: [330, 440, 550, 660],
        win: [523, 659, 784, 1047, 784, 1047],
        fall: [300, 240],
        stomp: [260, 520, 780],
        hurt: [190, 150],
      };
      (notes[kind] ?? [440]).forEach((frequency, i) => {
        const oscillator = audio.createOscillator();
        const volume = audio.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        const start = audio.currentTime + i * 0.085;
        volume.gain.setValueAtTime(0, start);
        volume.gain.linearRampToValueAtTime(kind === "land" ? 0.025 : 0.045, start + 0.01);
        volume.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
        oscillator.connect(volume);
        volume.connect(audio.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.18);
      });
    } catch {
      // Sound is optional on browsers without Web Audio.
    }
  }, []);

  const unlockAudio = useCallback(() => {
    try {
      if (!audioRef.current) audioRef.current = new AudioContext();
      const audio = audioRef.current;
      if (!ambienceRef.current) {
        // A quiet, synthesized two-note forest pad; no downloads or audio files.
        const pad = audio.createGain();
        pad.gain.value = 0;
        pad.connect(audio.destination);
        [196, 293.66].forEach((frequency, index) => {
          const oscillator = audio.createOscillator();
          const voice = audio.createGain();
          oscillator.type = "sine";
          oscillator.frequency.value = frequency;
          voice.gain.value = index === 0 ? 0.12 : 0.06;
          oscillator.connect(voice);
          voice.connect(pad);
          oscillator.start();
        });
        ambienceRef.current = pad;
      }
      void audio
        .resume()
        .then(() => setAmbience(screenRef.current === "playing" ? 0.045 : 0.018))
        .catch(() => undefined);
    } catch {
      // Graceful silent fallback when audio is unavailable or blocked.
    }
  }, [setAmbience]);

  const toggleFullscreen = useCallback(async () => {
    const target = fullscreenRef.current;
    if (!target) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (target.requestFullscreen) await target.requestFullscreen();
    } catch {
      // Fullscreen is optional; the game remains playable without it.
    }
  }, []);

  useEffect(() => {
    const syncFullscreen = () =>
      setIsFullscreen(document.fullscreenElement === fullscreenRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const fitView = useCallback(() => {
    zoomRef.current = { scale: 1, x: 0, y: 0 };
    if (canvasRef.current) canvasRef.current.style.transform = "";
  }, []);

  const start = (showTutorial: boolean, level: 1 | 2 = 1) => {
    unlockAudio();
    setCurrentLevel(level);
    setBest(readBest(getBrowserStorage(), level));
    gameRef.current = createGame(level);
    fitView();
    setHud({ ...emptyHud });
    tutorialRef.current = showTutorial;
    setTutorial(showTutorial);
    changeScreen("playing");
  };

  const closeTutorial = () => {
    unlockAudio();
    tutorialRef.current = false;
    setTutorial(false);
    inputRef.current = emptyInput();
  };

  const toggleMute = () => {
    muteRef.current = !muteRef.current;
    setMuted(muteRef.current);
    unlockAudio();
    setAmbience(screenRef.current === "playing" ? 0.045 : 0.018);
  };

  useEffect(() => {
    const saved = readBest(getBrowserStorage(), 1);
    try {
      setLevel2Unlocked(
        getBrowserStorage()?.getItem("bunnys-little-world.level-2-unlocked") === "true",
      );
    } catch {
      setLevel2Unlocked(false);
    }
    bestRef.current = saved;
    setBest(saved);
    setReady(true);

    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    let frame = 0;
    let last = 0;
    let hudTime = 0;
    let accumulator = 0;

    const tick = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.1) : FIXED_STEP;
      last = now;
      const game = gameRef.current;
      if (screenRef.current === "playing" && !tutorialRef.current) {
        accumulator = Math.min(accumulator + dt, 0.1);
        while (accumulator >= FIXED_STEP) {
          for (const event of step(game, inputRef.current, FIXED_STEP)) sound(event);
          accumulator -= FIXED_STEP;
          if (game.won) {
            const nextBest = updateBest(readBest(getBrowserStorage(), game.level), {
              time: game.time,
              stars: game.stars,
              carrots: game.carrots,
            });
            bestRef.current = nextBest;
            setBest(nextBest);
            writeBest(getBrowserStorage(), nextBest, game.level);
            if (game.level === 1) {
              try {
                getBrowserStorage()?.setItem("bunnys-little-world.level-2-unlocked", "true");
              } catch {
                setLevel2Unlocked(false);
              }
              setLevel2Unlocked(true);
            }
            changeScreen("complete");
            accumulator = 0;
            break;
          }
        }
      } else {
        accumulator = 0;
        if (screenRef.current === "title") game.time += dt;
      }

      render(context, game, screenRef.current === "title");
      if (now - hudTime > 80) {
        hudTime = now;
        setHud({
          stars: game.stars,
          carrots: game.carrots,
          key: game.key,
          bridge: game.bridge,
          switchStage: game.switchStage,
          checkpoint: game.checkpoint,
          health: game.health,
          message: game.time < game.messageUntil ? game.message : "",
          time: game.time,
        });
        canvas.setAttribute("data-player-x", game.bunny.x.toFixed(1));
        canvas.setAttribute("data-player-y", game.bunny.y.toFixed(1));
        canvas.setAttribute("data-grounded", String(game.bunny.grounded));
        canvas.setAttribute("data-animation", game.bunny.animation);
        canvas.setAttribute("data-checkpoint", String(game.checkpoint));
        canvas.setAttribute("data-bridge", String(game.bridge));
        canvas.setAttribute("data-key", String(game.key));
        canvas.setAttribute("data-health", String(game.health));
        canvas.setAttribute("data-invulnerable", String(game.invulnerable > 0));
        canvas.setAttribute(
          "data-critters",
          String(game.enemies.filter((enemy) => enemy.alive).length),
        );
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const onKey = (event: KeyboardEvent, down: boolean) => {
      const key = event.key.toLowerCase();
      const keys = ["arrowleft", "arrowright", "arrowup", "a", "d", "w", " "];
      if (screenRef.current !== "playing" && screenRef.current !== "paused") return;
      if (keys.includes(key) || key === "escape") event.preventDefault();
      if (down && !event.repeat && (key === "escape" || key === "p") && !tutorialRef.current) {
        changeScreen(screenRef.current === "playing" ? "paused" : "playing");
        return;
      }
      if (screenRef.current !== "playing" || tutorialRef.current) return;
      if (key === "a" || key === "arrowleft") inputRef.current.left = down;
      if (key === "d" || key === "arrowright") inputRef.current.right = down;
      if (key === "w" || key === "arrowup" || key === " ") inputRef.current.jump = down;
    };
    const keydown = (event: KeyboardEvent) => onKey(event, true);
    const keyup = (event: KeyboardEvent) => onKey(event, false);
    const blur = () => {
      inputRef.current = emptyInput();
      if (screenRef.current === "playing" && !tutorialRef.current) changeScreen("paused");
    };
    const visibility = () => {
      if (document.hidden) blur();
    };

    const wheel = (event: WheelEvent) => {
      if (screenRef.current !== "playing") return;
      event.preventDefault();
      const parent = canvas.parentElement?.getBoundingClientRect();
      if (!parent) return;
      const zoom = zoomRef.current;
      const dy = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
      const next = Math.max(1, Math.min(1.6, zoom.scale * Math.exp(-dy * 0.0015)));
      const px = event.clientX - parent.left;
      const py = event.clientY - parent.top;
      const ratio = next / zoom.scale;
      zoom.x = px - (px - zoom.x) * ratio;
      zoom.y = py - (py - zoom.y) * ratio;
      zoom.scale = next;
      zoom.x = Math.min(0, Math.max(parent.width * (1 - next), zoom.x));
      zoom.y = Math.min(0, Math.max(parent.height * (1 - next), zoom.y));
      canvas.style.transform = `translate(${zoom.x}px,${zoom.y}px) scale(${zoom.scale})`;
    };

    const pointers = new Map<number, { x: number; y: number }>();
    let pinchDistance = 0;
    const pointerDown = (event: PointerEvent) => {
      if (screenRef.current !== "playing") return;
      event.preventDefault();
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      canvas.setPointerCapture(event.pointerId);
    };
    const pointerMove = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const points = [...pointers.values()];
      const a = points[0];
      const b = points[1];
      if (!a || !b) return;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance && distance > 0) {
        wheel(
          new WheelEvent("wheel", {
            deltaY: -Math.log(distance / pinchDistance) / 0.0015,
            clientX: (a.x + b.x) / 2,
            clientY: (a.y + b.y) / 2,
            cancelable: true,
          }),
        );
      }
      pinchDistance = distance;
    };
    const pointerUp = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      pinchDistance = 0;
    };
    const gesture = (event: Event) => {
      if (screenRef.current === "playing") event.preventDefault();
    };

    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", visibility);
    canvas.addEventListener("wheel", wheel, { passive: false });
    canvas.addEventListener("pointerdown", pointerDown);
    canvas.addEventListener("pointermove", pointerMove);
    canvas.addEventListener("pointerup", pointerUp);
    canvas.addEventListener("pointercancel", pointerUp);
    canvas.addEventListener("gesturestart", gesture);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("wheel", wheel);
      canvas.removeEventListener("pointerdown", pointerDown);
      canvas.removeEventListener("pointermove", pointerMove);
      canvas.removeEventListener("pointerup", pointerUp);
      canvas.removeEventListener("pointercancel", pointerUp);
      canvas.removeEventListener("gesturestart", gesture);
      void audioRef.current?.close();
      audioRef.current = null;
      ambienceRef.current = null;
    };
  }, [changeScreen, sound]);

  const touchButton = (name: string, action: keyof Input, icon: ReactNode) => (
    <button
      aria-label={name}
      className={`touch-button ${action === "jump" ? "touch-jump" : ""}`}
      onPointerDown={(event) => {
        event.preventDefault();
        unlockAudio();
        event.currentTarget.setPointerCapture(event.pointerId);
        inputRef.current[action] = true;
      }}
      onPointerUp={() => {
        inputRef.current[action] = false;
      }}
      onPointerCancel={() => {
        inputRef.current[action] = false;
      }}
      onLostPointerCapture={() => {
        inputRef.current[action] = false;
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {icon}
    </button>
  );

  const showHelp = () => {
    if (screen === "title" || screen === "complete" || screen === "soon") start(true);
    else {
      tutorialRef.current = true;
      setTutorial(true);
      changeScreen("playing");
    }
  };

  const inGame = screen !== "title";
  const hasBest = best.time !== null || best.stars > 0 || best.carrots > 0;

  return (
    <div ref={fullscreenRef} className={`little-world screen-${screen}`}>
      <header className="site-header">
        <a href="/" className="brand" aria-label="Bunny's Little World home">
          <span className="brand-icon">
            <BunnyMark />
          </span>
          <span>
            BUNNY'S LITTLE WORLD<span className="brand-subtitle">a pocket-sized adventure</span>
          </span>
        </a>
        <div className="header-note">
          <span className="little-dot" /> A little world. A lot of heart.
        </div>
      </header>

      <main className="game-main">
        <div className="intro-line">
          <span className="intro-spark">✦</span> Leave the busy world behind for a little while.{" "}
          <span className="intro-spark">✦</span>
        </div>
        <section className="game-shell" aria-label="Bunny's Little World game">
          <div className="game-toolbar">
            <div className="level-label">
              <span className="flower-symbol">✿</span>
              {inGame ? (
                <>
                  <span>0{currentLevel}</span>
                  <span className="toolbar-divider" />{" "}
                  {currentLevel === 1 ? "Whispering Woods" : "Enchanted Mushroom Grove"}
                </>
              ) : (
                <>A LITTLE PLACE TO PLAY</>
              )}
            </div>
            <div className="toolbar-actions">
              <span className="sound-label">{muted ? "Sound off" : "Sound on"}</span>
              <button
                className="icon-button"
                onClick={toggleMute}
                aria-label={muted ? "Unmute sound" : "Mute sound"}
                title={muted ? "Unmute sound" : "Mute sound"}
              >
                {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              {inGame && (
                <>
                  <button
                    className="icon-button"
                    onClick={() => void toggleFullscreen()}
                    aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                    title={isFullscreen ? "Exit fullscreen (Esc)" : "Play fullscreen"}
                  >
                    {isFullscreen ? <Minimize size={17} /> : <Maximize size={17} />}
                  </button>
                  <button
                    className="icon-button"
                    onClick={() => start(false, currentLevel)}
                    aria-label="Restart level"
                    title="Restart level"
                  >
                    <RotateCcw size={17} />
                  </button>
                  <button
                    className="icon-button"
                    onClick={() => changeScreen(screen === "paused" ? "playing" : "paused")}
                    aria-label={screen === "paused" ? "Resume game" : "Pause game"}
                    disabled={screen === "complete" || screen === "soon"}
                  >
                    {screen === "paused" ? <Play size={17} /> : <Pause size={17} />}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className={`scene ${screen === "title" ? "title-scene" : ""}`}>
            <canvas
              ref={canvasRef}
              width={VIEW_W}
              height={VIEW_H}
              aria-label="Pixel-art woodland adventure. Move with A and D, jump with Space."
              className="game-canvas"
            />

            {screen === "title" && (
              <div className="title-content">
                <div className="adventure-badge">
                  <Sparkles size={13} /> A COZY PIXEL ADVENTURE
                </div>
                <h1>
                  Bunny's
                  <br />
                  <span>Little World</span>
                </h1>
                <p>
                  A little bunny. A big, beautiful world.
                  <br />
                  Find your way home, one hop at a time.
                </p>
                <button
                  className="pixel-button play-button"
                  disabled={!ready}
                  onClick={() => start(true)}
                >
                  <Play size={18} fill="currentColor" /> Let's play <ChevronRight size={18} />
                </button>
                {level2Unlocked && (
                  <button className="pixel-button" onClick={() => start(false, 2)}>
                    <Sparkles size={15} /> Enter Mushroom Grove <ChevronRight size={16} />
                  </button>
                )}
                {hasBest ? (
                  <div className="title-best" aria-label="Your best adventure">
                    <Trophy size={13} />
                    <span>BEST</span>
                    <b>{formatTime(best.time)}</b>
                    <span className="best-divider" />
                    <Star size={12} fill="currentColor" />
                    <b>{best.stars}/3</b>
                    <CarrotIcon />
                    <b>{best.carrots}/5</b>
                  </div>
                ) : (
                  <span className="title-caption">Small paws. Wonderful possibilities.</span>
                )}
              </div>
            )}

            {inGame && (
              <>
                <div className="hud" aria-label="Level progress">
                  <span className="hud-health" aria-label={`${hud.health} hearts remaining`}>
                    {[0, 1, 2].map((heart) => (
                      <Heart
                        key={heart}
                        size={15}
                        fill={heart < hud.health ? "currentColor" : "none"}
                      />
                    ))}
                  </span>
                  <span className="hud-separator" />
                  <span className="hud-item star-count">
                    <Star size={17} fill="currentColor" />
                    <b>{hud.stars}</b>
                    <span>/ 3</span>
                  </span>
                  <span className="hud-separator" />
                  <span className="hud-item">
                    <CarrotIcon />
                    <b>{hud.carrots}</b>
                    <span>/ 5</span>
                  </span>
                  <span className="hud-separator" />
                  <span className={`hud-item key-status ${hud.key ? "is-done" : ""}`}>
                    <KeyRound size={18} />
                    <span>{hud.key ? "Key found" : "Find the key"}</span>
                  </span>
                </div>
                <div className="run-time">
                  <Clock3 size={13} />
                  <span>{formatTime(hud.time)}</span>
                </div>
                <div className={`bridge-status ${hud.bridge ? "is-done" : ""}`}>
                  {hud.bridge ? <Check size={14} /> : <span className="little-dot" />}
                  {currentLevel === 1
                    ? hud.bridge
                      ? "Bridge awake"
                      : "Bridge asleep"
                    : `Runestones ${hud.switchStage}/2`}
                </div>
                {hud.checkpoint && (
                  <div className="checkpoint-status">
                    <Flag size={12} /> Waypoint saved
                  </div>
                )}
                {!tutorial && screen === "playing" && hud.message && (
                  <div className="game-message" role="status">
                    <BunnyMark />
                    <span>{hud.message}</span>
                  </div>
                )}
              </>
            )}

            {tutorial && screen === "playing" && (
              <div className="modal-veil">
                <div
                  className="pixel-panel tutorial-panel"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="tutorial-title"
                >
                  <span className="panel-eyebrow">WELCOME, LITTLE EXPLORER</span>
                  <BunnyMark large />
                  <h2 id="tutorial-title">A hop away from home</h2>
                  <p>
                    {currentLevel === 1
                      ? "The woodland gate is locked."
                      : "The grove gate is sealed. Wake two runestones in order."}
                    <br />A little curiosity will lead you through.
                  </p>
                  <div className="tutorial-steps">
                    <span>
                      <KeyRound /> Find the key in the treetops
                    </span>
                    <span>
                      <Leaf />{" "}
                      {currentLevel === 1
                        ? "Step on the pink bridge switch"
                        : "Wake the two runestones in order"}
                    </span>
                    <span>
                      <Heart />{" "}
                      {currentLevel === 1
                        ? "Follow the path to the woodland gate"
                        : "Follow the path to the grove gate"}
                    </span>
                    <span>
                      <ArrowUp /> Stomp critters from above to bounce; avoid their sides!
                    </span>
                  </div>
                  <button className="pixel-button" onClick={closeTutorial}>
                    Off we hop! <ArrowRight size={17} />
                  </button>
                  <small>Three hearts. Your waypoint keeps treasures safe after a tumble.</small>
                </div>
              </div>
            )}

            {screen === "paused" && (
              <div className="modal-veil">
                <div
                  className="pixel-panel"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="pause-title"
                >
                  <span className="panel-eyebrow">TAKE YOUR TIME</span>
                  <span className="pause-flower">✿</span>
                  <h2 id="pause-title">A little breather</h2>
                  <p>
                    The forest will be right here.
                    <br />
                    This journey: {formatTime(hud.time)}
                  </p>
                  <button className="pixel-button" onClick={() => changeScreen("playing")}>
                    <Play size={16} /> Keep exploring
                  </button>
                  <button
                    className="text-button"
                    onClick={() => {
                      tutorialRef.current = false;
                      setTutorial(false);
                      changeScreen("title");
                      fitView();
                    }}
                  >
                    Back to the title
                  </button>
                </div>
              </div>
            )}

            {screen === "complete" && (
              <div className="modal-veil">
                <div
                  className="pixel-panel completion-panel"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="complete-title"
                >
                  <span className="panel-eyebrow">
                    {currentLevel === 1
                      ? "WHISPERING WOODS · COMPLETE"
                      : "MUSHROOM GROVE · COMPLETE"}
                  </span>
                  <div className="victory-bunny">
                    <span>✦</span>
                    <BunnyMark large />
                    <span>✦</span>
                  </div>
                  <h2 id="complete-title">
                    {currentLevel === 1 ? "Home, sweet burrow!" : "The grove is glowing!"}
                  </h2>
                  <p>
                    A brave little hop. A lovely little adventure.
                    <br />
                    {currentLevel === 1
                      ? "You made the forest a little brighter."
                      : "You brought a little moonlight back to the grove."}
                  </p>
                  <div className="completion-time">
                    <Clock3 size={15} />
                    <span>This journey</span>
                    <b>{formatTime(hud.time)}</b>
                  </div>
                  <div className="completion-treasures">
                    <span>
                      <Star fill="currentColor" /> {hud.stars} / 3 stars
                    </span>
                    <span>
                      <CarrotIcon /> {hud.carrots} / 5 carrots
                    </span>
                  </div>
                  <div className="personal-best">
                    <Trophy size={13} /> Personal best: {formatTime(best.time)}
                  </div>
                  <button
                    className="pixel-button"
                    onClick={() => (currentLevel === 1 ? start(false, 2) : changeScreen("soon"))}
                  >
                    {currentLevel === 1 ? "Enter Mushroom Grove" : "What is next?"}{" "}
                    <ArrowRight size={17} />
                  </button>
                  <button className="text-button" onClick={() => start(false, currentLevel)}>
                    <RotateCcw size={14} /> Play this level again
                  </button>
                </div>
              </div>
            )}

            {screen === "soon" && (
              <div className="modal-veil">
                <div
                  className="pixel-panel"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="soon-title"
                >
                  <span className="panel-eyebrow">THE NEXT CHAPTER</span>
                  <span className="pause-flower">✧</span>
                  <h2 id="soon-title">A world still growing</h2>
                  <p>
                    Moonflower Meadow is coming soon.
                    <br />
                    There are more little wonders on the way.
                  </p>
                  <button className="pixel-button" onClick={() => start(false, currentLevel)}>
                    Back to the woods <ArrowRight size={16} />
                  </button>
                  <button className="text-button" onClick={() => changeScreen("title")}>
                    Return to title
                  </button>
                </div>
              </div>
            )}
            {screen === "title" && (
              <div className="scene-corner-note">
                <Heart size={12} /> Made for your happy place
              </div>
            )}
          </div>

          <div className="game-bottom-bar">
            <span className="bottom-note">
              <span className="little-dot" />
              {inGame
                ? "Explore. Be curious. Find your way home."
                : "No timers. No worries. Just one more hop."}
            </span>
            <span className="chapter-note">
              {inGame
                ? `LEVEL 0${currentLevel} OF A GROWING WORLD`
                : "CHAPTER 01 · WHISPERING WOODS"}
            </span>
          </div>
        </section>

        {screen === "playing" && !tutorial && (
          <div className="touch-controls" aria-label="Touch controls">
            <div>
              {touchButton("Move left", "left", <ArrowLeft />)}
              {touchButton("Move right", "right", <ArrowRight />)}
            </div>
            {touchButton(
              "Jump",
              "jump",
              <>
                <ArrowUp />
                <span>HOP</span>
              </>,
            )}
          </div>
        )}

        <section className="below-game">
          <div className="controls-heading">
            <span>EVERY ADVENTURE STARTS WITH A LITTLE HOP</span>
            <button onClick={showHelp} aria-label="Show controls and tutorial">
              <HelpCircle size={15} /> How to play
            </button>
          </div>
          <ControlsHelp />
          <div className="feature-row">
            <div className="feature">
              <span className="feature-icon treasure-icon">
                <Star size={22} />
              </span>
              <div>
                <h3>A few little treasures</h3>
                <p>
                  Collect stars and crunchy carrots.
                  <br />
                  Every discovery is a small delight.
                </p>
              </div>
            </div>
            <div className="feature">
              <span className="feature-icon puzzle-icon">
                <KeyRound size={22} />
              </span>
              <div>
                <h3>A touch of curiosity</h3>
                <p>
                  A hidden key. A sleepy bridge.
                  <br />A path waiting to be found.
                </p>
              </div>
            </div>
            <div className="feature">
              <span className="feature-icon cozy-icon">
                <Leaf size={22} />
              </span>
              <div>
                <h3>At your own pace</h3>
                <p>
                  Take a breath and wander a little.
                  <br />
                  This world is in no hurry.
                </p>
              </div>
            </div>
          </div>
        </section>
        <footer className="site-footer">
          <span>Handcrafted pixels. Heartfelt little adventures.</span>
          <span>
            <Heart size={12} /> A little joy, just for you.
          </span>
        </footer>
      </main>
    </div>
  );
}
