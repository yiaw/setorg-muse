import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Agent,
  AgentStatus,
  RouteLogEntry,
  TaskMessage,
  createAdapter,
} from "./adapter";

const adapter = createAdapter();

type View = "chat" | "route";
type StatusFilter = "all" | AgentStatus;

const STATUS_LABEL: Record<AgentStatus, string> = {
  ready: "Siap",
  busy: "Sibuk",
  offline: "Offline",
};

const EVENT_LABEL: Record<RouteLogEntry["event"], string> = {
  dispatched: "Terkirim",
  replied: "Balasan",
  failed: "Gagal",
  status: "Status",
  added: "Baru",
};

const AVATAR_COLORS = ["#257a49", "#b5443a", "#a04a70", "#2a728e", "#6f549c", "#8f5c22", "#406b45", "#87543f"];

function avatarColor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  const time = date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  if (sameDay) return time;
  return `${date.toLocaleDateString("id-ID", { day: "numeric", month: "short" })} ${time}`;
}

function lastSeenLabel(agent: Agent): string {
  if (agent.status === "ready") return "Siaga, langsung balas";
  if (agent.status === "busy") return "Sedang mengerjakan tugas";
  return `Terakhir terlihat ${formatTime(agent.lastSeenAt)}`;
}

export default function App() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [messages, setMessages] = useState<TaskMessage[]>([]);
  const [log, setLog] = useState<RouteLogEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<View>("chat");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showWebview, setShowWebview] = useState(false);
  const [mobileThread, setMobileThread] = useState(false);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selectedId;

  const selected = agents.find((a) => a.id === selectedId) ?? null;

  const refresh = useCallback(async (keepSelection?: string, forceSelection = false) => {
    const [agentList, routeLog] = await Promise.all([
      adapter.listAgents(),
      adapter.listRouteLog(),
    ]);
    setAgents(agentList);
    setLog(routeLog);
    // A late refresh must not yank the user back to an agent they already
    // left while a task was in flight.
    const current = selectedRef.current;
    const target =
      !forceSelection && current && agentList.some((a) => a.id === current)
        ? current
        : keepSelection && agentList.some((a) => a.id === keepSelection)
          ? keepSelection
          : agentList[0]?.id ?? null;
    setSelectedId(target);
    if (target) setMessages(await adapter.listMessages(target));
    else setMessages([]);
  }, []);

  useEffect(() => {
    refresh()
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Gagal memuat data agen."),
      )
      .finally(() => setLoading(false));
  }, [refresh]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ block: "end" });
  }, [messages, mobileThread]);

  const counts = useMemo(
    () => ({
      all: agents.length,
      ready: agents.filter((a) => a.status === "ready").length,
      busy: agents.filter((a) => a.status === "busy").length,
      offline: agents.filter((a) => a.status === "offline").length,
    }),
    [agents],
  );

  const visibleAgents = agents.filter((agent) => {
    const matchesQuery =
      agent.name.toLowerCase().includes(query.toLowerCase()) ||
      agent.role.toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (filter === "all" || agent.status === filter);
  });

  async function selectAgent(agent: Agent) {
    setSelectedId(agent.id);
    setView("chat");
    setMobileThread(true);
    setError(null);
    try {
      setMessages(await adapter.listMessages(agent.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat utas.");
    }
  }

  async function handleSend(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !selected || sending) return;
    setDraft("");
    setSending(true);
    setError(null);
    const optimistic: TaskMessage = {
      id: `pending-${Date.now()}`,
      agentId: selected.id,
      direction: "sent",
      body,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setAgents((prev) =>
      prev.map((a) => (a.id === selected.id ? { ...a, status: "busy" } : a)),
    );
    try {
      await adapter.sendTask(selected.id, body);
      await refresh(selected.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tugas gagal terkirim.");
      await refresh(selected.id).catch(() => undefined);
    } finally {
      setSending(false);
    }
  }

  async function handleReset() {
    if (!adapter.reset) return;
    if (!window.confirm("Atur ulang data demo? Tugas dan agen tambahanmu di browser ini akan hilang.")) {
      return;
    }
    await adapter.reset();
    setMobileThread(false);
    setSelectedId(null);
    selectedRef.current = null;
    await refresh(undefined, true);
  }

  async function handleDelete(agent: Agent) {
    if (!window.confirm(`Hapus ${agent.name}? Utas dan log agen ini ikut terhapus.`)) return;
    try {
      await adapter.deleteAgent(agent.id);
      setShowProfile(false);
      setMenuOpen(false);
      setMobileThread(false);
      setSelectedId(null);
      selectedRef.current = null;
      await refresh(undefined, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus agen.");
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">S</span>
          <div>
            <h1>SETORG Muse</h1>
            <p>Pusat kendali agen</p>
          </div>
        </div>
        <div className="topbar-actions">
          {adapter.mode === "demo" && <span className="demo-badge">Mode demo</span>}
          {adapter.reset && (
            <button type="button" className="ghost-button" onClick={handleReset}>
              Atur ulang demo
            </button>
          )}
          <button type="button" className="primary-button" onClick={() => setShowAdd(true)}>
            Tambah agen
          </button>
        </div>
      </header>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <span className="error-actions">
            <button
              type="button"
              onClick={() => {
                setError(null);
                refresh().catch((err: unknown) =>
                  setError(err instanceof Error ? err.message : "Gagal memuat data agen."),
                );
              }}
            >
              Coba lagi
            </button>
            <button type="button" onClick={() => setError(null)} aria-label="Tutup pesan error">
              Tutup
            </button>
          </span>
        </div>
      )}

      <main className={`layout ${mobileThread ? "thread-open" : ""}`}>
        <section className="roster" aria-label="Daftar agen">
          <div className="roster-head">
            <h2>Agen</h2>
            <p>
              {counts.ready} siap, {counts.busy} sibuk, {counts.offline} offline
            </p>
            <button
              type="button"
              className="ghost-button route-shortcut"
              onClick={() => {
                setView("route");
                setMobileThread(true);
              }}
            >
              Rute kerja
            </button>
          </div>
          <label className="search">
            <span className="visually-hidden">Cari agen</span>
            <input
              type="search"
              placeholder="Cari agen atau peran"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="filter-row" role="group" aria-label="Saring menurut status">
            {(
              [
                ["all", `Semua ${counts.all}`],
                ["ready", `Siap ${counts.ready}`],
                ["busy", `Sibuk ${counts.busy}`],
                ["offline", `Offline ${counts.offline}`],
              ] as [StatusFilter, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={filter === value ? "chip chip-active" : "chip"}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="empty-state">Memuat daftar agen...</p>
          ) : visibleAgents.length === 0 ? (
            <div className="empty-state">
              <p>Tidak ada agen yang cocok.</p>
              <button
                type="button"
                className="ghost-button"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
              >
                Bersihkan saringan
              </button>
            </div>
          ) : (
            <ul className="agent-list">
              {visibleAgents.map((agent) => (
                <li key={agent.id}>
                  <button
                    type="button"
                    className={agent.id === selectedId ? "agent-row agent-row-active" : "agent-row"}
                    onClick={() => selectAgent(agent)}
                    aria-current={agent.id === selectedId ? "true" : undefined}
                  >
                    <span
                      className="avatar"
                      style={{ backgroundColor: avatarColor(agent.name) }}
                      aria-hidden="true"
                    >
                      {agent.name.slice(0, 1).toUpperCase()}
                      <span className={`status-dot status-${agent.status}`} />
                    </span>
                    <span className="agent-meta">
                      <span className="agent-name">
                        {agent.name}
                        <span className="agent-role">{agent.role}</span>
                      </span>
                      <span className="agent-status">{lastSeenLabel(agent)}</span>
                    </span>
                    <span className="agent-time">{formatTime(agent.lastSeenAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel" aria-label={view === "chat" ? "Utas tugas" : "Log rute kerja"}>
          <div className="panel-tabs" role="group" aria-label="Tampilan panel">
            <button
              type="button"
              aria-pressed={view === "chat"}
              className={view === "chat" ? "tab tab-active" : "tab"}
              onClick={() => setView("chat")}
            >
              Chat
            </button>
            <button
              type="button"
              aria-pressed={view === "route"}
              className={view === "route" ? "tab tab-active" : "tab"}
              onClick={() => setView("route")}
            >
              Rute kerja
            </button>
          </div>

          {view === "chat" ? (
            selected ? (
              <>
                <div className="thread-head">
                  <button
                    type="button"
                    className="back-button"
                    onClick={() => setMobileThread(false)}
                    aria-label="Kembali ke daftar agen"
                  >
                    &#8592;
                  </button>
                  <button
                    type="button"
                    className="profile-link"
                    onClick={() => setShowProfile(true)}
                    aria-label={`Lihat profil ${selected.name}`}
                  >
                    <span
                      className="avatar avatar-small"
                      style={{ backgroundColor: avatarColor(selected.name) }}
                      aria-hidden="true"
                    >
                      {selected.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="profile-link-meta">
                      <span className="profile-link-name">{selected.name}</span>
                      <span className="profile-link-status">
                        {selected.status === "ready"
                          ? "online"
                          : selected.status === "busy"
                            ? "sedang mengerjakan tugas"
                            : `terakhir terlihat ${formatTime(selected.lastSeenAt)}`}
                      </span>
                    </span>
                  </button>
                  <div className="menu-wrap">
                    <button
                      type="button"
                      className="dots-button"
                      aria-haspopup="menu"
                      aria-expanded={menuOpen}
                      aria-label={`Menu ${selected.name}`}
                      onClick={() => setMenuOpen((open) => !open)}
                    >
                      &#8942;
                    </button>
                    {menuOpen && (
                      <div className="menu" role="menu">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            setShowProfile(true);
                          }}
                        >
                          Lihat profil
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            setShowWebview(true);
                          }}
                        >
                          Buka muse.ai
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="menu-danger"
                          onClick={() => void handleDelete(selected)}
                        >
                          Hapus agen
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="thread" aria-live="polite">
                  {messages.length === 0 ? (
                    <p className="empty-state">
                      Belum ada tugas untuk {selected.name}. Tulis tugas pertamamu di bawah.
                    </p>
                  ) : (
                    messages.map((message) => (
                      <article
                        key={message.id}
                        className={message.direction === "sent" ? "bubble bubble-sent" : "bubble"}
                      >
                        <p>{message.body}</p>
                        <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                      </article>
                    ))
                  )}
                  {sending && <p className="typing">{selected.name} sedang mengerjakan...</p>}
                  <div ref={threadEndRef} />
                </div>
                <form className="composer" onSubmit={handleSend}>
                  <label className="visually-hidden" htmlFor="task-input">
                    Tulis tugas untuk {selected.name}
                  </label>
                  <textarea
                    id="task-input"
                    rows={1}
                    placeholder="Tulis tugas"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                  />
                  <button
                    type="submit"
                    className="send-button"
                    disabled={sending || draft.trim().length === 0}
                    aria-label={sending ? "Mengirim tugas" : "Kirim tugas"}
                    title="Kirim tugas"
                  >
                    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                      <path
                        d="M3 11.5 21 3l-6.5 18-3.2-7.3L3 11.5Z"
                        fill="currentColor"
                      />
                    </svg>
                  </button>
                </form>
              </>
            ) : (
              <p className="empty-state">Pilih agen dari daftar untuk mulai mengirim tugas.</p>
            )
          ) : (
            <div className="route-log">
              {log.length === 0 ? (
                <p className="empty-state">Belum ada aktivitas. Kirim tugas pertama untuk mengisi log ini.</p>
              ) : (
                <ol>
                  {log.map((entry) => {
                    const agent = agents.find((a) => a.id === entry.agentId);
                    return (
                      <li key={entry.id}>
                        <button
                          type="button"
                          className="log-row"
                          onClick={() => {
                            if (agent) {
                              setView("chat");
                              void selectAgent(agent);
                            }
                          }}
                          disabled={!agent}
                        >
                          <span className={`event-tag event-${entry.event}`}>
                            {EVENT_LABEL[entry.event]}
                          </span>
                          <span className="log-meta">
                            <strong>{agent?.name ?? "Agen terhapus"}</strong>
                            <span>{entry.detail}</span>
                          </span>
                          <time dateTime={entry.createdAt}>{formatTime(entry.createdAt)}</time>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          )}
        </section>
      </main>

      <nav className="bottom-nav" aria-label="Navigasi utama">
        <button
          type="button"
          className={!mobileThread ? "bottom-nav-item bottom-nav-active" : "bottom-nav-item"}
          aria-current={!mobileThread ? "page" : undefined}
          onClick={() => setMobileThread(false)}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4V5Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/></svg>
          Agen
        </button>
        <button
          type="button"
          className={mobileThread && view === "route" ? "bottom-nav-item bottom-nav-active" : "bottom-nav-item"}
          aria-current={mobileThread && view === "route" ? "page" : undefined}
          onClick={() => {
            setView("route");
            setMobileThread(true);
          }}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" strokeWidth="2"/><circle cx="18" cy="6" r="3" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M8.5 15.5 15.5 8.5" stroke="currentColor" strokeWidth="2"/></svg>
          Rute kerja
        </button>
        <button
          type="button"
          className="bottom-nav-item"
          onClick={() => setShowAdd(true)}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/></svg>
          Tambah
        </button>
      </nav>

      <footer className="footer">
        <p>
          SETORG Muse, open source lisensi MIT. Mode demo memakai data contoh lokal, bukan akun
          sungguhan.
        </p>
      </footer>

      {showProfile && selected && (
        <ProfileDialog
          agent={selected}
          onClose={() => setShowProfile(false)}
          onOpenWebview={() => {
            setShowProfile(false);
            setShowWebview(true);
          }}
          onDelete={() => void handleDelete(selected)}
          onSaved={async () => {
            setShowProfile(false);
            await refresh(selected.id, true);
          }}
        />
      )}

      {showWebview && <WebviewOverlay onClose={() => setShowWebview(false)} />}

      {showAdd && (
        <AddAgentDialog
          onClose={() => setShowAdd(false)}
          onAdded={async (agent) => {
            setShowAdd(false);
            await refresh(agent.id, true);
            setView("chat");
            setMobileThread(true);
          }}
        />
      )}
    </div>
  );
}

function AddAgentDialog({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: (agent: Agent) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    nameRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "Tab") {
        const dialog = document.querySelector(".dialog");
        const focusable = dialog?.querySelectorAll<HTMLElement>(
          "button:not(:disabled), input:not(:disabled)",
        );
        if (!focusable || focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (endpoint.trim()) {
      try {
        new URL(endpoint.trim());
      } catch {
        setFormError("Alamat endpoint tidak valid. Kosongkan saja kalau belum punya backend.");
        return;
      }
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const agent = await adapter.addAgent({
        name: name.trim() || undefined,
        role: role.trim() || undefined,
        endpoint: endpoint.trim() || undefined,
      });
      await onAdded(agent);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menambah agen.");
      setSubmitting(false);
    }
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-agent-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="add-agent-title">Tambah agen</h2>
        <p className="dialog-note">
          Nama dan peran boleh dikosongkan: nama manusia dari daftar yang disediakan akan dipakai
          otomatis. Aplikasi ini tidak membuat akun dan tidak menyimpan kredensial provider.
        </p>
        <form onSubmit={handleSubmit}>
          <label htmlFor="agent-name">Nama agen (opsional)</label>
          <input
            id="agent-name"
            ref={nameRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Kosongkan untuk nama otomatis"
          />
          <label htmlFor="agent-role">Peran (opsional)</label>
          <input
            id="agent-role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Contoh: Riset, Coding, QA"
          />
          <label htmlFor="agent-endpoint">Endpoint backend (opsional)</label>
          <input
            id="agent-endpoint"
            type="url"
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            placeholder="https://servermu.example"
            aria-describedby="endpoint-note"
          />
          <p className="field-note" id="endpoint-note">
            Jangan masukkan token ke alamat ini. Di mode demo alamat hanya disimpan lokal dan
            belum dipakai menghubungi server.
          </p>
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <div className="dialog-actions">
            <button type="button" className="ghost-button" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="primary-button" disabled={submitting}>
              {submitting ? "Menyimpan" : "Simpan agen"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ProfileDialog({
  agent,
  onClose,
  onOpenWebview,
  onDelete,
  onSaved,
}: {
  agent: Agent;
  onClose: () => void;
  onOpenWebview: () => void;
  onDelete: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(agent.name);
  const [role, setRole] = useState(agent.role);
  const [endpoint, setEndpoint] = useState(agent.endpoint ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    nameRef.current?.focus();
    nameRef.current?.select();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setFormError("Nama tidak boleh kosong. Ganti dengan nama lain kalau mau mengubahnya.");
      return;
    }
    if (endpoint.trim()) {
      try {
        new URL(endpoint.trim());
      } catch {
        setFormError("Alamat endpoint tidak valid.");
        return;
      }
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await adapter.updateAgent(agent.id, {
        name: name.trim(),
        role: role.trim(),
        endpoint: endpoint.trim() || undefined,
      });
      await onSaved();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan profil.");
      setSubmitting(false);
    }
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        className="dialog profile-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="profile-hero">
          <span
            className="avatar avatar-large"
            style={{ backgroundColor: avatarColor(agent.name) }}
            aria-hidden="true"
          >
            {agent.name.slice(0, 1).toUpperCase()}
            <span className={`status-dot status-${agent.status}`} />
          </span>
          <h2 id="profile-title">{agent.name}</h2>
          <p>
            {agent.role} · {STATUS_LABEL[agent.status]} · terakhir terlihat{" "}
            {formatTime(agent.lastSeenAt)}
          </p>
        </div>
        <form onSubmit={handleSubmit}>
          <label htmlFor="profile-name">Nama</label>
          <input
            id="profile-name"
            ref={nameRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <label htmlFor="profile-role">Peran</label>
          <input
            id="profile-role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Contoh: Riset, Coding, QA"
          />
          <label htmlFor="profile-endpoint">Endpoint backend (opsional)</label>
          <input
            id="profile-endpoint"
            type="url"
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            placeholder="https://servermu.example"
          />
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <div className="dialog-actions">
            <button type="button" className="ghost-button" onClick={onClose}>
              Tutup
            </button>
            <button type="submit" className="primary-button" disabled={submitting}>
              {submitting ? "Menyimpan" : "Simpan profil"}
            </button>
          </div>
        </form>
        <div className="profile-actions">
          <button type="button" className="ghost-button" onClick={onOpenWebview}>
            Buka muse.ai
          </button>
          <button type="button" className="danger-button" onClick={onDelete}>
            Hapus agen
          </button>
        </div>
      </div>
    </div>
  );
}

function WebviewOverlay({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="webview-overlay" role="dialog" aria-modal="true" aria-label="Webview muse.ai">
      <div className="webview-head">
        <strong>muse.ai</strong>
        <span className="webview-note">
          Kalau halaman kosong atau login ditolak browser, buka di tab baru.
        </span>
        <a
          className="ghost-button webview-open"
          href="https://muse.ai"
          target="_blank"
          rel="noreferrer"
        >
          Buka tab baru
        </a>
        <button type="button" className="ghost-button" onClick={onClose}>
          Tutup
        </button>
      </div>
      <iframe
        className="webview-frame"
        title="muse.ai"
        src="https://muse.ai"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      />
    </div>
  );
}
