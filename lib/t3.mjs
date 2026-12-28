// The only door to T3 Code: its own command line (documented as "Host scripts").
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const rank = v => v.split(/[.-]/).map(n => String(parseInt(n) || 0).padStart(9, '0')).join('.');
/** The `t3` command: the one on PATH, where the installer puts it, or the newest version T3's own background service keeps. */
export function bin() {
  if (process.env.KARKHOONE_T3) return process.env.KARKHOONE_T3;
  for (const dir of [...(process.env.PATH || '').split(path.delimiter), path.join(os.homedir(), '.local/bin')]) { const f = dir && path.join(dir, 't3'); if (f && fs.existsSync(f)) return f; }
  const base = path.join(process.env.T3CODE_HOME || path.join(os.homedir(), '.t3'), 'runtime/versions');
  try { const v = fs.readdirSync(base).filter(x => fs.existsSync(path.join(base, x, 't3'))).sort((a, b) => rank(a) < rank(b) ? 1 : -1)[0]; if (v) return path.join(base, v, 't3'); } catch {}
  return 't3';
}
export class T3Error extends Error {}
let running = 0; const line = [];
const turn = () => running < 3 ? (running++, Promise.resolve()) : new Promise(go => line.push(go));
const leave = () => { const next = line.shift(); if (next) next(); else running--; };

export async function t3(args, { input, timeout = 45_000 } = {}) {
  await turn();
  try {
    return await new Promise((ok, no) => {
      const p = spawn(bin(), args, { stdio: ['pipe', 'pipe', 'pipe'], timeout }), out = [], err = [];
      p.stdout.on('data', d => out.push(d)); p.stderr.on('data', d => err.push(d)); p.on('error', e => no(new T3Error(`T3 Code پیدا نشد (${e.code || e.message}).`)));
      p.on('close', (code, signal) => { const o = Buffer.concat(out).toString(), e = Buffer.concat(err).toString().trim(); if (code) no(new T3Error((e || o).trim().slice(0, 600) || `t3 ended with ${code}`)); else if (signal) no(new T3Error('T3 جواب نداد.')); else ok(o); });
      p.stdin.on('error', () => {}); p.stdin.end(input ?? '');
    });
  } finally { leave(); }
}
const json = async (args, opts) => { const o = await t3(args, opts); try { return JSON.parse(o); } catch { throw new T3Error(o.trim().slice(0, 600) || 'T3 یه جواب ناخوانا داد.'); } };

const brain = b => ['--provider', b.instance, '--model', b.model, '--option', `${b.option}=${b.effort}`];
export const show = (thread, messages = 1000) => json(['thread', 'show', thread, '--json', '--messages', String(messages)]);
export const send = (thread, text, { fresh = false } = {}) => json(['thread', 'send', thread, '-', '--json', ...(fresh ? ['--fresh'] : [])], { input: text });
export const configure = (thread, b) => t3(['thread', 'configure', thread, ...brain(b)]);
export const limits = () => json(['usage', 'limits']);
export async function start(folder, title, text, b) {
  const go = () => json(['thread', 'start', folder, '-', '--title', title, '--json', ...brain(b)], { input: text });
  try { return await go(); } catch (e) { if (!/project/i.test(e.message)) throw e; await t3(['project', 'add', folder]); return go(); }
}
export const addProject = (folder, title) => t3(['project', 'add', folder, '--title', title]);
export const nameProject = (folder, title) => t3(['project', 'rename', folder, title]);
