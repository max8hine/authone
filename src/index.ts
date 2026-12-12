import { Hono } from "hono";
import { APIError } from "better-auth/api";
import { createAuth } from "./auth";
import { homeHtml } from "./home";

interface UserRow {
  id: string;
  name: string;
  email: string;
  emailVerified: number;
  image: string | null;
  createdAt: string;
  updatedAt: string;
}

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

function getEnvironmentName(env: Env, request: Request): "local" | "staging" | "production" {
  const { hostname } = new URL(request.url);
  if (LOCAL_HOSTNAMES.has(hostname)) return "local";
  if (env.BETTER_AUTH_URL?.includes("staging") || hostname.includes("staging")) return "staging";
  return "production";
}

const app = new Hono<{ Bindings: Env }>();

app.get("/", (c) => c.html(homeHtml));

app.get("/api/users", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, name, email, emailVerified, image, createdAt, updatedAt
     FROM "user"
     ORDER BY createdAt DESC`,
  ).all<UserRow>();

  return c.json({
    environment: getEnvironmentName(c.env, c.req.raw),
    users: results.map((u) => ({
      ...u,
      emailVerified: Boolean(u.emailVerified),
    })),
  });
});

app.post("/api/users", async (c) => {
  const body = await c.req.json<{ name?: string; email?: string; password?: string }>().catch(() => null);
  if (!body) {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const name = body.name?.trim();
  const email = body.email?.trim();
  const password = body.password;

  if (!name || !email || !password) {
    return c.json({ error: "Name, email, and password are required" }, 400);
  }

  try {
    const auth = createAuth(c.env, c.req.raw);
    const result = await auth.api.signUpEmail({
      body: { name, email, password },
    });

    return c.json({ user: result.user }, 201);
  } catch (err) {
    if (err instanceof APIError) {
      const status = typeof err.statusCode === "number" ? err.statusCode : 400;
      return c.json({ error: err.message || "Failed to create user" }, status as 400);
    }
    const message = err instanceof Error ? err.message : "Failed to create user";
    return c.json({ error: message }, 500);
  }
});

app.delete("/api/users/:id", async (c) => {
  const id = c.req.param("id");
  if (!id) {
    return c.json({ error: "User ID is required" }, 400);
  }

  const [, , deleteUserResult] = await c.env.DB.batch([
    c.env.DB.prepare(`DELETE FROM "session" WHERE "userId" = ?`).bind(id),
    c.env.DB.prepare(`DELETE FROM "account" WHERE "userId" = ?`).bind(id),
    c.env.DB.prepare(`DELETE FROM "user" WHERE "id" = ?`).bind(id),
  ]);

  if ((deleteUserResult.meta.changes ?? 0) === 0) {
    return c.json({ error: "User not found" }, 404);
  }

  return c.json({ deleted: true, id });
});

app.on(["GET", "POST"], "/api/auth/*", (c) => createAuth(c.env, c.req.raw).handler(c.req.raw));

export default app;
