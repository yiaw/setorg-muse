# Example backend

A zero-dependency Node server implementing the HTTP adapter contract, so you
can copy it and wire in your own agents.

```bash
node examples/backend/server.mjs
VITE_AGENT_API_URL=http://localhost:8787 npm run dev
```

Endpoints: `GET/POST /agents`, `GET /agents/:id/messages`,
`POST /agents/:id/tasks`, `PATCH/DELETE /agents/:id`, `GET /route-log`.

Honest limits: state is in memory, there is no authentication, and
`handleTask()` only echoes an acknowledgement until you replace it with your
agent runner. Add your own auth and persistence before exposing it beyond
localhost. Review permissions, secrets handling, and rollback steps for your
own environment; treat this as a starting point, not a production guarantee.
