import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { sendResendOtpEmail } from "./email.js";
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const PRIVATE_LAN_HOST = /^(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/;
const PRIVATE_LAN_ORIGIN = /^https?:\/\/(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(?::\d+)?$/;
const LOCAL_DEV_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8787",
    "http://127.0.0.1:8787",
];
/**
 * Returns true for loopback and private LAN hostnames used in local development.
 */
export function isLocalHostname(hostname) {
    return LOCAL_HOSTNAMES.has(hostname) || PRIVATE_LAN_HOST.test(hostname);
}
/**
 * Parses either a comma-separated origin string or an array into trimmed origin entries.
 */
export function parseTrustedOrigins(raw) {
    if (!raw)
        return [];
    const items = typeof raw === "string" ? raw.split(",") : raw;
    return items.map((origin) => origin.trim()).filter(Boolean);
}
function buildTrustedOrigins(config, request, requestUrl, isLocalRequest) {
    const origins = new Set(parseTrustedOrigins(config.trustedOrigins));
    if (config.baseURL?.trim()) {
        origins.add(config.baseURL.trim());
    }
    if (isLocalRequest && config.allowLocalDev !== false) {
        origins.add(requestUrl.origin);
        for (const origin of LOCAL_DEV_ORIGINS) {
            origins.add(origin);
        }
        // Allow phones testing over local Wi-Fi (e.g. http://192.168.1.236:3000) during local dev only
        const reqOrigin = request.headers.get("origin");
        if (reqOrigin && PRIVATE_LAN_ORIGIN.test(reqOrigin)) {
            origins.add(reqOrigin);
        }
    }
    return [...origins];
}
function buildSocialProviders(config) {
    const google = config.socialProviders?.google;
    if (!google || google.enabled === false) {
        return undefined;
    }
    const clientId = google.clientId?.trim();
    if (!clientId) {
        throw new Error("AuthOne: `socialProviders.google.clientId` is required when Google OAuth is enabled");
    }
    const clientSecret = google.clientSecret?.trim();
    if (!clientSecret) {
        throw new Error("AuthOne: `socialProviders.google.clientSecret` is required when Google OAuth is enabled");
    }
    const { clientId: _clientId, clientSecret: _clientSecret, redirectURI, ...rest } = google;
    const trimmedRedirectURI = redirectURI?.trim();
    return {
        google: {
            ...rest,
            clientId,
            clientSecret,
            ...(trimmedRedirectURI ? { redirectURI: trimmedRedirectURI } : {}),
        },
    };
}
/**
 * Creates a request-scoped Better Auth instance backed by the caller's D1 binding and email config.
 * Do not cache this instance across requests because Worker bindings are per-request.
 *
 * Throws if required config is missing, including `socialProviders.google.clientId` or
 * `socialProviders.google.clientSecret` when `socialProviders.google` is provided and not disabled (`enabled: false`).
 */
export function createAuth(config, request) {
    if (!config.db) {
        throw new Error("AuthOne: `db` (D1 binding) is required");
    }
    const secret = config.secret?.trim();
    if (!secret) {
        throw new Error("AuthOne: `secret` is required");
    }
    const requestUrl = new URL(request.url);
    const isLocalRequest = isLocalHostname(requestUrl.hostname);
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const isHttps = forwardedProto ? forwardedProto === "https" : requestUrl.protocol === "https:";
    const baseURL = isLocalRequest ? requestUrl.origin : config.baseURL?.trim() || requestUrl.origin;
    const emailPasswordEnabled = config.emailAndPassword?.enabled ?? true;
    const minPasswordLength = config.emailAndPassword?.minPasswordLength ?? 8;
    const otpEnabled = config.emailOTP?.enabled ?? true;
    const appLabel = config.appName?.trim() || "AuthOne";
    const resendApiKey = config.email?.resendApiKey?.trim();
    const emailFrom = config.email?.from?.trim();
    if (otpEnabled && resendApiKey && !config.email?.sendVerificationOTP && !emailFrom) {
        throw new Error("AuthOne: `email.from` is required when `email.resendApiKey` is configured");
    }
    const emailOtpPlugin = otpEnabled
        ? emailOTP({
            otpLength: config.emailOTP?.otpLength ?? 6,
            expiresIn: config.emailOTP?.expiresIn ?? 300,
            storeOTP: "hashed",
            allowedAttempts: config.emailOTP?.allowedAttempts ?? 5,
            rateLimit: config.emailOTP?.rateLimit ?? { window: 60, max: 3 },
            async sendVerificationOTP({ email, otp, type }) {
                if (config.email?.sendVerificationOTP) {
                    await config.email.sendVerificationOTP({ email, otp, type });
                    return;
                }
                if (!resendApiKey) {
                    if (isLocalRequest) {
                        console.log(`[${appLabel}] ${type} OTP for ${email}: ${otp}`);
                        return;
                    }
                    throw new Error("RESEND_API_KEY is not configured");
                }
                await sendResendOtpEmail({
                    apiKey: resendApiKey,
                    from: emailFrom,
                    replyTo: config.email?.replyTo,
                    to: email,
                    otp,
                    type,
                    appName: config.appName,
                });
            },
        })
        : null;
    const socialProviders = buildSocialProviders(config);
    return betterAuth({
        database: config.db,
        baseURL,
        basePath: config.basePath ?? "/api/auth",
        secret,
        trustedOrigins: buildTrustedOrigins(config, request, requestUrl, isLocalRequest),
        advanced: {
            // Avoid __Secure- / Secure cookie rejection on plain http://localhost or LAN Wi-Fi in local dev
            useSecureCookies: isHttps,
        },
        emailAndPassword: {
            enabled: emailPasswordEnabled,
            minPasswordLength,
        },
        ...(socialProviders ? { socialProviders } : {}),
        plugins: emailOtpPlugin ? [emailOtpPlugin] : [],
    });
}
//# sourceMappingURL=auth.js.map