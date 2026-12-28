// Who can be on the team, which brain they can use, and what each brain costs.
// facts: [score, US$ per task, minutes per task], Artificial Analysis Coding Agent Index v2.1, 28 Dec 2026.
export const VENDORS = {
  claude: { name: 'کلاد', en: 'Claude', driver: 'claudeAgent', option: 'effort' },
  codex: { name: 'کدکس', en: 'Codex', driver: 'codex', option: 'reasoningEffort' },
  gemini: { name: 'جمینای', en: 'Gemini', driver: 'antigravity', option: 'thought_level' },
};

export const LEVELS = { low: 'کم', medium: 'معمولی', high: 'زیاد', xhigh: 'خیلی زیاد', max: 'نهایت' };

export const MODELS = {
  'claude-opus-5-6': {
    vendor: 'claude', name: 'Opus 5.6', base: 'high', plain: 'باهوش‌ترین؛ برای فرماندهی و کارهای سخت',
    facts: { low: [57.5, 1.56, 13.4], medium: [57.6, 1.64, 14.9], high: [58.7, 2.06, 18.2], xhigh: [59.7, 3.11, 24.3], max: [59.8, 10.92, 65.2] },
  },
  'claude-sonnet-5-6': {
    vendor: 'claude', name: 'Sonnet 5.6', base: 'high', plain: 'سازندهٔ به‌صرفه؛ برای بیشترِ کارها',
    facts: { low: [48.5, 0.51, 12.9], medium: [50.2, 0.66, 15.4], high: [53.6, 1.0, 17.6], xhigh: [57.2, 1.68, 24.1], max: [57.3, 3.93, 42.1] },
  },
  'gpt-6.3-astra': {
    vendor: 'codex', name: 'Astra 6.3', base: 'high', plain: 'سریع‌ترین سازندهٔ قوی',
    facts: { low: [34.4, 0.52, 6.1], medium: [50, 1.05, 8.1], high: [53.6, 2.15, 10.5], xhigh: [53.6, 3.35, 14.4], max: [55.3, 6.2, 22.7] },
  },
  'gpt-6.2-sol': {
    vendor: 'codex', name: 'Sol 6.2', base: 'high', lead: false, plain: 'ارزون؛ برای کارهای کوچیک و تکراری',
    facts: { low: [37.2, 0.33, 7.2], medium: [45.4, 0.57, 8.4], high: [47.5, 0.76, 10.6], xhigh: [49.8, 0.9, 12.6], max: [48.6, 1.22, 17.5] },
  },
  'gemini-4-neon': {
    vendor: 'gemini', name: 'Gemini Neon', base: 'high', plain: 'یه نگاهِ مستقل؛ برای بازرسی و تحقیق',
    levels: ['low', 'medium', 'high', 'xhigh'], facts: { high: [55.2, 4.1, 23.3], xhigh: [58.8, 9.96, 30.5] },
  },
};
export const levelsOf = model => MODELS[model].levels || Object.keys(LEVELS);

// zone: where they sit in the factory. can: what they may be handed.
export const ROLES = {
  lead: { name: 'سرتیم', zone: 'studio', can: ['lead'], plain: 'با تو حرف می‌زنه، نقشه می‌کشه و کار رو بین بقیه پخش می‌کنه' },
  builder: { name: 'سازنده', zone: 'build', can: ['build', 'send'], plain: 'کد رو می‌نویسه' },
  worker: { name: 'کارگر', zone: 'build', can: ['build', 'send'], plain: 'کارهای کوچیک و تکراری رو تند انجام می‌ده' },
  reviewer: { name: 'بازرس', zone: 'review', can: ['check', 'send'], plain: 'مثل یه غریبه امتحان می‌کنه و ایراد می‌گیره' },
  guard: { name: 'نگهبان', zone: 'review', can: ['check', 'send'], plain: 'قبل از انتشار دنبال سوراخ امنیتی می‌گرده' },
  designer: { name: 'طراح', zone: 'studio', can: ['build', 'send'], plain: 'ظاهر و راحتیِ استفاده رو درست می‌کنه' },
  researcher: { name: 'پژوهشگر', zone: 'studio', can: ['send'], plain: 'می‌گرده و بهترین راه رو پیدا می‌کنه' },
};
export const SEATS = { studio: 2, build: 3, review: 2 };
export const BUSY_ADVICE = 5;

