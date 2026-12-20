import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { afterEach, describe, expect, test, vi } from "vitest";
import { BETTER_AUTH_CORE_SQL } from "../src/migrations.js";
import {
  createAuth,
  handleAuthRequest,
  isLocalHostname,
  parseTrustedOrigins,
  sendResendOtpEmail,
  type AuthOneConfig,
  type D1DatabaseLike,
  type D1PreparedStatementLike,
} from "../src/index.js";

const SECRET = "test-secret-with-plenty-of-entropy-1234567890";

function createSqliteD1Shim(): D1DatabaseLike {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(BETTER_AUTH_CORE_SQL);

  function toSqlParam(value: unknown): SQLInputValue {
    if (value === undefined) return null;
    if (typeof value === "boolean") return value ? 1 : 0;
    if (value instanceof Date) return value.toISOString();
    return value as SQLInputValue;
  }

  function makeStatement(query: string, params: SQLInputValue[] = []): D1PreparedStatementLike {
    const stmt: D1PreparedStatementLike = {
      bind(...values: unknown[]) {
        return makeStatement(query, values.map(toSqlParam));
      },
      async first<T = Record<string, unknown>>(colName?: string) {
        const row = sqlite.prepare(query).get(...params) as Record<string, unknown> | undefined;
        if (!row) return null;
        if (colName) return (row[colName] as T) ?? null;
        return row as T;
      },
      async run<T = Record<string, unknown>>() {
        const info = sqlite.prepare(query).run(...params);
        return {
          results: [] as T[],
          success: true,
          meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) },
        };
      },
      async all<T = Record<string, unknown>>() {
        const prepared = sqlite.prepare(query);
        const trimmed = query.trimStart().toUpperCase();
        if (trimmed.startsWith("SELECT") || trimmed.startsWith("PRAGMA") || trimmed.includes("RETURNING")) {
          const rows = prepared.all(...params) as T[];
          return { results: rows, success: true, meta: { changes: 0, last_row_id: null } };
        }
        const info = prepared.run(...params);
        return {
          results: [] as T[],
          success: true,
          meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) },
        };
      },
      async raw<T = unknown[]>() {
        const rows = sqlite.prepare(query).all(...params) as Record<string, unknown>[];
        return rows.map((row) => Object.values(row) as T);
      },
    };
    return stmt;
  }

  return {
    prepare: (query: string) => makeStatement(query),
    async batch<T = unknown>(statements: D1PreparedStatementLike[]) {
      return Promise.all(statements.map((stmt) => stmt.all<T>()));
    },
    async exec(query: string) {
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
  };
}

