// L2 Cloudflare Edge Cache API wrapper (learned from moji-site)
export interface EdgeCachePolicy {
  seconds: number;
  staleSeconds?: number;
  immutable?: boolean;
}

const CACHE_ORIGIN = "https://game.internal";

const cacheKeyOf = (pathWithQuery: string): Request =>
  new Request(`${CACHE_ORIGIN}/edge-v3${pathWithQuery}`);

const isCacheable = (res: Response): boolean =>
  res.status === 200 &&
  !res.headers.has("set-cookie") &&
  !/\b(?:private|no-store)\b/i.test(res.headers.get("cache-control") ?? "");

const cfCache = (): Cache | null =>
  (caches as unknown as { default?: Cache }).default ?? null;

export const purgeEdgeCache = async (pathWithQuery: string): Promise<void> => {
  try {
    await cfCache()?.delete(cacheKeyOf(pathWithQuery));
  } catch {
    // ignore in local dev
  }
};

export const withEdgeCache = async (
  pathWithQuery: string,
  policy: EdgeCachePolicy,
  produce: () => Promise<Response>,
  deferWrite?: (promise: Promise<void>) => void,
): Promise<Response> => {
  const key = cacheKeyOf(pathWithQuery);
  const cache = cfCache();
  try {
    const hit = cache ? await cache.match(key) : undefined;
    if (hit) {
      const fresh = new Response(hit.body, hit);
      fresh.headers.set("x-cutout-cache", "hit");
      return fresh;
    }
  } catch {
    // Cache API may be unavailable in local wrangler dev
  }

  const res = await produce();
  if (!isCacheable(res)) return res;

  const headers = new Headers(res.headers);
  if (policy.immutable) {
    headers.set("cache-control", `public, max-age=${policy.seconds}, immutable`);
  } else {
    const stale = policy.staleSeconds ?? Math.max(60, Math.floor(policy.seconds / 2));
    headers.set("cache-control", `public, max-age=${policy.seconds}, stale-while-revalidate=${stale}`);
  }
  headers.set("x-cutout-cache", "miss");

  const copy = new Response(res.body, { status: res.status, headers });
  const cacheCopy = copy.clone();
  const write = cache
    ? Promise.resolve()
        .then(() => cache.put(key, cacheCopy))
        .catch(() => {})
    : Promise.resolve();

  if (deferWrite) deferWrite(write);
  else await write;

  return copy;
};
