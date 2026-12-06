import { Hono } from "hono";
import { cors } from "hono/cors";
import { handle } from "hono/cloudflare-pages";
import { createMojiAuthRoutes, getMojiUser, type MojiAuthBindings } from "./_lib/moji-auth";
import { memoOnce } from "./_lib/memo";
import { withEdgeCache } from "./_lib/edge";

interface Env extends MojiAuthBindings {
  GAME_ASSETS: R2Bucket;
}

type BlobEntry = { b: string; ct: string };
type BlobIndex = Record<string, BlobEntry>;

const app = new Hono<{ Bindings: Env }>().basePath("/api");

app.use(
  "/*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "PUT", "OPTIONS"],
    allowHeaders: ["Content-Type"],
  }),
);

function deferOf(c: { executionCtx: { waitUntil(p: Promise<unknown>): void } }) {
  return (p: Promise<void>) => {
    try {
      c.executionCtx.waitUntil(p);
    } catch {
      // local dev
    }
  };
}

async function getSenrenIndex(bucket: R2Bucket): Promise<BlobIndex> {
  return memoOnce("senren:blob-index", 300, async () => {
    const obj = await bucket.get("senren/meta/blob-index.json");
    if (!obj) return {};
    try {
      return (await obj.json()) as BlobIndex;
    } catch {
      return {};
    }
  });
}

function lookupBlob(
  index: BlobIndex,
  kind: "scn" | "img" | "file",
  archive: string,
  rawPath: string,
): BlobEntry | null {
  const ar = archive.toLowerCase();
  const clean = rawPath.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
  const direct = index[`${kind}:${ar}:${clean}`];
  if (direct) return direct;
  // Basename / extension-less fallback (KiriKiri case-insensitive semantics)
  const base = clean.split("/").pop() || clean;
  const stem = base.replace(/\.[^.]+$/, "");
  for (const [k, v] of Object.entries(index)) {
    if (!k.startsWith(`${kind}:${ar}:`)) continue;
    const kp = k.slice(kind.length + ar.length + 2);
    const kb = kp.split("/").pop() || kp;
    if (kb === base || kb.replace(/\.[^.]+$/, "") === stem) {
      return v;
    }
  }
  return null;
}

app.get("/health", (c) => c.json({ ok: true, service: "lilyco-game" }));

app.route("/auth", createMojiAuthRoutes());

// --- Cloud Saves (per Moji/Lilyco unified user) ---
app.get("/saves/:gameId", async (c) => {
  const user = await getMojiUser(c.env, c.req.header("Cookie"));
  if (!user) return c.json({ ok: false, error: "请先登录" }, 401);
  const gameId = c.req.param("gameId").replace(/[^a-z0-9_-]/gi, "").slice(0, 32);
  const obj = await c.env.GAME_ASSETS.get(`saves/${user.id}/${gameId}.json`);
  if (!obj) return c.json({ ok: true, data: null });
  const data = await obj.json().catch(() => null);
  return c.json({ ok: true, data });
});

app.put("/saves/:gameId", async (c) => {
  const user = await getMojiUser(c.env, c.req.header("Cookie"));
  if (!user) return c.json({ ok: false, error: "请先登录后同步云存档" }, 401);
  const gameId = c.req.param("gameId").replace(/[^a-z0-9_-]/gi, "").slice(0, 32);
  const body = await c.req.text();
  if (body.length > 512 * 1024) {
    return c.json({ ok: false, error: "存档超过 512KB 上限" }, 413);
  }
  await c.env.GAME_ASSETS.put(`saves/${user.id}/${gameId}.json`, body, {
    httpMetadata: { contentType: "application/json" },
  });
  return c.json({ ok: true, savedAt: Date.now() });
});

