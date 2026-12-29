# CreditWise AI V3 — Statement Analyzer

## Upgrade your existing V2 project (Windows PowerShell)
1. Close the local backend and frontend dev servers. In C:\CreditWise\creditwise-ai run `git status`. Back up any local changes, including your private .env files, outside the Git repository.
2. Extract this upgrade ZIP into C:\CreditWise\creditwise-ai, allowing replacement of the named code files. This ZIP has no .env, credentials, node_modules, or Git metadata. If you edited a replacement file since V2, merge your changes instead of blindly overwriting it.
3. Open your existing Supabase project > SQL Editor > New query. Copy the contents of `supabase/statement_analyzer.sql` into the editor and run. It keeps existing records and adds two categories, import keys and a private merchant-memory table. For a brand-new project run the original schema.sql first. Do not run unrelated SQL scripts.
4. In VS Code terminal #1:
   ```powershell
   cd C:\CreditWise\creditwise-ai\backend
   npm.cmd ci
   npm.cmd test
   npm.cmd start
   ```
   Keep the current backend .env, including your working GEMINI_MODEL setting. If you previously hard-coded a different model in server.js, preserve it via GEMINI_MODEL in .env and Render.
5. In terminal #2:
   ```powershell
   cd C:\CreditWise\creditwise-ai\frontend
   npm.cmd ci
   npm.cmd test
   npm.cmd run dev
   ```
   Open http://localhost:5173/ and sign in. Select Statement analyzer.
6. Download the sample CSV from the analyzer. Upload it, then click Read statement. Six expense rows total 1765 INR. Two credits/repayments are excluded. Select Tea & Snacks for UPI RAMESH KUMAR and tick Remember. Choose a category for SRI SAI ENTERPRISES. Click Confirm & save. Check Expense studio (use All time if the sample dates are outside your current month). Reimport the exact sample and verify exact duplicates are not selected. To verify memory, make a separate test CSV with the same merchant on another date; it should suggest Tea & Snacks. Use a test account, not your personal account, and delete sample expenses afterwards.
7. Test a redacted real bank statement. PDF is supported for text-based single-amount transaction lines starting with a full date (YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY or DD Mon YYYY). Unmarked transactions require manual direction confirmation. Multiple date/amount columns or scans may require CSV export; OCR and every issuer format are not supported. CSV uses Date, Description, Amount, Type (DR/CR), or separate Debit/Credit columns. Always compare all totals and missing rows to the original. The original file and PDF password are processed in the browser and not saved or sent to the API.
8. Optional Gemini suggestions send masked merchant descriptions only after consent. They may still contain names; use rules/manual review if you prefer not to share them. Gemini never sets amounts, dates or debit/credit direction. Confirm assignments, and remember only unambiguous recurring merchants. Exact-file repeated rows are deduplicated by user, file hash and row index; similar existing transactions start unchecked as possible duplicates. Different formats/overlapping statements are not guaranteed to deduplicate.
9. When local tests pass, publish:
   ```powershell
   cd C:\CreditWise\creditwise-ai
   git status
   git add frontend backend supabase/statement_analyzer.sql UPGRADE_V3.md
   git diff --cached --stat
   git commit -m "Add statement analyzer and merchant memory"
   git push origin main
   ```
   Review git status before committing; do not stage .env or real statements. Render and GitHub Pages use the existing repo; if auto-deploy is off, trigger deploy manually. No new environment variables are required. Existing GitHub variables and Render secrets stay unchanged. Run the SQL migration before deployment.

## Included verification
Frontend automated tests (9) and backend automated tests (6) passed locally; Vite production build succeeded with a bundle-size warning. Live Supabase, Gemini and deployed browser/real issuer statements still require your testing. The project is based on the V2 archive supplied earlier, not a fresh clone of your live repo.
