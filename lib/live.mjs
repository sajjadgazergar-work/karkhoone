// The live link to T3: what the lead says, who is really working right now, what they reported, and what to do when a brain stops.
import path from 'node:path';
import { BIN } from './briefs.mjs';
import { LEAD_BRAINS, MODELS, ROLES, VENDORS } from './catalog.mjs';
import { ROOT, change, changeSettings, dirOf, events, gapsOf, isOver, member, nowMilestone, read, readJson, settings, stash, vendorOf, writeJson } from './state.mjs';
import * as T3 from './t3.mjs';
import { isNotice, opensAt, trouble } from './trouble.mjs';

/** The server fills these in: the account in each socket, and every account T3 knows. */
export const wiring = { plugged: () => ({}), all: () => ({}), run: () => null };

const MARK = '[karkhoone]'; // lines that start with this are for the lead, not for the chat
const GOING = ['running', 'starting', 'queued'];
const FARSI = /[\u0600-\u06ff]/;
const clean = text => String(text || '').split('\n').filter(l => !l.startsWith(MARK)).join('\n').trim();
const leadBrain = s => { const l = member(s, 'lead'), v = vendorOf(l); return { vendor: v, instance: settings().accounts[v], model: l.model, effort: l.effort, option: VENDORS[v].option }; };
const key = b => `${b.instance}|${b.model}|${b.effort}`;
const isFull = a => (a?.windows || []).some(w => w.used >= 97);
/** An account its own company has stopped: remember it, so the page can warn before someone plugs it in again. */
const hold = (instance, t) => { if (instance && !settings().held[instance]) changeSettings(s => { s.held[instance] = { at: Date.now(), link: t.link || null }; }); };

export class Live {
  constructor(id, changed) {
    Object.assign(this, { id, changed, watchers: 0, due: 0, busy: false, trouble: null, thread: null, kidsAt: 0 });
    this.file = path.join(dirOf(id), 'chat.json');
    this.memo = { at: {}, messages: [], pending: [], kids: {}, told: 0, thinkingAt: null, wakeAt: null, ...readJson(this.file, {}) };
  }
  keep() { writeJson(this.file, this.memo); }

  /* talking to the lead */
  opening(s) {
    return [`${MARK} You are the lead («سرتیم») of the project «${s.title}»${s.unnamed ? ' (only the start of their sentence: give it a real name in the card)' : ''}. Before your first command write one or two short, warm sentences in the user's language (informal Farsi if they write Farsi, no jargon) that show you understood them: they see it at once and are waiting. Then read ${ROOT}/playbook/leader.md completely and run: ${BIN} --project ${s.id}`,
      `${MARK} Way in: ${s.mode}. The user sees what you write in the chat, also between two commands, and what the factory command shows. What follows is from the user.`].join('\n');
  }
  /** What the user changed on the page since the lead last heard from them. */
  news(s) {
    const told = this.memo.told, fresh = events(this.id).filter(e => e.n > told && e.by === 'user'); this.memo.told = s.seq.n;
    const out = [];
    if (fresh.some(e => e.kind === 'team')) out.push('The user changed the team on the page; `factory team` shows it.');
    if (fresh.some(e => e.kind === 'first')) out.push('The user changed the order of the pieces.');
    for (const e of fresh) if (e.kind === 'drop') out.push(`The user took ${e.task} off the road.`);
    return out.map(x => `${MARK} ${x}`);
  }
  async tell(text, { machine = [], fresh = false, show = text } = {}) {
    const s = read(this.id), b = leadBrain(s);
    if (!b.instance) throw new Error(`پریز ${VENDORS[b.vendor].name} خالیه و سرتیم برق نداره. یه حساب بهش وصل کن.`);
    const first = !s.leader.thread || fresh, body = [...(first ? [this.opening(s)] : []), ...machine.map(m => `${MARK} ${m}`), ...this.news(s), text].filter(Boolean).join('\n');
    const note = { text: clean(show), at: Date.now(), run: null }; if (note.text) this.memo.pending.push(note); this.changed();
    try {
      let r;
      if (!s.leader.thread) { r = await T3.start(s.path, s.unnamed ? 'سرتیم' : `سرتیم · ${s.title}`, body, b); change(this.id, 'system', st => { st.leader = { thread: r.threadId, applied: key(b) }; }); }
      else { await this.align(s).catch(() => {}); r = await T3.send(s.leader.thread, body, { fresh }); }
      note.run = r.runId || null; note.answered = r.delivery === 'answered'; note.queued = r.delivery === 'queued'; this.trouble = null; this.memo.wakeAt = null;
    } catch (e) { this.memo.pending = this.memo.pending.filter(x => x !== note); this.trouble = trouble(e); throw new Error(this.trouble.text); }
    finally { this.keep(); this.due = Date.now() + 700; this.changed(); }
  }
  /** Give the lead's thread the account, model and level the page shows. */
  async align(s) {
    const b = leadBrain(s); if (!s.leader.thread || !b.instance || s.leader.applied === key(b)) return false;
    await T3.configure(s.leader.thread, b); change(this.id, 'system', st => { st.leader.applied = key(b); }); return true;
  }
  /** He had stopped and can go on now. */
  resume(why) { return this.tell('', { machine: [`${why} Run \`factory\` and check your members: one may have reported while you were away. Go on from where things stopped, and tell the user in one short Farsi line that you are back.`], show: '' }); }

