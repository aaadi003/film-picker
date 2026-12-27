# Security audit and hardening notes

Audit date: 11 December 2026. Scope: this project's code, configuration and database scripts.
Your API keys and the behaviour of every endpoint were left as they were.

## What was checked and what was found

| Area | Result |
|---|---|
| Secrets in code | None. Searched every file for JWT-style tokens, `sb_publishable_`, `AIza` keys and `service_role`. The only keys are read from environment variables. |
| Server-only keys | `TMDB_API_READ_ACCESS_TOKEN`, `TMDB_API_KEY` and `GEMINI_API_KEY` are read only in server code (`src/lib/tmdb.ts`, `src/lib/ai.ts`). They have no `NEXT_PUBLIC_` prefix, so Next.js never sends them to the browser. |
| Public keys | `NEXT_PUBLIC_SUPABASE_URL` and the publishable key are meant to be public. They are safe because row level security limits what they can do. The Supabase `service_role` key is not used anywhere. |
| Admin routes | There are none. The app has no admin pages or admin API. All user data is protected in the database (row level security), not by hiding pages. |
| Authentication | Supabase Auth handles sign up, login, sessions and password reset. Passwords are never stored or handled by this code; Supabase hashes them with bcrypt. |
| Authorisation | Row level security is on for all 7 tables and every policy compares `auth.uid()` with the row's owner. Retested with PostgreSQL 16: user B cannot read or write user A's rows; signed-out visitors cannot read anything. |
| XSS | No `dangerouslySetInnerHTML`, `innerHTML` or `eval` anywhere. React escapes all text. Links and image paths from TMDB are now validated before use. |
| CORS | No CORS headers are sent, so browsers refuse cross-site reads. Cross-site POST and GET requests are also refused by the server (see below). |
| Debug mode | `devIndicators` is off, `poweredByHeader` is off, production source maps are off, and nothing logs keys. Error responses never include stack traces. |
| Exposed files | `public/` holds only icons. `.env*` files, keys and certificates are ignored by git. |
| Dependencies | Only seven runtime dependencies. Their versions could not be audited or updated in the offline build sandbox; see "What you must do", step 7. |

## Changes made

1. **Security headers** (`next.config.ts`): Content Security Policy, HSTS, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy` for `/api`. The policy allows only this site, TMDB images, your Supabase project and the YouTube privacy player. `unsafe-eval` is added only for `npm run dev`.
2. **Rate limiting** (`src/lib/http.ts`): every API route now has a per-address limit, including the read-only ones that spend your TMDB quota. The AI route also has a cap across all visitors (300 per hour per server instance) to protect the Gemini quota. The old limiter cleared everything when full; it now drops only the oldest entries.
3. **Same-origin check**: a request whose `Origin` is another website is refused with 403.
4. **Request limits**: JSON bodies must be `application/json` and at most 260,000 bytes to accommodate two lists of up to 10,000 movie IDs, checked before and while reading.
5. **Login form** (`AuthView.tsx`): email trimmed and lowercased, password length 10 to 72 for new passwords, a 30 second pause after 5 failed logins, input length limits.
6. **Profile text** (`supabase.ts`): control characters removed and length limited before saving.
7. **TMDB data**: provider links must be `https://www.themoviedb.org/...`; image paths must be plain file names.
8. **Database** (`supabase/migrations/0002_security_hardening.sql`): size limits on text and arrays, a cap on rows per user, trigger functions no longer callable through the API, and new tables not exposed to signed-out visitors by default.
9. **`.gitignore`**: now ignores every `.env.*` file except `.env.example`, plus keys and certificates.
10. **Tests**: 5 new unit tests (23 in total) cover the origin check, body limits, rate limits and link validation.

## What you must do yourself

These cannot be done from the project files.

1. **Run the new SQL once.** Supabase, SQL Editor, paste `supabase/migrations/0002_security_hardening.sql`, Run.
2. **Turn email confirmation back on.** Supabase, Authentication, Sign In / Providers, Email, Confirm email: on. Also set the minimum password length to 10 there, and enable leaked password protection if your plan offers it.
3. **Supabase URL settings.** Authentication, URL Configuration: Site URL is your real domain, and the redirect list holds only your domain and `http://localhost:3000/**`.
4. **Rotate keys that appeared in screenshots.** Your TMDB token, Gemini key and Supabase key were visible in photos shared during setup. Create new ones (TMDB settings, Google AI Studio, Supabase project settings), replace them in `.env.local` and in Vercel, and delete the old ones.
5. **Put keys only in Vercel's Environment Variables**, never in code, chat, screenshots or git. Do not add `NEXT_PUBLIC_` to the TMDB or Gemini names.
6. **Set a quota on the Gemini key** in Google AI Studio or Cloud Console. The in-app limiter counts per server instance only.
7. **Update dependencies.** The sandbox used for this work had no internet, so nothing could be updated here. On your computer run `npm audit`, then `npm install next@latest` when the security release announced for 15 December 2026 is out, then `npm audit` again and `npm run build`. Commit `package-lock.json`.
8. **Check git history for leaked secrets.** The zip contains no git history, so this needs your own repository. In the project folder:
   ```
   git log --all --oneline
   git log --all --full-history -- .env .env.local
   git log --all -p -S "eyJ" -- . ":(exclude)package-lock.json"
   git log --all -p -S "sb_publishable_" -S "AIza"
   ```
   For a thorough scan install gitleaks (`winget install gitleaks`) and run `gitleaks detect`. If anything real shows up, rotate that key (step 4); deleting the file later does not remove it from history.
9. **Test the headers once.** Run `npm run dev`, open the site and the browser console (F12). Any line starting "Refused to load" names a source to add to the policy in `next.config.ts`. This was not possible to run here, because Next.js could not be installed in the build sandbox.

## Known limits

- The rate limiter keeps its counters in memory. On Vercel each server instance counts separately. For a hard guarantee use a shared store such as Upstash.
- The Content Security Policy keeps `'unsafe-inline'` for scripts because Next.js writes small inline scripts. A stricter nonce-based policy needs middleware and testing on a real build.
- Anyone can create an account. Add a CAPTCHA in Supabase (Authentication, Attack Protection) if bots become a problem.
- The legal pages are templates and need review by a qualified person before launch.
