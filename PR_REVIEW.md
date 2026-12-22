# PR #412 review draft

Review of `mock-api/review/TrackScreen.tsx` and `mock-api/review/useTransactions.ts`. Findings are ordered by user impact.

1. **Block — Half the fixture is silently misread.** `useTransactions.ts:8-18` assumes every record uses the newer transaction fields. The older records use `account`, `txn_time`, `type`, `amount`, and `merchant_name`. Normalize both API shapes before rendering.
2. **Block — Pagination repeats transactions.** `useTransactions.ts:32` appends pages directly. The server repeats each boundary record, so users see duplicate rows and totals increase. Upsert by stable transaction ID.
3. **Block — Refresh and request failures discard visible history.** `useTransactions.ts:35-37` clears transactions on a network error, and `TrackScreen.tsx:31` replaces the list with an error. Keep cached rows visible and display a separate sync error.
4. **Block — HTTP failures are treated as successful pages.** `useTransactions.ts:30-33` never checks `res.ok`. The mock server returns 500 and 429, so `body.items` can be absent and state becomes invalid. Handle status codes and retry temporary failures, respecting `Retry-After`.
5. **Block — Updates and deletions never reach the screen.** The hook only calls `/v1/transactions`. Once the initial list finishes, it must use `/v1/transactions/changes` and apply upserts and tombstones, and keep the newest updated_at for each ID before advancing the token. The supplied change feed includes an older update after a newer one.
6. **Block — Monthly spend includes own-account transfers.** `useTransactions.ts:63-66` sums every debit. Transfers to a user's other accounts are movement of funds, not spending. Use counterparty or linked-account metadata to exclude those amounts.
7. **Block — Requests can race.** `useTransactions.ts:26-49` has no in-flight guard or request generation. A slow older page can overwrite a refresh, and multiple end-reached calls can load the same cursor. Serialize sync work and ignore stale responses.
8. **Block — The app loses all data after restart or loss of connectivity.** `useTransactions.ts:20-24` keeps history only in component state. Persist a verified snapshot and hydrate it before fetching.
9. **Block — Monetary calculations use floating point.** `useTransactions.ts:64-66` divides each amount before summing. Sum integer minor units, use the INR conversion for foreign currency, and format at display time.
10. **Block — Month keys and amount formatting are inconsistent with India.** `useTransactions.ts:57` slices a UTC timestamp, while `TrackScreen.tsx:8` uses US number grouping. Group by the intended Indian calendar date and format amounts with `en-IN`.

The current app implementation addresses several of these findings. Its normalized fixture matches the supplied transaction count and all monthly checkpoints. Device behavior still needs verification.

