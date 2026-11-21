import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { neonDb, connectNeon } from '../functions/neon.mjs';
import { application } from '../functions/routes.mjs';

function fixture(failAt = []) {
  const calls = [], releases = [];
  const errors = new Map(failAt.map(sql => [sql, new Error(sql)]));
  const client = {
    async query(sql, params) {
      calls.push([sql, params]);
      if (errors.has(sql)) throw errors.get(sql);
      return { rows: [{ owner: 'owner' }] };
    },
    release(error) { releases.push(error); },
  };
  const pool = {
    async query(sql, params) {
      calls.push(['pool', sql, params]);
      return { rows: [{ owner: 'owner' }] };
    },
    async connect() { return client; },
  };
  return { db: neonDb(pool), calls, releases, errors };
}

const lock = 'SELECT owner FROM app.sessions WHERE owner = $1 FOR UPDATE';
const select = 'SELECT "owner" FROM app."sessions" WHERE "owner" = $1';

test('standalone queries unwrap rows and preserve parameters', async () => {
  const { db, calls } = fixture();
  const owner = "owner'; DROP TABLE app.sessions; --";
  assert.deepEqual(await db.from('sessions').select('owner').eq('owner', owner), { data: [{ owner: 'owner' }] });
  assert.deepEqual(calls, [['pool', select, [owner]]]);
});

test('transaction locks, reads and commits on the same client before release', async () => {
  const { db, calls, releases } = fixture();
  const result = await db.transaction('owner', tx => tx.from('sessions').select('owner').eq('owner', 'owner'));
  assert.deepEqual(result, { data: [{ owner: 'owner' }] });
  assert.deepEqual(calls, [['BEGIN', undefined], [lock, ['owner']], [select, ['owner']], ['COMMIT', undefined]]);
  assert.deepEqual(releases, [undefined]);
});

for (const failAt of [['BEGIN'], [lock], [select], ['COMMIT'], [select, 'ROLLBACK']]) {
  test(`transaction failure at ${failAt.join(' and ')} rolls back and destroys the client`, async () => {
    const { db, calls, releases, errors } = fixture(failAt);
    await assert.rejects(db.transaction('owner', tx => tx.from('sessions').select('owner').eq('owner', 'owner')),
      error => error === errors.get(failAt[0]));
    assert.equal(calls.at(-1)[0], 'ROLLBACK');
    assert.deepEqual(releases, [errors.get(failAt[0])]);
    if (failAt[0] !== 'COMMIT') assert.ok(!calls.some(([sql]) => sql === 'COMMIT'));
  });
}

test('connection acquisition failure never executes a transaction', async () => {
  const error = new Error('unavailable');
  const db = neonDb({ async connect() { throw error; } });
  await assert.rejects(db.transaction('owner', () => assert.fail('must not run')), actual => actual === error);
});

test('request-local pool can close without opening a connection', async () => {
  const connection = connectNeon('postgresql://fixture:fixture@fixture.invalid/neondb?sslmode=verify-full');
  await connection.close();
});

test('API session, recommendation and feedback use the adapter; failed writes roll back', async () => {
  const pg = new PGlite();
  try {
    await pg.exec('CREATE SCHEMA app');
    await pg.exec(await readFile(new URL('../schema.sql', import.meta.url), 'utf8'));
    const migrations = new URL('../migrations/', import.meta.url);
    for (const name of (await readdir(migrations)).filter(name => name.endsWith('.sql')).sort()) {
      await pg.exec(await readFile(new URL(name, migrations), 'utf8'));
    }
    const releases = [];
    const pool = {
      query: (sql, params) => pg.query(sql, params),
      async connect() {
        return { query: (sql, params) => pg.query(sql, params), release: error => releases.push(error) };
      },
    };
    const db = neonDb(pool);
    class BackendError extends Error {
      constructor(code, status) { super(code); this.code = code; this.status = status; }
    }
    const handle = application({ db, BackendError, env: { get() {} } });
    let token;
    const call = async (method, path, body) => {
      const request = new Request(`http://localhost/functions/v1/app${path}`, {
        method,
        headers: { ...(token ? { 'x-whynot-session': token } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const response = await handle({ request, requestId: crypto.randomUUID() });
      return { status: response.status, data: await response.json() };
    };
    const session = await call('POST', '/api/session');
    assert.equal(session.status, 200);
    token = session.data.token;
    const card = await call('POST', '/api/recommendations', { budget: 3, energy: 'low', scene: 'desk' });
    assert.equal(card.status, 201);
    assert.ok(card.data.minutes <= 3 && card.data.first_step);
    for (let i = 0; i < 2; i++) {
      const feedback = await call('POST', `/api/recommendations/${card.data.id}/feedback`, { kind: 'completed' });
      assert.equal(feedback.status, 200);
      assert.equal(feedback.data.completed, true);
    }
    const failure = new Error('rollback');
    await assert.rejects(db.transaction('owner', async tx => {
      await tx.from('sessions').insert({ owner: 'rollback-owner' }).select('owner');
      throw failure;
    }), error => error === failure);
    assert.deepEqual((await pg.query('SELECT owner FROM app.sessions WHERE owner = $1', ['rollback-owner'])).rows, []);
    assert.equal(releases.at(-1), failure);
    assert.deepEqual(releases, [undefined, failure]);
  } finally {
    await pg.close();
  }
});
