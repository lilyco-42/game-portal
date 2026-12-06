// L1 In-Isolate Single-Flight Memory Cache (learned from moji-site)
type Bucket = { value: unknown; expires: number };

const STORE = new Map<string, Bucket>();
const INFLIGHT = new Map<string, Promise<unknown>>();
const MAX_ENTRIES = 64;

export const memoGet = <T>(key: string): T | null => {
  const hit = STORE.get(key);
  if (!hit) return null;
  if (hit.expires <= Date.now()) {
    STORE.delete(key);
    return null;
  }
  return hit.value as T;
};

export const memoSet = (key: string, value: unknown, ttlSeconds: number): void => {
  if (STORE.size >= MAX_ENTRIES) {
    const drop = Math.ceil(MAX_ENTRIES / 4);
    let idx = 0;
    for (const k of STORE.keys()) {
      STORE.delete(k);
      if (++idx >= drop) break;
    }
  }
  STORE.set(key, { value, expires: Date.now() + ttlSeconds * 1000 });
};

export const memoDelete = (key: string): void => {
  STORE.delete(key);
};

export const memoOnce = async <T>(
  key: string,
  ttlSeconds: number,
  produce: () => Promise<T>,
): Promise<T> => {
  const cached = memoGet<T>(key);
  if (cached !== null) return cached;
  const running = INFLIGHT.get(key);
  if (running) return running as Promise<T>;
  const task = produce()
    .then((value) => {
      if (value !== null && value !== undefined) {
        memoSet(key, value, ttlSeconds);
      }
      return value;
    })
    .finally(() => INFLIGHT.delete(key));
  INFLIGHT.set(key, task);
  return task;
};
