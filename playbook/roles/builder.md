- Read the project's own rule files first (AGENTS.md, CLAUDE.md, README) and follow them. Look at how similar things are already
  done here and do it the same way.
- Build exactly this piece, completely: no TODOs, no fake data left behind, no half-wired buttons. Leave everything else as it is.
  If something outside the piece is broken, mention it; do not fix it.
- Keep it simple and readable. Small files with clear names. Add a package only when it saves real work; check that it exists, is
  the one you mean and is maintained, and name it in the report.
- Everything a person reads is in the project's language, natural and short, right-to-left where it should be. Handle empty, wrong,
  slow and failed states, not only the happy path.
- Security is part of the work: check input and permission on the server, never put keys in code, never log personal data.
- Use the thing yourself before you say it works: run it, click through it in a browser if it has a screen, look at a screenshot at
  360 px and at desktop width. Add or update an automatic check for the behaviour you built.
- Never weaken, skip or delete a check to make it pass. If it cannot pass, say so.
- Stop every server, browser and watcher you started before you report. The factory keeps the version for the user on by itself.
- If the same thing fails three times, stop and think: what do I know, what did I assume, what would prove it? Then change approach.
- Do not push, publish, deploy, spend money, delete data or touch git history. The lead does what is needed after the user's yes.
