<div dir="rtl">

# کارخونه

یه تیم برنامه‌نویسیِ هوش مصنوعی که فقط با سرتیمش حرف می‌زنی. سرتیم نقشه می‌کشه، کار رو بین بقیه پخش می‌کنه، نتیجه رو امتحان می‌کنه و زنده نشونت می‌ده. لازم نیست برنامه‌نویسی بلد باشی.

![سالن کارخونه](docs/karkhoone.png)

## چی لازم داری؟

- **[T3 Code](https://t3.codes/docs/install)** که توش وارد حداقل یکی از این‌ها شده باشی: Claude، Codex یا Antigravity (همون جمینای). یکی کافیه، دو تا بهتره.
- **[Node.js](https://nodejs.org) نسخهٔ ۲۲ به بالا** و **[git](https://git-scm.com/downloads)**
- **لینوکس.** روی مک و ویندوز (با WSL) هنوز امتحانش نکردیم.

## نصب

ساده‌ترین راه اینه که توی T3 یه گفتگو باز کنی و این رو بهش بدی:

> این رو برام نصب کن: https://github.com/sajjadgazergar-work/karkhoone
> توی `~/projects/karkhoone` کلونش کن، بعد `./karkhoone setup` رو اجرا کن. اگه چیزی کم بود کمکم کن درستش کنم.

یا خودت توی ترمینال:

</div>

```
git clone https://github.com/sajjadgazergar-work/karkhoone ~/projects/karkhoone
cd ~/projects/karkhoone
./karkhoone setup
```

<div dir="rtl">

آخرش یه آدرس بهت می‌ده که معمولاً `http://localhost:4747` ـه.

اگه به‌جای لینک یه فایل zip گرفتی، بازش کن و توی همون پوشه فقط خط آخر رو بزن.

## بازش کن

1. توی T3 یه گفتگو باز کن. هر کدوم باشه فرقی نداره.
2. از پنل سمت راست **Browser** رو بزن.
3. همون آدرس رو بنویس.

روی لینوکس هر بار که وارد کامپیوترت بشی، کارخونه هم خودش روشن می‌شه. اگه T3 روی یه سرور باشه، از گوشی هم با مرورگرِ خود T3 باز می‌شه.

اگه T3 روی یه سرور لینوکسیه و Browser باز نشد، یه بار این رو توی ترمینال همون سرور بزن: `sudo t3 browser setup`

## تیمت با حساب‌های خودت چیده می‌شه

کارخونه بار اول حساب‌هات رو از T3 پیدا می‌کنه و از هر شرکت اونی رو روشن می‌کنه که جای خالیش بیشتره. تیم هم با همون‌ها چیده می‌شه:

| حساب‌هایی که داری | سرتیم | سازنده | بازرس |
|---|---|---|---|
| فقط Claude | Opus | Sonnet | Opus |
| فقط Codex | Astra | Astra | Sol |
| فقط Antigravity | Gemini | Gemini | Gemini |
| Claude و Codex | Opus | Astra | Opus |
| Claude و Antigravity | Opus | Sonnet | Gemini |
| Codex و Antigravity | Astra | Astra | Gemini |
| هر سه | Opus | Astra | Gemini |

همه‌ش رو می‌تونی عوض کنی، یا به سرتیم بگی خودش عوض کنه. حساب تازه‌ای هم که به T3 اضافه کنی این‌جا پیداش می‌شه. بقیهٔ شرکت‌هایی که T3 داره (مثل Grok و Copilot) فعلاً توی تیم نیستن.

## چند تا حساب داری؟

توی اتاقِ **حساب‌ها** دکمهٔ «همه رو روشن کن» رو بزن، یا به سرتیم بگو. بعدش:

- هر کار می‌ره روی حسابی که برای کلِ اون کار جا داره، کسی باهاش کار نمی‌کنه و سهمیه‌ش زودتر از بقیه پر می‌شه. این‌جوری چیزی هدر نمی‌ره.
- دو تا کارِ هم‌زمان می‌رن روی دو تا حسابِ جدا.
- اگه وسطِ کار سهمیهٔ یه حساب تموم بشه، همون آدم با حسابِ بعدی از همون‌جا ادامه می‌ده. برای خودِ سرتیم هم همینه و حرف‌هاتون یادش می‌مونه.
- اگه یه شرکت کم بیاره و یکی دیگه جا داشته باشه، سرتیم آدم‌ها رو جابه‌جا می‌کنه.
- عددِ T3 گاهی مالِ چند ساعت پیشه. کارخونه کارهای خودش رو ازش کم می‌کنه و کم‌کم یاد می‌گیره هر کار واقعاً چقدر می‌خوره.

به سرتیم می‌تونی بگی: «کدکس ۳ رو خاموش کن»، «سازنده رو ببر روی جمینای»، «بازرس فقط با Claude 2 کار کنه».

**قبلش این رو بدون:** قوانینِ OpenAI دور زدنِ سقفِ مصرف رو ممنوع کرده و گوگل هم چرخوندنِ خودکارِ چند حسابِ شخصی رو. ممکنه حسابی رو ببندن. برای همین تا خودت نگی، از هر شرکت فقط یه حساب روشنه. حسابی هم که شرکتش متوقفش کنه، تا خودت نگی دوباره استفاده نمی‌شه.

## از کجا شروع کنم؟

سه تا در داری:

- **یه ایدهٔ نو:** بنویس چی توی سرته. سرتیم چند تا سؤال کوتاه می‌پرسه و نقشه می‌ده.
- **ادامهٔ یه پروژه:** یکی از پروژه‌هات رو انتخاب کن. سرتیم می‌خوندش، راهش می‌ندازه و می‌گه کجای کاری.
- **تموم کردنِ یه پروژه:** برای وقتی که تقریباً آماده‌ست ولی گیر کرده. ۱۲ تا چیز یکی‌یکی ثابت می‌شه: کار می‌کنه؟ امنه؟ پشتیبان داره؟

اگه می‌خوای اول دستت راه بیفته، از `···` بالای صفحه **حالت تمرینی** رو بزن. اون‌جا همه‌چیز نمایشیه و سهمیه مصرف نمی‌شه.

## صفحه چه شکلیه؟

سرتیم همیشه یه طرفه و باهاش حرف می‌زنی. طرفِ دیگه ده تا اتاقه. با ستونِ وسط عوضشون می‌کنی، روی گوشی با نوارِ پایین، و اگه دستت روی صفحه‌کلیده با کلیدهای `1` تا `0`.

| اتاق | توش چیه؟ |
|---|---|
| **سالن** | خودِ کارخونه: آدم‌ها سرِ میزشون، کارها روی نوار، و تابلوی سرتیم بالای سرِ همه |
| **زنده** | صفحهٔ کارِ هر آدم، همین الان |
| **کد** | هر خطی که عوض شده، و نقشهٔ همهٔ فایل‌ها |
| **کارها** | هر کار کجاست: توی صف، ساخت، بازرسی، وایساده یا تحویل |
| **نتیجه** | چیزی که ساخته شده، زنده، به اندازهٔ گوشی و تبلت و کامپیوتر |
| **تیم** | هر کس با چه مغزی کار می‌کنه |
| **حساب‌ها** | از هر حساب چقدر مونده، و روشن و خاموشش |
| **پایان** | ۱۲ تا چیزی که قبل از «تموم شد» ثابت می‌شن |
| **نسخه‌ها** | برگشتن به قبل |
| **دفتر** | پروژه چیه، قانون‌های خودت، و گزارشِ کارها |

## به سرتیم چی بگم؟

هر چی، با زبون خودت:

- «الان کجاییم؟»
- «یه ایراد دیدم: دکمهٔ ثبت روی گوشی کار نمی‌کنه» (عکس هم می‌تونی بفرستی)
- «تیم رو برای این کار تنظیم کن و بگو چرا»
- «سهمیه‌م کمه، تیم رو سبک کن»
- «بریم سراغ خط پایان»

چیزی که ساخته می‌شه توی اتاقِ **نتیجه** زنده بازه. همون‌جا امتحانش کن، و اگه ایرادی دیدی «یه چیزی درست نیست» رو بزن.

توی حرف‌های سرتیم، اسمِ هر کار و هر آدم یه دکمه‌ست: بزنی، می‌ری سراغِ خودش. لازم نیست هر بار هم چیزی بنویسی؛ جواب‌ها معمولاً دکمه، نوار یا فهرستیه که با دست مرتبش می‌کنی. هر کاری هم که به یکی سپرده بشه همون‌جا یه کارت می‌شه و جلوی چشمت پیش می‌ره.

## واقعاً داره کار می‌شه؟

لازم نیست حدس بزنی. کارخونه دو تا شاهد داره: گزارشی که T3 از هر قدم نگه می‌داره، و خودِ فایل‌ها.

- **بالای سالن** نوشته امروز چند خط عوض شده و آخرین خط کِی نوشته شده، با نمودارِ دقیقه‌به‌دقیقهٔ یک ساعتِ گذشته.
- **صفحهٔ بزرگِ توی سالن** همون خط یا دستوریه که الان داره نوشته یا اجرا می‌شه.
- **اتاقِ زنده** هر قدمِ هر آدم رو نشون می‌ده: چی خوند، چی نوشت، چه تستی زد و چی جواب گرفت.
- **اتاقِ کد** خودِ خط‌ها رو نشون می‌ده. نقشهٔ «همهٔ پروژه» هم یه دیوارِ کاشیه: هر کاشی یه فایله و اونی که تازه عوض شده روشنه.
- **«از اول ببین»** روی هر کار، ساخته شدنش رو مثل فیلم پخش می‌کنه.

هر کس فقط خط‌های خودش رو به اسمش داره. چیزی که از کارِ یکی دیگه آورده شده جدا نوشته می‌شه، و چیزی که شمرده نشده نشون داده نمی‌شه. رمزها و کلیدها هم همه‌جا پوشیده می‌شن.

## اگه برنامه‌نویسی

لازم نیست باشی. ولی اگه هستی:

![اتاقِ کد](docs/code.png)

- **`Ctrl K`** همه‌چیز رو پیدا می‌کنه: اتاق، کار، آدم، فایل، یا یه کلمه توی خودِ کد.
- **اتاقِ کد** تغییرهای یه کار، یه commit یا ثبت‌نشده‌ها رو خط‌به‌خط نشون می‌ده. با `j` و `k` بینِ فایل‌ها برو و با `v` بگو «دیدم».
- **روی شمارهٔ یه خط بزن** و همون‌جا به سرتیم بگو چی باید عوض بشه. با `Shift` چند خط رو با هم بردار.
- **نوارِ پایینِ صفحه** شاخهٔ git، فایل‌های ثبت‌نشده، آخرین تست و سهمیه‌ها رو می‌گه.
- **`?`** همهٔ کلیدها رو نشون می‌ده. با صفحه‌کلیدِ فارسی هم کار می‌کنن.

## تیم رو خودت هم می‌تونی عوض کنی

- **مغز یه نفر:** روش بزن و یکی دیگه انتخاب کن، یا ته سیمش رو بگیر و بکش روی یه پریز دیگه.
- **آدم جدید:** روی یه میز خالی بزن.
- **حساب:** روی پریز پایین سالن بزن و هر حساب رو روشن یا خاموش کن. توی کارتِ هر آدم هم می‌تونی بگی فقط با یه حساب کار کنه.
- **پشیمون شدی؟** توی اتاقِ «تیم» دکمهٔ «تیم رو برگردون به قبل» هست.

معنی شکل‌ها و رنگ‌ها: `···` ← «توی سالن چه خبره؟»

## قول‌هایی که کارخونه می‌ده

- **«تموم شد» یعنی مدرک داره.** هر کار شرط‌های آماده بودن داره و تا تک‌تکشون ثابت نشن، تحویل حساب نمی‌شه.
- **بازرس از یه شرکت دیگه‌ست** که اشتباه سازنده رو تکرار نکنه. فقط وقتی یه شرکت وصل باشه، این ممکن نیست.
- **بعد از سه بار نشدن می‌ایسته** و ازت می‌پرسه. الکی سهمیه نمی‌سوزونه.
- **قبل از هر کار یه نسخه نگه می‌داره** که بتونی برگردی.
- **انتشار، خرج کردن پول، پاک کردن داده و پیام دادن به بقیه** فقط با اجازهٔ تو.
- **فقط با حساب‌هایی کار می‌کنه که تو روشن کردی.** اگه همه‌شون تموم بشن می‌گه کِی پر می‌شن و چه راه‌هایی داری.

## چیزهایی که باید بدونی

- تیم توی T3 با تنظیم **Full access** کار می‌کنه، که پیش‌فرضِ خود T3 هم هست. اگه عوضش کرده باشی (Settings → Threads → New threads → Permissions)، برای هر قدم ازت اجازه می‌خواد.
- برگشتن به نسخهٔ قبلی فقط **فایل‌ها** رو برمی‌گردونه، نه اطلاعاتی که توی پایگاه‌داده ذخیره شده.
- «نگه‌دار» چند ثانیه طول می‌کشه، چون سرتیم باید به بقیه بگه دست بکشن.
- صفحه فقط برای کاربرِ خودت روی همون کامپیوتر باز می‌شه. جلوی مدیرِ سیستم (کسی که `sudo` داره) رو نمی‌گیره.
- حرف‌ها و کارهای تیم توی خود T3 هم هست. اگه صفحه یه روز باز نشد، از همون‌جا ادامه بده.

## خاموش و روشن

</div>

```
./karkhoone start      # روشن
./karkhoone stop       # خاموش
./karkhoone restart
./karkhoone status     # روشنه؟ T3 و حساب‌ها رو می‌بینه؟
./karkhoone log        # اگه مشکلی بود
./karkhoone remove     # دیگه خودش روشن نشه؛ پروژه‌هات می‌مونن
```

<div dir="rtl">

نسخهٔ تازه: `git pull` و بعد `./karkhoone restart`

</div>

---

## In English

Karkhoone ("factory") is a page on top of [T3 Code](https://t3.codes) where a non-programmer talks to one lead agent. The lead plans, hands pieces of work to a small team, has them checked by a brain from another company, and shows the running result. The page is in Persian; you can write to the lead in any language.

**You need:** T3 Code signed in to at least one of Claude, Codex or Antigravity, plus Node.js 22+ and git. Tested on Linux only.

**Install:** clone it, run `./karkhoone setup`, and open the address it prints in T3 Code's own browser (right panel → Browser). On the first start it switches on the best account of each company it finds in T3 and builds a team from them. Switch on more under «حساب‌ها» and every hand-over goes to the account that fits best; read the warning there about the companies' terms first.

### For an agent working on this code

- No dependencies. `npm test` runs everything in a few seconds; `test/friend.test.mjs` has a pretend `t3` for other people's machines.
- `server.mjs` serves the page and a small JSON + SSE API on 127.0.0.1. `lib/door.mjs` decides who may come in (kernel uid of the caller on Linux, host, same origin). One factory per data folder; the address is in `data/server.json`.
- `lib/state.mjs` holds every rule; nothing changes a project except through `act()`. State is `data/projects/<id>/state.json` plus an append-only `events.jsonl`.
- `lib/catalog.mjs` lists the brains, roles and ready-made teams; `lib/power.mjs` decides which account gets the next job, what is really left in each, and which one is switched on at a first start (`test/power.test.mjs` shows the rules).
- `lib/live.mjs` turns T3 threads into what the page shows and keeps the lead's brain and account in line with the seat. `lib/t3.mjs` is the only place that calls T3, and only through its documented command line.
- The proof of work has two witnesses, joined in `lib/work.mjs`. `lib/eyes.mjs` reads T3's own record (sqlite, strictly read-only; when it can't be read the page falls back to the files alone) and masks every secret before anything leaves it. `lib/disk.mjs` counts the files themselves through a private git index, so the user's repository is never touched. It also tells what was written from what was only merged in: read `joined()` before changing anything there, `test/count.test.mjs` shows the cases.
- `lib/runner.mjs` keeps each project's result running on its own port, so the user can open it.
- `bin/factory` is the lead's own tool. `playbook/leader.md` is his job description, `playbook/roles/` the others', `playbook/finish.md` the twelve finish-line checks. `bin/karkhoone.mjs` sets the page up and turns it on and off.
- `web/` is plain ES modules. The frame: `app.js`, `rooms.js` (ten rooms, one at a time), `find.js` (Ctrl K), `status.js` (the line at the foot), `crew.js` (the team along the bottom of every room). The rooms: `works.js`, `code.js` (diffs, search and the map), `result.js`, `pages.js` (team, accounts, finish, saves, book). The talk: `chat.js` (the feed), `rows.js` (what happened, as rows), `md.js` + `signs.js` (words that lead to the real thing), `asks.js` (one shape per kind of question), `ticket.js` (a piece at work), `smart.js` (what the page can answer or suggest by itself), `compose.js`. The proof: `now.js` (every step, and its wording), `live.js` (screens, wall of files, film). The hall: `stage.js`, `scenery.js`, `cast.js` (what the people look like), `mate.js` (how they move), `truck.js`. `practice.js`, `drill.js` and `repo.js` are a pretend server with the same API; `embed.css` is for showing the page inside a chat.
- The lead only writes Markdown. The page decides the shape: a list of pieces becomes a board, two pictures become before and after, a question becomes buttons or a slider. Nothing in a message can run, and half-written text never shows its scaffolding (`test/talk.test.mjs`).
- One class name means one thing. `test/style.test.mjs` fails when two parts of the page use the same name for different things.
- The page is redrawn while people use it. Draw through `part()` in `web/util.js` (or `settle()` for a row of things that stay): it never takes a button away from under a pressed finger, and the keyboard keeps its place.
- Yellow means "needs the user" and nothing else. Every movement in the hall stands for a real event, and every number for something that was counted.
- Fonts: [Vazirmatn](https://github.com/rastikerdar/vazirmatn) and [Lalezar](https://github.com/BornaIz/Lalezar), both under the SIL Open Font License (texts in `web/fonts/`).
