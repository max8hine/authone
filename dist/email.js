const RESEND_API_URL = "https://api.resend.com/emails";
function escapeHtml(value) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}
function getOtpCopy(type) {
    switch (type) {
        case "email-verification":
            return {
                subject: "Verify your email address",
                heading: "Verify your email",
                intro: "Use the 6-digit code below to verify your email address.",
            };
        case "forget-password":
            return {
                subject: "Your password reset code",
                heading: "Reset your password",
                intro: "Use the 6-digit code below to reset your password.",
            };
        case "change-email":
            return {
                subject: "Confirm your new email address",
                heading: "Confirm email change",
                intro: "Use the 6-digit code below to confirm your new email address.",
            };
        case "sign-in":
        default:
            return {
                subject: "Your sign-in code",
                heading: "Sign in to your account",
                intro: "Use the 6-digit code below to sign in.",
            };
    }
}
/**
 * Sends a verification OTP email via Resend's HTTP REST API (no SDK required).
 */
export async function sendResendOtpEmail({ apiKey, from, replyTo, to, otp, type, appName, }) {
    const trimmedFrom = from.trim();
    if (!trimmedFrom) {
        throw new Error("AuthOne: email.from must be a non-empty sender address");
    }
    const { subject, heading, intro } = getOtpCopy(type);
    const safeOtp = escapeHtml(otp);
    const safeApp = appName?.trim();
    const brandLine = safeApp
        ? `<p style="margin:0 0 8px;font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#64748b;">${escapeHtml(safeApp)}</p>`
        : "";
    const html = [
        `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:460px;margin:0 auto;padding:24px;color:#0f172a;">`,
        brandLine,
        `<h2 style="margin:0 0 12px;font-size:20px;font-weight:600;">${escapeHtml(heading)}</h2>`,
        `<p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#334155;">${escapeHtml(intro)}</p>`,
        `<div style="margin:0 0 20px;padding:16px;border-radius:12px;background:#f1f5f9;text-align:center;font-size:28px;font-weight:700;letter-spacing:0.28em;color:#0f172a;">${safeOtp}</div>`,
        `<p style="margin:0;font-size:13px;line-height:1.5;color:#64748b;">This code expires in 5 minutes. If you didn't request it, you can ignore this email.</p>`,
        `</div>`,
    ].join("");
    const textPrefix = safeApp ? `${safeApp} — ` : "";
    const text = `${textPrefix}${heading}\n\n${intro}\n\nCode: ${otp}\n\nThis code expires in 5 minutes. If you didn't request it, you can ignore this email.`;
    const payload = {
        from: trimmedFrom,
        to: [to],
        subject: `${otp} — ${subject}`,
        html,
        text,
    };
    if (replyTo?.trim()) {
        payload.reply_to = replyTo.trim();
    }
    const response = await fetch(RESEND_API_URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
    });
    if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        const logLabel = safeApp || "AuthOne";
        console.error(`[${logLabel}] Resend API failed (${response.status}): ${errorText}`);
        throw new Error(`Failed to send verification email (${response.status})`);
    }
}
//# sourceMappingURL=email.js.map