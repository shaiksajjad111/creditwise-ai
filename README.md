# CreditWise AI 2.0

Voice/text expense tracking and card-offer interpretation — a research prototype for the Smart Dogs AI challenge.

## Upgrade your existing Windows project

1. Stop both Vite and Node terminals (Ctrl+C). Zip a backup of your existing project, **including your private configuration only if keeping the backup privately**.
2. Extract this ZIP to `C:\CreditWise`. The archive contains the `creditwise-ai` folder; merge with your existing folder and replace files when prompted. Existing `frontend/.env` and `backend/.env` are **not** in the archive, so your Gemini API key is preserved. Do not replace them with the examples.
3. In VS Code, open `C:\CreditWise\creditwise-ai`.
4. Create a dedicated project on https://supabase.com/dashboard (do not reuse the mock-test database). Wait for provisioning.
5. Open SQL Editor > New query, paste the entire contents of `supabase/schema.sql`, then Run. This creates the expense table and account-level Row Level Security.
6. In the project Connect dialog or project settings/API keys, copy its Project URL and **publishable** key (or legacy anon key). Never use a service_role or secret key anywhere in this app.
7. Under Authentication > URL Configuration set Site URL to `http://localhost:5173/` for local testing; add `http://localhost:5173/` as an allowed redirect. Enable the email provider and email confirmation. Supabase’s built-in email service is restricted to project-team addresses. To let your friend and reviewers confirm their own email or reset passwords, configure custom SMTP first (follow https://supabase.com/docs/guides/auth/auth-smtp). For controlled local testing only, you may use your own team email, create a dedicated confirmed test account in the dashboard, or temporarily disable confirmation in the local-testing project. Keep confirmation enabled for a public app.
8. Add the following to your current `frontend/.env`:

```env
VITE_API_URL=http://localhost:3001
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_OR_LEGACY_ANON_KEY
```

9. Keep the existing Gemini key in `backend/.env`, and append these lines (replace placeholders with the same Supabase URL and public key):

```env
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_OR_LEGACY_ANON_KEY
AI_DAILY_LIMIT=30
```

The remaining backend settings from v1 are unchanged: GEMINI_API_KEY, GEMINI_MODEL, FRONTEND_ORIGIN=http://localhost:5173, PORT=3001. Make sure there are no duplicate settings.

10. Terminal 1 (PowerShell):

```powershell
cd C:\CreditWise\creditwise-ai\backend
npm.cmd install
npm.cmd test
npm.cmd start
```

Open http://localhost:3001/health — authConfigured and geminiConfigured should be true. This does not test the actual credentials.

11. Terminal 2:

```powershell
cd C:\CreditWise\creditwise-ai\frontend
npm.cmd install
npm.cmd test
npm.cmd run dev
```

Open http://localhost:5173. If Vite chooses a different port, use the new exact origin in backend and Supabase redirect configuration, restart the backend, and open that Vite URL.

## Test plan (before sharing)

- Create test account A (and confirm via email if enabled), sign in, add ₹250 Food and ₹500 Travel manually or with AI; confirm total ₹750. Sign out and back in to verify persistence.
- Create separate test account B. It should see none of A's expenses. A still sees its original entries after signing back in. Try edit/delete with A's own entries. Do not use another person's real financial data.
- Test Telugu voice entry in a supported browser on localhost or HTTPS. Review every extracted transaction; amounts, dates and categories may be wrong.
- Generate report, then select Save as PDF in the print dialog. Test weekly/monthly/custom periods.
- Paste a real issuer's official card terms and intended use. Check each output against the supplied source; no live source retrieval is implemented.
- Without a session, a POST /api/assist request must return 401. Supabase RLS must protect all expenses, even if someone bypasses the frontend.
- Ask your friend to use sample data; measure time and collect genuine feedback.

## Deploy

**GitHub:** push the updated folder to your existing repo or new public repo. Review `git status` first; never commit `.env`, bank statements, test user details, recordings or API keys. If a secret was ever committed, rotate it. No real account data is in the archive.

**Render:** create Web Service from repo, root directory `backend`, build `npm ci`, start `npm start`, Node 22 or above. Set these environment variables:
- GEMINI_API_KEY (secret)
- GEMINI_MODEL (a model your Gemini project can access)
- SUPABASE_URL
- SUPABASE_PUBLISHABLE_KEY (public/anon only)
- FRONTEND_ORIGIN (for example https://your-github-user.github.io; **no** /creditwise-ai path; comma-separated for multiple approved origins)
- AI_DAILY_LIMIT=30

Check https://YOUR_RENDER_SERVICE.onrender.com/health. The API verifies Supabase user access tokens before making Gemini calls; basic rate limits are in memory and reset if the service restarts. Keep API usage within quota and disable the demo backend when not needed.

**GitHub Pages:** repository Settings > Secrets and variables > Actions > Variables. Add:
- VITE_API_URL = https://YOUR_RENDER_SERVICE.onrender.com
- VITE_SUPABASE_URL = your project URL
- VITE_SUPABASE_PUBLISHABLE_KEY = your publishable/anon key

Set Settings > Pages > Source to GitHub Actions, then push to main or run the included Deploy CreditWise Pages workflow. These frontend variables are public after build, as intended. Never enter Gemini or service-role secrets here.

**Supabase:** after deploying, set Site URL to your exact deployed Pages URL including repository path and trailing slash, e.g. `https://YOUR_GITHUB_USER.github.io/creditwise-ai/`. Add that same exact URL and local URL to allowed redirects. Test signup, confirmation, login and reset again. Only share the deployed link after testing two-account isolation.

## Scope and privacy

- Auth is real email/password via Supabase, display name is stored in Supabase user metadata, and expenses persist in the authenticated account. The earlier localStorage test records are not automatically uploaded. Re-enter only records you choose.
- Expense data is read/written under the user's Supabase token with RLS. No bank integration or card numbers required. AI sends consented text/audio (and, for card analysis, monthly category totals) to Google Gemini; check applicable service data terms before using real information.
- Card analyses interpret pasted terms and aren't stored in the cloud. The output can be printed to PDF. The model does not retrieve live bank offers or provide independently verified recommendations.
- Free tiers and available models/quotas can change. No paid services are required by the code, but check the providers before enabling any billing. Free email and AI quotas may constrain public testing.
- This is not financial advice or a credit score prediction. It does not encourage unnecessary spending to qualify for card benefits.
