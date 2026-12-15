# AGENTS.md

Notes for AI agents and maintainers working in `authone`.

## What this is

`authone` is a reusable TypeScript library package built on top of `better-auth` (1.7.18) for Cloudflare Workers. Consuming apps install it from GitHub, run its core SQL migration on their own D1 database (`env.DB`), and call `handleAuthRequest` or `createAuth` with their own `db`, `secret`, `trustedOrigins`, and Resend `email` settings.

It is **not** a standalone deployed Cloudflare Worker. Keep all Cloudflare Worker configs, `cf`/`wrangler` tooling, and app-specific domains/secrets out of this repo.

## Layout

- `src/index.ts`: Public package exports.
- `src/types.ts`: `AuthOneConfig`, `AuthOneEmailConfig`, structural `D1DatabaseLike`, and email types.
- `src/auth.ts`: `createAuth(config, request)` — builds a request-scoped Better Auth instance (never cached in module state) with per-app D1, origins, cookie security, and email OTP settings.
- `src/handler.ts`: `handleAuthRequest(request, config)` — Web `Request`/`Response` handler with method guard (`GET`, `POST`), `Sec-Fetch-Site` check on mutations, `503` on missing config, and `Cache-Control: no-store`.
- `src/email.ts`: `sendResendOtpEmail` — sends branded OTP emails via Resend's HTTP REST API.
- `src/migrations.ts`: exports `BETTER_AUTH_CORE_SQL`, kept in sync with `db/migrations/0001_better_auth.sql`.
- `db/migrations/0001_better_auth.sql`: Better Auth core D1/SQLite schema (`user`, `session`, `account`, `verification`).
- `dist/`: committed compiled ESM + `.d.ts` output so `pnpm add github:max8hine/authone` works without running `prepare` build scripts in consumer workspaces.
- `tests/authone.test.ts`: Vitest suite using Node's built-in `node:sqlite` (`DatabaseSync`) wrapped as `D1DatabaseLike`.

## Commands

- `pnpm run typecheck`: `tsc --noEmit`
- `pnpm run test`: `vitest run`
- `pnpm run build`: rebuild `dist/` via `tsc -p tsconfig.build.json`
- `pnpm run check`: runs `typecheck`, `test`, and `build`

## Conventions

- Rebuild and commit `dist/` whenever `src/` changes so GitHub installs stay up to date.
- `BETTER_AUTH_CORE_SQL` in `src/migrations.ts` and `db/migrations/0001_better_auth.sql` must remain identical (enforced by tests).
- Never hardcode a fallback `from` email address like `onboarding@resend.dev`; require explicit `email.from` whenever `email.resendApiKey` is set.
