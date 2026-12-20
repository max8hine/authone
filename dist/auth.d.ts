import { type Auth } from "better-auth";
import type { AuthOneConfig } from "./types.js";
/**
 * Returns true for loopback and private LAN hostnames used in local development.
 */
export declare function isLocalHostname(hostname: string): boolean;
/**
 * Parses either a comma-separated origin string or an array into trimmed origin entries.
 */
export declare function parseTrustedOrigins(raw: readonly string[] | string | undefined): string[];
/**
 * Creates a request-scoped Better Auth instance backed by the caller's D1 binding and email config.
 * Do not cache this instance across requests because Worker bindings are per-request.
 *
 * Throws if required config is missing, including `socialProviders.google.clientId` or
 * `socialProviders.google.clientSecret` when `socialProviders.google` is provided and not disabled (`enabled: false`).
 */
export declare function createAuth(config: AuthOneConfig, request: Request): Auth;
//# sourceMappingURL=auth.d.ts.map