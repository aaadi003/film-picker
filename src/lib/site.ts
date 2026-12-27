/** Who runs the site and how to reach them. Use a dedicated public inbox even when the deployment has legacy contact settings. */
export const operator = process.env.NEXT_PUBLIC_OPERATOR_NAME || "";
export const contactEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "filmpickerlive@gmail.com";
export const LEGAL_UPDATED = "10 December 2026";

export function publicOrigin(value = process.env.NEXT_PUBLIC_SITE_URL) {
  if (value) {
    try {
      const url = new URL(value);
      if (url.protocol === "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return url.origin;
    } catch { /* Use the deployed address below. */ }
  }
  return "https://film-picker-gamma.vercel.app";
}
