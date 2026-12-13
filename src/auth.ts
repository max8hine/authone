import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { sendResendOtpEmail } from "./email";

const DEFAULT_EMAIL_FROM = "AuthOne <onboarding@resend.dev>";

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);
const PRIVATE_LAN_ORIGIN = /^http:\/\/(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(?::\d+)?$/;

function parseTrustedOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function buildTrustedOrigins(env: Env, request: Request, isLocalRequest: boolean): string[] {
  const origins = new Set<string>(parseTrustedOrigins(env.TRUSTED_ORIGINS));
  if (env.BETTER_AUTH_URL) origins.add(env.BETTER_AUTH_URL);

  if (isLocalRequest) {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
    origins.add("http://localhost:8787");
    origins.add("http://127.0.0.1:8787");

    // Allow phones testing over local Wi-Fi (e.g. http://192.168.1.236:3000) during local dev only
    const reqOrigin = request.headers.get("origin");
    if (reqOrigin && PRIVATE_LAN_ORIGIN.test(reqOrigin)) {
      origins.add(reqOrigin);
    }
  }

  return [...origins];
}

// Built per request. Do not keep the instance in module state.
export function createAuth(env: Env, request: Request) {
  const requestUrl = new URL(request.url);
  const isLocalRequest = LOCAL_HOSTNAMES.has(requestUrl.hostname);
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const isHttps = forwardedProto ? forwardedProto === "https" : requestUrl.protocol === "https:";

  return betterAuth({
    database: env.DB,
    baseURL: isLocalRequest ? requestUrl.origin : env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: buildTrustedOrigins(env, request, isLocalRequest),
    advanced: {
      // Avoid __Secure- / Secure cookie rejection on plain http://localhost or LAN Wi-Fi in local dev
      useSecureCookies: isHttps,
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 4,
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 300,
        storeOTP: "hashed",
        allowedAttempts: 5,
        rateLimit: { window: 60, max: 3 },
        async sendVerificationOTP({ email, otp, type }) {
          const apiKey = env.RESEND_API_KEY?.trim();
          if (!apiKey) {
            if (isLocalRequest) {
              console.log(`[AuthOne] ${type} OTP for ${email}: ${otp}`);
              return;
            }
            throw new Error("RESEND_API_KEY is not configured");
          }

          const from = env.EMAIL_FROM?.trim() || DEFAULT_EMAIL_FROM;
          await sendResendOtpEmail({ apiKey, from, to: email, otp, type });
        },
      }),
    ],
  });
}
