# Decision log

1. **Expo with TypeScript.** I chose Expo for a short mobile assignment because it gives a repeatable Android development workflow and compatible native packages. I considered a hand-configured React Native project, but it would add setup time without addressing the transaction problems.
2. **Normalize at the API boundary.** The initial fixture mixes two transaction formats. I originally treated the documented newer format as universal, then the audit found 2,281 legacy records. The UI and totals now consume one internal shape.
3. **Identify rows by transaction ID.** The server repeats a record between pages. A keyed map makes repeated pages idempotent and supports updates and deletions. Appending arrays would count boundary records twice.
4. **Keep money in integer minor units.** Legacy decimal strings are parsed into paise without floating point arithmetic. Monthly totals are summed as integers and formatted only for display.
5. **Preserve source currency.** USD records keep their USD amount in the detail view. Monthly INR totals use `fx.inr_minor` when present. A conversion without an explicit rate would invent a value.
6. **Use account metadata for transfers.** New records mark own transfers with `counterparty.type`. Legacy records use `linked_account`. `TRANSFERS_OUT` can represent a payment to another person, so excluding every transfer-like category would understate spending.
7. **Group by India local month.** A UTC timestamp near midnight can belong to the following month in India. The summary uses `Asia/Kolkata` to match the user's calendar.
8. **Apply the newest record version.** The change fixture includes an older update after a newer one. Applying arrival order made October spending ₹89 too low. `updated_at` now chooses the latest version.
9. **Publish only complete sync snapshots to storage.** Pages can appear during a sync, but the saved token advances only after all pages finish. On failure, the screen restores the prior complete snapshot. This protects the visible history through the mock server's 500, 429, and 503 responses.
10. **Use a virtualized list.** The history has 4,686 transactions after sync. `FlatList` renders a window of rows and uses stable keys. Device measurements are still required before making a performance claim.
