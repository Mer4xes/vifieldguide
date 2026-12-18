# Free accounts (sync between devices)

Added Dec 18, 2026 (Hauk). A visitor can make a free account at `/account/` so ticks, counters, moved route rows
and the spoiler setting follow them between devices. Nothing on the site needs an account; without one,
progress stays in the browser as before and `/progress/` still moves it with a code.

- Page: `src/account.njk`. Logic: first block of `src/assets/site.js`. CSS: end of `site.css`.
- Backend: Cloudflare **Pages Functions** in `functions/api/account/` (deployed with every push), shared code in `lib.js` here.
- Storage: tables `accounts`, `sessions`, `saves`, `account_fails` in the D1 database bound as `FEEDBACK_DB`
  (the same one as ratings and comments). Created on the first request. **No new binding or secret is needed.**

## The donation step
Before the form, `/account/` shows "Before you log in" with **Donate on Ko-fi** (opens `site.donate.url` in a new tab)
and **Maybe later**. Both go on to the form. It is an ask, not a gate: the account is free either way.

## How logging in treats existing progress
Nothing is ever dropped at login. What is ticked in the browser and what the account already holds are merged:
a tick on either side stays ticked, counters keep the higher number, rows moved to free roam are joined, and for
preferences and box picks the browser's choice wins. A brand-new account simply receives the browser's progress.

After that the account is a live copy. Every change is saved within about two seconds. Each save carries the
revision the browser last saw; if another device saved in between, the server answers 409 with its copy, the
browser merges and sends again. When a page opens and the account has a newer revision, and nothing here is
unsaved, the browser takes the account's copy as it is (so an untick on one device unticks on the other) and
reloads the page once so every list shows it.

## Passwords
Name + password, no email, so there is **no password reset**. The password never leaves the browser: `site.js`
stretches it (PBKDF2-SHA256, 300,000 rounds, salt = `vifieldguide.com|<name in lower case>`) and sends only the
result. The server hashes that once more with a random per-account salt and stores the hash. The slow part is in
the browser because Functions on the free plan get 10 ms CPU per request. Don't change the salt text or the round
count: existing accounts could no longer log in.

## Limits and guards
Same-origin only. 5 new accounts and 30 wrong passwords per connection per day (daily IP code, as for ratings).
Hidden honeypot field and a two-second minimum on sign-up. Names: 3-24 of `A-Z a-z 0-9 _ -`, unique regardless
of case. A save holds only the six known keys and at most 400,000 characters. Session cookie `vfg_s`:
HttpOnly, Secure, SameSite=Lax, one year; only its hash is stored.

## What is stored (also on /about/)
The name, the password hash and its salt, the progress keys, the day the account was made and a daily IP code.
No email, no raw IP. "Delete my account" on the page removes the account, its sessions and its saved progress.

## Looking at it
D1 › vifieldguide-feedback › Console (or a run with the Cloudflare connector):
`SELECT COUNT(*) FROM accounts;` · `SELECT day, COUNT(*) FROM accounts GROUP BY day ORDER BY day DESC;`
To help someone locked out there is nothing to reset; they make a new account from a browser that has their ticks.
To remove an account by hand: delete its rows from `saves`, `sessions` and `accounts` (in that order).