function makeConfig(overrides: Partial<AuthOneConfig> = {}): AuthOneConfig {
  return {
    db: createSqliteD1Shim(),
    secret: SECRET,
    appName: "Test App",
    emailAndPassword: { minPasswordLength: 4 },
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("migrations and helpers", () => {
  test("BETTER_AUTH_CORE_SQL matches db/migrations/0001_better_auth.sql", () => {
    const fileSql = readFileSync(join(import.meta.dirname, "../db/migrations/0001_better_auth.sql"), "utf8");
    expect(BETTER_AUTH_CORE_SQL.trim()).toBe(fileSql.trim());
  });

  test("isLocalHostname recognizes loopback and private LAN hosts only", () => {
    expect(isLocalHostname("localhost")).toBe(true);
    expect(isLocalHostname("127.0.0.1")).toBe(true);
    expect(isLocalHostname("[::1]")).toBe(true);
    expect(isLocalHostname("192.168.1.42")).toBe(true);
    expect(isLocalHostname("10.0.0.8")).toBe(true);
    expect(isLocalHostname("172.16.0.1")).toBe(true);
    expect(isLocalHostname("myapp.example")).toBe(false);
    expect(isLocalHostname("172.32.0.1")).toBe(false);
  });

  test("parseTrustedOrigins parses arrays and comma-separated strings", () => {
    expect(parseTrustedOrigins(undefined)).toEqual([]);
    expect(parseTrustedOrigins(" https://a.com , , https://b.com ")).toEqual(["https://a.com", "https://b.com"]);
    expect(parseTrustedOrigins([" https://a.com ", ""])).toEqual(["https://a.com"]);
  });
});

describe("handleAuthRequest HTTP guards", () => {
  test("rejects unsupported methods with 405 and Allow header", async () => {
    const req = new Request("http://localhost:3000/api/auth/get-session", { method: "DELETE" });
    const res = await handleAuthRequest(req, makeConfig());
    expect(res.status).toBe(405);
    expect(res.headers.get("Allow")).toBe("GET, POST");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  test("blocks cross-site POST requests via Sec-Fetch-Site", async () => {
    const req = new Request("https://myapp.example/api/auth/sign-in/email", {
      method: "POST",
      headers: { "Sec-Fetch-Site": "cross-site", "Content-Type": "application/json" },
      body: JSON.stringify({ email: "a@b.com", password: "1234" }),
    });
    const res = await handleAuthRequest(req, makeConfig({ trustedOrigins: ["https://myapp.example"] }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ code: "FORBIDDEN", message: "Cross-site auth request blocked." });
  });

  test("returns 503 AUTH_UNCONFIGURED when secret is missing", async () => {
    const req = new Request("https://myapp.example/api/auth/get-session", { method: "GET" });
    const res = await handleAuthRequest(req, makeConfig({ secret: "   " }));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ code: "AUTH_UNCONFIGURED", message: "Auth service is not configured." });
  });
});

describe("Better Auth + D1 end-to-end flows", () => {
  test("signs up, gets session, and signs out with non-Secure cookies on http://localhost", async () => {
    const config = makeConfig();

    const signUpRes = await handleAuthRequest(
      new Request("http://localhost:3000/api/auth/sign-up/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
          "Sec-Fetch-Site": "same-origin",
        },
        body: JSON.stringify({ name: "Reader", email: "reader@example.com", password: "1234" }),
      }),
      config,
    );

    expect(signUpRes.status).toBe(200);
    expect(signUpRes.headers.get("Cache-Control")).toBe("no-store");
    const cookieHeader = signUpRes.headers.get("set-cookie") ?? "";
    expect(cookieHeader).toContain("better-auth.session_token=");
    expect(cookieHeader).not.toContain("__Secure-");
    expect(cookieHeader.toLowerCase()).not.toContain("; secure");

    const cookiePair = cookieHeader.split(";")[0]!;
    const sessionRes = await handleAuthRequest(
      new Request("http://localhost:3000/api/auth/get-session", {
        method: "GET",
        headers: { Cookie: cookiePair },
      }),
      config,
    );
    expect(sessionRes.status).toBe(200);
    const sessionBody = (await sessionRes.json()) as { user?: { email?: string } };
    expect(sessionBody.user?.email).toBe("reader@example.com");
  });

  test("uses Secure cookies on HTTPS origins", async () => {
    const config = makeConfig({
      baseURL: "https://myapp.example",
      trustedOrigins: ["https://myapp.example", "https://www.myapp.example"],
    });

    const signUpRes = await handleAuthRequest(
      new Request("https://myapp.example/api/auth/sign-up/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://myapp.example",
          "Sec-Fetch-Site": "same-origin",
        },
        body: JSON.stringify({ name: "Reader", email: "https@example.com", password: "1234" }),
      }),
      config,
    );

    expect(signUpRes.status).toBe(200);
    const cookieHeader = signUpRes.headers.get("set-cookie") ?? "";
    expect(cookieHeader).toContain("__Secure-better-auth.session_token=");
    expect(cookieHeader.toLowerCase()).toContain("secure");
  });

  test("sends branded OTP via Resend and verifies sign-in OTP", async () => {
    let sentPayload: Record<string, unknown> | null = null;
    let capturedOtp = "";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      sentPayload = JSON.parse(String(init?.body)) as Record<string, unknown>;
      const subject = String(sentPayload.subject ?? "");
      capturedOtp = subject.split(" — ")[0] ?? "";
      return new Response(JSON.stringify({ id: "email_123" }), { status: 200 });
    });

    const config = makeConfig({
      appName: "My App",
      baseURL: "https://myapp.example",
      trustedOrigins: ["https://myapp.example"],
      email: {
        resendApiKey: "re_test_123",
        from: "My App <no-reply@myapp.example>",
        replyTo: "support@myapp.example",
      },
    });

    const sendRes = await handleAuthRequest(
      new Request("https://myapp.example/api/auth/email-otp/send-verification-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://myapp.example" },
        body: JSON.stringify({ email: "otp@example.com", type: "sign-in" }),
      }),
      config,
    );
    expect(sendRes.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(sentPayload).toMatchObject({
      from: "My App <no-reply@myapp.example>",
      reply_to: "support@myapp.example",
      to: ["otp@example.com"],
    });
    expect(String(sentPayload?.["html"])).toContain("My App");
    expect(capturedOtp).toMatch(/^\d{6}$/);

    const verifyRes = await handleAuthRequest(
      new Request("https://myapp.example/api/auth/sign-in/email-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://myapp.example" },
        body: JSON.stringify({ email: "otp@example.com", otp: capturedOtp }),
      }),
      config,
    );
    expect(verifyRes.status).toBe(200);
    const body = (await verifyRes.json()) as { user?: { email?: string } };
    expect(body.user?.email).toBe("otp@example.com");
  });

  test("logs OTP locally when resendApiKey is omitted on localhost, and rejects missing sender when apiKey is set", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const localConfig = makeConfig({ appName: "My App" });

    const localRes = await handleAuthRequest(
      new Request("http://localhost:3000/api/auth/email-otp/send-verification-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
        body: JSON.stringify({ email: "local@example.com", type: "sign-in" }),
      }),
      localConfig,
    );
    expect(localRes.status).toBe(200);
    expect(logSpy).toHaveBeenCalledWith(expect.stringMatching(/^\[My App\] sign-in OTP for local@example\.com: \d{6}$/));

    const missingFromConfig = makeConfig({
      baseURL: "https://myapp.example",
      trustedOrigins: ["https://myapp.example"],
      email: { resendApiKey: "re_test_123" },
    });
    await expect(
      handleAuthRequest(
        new Request("https://myapp.example/api/auth/email-otp/send-verification-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json", Origin: "https://myapp.example" },
          body: JSON.stringify({ email: "prod@example.com", type: "sign-in" }),
        }),
        missingFromConfig,
      ),
    ).rejects.toThrow("`email.from` is required");
  });

  test("sendResendOtpEmail throws when from is empty and createAuth validates required config", async () => {
    await expect(
      sendResendOtpEmail({
        apiKey: "re_test_123",
        from: "   ",
        to: "a@b.com",
        otp: "123456",
        type: "sign-in",
      }),
    ).rejects.toThrow("email.from must be a non-empty sender address");

    expect(() => createAuth(makeConfig({ secret: "" }), new Request("http://localhost:3000"))).toThrow(
      "`secret` is required",
    );
  });
});

