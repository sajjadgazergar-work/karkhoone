// Who may come in. Other people have accounts on this machine, so the kernel is asked which user owns a connection.
import fs from 'node:fs';

const hex = n => Number(n || 0).toString(16).toUpperCase().padStart(4, '0');
/** The id of the user at the calling end of a connection inside this machine; null when it can't be told. */
export function ownerOf(from, to, table) {
  const a = `:${hex(from)}`, b = `:${hex(to)}`; let text = table; if (text === undefined) try { text = fs.readFileSync('/proc/net/tcp', 'utf8'); } catch { return null; }
  for (const line of text.split('\n')) { const c = line.trim().split(/\s+/); if (c[1]?.endsWith(a) && c[2]?.endsWith(b)) return Number(c[7]); }
  return null;
}
/** Another program on localhost has another port, so it does not pass as this page. */
export const sameOrigin = h => { try { return new URL(h.origin).host === h.host; } catch { return false; } };
export const hostOf = v => { try { return new URL(v.includes('://') ? v : `http://${v}`).hostname; } catch { return ''; } };