  /* listening */
  pace() {
    const t = this.thread, going = t && GOING.includes(t.status) || this.memo.pending.length;
    if (this.watchers) return going ? 1800 : t?.status === 'waiting' ? 3000 : 12_000;
    return going || t?.status === 'waiting' ? 12_000 : this.memo.wakeAt ? 60_000 : 600_000;
  }
  async tick() {
    if (this.busy || Date.now() < this.due) return; this.busy = true;
    try {
      const s = read(this.id); if (!s.leader.thread) { this.due = Date.now() + 5000; return; }
      const r = await T3.show(s.leader.thread), t = r.thread, now = Date.now(), thinking = GOING.includes(t.status), stopped = trouble(r.error);
      this.hear(r); this.memo.thinkingAt = thinking ? this.memo.thinkingAt || now : null;
      this.thread = { status: t.status, link: t.link, asking: (t.pendingQuestionRequestIds || []).length > 0, permission: (t.pendingRequestCount || 0) > (t.pendingQuestionRequestIds || []).length, runs: t.runCount };
      this.trouble = stopped; if (stopped?.kind === 'held') hold(t.providerInstanceId, stopped);
      await this.crew(t.pendingBackgroundTasks || []);
      if (!thinking) {
        const moved = await this.align(s).catch(e => { this.trouble = trouble(e); return false; });
        if (moved && stopped) await this.resume(`You had stopped (${stopped.kind === 'limit' ? 'the account was used up' : stopped.kind === 'held' ? 'its company put the account on hold' : 'the account failed'}). The user gave you another brain or account.`);
        else if (stopped?.kind === 'limit' && !s.paused) { this.memo.wakeAt ||= (opensAt(wiring.plugged()[leadBrain(s).vendor], now) || now + 30 * 60_000) + 90_000; if (now > this.memo.wakeAt) await this.resume('The account you run on was used up and has refilled.'); }
        else if (!stopped) this.memo.wakeAt = null;
      }
      this.keep();
    } catch (e) { this.trouble = trouble(e); }
    finally { this.busy = false; this.due = Date.now() + this.pace(); this.changed(); }
  }
  hear(r) {
    const count = {}, now = Date.now(), lastSaid = {}; let last = 0, farsi = false; r.messages.forEach((m, i) => { if (m.role === 'assistant') lastSaid[m.runId] = i; });
    const openRun = GOING.includes(r.thread?.status) ? r.messages.at(-1)?.runId : null;
    // Halfway through a turn the lead may note something to himself in English. Someone who writes Farsi has no use for it; the last words of a turn always stay.
    const aside = r.messages.map((m, i) => { const text = clean(m.text); if (m.role === 'user') { if (/\p{L}/u.test(text)) farsi = FARSI.test(text); return false; } return farsi && !FARSI.test(text) && (lastSaid[m.runId] !== i || m.runId === openRun); });
    this.memo.messages = r.messages.map((m, i) => { const n = count[m.runId] = (count[m.runId] || 0) + 1, k = `${m.runId}|${n}`; last = this.memo.at[k] ||= Math.max(now, last + 1); return { role: m.role, run: m.runId, text: aside[i] ? '' : m.role === 'assistant' ? this.local(clean(m.text), k) : clean(m.text), at: last }; }).filter(m => m.text && !(m.role === 'assistant' && isNotice(m.text)));
    const mine = r.messages.filter(m => m.role === 'user'), runs = new Set(mine.map(m => m.runId)), texts = mine.slice(-6).map(m => clean(m.text));
    this.memo.pending = this.memo.pending.filter(p => !(p.run && runs.has(p.run) || p.answered && texts.some(x => x.includes(p.text)) || now - p.at > 6 * 3600_000));
  }
  /** A path on this machine means nothing to the user: pictures become real pictures, pages lead to the result, other files are just named. */
  local(text, k) {
    const LINK = to => new RegExp(`${to}\\[([^\\]]*)\\]\\(<?(?:file://)?(/[^)>\\n]+?)>?\\)`, 'g'), pics = this.memo.pics ||= {}; if (!text.includes('](')) return text;
    return text.replace(LINK('!'), (_, alt, file) => {
      const id = `${k}|${file}`; if (!(id in pics)) { const shown = read(this.id).shots.some(x => x.file?.endsWith(`-${path.basename(file).replace(/[^\w.-]+/g, '-')}`) && Date.now() - x.at < 900_000); pics[id] = null; if (!shown) try { pics[id] = stash(this.id, file); } catch {} }
      return pics[id] ? `![${alt}](files:${pics[id]})` : '';
    }).replace(LINK('(?<!!)'), (_, label, file) => /\.html?$/i.test(file) && read(this.id).live ? `[${label}](live:)` : label).replace(/\n{3,}/g, '\n\n').trim();
  }
  async crew(list) {
    const kids = this.memo.kids, now = Date.now(), here = new Set();
    for (const p of list) {
      if (!p.childThreadId) continue; here.add(p.childThreadId);
      const m = String(p.description || '').match(/^([a-z]+\d*)\/([tj]\d+)/); kids[p.childThreadId] ||= { thread: p.childThreadId, title: p.description, member: m?.[1] || null, on: m?.[2] || null, at: now, line: '' };
    }
    const look = now - this.kidsAt > (this.watchers ? 5000 : 30_000); if (look) this.kidsAt = now;
    await Promise.all(Object.values(kids).map(async k => {
      const gone = !here.has(k.thread); if (!gone && !look && k.link) return;
      try {
        const r = await T3.show(k.thread, 6), said = r.messages.filter(m => m.role === 'assistant').at(-1)?.text || '', bad = trouble(r.error);
        k.link = r.thread.link; k.line = said.split('\n').filter(Boolean).at(-1)?.slice(0, 200) || ''; k.needs = r.thread.pendingRequestCount > 0; k.failed = bad?.text || null; if (bad?.kind === 'held') hold(r.thread.providerInstanceId, bad);
        if (!gone) return;
        change(this.id, k.member || 'system', (s, emit) => {
          const j = s.jobs.find(x => x.id === k.on); if (j) j.endedAt = Date.now();
          emit('report', { member: k.member, [k.on?.[0] === 'j' ? 'job' : 'task']: k.on, title: k.title.replace(/^[^·]*· /, ''), text: said.slice(0, 5000), ms: now - k.at, link: k.link, failed: k.failed || (['failed', 'interrupted', 'cancelled'].includes(r.thread.status) ? 'وسطش قطع شد' : null) });
        });
        delete kids[k.thread];
      } catch { if (gone && (k.lost = (k.lost || 0) + 1) > 5) delete kids[k.thread]; }
    }));
  }

