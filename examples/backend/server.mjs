// Minimal example backend for SETORG Muse. Zero dependencies, Node >= 18.
// Run: node examples/backend/server.mjs
// Then start the UI with VITE_AGENT_API_URL=http://localhost:8787 npm run dev
// This is a starting point to copy, not a production server: state is in
// memory, there is no auth, and sendTask echoes an acknowledgement.
// Replace handleTask() with your own agent runner and add your own auth
// before exposing it beyond localhost.
import { createServer } from "node:http";

const agents = [
  { id: "nadia", name: "Nadia", role: "Coordinator", status: "ready", lastSeenAt: new Date().toISOString() },
];
const messages = [];
const log = [];
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const now = () => new Date().toISOString();

async function handleTask(agent, body) {
  // TODO: call your agent here and return its real reply text.
  return `Received by ${agent.name}: "${body}". Replace handleTask() in examples/backend/server.mjs with your agent runner.`;
}

function send(res, code, data) {
  res.writeHead(code, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(data));
}

const server = createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const url = new URL(req.url, "http://localhost");
  const parts = url.pathname.split("/").filter(Boolean);
  let body = {};
  if (req.method === "POST" || req.method === "PATCH") {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    try { body = JSON.parse(Buffer.concat(chunks).toString() || "{}"); } catch { return send(res, 400, { error: "invalid JSON" }); }
  }
  if (parts[0] === "agents" && parts.length === 1 && req.method === "GET") return send(res, 200, agents);
  if (parts[0] === "agents" && parts.length === 1 && req.method === "POST") {
    const agent = { id: uid(), name: body.name || "New agent", role: body.role || "Assistant", status: "ready", lastSeenAt: now(), endpoint: body.endpoint };
    agents.push(agent);
    log.push({ id: uid(), agentId: agent.id, event: "added", detail: `${agent.name} added`, createdAt: now() });
    return send(res, 201, agent);
  }
  if (parts[0] === "route-log" && req.method === "GET") return send(res, 200, log.slice(-100));
  const agent = agents.find((a) => a.id === parts[1]);
  if (parts[0] === "agents" && agent) {
    if (parts[2] === "messages" && req.method === "GET")
      return send(res, 200, messages.filter((m) => m.agentId === agent.id));
    if (parts[2] === "tasks" && req.method === "POST") {
      messages.push({ id: uid(), agentId: agent.id, direction: "sent", body: String(body.body || ""), createdAt: now() });
      log.push({ id: uid(), agentId: agent.id, event: "dispatched", detail: `Task sent to ${agent.name}`, createdAt: now() });
      const reply = { id: uid(), agentId: agent.id, direction: "reply", body: await handleTask(agent, String(body.body || "")), createdAt: now() };
      messages.push(reply);
      log.push({ id: uid(), agentId: agent.id, event: "replied", detail: `${agent.name} replied`, createdAt: now() });
      return send(res, 200, reply);
    }
    if (parts.length === 2 && req.method === "PATCH") {
      Object.assign(agent, { name: body.name ?? agent.name, role: body.role ?? agent.role, endpoint: body.endpoint });
      return send(res, 200, agent);
    }
    if (parts.length === 2 && req.method === "DELETE") {
      agents.splice(agents.indexOf(agent), 1);
      return send(res, 200, { ok: true });
    }
  }
  return send(res, 404, { error: "not found" });
});

server.listen(8787, () => console.log("Example backend on http://localhost:8787"));
