# AuthOne

Reusable authentication library built on [Better Auth](https://www.better-auth.com/) for Cloudflare Workers using each app's own D1 database (`env.DB`) and [Resend](https://resend.com/) for 6-digit email OTP delivery.

## Install

```bash
pnpm add github:max8hine/authone
```

## Database setup

Copy [`db/migrations/0001_better_auth.sql`](./db/migrations/0001_better_auth.sql) (or import `BETTER_AUTH_CORE_SQL` from `authone/migrations`) into your app's D1 migrations directory and apply it to your app's own D1 database (`env.DB`).

## Worker usage

```ts
import { handleAuthRequest } from "authone";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/auth/")) {
      return handleAuthRequest(request, {
        db: env.DB,
        secret: env.BETTER_AUTH_SECRET,
        appName: "My App",
        trustedOrigins: ["https://myapp.com"],
        email: {
          resendApiKey: env.RESEND_API_KEY,
          from: "My App <no-reply@myapp.com>",
        },
      });
    }
    // ...
  },
};
```

### Local development behavior

- When running on `localhost`, `127.0.0.1`, `[::1]`, or a private LAN IP (`allowLocalDev: true`, default):
  - `useSecureCookies` automatically switches off on plain `http://` so session cookies work in local browsers and over LAN Wi-Fi.
  - Loopback and private LAN origins are added to `trustedOrigins`.
  - If `email.resendApiKey` is omitted locally, OTP codes are logged to the console (`[<appName>] sign-in OTP for <email>: <code>`).
- In production/non-local requests, `email.resendApiKey` and `email.from` are required to send OTP emails.

## Development

- `pnpm run check` — typecheck, run tests, and build `dist/`
- `pnpm run test` — run Vitest suite
- `pnpm run build` — emit ESM + `.d.ts` files to `dist/`