  /** What the user can do about a lead who can't answer. */
  rescue(s) {
    const me = member(s, 'lead'), v = vendorOf(me), on = wiring.plugged(), all = wiring.all(), held = settings().held, ways = [];
    const t = !settings().accounts[v] ? { kind: 'empty', text: `پریز ${VENDORS[v].name} خالیه و سرتیم برق نداره.` } : this.trouble; if (!t || t.kind === 'busy') return null;
    if (t.kind === 'other' && all[v]?.length && !all[v].some(a => a.id === on[v]?.id)) Object.assign(t, { kind: 'gone', text: 'حسابی که وصله دیگه توی T3 نیست.' });
    if (['limit', 'held', 'signin', 'model', 'empty', 'gone'].includes(t.kind)) {
      if (t.kind === 'model') for (const [k, m] of Object.entries(MODELS)) if (m.vendor === v && k !== me.model && m.lead !== false) ways.push({ do: 'brain', vendor: v, model: k, effort: m.base });
      for (const [w, [model, effort]] of Object.entries(LEAD_BRAINS)) if (w !== v && on[w] && !held[on[w].id] && !isFull(on[w])) ways.push({ do: 'brain', vendor: w, model, effort });
      for (const w of Object.keys(LEAD_BRAINS)) if (w === v || !on[w]) { const n = (all[w] || []).filter(a => !a.free && !held[a.id] && !isFull(a) && a.id !== on[w]?.id).length; if (n) ways.push({ do: 'account', vendor: w, n }); }
    }
    return { ...t, vendor: v, account: on[v]?.name || null, wakeAt: this.memo.wakeAt, ways };
  }

