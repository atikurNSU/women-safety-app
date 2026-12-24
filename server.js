/* Serves the app and keeps its data in a SQLite file. No packages to install: it uses Node's own http and sqlite modules. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const app = require('./db.js');

let DatabaseSync;
try { ({ DatabaseSync } = require('node:sqlite')); } catch { console.error('This app needs Node.js 22.13 or newer. You have ' + process.version + '.'); process.exit(1); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
const PAGES = ['index.html', 'kit.js', 'kit.css', 'preview.webp', app.page];   // nothing else in the folder is served
const LIMIT = 5e6;

/* opens the database file, creating the tables the first time */
function open(file) {
  if (file != ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  db.exec('CREATE TABLE IF NOT EXISTS meta (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL, filled INTEGER NOT NULL); INSERT OR IGNORE INTO meta VALUES (1, 0, 0);');
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

  const all = (sql, ...v) => db.prepare(sql).all(...v);
  const value = v => v === undefined ? null : typeof v == 'boolean' ? +v : v;
  const add = (table, row) => { const k = Object.keys(row); return db.prepare(`INSERT INTO ${table} (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`).run(...k.map(c => value(row[c]))).lastInsertRowid; };
  const meta = () => all('SELECT version, filled FROM meta')[0];
  const change = (version, filled, work) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const now = meta().version;
      if (version != null && version !== now) throw Object.assign(new Error('Changed in another tab. The latest data is loaded.'), { status: 409 });
      for (const t of app.tables) db.exec(`DELETE FROM ${t}`);
      work();
      db.prepare('UPDATE meta SET version = ?, filled = ?').run(now + 1, filled);
      db.exec('COMMIT');
      return now + 1;
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  };
  return {
    read: () => { const m = meta(); return { version: m.version, state: m.filled ? app.load(all) : null }; },
    write: (version, state) => change(version, 1, () => app.store(add, state)),
    clear: () => change(null, 0, () => { }),
    close: () => db.close()
  };
}

function body(req) {
  return new Promise((ok, no) => {
    const parts = []; let size = 0;
    req.on('data', c => { size += c.length; if (size <= LIMIT) parts.push(c); });
    req.on('end', () => size > LIMIT ? no(Object.assign(new Error('Too much data'), { status: 413 })) : ok(Buffer.concat(parts).toString()));
    req.on('error', no);
  });
}

function serve(store) {
  return http.createServer(async (req, res) => {
    const json = (status, data) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };
    try {
      /* only this computer may use it, also when another website points its own name here */
      if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return json(403, { error: 'Open the app on localhost' });
      const url = req.url.split('?')[0];
      if (url == '/api/state') {
        if (req.method == 'GET') return json(200, store.read());
        if (req.method == 'DELETE') return json(200, { version: store.clear() });
        if (req.method != 'PUT') return json(405, { error: 'Method not allowed' });
        if (!/^application\/json/.test(req.headers['content-type'] || '')) return json(415, { error: 'Send JSON' });
        let data; const text = await body(req);
        try { data = JSON.parse(text); } catch { return json(400, { error: 'That is not valid JSON' }); }
        if (!Number.isInteger(data?.version) || !data.state || typeof data.state != 'object') return json(400, { error: 'Send a version and a state' });
        return json(200, { version: store.write(data.version, data.state) });
      }
      const file = url == '/' ? 'index.html' : url.slice(1);
      if (!PAGES.includes(file)) return json(404, { error: 'Not found' });
      if (req.method != 'GET' && req.method != 'HEAD') return json(405, { error: 'Method not allowed' });
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'cache-control': 'no-cache' });
      res.end(req.method == 'HEAD' ? undefined : fs.readFileSync(path.join(__dirname, file)));
    } catch (e) {
      if (e.status) return json(e.status, { error: e.message });
      if (e.errcode == 1811) return json(422, { error: e.message });                      // a rule from a trigger in schema.sql
      if ((e.errcode & 255) == 19) return json(422, { error: 'The database refused that change' });   // CHECK, UNIQUE, NOT NULL or FOREIGN KEY
      if (e instanceof TypeError) return json(400, { error: 'The data has the wrong shape' });
      console.error(e); json(500, { error: 'Something went wrong on the server' });
    }
  });
}

if (require.main === module) {
  const file = process.env.DB_FILE || path.join(__dirname, 'data', 'app.db'), port = +process.env.PORT || app.port;
  const server = serve(open(file));
  server.on('error', e => { console.error(e.code == 'EADDRINUSE' ? `Port ${port} is in use. Close the other program, or set another PORT.` : e.message); process.exit(1); });
  server.listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port}\nData is saved in ${file}`));
}
module.exports = { open, serve };
