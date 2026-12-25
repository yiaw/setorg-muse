export type AgentStatus = "ready" | "busy" | "offline";

export interface Agent {
  id: string;
  name: string;
  role: string;
  status: AgentStatus;
  lastSeenAt: string;
  endpoint?: string;
}

export interface TaskMessage {
  id: string;
  agentId: string;
  direction: "sent" | "reply";
  body: string;
  createdAt: string;
}

export interface RouteLogEntry {
  id: string;
  agentId: string;
  event: "dispatched" | "replied" | "failed" | "status" | "added";
  detail: string;
  createdAt: string;
}

export interface AgentAdapter {
  readonly mode: "demo" | "http";
  listAgents(): Promise<Agent[]>;
  listMessages(agentId: string): Promise<TaskMessage[]>;
  /** Sends a task and resolves with the agent reply (or an acknowledgement). */
  sendTask(agentId: string, body: string): Promise<TaskMessage>;
  listRouteLog(): Promise<RouteLogEntry[]>;
  /** Name and role may be empty: the adapter assigns a provided human name. */
  addAgent(input: { name?: string; role?: string; endpoint?: string }): Promise<Agent>;
  updateAgent(
    id: string,
    input: { name: string; role: string; endpoint?: string },
  ): Promise<Agent>;
  deleteAgent(id: string): Promise<void>;
  reset?(): Promise<void>;
}

const STORAGE_KEY = "setorg-muse-demo-v2";

interface DemoState {
  agents: Agent[];
  messages: TaskMessage[];
  log: RouteLogEntry[];
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function seedState(): DemoState {
  const agents: Agent[] = [
    { id: "nadia", name: "Nadia", role: "Koordinator", status: "ready", lastSeenAt: minutesAgo(2) },
    { id: "bima", name: "Bima", role: "Riset", status: "busy", lastSeenAt: minutesAgo(1) },
    { id: "sari", name: "Sari", role: "Coding", status: "ready", lastSeenAt: minutesAgo(4) },
    { id: "raka", name: "Raka", role: "Review", status: "ready", lastSeenAt: minutesAgo(9) },
    { id: "dewi", name: "Dewi", role: "Dokumentasi", status: "offline", lastSeenAt: minutesAgo(180) },
    { id: "fajar", name: "Fajar", role: "QA", status: "ready", lastSeenAt: minutesAgo(6) },
  ];
  const messages: TaskMessage[] = [
    {
      id: uid(),
      agentId: "nadia",
      direction: "sent",
      body: "Bagi tugas riset pasar ke tim, lalu rangkum hasilnya.",
      createdAt: minutesAgo(32),
    },
    {
      id: uid(),
      agentId: "nadia",
      direction: "reply",
      body: "Sudah kubagi: riset ke Bima, draf ke Dewi, peninjauan ke Raka. Ringkasan menyusul setelah ketiganya balas.",
      createdAt: minutesAgo(30),
    },
    {
      id: uid(),
      agentId: "bima",
      direction: "reply",
      body: "Data pesaing terkumpul. Sedang kususun perbandingan harganya.",
      createdAt: minutesAgo(3),
    },
  ];
  const log: RouteLogEntry[] = [
    { id: uid(), agentId: "nadia", event: "dispatched", detail: "Tugas koordinasi terkirim", createdAt: minutesAgo(32) },
    { id: uid(), agentId: "nadia", event: "replied", detail: "Pembagian tugas diterima", createdAt: minutesAgo(30) },
    { id: uid(), agentId: "bima", event: "dispatched", detail: "Tugas riset terkirim", createdAt: minutesAgo(28) },
    { id: uid(), agentId: "bima", event: "replied", detail: "Data pesaing terkumpul", createdAt: minutesAgo(3) },
    { id: uid(), agentId: "dewi", event: "status", detail: "Tidak terlihat sejak 3 jam lalu", createdAt: minutesAgo(180) },
  ];
  return { agents, messages, log };
}

export const PROVIDED_NAMES = [
  "Nadia", "Bima", "Sari", "Raka", "Dewi", "Fajar", "Intan", "Galih",
  "Putri", "Arif", "Rina", "Dimas", "Maya", "Yoga", "Tania", "Bagus",
  "Laras", "Hadi", "Nisa", "Rizky",
];

const DEMO_REPLIES = [
  "Diterima. Kukerjakan sekarang, hasilnya kukirim ke utas ini.",
  "Siap. Sudah kucatat sebagai tugas aktif dan mulai kuproses.",
  "Oke, kukerjakan. Kalau ada yang mentok, langsung kukabari di sini.",
];

export class DemoAdapter implements AgentAdapter {
  readonly mode = "demo" as const;
  private state: DemoState;
  private replyIndex = 0;

  constructor() {
    this.state = this.load();
  }

