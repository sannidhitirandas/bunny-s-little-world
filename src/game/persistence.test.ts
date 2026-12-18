import { describe, expect, it } from "vitest";
import {
  BEST_SCORE_KEY,
  EMPTY_BEST,
  formatTime,
  parseBest,
  readBest,
  updateBest,
  writeBest,
  type StorageLike,
} from "./persistence";

function memoryStorage(initial: string | null = null): StorageLike & { value: string | null } {
  return {
    value: initial,
    getItem(key: string) {
      return key === BEST_SCORE_KEY ? this.value : null;
    },
    setItem(key: string, value: string) {
      if (key === BEST_SCORE_KEY) this.value = value;
    },
  };
}

describe("Local best scores", () => {
  it("uses empty defaults for missing or malformed data", () => {
    expect(parseBest(null)).toEqual(EMPTY_BEST);
    expect(parseBest("not json")).toEqual(EMPTY_BEST);
    expect(parseBest("[]")).toEqual(EMPTY_BEST);
    expect(parseBest('{"time":-4,"stars":99,"carrots":"five"}')).toEqual({
      time: null,
      stars: 3,
      carrots: 0,
    });
  });

  it("keeps the fastest time and highest collectible totals independently", () => {
    const first = updateBest(EMPTY_BEST, { time: 82.4, stars: 2, carrots: 4 });
    const second = updateBest(first, { time: 95, stars: 3, carrots: 1 });
    const third = updateBest(second, { time: 70.25, stars: 1, carrots: 5 });
    expect(third).toEqual({ time: 70.25, stars: 3, carrots: 5 });
  });

  it("round-trips valid scores through storage", () => {
    const storage = memoryStorage();
    const best = { time: 61.2, stars: 3, carrots: 5 };
    expect(writeBest(storage, best)).toBe(true);
    expect(readBest(storage)).toEqual(best);
  });

  it("falls back gracefully when storage reads or writes fail", () => {
    const storage: StorageLike = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("full");
      },
    };
    expect(readBest(storage)).toEqual(EMPTY_BEST);
    expect(writeBest(storage, EMPTY_BEST)).toBe(false);
    expect(writeBest(null, EMPTY_BEST)).toBe(false);
  });

  it("formats completion times for the HUD and result screen", () => {
    expect(formatTime(null)).toBe("--:--");
    expect(formatTime(61.9)).toBe("1:01");
    expect(formatTime(9.2)).toBe("0:09");
  });
});
