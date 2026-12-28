import test from 'node:test';
import assert from 'node:assert/strict';
import { setupAccount } from '../js/account.js';
import { career, restoreProgress } from '../js/career.js';
import { read, save } from '../js/core.js';

const session = { user: { id: 'player' } };
const success = { data: { ...session, session } };

function account(db) {
  const storage = new Map(), elements = {};
  globalThis.localStorage = { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) };
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), {
    documentElement: {},
    getElementById: id => elements[id] ??= {
      setAttribute() {}, reset() {}, querySelectorAll: () => [], classList: { toggle() {} },
    },
  });
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  restoreProgress({}, { cash: 4200 });
  db.auth.getSession = async () => ({ data: { session: null } });
  setupAccount(() => {}, async () => db);
  document.getElementById('username').value = '  RaCer_1  ';
  document.getElementById('password').value = 'password';
  return { elements, submit: () => elements.credentials.onsubmit({ preventDefault() {} }) };
}

test('duplicate registration stops at the RPC or at Auth without creating a local account', async () => {
  const calls = [];
  const db = {
    rpc: async (name, args) => { calls.push([name, args]); return { data: true }; },
    auth: { signUp: async () => { calls.push('signup'); return success; } },
  };
  const { elements, submit } = account(db);
  elements.signup.onclick();
  const taken = 'This username is already taken. Use Log In instead.';
  await submit();
  assert.deepEqual(calls, [['username_exists', { p_username: 'racer_1' }]]);
  assert.equal(elements.cloudStatus.textContent, taken);
  db.rpc = async () => ({ data: false });
  for (const result of [{ error: { message: 'User already registered' } }, { data: { user: { identities: [] } } }]) {
    db.auth.signUp = async () => result;
    await submit();
    assert.equal(elements.cloudStatus.textContent, taken);
    assert.equal(read('owner', null), null);
  }
});

test('login restores the server save over stale local progress and only seeds missing rows', async () => {
  const writes = [];
  let row = { save_data: { career: { cash: 76543 }, settings: {} } };
  const table = {
    select: () => table,
    eq: (key, id) => { assert.deepEqual([key, id], ['user_id', 'player']); return table; },
    maybeSingle: async () => ({ data: row }),
    upsert: async (body, options) => { writes.push([body, options]); return {}; },
  };
  const db = {
    auth: {
      signInWithPassword: async ({ email }) => { assert.equal(email, 'racer_1@nohesi.app'); return success; },
      signOut: async () => ({}),
    },
    from: () => table,
  };
  const { elements, submit } = account(db);
  save('unsynced.player', { career: { cash: 1 }, settings: {} });
  await submit();
  assert.equal(career.cash, 76543);
  assert.equal(read('career.v2').cash, 76543);
  assert.equal(writes.length, 0);
  await elements.logout.onclick();
  row = null;
  await submit();
  assert.equal(writes.length, 1);
  const [[body, options]] = writes;
  assert.deepEqual(options, { onConflict: 'user_id' });
  assert.equal(body.user_id, 'player');
  assert.equal(body.username, 'racer_1');
  assert.equal(body.save_data.career.cash, 4200);
  assert.equal(new Date(body.updated_at).toISOString(), body.updated_at);
});

test('failed cloud reads never seed a row and failed writes leave the guest intact', async t => {
  const errors = t.mock.method(console, 'error', () => {});
  const denied = { error: { message: 'Permission denied' } };
  let writes = 0;
  const table = {
    select: () => table, eq: () => table,
    maybeSingle: async () => denied,
    upsert: async () => { writes++; return denied; },
  };
  const { elements, submit } = account({
    auth: { signInWithPassword: async () => success, signUp: async () => success },
    rpc: async () => ({ data: false }),
    from: () => table,
  });
  await submit();
  assert.equal(writes, 0);
  assert.equal(read('owner', null), null);
  elements.signup.onclick();
  await submit();
  assert.equal(writes, 1);
  assert.equal(read('owner', null), null);
  assert.equal(career.cash, 4200);
  assert.equal(elements.cloudStatus.textContent, 'Permission denied');
  assert.equal(errors.mock.callCount(), 2);
});
