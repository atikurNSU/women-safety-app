const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { open, serve } = require('../server.js');
const sample = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'sample.json'), 'utf8')), plain = v => JSON.parse(JSON.stringify(v));

test('data comes back the same after the database is closed and opened', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'app-')), file = path.join(dir, 'a.db');
  let db = open(file);
  assert.equal(db.read().state, null);
  db.write(0, sample()); db.close(); db = open(file);
  assert.deepEqual(plain(db.read()), { version: 1, state: sample() });
  db.clear(); assert.equal(db.read().state, null);
  db.close(); fs.rmSync(dir, { recursive: true });
});

test('the database refuses the same contact twice and keeps what it had', () => {
  const db = open(':memory:'), s = sample();
  db.write(0, sample());
  s.people.push({ ...s.people[0] });
  assert.throws(() => db.write(1, s));
  assert.deepEqual(plain(db.read()), { version: 1, state: sample() });
});

test('the server', async t => {
  const server = serve(open(':memory:'));
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  t.after(() => server.close());
  const at = `http://127.0.0.1:${server.address().port}`, put = (body, type = 'application/json') => fetch(at + '/api/state', { method: 'PUT', headers: { 'content-type': type }, body });
  assert.equal((await fetch(at)).status, 200);
  for (const f of ['/server.js', '/db.js', '/data/app.db', '/../package.json']) assert.equal((await fetch(at + f)).status, 404);
  assert.equal((await put(JSON.stringify({ version: 0, state: sample() }))).status, 200);
  assert.equal((await put(JSON.stringify({ version: 0, state: sample() }))).status, 409, 'an old version is refused');
  assert.equal((await put('{')).status, 400);
  assert.ok([400, 422].includes((await put(JSON.stringify({ version: 1, state: {} }))).status), 'an incomplete state is refused');
  assert.equal((await put('{}', 'text/plain')).status, 415);
  assert.deepEqual((await (await fetch(at + '/api/state')).json()).state, sample());
});
