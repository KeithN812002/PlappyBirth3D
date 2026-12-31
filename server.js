// Máy chủ của Bói Cá Vượt Sông: phát tệp game và giữ bảng xếp hạng trong Postgres (Neon).
// Biến môi trường: DATABASE_URL (bắt buộc để lưu điểm), PORT (Render tự đặt).
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { Pool } = require('pg');

/* ===== Luật tính điểm: bản sao của game.js, đổi bên đó thì đổi cả ở đây ===== */
const GATE = 10, PERFECT = 5, COIN = 10, SACK = 500, SACK_EVERY = 100;
const PACE = { easy: 1.6, normal: 2, hard: 2.3 };           // số khung mỗi giây nhiều nhất có thể qua ở từng mức
const TICKET_TTL = 24 * 36e5;

/* ===== Cơ sở dữ liệu ===== */
// verify-full: kiểm tra chứng chỉ của Neon. Chuỗi Neon cấp ghi sslmode=require.
const DB = (process.env.DATABASE_URL || '').trim().replace(/sslmode=require\b/, 'sslmode=verify-full');
const pool = DB ? new Pool({ connectionString: DB, max: 5, idleTimeoutMillis: 30000, connectionTimeoutMillis: 15000, query_timeout: 15000 }) : null;
pool?.on('error', e => console.error('Neon ngắt kết nối rảnh:', e.message));   // Neon ngủ khi không ai dùng, không được để lỗi này tắt máy chủ
const SCHEMA = `
create table if not exists scores (
  run_id uuid primary key, name text not null, name_key text not null, mode text not null,
  score int not null, money int not null, gates int not null, perfect int not null, coins int not null, sacks int not null,
  seconds int not null, created_at timestamptz not null default now());
create index if not exists scores_board on scores (mode, name_key, score desc);`;
let schema = null;
const query = async (text, args) => { await (schema ||= pool.query(SCHEMA).catch(e => { schema = null; throw e; })); return pool.query(text, args); };

// mỗi tên giữ một dòng tốt nhất; trả về top và dòng của người vừa chơi
const BOARD = `with best as (select distinct on (name_key) name_key, name, score, money, created_at from scores where mode = $1 order by name_key, score desc, money desc, created_at),
  ranked as (select *, row_number() over (order by score desc, money desc, created_at)::int as rank from best)
  select rank, name_key, name, score, money from ranked where rank <= 20 or name_key = $2 order by rank`;
const cache = new Map();
async function board(mode, key = '') {
  const { rows } = await query(BOARD, [mode, key]), me = rows.find(r => r.name_key === key), top = rows.filter(r => r.rank <= 20).map(({ name, score, money }) => ({ name, score, money }));
  cache.set(mode, { at: Date.now(), top }); return { top, me };
}

/* ===== Vé lượt chơi: ký bằng khóa suy ra từ chuỗi kết nối nên không cần thêm biến bí mật ===== */
const SECRET = DB ? crypto.createHash('sha256').update('boica-ve:' + DB).digest() : crypto.randomBytes(32);
const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
const newTicket = () => { const s = crypto.randomUUID() + '.' + Date.now(); return s + '.' + sign(s); };
function readTicket(t) {
  const [id, at, mac] = String(t).split('.'), want = Buffer.from(sign(id + '.' + at)), got = Buffer.from(mac || '');
  return want.length === got.length && crypto.timingSafeEqual(want, got) ? { id, at: +at } : null;
}

