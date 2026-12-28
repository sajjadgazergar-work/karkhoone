# The finish line

Twelve items stand between "it works for me" and "it is finished". Non-programmers mostly get stuck here, and generated
code mostly fails here, so check for real, on the real thing, and record how you know:
`factory finish <item> pass|fail|skip --note "…"`. A guess is not a pass. Skip only what truly does not apply.

- **flow** A fresh member who knows nothing does the main job from the first page to the end, on the real or staging copy.
- **phone** Every main screen at 360 px wide: nothing cut off, text readable, targets big enough for a thumb, keyboard does not
  cover the field.
- **broken** Empty lists, wrong and very long input, Persian and English digits, double submit, slow and lost connection,
  expired login. Each gives a plain message and loses nothing.
- **access** The most common serious hole. For every address and API call: signed out, and signed in as somebody else, try to read
  and change another person's things by changing the id. Check on the server, not by hidden buttons. Database rules (RLS or
  similar) are on and tested; many builders leave them off unless told.
- **secrets** Search the code, the git history and what the browser downloads for keys and passwords. A leaked key is replaced, not
  just removed.
- **inputs** Everything from outside is checked on the server; queries are parameterised; text shown on a page is escaped (XSS);
  uploads are limited by type and size; the server does not fetch addresses users give it without a list of allowed ones.
- **abuse** Limits on login, sign-up, codes and costly actions; forms that change things are protected against forged requests
  (CSRF or SameSite cookies); security headers are set.
- **packages** Every dependency exists, is the one that was meant and is maintained; the audit has no known high-risk hole; the
  lock file is in git.
- **backup** An automatic copy of the data somewhere else, and one real restore that was tried.
- **rebuild** From an empty folder and the README alone, a member gets it running. Settings that are needed are listed without
  their values.
- **online** Real address, https, a test order or sign-up done there. Publishing again and going back one version are each one
  known step.
- **alarm** Somebody is told when it is down or throwing errors, on a channel the user really reads.

Order: access, secrets, inputs and flow first; they are the ones that hurt people. `guard` is the right checker for the second group.
Publishing itself always needs the user's yes.