describe("socialProviders.google", () => {
  test("wires trimmed Google OAuth options into Better Auth and handles local + HTTPS social sign-in", async () => {
    const localConfig = makeConfig({
      socialProviders: {
        google: {
          clientId: "  google-client-id.apps.googleusercontent.com  ",
          clientSecret: "  google-client-secret  ",
          prompt: "select_account",
          accessType: "offline",
          scope: ["openid", "email", "profile"],
        },
      },
    });

    const auth = createAuth(localConfig, new Request("http://localhost:5173/api/auth/sign-in/social"));
    expect(auth.options.socialProviders?.google).toMatchObject({
      clientId: "google-client-id.apps.googleusercontent.com",
      clientSecret: "google-client-secret",
      prompt: "select_account",
      accessType: "offline",
      scope: ["openid", "email", "profile"],
    });

    const localRes = await handleAuthRequest(
      new Request("http://localhost:5173/api/auth/sign-in/social", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:5173",
          "Sec-Fetch-Site": "same-origin",
        },
        body: JSON.stringify({ provider: "google", callbackURL: "/home" }),
      }),
      localConfig,
    );
    expect(localRes.status).toBe(200);
    expect(localRes.headers.get("Cache-Control")).toBe("no-store");
    const localCookie = localRes.headers.get("set-cookie") ?? "";
    expect(localCookie.toLowerCase()).not.toContain("; secure");
    const localBody = (await localRes.json()) as { url?: string; redirect?: boolean };
    expect(localBody.redirect).toBe(true);
    const localAuthUrl = new URL(localBody.url ?? "");
    expect(localAuthUrl.origin).toBe("https://accounts.google.com");
    expect(localAuthUrl.searchParams.get("client_id")).toBe("google-client-id.apps.googleusercontent.com");
    expect(localAuthUrl.searchParams.get("redirect_uri")).toBe("http://localhost:5173/api/auth/callback/google");
    expect(localAuthUrl.searchParams.get("prompt")).toBe("select_account");
    expect(localAuthUrl.searchParams.get("access_type")).toBe("offline");
    expect(localAuthUrl.searchParams.get("scope")).toContain("email");

    const prodConfig = makeConfig({
      baseURL: "https://myapp.example",
      trustedOrigins: ["https://myapp.example"],
      socialProviders: {
        google: {
          clientId: "  prod-client-id  ",
          clientSecret: "  prod-client-secret  ",
          redirectURI: "  https://myapp.example/api/auth/callback/google  ",
        },
      },
    });
    const prodRes = await handleAuthRequest(
      new Request("https://myapp.example/api/auth/sign-in/social", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://myapp.example",
          "Sec-Fetch-Site": "same-origin",
        },
        body: JSON.stringify({ provider: "google", callbackURL: "/home" }),
      }),
      prodConfig,
    );
    expect(prodRes.status).toBe(200);
    const prodCookie = prodRes.headers.get("set-cookie") ?? "";
    expect(prodCookie.toLowerCase()).toContain("secure");
    const prodBody = (await prodRes.json()) as { url?: string };
    const prodAuthUrl = new URL(prodBody.url ?? "");
    expect(prodAuthUrl.searchParams.get("client_id")).toBe("prod-client-id");
    expect(prodAuthUrl.searchParams.get("redirect_uri")).toBe("https://myapp.example/api/auth/callback/google");
  });

  test("omits socialProviders cleanly when unset or disabled", async () => {
    const unsetAuth = createAuth(makeConfig(), new Request("http://localhost:5173"));
    expect(unsetAuth.options.socialProviders).toBeUndefined();

    const disabledConfig = makeConfig({
      socialProviders: {
        google: {
          enabled: false,
          clientId: "",
          clientSecret: "",
        },
      },
    });
    const disabledAuth = createAuth(disabledConfig, new Request("http://localhost:5173"));
    expect(disabledAuth.options.socialProviders).toBeUndefined();

    const res = await handleAuthRequest(
      new Request("http://localhost:5173/api/auth/sign-in/social", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:5173",
          "Sec-Fetch-Site": "same-origin",
        },
        body: JSON.stringify({ provider: "google" }),
      }),
      disabledConfig,
    );
    expect(res.status).toBe(404);
  });

  test("fails fast when Google clientId or clientSecret is missing or whitespace", () => {
    expect(() =>
      createAuth(
        makeConfig({
          socialProviders: {
            google: { clientId: "   ", clientSecret: "secret" },
          },
        }),
        new Request("http://localhost:5173"),
      ),
    ).toThrow("`socialProviders.google.clientId` is required");

    expect(() =>
      createAuth(
        makeConfig({
          socialProviders: {
            google: { clientId: "id", clientSecret: "   " },
          },
        }),
        new Request("http://localhost:5173"),
      ),
    ).toThrow("`socialProviders.google.clientSecret` is required");
  });
});
