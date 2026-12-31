// The live link to T3: what the lead says, who is really working right now, what they reported, and what to do when a brain stops.
import path from 'node:path';
import { BIN } from './briefs.mjs';
import { LEAD_BRAINS, MODELS, ROLES, VENDORS } from './catalog.mjs';
import { TAKES, balance, choose, price } from './power.mjs';
import { ROOT, board, change, changeSettings, dirOf, events, gapsOf, isOver, lastRun, member, nowMilestone, over, read, readJson, settings, stash, tire, vendorOf, writeJson } from './state.mjs';
import { messagesOf, ready, runsOf } from './eyes.mjs';
import * as T3 from './t3.mjs';
import { isNotice, opensAt, stopOf, trouble } from './trouble.mjs';
import { Work } from './work.mjs';
import { failover, fault } from './failover.mjs';

/** The server fills these in: every account T3 knows, and whether a project's result is on. */
export const wiring = { all: () => undefined, run: () => null };
export const power = () => board(wiring.all());

const MARK = '[karkhoone]'; // lines that start with this are for the lead, not for the chat
const GOING = ['running', 'starting', 'queued'];
const FARSI = /[\u0600-\u06ff]/;
const PAGE = 3; // raised when the playbook tells the lead something new about the page, so that one who is already at work hears of it once
const clean = text => String(text || '').split('\n').filter(l => !l.startsWith(MARK)).join('\n').trim();
const key = b => `${b.instance}|${b.model}|${b.effort}`;
const CUT = ['limit', 'held', 'signin', 'model']; // the account is the reason, not the work
/** Remember what stopped somebody, so the next hand-over takes another account. One that its own company stopped stays off until the user says otherwise. */
function stop(instance, t, model) {
  const s = settings(), now = Date.now(); if (!instance || !CUT.includes(t.kind) || s.held[instance]) return;
  if (t.kind === 'held') return changeSettings(x => { x.held[instance] = { at: now, link: t.link || null }; });
  if (!(s.tired[instance]?.until > now)) tire(instance, t.kind, t.kind === 'signin' ? now + 12 * 3_600_000 : t.until || opensAt(Object.values(power()).flat().find(a => a.id === instance), now), model);
}

/** Up to version 1.1 every message from the user could leave a "reported" behind that never happened: only the last one after a hand-over counts, and none while that member is still at it. */
export function reported(log, kids = []) {
  const last = new Map(), out = new Set(), key = e => `${e.member}|${e.task || e.job}`;
  for (const e of log) if (['start', 'check', 'again', 'send'].includes(e.kind)) last.delete(key(e)); else if (e.kind === 'report') { if (last.has(key(e))) out.add(last.get(key(e))); last.set(key(e), e); }
  for (const k of kids) { const e = last.get(`${k.member}|${k.on}`); if (e) out.add(e); } return out.size ? log.filter(e => !out.has(e)) : log;
}

const mind = m => `${MODELS[m.model].name}, ${m.effort}`, crewOf = s => Object.fromEntries(s.team.map(({ id, state, model, effort, account }) => [id, { state, model, effort, account }]));
/** What is really different for a member, in words for the lead. */
function moved(id, a, b) {
  const you = id === 'lead'; if (!a) return `${id} joined (${mind(b)})`; if (!b) return `${id} left`; const out = [];
  if (a.state !== b.state) out.push(b.state === 'rest' ? `${id} rests now` : `${id} is back`); if (mind(a) !== mind(b)) out.push(`${you ? 'you now think' : `${id} now thinks`} with ${mind(b)} instead of ${mind(a)}`); if (a.account !== b.account) out.push(`${you ? 'you stay' : `${id} stays`} ${b.account ? 'on one account' : 'on no account in particular'}`); return out.join(', ');
}

