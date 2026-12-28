import test from 'node:test';
import assert from 'node:assert/strict';
import { career, prefs, config, restoreProgress, recordTrip } from '../js/career.js';
import { language, setLanguage, t } from '../js/i18n.js';

test('restoring a profile replaces tuning and finishes without replacing runtime objects', () => {
  const profile = career, settings = prefs, stock = config().hp;
  restoreProgress({ paints: [3], rims: [1], calipers: [2], tints: [3], finishes: [1], quality: 2 },
    { cash: 1234, owned: [true, true, true], levels: [[2]], totalMeters: 321 });
  assert.equal(profile.cash, 1234);
  assert.ok(profile.owned[2]);
  assert.ok(config().hp > stock);
  assert.deepEqual(['paints', 'rims', 'calipers', 'tints', 'finishes'].map(k => settings[k][0]), [3, 1, 2, 3, 1]);
  assert.equal(settings.quality, 2);
  restoreProgress({ car: -1, weather: 100, quality: 99 }, {});
  assert.equal(config().hp, stock);
  assert.equal(settings.quality, 1);
  assert.equal(settings.weather, 0);
  assert.equal(profile.cash, 3500);
  assert.equal(profile.owned[2], false);
});

test('trip totals count each checkpoint once and survive restoring a save', () => {
  restoreProgress({}, {});
  const run = { id: 'a', dist: 120, top: 160 };
  recordTrip(run);
  restoreProgress(structuredClone(prefs), structuredClone(career));
  recordTrip(run);
  recordTrip({ ...run, dist: 130 });
  recordTrip({ id: 'b', dist: 80, top: 100 });
  assert.equal(career.totalMeters, 210);
  assert.equal(career.fastest, 160);
});

test('language changes preserve original names and localize errors', () => {
  setLanguage('uk');
  assert.equal(language(), 'uk');
  assert.equal(t('Vela 36'), 'Vela 36');
  assert.equal(t('Paint'), 'Колір');
  assert.equal(t('Incorrect username or password.'), 'Неправильне ім’я або пароль.');
  assert.equal(t('This username is already taken. Use Log In instead.'), 'Цей нікнейм уже зайнятий. Натисніть «Увійти».');
  setLanguage('en');
  assert.equal(t('Paint'), 'Paint');
});
