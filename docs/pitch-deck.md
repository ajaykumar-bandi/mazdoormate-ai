# Pitch deck content

## 1. MazdoorMate AI

**Your Work. Your Wages. Your Voice.**

A multilingual, voice-first wage notebook that helps daily-wage workers keep their own work and payment history, understand what remains unpaid, and prepare respectful payment reminders.

**One-line demo:** a worker speaks a work day, reviews the details, confirms the record, then sees the locally calculated pending amount.

## 2. Problem to validate

Daily-wage work may span multiple contractors, sites and short engagements. Workers need a simple personal record of what work they report doing, what wage was agreed and what payment they say they received. A text-heavy ledger can be difficult to use for people who prefer speaking or have limited time to type.

These are problem hypotheses for field discovery, not claims that every worker has the same experience. Interview workers and worker-support organizations before asserting prevalence, wage-loss rates or willingness to pay.

## 3. Solution and differentiation

- Speak naturally in Telugu, Hindi, English or mixed language where the device and AI provider support it.
- Fill in missing details one question at a time; review a proposed write and explicitly confirm or cancel.
- Keep the ledger on the device by default, with deterministic calculations in integer paise.
- Track partial payments, separately held advances, due dates and contractor-wise balances without double-counting.
- Produce editable, respectful reminder drafts and a self-reported work passport.

**Positioning:** Khatabook and OkCredit are useful product comparables in digital ledgers and payment-record workflows. MazdoorMate's focus is the worker-side wage record and multilingual voice-to-ledger flow. This is a positioning hypothesis, not a claim that competitors lack accessibility or voice features. Compare current feature sets before publishing a competitive claim.

## 4. Addressable market

The relevant population is **not all Indian workers**. The first target is daily/casual-wage workers in selected sectors and geographies who want a personal work/payment record and can access a supported phone/browser.

MoSPI's PLFS 2023–24 reports a 58.2% worker population ratio for people aged 15+ under usual status. This is broad labour-market context, **not** MazdoorMate's addressable-user count. Use the report's employment-status, state and sector tables to calculate a defensible target cohort:

- **TAM:** workers in selected daily/casual-wage occupations and sectors, using PLFS employment-status and sector tables.
- **SAM:** the TAM subset reachable through supported languages, compatible devices and initial partner geographies.
- **SOM:** workers an initial district/partner pilot can actually onboard and support.

Publish a numeric market size only after choosing occupation/state filters and documenting assumptions. Do not multiply the 58.2% headline WPR by India's population and present it as a daily-wage market.

## 5. Go-to-market and learning plan

**Proposed pilot, not completed:** partner with one local worker-support organization, labour collective, self-help network or community group in a Telugu-speaking district. Co-design the language and reminder tone with workers; recruit a small cohort; provide a short onboarding and a clear way to export or delete records.

Measure task completion, record correction rates, weekly return use, time to create a record, speech-to-text failure by language/device, and whether workers understand what is self-reported. Set success thresholds with partners before the pilot. Do not optimize for reminders sent or maximize sensitive data collection.

Potential long-term distribution includes NGOs, worker collectives and livelihood programs. Keep the essential ledger useful without mandatory cloud accounts or paid AI.

## 6. Trust, privacy and limitations

- Local guest ledger works without an account. Optional Supabase login/backups require configuration; cloud copies are manual snapshots, not continuous sync.
- Gemini is optional and receives only text/audio the worker explicitly submits. It interprets; deterministic app code calculates balances.
- Every financial write requires review and confirmation. A worker can cancel without changing the ledger.
- Work history and the passport are self-reported, not certified proof of employment or a wage claim.
- Browser speech recognition, languages, accents and network availability vary. No offline or universal accent-accuracy promise.
- Do not send messages automatically or characterize an unpaid balance as misconduct.

## 7. Dependencies and cost risks

The local app uses open-source React, Vite, TypeScript, Express, Dexie, Zod and related packages. Optional external services are Google Gemini API, Supabase Auth/Postgres, Vercel hosting and browser-vendor speech services.

Free quotas and product tiers can change. Audio/model calls, serverless invocations, bandwidth, database storage and authentication email can incur usage limits or charges. Before a public pilot, set provider budgets/alerts, cap request sizes and rate limits, test fallback behavior, and avoid promising a zero operating cost.

Primary references:

- [MoSPI PLFS 2023–24 press note](https://www.mospi.gov.in/sites/default/files/press_release/Press_note_AR_PLFS_2023_24_22092024.pdf)
- [MoSPI PLFS 2023–24 annual report](https://www.mospi.gov.in/sites/default/files/publication_reports/AnnualReport_PLFS2023-24L2.pdf)
- [Khatabook product site](https://khatabook.com/)
- [OkCredit product site](https://okcredit.in/en/)
- [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Supabase pricing](https://supabase.com/pricing)
- [Vercel pricing](https://vercel.com/pricing)

## 8. Ask

Invite a worker-support partner to co-design and run a measured pilot. The next milestone is not an unverified national launch; it is evidence that workers can create, correct, understand and export their own wage records reliably on their real devices.
