// The page's line to the factory server. practice.js offers the same functions with a pretend team.
const say = async r => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'کارخونه جواب نداد.'); return d; };
const lost = e => { throw e instanceof TypeError ? new Error('کارخونه خاموشه یا اینترنت قطعه.') : e; };
export const real = {
  boot: () => fetch('/api/boot').then(say).catch(lost), folders: () => fetch('/api/folders').then(say).catch(lost),
  post: (path, data = {}) => fetch(`/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-karkhoone': '1' }, body: JSON.stringify(data) }).then(say).catch(lost),
  file: (id, name) => `/files/${id}/${name}`,
  /** Asked for only when somebody looks: 'replay' {on}, 'step' {thread, n}, 'made' {t, file}, 'tree'. */
  look: (id, what, q = {}) => fetch(`/api/p/${encodeURIComponent(id)}/${what}?${new URLSearchParams(q)}`).then(say).catch(lost),
  stream(id, on) { const s = new EventSource(`/api/stream${id ? `?p=${encodeURIComponent(id)}` : ''}`); for (const k of ['view', 'glance', 'work', 'words']) s.addEventListener(k, e => on(k, JSON.parse(e.data))); s.onopen = () => on('line', true); s.onerror = () => on('line', false); return () => s.close(); },
};
