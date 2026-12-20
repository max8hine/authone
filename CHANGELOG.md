# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-20

### Added
- Optional `socialProviders` support on `AuthOneConfig` starting with `socialProviders.google` (`AuthOneSocialProvidersConfig`, `AuthOneGoogleProviderConfig`), forwarded to Better Auth in `createAuth()`.
- Credential trimming and fail-fast validation for `socialProviders.google.clientId` and `socialProviders.google.clientSecret` when Google OAuth is configured and not disabled (`enabled: false`).
- Unit tests covering Google OAuth configuration, local/HTTPS `/api/auth/sign-in/social` flows, omitted/disabled behavior, and missing credential validation.
- README documentation for `socialProviders.google` and required Better Auth `account` table columns.

## [0.1.0] - 2026-12-15

### Added
- `createAuth(config, request)` for request-scoped Better Auth instances backed by each app's Cloudflare D1 binding (`env.DB`) and Resend OTP delivery.
- `handleAuthRequest(request, config)` Web `Request`/`Response` handler with `GET`/`POST` guard, `Sec-Fetch-Site` check on mutations, `503 AUTH_UNCONFIGURED` validation, and `Cache-Control: no-store`.
- `sendResendOtpEmail` for sending branded 6-digit OTP emails via Resend's REST API, requiring explicit `email.from` when `email.resendApiKey` is set.
- `BETTER_AUTH_CORE_SQL` export (`authone/migrations`) matching `db/migrations/0001_better_auth.sql`.
- Vitest integration suite using `node:sqlite` (`DatabaseSync`) wrapped as `D1DatabaseLike`, plus prebuilt `dist/` ESM + `.d.ts` output.
- Public repository metadata: MIT `LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`, and `README.md`.
