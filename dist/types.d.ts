import type { BetterAuthOptions } from "better-auth";
/**
 * Structural subset of a Cloudflare D1 prepared statement accepted by Better Auth's D1 dialect.
 * Avoids tying consumers to a specific `@cloudflare/workers-types` version.
 */
export interface D1PreparedStatementLike {
    bind(...values: unknown[]): D1PreparedStatementLike;
    first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
    run<T = Record<string, unknown>>(): Promise<{
        results?: T[];
        success: boolean;
        meta: unknown;
    }>;
    all<T = Record<string, unknown>>(): Promise<{
        results: T[];
        success: boolean;
        meta: unknown;
    }>;
    raw<T = unknown[]>(options?: {
        columnNames?: boolean;
    }): Promise<T[]>;
}
/**
 * Structural subset of a Cloudflare D1 database binding (`env.DB`) accepted by Better Auth.
 */
export interface D1DatabaseLike {
    prepare(query: string): D1PreparedStatementLike;
    batch<T = unknown>(statements: D1PreparedStatementLike[]): Promise<Array<{
        results?: T[];
        success: boolean;
        meta: unknown;
    }>>;
    exec(query: string): Promise<unknown>;
}
export type OtpEmailType = "sign-in" | "email-verification" | "forget-password" | "change-email";
export interface SendOtpEmailParams {
    apiKey: string;
    from: string;
    replyTo?: string;
    to: string;
    otp: string;
    type: OtpEmailType;
    appName?: string;
}
export interface AuthOneEmailConfig {
    /** Resend API key (`env.RESEND_API_KEY`). If omitted on local dev requests, OTP codes log to console instead of failing. */
    resendApiKey?: string;
    /** Verified sender header, e.g. `"My App <no-reply@myapp.com>"`. Required whenever `resendApiKey` is set. */
    from?: string;
    /** Optional `Reply-To` address included on outgoing emails. */
    replyTo?: string;
    /** Optional custom OTP sender override; replaces the built-in Resend sender when provided. */
    sendVerificationOTP?: (params: {
        email: string;
        otp: string;
        type: OtpEmailType;
    }) => Promise<void>;
}
type BetterAuthSocialProviders = NonNullable<BetterAuthOptions["socialProviders"]>;
type BetterAuthGoogleOptions = Exclude<NonNullable<BetterAuthSocialProviders["google"]>, (...args: never[]) => unknown>;
/**
 * Google OAuth provider configuration forwarded to Better Auth's `socialProviders.google`.
 * Extends Better Auth's Google provider options with explicit string `clientId` and `clientSecret`.
 */
export interface AuthOneGoogleProviderConfig extends Omit<BetterAuthGoogleOptions, "clientId" | "clientSecret"> {
    /** Google OAuth client ID (`env.GOOGLE_CLIENT_ID`). Trimmed before use; required unless `enabled` is `false`. */
    clientId: string;
    /** Google OAuth client secret (`env.GOOGLE_CLIENT_SECRET`). Trimmed before use; required unless `enabled` is `false`. */
    clientSecret: string;
}
/**
 * Optional social OAuth providers forwarded to Better Auth.
 * Additional Better Auth providers can be added here without breaking existing callers.
 */
export interface AuthOneSocialProvidersConfig {
    /** Google OAuth configuration. Omit or set `enabled: false` to disable. */
    google?: AuthOneGoogleProviderConfig;
}
export interface AuthOneConfig {
    /** Application D1 database binding (`env.DB`). */
    db: D1DatabaseLike;
    /** Signing secret for Better Auth sessions and tokens (`env.BETTER_AUTH_SECRET`). */
    secret: string;
    /**
     * Canonical public origin in non-local environments (for example `"https://myapp.com"`).
     * When omitted, falls back to the incoming request origin.
     */
    baseURL?: string;
    /** Allowed browser origins (array or comma-separated string). */
    trustedOrigins?: readonly string[] | string;
    /** Allow localhost, loopback, and private LAN origins when serving on a local host. Default: `true`. */
    allowLocalDev?: boolean;
    /** Application display name used in OTP emails and local dev console logs. */
    appName?: string;
    /** Auth route prefix. Default: `"/api/auth"`. */
    basePath?: string;
    /** Email OTP delivery configuration. */
    email?: AuthOneEmailConfig;
    emailAndPassword?: {
        enabled?: boolean;
        minPasswordLength?: number;
    };
    emailOTP?: {
        enabled?: boolean;
        otpLength?: number;
        expiresIn?: number;
        allowedAttempts?: number;
        rateLimit?: {
            window: number;
            max: number;
        };
    };
    /**
     * Optional social OAuth providers forwarded to Better Auth.
     * When a provider object is supplied (and `enabled !== false`), string credentials are trimmed
     * and `createAuth()` throws if `clientId` or `clientSecret` is missing or empty.
     */
    socialProviders?: AuthOneSocialProvidersConfig;
    /** Require `Sec-Fetch-Site` to be `same-origin` or `same-site` on non-GET requests in `handleAuthRequest`. Default: `true`. */
    protectCrossSiteRequests?: boolean;
}
export {};
//# sourceMappingURL=types.d.ts.map