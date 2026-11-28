# Three-minute demo: voice to wage record

## Before the demo

- Start MazdoorMate with Docker Compose or the documented local development command.
- Use a fresh guest workspace or a real, consenting demo account with no unrelated data.
- For the full AI voice workflow, configure a valid server-side `GEMINI_API_KEY` and an account-enabled `GEMINI_MODEL`. Never show or share the key. Test the model and microphone on the demo device beforehand.
- Allow microphone access and choose English, Hindi or Telugu. Browser speech recognition and regional accuracy depend on the device/provider.
- Use only records entered live during the demo. Do not preload or imply that example amounts are real user data.

Without a working Gemini configuration, the core ledger still works. The rule-based fallback can extract common work details for a confirmed draft, but its phrase coverage is limited; explain the limitation and use the manual entry form for unsupported wording.

## Run of show

| Time | Show and say |
|---|---|
| 0:00–0:20 | Open MazdoorMate and select **Continue as guest**. Point out the honest empty dashboard: no sample worker, wage or transaction has been inserted. Say: “This is a local wage notebook. The worker owns the record, and the numbers start at zero.” |
| 0:20–0:40 | Choose the worker's preferred language and tap the microphone. Show the real recognition indicator/transcript. Say: “Speech support depends on this browser and its language provider; the app does not fake listening.” |
| 0:40–1:15 | Speak a new work note: **“Today I did masonry work for Ramesh at Site A for eight hours. The agreed daily wage is 800 rupees. I received 300 rupees today.”** The recognized transcript is submitted automatically. Answer any genuine essential-detail question. |
| 1:15–1:40 | Review and listen to the complete draft, including the ₹800 total, ₹300 payment and ₹500 pending. Click **Confirm and save** to save, or say “cancel” / click **Cancel** to discard. Speech alone never saves a record. |
| 1:40–2:05 | Show the saved result and dashboard cards: ₹800 earnings, ₹300 received and ₹500 pending. Say: “The success message comes only after the IndexedDB transaction completes.” |
| 2:05–2:35 | Speak: **“Ramesh gave me another 200 rupees today.”** Request interpretation, review the payment preview and confirm. Show the updated received total of ₹500 and pending total of ₹300. If more than one unpaid Ramesh work record exists, answer the app's allocation question rather than letting it guess. |
| 2:35–2:50 | Open Wage Guardian. Point out the actual contractor balance and explain that reminders are editable drafts; the app never messages a contractor automatically. |
| 2:50–3:00 | Close with the Work Passport. State clearly that its records are self-reported, not independently verified employment credentials. |

## Demo integrity checklist

- Keep microphone and AI consent visible; do not send a note before the worker requests interpretation.
- Confirm each financial change deliberately. Demonstrate cancellation only by cancelling a draft and showing that the ledger did not change.
- Do not describe browser speech recognition as offline or universally accurate.
- Do not claim a successful cloud login, backup, AI call or deployment unless that exact integration was tested with its real service.
- If Gemini is unavailable, state that plainly and demonstrate manual entry plus the no-key read-only fallback. Do not manufacture a transcript or AI response.
