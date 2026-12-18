# Free accounts (sync between devices)

Added Dec 18, 2026 (Hauk). A visitor can make a free account (email + password) at `/account/` so ticks, counters, moved route rows
and the spoiler setting follow them between devices. Nothing on the site needs an account; without one,
progress stays in the browser as before and `/progress/` still moves it with a code.

- Page: `src/account.njk`. Logic: first block of `src/assets/site.js`. CSS: end of `site.css`.
- Backend: Cloudflare **Pages Functions** in `functions/api/account/` (deployed with every push), shared code in `lib.js` here.
- Storage: tables `accounts`, `sessions`, `saves`, `account_fails`, `resets`, `mail_log` in the D1 database bound as `FEEDBACK_DB`
  (the same one as ratings and comments). Created on the first request. No new binding.
- Mail: password reset links go out through **Resend** (account vifieldguide@gmail.com, domain vifieldguide.com,
  DNS records added in Cloudflare by Resend's auto configure). Needs the Pages secret **`RESEND_API_KEY`** (a Resend key
  with Sending access); without it "Forgot password?" answers that it is switched off and everything else still works.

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

## Passwords and reset
The account is the email address (stored lower-case). The password never leaves the browser: `site.js` stretches it
(PBKDF2-SHA256, 300,000 rounds, salt = `vifieldguide.com|<email in lower case>`) and sends only the result. The server
hashes that once more with a random per-account salt and stores the hash. The slow part is in the browser because
Functions on the free plan get 10 ms CPU per request. Don't change the salt text or the round count: existing accounts
could no longer log in.

"Forgot password?" (`forgot.js`) mails a link `/account/?reset=<token>` that works once, for one hour; only a hash of
the token is stored. The page (`reset.js`) asks for the email address again (the proof is built from it, and it has to
match the account the link belongs to) and the new password, ends the account's other sessions and logs the browser in.
Saved progress is not touched. The answer to "Forgot password?" is the same whether the address has an account or not.
No mail is sent at sign-up, so a mistyped address only shows when someone needs a reset.

Mail limits: 3 reset mails per account and 10 per connection a day, and 90 a day in total (Resend's free plan allows
100 a day, 3,000 a month). Past a limit the request is quietly dropped. If resets ever get near 90 a day, move to a paid
Resend plan and raise `MAX_MAILS_PER_DAY` in `lib.js`.

The first version (Dec 18, live for under an hour) used a plain name instead of an email. One such account exists; it
can still log in with its name but has no reset.

## Limits and guards
Same-origin only. 5 new accounts and 30 wrong passwords per connection per day (daily IP code, as for ratings).
Hidden honeypot field and a two-second minimum on sign-up. A save holds only the six known keys and at most 400,000 characters. Session cookie `vfg_s`:
HttpOnly, Secure, SameSite=Lax, one year; only its hash is stored.

## What is stored (also on /about/)
The email address, the password hash and its salt, the progress keys, the day the account was made and a daily
IP code. No raw IP. "Delete my account" on the page removes the account, its sessions and its saved progress.

## Looking at it
D1 › vifieldguide-feedback › Console (or a run with the Cloudflare connector):
`SELECT COUNT(*) FROM accounts;` · `SELECT day, COUNT(*) FROM accounts GROUP BY day ORDER BY day DESC;`
Don't list email addresses unless Hauk asks. Someone locked out uses "Forgot password?".
To remove an account by hand: delete its rows from `resets`, `saves`, `sessions` and `accounts` (in that order).
