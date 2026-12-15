import type { SendOtpEmailParams } from "./types.js";
/**
 * Sends a verification OTP email via Resend's HTTP REST API (no SDK required).
 */
export declare function sendResendOtpEmail({ apiKey, from, replyTo, to, otp, type, appName, }: SendOtpEmailParams): Promise<void>;
//# sourceMappingURL=email.d.ts.map