export class Live {
  constructor(id, changed) {
    Object.assign(this, { id, changed, watchers: 0, due: 0, busy: false, trouble: null, thread: null, kidsAt: 0, sees: false, words: null, wordsV: 0, work: new Work(id) });
    this.file = path.join(dirOf(id), 'chat.json');
    this.memo = { at: {}, messages: [], pending: [], kids: {}, told: 0, thinkingAt: null, wakeAt: null, ...readJson(this.file, {}) };
  }
  keep() { writeJson(this.file, this.memo); }

  /* the lead's own account */
  /** He keeps his account as long as it lasts; before it runs dry the best of the others takes over. One that was stopped by its company is not replaced behind the user's back. */
  brain(s) {
    const l = member(s, 'lead'), v = vendorOf(l), list = power()[v], id = s.leader.account ?? s.leader.applied?.split('|')[0], cur = list.find(a => a.id === id), fit = cur && !cur.cant.includes(l.model);
    const stays = cur && (cur.state === 'held' || fit && (cur.state === 'on' || cur.state === 'rest' && !cur.why && Object.keys(this.memo.kids).length > 0));
    const instance = l.account || (stays ? cur.id : choose(list, { model: l.model, stay: true, take: settings().takes[v] ?? TAKES[v] })?.id || (cur && cur.state !== 'off' ? cur.id : settings().accounts[v]?.[0])) || null;
    return { vendor: v, instance, model: l.model, effort: l.effort, option: VENDORS[v].option };
  }
  /** Can he work with that account right now? */
  fed(b) { const a = power()[b.vendor].find(x => x.id === b.instance); return !!a && (a.state === 'on' || a.state === 'gone' && !a.windows.length && power()[b.vendor].every(x => x.lost || x.state === 'off')) && !a.cant.includes(b.model); }
  hops() { return (this.memo.hops || []).filter(t => Date.now() - t < 600_000).length; }

