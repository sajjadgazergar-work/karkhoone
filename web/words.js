// Everything the factory says about itself, in plain Farsi.
import { when } from './bank.js';
import { clock, fa, lat, span } from './util.js';
const q = t => `«${t}»`;
export const who = (v, id) => v.team.find(m => m.id === id)?.name || { user: 'تو', lead: 'سرتیم' }[id] || 'یه عضو تیم';
export const STATUS = { todo: 'توی صف', building: 'داره ساخته می‌شه', checking: 'داره بازرسی می‌شه', done: 'آماده', blocked: 'منتظره', dropped: 'کنار گذاشته شد' };
export const SIZES = { small: 'کوچیک', normal: 'معمولی', sensitive: 'حساس' };
/** One line for one thing that happened. */
export function told(e, v) {
  const n = who(v, e.member), t = q(e.title);
  switch (e.kind) {
    case 'start': return `${n} ${e.again ? 'دوباره ' : ''}رفت سراغ ${t}${via(e)}`; case 'send': return `${n} رفت دنبالِ ${t}${via(e)}`; case 'check': return `${t} رفت پیش ${n} که امتحانش کنه${via(e)}`; case 'again': return e.auto ? moveWords(e, n, t) : `${n} با ${lat(e.label || 'یه حسابِ دیگه')} از همون‌جا ادامه می‌ده: ${t}`; case 'power': return powerWords(e);
    case 'gate': return e.ok ? `${t} توی تست خودکار درست جواب داد` : `${t} توی تست خودکار ایراد داشت`; case 'verdict': return `${n} ${e.ok ? 'قبولش کرد' : 'ایراد گرفت'}: ${e.note}`;
    case 'back': return `${t} برگشت توی صف: ${e.why}`; case 'report': return e.cut ? `${{ limit: 'سهمیهٔ', held: 'شرکتِ حسابِ', signin: 'ورودِ', model: 'اجازهٔ مغزِ', provider: 'سرویسِ' }[e.cut]} ${e.label ? lat(e.label) : 'حساب'} وسطِ کارِ ${n} ${e.cut === 'held' ? 'جلوش رو گرفت' : 'تموم شد'}` : e.failed ? `${n} نیمه‌کاره موند (${e.failed})` : `${n} بعد از ${span(e.ms)} گزارش داد`; case 'release': return `${t} برگشت توی صف`;
    case 'done': return `${t} تحویل شد`; case 'block': return `${t} منتظره: ${e.why}`; case 'unblock': return `${t} دوباره راه افتاد`; case 'drop': return `${t} از برنامه رفت`; case 'first': return `${t} اومد جلوی صف`; case 'add': return `${t} به برنامه اضافه شد`;
    case 'plan': return e.first ? 'نقشهٔ راه کشیده شد' : 'نقشهٔ راه عوض شد'; case 'live': return 'نسخهٔ زنده آماده‌ست'; case 'show': return `سرتیم یه عکس نشون داد: ${e.say}`; case 'ask': return 'سرتیم یه سؤال پرسید'; case 'answer': return `جواب دادی: ${e.text}`; case 'withdraw': return 'سرتیم سؤالش رو پس گرفت';
    case 'criterion': return `${e.ok ? 'ثابت شد' : 'هنوز نه'}: ${e.text}`; case 'finish': return e.op === 'item' ? `خط پایان، ${{ pass: 'قبول', fail: 'رد', skip: 'لازم نیست', open: 'باز' }[e.state]}: ${e.title}` : 'خط پایان باز شد';
    case 'save': return `نسخه ذخیره شد: ${e.title}`; case 'restore': return `فایل‌ها برگشت به ${q(e.title)}`; case 'pause': return 'کارخونه رو نگه داشتی'; case 'resume': return 'کارخونه دوباره راه افتاد'; case 'card': return 'شناسنامهٔ پروژه به‌روز شد'; case 'note': return `سرتیم یادداشت کرد: ${e.text}`; case 'say': return e.text; case 'photo': return 'عکس فرستادی'; case 'team': return teamWords(e); default: return '';
  }
}
/** The factory moved somebody by itself: what stopped, and where the work went on. */
const STOPPED = { limit: a => `سهمیهٔ ${a} تموم شد`, held: a => `شرکتِ ${a} جلوش رو گرفت`, signin: a => `${a} از T3 بیرون افتاد`, model: a => `${a} به این مغز دسترسی نداشت`, provider: a => `سرویسِ ${a} خطا داد` };
export const moveWords = (e, n, t) => `${(STOPPED[e.why] || STOPPED.limit)(lat(e.from || 'حساب'))}؛ ${n} خودکار رفت روی ${lat(e.label || 'یه حسابِ دیگه')}${e.cross && e.brain ? ` (با ${lat(e.brain)})` : ''} و از همون‌جا ادامه می‌ده: ${t}`;
const via = e => e.label ? ` · ${lat(e.label)}` : '', few = l => l.length > 3 ? `${fa(l.length)} حساب` : l.map(lat).join(' و ');
function powerWords(e) {
  if (e.lead) return `${e.state === 'rest' ? `${lat(e.from)} تموم شد؛ ` : ''}سرتیم رفت روی ${lat(e.lead)}`;
  return [e.on?.length && `${few(e.on)} روشن شد`, e.off?.length && `${few(e.off)} خاموش شد`].filter(Boolean).join('، ');
}
const brain = s => { if (!s) return ''; const [m, l] = s.split('|'); return `${lat(m)}، ${{ low: 'کم', medium: 'معمولی', high: 'زیاد', xhigh: 'خیلی زیاد', max: 'نهایت' }[l]}`; };
export function teamWords(e) { switch (e.op) { case 'set': return `${e.name}: ${e.from === e.to ? '' : `${brain(e.from)} ← ${brain(e.to)}`}${e.tied === undefined ? '' : `${e.from === e.to ? '' : '، '}${e.tied ? `فقط با ${lat(e.tied)}` : 'با هر حسابی که جا داره'}`}`; case 'add': return `${e.name} به تیم اضافه شد (${brain(e.to)})`; case 'rest': return `${e.name} رفت استراحت`; case 'wake': return `${e.name} برگشت سر کار`; case 'remove': return `${e.name} از تیم رفت`; case 'preset': return `تیم شد ${q(e.name)}`; case 'undo': return 'تیم برگشت به قبل'; default: return 'تیم عوض شد'; } }
/** The one sentence that answers "what is happening right now?" */
export function headline(v) {
  const busy = v.team.filter(m => m.busy), asks = v.asks.filter(a => !a.answeredAt).length, tasks = Object.values(v.tasks), lost = tasks.filter(t => t.alone);
  if (v.lead.rescue) return { tone: 'need', text: { limit: 'سهمیهٔ مغزِ سرتیم تموم شده', held: 'حسابِ سرتیم متوقف شده', signin: 'حسابِ سرتیم از T3 بیرون افتاده', model: 'حسابِ سرتیم به این مغز دسترسی نداره', empty: 'سرتیم برق نداره', gone: 'حسابِ سرتیم دیگه توی T3 نیست', off: 'T3 Code خاموشه', missing: 'T3 Code پیدا نشد', old: 'نسخهٔ T3 Code قدیمیه' }[v.lead.rescue.kind] || 'سرتیم نتونست جواب بده', also: v.lead.rescue.kind === 'limit' && v.lead.rescue.wakeAt ? `ساعت ${clock(v.lead.rescue.wakeAt)} خودم بیدارش می‌کنم.` : '', act: 'rescue' }; if (v.paused) return { tone: 'rest', text: busy.length ? 'داریم همه رو نگه می‌داریم…' : 'کارخونه رو نگه داشتی. هر وقت خواستی راهش بنداز.', act: busy.length ? null : 'resume' };
  if (v.lead.state === 'permission' || busy.some(m => m.busy.needs)) return { tone: 'need', text: 'یه نفر برای ادامه اجازه می‌خواد. توی T3 جوابش رو بده.', link: busy.find(m => m.busy.needs)?.busy.link || v.lead.link }; if (v.lead.state === 'asking') return { tone: 'need', text: 'سرتیم یه سؤال داره. همین‌جا جوابش رو بنویس.' };
  if (asks) return { tone: 'need', text: asks > 1 ? `${fa(asks)} تا سؤال منتظر جوابِ توئه` : 'یه سؤال منتظر جوابِ توئه', also: busy.length ? work(busy, v) : '' };
  if (busy.length) return { tone: 'go', text: work(busy, v), since: Math.min(...busy.map(m => m.busy.at)) }; if (v.lead.state === 'thinking') return { tone: 'go', text: 'سرتیم داره فکر می‌کنه', since: v.lead.at };
  if (v.dry) return { tone: 'rest', text: `حساب‌های ${{ claude: 'کلاد', codex: 'کدکس', gemini: 'جمینای' }[v.dry.vendor]} فعلاً تموم شدن.`, also: v.dry.opens ? `${when(v.dry.opens)} خودم ادامه می‌دم.` : 'تا جا باز بشه، خودم ادامه می‌دم.' };
  if (lost.length) return { tone: 'need', text: `کارِ «${lost[0].title}» وایساده و کسی بالا سرش نیست`, act: 'wake' }; if (tasks.length && tasks.every(t => t.status === 'done' || t.status === 'dropped')) return { tone: 'ok', text: 'همهٔ کارهای روی نقشه تحویل شده' };
  return { tone: 'rest', text: v.lead.state === 'new' ? 'سرتیم منتظره براش بنویسی' : 'همه آماده‌ان. نوبت توئه.' };
}
const VERB = { build: 'می‌سازه', review: 'امتحان می‌کنه', studio: 'کار می‌کنه' };
const work = (busy, v) => busy.length > 2 ? `${fa(busy.length)} نفر مشغول‌ان: ${busy.map(m => m.name).join('، ')}` : busy.map(m => { const t = v.tasks[m.busy.on]; return m.zone === 'studio' || !t ? `${m.name} داره روی «${m.busy.title}» کار می‌کنه` : `${m.name} داره «${t.title}» رو ${VERB[m.zone]}`; }).join('، ');
/** What changes when a member gets another brain or level, said plainly. */
export function compare(a, b) {
  if (!a || !b) return 'برای این سطح عدد اندازه‌گیری‌شده ندارم.'; const [q0, c0, m0] = a, [q1, c1, m1] = b, out = [], r = m1 / m0, c = c1 / c0;
  const dq = q1 - q0; out.push(Math.abs(dq) < 1.2 ? 'کیفیت تقریباً همونه' : dq > 0 ? (dq > 4 ? 'کارش خیلی بهتر می‌شه' : 'کارش یه کم بهتر می‌شه') : dq < -4 ? 'کارش ضعیف‌تر می‌شه' : 'کارش یه کم ضعیف‌تر می‌شه'); if (Math.abs(r - 1) > .12) out.push(r < 1 ? `${fa(Math.round(m0 - m1))} دقیقه زودتر تموم می‌کنه` : `${fa(Math.round(m1 - m0))} دقیقه بیشتر طول می‌کشه`); if (Math.abs(c - 1) > .15) out.push(c > 1 ? `${c > 1.9 ? `${fa(Math.round(c))} برابر` : 'بیشتر'} سهمیه می‌خوره` : 'کمتر سهمیه می‌خوره'); return `${out.join('، ')}.`;
}
