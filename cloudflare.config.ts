import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig(({ mode }) => {
	const isStaging = mode === "staging";

	return {
		accountId: "b7434f2606b1f83df43b489bedfa05bd",
		worker: {
			name: isStaging ? "authone-staging" : "authone",
			entrypoint,
			compatibilityDate: "2026-11-07",
			compatibilityFlags: ["nodejs_compat"],
			workersDev: true,
			previewUrls: false,
			observability: {
				enabled: true,
				traces: {
					enabled: true,
				},
			},
			env: {
				BETTER_AUTH_URL: bindings.text(
					isStaging
						? "https://authone-staging.maxshine.workers.dev"
						: "https://authone.maxshine.workers.dev",
				),
				TRUSTED_ORIGINS: bindings.text(
					isStaging
						? "https://thelight.nz,https://www.thelight.nz,https://*.the-light.maxshine.workers.dev,http://localhost:3000,http://127.0.0.1:3000"
						: "https://thelight.nz,https://www.thelight.nz",
				),
				// Change to e.g. "The Light <no-reply@thelight.nz>" once thelight.nz is verified in Resend
				EMAIL_FROM: bindings.text("AuthOne <onboarding@resend.dev>"),
				BETTER_AUTH_SECRET: bindings.secret(),
				RESEND_API_KEY: bindings.secret(),
				DB: bindings.d1(
					isStaging
						? {
								name: "authone-staging",
								id: "0a3dbfc3-43bc-4088-abcc-a2c0bf6bfd22",
							}
						: {
								name: "authone",
								id: "74e0029c-f9cd-40df-8abe-937e1e73074a",
							},
				),
			},
		},
	};
});