  /* talking to the lead */
  opening(s) {
    return [`${MARK} You are the lead («سرتیم») of the project «${s.title}»${s.unnamed ? ' (only the start of their sentence: give it a real name in the card)' : ''}. Before your first command write one or two short, warm sentences in the user's language (informal Farsi if they write Farsi, no jargon) that show you understood them: they see it at once and are waiting. Then read ${ROOT}/playbook/leader.md completely and run: ${BIN} --project ${s.id}`,
      `${MARK} Way in: ${s.mode}. The user sees what you write in the chat, also between two commands, and what the factory command shows. What follows is from the user.`].join('\n');
  }
  /** What the user changed on the page since the lead last heard from them. Something tried and taken back is no news, and neither is what the lead did himself. */
  news(s) {
    const told = this.memo.told, all = events(this.id).filter(e => e.n > told), fresh = all.filter(e => e.by === 'user'), was = this.memo.crew, now = this.memo.crew = crewOf(s); this.memo.told = s.seq.n;
    const out = [], team = all.filter(e => e.kind === 'team'), theirs = id => team.findLast(e => !e.member || e.member === id)?.by === 'user';
    if (was && fresh.some(e => e.kind === 'team')) { const list = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter(id => theirs(id) && JSON.stringify(was[id]) !== JSON.stringify(now[id])).map(id => moved(id, was[id], now[id])); if (list.length) out.push(`The user changed the team on the page: ${list.join('; ')}.`); }
    else if (told && fresh.some(e => e.kind === 'team')) out.push('The user changed the team on the page; `factory team` shows it.');
    if (fresh.some(e => e.kind === 'first')) out.push('The user changed the order of the pieces.');
    for (const e of fresh) if (e.kind === 'drop') out.push(`The user took ${e.task} off the road.`);
    return out.map(x => `${MARK} ${x}`);
  }
  /** id: the page's own name for this message, so its line stays the same from the first moment on. about, pics: what the user pointed at and attached. */
  async tell(text, { machine = [], fresh = false, show = text, id, about, pics } = {}) {
    const s = read(this.id), b = this.brain(s);
    if (!b.instance) throw new Error(`هیچ حسابی از ${VENDORS[b.vendor].name} روشن نیست و سرتیم برق نداره. یکی رو روشن کن.`);
    const first = !s.leader.thread || fresh, learn = !first && (s.leader.page || 1) < PAGE, body = [...(first ? [this.opening(s)] : []), ...(learn ? [`${MARK} The page can do more than when you started: \`factory help\` lists new kinds of questions, and what you write becomes living signs, tables and pictures. Read the part «What the page makes of your words» in ${ROOT}/playbook/leader.md first.`] : []), ...machine.map(m => `${MARK} ${m}`), ...this.news(s), text].filter(Boolean).join('\n');
    const note = { id: /^[\w-]{4,24}$/.test(id || '') ? id : `p${Date.now().toString(36)}`, text: clean(show), at: Date.now(), run: null, ...(about && { about: String(about).slice(0, 200) }), ...(pics?.length && { pics }) }; if (note.text) this.memo.pending.push(note); this.changed();
    try {
      let r;
      if (!s.leader.thread) { r = await T3.start(s.path, s.unnamed ? 'سرتیم' : `سرتیم · ${s.title}`, body, b); change(this.id, 'system', st => { st.leader = { thread: r.threadId, applied: key(b), account: b.instance, page: PAGE }; }); }
      else { if (!GOING.includes(this.thread?.status)) await this.align(s).catch(() => {}); r = await T3.send(s.leader.thread, body, { fresh }); if (learn || fresh) change(this.id, 'system', st => { st.leader.page = PAGE; }); }
      note.run = r.runId || null; note.answered = r.delivery === 'answered'; note.queued = r.delivery === 'queued'; this.trouble = null; this.memo.wakeAt = null;
    } catch (e) { this.memo.pending = this.memo.pending.filter(x => x !== note); this.trouble = trouble(e); throw new Error(this.trouble.text); }
    finally { this.keep(); this.due = Date.now() + 700; this.changed(); }
  }
  /** The user changed one of their earlier messages. T3's record cannot be rewritten, so the page shows the new words in its place, and
   *  the lead hears what changed and corrects course where the old words had already led somewhere. */
  async edit(run, i, text) {
    text = String(text || '').trim(); if (!text) throw new Error('پیام خالی نمی‌شه؛ اگه نمی‌خوایش، بگو «بی‌خیالِ اون پیام».'); if (text.length > 12_000) throw new Error('خیلی طولانیه.');
    const m = this.memo.messages.find(x => x.role === 'user' && x.run === run && x.i === Number(i)); if (!m) throw new Error('این پیام رو پیدا نکردم؛ شاید هنوز به سرتیم نرسیده.');
    const edits = this.memo.edits ||= {}, k = `${run}|${m.i}`, was = edits[k]?.text ?? m.text; if (was === text) return { same: true };
    const first = edits[k]?.first ?? m.text, mine = this.memo.messages.filter(x => x.role === 'user'), last = mine.at(-1) === m;
    edits[k] = { text, first, at: Date.now(), n: (edits[k]?.n || 0) + 1 }; this.keep(); this.changed();
    const line = [`The user edited ${last ? 'their last message' : 'an earlier message of theirs'}. It said: «${was.slice(0, 3000)}». It now says: «${text.slice(0, 6000)}».`, 'Take the new words as what they meant all along. If you or a member already acted on the old words, check what no longer fits and change only that (cancel or redo what is affected, keep what still holds). Then say in one short Farsi line what changes, or that nothing has to.'].join(' ');
    try { await this.tell('', { machine: [line], show: '' }); } catch (e) { edits[k] = { ...edits[k], failed: true }; this.keep(); throw e; } return { ok: true };
  }
  /** Give the lead's thread the account, model and level the page shows. */
  async align(s) {
    const b = this.brain(s), was = s.leader.account ?? s.leader.applied?.split('|')[0]; if (!s.leader.thread || !b.instance || s.leader.applied === key(b)) return false;
    await T3.configure(s.leader.thread, b); const list = Object.values(power()).flat(), name = id => list.find(a => a.id === id)?.name || id, old = list.find(a => a.id === was);
    change(this.id, 'system', (st, emit) => { st.leader.applied = key(b); st.leader.account = b.instance; if (was && was !== b.instance && old?.state !== 'off') emit('power', { lead: name(b.instance), from: name(was), state: old?.state, vendor: b.vendor }); }); this.memo.hops = [...(this.memo.hops || []), Date.now()].slice(-9); return true;
  }
  /** He had stopped and can go on now. */
  resume(why) { return this.tell('', { machine: [`${why} Run \`factory\` and check your members: one may have reported while you were away. Go on from where things stopped, and tell the user in one short Farsi line that you are back.`], show: '' }); }

