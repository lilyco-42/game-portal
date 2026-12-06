import { useState, type FormEvent } from "react";
import { KeyRound, LogIn, Mail, ShieldCheck, UserPlus, X } from "lucide-react";

export interface AuthUser {
  id: string;
  username: string;
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
}

const MOJI_AUTH_BASE = "https://moji.lilyco42.top/api/account";

export function AuthModal({ open, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  if (!open) return null;

  const switchMode = (next: "login" | "register" | "reset") => {
    setMode(next);
    setError("");
    setNotice("");
  };

  const handleSendResetCode = async () => {
    setError("");
    setNotice("");
    if (!email.trim()) {
      setError("请先填写账号绑定的邮箱");
      return;
    }
    setSendingCode(true);
    try {
      const res = await fetch(`${MOJI_AUTH_BASE}/password/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "发送验证码失败");
      }
      setCodeSent(true);
      setNotice(data.message || "若该邮箱已绑定账号，重置验证码已发送（15 分钟内有效）");
    } catch (err) {
      setError(err instanceof Error ? err.message : "发送失败，请稍后重试");
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      if (mode === "reset") {
        const res = await fetch(`${MOJI_AUTH_BASE}/password/reset`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            email: email.trim(),
            code: resetCode.trim(),
            newPassword,
          }),
        });
        const data = (await res.json()) as { ok?: boolean; user?: AuthUser; error?: string };
        if (!res.ok || !data.ok || !data.user) {
          throw new Error(data.error || "重置密码失败，请检查验证码与新密码");
        }
        onSuccess(data.user);
        setEmail("");
        setResetCode("");
        setNewPassword("");
        setCodeSent(false);
        onClose();
        return;
      }

      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json()) as { ok?: boolean; user?: AuthUser; error?: string };
      if (!res.ok || !data.ok || !data.user) {
        throw new Error(data.error || "操作失败，请检查输入");
      }
      onSuccess(data.user);
      setUsername("");
      setPassword("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "网络错误");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="pass-card-shell w-full max-w-md rounded-2xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="m-0 flex items-center gap-2 text-base font-bold text-[var(--foreground)]">
              <ShieldCheck className="h-4.5 w-4.5 text-[var(--primary)]" />
              Lilyco / Moji 统一账号
            </h2>
            <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
              与 moji.lilyco42.top 共享同一账号，全站免登互通
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--secondary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-[var(--secondary)] p-1">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === "login"
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                : "text-[var(--muted-foreground)]"
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            登录
          </button>
          <button
            type="button"
            onClick={() => switchMode("register")}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === "register"
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                : "text-[var(--muted-foreground)]"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            注册
          </button>
          <button
            type="button"
            onClick={() => switchMode("reset")}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
              mode === "reset"
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                : "text-[var(--muted-foreground)]"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            忘记密码
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {mode === "reset" ? (
            <>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                账号绑定的邮箱
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="name@example.com"
                    className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm font-normal outline-none focus:border-[var(--primary)]"
                  />
                  <button
                    type="button"
                    disabled={sendingCode}
                    onClick={handleSendResetCode}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--primary)] disabled:opacity-50"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {sendingCode ? "发送中…" : codeSent ? "重发" : "发验证码"}
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold">
                8 位邮箱验证码
                <input
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="输入邮件中的 8 位验证码"
                  className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 font-mono text-sm uppercase tracking-wider outline-none focus:border-[var(--primary)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold">
                新密码（至少 12 位）
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="请输入至少 12 位新密码"
                  className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm font-normal outline-none focus:border-[var(--primary)]"
                />
              </label>
            </>
          ) : (
            <>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                用户名（3–24 位字母、数字或下划线）
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="例如 lilyco42"
                  className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm font-normal outline-none focus:border-[var(--primary)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold">
                密码{mode === "register" ? "（至少 12 位）" : ""}
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  placeholder={mode === "register" ? "请输入至少 12 位密码" : "请输入密码"}
                  className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm font-normal outline-none focus:border-[var(--primary)]"
                />
              </label>
            </>
          )}

          {notice && <p className="m-0 text-xs font-medium text-[var(--success)]">{notice}</p>}
          {error && <p className="m-0 text-xs font-medium text-[var(--rose)]">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 rounded-xl bg-[var(--primary)] py-2.5 text-sm font-semibold text-[var(--primary-foreground)] transition hover:opacity-90 disabled:opacity-50"
          >
            {loading
              ? "处理中…"
              : mode === "reset"
                ? "重置密码并自动登录"
                : mode === "login"
                  ? "登录并同步 Moji 身份"
                  : "注册 Lilyco 统一账号"}
          </button>
        </form>
      </div>
    </div>
  );
}
