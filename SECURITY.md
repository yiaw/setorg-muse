# Security

This is a public, open-source repository. The following must never be
committed, in code, fixtures, screenshots, or issues:

- Session cookies, tokens, API keys, passwords, OTP or recovery codes
- Real account lists, email addresses, or chat transcripts
- Signing keystores, `.env` files with real values, private databases
- Proxy credentials or provider account identifiers

Rules for contributors:

- Demo data must be fictional and labelled as demo data.
- Configuration goes through `.env.example` with placeholder values only.
- If a secret is committed by mistake, rotate it first, then rewrite
  history. Deleting the file in a later commit is not enough.
- The frontend must never store provider credentials. Operators connect
  their own backend, which owns authentication.
- Never put a token in an endpoint URL. URLs get logged and stored.

## Reporting a vulnerability

Use GitHub private vulnerability reporting on this repository once it is
enabled. Do not open a public issue with exploit details, and never
include real credentials in a report.
