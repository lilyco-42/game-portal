import { lazy, Suspense, useEffect, useState } from "react";
import {
  Cpu,
  ExternalLink,
  Gamepad2,
  LogIn,
  LogOut,
  Play,
  RotateCw,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import type { AuthUser } from "./components/AuthModal";

const AuthModal = lazy(() =>
  import("./components/AuthModal").then((m) => ({ default: m.AuthModal })),
);
const BlackSoulsPlayer = lazy(() =>
  import("./components/BlackSoulsPlayer").then((m) => ({ default: m.BlackSoulsPlayer })),
);

interface GameEntry {
  id: "senren" | "blacksouls";
  serial: string;
  title: string;
  subtitle: string;
  engine: string;
  badge: string;
  accent: string;
  stats: { label: string; value: string }[];
  description: string;
  tags: string[];
}

const GAMES: GameEntry[] = [
  {
    id: "senren",
    serial: "LYC-YUZU-01",
    title: "千恋＊万花",
    subtitle: "YuzuSoft · 视觉小说完整 WASM 运行时",
    engine: "yuzu-wasm (Rust → WASM)",
    badge: "WASM 完整可玩",
    accent: "from-rose-500/25 via-indigo-500/20 to-sky-500/25",
    stats: [
      { label: "引擎内核", value: "yuzu-wasm 499KB" },
      { label: "剧情剧本", value: "191 章节 / 47 选择点" },
      { label: "资源存储", value: "Cloudflare R2 + IDB" },
      { label: "特性", value: "立绘多层表情 / 7 结局" },
    ],
    description:
      "基于纯 Rust 编译的 yuzu-wasm 跨平台视觉小说引擎，支持标题屏、章节导航、47 个分支选择点、立绘多层表情合成、BGM 与存档读档。",
    tags: ["WASM", "KiriKiri", "视觉小说", "立绘合成"],
  },
  {
    id: "blacksouls",
    serial: "LYC-RGSS-02",
    title: "BLACK SOULSⅡ 红的旅途",
    subtitle: "RPG Maker VX Ace · Web RGSS3 灵魂引擎",
    engine: "yuzu-rgss3 + Web RPG",
    badge: "在线探索 & Boss 战",
    accent: "from-red-600/25 via-zinc-900/50 to-amber-500/20",
    stats: [
      { label: "引擎内核", value: "RGSS3 Marshal Web" },
      { label: "真实数据", value: "25 区域 / 40 魔物" },
      { label: "云端能力", value: "Lilyco 账号云存档" },
      { label: "玩法", value: "Boss 回合战 + 剧情探索" },
    ],
    description:
      "直接解析原版 Data/*.rvdata2（角色、魔物、技能、物品、25 个区域地图与 NPC 对话事件），内置灵魂回合制 Boss 战、篝火升级、原声 BGM 与统一账号云存档。",
    tags: ["RGSS3", "黑童话", "回合制", "云存档"],
  },
];

export default function App() {
  const [activeGame, setActiveGame] = useState<"lobby" | "senren" | "blacksouls">("lobby");
  const [flippedMap, setFlippedMap] = useState<Record<string, boolean>>({});
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    fetch("/api/auth/session", { credentials: "include" })
      .then((r) => (r.ok ? (r.json() as Promise<{ ok?: boolean; user?: AuthUser | null }>) : null))
      .then((d) => {
        if (d?.ok && d.user) setUser(d.user);
      })
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => {});
    setUser(null);
  };

  if (activeGame === "senren") {
    return (
      <div className="flex h-dvh flex-col bg-black">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0f1320] px-3 py-2 text-xs text-white">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveGame("lobby")}
              className="shrink-0 whitespace-nowrap rounded-lg bg-white/10 px-2.5 py-1 font-semibold hover:bg-white/20"
            >
              ← 大厅
            </button>
            <span className="truncate font-bold">千恋＊万花 · yuzu-wasm</span>
          </div>
          <a
            href="/yuzu/index.html"
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sky-300 hover:underline"
          >
            全屏 <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <iframe
          src="/yuzu/index.html"
          title="千恋万花 WASM 播放器"
          className="w-full flex-1 border-0"
          allow="autoplay; fullscreen"
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--background)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => setActiveGame("lobby")}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)]">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight">Lilyco Game</span>
                <span className="rounded-full bg-[var(--secondary)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--primary)]">
                  game.lilyco42.top
                </span>
              </div>
              <p className="m-0 text-[11px] text-[var(--muted-foreground)]">
                Rust WASM 引擎 · Cloudflare R2 边缘流式游戏大厅
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <a
              href="https://moji.lilyco42.top"
              className="hidden rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2 text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] sm:inline-flex"
            >
              墨页 Moji
            </a>
            <a
              href="https://cutout.lilyco42.top"
              className="hidden rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2 text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] sm:inline-flex"
            >
              抠图月卡
            </a>
            {user ? (
              <div className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 text-xs font-semibold">
                <User className="h-3.5 w-3.5 text-[var(--primary)]" />
                <span>@{user.username}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="退出登录"
                  className="ml-0.5 text-[var(--muted-foreground)] hover:text-[var(--rose)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-foreground)]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Lilyco 统一登录
              </button>
            )}
          </div>
        </div>
      </header>

      {activeGame === "blacksouls" ? (
        <Suspense fallback={<div className="p-8 text-center text-xs text-[var(--muted-foreground)]">正在加载 BLACK SOULS 引擎…</div>}>
          <BlackSoulsPlayer
            user={user}
            onBack={() => setActiveGame("lobby")}
            onRequireLogin={() => setAuthOpen(true)}
          />
        </Suspense>
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="m-0 text-2xl font-bold tracking-tight">在线游戏通行证 · Game Pass</h1>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                点击卡面 3D 翻转查看引擎规格与资源详情，点击「立即游玩」直接在浏览器启动 WASM 运行时。
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--secondary)] px-3 py-1 text-xs text-[var(--muted-foreground)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" />
              全站共用 Moji / Lilyco 统一账号与云存档
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {GAMES.map((g) => {
              const flipped = Boolean(flippedMap[g.id]);
              return (
                <article
                  key={g.id}
                  className={`flip-scene ${flipped ? "is-flipped" : ""}`}
                >
                  {/* FRONT */}
                  <div
                    aria-hidden={flipped}
                    className={`flip-face pass-card-shell overflow-hidden rounded-2xl ${flipped ? "pointer-events-none" : ""}`}
                  >
                    <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
                      <div className="flex items-center gap-2 font-mono text-xs text-[var(--muted-foreground)]">
                        <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                        <span>{g.serial}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[var(--secondary)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
                          {g.badge}
                        </span>
                        <button
                          type="button"
                          onClick={() => setFlippedMap((m) => ({ ...m, [g.id]: true }))}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--secondary)] px-2.5 py-0.5 text-[11px] font-semibold"
                        >
                          <RotateCw className="h-3 w-3" />
                          详情
                        </button>
                      </div>
                    </div>

                    <div
                      onClick={() => setFlippedMap((m) => ({ ...m, [g.id]: true }))}
                      className={`cursor-pointer bg-gradient-to-br ${g.accent} px-6 py-10`}
                    >
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1 font-mono text-[11px] text-sky-300">
                        <Cpu className="h-3 w-3" />
                        {g.engine}
                      </div>
                      <h2 className="mt-3 mb-1 text-2xl font-extrabold text-white">{g.title}</h2>
                      <p className="m-0 text-xs text-white/80">{g.subtitle}</p>
                      <div className="mt-5 flex flex-wrap gap-1.5">
                        {g.tags.map((t) => (
                          <span key={t} className="rounded-full bg-black/40 px-2.5 py-0.5 text-[11px] text-white/90">
                            #{t}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--card)] px-4 py-3.5">
                      <span className="text-xs text-[var(--muted-foreground)]">
                        点击卡面翻看引擎参数
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveGame(g.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-[var(--primary-foreground)] transition hover:opacity-90"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        立即在线游玩
                      </button>
                    </div>
                  </div>

                  {/* BACK */}
                  <div
                    aria-hidden={!flipped}
                    onClick={(e) => {
                      if (!(e.target as HTMLElement).closest("button, a")) {
                        setFlippedMap((m) => ({ ...m, [g.id]: false }));
                      }
                    }}
                    className={`flip-back pass-card-shell flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl ${flipped ? "" : "pointer-events-none"}`}
                  >
                    <div>
                      <div className="flex items-center justify-between bg-black/80 px-4 py-3 text-white">
                        <span className="font-mono text-xs text-sky-300">PASS · {g.serial}</span>
                        <button
                          type="button"
                          onClick={() => setFlippedMap((m) => ({ ...m, [g.id]: false }))}
                          className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px]"
                        >
                          <RotateCw className="h-3 w-3" />
                          正面
                        </button>
                      </div>
                      <div className="space-y-3 p-4">
                        <div className="grid grid-cols-2 gap-2">
                          {g.stats.map((st) => (
                            <div key={st.label} className="rounded-xl border border-[var(--border)] bg-[var(--secondary)]/60 p-2.5">
                              <div className="text-[10.5px] text-[var(--muted-foreground)]">{st.label}</div>
                              <div className="mt-0.5 font-mono text-xs font-bold">{st.value}</div>
                            </div>
                          ))}
                        </div>
                        <p className="m-0 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-xs leading-relaxed text-[var(--foreground)]">
                          {g.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end border-t border-[var(--border)] bg-[var(--card)] p-3">
                      <button
                        type="button"
                        onClick={() => setActiveGame(g.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-[var(--primary-foreground)]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        立即在线游玩
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </main>
      )}

      <Suspense fallback={null}>
        {authOpen && (
          <AuthModal
            open={authOpen}
            onClose={() => setAuthOpen(false)}
            onSuccess={(u) => setUser(u)}
          />
        )}
      </Suspense>
    </div>
  );
}
