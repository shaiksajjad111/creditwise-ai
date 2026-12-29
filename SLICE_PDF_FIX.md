# CreditWise AI — Slice PDF parser fix

Apply only to CreditWise AI V3. Stop the Vite frontend (Ctrl+C), then extract this ZIP into C:\CreditWise\creditwise-ai, replacing four frontend source files. No new dependency, environment setting, or Supabase migration is required.

From PowerShell:

```powershell
cd C:\CreditWise\creditwise-ai\frontend
npm.cmd test
npm.cmd run dev
```

Open http://localhost:5173 and upload a Slice text PDF. Review and classify expenses before saving. The existing backend can remain running.

The parser recognizes the multiline Slice layout where the merchant and amount precede a short date. It tracks Spends, Bank transfers, and Refunds & repayments separately, and reconciles their extracted totals against the statement summary. It ignores informational pages and GST summaries. Only purchases are selected for expense import; refunds and fees are not netted into expenses. Ambiguous merchant names remain unclassified; truncated names are not eligible for merchant memory. Other PDF formats still use the prior generic parser.

Verification: 11 frontend unit tests passed, production build passed (bundle-size warning), and the supplied Slice PDF was parsed locally using PDF.js with all three section totals matching. Live database and browser UI require testing on your system. This ZIP contains no real statements, transaction data, credentials, or environment files. The test data is fictional.