const company = model => MODELS[model].vendor;
/** The best wish that has power. A checker gets a brain from another company than whoever builds; when there is only one company, at least another brain. */
function pick(accounts, wishes, builders = []) {
  const clash = ([model]) => [...builders.map(b => +(company(b.model) === company(model))), ...builders.map(b => +(b.model === model))].join('');
  return wishes.filter(([model]) => accounts[company(model)]).sort((a, b) => clash(a).localeCompare(clash(b)))[0] || wishes[0];
}
// What suits each role, best first. Every list names a brain of every company, so there is a team for whatever is plugged in.
const SUITS = {
  lead: [['claude-opus-5-6', 'high'], ['gpt-6.3-astra', 'max'], ['gemini-4-neon', 'xhigh']],
  builder: [['gpt-6.3-astra', 'high'], ['claude-sonnet-5-6', 'high'], ['gemini-4-neon', 'high']],
  worker: [['gpt-6.2-sol', 'medium'], ['claude-sonnet-5-6', 'low'], ['gemini-4-neon', 'medium']],
  reviewer: [['gemini-4-neon', 'high'], ['claude-opus-5-6', 'low'], ['gpt-6.3-astra', 'high'], ['gpt-6.2-sol', 'xhigh'], ['claude-sonnet-5-6', 'medium']],
  guard: [['gpt-6.3-astra', 'high'], ['gemini-4-neon', 'high'], ['claude-opus-5-6', 'medium'], ['gpt-6.2-sol', 'xhigh'], ['claude-sonnet-5-6', 'high']],
  designer: [['claude-opus-5-6', 'high'], ['gemini-4-neon', 'high'], ['gpt-6.3-astra', 'high']],
  researcher: [['gemini-4-neon', 'high'], ['claude-sonnet-5-6', 'high'], ['gpt-6.3-astra', 'high']],
};
const builds = m => ROLES[m.role].zone === 'build' && m.state !== 'rest';
const seat = (role, accounts, team = [], wishes = SUITS[role]) => { const [model, effort] = pick(accounts, wishes, ROLES[role].zone === 'review' ? team.filter(builds) : []); return { role, model, effort }; };
/** The brain a new member starts with, given the sockets and who is already there. */
export const suits = seat;
export const leadSeat = accounts => seat('lead', accounts);
/** The lead's brain per company. He can move to another one when his own runs out. */
export const LEAD_BRAINS = Object.fromEntries(SUITS.lead.map(w => [company(w[0]), w]));
const crew = (...seats) => accounts => seats.reduce((team, [role, ...wishes]) => [...team, seat(role, accounts, team, wishes.length ? wishes : undefined)], []);

export const PRESETS = {
  balanced: { name: 'متعادل', plain: 'یه سازنده و یه بازرسِ مستقل. برای بیشترِ پروژه‌ها.', team: crew(['builder'], ['reviewer']) },
  quality: {
    name: 'کیفیت بالا', plain: 'سازندهٔ قوی‌تر، بازرسِ سخت‌گیر و نگهبانِ امنیت. کندتر و پرمصرف‌تر.',
    team: crew(['builder', ['claude-opus-5-6', 'high'], ['gpt-6.3-astra', 'max'], ['gemini-4-neon', 'xhigh']],
      ['reviewer', ['gemini-4-neon', 'xhigh'], ['gpt-6.3-astra', 'xhigh'], ['claude-sonnet-5-6', 'xhigh'], ['gpt-6.2-sol', 'xhigh']], ['guard']),
  },
  fast: {
    name: 'سریع', plain: 'دو نفر موازی می‌سازن. وقتی کارها از هم جدا باشن.',
    team: crew(['builder', ['gpt-6.3-astra', 'high'], ['claude-opus-5-6', 'low'], ['gemini-4-neon', 'high']], ['worker'], ['reviewer']),
  },
  light: {
    name: 'کم‌مصرف', plain: 'سبک‌ترین تیم. برای وقتی که سهمیه کمه.',
    team: crew(['builder', ['gpt-6.2-sol', 'high'], ['claude-sonnet-5-6', 'medium'], ['gemini-4-neon', 'medium']], ['reviewer', ['gemini-4-neon', 'high'], ['claude-sonnet-5-6', 'low'], ['gpt-6.3-astra', 'medium']]),
  },
};

// The finish line. key order = the order they are shown and checked.
export const FINISH = [
  ['flow', 'کار می‌کنه', 'کار اصلی از اول تا آخر، مثل یه آدم غریبه، روی نسخهٔ واقعی انجام می‌شه'],
  ['phone', 'کار می‌کنه', 'روی گوشیِ کوچیک درست دیده می‌شه و با انگشت راحته'],
  ['broken', 'کار می‌کنه', 'وقتی چیزی خالیه، اشتباه وارد می‌شه یا اینترنت قطعه، پیام درست می‌ده'],
  ['access', 'امنه', 'هر کس فقط چیزهای خودش رو می‌بینه؛ با عوض کردن آدرس هم به مالِ بقیه نمی‌رسه'],
  ['secrets', 'امنه', 'هیچ رمز و کلیدی توی کد، گیت یا صفحه نیست'],
  ['inputs', 'امنه', 'ورودی‌ها سمت سرور چک می‌شن و قانون‌های پایگاه‌داده بسته‌ان'],
  ['abuse', 'امنه', 'جلوی تلاشِ زیاد و درخواستِ جعلی گرفته می‌شه'],
  ['packages', 'امنه', 'بسته‌ها واقعی‌ان و ایرادِ امنیتیِ شناخته‌شده ندارن'],
  ['backup', 'موندگاره', 'از داده‌ها نسخهٔ پشتیبان هست و برگردوندنش امتحان شده'],
  ['rebuild', 'موندگاره', 'یه نفر دیگه هم می‌تونه از روی گیت راهش بندازه'],
  ['online', 'روی هواست', 'روی آدرس واقعی و امن بالاست و انتشارِ دوباره‌ش ساده‌ست'],
  ['alarm', 'روی هواست', 'اگه خراب بشه، خبردار می‌شی'],
];
