import { $, read, save } from './core.js';
import { career, prefs, persist, restoreProgress } from './career.js';
import { language, setLanguage, t } from './i18n.js';

const url = 'https://navbglsotxkcmfszhbst.supabase.co';
const key = 'sb_publishable_k6SK7g4NiTOTs4M5z9uGmg_vJ02a2gf';
const expired = 'Log in again to sync.';
const offline = 'No internet connection. Try again.';
let client, loading;

// Guests never need the CDN. A failed download can be retried after reconnecting.
async function supabase() {
  if (!navigator.onLine) throw new Error(offline);
  if (client) return client;
  if (!loading) loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    script.onload = resolve;
    script.onerror = () => { loading = null; reject(new Error(offline)); };
    document.head.append(script);
  });
  await loading;
  return client ??= window.supabase.createClient(url, key, { auth: { detectSessionInUrl: false } });
}

const snapshot = () => ({ settings: prefs, career, best: read('best', 0), language: language() });

function message(error) {
  if (error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message)) return 'Incorrect username or password.';
  if (['user_already_exists', 'email_exists', '23505'].includes(error.code) || /already registered/i.test(error.message)) return 'Username already taken.';
  if (error.status === 429) return 'Too many attempts. Try again later.';
  if (error.code === 'email_not_confirmed') return 'Email confirmation must be disabled for username accounts.';
  if (error.status === 401 || error.code === 'PGRST301') return expired;
  if (!navigator.onLine || /fetch|network|internet|load failed/i.test(error.message)) return offline;
  return 'Cloud unavailable. Try again.';
}

export function setupAccount(refresh) {
  const dialog = $('accountDialog'), form = $('credentials');
  let owner = read('owner', null), dirty = read('pending', false), timer, writing, revision = 0;
  let busy = false, reauth = false, problem = '';

  function failed(error) {
    problem = message(error);
    if (owner && problem === expired) reauth = true;
  }

  function render() {
    form.hidden = !!owner && !reauth;
    $('profile').hidden = !owner || reauth;
    $('signup').hidden = reauth;
    $('username').readOnly = reauth;
    if (reauth) $('username').value = owner.username;
    $('profileName').textContent = owner?.username || '';
    $('profileStats').textContent = t('Total distance') + ' · ' + (career.totalMeters / 1000).toFixed(2) + ' ' + t('km');
    const status = !navigator.onLine ? offline : dirty ? 'Sync pending' : 'Cloud Synced';
    $('cloudStatus').textContent = busy ? '…' : t(problem || (reauth ? expired : owner ? status : ''));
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
    if (data.session?.user.id !== owner.id || read('owner', null)?.id !== owner.id) throw { status: 401 };
  }
  async function write() {
    const db = await supabase();
    await checkSession(db);
    const version = revision;
    const { error } = await db.from('player_saves').upsert({
      user_id: owner.id, username: owner.username, save_data: snapshot(),
    }, { onConflict: 'user_id' });
    if (error) throw error;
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
    if (!owner) return;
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

  form.onsubmit = event => {
    event.preventDefault();
    const username = $('username').value.trim().toLowerCase(), password = $('password').value;
    const signup = event.submitter === $('signup');
    if (!/^[a-z0-9_]{3,20}$/.test(username)) problem = 'Use 3–20 letters A–Z, digits or underscores.';
    else if (password.length < 6) problem = 'Password must be at least 6 characters.';
    else return perform(async () => {
      const db = await supabase();
      const credentials = { email: username + '@nohesi.app', password };
      const { data, error } = signup ? await db.auth.signUp(credentials) : await db.auth.signInWithPassword(credentials);
      if (error) throw error;
      if (signup && data.user?.identities?.length === 0) throw { code: 'user_already_exists' };
      if (!data.session) throw { code: 'email_not_confirmed' };
      const id = data.user.id;
      if (reauth) {
        if (id !== owner.id) throw { status: 401 };
        reauth = false;
        form.reset();
        return sync();
      }
      let row;
      if (!signup) {
        const result = await db.from('player_saves').select('save_data').eq('user_id', id).maybeSingle();
        if (result.error) throw result.error;
        row = result.data;
        if (row && (!row.save_data?.career || !row.save_data.settings)) throw new Error('Invalid save');
      }
      save('guest', snapshot());
      if (row) restore(row.save_data);
      owner = { id, username };
      save('owner', owner);
      dirty = !row;
      save('pending', dirty);
      form.reset();
      if (dirty) await sync();
    });
    render();
  };
  $('syncNow').onclick = () => perform(sync);
  $('logout').onclick = () => perform(async () => {
    clearTimeout(timer);
    while (writing) await writing;
    if (dirty) await sync();
    const db = await supabase();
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
    if (owner && !reauth && navigator.onLine) perform(async () => {
      await checkSession(await supabase());
      if (dirty) await sync();
    });
  };
  $('closeAccount').onclick = () => dialog.close();
  dialog.oncancel = e => { if (busy) e.preventDefault(); };
  dialog.onclose = () => { form.reset(); problem = ''; };
  autoSync();
}
