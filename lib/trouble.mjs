// When a brain can't answer, say what happened in words a person can act on.
const HELD = /on hold|restricted|suspend|disabled by|deactivated|banned/i, LIMIT = /hit your .{0,30}limit|limit reached|usage limit|rate.?limit|quota|exhaust|out of (extra )?usage|too many requests|\b429\b/i, SIGNIN = /revoked|sign(ed)?.?(in|out)|log.?in|unauthori[sz]ed|\b401\b|not authenticated|expired token/i, BUSY = /background or scheduled work/i;
const MODEL = /\bmodel\b.{0,120}(does(n.t| not) exist|not (available|supported|found|enabled)|no access|have access|unsupported|unavailable)|(not (available|supported|found)|no access|unsupported|unknown|invalid).{0,60}\bmodel\b/is;
const OFF = /no running t3|requires a running t3/i, MISSING = /T3 Code پیدا نشد/, OLD = /unknown (sub)?command|unrecognized flag|unexpected positional argument/i;
/** "resets 10:10am (UTC)", "try again in 2 hours 5 minutes", "in 3h 20m": that moment, or null when the message does not say. */
export function refillAt(text, now = Date.now()) {
  const m = String(text || ''), gap = m.match(/\b(?:in|after)\s+((?:\d+\s*(?:days?|hours?|hrs?|minutes?|mins?|seconds?|secs?|[dhms])\b[\s,]*(?:and\s+)?)+)/i);
  if (gap) { let ms = 0; for (const [, n, u] of gap[1].matchAll(/(\d+)\s*([dhms])/gi)) ms += n * { d: 864e5, h: 36e5, m: 6e4, s: 1e3 }[u.toLowerCase()]; if (ms) return now + ms; }
  const d0 = m.match(/resets?(?:\s+(?:at|on))?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:,?\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?[^\n]{0,4}\(UTC\)/i); // a weekly limit names the day
  if (d0) { const mon = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(d0[1].toLowerCase()) / 3, y = new Date(now).getUTCFullYear(), hr = d0[5] ? d0[3] % 12 + (/pm/i.test(d0[5]) ? 12 : 0) : +(d0[3] || 0), t = Date.UTC(y, mon, +d0[2], hr, +(d0[4] || 0)); return t > now ? t : Date.UTC(y + 1, mon, +d0[2], hr, +(d0[4] || 0)); }
  const c = m.match(/resets?(?:\s+at)?\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*\(UTC\)/i); if (!c) return null; const d = new Date(now), h = c[3] ? c[1] % 12 + (/pm/i.test(c[3]) ? 12 : 0) : +c[1]; d.setUTCHours(h, +(c[2] || 0), 0, 0); return +d <= now ? +d + 864e5 : +d;
}
/** @returns {{kind:'off'|'missing'|'old'|'held'|'limit'|'model'|'signin'|'busy'|'other', text:string, link?:string}|null} */
export function trouble(raw) {
  const m = String(raw?.message || raw || '').trim(); if (!m) return null; const link = m.match(/https:\/\/[^\s)"']+/)?.[0];
  if (OFF.test(m)) return { kind: 'off', text: 'T3 Code خاموشه. روشنش کن؛ خودم وصل می‌شم.' };
  if (MISSING.test(m)) return { kind: 'missing', text: 'T3 Code رو روی این دستگاه پیدا نکردم.' };
  if (OLD.test(m)) return { kind: 'old', text: 'نسخهٔ T3 Code قدیمیه. به‌روزش کن.' };
  if (HELD.test(m)) return { kind: 'held', text: 'این حساب رو خودِ شرکتش متوقف کرده. با صبر کردن درست نمی‌شه.', link };
  if (LIMIT.test(m)) return { kind: 'limit', text: 'سهمیهٔ این حساب فعلاً تموم شده.', until: refillAt(m) };
  if (MODEL.test(m) && !/temporar|overload|capacity|try again/i.test(m)) return { kind: 'model', text: 'این حساب به این مغز دسترسی نداره.' };
  if (SIGNIN.test(m)) return { kind: 'signin', text: 'این حساب از T3 بیرون افتاده. توی تنظیمات T3 دوباره واردش شو.' };
  if (BUSY.test(m)) return { kind: 'busy', text: 'هنوز یه کار نیمه‌تموم باز داره. چند لحظهٔ دیگه دوباره امتحان می‌کنم.' };
  return { kind: 'other', text: /[\u0600-\u06ff]/.test(m) ? m.split('\n')[0].slice(0, 240) : 'یه مشکل فنی پیش اومد و جواب نداد.', raw: m.slice(0, 400) };
}
/** What stopped a thread. T3's error only says "rate limit reached"; when it opens again stands in the last words. */
export function stopOf(r) { const t = trouble(r.error); if (t?.kind === 'limit') t.until ??= refillAt((r.messages || []).filter(m => m.role === 'assistant').at(-1)?.text); return t; }
/** Notices a provider prints in place of an answer. They are not the lead's words, so the chat leaves them out. */
export const isNotice = text => text.length < 400 && /^(claude code:|codex:|your account is on hold|you['’]ve hit your|you['’]re out of|api error|request timed out|usage limit|failed to authenticate|please run \/login)/i.test(text.trim());
/** When a full account opens again: the first refill of a window that is (almost) used up. */
export function opensAt(account, now = Date.now()) { const full = (account?.windows || []).filter(w => w.used >= 97 && w.at).map(w => Date.parse(w.at)).filter(t => t > now); return full.length ? Math.max(...full) : null; }
