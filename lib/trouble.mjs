// When a brain can't answer, say what happened in words a person can act on.
const HELD = /on hold|restricted|suspend|disabled by|deactivated|banned/i, LIMIT = /hit your .{0,30}limit|limit reached|usage limit|rate.?limit|quota|exhaust|out of (extra )?usage|too many requests|\b429\b/i, SIGNIN = /revoked|sign(ed)?.?(in|out)|log.?in|unauthori[sz]ed|\b401\b|not authenticated|expired token/i, BUSY = /background or scheduled work/i;
const MODEL = /\bmodel\b.{0,120}(does(n.t| not) exist|not (available|supported|found|enabled)|no access|have access|unsupported|unavailable)|(not (available|supported|found)|no access|unsupported|unknown|invalid).{0,60}\bmodel\b/is;
const OFF = /no running t3|requires a running t3/i, MISSING = /T3 Code پیدا نشد/, OLD = /unknown (sub)?command|unrecognized flag|unexpected positional argument/i;
/** @returns {{kind:'off'|'missing'|'old'|'held'|'limit'|'model'|'signin'|'busy'|'other', text:string, link?:string}|null} */
export function trouble(raw) {
  const m = String(raw?.message || raw || '').trim(); if (!m) return null; const link = m.match(/https:\/\/[^\s)"']+/)?.[0];
  if (OFF.test(m)) return { kind: 'off', text: 'T3 Code خاموشه. روشنش کن؛ خودم وصل می‌شم.' };
  if (MISSING.test(m)) return { kind: 'missing', text: 'T3 Code رو روی این دستگاه پیدا نکردم.' };
  if (OLD.test(m)) return { kind: 'old', text: 'نسخهٔ T3 Code قدیمیه. به‌روزش کن.' };
  if (HELD.test(m)) return { kind: 'held', text: 'این حساب رو خودِ شرکتش متوقف کرده. با صبر کردن درست نمی‌شه.', link };
  if (LIMIT.test(m)) return { kind: 'limit', text: 'سهمیهٔ این حساب فعلاً تموم شده.' };
  if (MODEL.test(m) && !/temporar|overload|capacity|try again/i.test(m)) return { kind: 'model', text: 'این حساب به این مغز دسترسی نداره.' };
  if (SIGNIN.test(m)) return { kind: 'signin', text: 'این حساب از T3 بیرون افتاده. توی تنظیمات T3 دوباره واردش شو.' };
  if (BUSY.test(m)) return { kind: 'busy', text: 'هنوز یه کار نیمه‌تموم باز داره. چند لحظهٔ دیگه دوباره امتحان می‌کنم.' };
  return { kind: 'other', text: /[\u0600-\u06ff]/.test(m) ? m.split('\n')[0].slice(0, 240) : 'یه مشکل فنی پیش اومد و جواب نداد.', raw: m.slice(0, 400) };
}
/** Notices a provider prints in place of an answer. They are not the lead's words, so the chat leaves them out. */
export const isNotice = text => text.length < 400 && /^(claude code:|codex:|your account is on hold|you['’]ve hit your|you['’]re out of|api error|request timed out|usage limit|failed to authenticate|please run \/login)/i.test(text.trim());
/** When a full account opens again: the first refill of a window that is (almost) used up. */
export function opensAt(account, now = Date.now()) { const full = (account?.windows || []).filter(w => w.used >= 97 && w.at).map(w => Date.parse(w.at)).filter(t => t > now); return full.length ? Math.max(...full) : null; }
