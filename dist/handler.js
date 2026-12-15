import { createAuth } from "./auth.js";
const ALLOWED_METHODS = new Set(["GET", "POST"]);
const SITE_FETCHES = new Set(["same-origin", "same-site"]);
function jsonError(code, message, status) {
    return new Response(JSON.stringify({ code, message }), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
        },
    });
}
/**
 * Handles an incoming `/api/auth/*` Web `Request` using the caller's D1 binding and AuthOne config.
 * Enforces allowed HTTP methods, same-site `Sec-Fetch-Site` defense on mutations, and `Cache-Control: no-store`.
 */
export async function handleAuthRequest(request, config) {
    if (!ALLOWED_METHODS.has(request.method)) {
        return new Response("Method not allowed", {
            status: 405,
            headers: {
                Allow: "GET, POST",
                "Cache-Control": "no-store",
            },
        });
    }
    if (config.protectCrossSiteRequests !== false && request.method !== "GET") {
        const fetchSite = request.headers.get("Sec-Fetch-Site");
        if (fetchSite && !SITE_FETCHES.has(fetchSite)) {
            return jsonError("FORBIDDEN", "Cross-site auth request blocked.", 403);
        }
    }
    if (!config.db || !config.secret?.trim()) {
        return jsonError("AUTH_UNCONFIGURED", "Auth service is not configured.", 503);
    }
    const response = await createAuth(config, request).handler(request);
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "no-store");
    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}
//# sourceMappingURL=handler.js.map