# Contributing

Thanks for helping improve SETORG Muse.

## Setup

```bash
npm install
npm run dev
```

Demo mode runs offline with sample data. No account or backend is needed
to develop the interface.

## Before you open a pull request

- Run `npm run build`. Type errors and build failures block merge.
- Keep demo data fictional and labelled as demo data.
- Never commit credentials, session data, real account lists, or chat
  transcripts. See [SECURITY.md](SECURITY.md).
- New backend integrations go through the `AgentAdapter` interface in
  `src/adapter.ts`, not direct provider calls from components.
- Interface text is Indonesian first. Keep labels short and concrete.

## Reporting bugs

Include what you clicked, what you expected, what happened, and whether
you were in demo mode or connected to your own backend. Do not paste
tokens, cookies, or private transcripts into issues.
