import path from "node:path";

const isProd = process.env.NODE_ENV === "production";
/**
 * DEMO_MODE=true is for public demos only: it turns on the clearly-labelled
 * sandbox gateway and the email outbox viewer in production, so visitors can try
 * checkout without real money. Never set it on a store that takes real payments.
 */
const demoMode = process.env.DEMO_MODE === "true";

function secret(): string {
  const s = process.env.APP_SECRET;
  if (s && s.length >= 32) return s;
  if (isProd) throw new Error("APP_SECRET must be set (32+ chars) in production.");
  return "dev-only-insecure-secret-change-me-0123456789abcdef";
}

export const config = {
  isProd,
  demoMode,
  /** Show emails at /dev/outbox instead of sending them (dev, or demo without an email provider). */
  get devOutbox() { return (!isProd || demoMode) && !process.env.RESEND_API_KEY; },
  appUrl: process.env.APP_URL || "http://localhost:3000",
  get secret() {
    return secret();
  },
  dataDir: path.resolve(process.cwd(), process.env.DATA_DIR || "./storage"),
  platformFeeBps: Number(process.env.PLATFORM_FEE_BPS || 1000),
  downloadTtlMin: Number(process.env.DOWNLOAD_LINK_TTL_MINUTES || 30),
  downloadLimit: Number(process.env.DOWNLOAD_LIMIT_PER_FILE || 10),
  /** Sandbox payments can never be enabled in production. */
  sandboxPayments: (!isProd && (process.env.PAYMENTS_SANDBOX ?? "true") !== "false") || demoMode,
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || "",
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
  },
  paystack: {
    secretKey: process.env.PAYSTACK_SECRET_KEY || "",
    currency: process.env.PAYSTACK_CURRENCY || "NGN",
    usdRate: Number(process.env.PAYSTACK_USD_RATE || 1550),
  },
  flutterwave: {
    secretKey: process.env.FLUTTERWAVE_SECRET_KEY || "",
    webhookHash: process.env.FLUTTERWAVE_WEBHOOK_HASH || "",
  },
  email: {
    resendKey: process.env.RESEND_API_KEY || "",
    from: process.env.EMAIL_FROM || "Pressing <receipts@pressing.local>",
  },
};
