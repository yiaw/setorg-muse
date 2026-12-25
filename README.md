# SETORG Muse

Open-source command center for coordinating many AI agents from one screen:
agent roster with status, task dispatch, replies, and a work-route log.

> Status: v0.1, working demo included. This repository contains no
> accounts, sessions, cookies, or credentials. Demo data is labelled as
> demo data.

![SETORG Muse dashboard in demo mode](docs/screenshot.png)

<img src="docs/screenshot-mobile.png" alt="SETORG Muse on a phone, bottom navigation" width="300" />

## Why

Running one agent is easy. Running a team of agents means answering, at a
glance: who is alive, who is busy, what was sent, what came back, and where
work is stuck. SETORG Muse is the dashboard for that job.

## Features

- Agent roster with search and status (ready, busy, offline). Agents carry
  human names: type your own, or leave it empty and a provided name is
  assigned automatically.
- Task dispatch to one agent, with reply thread per agent
- Work-route log: every dispatch and reply, in order, filterable by agent
- Add-agent form for your own agent endpoints, name and role optional
- Agent profile: rename, change role or endpoint, or delete the agent
- Chat view in the familiar messaging layout, with a three-dot menu that
  opens muse.ai in an in-app webview (with an open-in-new-tab fallback,
  because browsers may refuse the embedded login)
- Demo mode that runs fully offline, no account needed. Demo replies are
  simulated locally, and demo data (including tasks you type) is stored
  only in your browser's local storage.
- Bring-your-own-backend adapter: point the app at your own server.
  The HTTP adapter is a reference implementation of the contract in
  [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); it has not been tested
  against a production backend yet.

## What this is not

- Not affiliated with Meta. "Muse" here is the name of the agent product
  this dashboard was first built to coordinate.
- No account creation, no session or cookie handling, no credential storage.
  You connect agents you already own, through your own backend.
- No proxy rotation, no automation against any provider's signup flow.

## Architecture

```
Browser (React + TypeScript)
        |
        |  AgentAdapter interface
        +-- DemoAdapter   (offline sample data, default)
        +-- HttpAdapter   (your own backend, see docs/ARCHITECTURE.md)
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the adapter contract
and [SECURITY.md](SECURITY.md) for what must never be committed.

## Quick start

```bash
npm install
npm run dev
```

## Bahasa Indonesia

SETORG Muse adalah pusat kendali open source untuk mengoordinasikan banyak
agen AI dari satu layar: daftar agen, status langsung, kirim tugas, balasan,
dan log rute kerja. Versi ini bersih: tanpa akun, sesi, cookie, atau
kredensial siapa pun. Mode demo jalan offline, dan backend bisa diganti
dengan server milikmu sendiri lewat adapter.

## License

MIT. See [LICENSE](LICENSE).