// --- Yuzu-Server Compatible API (Senren Banka WASM Engine) ---
app.get("/version", (c) =>
  withEdgeCache(
    "/api/version",
    { seconds: 300, staleSeconds: 3600 },
    async () => {
      const obj = await c.env.GAME_ASSETS.get("senren/meta/version.json");
      if (!obj) return c.json({ archives: [] });
      return new Response(obj.body, {
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    },
    deferOf(c),
  ),
);

app.get("/archives", (c) =>
  withEdgeCache(
    "/api/archives",
    { seconds: 300, staleSeconds: 3600 },
    async () => {
      const obj = await c.env.GAME_ASSETS.get("senren/meta/archives.json");
      if (!obj) return c.json({ archives: [] });
      return new Response(obj.body, {
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    },
    deferOf(c),
  ),
);

app.get("/archives/:name/files", (c) => {
  const name = c.req.param("name");
  if (!name || name.includes("..")) return c.text("invalid archive", 400);
  return withEdgeCache(
    `/api/archives/${encodeURIComponent(name)}/files`,
    { seconds: 3600, staleSeconds: 86400 },
    async () => {
      const obj = await c.env.GAME_ASSETS.get(`senren/meta/files/${name}.json`);
      if (!obj) return c.json({ files: [] }, 404);
      return new Response(obj.body, {
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    },
    deferOf(c),
  );
});

async function serveYuzuBlob(
  c: any,
  kind: "scn" | "img" | "file",
): Promise<Response> {
  const name = c.req.param("name");
  const path = c.req.query("path") || "";
  if (!name || !path || name.includes("..")) return c.text("bad request", 400);
  const cacheKey = `/api/archives/${encodeURIComponent(name)}/${kind}?path=${encodeURIComponent(path.toLowerCase())}`;
  return withEdgeCache(
    cacheKey,
    { seconds: 31536000, immutable: true },
    async () => {
      const index = await getSenrenIndex(c.env.GAME_ASSETS);
      const entry =
        lookupBlob(index, kind, name, path) ||
        (kind === "scn" ? lookupBlob(index, "file", name, path) : null) ||
        (kind === "img" && name.toLowerCase() === "data.xp3"
          ? lookupBlob(index, "img", "evimage1080.xp3", path)
          : null);
      if (!entry) return c.text("not found", 404);
      const obj = await c.env.GAME_ASSETS.get(`senren/${entry.b}`);
      if (!obj) return c.text("blob missing", 404);
      return new Response(obj.body, {
        headers: {
          "Content-Type": entry.ct,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    },
    deferOf(c),
  );
}

app.get("/archives/:name/scn", (c) => serveYuzuBlob(c, "scn"));
app.get("/archives/:name/img", (c) => serveYuzuBlob(c, "img"));
app.get("/archives/:name/file", (c) => serveYuzuBlob(c, "file"));
app.get("/cg", (c) =>
  withEdgeCache(
    "/api/cg",
    { seconds: 3600, staleSeconds: 86400 },
    async () => {
      const index = await getSenrenIndex(c.env.GAME_ASSETS);
      const groups: {
        id: string;
        thumb: string;
        variants: { name: string; archive: string; storage: string }[];
      }[] = [];
      for (const k of Object.keys(index).sort()) {
        if (!k.startsWith("img:evimage1080.xp3:")) continue;
        const storage = k.slice("img:evimage1080.xp3:".length);
        const base = storage.split("/").pop() || storage;
        const id = base.replace(/\.[^.]+$/, "").toUpperCase();
        groups.push({
          id,
          thumb: base,
          variants: [{ name: id, archive: "evimage1080.xp3", storage }],
        });
      }
      return c.json({ groups });
    },
    deferOf(c),
  ),
);
app.get("/media", (c) => c.json({ files: [] }));

// --- BLACK SOULS Database & Static Assets ---
app.get("/blacksouls/db", (c) =>
  withEdgeCache(
    "/api/blacksouls/db",
    { seconds: 3600, staleSeconds: 86400 },
    async () => {
      const obj = await c.env.GAME_ASSETS.get("blacksouls/db.json");
      if (!obj) return c.json({ ok: false, error: "BLACK SOULS 资源尚未上传" }, 404);
      return new Response(obj.body, {
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    },
    deferOf(c),
  ),
);

app.get("/assets/*", (c) => {
  const key = c.req.path.replace(/^\/api\/assets\//, "");
  if (!key || key.includes("..")) return c.text("invalid key", 400);
  return withEdgeCache(
    c.req.path,
    { seconds: 31536000, immutable: true },
    async () => {
      const obj = await c.env.GAME_ASSETS.get(key);
      if (!obj) return c.text("not found", 404);
      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      if (!headers.has("content-type")) {
        if (key.endsWith(".webp")) headers.set("content-type", "image/webp");
        else if (key.endsWith(".ogg")) headers.set("content-type", "audio/ogg");
        else if (key.endsWith(".mp3")) headers.set("content-type", "audio/mpeg");
        else if (key.endsWith(".json")) headers.set("content-type", "application/json");
      }
      headers.set("Cache-Control", "public, max-age=31536000, immutable");
      return new Response(obj.body, { headers });
    },
    deferOf(c),
  );
});

export const onRequest = handle(app);
