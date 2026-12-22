# AI use disclosure

I used ChatGPT/Codex to inspect the assignment, audit the fixture, draft implementation code, and run project checks. The data findings and checkpoint test were verified against the supplied repository. The applicant must review this statement and add any other tools they used.

## A concrete correction

The first totals implementation excluded own-account transfers only when `counterparty.type` was `OWN_ACCOUNT`. That missed legacy records, which use `linked_account`. It also applied change events in array order, allowing a stale October update to replace a newer one. The resulting October spend was ₹109,695.98, while the checkpoint expected ₹109,784.98. The corrected version recognizes `linked_account` and compares `updated_at` before applying changes. All 13 monthly checkpoints now match. The initial incorrect version was uncommitted, so this document records its behavior rather than claiming it is in Git history.

