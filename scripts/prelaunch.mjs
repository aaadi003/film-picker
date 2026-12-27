// Run with `npm run prelaunch`. Exits 1 if anything blocks launch.
// Add --live to also check the deployed site over the network.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const root = resolve(args.find((a) => !a.startsWith("--")) ?? ".");
const live = args.includes("--live");

function loadEnv(file) {
  const out = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith("#")) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}
const env = { ...loadEnv(join(root, ".env")), ...loadEnv(join(root, ".env.production")), ...loadEnv(join(root, ".env.local")), ...process.env };

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });
const read = (p) => (existsSync(join(root, p)) ? readFileSync(join(root, p), "utf8") : "");
const walk = (dir) => (existsSync(dir) ? readdirSync(dir).flatMap((f) => {
  const full = join(dir, f);
  return statSync(full).isDirectory() ? (f === "node_modules" || f === ".next" ? [] : walk(full)) : [full];
}) : []);

// 1. Custom domain
const site = env.NEXT_PUBLIC_SITE_URL ?? "";
let host = "";
try { host = new URL(site).hostname; } catch {}
const bad = !host || host === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(host) || /\.(vercel\.app|netlify\.app|pages\.dev|onrender\.com|github\.io)$/.test(host) || !host.includes(".");
check("Custom domain set in NEXT_PUBLIC_SITE_URL (https, not a hosting subdomain)", site.startsWith("https://") && !bad, site || "not set");

// 2. Favicon set
const fav = ["public/favicon.ico", "public/icon.svg", "public/icon-192.png", "public/apple-icon.png"];
for (const f of fav) check(`Icon file ${f}`, existsSync(join(root, f)) && statSync(join(root, f)).size > 100);
const ico = existsSync(join(root, "public/favicon.ico")) ? readFileSync(join(root, "public/favicon.ico")) : Buffer.alloc(0);
check("favicon.ico is a real ICO file", ico.length > 6 && ico.readUInt16LE(0) === 0 && ico.readUInt16LE(2) === 1);
check("Layout declares the icons", /icons:/.test(read("src/app/layout.tsx")));

// 3. Legal pages
const privacy = read("src/app/privacy/page.tsx"), terms = read("src/app/terms/page.tsx"), footer = read("src/components/Footer.tsx");
check("Privacy policy page exists", privacy.length > 2000);
check("Terms and conditions page exists", terms.length > 2000);
check("Footer links to both pages", footer.includes('"/privacy"') && footer.includes('"/terms"'));
check("Operator name set (NEXT_PUBLIC_OPERATOR_NAME)", (env.NEXT_PUBLIC_OPERATOR_NAME ?? "").trim().length >= 2);
check("Contact email set and valid (NEXT_PUBLIC_SUPPORT_EMAIL)", /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(env.NEXT_PUBLIC_SUPPORT_EMAIL ?? ""), env.NEXT_PUBLIC_SUPPORT_EMAIL || "not set");

// 4. TMDB terms
check("TMDB logo present (public/tmdb-logo.svg), required by TMDB's terms", existsSync(join(root, "public/tmdb-logo.svg")));

// 5. No "made with AI" badge
const files = [...walk(join(root, "src")), ...walk(join(root, "public"))].filter((f) => /\.(tsx?|css|svg|html|json)$/.test(f));
const text = (f) => readFileSync(f, "utf8");
const rel = (f) => f.slice(root.length + 1);
const badge = /(made|built|created|generated|designed|powered)\s+(with|by)\s+(ai|claude|chatgpt|gemini|v0|lovable|bolt|cursor|copilot)\b/i;
check('No "Made with AI" style badge in src or public', !files.some((f) => badge.test(text(f))), files.filter((f) => badge.test(text(f))).map(rel).join(", "));
check("Next.js development badge disabled", /devIndicators:\s*false/.test(read("next.config.ts")));

// 6. Design rules
const code = [...walk(join(root, "src"))].filter((f) => /\.(tsx?|css|svg)$/.test(f));
const rules = [
  ["No em dashes", /—/],
  ["No emoji or symbol icons", /[\p{Emoji_Presentation}←-⇿⌀-⏿☀-➿⬀-⯿️]/u],
  ["No gradients", /gradient/i],
  ["No pill-shaped buttons", /rounded-full|rounded-\[(9|[1-9]\d{2,})|border-radius:\s*(999|9999)/],
  ["No purple or violet", /violet|purple|fuchsia|lavender|#8b5cf6|#a855f7|#c4b5fd/i],
  ["No ambient or looping animation", /animate-(float|drift|bounce|ping)|framer-motion|IntersectionObserver|scroll-?reveal/i],
  ["No cursor effects", /mousemove|pointermove|cursor-none|cursor:\s*none/i],
  ["No fake counters, reviews or testimonials", /testimonial|\b\d[\d,.]*\s*[kKmM+]?\+?\s+(happy |active )?(customers|users|members|reviews|downloads)\b|trusted by/i],
];
for (const [name, re] of rules) {
  const hits = code.filter((f) => re.test(text(f))).map(rel);
  check(name, !hits.length, hits.join(", "));
}
const readme = read("README.md");
check("No em dashes in README", !/—/.test(readme));

// 7. Live checks
if (live) {
  const get = async (path) => {
    try { const r = await fetch(new URL(path, site), { redirect: "follow", signal: AbortSignal.timeout(15000) }); return r; } catch { return null; }
  };
  for (const path of ["/", "/privacy", "/terms", "/favicon.ico", "/icon.svg", "/apple-icon.png", "/robots.txt"]) {
    const r = await get(path);
    check(`Live: ${path} returns 200`, r?.ok, r ? String(r.status) : "unreachable");
  }
  const home = await (await get("/"))?.text?.();
  check("Live: page title is not a placeholder", !!home && /<title>[^<]{5,}/.test(home) && !/Create Next App/i.test(home));
}

let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${!r.ok && r.detail ? `  (${r.detail})` : ""}`);
}
console.log(failed ? `\n${failed} blocking item(s). Do not launch yet.` : "\nAll checks passed.");
if (!live) console.log("Tip: after deploying, run `npm run prelaunch:live` to check the real site.");
process.exit(failed ? 1 : 0);
