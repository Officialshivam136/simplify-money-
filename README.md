# Track assignment app

An Expo React Native implementation of the Simplify Money Track assignment.

## Run

Use Node 18 or newer and Git. Run `npm install` once, then `npm run dev`. That single command starts the mock API and Expo. It clones the mock repository beside this app when needed. The default API URL is `http://10.0.2.2:4010` for an Android emulator. For a real phone on the same Wi-Fi, enter `http://<computer-LAN-IP>:4010` in the app's API URL field and tap Refresh. Allow port 4010 through the computer's firewall.

## Current behavior

The app loads all transaction pages, normalizes both fixture record formats, applies changes, stores a complete snapshot locally, searches merchants, and opens transaction details. A saved snapshot appears on restart while sync runs. Requests retry temporary server failures and respect `Retry-After`. API URLs and saved snapshots are kept separate by server.

## Build

The `preview` profile in `eas.json` produces an installable Android APK. Sign in to an Expo account and run `npx eas-cli@latest build --platform android --profile preview`. No Expo account was logged in on this machine, so an APK link has not been produced.

## Verification status

Seven automated tests, TypeScript, Expo lint, all 20 Expo Doctor checks, and Android bundle export pass. The supplied fixture produces 4,686 rows after changes. Computed monthly spend and income match all 13 checkpoint months. The change feed contains a stale update for an October transaction, so changes are applied only when their `updated_at` is at least as recent as the current version. The local mock API passed health, account, and transaction request smoke checks. The app has not yet been installed or tested on a real Android device, and no APK or walkthrough recording has been produced.

## Known unfinished work

The cache currently writes the completed snapshot as one AsyncStorage value and does not resume interrupted full sync at its last page. Native performance, accessibility, and offline restart need device verification. The real-app teardown, three-friend feedback, social follows, updated CV, APK link, and walkthrough require the applicant's participation.

## Submission documents

- [Data findings](DATA_FINDINGS.md)
- [Decision log](DECISIONS.md)
- [PR review](PR_REVIEW.md)
- [AI disclosure](AI_DISCLOSURE.md)
- [Existing app teardown draft](REAL_APP_TEARDOWN.md)
- [Task 0 feedback template](TASK0_FEEDBACK_TEMPLATE.md)

