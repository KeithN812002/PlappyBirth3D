// Bảng xếp hạng. Mọi việc liên lạc với máy chủ nằm ở đây, đổi chỗ lưu thì chỉ sửa tệp này.
// Không có máy chủ (mở bằng nhấp đúp, hoặc link chơi thử) thì điểm lưu trên máy người chơi.
const Board = (() => {
  const API = 'api/', KEY = 'boica.board2', HOUR = 36e5, web = /^https?:$/.test(location.protocol);
  let ticket = null, asking = null;
  const fail = (msg, final) => Object.assign(new Error(msg), { final });
  async function call(path, body, ms = 75000) {             // gói miễn phí của Render cần thời gian để thức dậy
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(API + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal } : { signal: ctl.signal });
      const json = /json/.test(r.headers.get('content-type') || '') ? await r.json() : null; if (!json) throw fail('Máy chủ chưa sẵn sàng, thử lại sau ít phút.');
      if (!r.ok) throw fail(json.error || 'Máy chủ báo lỗi.', r.status >= 400 && r.status < 500 && r.status !== 429); return json;
    } catch (e) { throw 'final' in e ? e : fail('Không nối được máy chủ, kiểm tra mạng rồi thử lại.'); } finally { clearTimeout(t); }
  }
  // vé lượt chơi: máy chủ ký kèm giờ phát, lấy sẵn trước khi bay để đối chiếu thời gian chơi
  function begin() {
    if (!web || (ticket && Date.now() - ticket.at < 12 * HOUR)) return Promise.resolve(ticket);
    return asking ||= call('ticket').then(r => ticket = { id: r.ticket, at: Date.now() }, () => null).finally(() => asking = null);
  }
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const order = (a, b) => b.score - a.score || b.money - a.money;
  function local(mode, add) {
    const all = read(), rows = Array.isArray(all[mode]) ? all[mode] : [];
    if (add) { const i = rows.findIndex(q => q.name.toLowerCase() === add.name.toLowerCase()); if (i < 0) rows.push(add); else if (order(add, rows[i]) < 0) rows[i] = add; rows.sort(order); rows.length = Math.min(rows.length, 50); all[mode] = rows; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {} }
    return rows;
  }
  begin();
  return {
    clean: v => [...String(v).normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim(),
    begin,
    async submit({ name, mode, gates, perfect, coins, sacks, score, money }) {
      const t = await begin();
      if (!t) { const rows = local(mode, { name, score, money }), i = rows.findIndex(q => q.name.toLowerCase() === name.toLowerCase()); return { local: true, rows, rank: i < 0 ? 51 : i + 1, best: i < 0 ? score : rows[i].score }; }
      try { const r = await call('score', { ticket: t.id, name, mode, gates, perfect, coins, sacks }); ticket = null; begin(); return r; }
      catch (e) { if (e.final) { ticket = null; begin(); } throw e; }
    },
    async top(mode) { return await begin() ? call('top?mode=' + mode) : { local: true, rows: local(mode) }; },
  };
})();
