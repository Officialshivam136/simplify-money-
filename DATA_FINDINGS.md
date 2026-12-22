# Track data findings

Initial audit of the supplied mock API fixture. These are observations, not assumptions about the unseen evaluation fixture.

- The initial list has 4,675 records. `changes.json` has 50 events, including seven deletions. The supplied checkpoint expects 4,686 transactions after full sync and all changes.
- Two transaction shapes coexist. Newer records use `account_id`, `occurred_at`, `direction`, `amount_minor`, and `merchant`. Older records use `account`, `txn_time`, `type`, `amount`, and `merchant_name`. The initial fixture has 2,281 legacy-shaped records. Normalize both shapes at the API boundary.
- Some transactions are in USD and include `fx.inr_minor`. Keep the transaction currency and native amount for detail display. Use the supplied INR conversion for INR monthly totals. Never relabel USD minor units as rupees.
- Own-account transfers have `category: "TRANSFER"` and `counterparty.type: "OWN_ACCOUNT"` in the inspected data. Show them in history but exclude them from spending and income totals. `TRANSFERS_OUT` includes transfers to another person, so its category alone does not indicate an own-account transfer.
- The API deliberately repeats a boundary record between full-list pages. Store transactions by ID so each appears once.
- A full-list request can return 500 or 429, a change request can return 503, and a sync token can expire with 410. Retain the existing visible dataset through failures and only advance a sync token after all change pages have been applied.
- The backend month summary represents a different state than the final checkpoint. Compare computed totals against `checkpoint.json` only after a complete full load and change sync.
- The change feed can contain an older update after a newer one for the same ID. Applying changes in arrival order understated October 2026 spending by ₹89. Compare `updated_at` and retain the newest version. With this rule, the normalized fixture matches all 13 monthly checkpoint totals.

## Real-app observation

The supplied screenshot of the current Simplify Money Track screen shows a “Start tracking your spends” card with a “Link accounts” button and several cards labelled “Example — not your data.” No real data source was connected in that screenshot. Search, refresh, transaction details, and offline behavior have not been observed in the real app yet.
