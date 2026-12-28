import { $, read, save } from './core.js';
import { career, prefs, persist, restoreProgress } from './career.js';
import { language, setLanguage, t } from './i18n.js';

const url = 'https://navbglsotxkcmfszhbst.supabase.co';
const key = 'sb_publishable_k6SK7g4NiTOTs4M5z9uGmg_vJ02a2gf';
const authSuffix = '@nohesi.app';
const taken = 'This username is already taken. Use Log In instead.';
const normalize = username => username.trim().toLowerCase();
const expired = 'Log in again to sync.';
const offline = 'No internet connection. Try again.';
let loading;

// Keep the game usable even when the CDN is unreachable.
async function supabase() {
  if (!navigator.onLine) throw new Error(offline);
  loading ??= import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')
    .then(({ createClient }) => createClient(url, key, { auth: { detectSessionInUrl: false } }))
    .catch(error => {
      loading = null;
      throw error;
    });
  return loading;
}

const snapshot = () => ({ settings: prefs, career, best: read('best', 0), language: language() });

function message(error) {
  if (error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message)) return 'Incorrect username or password.';
  if (['user_already_exists', 'email_exists', '23505'].includes(error.code) || /already registered/i.test(error.message)) return taken;
  if (error.status === 429) return 'Too many attempts. Try again later.';
  if (error.code === 'email_not_confirmed') return 'Email confirmation must be disabled for username accounts.';
  if (error.status === 401 || error.code === 'PGRST301') return expired;
  if (!navigator.onLine || /fetch|network|internet|load failed/i.test(error.message)) return offline;
  return error.message || String(error);
}

