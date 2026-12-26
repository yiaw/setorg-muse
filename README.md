<p align="center"><img src="assets/logo.svg" width="96" alt="SETORG Muse logo"></p>

# SETORG Muse

Open-source command center for coordinating many AI agents from one screen: agent roster with status, task dispatch, replies, and a work-route log.

![License: MIT](https://img.shields.io/badge/license-MIT-green)
![Language: TypeScript](https://img.shields.io/badge/language-TypeScript-blue)
![Stack: React and Vite](https://img.shields.io/badge/stack-React%20%2B%20Vite-61dafb)

> Status: v0.1, working demo included. This repository contains no accounts, sessions, cookies, or credentials. Demo data is labelled as demo data.

![SETORG Muse dashboard in demo mode](docs/screenshot.png)

<img src="docs/screenshot-mobile.png" alt="SETORG Muse on a phone, bottom navigation" width="300" />

Running one agent is easy. Running a team of agents means answering, at a glance: who is alive, who is busy, what was sent, what came back, and where work is stuck. SETORG Muse is the dashboard for that job.

## Connect your own backend

A zero-dependency example backend implementing the HTTP adapter contract lives in [`examples/backend/`](examples/backend/README.md):

```bash
node examples/backend/server.mjs
VITE_AGENT_API_URL=http://localhost:8787 npm run dev
```

Copy it, replace `handleTask()` with your agent runner, and add your own auth before exposing it beyond localhost.

## Features

- Agent roster with search and status (ready, busy, offline). Agents carry human names: type your own, or leave it empty and a provided name is assigned automatically.
- Task dispatch to one agent, with a reply thread per agent.
- Work-route log: every dispatch and reply, in order, filterable by agent.
- Add-agent form for your own agent endpoints, with name and role optional.
- Agent profile: rename, change role or endpoint, or delete the agent.
- Chat view in the familiar messaging layout, with a three-dot menu that opens muse.ai in an in-app webview, with an open-in-new-tab fallback because browsers may refuse the embedded login.
- Demo mode that runs fully offline, no account needed. Demo replies are simulated locally, and demo data (including tasks you type) is stored only in your browser's local storage.
- Bring-your-own-backend adapter: point the app at your own server.

## Installation

Requirements: Node.js and npm.

```bash
npm install
npm run dev
```

## Usage

The app starts in offline demo mode, so the roster, dispatch, chat, and route log can be explored without any account or backend. To run the tests and a production build:

```bash
npm test
npm run build
```

## How it works

```
Browser (React + TypeScript)
        |
        |  AgentAdapter interface
        +-- DemoAdapter   (offline sample data, default)
        +-- HttpAdapter   (your own backend, see docs/ARCHITECTURE.md)
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the adapter contract and [SECURITY.md](SECURITY.md) for what must never be committed.

## Limitations

- Not affiliated with Meta. "Muse" here is the name of the agent product this dashboard was first built to coordinate.
- No account creation, no session or cookie handling, no credential storage. You connect agents you already own, through your own backend.
- No proxy rotation and no automation against any provider's signup flow.
- The HTTP adapter is a reference implementation of the contract in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). It has not been tested against a production backend yet.
- Demo replies are simulated locally. They do not come from a real agent.

## License

MIT. See [LICENSE](LICENSE).
