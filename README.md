# AuthOne

Reusable authentication library built on [Better Auth](https://www.better-auth.com/) for Cloudflare Workers using each app's own D1 database (`env.DB`) and [Resend](https://resend.com/) for 6-digit email OTP delivery.

## Install

Pin a tagged release (recommended):

```bash
pnpm add github:max8hine/authone#v0.2.0
```

Or track `main`:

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

For lower-level access to Better Auth's `auth.api` or custom middleware, call `createAuth(config, request)` directly.

### Configuration (`AuthOneConfig`)

- `db` *(required)*: App's Cloudflare D1 binding (`env.DB`).
- `secret` *(required)*: Signing secret for Better Auth sessions and tokens (`env.BETTER_AUTH_SECRET`).
- `baseURL`: Canonical public origin for non-local requests (defaults to the incoming request origin).
- `trustedOrigins`: Allowed browser origins (array or comma-separated string).
- `allowLocalDev`: Automatically allow `localhost`, `127.0.0.1`, `[::1]`, and private LAN IP origins on local hosts (default: `true`).
- `appName`: Display name used in OTP emails and local dev logs.
- `basePath`: Auth route prefix (default: `"/api/auth"`).
- `email`: `{ resendApiKey?, from?, replyTo?, sendVerificationOTP? }`. Note: `email.from` is required whenever `email.resendApiKey` is set.
- `emailAndPassword`: `{ enabled?: boolean; minPasswordLength?: number }` (defaults: `true`, `8`).
- `emailOTP`: `{ enabled?, otpLength?, expiresIn?, allowedAttempts?, rateLimit? }`.
- `socialProviders`: Optional OAuth providers forwarded to Better Auth (currently `{ google?: AuthOneGoogleProviderConfig }`). When a provider object is passed (unless `enabled: false`), string credentials (`clientId`, `clientSecret`, and optional `redirectURI`) are trimmed and `createAuth()` throws if `clientId` or `clientSecret` is empty.
- `protectCrossSiteRequests`: Block non-`GET` requests whose `Sec-Fetch-Site` is not `same-origin` or `same-site` in `handleAuthRequest` (default: `true`).

### Google OAuth (`socialProviders.google`)

Pass `socialProviders.google` to enable Better Auth social sign-in (`/api/auth/sign-in/social` and `/api/auth/callback/google`) through `handleAuthRequest()` or `createAuth()`:

```ts
handleAuthRequest(request, {
  db: env.DB,
  secret: env.BETTER_AUTH_SECRET,
  baseURL: "https://myapp.com",
  trustedOrigins: ["https://myapp.com"],
  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      // Optional Better Auth Google options:
      // redirectURI: "https://myapp.com/api/auth/callback/google",
      // prompt: "select_account",
      // accessType: "offline",
      // scope: ["openid", "email", "profile"],
    },
  },
});
```

Your app's D1 database must include the standard Better Auth `account` table columns: `providerId`, `accountId`, `accessToken`, `refreshToken`, `idToken`, and `scope` (all included in [`db/migrations/0001_better_auth.sql`](./db/migrations/0001_better_auth.sql)).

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

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [SECURITY.md](./SECURITY.md) for contribution and vulnerability disclosure guidelines.

## License

[MIT](./LICENSE)
