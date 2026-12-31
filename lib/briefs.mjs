// The papers that travel between the lead and a member. A member gets only this, so everything they need is in it.
import fs from 'node:fs';
import path from 'node:path';
import { MODELS, VENDORS } from './catalog.mjs';
import { DATA, ROOT, Refuse, dirOf, member, settings, vendorOf } from './state.mjs';

export const BIN = (DATA === path.join(ROOT, 'data') ? '' : `KARKHOONE_DATA='${DATA}' `) + path.join(ROOT, 'bin/factory');
const role = r => fs.readFileSync(path.join(ROOT, 'playbook/roles', `${r}.md`), 'utf8').trim();
const block = (title, body) => body && String(body).trim() ? `\n## ${title}\n${String(body).trim()}\n` : '';
const facts = s => [s.card.goal && `Goal: ${s.card.goal}`, s.card.who && `For: ${s.card.who}`, s.card.run && `Run it: ${s.card.run}`, s.card.check && `Check it: ${s.card.check}`, s.live && (s.live.kind === 'url' ? `Open it: ${s.live.url}` : s.port && `Open it: http://localhost:${s.port}${s.live.path} (the factory keeps it on; if it does not answer: \`${BIN} --project ${s.id} live\`)`), ...(s.card.rules || []).map(r => `Rule: ${r}`)].filter(Boolean).join('\n');
const rules = () => settings().rules;

function paper(s, name, body) { const file = path.join(dirOf(s.id), 'handoffs', `${name}.md`); fs.writeFileSync(file, body, { mode: 0o600 }); return file; }

/** The exact delegate_task call, so account, model and level are never typed from memory. */
export function call(s, m, { title, kind, file, apart, account }) {
  const v = VENDORS[vendorOf(m)];
  return JSON.stringify({
    title: `${m.id}/${title}`, role: kind, mode: 'async', isolation: apart ? 'worktree' : 'shared',
    target: { providerInstanceId: account, model: m.model, options: { [v.option]: m.effort } },
    task: `Read this brief completely and carry it out: ${file}\nYour final reply must be the report it asks for.`,
  }, null, 1);
}

export function buildBrief(s, t, notes) {
  const m = member(s, t.by), me = `${BIN} --project ${s.id}`;
  return paper(s, `${t.id}-build-${t.tries + 1}`, `# Piece ${t.id}: ${t.title}
You are «${m.name}» (${m.id}), the ${m.role} on a small team. The lead hands you this one piece. You work on it alone and report back once.
Nobody shares your screen or your memory: this paper is all there is.

Project folder: ${t.apart ? 'your own copy (the folder you were started in). Commit your work there on its branch; do not merge.' : s.path}
${t.plain ? `What the person will be able to do afterwards: ${t.plain}\n` : ''}${block('Done when', t.criteria.map((c, i) => `#${i + 1} ${c.text}`).join('\n'))}${block('It came back before. Fix exactly this first', (t.fails || []).slice(-3).map(f => `- ${f.why}`).join('\n'))}${block('From the lead', notes)}${block('How we work', role(m.role))}${block("The owner's own rules", rules())}${block('About the project', facts(s))}
## Before you finish, in this order
1. Run the project's real check and let the factory record the result (it runs the command itself):
   \`${me} gate ${t.id} -- <command>\`
   If the project has no check yet, add a small one for the behaviour you built.
2. For each "done when" line you have seen working yourself:
   \`${me} criterion ${t.id} <number> --ok --as ${m.id} --note "what you did and saw" [--file screenshot.png]\`
   Do not mark what you have not seen.
3. Reply with the report.

## Report (your final reply, at most 25 lines)
DONE: what works now. / NOT DONE: what doesn't, and why. / SEE IT: how to open or run it.
DIFFERENT: where you left the brief, and why. / WORRIES: risks, guesses, things you noticed outside this piece.
`);
}

export function checkBrief(s, t, m, notes) {
  const me = `${BIN} --project ${s.id}`;
  return paper(s, `${t.id}-check-${t.tries + 1}`, `# Check piece ${t.id}: ${t.title}
You are «${m.name}» (${m.id}), the independent ${m.role}. Somebody else built this. Find out whether it is really finished.

Project folder: ${s.path}
${t.plain ? `What the person should be able to do now: ${t.plain}\n` : ''}${block('Done when', t.criteria.map((c, i) => `#${i + 1} ${c.text}`).join('\n'))}${block('Situations the builder has not seen', notes)}${block('How we work', role(m.role))}${block("The owner's own rules", rules())}${block('About the project', facts(s))}
## What changed
\`${me} diff ${t.id}\` prints every change this piece made, new files included.

## Record what you find (the factory shows it to the owner)
- Each "done when" line: \`${me} criterion ${t.id} <number> --ok|--no --as ${m.id} --note "what you did and saw" [--file screenshot.png]\`
- Your verdict, last: \`${me} verdict ${t.id} --pass|--fail --as ${m.id} --note "one or two plain Farsi sentences for the owner"\`
  Fail it when a "done when" line is not met, or when something would hurt or block a real user.

## Report (your final reply, at most 30 lines)
VERDICT. / FINDINGS, worst first: what happens, how to see it, how bad. / NOT CHECKED, and why.
`);
}

export function sendBrief(s, m, job, notes) {
  return paper(s, `${job.id}-${m.id}`, `# ${job.title}
You are «${m.name}» (${m.id}), the ${m.role} on a small team. The lead asks you for this one job. You report back once.

Project folder: ${s.path}
${block('The job', notes)}${block('How we work', role(m.role))}${block("The owner's own rules", rules())}${block('About the project', facts(s))}
## Report (your final reply, at most 40 lines)
The answer first. Then what it is based on, what you are unsure about, and what you would do next.
`);
}
/** The same paper for whoever takes over a job that was cut off halfway. */
export function againBrief(s, on, notes, kind = 'limit') {
  const dir = path.join(dirOf(s.id), 'handoffs'), t = s.tasks[on], start = t ? `${on}-${t.status === 'checking' ? 'check' : 'build'}-${t.tries + 1}` : `${on}-`, old = fs.readdirSync(dir).filter(f => f.startsWith(start)).map(f => [fs.statSync(path.join(dir, f)).mtimeMs, f]).sort((a, b) => b[0] - a[0])[0]?.[1];
  if (!old) throw new Refuse(`There is no brief for ${on} any more. Release it and start it again.`); const [title, ...rest] = fs.readFileSync(path.join(dir, old), 'utf8').replace(/\n## You take over halfway\n[\s\S]*?\n(?=You are «)/, '\n').split('\n'), n = fs.readdirSync(dir).filter(f => f.includes(`${start.replace(/-$/, '')}-again`)).length + 1;
  return paper(s, `${start.replace(/-$/, '')}-again-${n}`, [title, `## You take over halfway
Whoever was on this before you was cut off because ${{ held: 'its company stopped their account', signin: 'their account was signed out', model: 'their account may not use that brain', provider: 'their provider kept erroring' }[kind] || 'their account ran out'}. It was not a mistake of theirs.
${t && t.status !== 'checking' ? `What they had already changed is still in the folder: look at it first (\`${BIN} --project ${s.id} diff ${on}\`), keep what is good and go on from there. Do not start over.` : 'Findings already recorded stay recorded; do the rest.'}${notes ? `\n${notes}` : ''}
`, ...rest].join('\n'));
}
export const describe = m => `${MODELS[m.model].name}, ${m.effort}`;
