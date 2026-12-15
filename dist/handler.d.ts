import type { AuthOneConfig } from "./types.js";
/**
 * Handles an incoming `/api/auth/*` Web `Request` using the caller's D1 binding and AuthOne config.
 * Enforces allowed HTTP methods, same-site `Sec-Fetch-Site` defense on mutations, and `Cache-Control: no-store`.
 */
export declare function handleAuthRequest(request: Request, config: AuthOneConfig): Promise<Response>;
//# sourceMappingURL=handler.d.ts.map