// Applies D1 migrations from db/migrations.
// Usage: pnpm run db:migrate:local | pnpm run db:migrate:staging | pnpm run db:migrate:prod
import { execFileSync } from "node:child_process";

const target = process.argv[2];
if (target !== "local" && target !== "staging" && target !== "remote") {
  console.error("Usage: node db/migrate.ts <local|staging|remote>");
  process.exit(1);
}

const args =
  target === "staging"
    ? ["wrangler", "d1", "migrations", "apply", "authone-staging", "--remote", "--env", "staging"]
    : target === "local"
      ? ["wrangler", "d1", "migrations", "apply", "authone", "--local"]
      : ["wrangler", "d1", "migrations", "apply", "authone", "--remote"];

execFileSync("pnpm", ["exec", ...args], { stdio: "inherit" });