  /* listening */
  pace() {
    const t = this.thread, going = t && GOING.includes(t.status) || this.memo.pending.length;
    if (this.watchers) return going ? this.sees ? 6000 : 1800 : t?.status === 'waiting' ? 3000 : 12_000;
    return going || t?.status === 'waiting' ? 12_000 : this.memo.wakeAt || this.dry ? 60_000 : 600_000;
  }
  async tick() {
    if (this.busy || Date.now() < this.due) return; this.busy = true;
    try {
      const s = read(this.id); if (!s.leader.thread) { this.due = Date.now() + 5000; return; }
      const r = await T3.show(s.leader.thread, this.sees ? 8 : 1000), t = r.thread, now = Date.now(), thinking = GOING.includes(t.status), stopped = stopOf(r);
      if (!this.sees) this.hear(r); if (this.memo.thinkingAt && !thinking && now - this.memo.thinkingAt > 20_000) change(this.id, 'system', st => { const l = member(st, 'lead'); st.runs = [...(st.runs || []), { on: 'lead', member: 'lead', account: t.providerInstanceId, model: l.model, effort: l.effort, at: this.memo.thinkingAt, end: now }].slice(-200); }); // his own turns use quota too
      this.memo.thinkingAt = thinking ? this.memo.thinkingAt || now : null; const cause = stopped ? `${t.runCount}|${r.error}`.slice(0, 200) : null;
      this.thread = { status: t.status, link: t.link, asking: (t.pendingQuestionRequestIds || []).length > 0, permission: (t.pendingRequestCount || 0) > (t.pendingQuestionRequestIds || []).length, runs: t.runCount };
      this.trouble = stopped; if (cause && cause !== this.memo.cause) stop(t.providerInstanceId, stopped, member(s, 'lead').model); this.memo.cause = cause; // once per stop: afterwards the thread may already sit on another account
      await this.crew(t.pendingBackgroundTasks || []);
      if (!thinking) {
        const was = s.leader.account ?? s.leader.applied?.split('|')[0], moved = this.hops() < 4 && await this.align(read(this.id)).catch(e => { this.trouble = trouble(e); return false; }), b = this.brain(read(this.id));
        if (CUT.includes(stopped?.kind) && !s.paused && this.memo.woken !== cause && this.fed(b) && (moved || s.leader.applied === key(b))) { // there is power again: the same account refilled, or another one took over
          this.memo.woken = cause; try { await this.resume(`You had stopped (${{ limit: 'your account was used up', held: 'its company put your account on hold', signin: 'your account was signed out', model: 'your account may not use that brain' }[stopped.kind]}). ${b.instance === was ? 'It has refilled.' : 'You now run on another account; your memory of this conversation came with you.'}`); } catch (e) { this.memo.woken = null; throw e; }
        } else if (stopped?.kind === 'limit') { const opens = balance(power())[b.vendor].opens; this.memo.wakeAt = Number.isFinite(opens) ? opens + 60_000 : null; } else if (!stopped) this.memo.wakeAt = null;
        if (this.memo.owed?.length && !stopped && !s.paused && !this.memo.pending.length) { const owed = this.memo.owed; this.memo.owed = []; try { await this.resume(owed.join(' ')); } catch (e) { this.memo.owed = owed; throw e; } } // nobody else wakes him for work the factory started itself
        const dry = !stopped && !s.paused && !Object.keys(this.memo.kids).length && !this.memo.pending.length && read(this.id).dry, m = dry && member(s, dry.member); this.dry = !!dry; // no account had room for a member; he ended his turn and waits
        if (dry && (!m || choose(power()[vendorOf(m)], { want: m.account, model: m.model, dollars: price(m), take: settings().takes[vendorOf(m)] ?? TAKES[vendorOf(m)] }))) { change(this.id, 'system', st => { delete st.dry; }); if (m) await this.resume(`There is room again for ${m.id}: an account has refilled or was switched on.`); }
      }
      this.keep();
    } catch (e) { this.trouble = trouble(e); }
    finally { this.busy = false; this.due = Date.now() + this.pace(); this.changed(); }
  }
  /** T3's own record answers in milliseconds, so the talk comes from there. T3's command is only asked what just it can tell: who waits for whom, and what stopped somebody. */
  async peek() {
    const th = this.work.state().leader.thread; if (!th || !(await ready())) { this.sees = false; return; } const runs = await runsOf(th), all = runs && await messagesOf(th); if (!all) { this.sees = false; return; }
    this.listen(all); const run = runs[0], key = run && `${run.n}|${run.status}`, going = !!run && !['completed', 'failed', 'interrupted', 'cancelled'].includes(run.status), done = all.filter(m => !m.live), k = `${done.length}|${done.at(-1)?.text.length}|${going}`; if (this.runKey !== undefined && key !== this.runKey) this.due = 0; this.runKey = key; this.running = going; this.sees = true;
    if (k === this.talkKey) return; this.talkKey = k; this.hear({ thread: { status: going ? 'running' : 'idle' }, messages: done }); if (going && this.thread && !GOING.includes(this.thread.status)) { this.thread.status = 'running'; this.memo.thinkingAt ||= Date.now(); } this.changed();
  }
  /** The sentence he is in the middle of, by the same rules as the finished ones. The page writes along with him. */
  listen(all) {
    const count = {}; let t = null; for (const m of all) { const i = count[m.runId] = (count[m.runId] || 0) + 1; if (m.live && m.role === 'assistant' && !isNotice(m.text)) t = { run: m.runId, i, text: m.text }; } const text = t ? this.soft(clean(t.text.replace(/(^|\n)\[[a-z]{0,10}$/, '$1'))) : '', own = !!text && this.memo.farsi && !FARSI.test(text);
    const k = t && (text || own) ? `${t.run}|${t.i}|${own ? '' : text}` : ''; if (k === (this.wordKey || '')) return; this.wordKey = k; this.words = k ? { run: t.run, i: t.i, text: own ? '' : text } : null; this.wordsV += 1;
  }
  /** What happens right now, for the pages that are looking. */
  async beat(watched) { await this.peek(); return this.work.beat({ watched, going: this.running ?? !!this.memo.thinkingAt }); }
  hear(r) {
    const count = {}, now = Date.now(), lastSaid = {}; let last = 0, farsi = false; r.messages.forEach((m, i) => { if (m.role === 'assistant') lastSaid[m.runId] = i; });
    const openRun = GOING.includes(r.thread?.status) ? r.messages.at(-1)?.runId : null;
    // Halfway through a turn the lead may note something to himself in English. Someone who writes Farsi has no use for it; the last words of a turn always stay.
    const aside = r.messages.map((m, i) => { const text = clean(m.text); if (m.role === 'user') { if (/\p{L}/u.test(text)) farsi = FARSI.test(text); return false; } return farsi && !FARSI.test(text) && (lastSaid[m.runId] !== i || m.runId === openRun); });
    this.memo.farsi = farsi; const sent = this.memo.sent = Object.fromEntries(Object.entries(this.memo.sent || {}).slice(-400));
    this.memo.messages = r.messages.map((m, i) => { const n = count[m.runId] = (count[m.runId] || 0) + 1, k = `${m.runId}|${n}`; last = this.memo.at[k] ||= Math.max(now, last + 1); if (m.role === 'user' && !(k in sent)) { const p = this.memo.pending.find(p => p.id && (p.run === m.runId || p.answered) && p.text && clean(m.text).includes(p.text)); if (p) sent[k] = [p.id, p.about, p.pics]; } const [id, about, pics] = sent[k] || []; return { id, about, pics, role: m.role, run: m.runId, i: n, end: m.role === 'assistant' && lastSaid[m.runId] === i && m.runId !== openRun || undefined, text: aside[i] ? '' : m.role === 'assistant' ? this.local(clean(m.text), k) : clean(m.text), at: last }; }).filter(m => m.text && !(m.role === 'assistant' && isNotice(m.text)));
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
  /** The same for a half-written text: nothing is copied yet, unfinished links stay out of sight. */
  soft(text) { return text.replace(/!\[([^\]]*)\]\(<?(?:file:\/\/)?\/[^)]*\)?/g, '').replace(/\[([^\]]*)\]\(<?(?:file:\/\/)?\/[^)]*\)?/g, '$1'); }
  /** Whoever T3 no longer counts among the lead's helpers is only finished when their own thread says so: a new message from the user starts a new turn, and that list begins empty. */
  async crew(list) {
    const kids = this.memo.kids, now = Date.now(), here = new Set();
    for (const p of list) {
      if (!p.childThreadId) continue; here.add(p.childThreadId);
      const m = String(p.description || '').match(/^([a-z]+\d*)\/([tj]\d+)/); kids[p.childThreadId] ||= { thread: p.childThreadId, title: p.description, member: m?.[1] || null, on: m?.[2] || null, at: now, line: '' };
    }
    const look = now - this.kidsAt > (this.watchers && !this.sees ? 5000 : this.watchers ? 15_000 : 30_000); if (look) this.kidsAt = now;
    await Promise.all(Object.values(kids).map(async k => {
      const off = !here.has(k.thread); if (!off && !look && k.link) return;
      try {
        const r = await T3.show(k.thread, 6), gone = off && !GOING.includes(r.thread.status) && r.thread.status !== 'waiting', said = r.messages.filter(m => m.role === 'assistant').at(-1)?.text || '', bad = stopOf(r);
        k.link = r.thread.link; k.line = said.split('\n').filter(Boolean).at(-1)?.slice(0, 200) || ''; k.needs = r.thread.pendingRequestCount > 0; k.failed = bad?.text || null; if (bad && (gone || bad.kind === 'held')) stop(r.thread.providerInstanceId, bad, MODELS[r.thread.model] ? r.thread.model : lastRun(read(this.id), k.on)?.model);
        if (!gone) return;
        if (fault(bad)) { // the account failed, not the work: the same step goes on by itself on the next best account
          const x = await failover(this.id, k, { t: bad, r, place: this.work.spots.get(k.thread) || undefined }).catch(() => null);
          if (x?.kid) { delete kids[k.thread]; kids[x.kid.thread] = x.kid; return; }
        }
        const cut = CUT.includes(bad?.kind) ? bad.kind : fault(bad) || undefined;
        change(this.id, k.member || 'system', (s, emit) => {
          const j = s.jobs.find(x => x.id === k.on); if (j) j.endedAt = Date.now(); over(s, k.on, { cut, member: k.member, before: k.at });
          emit('report', { member: k.member, [k.on?.[0] === 'j' ? 'job' : 'task']: k.on, title: k.title.replace(/^[^·]*· /, ''), text: said.slice(0, 5000), ms: now - k.at, link: k.link, cut, label: (s.runs || []).findLast(x => x.on === k.on && x.member === k.member && x.at <= k.at)?.label, failed: k.failed || (['failed', 'interrupted', 'cancelled'].includes(r.thread.status) ? 'وسطش قطع شد' : null) });
        });
        delete kids[k.thread]; if (k.auto) (this.memo.owed ||= []).push(`${k.member} has reported on ${k.on}. The factory had moved them to another account by itself after the first one stopped halfway; read the report with \`factory\` and go on.`);
      } catch { if (off && (k.lost = (k.lost || 0) + 1) > 5) delete kids[k.thread]; }
    }));
  }

  /** What the user can do about a lead who can't answer. */
  rescue(s) {
    const me = member(s, 'lead'), v = vendorOf(me), list = power(), x = balance(list), b = this.brain(s), mine = list[v].find(a => a.id === b.instance), ways = [];
    const t = !settings().accounts[v] ? { kind: 'empty', text: `هیچ حسابی از ${VENDORS[v].name} روشن نیست و سرتیم برق نداره.` } : this.trouble; if (!t || t.kind === 'busy') return null;
    if (t.kind === 'other' && mine?.state === 'gone') Object.assign(t, { kind: 'gone', text: 'حسابی که سرتیم باهاش کار می‌کرد دیگه توی T3 نیست.' });
    if (CUT.includes(t.kind) && this.fed(b) && this.hops() < 4) return null; // another account has room: he is on his way back
    if (['limit', 'held', 'signin', 'model', 'empty', 'gone'].includes(t.kind)) {
      if (t.kind === 'model') for (const [k, m] of Object.entries(MODELS)) if (m.vendor === v && k !== me.model && m.lead !== false) ways.push({ do: 'brain', vendor: v, model: k, effort: m.base });
      for (const [w, [model, effort]] of Object.entries(LEAD_BRAINS)) if (w !== v && x[w].ready) ways.push({ do: 'brain', vendor: w, model, effort });
      const next = ['held', 'gone'].includes(t.kind) || this.hops() >= 4 ? choose(list[v].filter(a => a.id !== b.instance), { model: me.model, stay: true }) : null; if (next) ways.push({ do: 'move', vendor: v, account: next.id, name: next.name });
      for (const w of Object.keys(LEAD_BRAINS)) if ((w === v || !x[w].on) && x[w].off) ways.push({ do: 'account', vendor: w, n: x[w].off });
    }
    return { ...t, vendor: v, account: mine?.name || null, wakeAt: this.memo.wakeAt, ways };
  }

  /* everything the page needs, in one object */
  view() {
    const s = read(this.id), t = this.thread, kids = Object.values(this.memo.kids), set = settings(), list = power(), named = (v, id) => list[v].find(a => a.id === id), now = Date.now(), rescue = this.rescue(s), free = !t || !GOING.includes(t.status);
    const lead = !s.leader.thread && !rescue ? 'new' : rescue ? 'stuck' : t?.permission ? 'permission' : t?.asking ? 'asking' : !free || this.memo.pending.some(p => !p.queued) ? 'thinking' : 'free';
    const team = s.team.map(m => {
      const kid = kids.find(k => k.member === m.id), run = kid && lastRun(s, kid.on), tied = m.account && { id: m.account, name: named(vendorOf(m), m.account)?.name || m.account }, [score, cost, minutes] = MODELS[m.model].facts[m.effort] || [];
      return { ...m, roleName: ROLES[m.role].name, zone: ROLES[m.role].zone, vendor: vendorOf(m), brain: MODELS[m.model].name, facts: score ? { score, cost, minutes } : null, plugged: !!set.accounts[vendorOf(m)], stats: s.stats[m.id] || { done: 0, back: 0, ms: 0 }, busy: kid ? { on: kid.on, title: kid.title.replace(/^[^·]*· /, ''), at: kid.at, line: kid.line, link: kid.link, needs: !!kid.needs, failed: kid.failed, account: run?.label || null } : null, account: tied || null, uses: m.role === 'lead' ? named(vendorOf(m), s.leader.account ?? s.leader.applied?.split('|')[0])?.name || null : null };
    });
    /* where a piece really is: the lead may hand it to a checker, or to a second pair of hands, without saying so on the board. What counts is who sits at it now. */
    const really = x => { const at = x.status === 'building' ? kids.filter(k => k.on === x.id && s.team.some(m => m.id === k.member)) : []; if (!at.length || at.some(k => k.member === x.by)) return null; const id = at.at(-1).member; return ROLES[s.team.find(m => m.id === id).role].zone === 'review' ? { status: 'checking', checker: id, review: null } : { hand: id }; };
    const tasks = Object.fromEntries(Object.values(s.tasks).map(x => [x.id, { ...x, ...really(x), gaps: x.status === 'done' ? [] : gapsOf(x), alone: ['building', 'checking'].includes(x.status) && free && !rescue && now - x.at > 75_000 && !kids.some(k => k.on === x.id) }]));
    const edits = this.memo.edits || {}, chat = this.memo.messages.map(m => { const e = m.role === 'user' && edits[`${m.run}|${m.i}`]; return { k: m.role === 'user' ? 'me' : 'lead', id: m.id, about: m.about || undefined, pics: m.pics || undefined, at: m.at, text: e ? e.text : m.text, run: m.run, i: m.i, end: m.end, ...(e && { edited: e.at, was: e.first }) }; }), log = reported(events(this.id), kids);
    const SHOWN = new Set(['plan', 'ask', 'show', 'team', 'done', 'block', 'pause', 'resume', 'restore', 'start', 'check', 'gate', 'verdict', 'back', 'report', 'send', 'again', 'power', 'drop', 'live', 'finish', 'save']);
    const timeline = [...chat, ...this.memo.pending.map(p => ({ k: 'me', id: p.id, about: p.about, pics: p.pics, at: p.at, text: p.text, waiting: true, queued: p.queued || undefined })), ...log.filter(e => SHOWN.has(e.kind)).map(e => ({ ...e, k: e.kind, text: e.kind === 'report' ? undefined : e.text }))].sort((a, b) => a.at - b.at).slice(-320);
    return {
      project: { id: s.id, title: s.title, path: s.path, origin: s.origin, mode: s.mode, createdAt: s.createdAt, idea: s.idea }, paused: s.paused, dry: s.dry && !kids.length ? { vendor: s.dry.vendor, opens: Number.isFinite(balance(list)[s.dry.vendor].opens) ? balance(list)[s.dry.vendor].opens : null } : null, live: wiring.run(s.id, s), card: s.card, places: s.places || {}, notes: s.notes, line: s.line,
      lead: { state: lead, at: this.memo.thinkingAt, link: t?.link || null, rescue }, team, canUndo: s.teamLog.length > 0,
      milestones: s.milestones.map(m => ({ ...m, now: m === nowMilestone(s) && m.tasks.some(x => !isOver(s.tasks[x])) })), tasks, asks: s.asks, shots: s.shots, finish: s.finish, saves: s.saves, jobs: s.jobs.filter(j => !j.endedAt),
      timeline, log: log.slice(-400), accounts: Object.fromEntries(Object.entries(list).map(([v, l]) => [v, l.find(a => ['on', 'rest', 'gone'].includes(a.state)) || null])), power: list, held: set.held, rules: set.rules, now,
    };
  }
  /** One line per project, for the tabs. */
  glance() {
    const s = read(this.id), all = Object.values(s.tasks); return { id: s.id, title: s.title, path: s.path, mode: s.mode, busy: Object.keys(this.memo.kids).length > 0 || !!this.memo.thinkingAt, asks: s.asks.filter(q => !q.answeredAt).length + (this.thread?.asking || this.thread?.permission || this.rescue(s) ? 1 : 0), done: all.filter(t => t.status === 'done').length, all: all.filter(t => t.status !== 'dropped').length, paused: s.paused, changedAt: s.changedAt };
  }
}
export const lives = new Map();
export function live(id, changed) { if (!lives.has(id)) { read(id); lives.set(id, new Live(id, () => changed(id))); } return lives.get(id); }