  private load(): DemoState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoState;
        const valid =
          Array.isArray(parsed.agents) &&
          Array.isArray(parsed.messages) &&
          Array.isArray(parsed.log) &&
          parsed.agents.every(
            (a) =>
              typeof a?.id === "string" &&
              typeof a?.name === "string" &&
              typeof a?.role === "string" &&
              ["ready", "busy", "offline"].includes(a?.status),
          );
        if (valid) return parsed;
      }
    } catch {
      // Corrupt local data falls back to a fresh seed.
    }
    const seeded = seedState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }

  private save(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  }

  async listAgents(): Promise<Agent[]> {
    return [...this.state.agents];
  }

  async listMessages(agentId: string): Promise<TaskMessage[]> {
    return this.state.messages
      .filter((m) => m.agentId === agentId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async sendTask(agentId: string, body: string): Promise<TaskMessage> {
    const agent = this.state.agents.find((a) => a.id === agentId);
    if (!agent) throw new Error("Agen tidak ditemukan.");
    if (agent.status === "offline") {
      this.state.log.unshift({
        id: uid(),
        agentId,
        event: "failed",
        detail: "Tugas gagal: agen sedang offline",
        createdAt: new Date().toISOString(),
      });
      this.save();
      throw new Error(`${agent.name} sedang offline. Tugas tidak terkirim.`);
    }
    const sent: TaskMessage = {
      id: uid(),
      agentId,
      direction: "sent",
      body,
      createdAt: new Date().toISOString(),
    };
    this.state.messages.push(sent);
    this.state.log.unshift({
      id: uid(),
      agentId,
      event: "dispatched",
      detail: body.slice(0, 80),
      createdAt: sent.createdAt,
    });
    agent.status = "busy";
    this.save();

    await new Promise((resolve) => setTimeout(resolve, 1100));

    const reply: TaskMessage = {
      id: uid(),
      agentId,
      direction: "reply",
      body: DEMO_REPLIES[this.replyIndex % DEMO_REPLIES.length],
      createdAt: new Date().toISOString(),
    };
    this.replyIndex += 1;
    this.state.messages.push(reply);
    this.state.log.unshift({
      id: uid(),
      agentId,
      event: "replied",
      detail: reply.body.slice(0, 80),
      createdAt: reply.createdAt,
    });
    agent.status = "ready";
    agent.lastSeenAt = reply.createdAt;
    this.save();
    return reply;
  }

  async listRouteLog(): Promise<RouteLogEntry[]> {
    return [...this.state.log].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async addAgent(input: { name?: string; role?: string; endpoint?: string }): Promise<Agent> {
    const used = new Set(
      this.state.agents.flatMap((a) => [
        a.name.toLowerCase(),
        a.name.trim().split(/\s+/)[0].toLowerCase(),
      ]),
    );
    let name = input.name?.trim() ?? "";
    if (!name) {
      name = PROVIDED_NAMES.find((candidate) => !used.has(candidate.toLowerCase())) ?? "";
      if (!name) {
        let suffix = 2;
        while (used.has(`agen ${suffix}`)) suffix += 1;
        name = `Agen ${suffix}`;
      }
    }
    const agent: Agent = {
      id: uid(),
      name,
      role: input.role?.trim() || "Agen umum",
      status: "ready",
      lastSeenAt: new Date().toISOString(),
      endpoint: input.endpoint || undefined,
    };
    this.state.agents.push(agent);
    this.state.log.unshift({
      id: uid(),
      agentId: agent.id,
      event: "added",
      detail: `${agent.name} ditambahkan (${agent.role})`,
      createdAt: agent.lastSeenAt,
    });
    this.save();
    return agent;
  }

  async updateAgent(
    id: string,
    input: { name: string; role: string; endpoint?: string },
  ): Promise<Agent> {
    const agent = this.state.agents.find((a) => a.id === id);
    if (!agent) throw new Error("Agen tidak ditemukan.");
    agent.name = input.name.trim() || agent.name;
    agent.role = input.role.trim() || agent.role;
    agent.endpoint = input.endpoint?.trim() || undefined;
    this.state.log.unshift({
      id: uid(),
      agentId: id,
      event: "status",
      detail: `Profil ${agent.name} diperbarui`,
      createdAt: new Date().toISOString(),
    });
    this.save();
    return { ...agent };
  }

  async deleteAgent(id: string): Promise<void> {
    this.state.agents = this.state.agents.filter((a) => a.id !== id);
    this.state.messages = this.state.messages.filter((m) => m.agentId !== id);
    this.state.log = this.state.log.filter((entry) => entry.agentId !== id);
    this.save();
  }

  async reset(): Promise<void> {
    this.state = seedState();
    this.save();
  }
}

export class HttpAdapter implements AgentAdapter {
  readonly mode = "http" as const;

  constructor(private baseUrl: string) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl.replace(/\/$/, "")}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...init,
    });
    if (!response.ok) {
      throw new Error(`Backend menjawab ${response.status}. Coba lagi atau periksa servermu.`);
    }
    return (await response.json()) as T;
  }

  listAgents(): Promise<Agent[]> {
    return this.request<Agent[]>("/agents");
  }

  listMessages(agentId: string): Promise<TaskMessage[]> {
    return this.request<TaskMessage[]>(`/agents/${encodeURIComponent(agentId)}/messages`);
  }

  sendTask(agentId: string, body: string): Promise<TaskMessage> {
    return this.request<TaskMessage>(`/agents/${encodeURIComponent(agentId)}/tasks`, {
      method: "POST",
      body: JSON.stringify({ body }),
    });
  }

  listRouteLog(): Promise<RouteLogEntry[]> {
    return this.request<RouteLogEntry[]>("/route-log");
  }

  addAgent(input: { name?: string; role?: string; endpoint?: string }): Promise<Agent> {
    return this.request<Agent>("/agents", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updateAgent(
    id: string,
    input: { name: string; role: string; endpoint?: string },
  ): Promise<Agent> {
    return this.request<Agent>(`/agents/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }

  async deleteAgent(id: string): Promise<void> {
    await this.request<unknown>(`/agents/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }
}

export function createAdapter(): AgentAdapter {
  const apiUrl = import.meta.env.VITE_AGENT_API_URL as string | undefined;
  return apiUrl ? new HttpAdapter(apiUrl) : new DemoAdapter();
}
