# Architecture

## Principle

The dashboard never talks to an AI provider directly and never holds
provider credentials. It talks to an adapter. The adapter is either the
offline demo or a backend the operator owns and secures themselves.

## AgentAdapter contract

```ts
interface Agent {
  id: string;
  name: string;
  role: string;
  status: "ready" | "busy" | "offline";
  lastSeenAt: string; // ISO 8601
}

interface TaskMessage {
  id: string;
  agentId: string;
  direction: "sent" | "reply";
  body: string;
  createdAt: string; // ISO 8601
}

interface RouteLogEntry {
  id: string;
  agentId: string;
  event: "dispatched" | "replied" | "failed" | "status";
  detail: string;
  createdAt: string; // ISO 8601
}

interface AgentAdapter {
  listAgents(): Promise<Agent[]>;
  listMessages(agentId: string): Promise<TaskMessage[]>;
  // Resolves with the agent reply, or an acknowledgement if the backend
  // queues work and replies later through listMessages.
  sendTask(agentId: string, body: string): Promise<TaskMessage>;
  listRouteLog(): Promise<RouteLogEntry[]>;
  // Name and role may be empty: the adapter assigns a provided human name.
  addAgent(input: { name?: string; role?: string; endpoint?: string }): Promise<Agent>;
  updateAgent(id: string, input: { name: string; role: string; endpoint?: string }): Promise<Agent>;
  deleteAgent(id: string): Promise<void>;
}
```

## Adapters

- `DemoAdapter`: in-memory sample agents, replies simulated locally.
  Default, so the app runs with zero setup and zero accounts.
- `HttpAdapter`: `GET /agents`, `POST /agents`, `PATCH /agents/:id`,
  `DELETE /agents/:id`, `GET /agents/:id/messages`,
  `POST /agents/:id/tasks`, `GET /route-log`
  on the operator's backend.
  Base URL from `VITE_AGENT_API_URL`. The frontend sends no credentials
  and stores no provider tokens, so the backend must authenticate the
  operator itself (for example a session cookie it sets, or a reverse
  proxy in front of it) and must allow CORS from the dashboard origin.
  Never put a token in the base URL.

## Stack choice

React + TypeScript + Vite. The contributor pool for a dashboard is widest
in this stack, and the demo ships as a static site. A backend in any
language, Rust included, can implement the same adapter contract later
without changing the frontend.
