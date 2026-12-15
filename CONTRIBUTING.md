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

## Releases

1. Update `CHANGELOG.md` with the new version section.
2. Bump `"version"` in `package.json` (`pnpm version <patch|minor|major> --no-git-tag-version`).
3. Run `pnpm run check` to verify types, tests, and `dist/`.
4. Commit the release changes, tag `vX.Y.Z`, and push with tags:
   ```bash
   git commit -am "Release vX.Y.Z"
   git tag -a vX.Y.Z -m "vX.Y.Z"
   git push origin main --follow-tags
   ```