async function upsert(db, { id, username }) {
  const { error } = await db.from('player_saves').upsert({
    user_id: id, username: normalize(username), save_data: snapshot(), updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) throw error;
}

export function setupAccount(refresh, connect = supabase) {
  const dialog = $('accountDialog'), form = $('credentials');
  let owner = read('owner', null), dirty = read('pending', false), timer, writing, revision = 0;
  let busy = false, reauth = false, signup = false, problem = '';

  function failed(error) {
    const hint = message(error);
    if (hint === taken || error.code === 'invalid_credentials') {
      problem = hint;
      return;
    }
    console.error('Supabase', error);
    if (owner && hint === expired) reauth = true;
    problem = error.message && error.message !== hint ? t(hint) + ' — ' + error.message : hint;
  }

  function render() {
    form.hidden = !!owner && !reauth;
    $('profile').hidden = !owner || reauth;
    $('accountModes').hidden = reauth;
    $('login').setAttribute('aria-pressed', String(!signup));
    $('signup').setAttribute('aria-pressed', String(signup));
    $('password').autocomplete = signup ? 'new-password' : 'current-password';
    $('accountSubmit').textContent = t(signup ? 'Sign Up' : 'Log In');
    $('username').readOnly = reauth;
    if (reauth) $('username').value = owner.username;
    $('profileName').textContent = owner?.username || '';
    $('profileStats').textContent = t('Total distance') + ' · ' + (career.totalMeters / 1000).toFixed(2) + ' ' + t('km');
    const status = !navigator.onLine ? offline : dirty ? 'Sync pending' : 'Cloud Synced';
    $('cloudStatus').textContent = busy ? '…' : t(problem || (reauth ? expired : owner ? status : '')).replaceAll(authSuffix, '');
    $('cloudStatus').classList.toggle('warning', !!problem || reauth || !navigator.onLine);
    for (const b of dialog.querySelectorAll('button')) b.disabled = busy;
  }
  function restore(data) {
    restoreProgress(data.settings, data.career);
    persist();
    save('career.v2', career);
    save('best', data.best || 0);
    save('run', null);
    setLanguage(data.language || language());
    refresh();
  }

  async function checkSession(db) {
    const { data, error } = await db.auth.getSession();
    if (error) throw error;
    if (data.session?.user.id !== owner.id || read('owner', null)?.id !== owner.id) throw new Error(expired);
  }
  async function write() {
    const db = await connect();
    await checkSession(db);
    const version = revision;
    await upsert(db, owner);
    if (revision === version) {
      dirty = false;
      save('pending', false);
    }
    problem = '';
  }
  async function sync() {
    clearTimeout(timer);
    while (writing) await writing;
    if (!owner) return;
    writing = write();
    try { await writing; } finally { writing = null; }
  }
  function autoSync() {
    if (!owner || !dirty || busy || reauth) return;
    sync().catch(failed).finally(render);
  }
  window.addEventListener('progresschange', () => {
    if (!owner || reauth) return;
    revision++;
    dirty = true;
    save('pending', true);
    clearTimeout(timer);
    timer = setTimeout(autoSync, 900);
  });
  window.addEventListener('online', autoSync);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoSync(); });

  async function perform(action) {
    if (busy) return;
    busy = true;
    problem = '';
    render();
    try { await action(); }
    catch (e) { failed(e); }
    finally { busy = false; render(); }
  }

  for (const mode of [$('login'), $('signup')]) {
    mode.onclick = () => {
      signup = mode === $('signup');
      problem = '';
      render();
    };
  }
  form.onsubmit = event => {
    event.preventDefault();
    const username = normalize($('username').value), password = $('password').value;
    if (!/^[a-z0-9_]{3,20}$/.test(username)) problem = 'Use 3–20 letters A–Z, digits or underscores.';
    else if (password.length < 6) problem = 'Password must be at least 6 characters.';
    else return perform(async () => {
      const db = await connect();
      if (signup) {
        const { data: exists, error } = await db.rpc('username_exists', { p_username: username });
        if (error) throw error;
        if (exists === true) throw new Error(taken);
        if (exists !== false) throw new Error('Invalid username_exists response');
      }
      const credentials = { email: username + authSuffix, password };
      const { data, error } = signup ? await db.auth.signUp(credentials) : await db.auth.signInWithPassword(credentials);
      if (error) throw error;
      if (signup && data.user?.identities?.length === 0) throw new Error(taken);
      if (!data.session) throw new Error('Email confirmation must be disabled for username accounts.');
      const id = data.user.id;
      if (reauth && id !== owner.id) throw new Error(expired);

      // A login, including reauthentication, always prefers the server's save.
      const account = { id, username };
      let row = null;
      if (!signup) {
        const result = await db.from('player_saves').select('save_data').eq('user_id', id).maybeSingle();
        if (result.error) throw result.error;
        row = result.data;
        if (row !== null && (!row?.save_data?.career || !row.save_data.settings)) throw new Error('Invalid save');
      }
      if (row === null) await upsert(db, account);
      if (!reauth) save('guest', snapshot());
      if (row) restore(row.save_data);
      owner = account;
      save('owner', owner);
      save('unsynced.' + id, null);
      dirty = reauth = signup = false;
      save('pending', false);
      form.reset();
    });
    render();
  };
  $('syncNow').onclick = () => perform(sync);
  $('logout').onclick = () => perform(async () => {
    clearTimeout(timer);
    while (writing) await writing;
    if (dirty) await sync();
    const db = await connect();
    const { error } = await db.auth.signOut({ scope: 'local' });
    if (error) throw error;
    owner = null;
    save('owner', null);
    restore(read('guest', { settings: {}, career: {} }));
    save('guest', null);
  });
  $('accountButton').onclick = () => {
    render();
    dialog.showModal();
  };
  $('closeAccount').onclick = () => dialog.close();
  dialog.oncancel = e => { if (busy) e.preventDefault(); };
  dialog.onclose = () => { form.reset(); signup = false; problem = ''; };
  // Session discovery must never read or write player_saves or block the form.
  const cached = owner;
  if (navigator.onLine) connect().then(db => db.auth.getSession()).then(({ data, error }) => {
    if (error) throw error;
    if (!cached || owner !== cached || busy || data.session?.user.id === cached.id) return;
    owner = null;
    save('owner', null);
    dirty = false;
    save('pending', false);
    const guest = read('guest', null);
    if (guest && !$('garage').hidden) restore(guest);
    render();
  }).catch(error => {
    if (!busy) { failed(error); render(); }
  });
}