/* ===== Kiểm tra điểm gửi lên ===== */
class Bad extends Error { constructor(msg, code = 400) { super(msg); this.code = code; } }
const clean = v => [...String(v ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim();
function check(b, now = Date.now()) {
  if (!b || typeof b !== 'object') throw new Bad('Dữ liệu không hợp lệ.');
  const t = readTicket(b.ticket); if (!t || now - t.at > TICKET_TTL) throw new Bad('Lượt chơi hết hạn, điểm này không lưu được.', 403);
  const name = clean(b.name); if (!name) throw new Bad('Hãy nhập tên.');
  if (!Object.hasOwn(PACE, b.mode)) throw new Bad('Mức chơi không hợp lệ.');
  const { mode, gates, perfect, coins, sacks } = b; for (const v of [gates, perfect, coins, sacks]) if (!Number.isInteger(v) || v < 0 || v > 1e5) throw new Bad('Điểm không hợp lệ.');
  const seconds = Math.floor((now - t.at) / 1000), score = gates * GATE + perfect * PERFECT;
  if (perfect > gates || gates > seconds * PACE[mode] + 2 || coins > gates * 2 + 8 || sacks > Math.floor(score / SACK_EVERY)) throw new Bad('Điểm không khớp với thời gian chơi nên không được lưu.', 422);
  return { id: t.id, name, key: name.toLowerCase(), mode, gates, perfect, coins, sacks, score, money: coins * COIN + sacks * SACK, seconds };
}

/* ===== Giới hạn số lần gọi theo địa chỉ ===== */
const hits = new Map(); setInterval(() => hits.clear(), 60000).unref();
const ip = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();
function limit(req, max = 300) { const k = ip(req), n = (hits.get(k) || 0) + 1; hits.set(k, n); if (n > max) throw new Bad('Bạn gửi quá nhanh, đợi một phút rồi thử lại.', 429); }

async function body(req) {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Bad('Cần dữ liệu JSON.', 415);
  let n = 0; const parts = []; for await (const c of req) { if ((n += c.length) > 2048) throw new Bad('Dữ liệu quá dài.', 413); parts.push(c); }
  try { return JSON.parse(Buffer.concat(parts)); } catch { throw new Bad('JSON không đọc được.'); }
}
async function api(req, url) {
  limit(req); const at = req.method + ' ' + url.pathname;
  if (at === 'GET /api/ticket') return { ticket: newTicket() };
  if (at === 'GET /api/top') {
    const mode = url.searchParams.get('mode'); if (!Object.hasOwn(PACE, mode)) throw new Bad('Mức chơi không hợp lệ.'); if (!pool) throw new Bad('Máy chủ chưa có DATABASE_URL.', 503);
    const c = cache.get(mode); return { rows: c && Date.now() - c.at < 5000 ? c.top : (await board(mode)).top };
  }
  if (at === 'POST /api/score') {
    const r = check(await body(req)); if (!pool) throw new Bad('Máy chủ chưa có DATABASE_URL.', 503);
    // gửi lại cùng một lượt (mạng chập chờn) thì không ghi thêm dòng
    await query('insert into scores (run_id, name, name_key, mode, score, money, gates, perfect, coins, sacks, seconds) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict (run_id) do nothing', [r.id, r.name, r.key, r.mode, r.score, r.money, r.gates, r.perfect, r.coins, r.sacks, r.seconds]);
    const { top, me } = await board(r.mode, r.key); return { rank: me?.rank ?? null, best: me?.score ?? r.score, rows: top };
  }
  throw new Bad('Không có địa chỉ này.', 404);
}

/* ===== Tệp tĩnh: chỉ phát đúng danh sách này ===== */
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const FILES = ['index.html', 'style.css', 'vendor/three.min.js', 'vendor/three.LICENSE.txt', ...['assets', 'fx', 'tet', 'world', 'bird', 'fireworks', 'audio', 'leaderboard', 'game'].map(f => f + '.js')];
const site = new Map(FILES.map(f => { const raw = fs.readFileSync(path.join(__dirname, f)); return ['/' + f, { raw, br: zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }), type: TYPE[path.extname(f)], tag: '"' + crypto.createHash('sha1').update(raw).digest('base64url') + '"' }]; }));
site.set('/', site.get('/index.html'));
const SAFE = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
const json = (res, code, v) => { res.writeHead(code, { ...SAFE, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(v)); };

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/healthz') return json(res, 200, { ok: true });          // không chạm vào Neon để Neon được ngủ
    if (url.pathname.startsWith('/api/')) return json(res, 200, await api(req, url));
    const f = site.get(url.pathname); if (!f || !['GET', 'HEAD'].includes(req.method)) return json(res, 404, { error: 'Không có trang này.' });
    const head = { ...SAFE, etag: f.tag, 'cache-control': 'no-cache', vary: 'accept-encoding' };
    if (req.headers['if-none-match']?.replace(/^W\//, '') === f.tag) { res.writeHead(304, head); return res.end(); }
    const br = /\bbr\b/.test(req.headers['accept-encoding'] || ''), out = br ? f.br : f.raw;
    res.writeHead(200, { ...head, 'content-type': f.type, 'content-length': out.length, ...(br && { 'content-encoding': 'br' }) }); res.end(req.method === 'HEAD' ? undefined : out);
  } catch (e) {
    if (!(e instanceof Bad)) console.error(e.message);       // không ghi chuỗi kết nối, không trả chi tiết lỗi ra ngoài
    if (!res.headersSent) json(res, e.code >= 400 && e.code < 600 ? e.code : 503, { error: e instanceof Bad ? e.message : 'Chưa nối được cơ sở dữ liệu, thử lại sau ít phút.' }); else res.destroy();
  }
});
if (require.main === module) {
  const port = process.env.PORT || 3000;
  server.listen(port, '0.0.0.0', () => console.log(`Mở http://localhost:${port}` + (pool ? '' : ' (chưa có DATABASE_URL nên chưa lưu được điểm)')));
  if (pool) query('select 1').then(() => console.log('Đã nối cơ sở dữ liệu, bảng scores sẵn sàng.'), e => console.error('Chưa nối được cơ sở dữ liệu:', e.message));
  process.on('SIGTERM', () => server.close(() => (pool ? pool.end() : Promise.resolve()).finally(() => process.exit(0))));
}
module.exports = { server, check, clean, newTicket };