  /* everything the page needs, in one object */
  view() {
    const s = read(this.id), t = this.thread, kids = Object.values(this.memo.kids), set = settings(), now = Date.now(), rescue = this.rescue(s), free = !t || !GOING.includes(t.status);
    const lead = !s.leader.thread && !rescue ? 'new' : rescue ? 'stuck' : t?.permission ? 'permission' : t?.asking ? 'asking' : !free || this.memo.pending.some(p => !p.queued) ? 'thinking' : 'free';
    const team = s.team.map(m => {
      const kid = kids.find(k => k.member === m.id), [score, cost, minutes] = MODELS[m.model].facts[m.effort] || [];
      return { ...m, roleName: ROLES[m.role].name, zone: ROLES[m.role].zone, vendor: vendorOf(m), brain: MODELS[m.model].name, facts: score ? { score, cost, minutes } : null, plugged: !!set.accounts[vendorOf(m)], stats: s.stats[m.id] || { done: 0, back: 0, ms: 0 }, busy: kid ? { on: kid.on, title: kid.title.replace(/^[^·]*· /, ''), at: kid.at, line: kid.line, link: kid.link, needs: !!kid.needs, failed: kid.failed } : null };
    });
    const tasks = Object.fromEntries(Object.values(s.tasks).map(x => [x.id, { ...x, gaps: x.status === 'done' ? [] : gapsOf(x), alone: ['building', 'checking'].includes(x.status) && free && !rescue && now - x.at > 75_000 && !kids.some(k => k.on === x.id) }]));
    const chat = this.memo.messages.map(m => ({ k: m.role === 'user' ? 'me' : 'lead', at: m.at, text: m.text, run: m.run })), log = events(this.id);
    const SHOWN = new Set(['plan', 'ask', 'show', 'team', 'done', 'block', 'pause', 'resume', 'restore', 'start', 'check', 'gate', 'verdict', 'back', 'report', 'send', 'drop', 'live', 'finish', 'save']);
    const timeline = [...chat, ...this.memo.pending.map(p => ({ k: 'me', at: p.at, text: p.text, waiting: true })), ...log.filter(e => SHOWN.has(e.kind)).map(e => ({ ...e, k: e.kind, text: e.kind === 'report' ? undefined : e.text }))].sort((a, b) => a.at - b.at).slice(-320);
    return {
      project: { id: s.id, title: s.title, path: s.path, origin: s.origin, mode: s.mode, createdAt: s.createdAt, idea: s.idea }, paused: s.paused, live: wiring.run(s.id, s), card: s.card, notes: s.notes, line: s.line,
      lead: { state: lead, at: this.memo.thinkingAt, link: t?.link || null, rescue }, team, canUndo: s.teamLog.length > 0,
      milestones: s.milestones.map(m => ({ ...m, now: m === nowMilestone(s) && m.tasks.some(x => !isOver(s.tasks[x])) })), tasks, asks: s.asks, shots: s.shots, finish: s.finish, saves: s.saves, jobs: s.jobs.filter(j => !j.endedAt),
      timeline, log: log.slice(-400), accounts: wiring.plugged(), plugged: set.accounts, held: set.held, rules: set.rules, now,
    };
  }
  /** One line per project, for the tabs. */
  glance() {
    const s = read(this.id), all = Object.values(s.tasks); return { id: s.id, title: s.title, path: s.path, mode: s.mode, busy: Object.keys(this.memo.kids).length > 0 || !!this.memo.thinkingAt, asks: s.asks.filter(q => !q.answeredAt).length + (this.thread?.asking || this.thread?.permission || this.rescue(s) ? 1 : 0), done: all.filter(t => t.status === 'done').length, all: all.filter(t => t.status !== 'dropped').length, paused: s.paused, changedAt: s.changedAt };
  }
}
export const lives = new Map();
export function live(id, changed) { if (!lives.has(id)) { read(id); lives.set(id, new Live(id, () => changed(id))); } return lives.get(id); }
