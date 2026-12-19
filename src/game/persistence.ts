export const BEST_SCORE_KEY = "bunnys-little-world.best.v1";
export const bestScoreKey = (level: 1 | 2 = 1) =>
  level === 1 ? BEST_SCORE_KEY : `${BEST_SCORE_KEY}.level-${level}`;

export type BestScores = {
  time: number | null;
  stars: number;
  carrots: number;
};

export type RunResult = {
  time: number;
  stars: number;
  carrots: number;
};

export type StorageLike = Pick<Storage, "getItem" | "setItem">;

export const EMPTY_BEST: BestScores = { time: null, stars: 0, carrots: 0 };

function collectible(value: unknown, maximum: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(maximum, Math.floor(value)))
    : 0;
}

function completionTime(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export function parseBest(raw: string | null): BestScores {
  if (!raw) return { ...EMPTY_BEST };
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return { ...EMPTY_BEST };
    const record = value as Record<string, unknown>;
    return {
      time: completionTime(record["time"]),
      stars: collectible(record["stars"], 3),
      carrots: collectible(record["carrots"], 5),
    };
  } catch {
    return { ...EMPTY_BEST };
  }
}

export function readBest(storage: StorageLike | null, level: 1 | 2 = 1): BestScores {
  try {
    return parseBest(storage?.getItem(bestScoreKey(level)) ?? null);
  } catch {
    return { ...EMPTY_BEST };
  }
}

export function updateBest(best: BestScores, run: RunResult): BestScores {
  const time = completionTime(run.time);
  return {
    time: time === null ? best.time : best.time === null ? time : Math.min(best.time, time),
    stars: Math.max(best.stars, collectible(run.stars, 3)),
    carrots: Math.max(best.carrots, collectible(run.carrots, 5)),
  };
}

export function writeBest(
  storage: StorageLike | null,
  best: BestScores,
  level: 1 | 2 = 1,
): boolean {
  try {
    if (!storage) return false;
    storage.setItem(bestScoreKey(level), JSON.stringify(best));
    return true;
  } catch {
    return false;
  }
}

export function getBrowserStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function formatTime(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "--:--";
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${String(whole % 60).padStart(2, "0")}`;
}
