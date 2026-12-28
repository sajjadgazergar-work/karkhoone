// Sets the factory up on a machine and turns it on and off. In English on purpose: many terminals break Farsi letters.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

if (Number(process.versions.node.split('.')[0]) < 22) { console.log(`Node.js ${process.versions.node} is too old. Install version 22 or newer from https://nodejs.org and run this again.`); process.exit(1); }
const { VENDORS } = await import('../lib/catalog.mjs'), { DATA, ROOT, readJson } = await import('../lib/state.mjs'), T3 = await import('../lib/t3.mjs'), { trouble } = await import('../lib/trouble.mjs'), { byCompany } = await import('../lib/power.mjs');

const NAME = process.env.KARKHOONE_SERVICE || 'karkhoone', MARK = 'Karkhoone, the software factory page', UNIT = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'systemd/user', `${NAME}.service`), LOG = path.join(DATA, 'server.log');
const say = (ok, text) => console.log(` ${ok ? 'ok ' : ' ! '} ${text}`), nap = ms => new Promise(r => setTimeout(r, ms));
const run = (cmd, ...args) => { const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 20_000 }); return { ok: r.status === 0, out: `${r.stdout || ''}${r.stderr || ''}`.trim() }; };
const user = (...args) => run('systemctl', '--user', ...args);
const canServe = () => process.platform === 'linux' && user('show-environment').ok, isOurs = () => { try { return fs.readFileSync(UNIT, 'utf8').includes(MARK); } catch { return false; } };

/** The running factory of this folder, if there is one. */
async function here() { let at; try { at = readJson(path.join(DATA, 'server.json'), null); } catch {} if (!at?.port) return null; try { const r = await (await fetch(`http://127.0.0.1:${at.port}/api/here`, { signal: AbortSignal.timeout(1500) })).json(); return r.data === DATA ? { port: at.port, pid: r.pid } : null; } catch { return null; } }
async function until(on) { for (let i = 0; i < 60; i++) { const h = await here(); if (!!h === on) return h || true; await nap(250); } return null; }

const quote = s => `"${String(s).replace(/[\\"]/g, '\\$&').replace(/%/g, '%%')}"`;
function unit() {
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(d => path.isAbsolute(d) && !d.startsWith(os.tmpdir()) && !/node_modules|\/\.(claude|codex|t3)[^/]*\//.test(d)); // no short-lived folders
  const env = { PATH: [...new Set([path.dirname(process.execPath), ...dirs, path.join(os.homedir(), '.local/bin')])].join(':') }; for (const k of ['T3CODE_HOME', 'KARKHOONE_T3', 'KARKHOONE_DATA', 'KARKHOONE_PROJECTS', 'KARKHOONE_HOSTS', 'KARKHOONE_FIRST_PORT', 'PORT']) if (process.env[k]) env[k] = process.env[k];
  return `[Unit]\nDescription=${MARK}\nAfter=t3code.service\n\n[Service]\nWorkingDirectory=${ROOT.replace(/%/g, '%%')}\nExecStart=${quote(process.execPath)} server.mjs\n${Object.entries(env).map(([k, v]) => `Environment=${quote(`${k}=${v}`)}`).join('\n')}\nRestart=on-failure\nRestartSec=3\n\n[Install]\nWantedBy=default.target\n`;
}
async function stop() {
  if (isOurs() && canServe()) user('stop', NAME); const h = await here(); if (h) { try { process.kill(h.pid, 'SIGTERM'); } catch {} } return until(false);
}
async function start() {
  const was = await here(); if (was) return was;
  if (isOurs() && canServe()) user('start', NAME);
  else { fs.mkdirSync(DATA, { recursive: true, mode: 0o700 }); const log = fs.openSync(LOG, 'w', 0o600); spawn(process.execPath, ['server.mjs'], { cwd: ROOT, detached: true, stdio: ['ignore', log, log] }).unref(); }
  return until(true);
}
const lastWords = () => isOurs() && canServe() ? run('journalctl', '--user', '-u', NAME, '-n', '60', '--no-pager').out : (() => { try { return fs.readFileSync(LOG, 'utf8').split('\n').slice(-60).join('\n'); } catch { return 'Nothing written yet.'; } })();
const isOn = h => { if (!h) { console.log(`\nIt did not start. Its last words:\n${lastWords().split('\n').slice(-12).join('\n')}`); process.exitCode = 1; return; } console.log(`\nThe factory is on:  http://localhost:${h.port}\nOpen it inside T3 Code: any thread > right panel > Browser > type that address.`); };

/** What a factory needs. Only Node and git are a must to start; for the rest, the page itself says what is missing and waits for it. */
async function look() {
  say(true, `Node.js ${process.versions.node}`); const git = run('git', '--version'); say(git.ok, git.ok ? git.out : 'git is missing. Install it (https://git-scm.com/downloads) and run this again.'); if (!git.ok) return false;
  try {
    const list = byCompany((await T3.limits()).accounts), v = run(T3.bin(), '--version').out.split('\n').at(-1); say(true, `T3 Code is running (${v})`);
    const some = Object.entries(list).filter(([, l]) => l.length); say(some.length > 0, some.length ? `Accounts found in T3: ${some.map(([k, l]) => `${VENDORS[k].en} ${l.length}`).join(', ')}` : 'No account yet. In T3 Code: Settings > Providers, then sign in to Claude, Codex or Antigravity.');
  } catch (e) { say(false, { off: 'T3 Code is not running. Start it; the factory connects by itself.', missing: 'T3 Code was not found. Install it (https://t3.codes/docs/install). With the desktop app: Settings > About > t3 command > Add to PATH.', old: 'This T3 Code is too old. Update it: t3 update' }[trouble(e).kind] || `T3 Code did not answer: ${e.message.split('\n')[0]}`); }
  return true;
}

const commands = {
  async setup() {
    console.log('Setting up Karkhoone\n'); if (!(await look())) { process.exitCode = 1; return; } await stop();
    if (canServe() && (isOurs() || !fs.existsSync(UNIT))) { fs.mkdirSync(path.dirname(UNIT), { recursive: true }); fs.writeFileSync(UNIT, unit()); user('daemon-reload'); const r = user('enable', NAME); say(r.ok, r.ok ? 'It starts by itself together with your computer.' : `Could not switch on automatic start: ${r.out.split('\n')[0]}`); }
    else say(true, 'It runs in the background. After a reboot, start it again: ./karkhoone start');
    isOn(await start());
  },
  async start() { isOn(await start()); }, async stop() { console.log(await stop() ? 'The factory is off. Projects and settings stay where they are.' : 'It is still on. Try again in a moment.'); }, async restart() { await stop(); isOn(await start()); },
  async status() { await look(); const h = await here(); console.log(h ? `\nThe factory is on:  http://localhost:${h.port}` : '\nThe factory is off. Turn it on: ./karkhoone start'); }, log() { console.log(lastWords()); },
  async remove() { await stop(); if (isOurs() && canServe()) { user('disable', NAME); fs.rmSync(UNIT); user('daemon-reload'); } console.log(`Turned off, and it no longer starts by itself. Your projects are untouched. What the factory remembers is in ${DATA}`); },
};
await (commands[process.argv[2]] || (() => console.log('Use: ./karkhoone setup | start | stop | restart | status | log | remove')))();
