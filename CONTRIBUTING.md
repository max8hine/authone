# Contributing to AuthOne

Contributions are welcome.

## Local Setup

Requires Node.js >= 22 (tests use Node's built-in `node:sqlite`) and `pnpm`.

```bash
pnpm install
pnpm run check
```

`pnpm run check` runs:
1. `pnpm run typecheck` (`tsc --noEmit`)
2. `pnpm run test` (`vitest run`)
3. `pnpm run build` (`tsc -p tsconfig.build.json`)

## Pull Request Guidelines

- If you change anything under `src/`, run `pnpm run check` and commit the updated `dist/` files so GitHub installs stay up to date.
- Keep `BETTER_AUTH_CORE_SQL` in `src/migrations.ts` identical to `db/migrations/0001_better_auth.sql` (enforced by tests).
- Add or update tests in `tests/` for any behavior changes.
- Never commit secrets, `.dev.vars`, or app-specific domains/credentials.
