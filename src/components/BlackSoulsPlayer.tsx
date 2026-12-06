import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Compass,
  Heart,
  Save,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { AuthUser } from "./AuthModal";

interface BsActor {
  id: number;
  name: string;
  nickname: string;
  description: string;
  face_url: string;
  initial_level: number;
}

interface BsEnemy {
  id: number;
  name: string;
  battler_name: string;
  battler_url: string;
  hp: number;
  mp: number;
  atk: number;
  def: number;
  agi: number;
  exp: number;
  gold: number;
  note: string;
}

interface BsSkill {
  id: number;
  name: string;
  description: string;
  mp_cost: number;
}

interface BsItem {
  id: number;
  name: string;
  description: string;
  price: number;
}

interface BsMap {
  id: number;
  name: string;
  width: number;
  height: number;
  bgm: string;
  dialogues: { event: string; lines: string[] }[];
}

interface BsDatabase {
  game_title: string;
  titles: { name: string; url: string }[];
  bgms: { name: string; url: string }[];
  actors: BsActor[];
  enemies: BsEnemy[];
  skills: BsSkill[];
  items: BsItem[];
  maps: BsMap[];
}

interface PlayerSave {
  level: number;
  souls: number;
  defeatedIds: number[];
  mapId: number;
}

export function BlackSoulsPlayer({
  user,
  onBack,
  onRequireLogin,
}: {
  user: AuthUser | null;
  onBack: () => void;
  onRequireLogin: () => void;
}) {
  const [db, setDb] = useState<BsDatabase | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"battle" | "explore" | "codex">("battle");
  const [bgmPlaying, setBgmPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Player RPG state
  const [level, setLevel] = useState(12);
  const [souls, setSouls] = useState(320);
  const [defeatedIds, setDefeatedIds] = useState<number[]>([]);
  const [saveNotice, setSaveNotice] = useState("");

  // Battle state
  const [enemyIdx, setEnemyIdx] = useState(0);
  const [playerHp, setPlayerHp] = useState(420);
  const [playerMp, setPlayerMp] = useState(120);
  const [enemyHp, setEnemyHp] = useState(300);
  const [log, setLog] = useState<string[]>(["踏入黑童话的迷雾……选择指令迎战魔物。"]);

  // Explore state
  const [mapIdx, setMapIdx] = useState(0);

  useEffect(() => {
    fetch("/api/blacksouls/db", { credentials: "omit" })
      .then((r) => {
        if (!r.ok) throw new Error("BLACK SOULS 资源加载中，请稍候刷新");
        return r.json() as Promise<BsDatabase>;
      })
      .then((data) => {
        setDb(data);
        const firstEnemy = data.enemies[0];
        if (firstEnemy) setEnemyHp(Math.max(80, firstEnemy.hp));
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "加载失败"));
  }, []);

  useEffect(() => {
    if (!user) return;
    fetch("/api/saves/blacksouls", { credentials: "include" })
      .then((r) => (r.ok ? (r.json() as Promise<{ ok?: boolean; data?: PlayerSave | null }>) : null))
      .then((res) => {
        if (res?.data) {
          setLevel(res.data.level || 12);
          setSouls(res.data.souls || 320);
          setDefeatedIds(Array.isArray(res.data.defeatedIds) ? res.data.defeatedIds : []);
        }
      })
      .catch(() => {});
  }, [user]);

  const maxHp = 260 + level * 20;
  const maxMp = 80 + level * 5;
  const playerAtk = 36 + level * 4;
  const currentEnemy = db?.enemies[enemyIdx] ?? null;
  const currentMap = db?.maps[mapIdx] ?? null;
  const battleSkills = useMemo(() => (db?.skills || []).slice(0, 4), [db]);

  const selectEnemy = (idx: number) => {
    if (!db) return;
    setEnemyIdx(idx);
    const e = db.enemies[idx];
    setEnemyHp(Math.max(80, e.hp));
    setPlayerHp(maxHp);
    setPlayerMp(maxMp);
    setLog([`遭遇了「${e.name}」（HP ${Math.max(80, e.hp)} / ATK ${e.atk}）！`]);
  };

  const act = (kind: "attack" | "skill" | "heal" | "guard", skill?: BsSkill) => {
    if (!currentEnemy || enemyHp <= 0 || playerHp <= 0) return;
    const nextLog: string[] = [];
    let newEnemyHp = enemyHp;
    let newPlayerHp = playerHp;
    let newPlayerMp = playerMp;
    let guardFactor = 1;

    if (kind === "attack") {
      const dmg = Math.max(12, Math.round(playerAtk * (0.9 + Math.random() * 0.3) - currentEnemy.def * 0.25));
      newEnemyHp = Math.max(0, enemyHp - dmg);
      nextLog.push(`你挥剑斩击「${currentEnemy.name}」，造成 ${dmg} 点伤害！`);
    } else if (kind === "skill" && skill) {
      const cost = Math.max(10, skill.mp_cost || 18);
      if (playerMp < cost) {
        setLog((prev) => ["MP 不足，无法释放技能！", ...prev].slice(0, 8));
        return;
      }
      newPlayerMp -= cost;
      const dmg = Math.max(25, Math.round(playerAtk * 1.75 - currentEnemy.def * 0.15));
      newEnemyHp = Math.max(0, enemyHp - dmg);
      nextLog.push(`释放「${skill.name}」（-${cost} MP），对「${currentEnemy.name}」造成 ${dmg} 点重创！`);
    } else if (kind === "heal") {
      const heal = Math.round(maxHp * 0.45);
      newPlayerHp = Math.min(maxHp, playerHp + heal);
      nextLog.push(`饮下原素瓶，恢复了 ${heal} 点生命值。`);
    } else if (kind === "guard") {
      guardFactor = 0.35;
      newPlayerMp = Math.min(maxMp, playerMp + 20);
      nextLog.push("举盾格挡，准备化解下一次攻击并回复 20 MP。");
    }

    if (newEnemyHp <= 0) {
      const gain = Math.max(50, currentEnemy.exp || 120);
      setSouls((s) => s + gain);
      setDefeatedIds((prev) => (prev.includes(currentEnemy.id) ? prev : [...prev, currentEnemy.id]));
      nextLog.push(`讨伐成功！获得 ${gain} 灵魂（可升级强化属性）。`);
    } else {
      const edmg = Math.max(
        8,
        Math.round((Math.max(20, currentEnemy.atk) * (0.85 + Math.random() * 0.3)) * guardFactor),
      );
      newPlayerHp = Math.max(0, newPlayerHp - edmg);
      nextLog.push(`「${currentEnemy.name}」反击，造成 ${edmg} 点伤害。`);
      if (newPlayerHp <= 0) {
        nextLog.push("你倒在了黑童话的迷雾中……点击「重新挑战」回到篝火。");
      }
    }

    setEnemyHp(newEnemyHp);
    setPlayerHp(newPlayerHp);
    setPlayerMp(newPlayerMp);
    setLog((prev) => [...nextLog.reverse(), ...prev].slice(0, 10));
  };

  const levelUp = () => {
    const cost = level * 40;
    if (souls < cost) return;
    setSouls((s) => s - cost);
    setLevel((l) => l + 1);
    setPlayerHp(maxHp + 20);
    setPlayerMp(maxMp + 5);
    setLog((prev) => [`在篝火升级至 Lv.${level + 1}！生命与攻击大幅提升。`, ...prev].slice(0, 10));
  };

  const syncCloudSave = async () => {
    if (!user) {
      onRequireLogin();
      return;
    }
    setSaveNotice("正在同步云存档…");
    try {
      const res = await fetch("/api/saves/blacksouls", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ level, souls, defeatedIds, mapId: currentMap?.id || 1 }),
      });
      if (!res.ok) throw new Error("保存失败");
      setSaveNotice(`已同步至 @${user.username} 的 Lilyco 云存档`);
    } catch {
      setSaveNotice("云存档同步失败，请稍后重试");
    }
  };

  const toggleBgm = () => {
    if (!audioRef.current) return;
    if (bgmPlaying) {
      audioRef.current.pause();
      setBgmPlaying(false);
    } else {
      audioRef.current.play().then(() => setBgmPlaying(true)).catch(() => {});
    }
  };

  if (err) {
    return (
      <div className="mx-auto max-w-4xl p-6 text-center">
        <p className="text-sm text-[var(--rose)]">{err}</p>
        <button type="button" onClick={onBack} className="mt-4 rounded-xl bg-[var(--secondary)] px-4 py-2 text-xs font-semibold">
          返回游戏大厅
        </button>
      </div>
    );
  }

  if (!db) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <div className="pass-card-shell h-[480px] animate-pulse rounded-2xl" />
      </div>
    );
  }

  const titleArt = db.titles.find((t) => t.name.toLowerCase() !== "black")?.url || db.titles[0]?.url || "";

  return (
    <div className="mx-auto max-w-6xl px-4 py-5">
      {db.bgms[0] && <audio ref={audioRef} src={db.bgms[0].url} loop preload="none" />}

      {/* Top Game Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-1.5 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回大厅
          </button>
          <div>
            <h2 className="m-0 text-sm font-bold">{db.game_title || "BLACK SOULSⅡ"}</h2>
            <p className="m-0 text-[11px] text-[var(--muted-foreground)]">
              RGSS3 Web 引擎 · Lv.{level} · 灵魂 {souls} · 已讨伐 {defeatedIds.length}/{db.enemies.length}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={levelUp}
            disabled={souls < level * 40}
            className="inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-[var(--amber)] disabled:opacity-40"
          >
            <Sparkles className="h-3.5 w-3.5" />
            篝火升级 ({level * 40} 魂)
          </button>
          {db.bgms[0] && (
            <button
              type="button"
              onClick={toggleBgm}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-1.5 text-xs font-semibold"
            >
              {bgmPlaying ? <Volume2 className="h-3.5 w-3.5 text-[var(--success)]" /> : <VolumeX className="h-3.5 w-3.5" />}
              BGM
            </button>
          )}
          <button
            type="button"
            onClick={syncCloudSave}
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-[var(--primary-foreground)]"
          >
            <Save className="h-3.5 w-3.5" />
            云存档
          </button>
        </div>
      </div>

      {saveNotice && <p className="mb-3 text-xs text-[var(--success)]">{saveNotice}</p>}

      {/* Mode Switcher */}
      <div className="mb-4 flex gap-2">
        {[
          { id: "battle", label: "灵魂 Boss 战", icon: Swords },
          { id: "explore", label: `区域与剧情 (${db.maps.length})`, icon: Compass },
          { id: "codex", label: "角色与图鉴", icon: BookOpen },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id as "battle" | "explore" | "codex")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === id
                ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                : "border border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Playable Souls Turn-Based Battle */}
      {tab === "battle" && currentEnemy && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="pass-card-shell overflow-hidden rounded-2xl lg:col-span-2">
            <div
              className="relative flex min-h-[300px] flex-col items-center justify-center bg-cover bg-center p-6"
              style={{
                backgroundImage: titleArt
                  ? `linear-gradient(rgba(10,12,20,0.75), rgba(10,12,20,0.88)), url(${titleArt})`
                  : undefined,
              }}
            >
              <div className="mb-3 w-full max-w-md">
                <div className="mb-1 flex justify-between text-xs font-bold text-white">
                  <span className="flex items-center gap-1">
                    <Skull className="h-3.5 w-3.5 text-rose-400" />
                    {currentEnemy.name}
                  </span>
                  <span className="font-mono">
                    HP {enemyHp} / {Math.max(80, currentEnemy.hp)}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full bg-rose-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, (enemyHp / Math.max(80, currentEnemy.hp)) * 100)}%` }}
                  />
                </div>
              </div>

              {currentEnemy.battler_url && (
                <img
                  src={currentEnemy.battler_url}
                  alt={currentEnemy.name}
                  loading="lazy"
                  decoding="async"
                  className={`max-h-[210px] object-contain transition duration-300 ${
                    enemyHp <= 0 ? "scale-90 opacity-20 grayscale" : "opacity-100"
                  }`}
                />
              )}
            </div>

            {/* Player HUD & Controls */}
            <div className="border-t border-[var(--border)] p-4">
              <div className="mb-3 grid grid-cols-2 gap-3">
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span>HP</span>
                    <span className="font-mono">{playerHp}/{maxHp}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--secondary)]">
                    <div className="h-full bg-emerald-500 transition-all" style={{ width: `${(playerHp / maxHp) * 100}%` }} />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span>MP</span>
                    <span className="font-mono">{playerMp}/{maxMp}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--secondary)]">
                    <div className="h-full bg-sky-500 transition-all" style={{ width: `${(playerMp / maxMp) * 100}%` }} />
                  </div>
                </div>
              </div>

              <div className="mb-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => act("attack")} disabled={enemyHp <= 0 || playerHp <= 0} className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40">
                  <Swords className="h-3.5 w-3.5" /> 斩击
                </button>
                <button type="button" onClick={() => act("guard")} disabled={enemyHp <= 0 || playerHp <= 0} className="inline-flex items-center gap-1 rounded-xl bg-[var(--secondary)] px-3.5 py-2 text-xs font-semibold disabled:opacity-40">
                  <Shield className="h-3.5 w-3.5" /> 格挡回蓝
                </button>
                <button type="button" onClick={() => act("heal")} disabled={enemyHp <= 0 || playerHp <= 0} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40">
                  <Heart className="h-3.5 w-3.5" /> 原素瓶
                </button>
                {battleSkills.map((sk) => (
                  <button
                    key={sk.id}
                    type="button"
                    disabled={enemyHp <= 0 || playerHp <= 0}
                    onClick={() => act("skill", sk)}
                    className="rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-xs font-semibold hover:border-[var(--primary)] disabled:opacity-40"
                  >
                    {sk.name} ({Math.max(10, sk.mp_cost || 18)}MP)
                  </button>
                ))}
                {(enemyHp <= 0 || playerHp <= 0) && (
                  <button
                    type="button"
                    onClick={() => selectEnemy(enemyIdx)}
                    className="rounded-xl bg-[var(--primary)] px-3.5 py-2 text-xs font-semibold text-[var(--primary-foreground)]"
                  >
                    重新挑战
                  </button>
                )}
              </div>

              <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl bg-[var(--background)] p-3 font-mono text-xs text-[var(--muted-foreground)]">
                {log.map((line, i) => (
                  <div key={i} className={i === 0 ? "text-[var(--foreground)]" : ""}>
                    › {line}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Enemy Selector */}
          <div className="pass-card-shell max-h-[540px] overflow-y-auto rounded-2xl p-3">
            <h3 className="mb-2 px-1 text-xs font-bold text-[var(--muted-foreground)]">
              选择讨伐魔物 / Boss（共 {db.enemies.length}）
            </h3>
            <div className="space-y-1">
              {db.enemies.map((e, i) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => selectEnemy(i)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                    i === enemyIdx
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                      : "hover:bg-[var(--secondary)]"
                  }`}
                >
                  <span className="truncate font-semibold">
                    {defeatedIds.includes(e.id) ? "✓ " : ""}
                    {e.name}
                  </span>
                  <span className="shrink-0 font-mono opacity-75">HP {Math.max(80, e.hp)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Map & Real NPC Dialogues */}
      {tab === "explore" && currentMap && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="pass-card-shell max-h-[540px] overflow-y-auto rounded-2xl p-3">
            <h3 className="mb-2 px-1 text-xs font-bold text-[var(--muted-foreground)]">探索区域（MapInfos）</h3>
            <div className="space-y-1">
              {db.maps.map((m, i) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMapIdx(i)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs ${
                    i === mapIdx ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "hover:bg-[var(--secondary)]"
                  }`}
                >
                  <span className="truncate font-semibold">{m.name}</span>
                  <span className="font-mono opacity-70">{m.dialogues.length} 段</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pass-card-shell rounded-2xl p-4 lg:col-span-2">
            <div className="mb-3 flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <h3 className="m-0 text-base font-bold">{currentMap.name}</h3>
                <p className="m-0 text-xs text-[var(--muted-foreground)]">
                  地图尺寸 {currentMap.width}×{currentMap.height} {currentMap.bgm ? `· BGM: ${currentMap.bgm}` : ""}
                </p>
              </div>
            </div>
            {currentMap.dialogues.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--muted-foreground)]">该区域暂无直接对话事件，可切换其他区域探索剧情。</p>
            ) : (
              <div className="space-y-3">
                {currentMap.dialogues.map((d, idx) => (
                  <div key={idx} className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5">
                    <div className="mb-1.5 text-xs font-bold text-[var(--primary)]">{d.event}</div>
                    <div className="space-y-1 text-xs leading-relaxed text-[var(--foreground)]">
                      {d.lines.map((ln, j) => (
                        <p key={j} className="m-0">{ln}</p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Actors & Items Codex */}
      {tab === "codex" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="pass-card-shell rounded-2xl p-4">
            <h3 className="mb-3 text-sm font-bold">角色档案（Actors.rvdata2）</h3>
            <div className="space-y-2.5">
              {db.actors.map((a) => (
                <div key={a.id} className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{a.name} {a.nickname && <span className="text-[var(--muted-foreground)]">· {a.nickname}</span>}</span>
                    <span className="font-mono text-[var(--primary)]">Lv.{a.initial_level}</span>
                  </div>
                  {a.description && <p className="mt-1 mb-0 text-xs text-[var(--muted-foreground)]">{a.description}</p>}
                </div>
              ))}
            </div>
          </div>

          <div className="pass-card-shell rounded-2xl p-4">
            <h3 className="mb-3 text-sm font-bold">道具与遗物（Items.rvdata2）</h3>
            <div className="space-y-2">
              {db.items.map((it) => (
                <div key={it.id} className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{it.name}</span>
                    {it.price > 0 && <span className="font-mono text-[var(--amber)]">{it.price} 魂</span>}
                  </div>
                  {it.description && <p className="mt-1 mb-0 text-xs text-[var(--muted-foreground)]">{it.description}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
