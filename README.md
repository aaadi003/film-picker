# Film Picker 1.2

Version 1.2 adds mobile comparison, editable viewing activity, private assistant handoff, synchronized guest saves and two new film guides. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` before release.

**Stop Scrolling. Start Watching.** AI-powered movie discovery built with Next.js, TypeScript, Tailwind CSS, TMDB, Gemini and Supabase.

## Quick start

Use a supported Node.js LTS release (22.13 or newer) for development and linting.

```bash
npm install
cp .env.example .env.local   # then fill in the keys
npm run dev                  # http://localhost:3000
```

Before deploying: `npm run typecheck && npm test && npm run build`. Commit the `package-lock.json` that `npm install` creates.

## Keys

| Variable | Needed for | Where to get it |
| --- | --- | --- |
| `TMDB_API_READ_ACCESS_TOKEN` | All movie data (required) | themoviedb.org, Settings, API |
| `GEMINI_API_KEY` | AI assistant | aistudio.google.com/apikey |
| `GEMINI_MODEL` | Optional model override | ai.google.dev/gemini-api/docs/models |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Accounts and sync | Supabase, Project Settings, API |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Contact page | your address |

Without Gemini or Supabase the rest of the app still works.

## Supabase setup

1. Create a project.
2. Open the SQL editor and run missing SQL files in `supabase/migrations` in numerical order through 0003 (or `supabase db push` with the CLI).
3. Authentication, URL Configuration: set the Site URL and add `http://localhost:3000/**` and `https://YOUR-DOMAIN/**` to Redirect URLs. Password reset depends on this.

The app never uses the `service_role` key. Do not add it.

## Deploy to Vercel

Push to GitHub, import the repository in Vercel, add the variables above, deploy. Then update the Supabase redirect URLs with the live domain.

## How it works

```
src/app/          pages and API routes
src/components/   interface
src/lib/          tmdb, discovery, ranking, ai, validation, library
supabase/         database migration
tests/            unit tests
```

**Preference search:** criteria are validated (Zod), turned into TMDB discover, keyword and similar-movie queries, hard-filtered, then ranked.

**AI search:** Gemini converts the sentence into the same criteria. Its output is validated and clamped; movies only ever come from TMDB. The chat reply is written by code. Optional "AI notes" are model-written, shown separately from verified reasons, and can still be wrong.

**Ranking** (`src/lib/ranking.ts`, edit `WEIGHTS`): genre 25, theme 20, language 15, rating 15, your taste 10, popularity/quality 10, period 5, runtime 5. Only signals that apply are counted. Ratings are vote-count adjusted and a diversity pass avoids near-duplicates.

**Moods** are not a TMDB feature. `MOODS` in `src/lib/constants.ts` maps each one to genres and keywords.

**Group mode** works on one device or by passing an invite link along. It is not a live shared session.

## Before you launch

Run `npm run prelaunch`. It exits with an error until all of these are done:

1. **Custom domain.** In Vercel: Project, Settings, Domains, add your domain and set the DNS records Vercel shows at your registrar. Then set `NEXT_PUBLIC_SITE_URL=https://your-domain` in Vercel's environment variables and redeploy. Also add the domain to Supabase's Redirect URLs.
2. **Favicon.** Included in `public/` (ico, svg, 192px, Apple touch icon). Replace the files to change the design, keeping the same names.
3. **Privacy policy and terms.** Pages exist at `/privacy` and `/terms` and are linked in the footer. Set `NEXT_PUBLIC_OPERATOR_NAME` and `NEXT_PUBLIC_SUPPORT_EMAIL`, and have a lawyer review the text for your country.
4. **No "Made with AI" tag.** The check fails if one appears in the code. The Next.js corner badge is development-only and is turned off.
5. **TMDB logo.** The official short logo is included in `public/tmdb-logo.svg`.

After deploying, `npm run prelaunch:live` checks the real site: pages, icons and robots.txt respond.

## Design rules enforced by the check

No gradients, purple, pill-shaped buttons, emoji or symbol icons, em dashes, looping or scroll animation, cursor effects, or fake reviews and counters. Changing the look? Edit the colours at the top of `src/app/globals.css`.

## Limits to know before a public launch

- API requests have per-instance limits. Free-text AI searches also use a shared regional counter on Vercel. Keep provider quotas in place because concurrent instances can update the same cached count.
- There is no self-service account deletion; delete users from the Supabase dashboard.
- TMDB requires attribution including its logo. The text is in the footer; the logo comes from themoviedb.org/about/logos-attribution. Commercial use needs a TMDB commercial licence.
- Have the Privacy Policy and Terms reviewed; they are plain-language starting points.

## Troubleshooting

- **"Couldn't reach TMDB"** on an Indian connection: some ISPs block `api.themoviedb.org`. Try another network or DNS. A Vercel deployment calls TMDB from Vercel's servers.
- **AI errors:** check the key, quota and that `GEMINI_MODEL` is available to your account. The server log shows the underlying message.
- **Next.js updates:** the Next.js team has announced a security release for 15 December 2026. Run `npm install next@latest` once it is out.

## Security

See `SECURITY.md` for the audit, the hardening that was added and the steps only you can do (run `0002_security_hardening.sql`, turn email confirmation on, rotate any key that was ever shown on screen, run `npm audit`).

## Account rollout

Apply 0003 after 0002 to save profiles and preferences together. Older installations use two saves until the function exists.
For Google sign-in, configure the Google provider in Supabase with its OAuth client and callback URL. Allow the deployed /profile and /reset-password redirects in Auth settings. The Google button appears when the project reports Google enabled.
