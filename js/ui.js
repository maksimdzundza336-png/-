import { bindCopy, language, setLanguage, t } from './i18n.js';
import { setupAccount } from './account.js';
import { weather, climates } from './weather.js';
import { $, $$, abs, clamp, max, mod, read, round } from './core.js';
import { cars, colors, calipers, tints, rims, finishes, applyFinish } from './cars.js';
import {
  prefs,
  config,
  persist,
  routes,
  tcModes,
  qualities,
  categories,
  career,
  money,
  earnings,
  buyCar,
  cost,
  upgrade,
} from './career.js';
import { flashBeam } from './traffic.js';
import { audioMix } from './audio.js';
import {
  model,
  activeView,
  formatScore,
  run,
  mode,
  changeModel,
  refreshProfile,
  invalidate,
  resetResolution,
  changeTraffic,
  startRun,
  switchCamera,
  pauseGame,
  resumeGame,
  returnGarage,
} from './main.js';

/* ── UI ── */
const symbols = {
  keyboard:
    '<rect x="1.5" y="5.1" width="21" height="13.8" rx="2"/><path d="M4.75 9h.24m3.29 0h.24m3.29 0h.24m3.29 0h.24m3.29 0h.24M4.75 12h.24m3.29 0h.24m3.29 0h.24m3.29 0h.24m3.29 0h.24M8 15.3h8"/>',
  sound: '<path d="M3 9h4l5-4.5v15L7 15H3zM15.5 8a6 6 0 010 8M18.5 5a10 10 0 010 14"/>',
  mute: '<path d="M3 9h4l5-4.5v15L7 15H3zM16 9l6 6m0-6l-6 6"/>',
  gear: '<circle cx="12" cy="12" r="3.5"/><path d="M9.7 2l-.6 2.3-1.9 1.1-2.3-.6-2.3 4 1.7 1.7v2.9L2.6 15l2.3 4 2.3-.6 1.9 1.1.6 2.4h4.6l.7-2.4 1.9-1.1 2.2.6 2.3-4-1.7-1.6v-2.9l1.7-1.7-2.3-4-2.2.6L15 4.3 14.3 2z"/>',
  engine: '<path d="M5 10V8h3l2-2h6l2 3v2h2l1-2h1v9h-1l-1-2h-2v3h-8l-3-3H5zM2 10v6m3-3H2m7-10h7m-3 0v3"/>',
  rotate: '<path d="M3 11.1C3 8.4 7.1 6.5 12 6.5s9 1.9 9 4.6-3.7 4.6-8.8 4.6H8M10.6 12.8l-3.4 2.9 3.4 3"/>',
  expand: '<path d="M8 3H3v5M16 3h5v5M3 16v5h5m13-5v5h-5"/>',
  shrink: '<path d="M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  go: '<path stroke="none" fill="currentColor" d="M1 4h5.4l5.4 8-5.4 8H1l5.5-8zm9 0h5.4l5.4 8-5.4 8H10l5.5-8z"/>',
  rain: '<path d="M5.2 14.7a4.7 4.7 0 01.6-9.3A6.2 6.2 0 0117 7a4 4 0 011.7 7.7M9 12.8l-1.2 3.1m5.4-3.1L12 15.9m4.9-3.1l-1.3 3.1M7 19l-.4 1m4.3-1l-.6 1m4.3-1l-.5 1"/>',
  moon: '<path d="M20.9 14a9.2 9.2 0 01-11-11A9.3 9.3 0 1020.9 14z"/>',
  sun: '<path d="M7 15a5 5 0 0110 0M2 15h20M5 19h14M12 3v3M4 7l2.1 2M20 7l-2 2"/>',
  storm: '<path d="M6 16a5 5 0 010-10 6 6 0 0111.4 2 4 4 0 01.6 8M13 11l-3.5 5h4.3L11 22"/>',
  traffic:
    '<path d="M3 8l2-4h8l1.5 3M3 14H1V9l2-1h6M4 11h1M9 13l2-4h8l2 4m-12 0h12l1 2v4H8v-4l1-2zm2 6v2m8-2v2m-8-5h1m6 0h1"/>',
  tune: '<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.3"/><circle cx="15" cy="17" r="2.3"/>',
  camera: '<path d="M3 7h4l2-3h6l2 3h4l1 2v9l-1 2H3l-1-2V9z"/><circle cx="12" cy="13" r="4"/>',
  headlight: '<path d="M9.5 4.5a17 17 0 010 15c-5 .2-8-3.1-8-7.5s3-7.6 8-7.5zm5 2h7m-7 3.7h7m-7 3.7h7m-7 3.7h7"/>',
  pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  x: '<path d="M5 5l14 14m0-14L5 19"/>',
  handbrake: '<circle cx="12" cy="12" r="7"/><path d="M4 5a11 11 0 000 14M20 5a11 11 0 010 14M12 8v5m0 2.5v.1"/>',
  brake: '<rect x="2" y="6" width="20" height="12" rx="3"/><path d="M7 10v4m5-4v4m5-4v4"/>',
  pedal: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 6v12m4-12v12"/>',
  rear: '<path d="M4 9h11a6 6 0 010 12h-3M9 4L4 9l5 5"/>',
  shift: '<circle cx="12" cy="12" r="10"/><path d="M8 8v8m4-8v8m4-8v4H8"/>',
  display: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M12 17v3m-5 0h10"/>',
  road: '<path d="M8 3L3 21m13-18l5 18M12 3v3m0 4v4m0 4v3"/>',
};
function icon(name) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true">' + symbols[name] + '</svg>';
}
function paintIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
}
function setIcon(id, key, idx = 0) {
  const i = $(id).querySelectorAll('i[data-icon]')[idx];
  i.dataset.icon = key;
  i.innerHTML = icon(key);
}
const viewing = {
  angle: -0.767,
  target: -0.767,
  height: 1.455,
  yAim: 1.455,
  zoom: 1,
  zAim: 1,
  idle: 0,
  photo: false,
  drag: null,
  moved: false,
};
let overlay = '',
  paintKey = 'paints';
const entered = (k) => /^Enter|NumpadEnter$/.test(k);
function updateAudioButton() {
  setIcon('audioButton', prefs.mute || prefs.volume === 0 ? 'mute' : 'sound');
  $('audioButton').title = t(prefs.mute ? 'Unmute' : 'Mute');
}

const paintOptions = { paints: colors, rims, calipers, tints };
const tabNames = { paintTab: 'paints', rimTab: 'rims', brakeTab: 'calipers', glassTab: 'tints' };
function renderPaint() {
  const options = paintOptions[paintKey],
    index = prefs[paintKey][prefs.car];
  for (const [id, key] of Object.entries(tabNames)) $(id).ariaPressed = key === paintKey;
  $('finish').hidden = paintKey !== 'paints';
  $('finish').textContent = t(finishes[prefs.finishes[prefs.car]]) + ' ›';
  $('swatches').replaceChildren();
  options.forEach(([title, col], id) => {
    const b = document.createElement('button');
    b.className = 'swatch';
    b.style.setProperty('--sw', '#' + col.toString(16).padStart(6, '0'));
    b.title = t(title);
    b.setAttribute('aria-label', t(title));
    b.ariaPressed = id === index;

    b.onclick = () => {
      prefs[paintKey][prefs.car] = id;
      applyFinish(model, config());
      invalidate();
      renderPaint();
      persist();
    };
    b.onpointerenter = () => ($('paintName').textContent = t(title));
    b.onpointerleave = () => ($('paintName').textContent = t(options[index][0]));
    $('swatches').append(b);
  });
  $('paintName').textContent = t(options[index][0]);
}
function showVehicle(instant = false) {
  const c = config(),
    i = c.id;
  $('vehicle').dataset.car = i;
  $('brand').textContent = c.brand;

  const parts = c.name.split(' ');
  const breakAt =
    c.name.length <= 9 ? parts.length : parts[0].length > 5 ? 1 : parts[0].length + parts[1]?.length <= 7 ? 2 : 1;
  $('name').textContent = parts.slice(0, breakAt).join(' ');
  if (breakAt < parts.length) {
    const small = document.createElement('small');
    small.textContent = parts.slice(breakAt).join(' ');
    $('name').append(small);
  }
  $('name').className = c.name.length > 9 ? 'long' : c.name.length >= 6 ? 'mid' : '';
  $('balance').textContent = money(career.cash);
  const owned = career.owned[i];
  const action = owned ? t('Start run') : t('Buy') + ' ' + money(c.price);
  $('drive').querySelector('span').textContent = action;
  $('drive').title = action + ' (Enter)';
  $('drive').classList.toggle('locked', !owned);
  $('engineName').textContent = c.engine.replace(/Naturally Aspirated|Supercharged|Diesel|Dual Motor Electric/g, t);
  $('power').textContent = c.hp;
  $('torque').textContent = c.nm;
  $('driveType').textContent = c.drive;
  $('carNo').textContent = String(i + 1).padStart(2, '0');
  $$('.tile').forEach((el, k) => {
    el.ariaPressed = k === i;
    el.querySelector('small').textContent = career.owned[k] ? '' : money(cars[k].price);
  });
  const tile = $('fleet').children[i];
  if (tile)
    $('fleet').scrollTo({
      left: max(0, tile.offsetLeft - ($('fleet').clientWidth - tile.clientWidth) / 2),
      behavior: instant ? 'instant' : 'smooth',
    });
  renderPaint();
  refreshConditions();
}
function selectCar(i) {
  i = mod(i, cars.length);
  if (i === prefs.car) return;
  prefs.car = i;
  persist();
  changeModel();
  showVehicle();
  invalidate();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    $('vehicle').animate(
      [
        { opacity: 0.25, translate: '-8px 0' },
        { opacity: 1, translate: '0 0' },
      ],
      { duration: 264, easing: 'ease-out' },
    );
  viewing.idle = 0;
}
function refreshConditions() {
  $('routeText').textContent = routes[prefs.map];
  $('weatherText').textContent = t(weather[prefs.weather].short);
  setIcon('setup', weather[prefs.weather].icon);
  $('densityText').textContent = prefs.density + '%';
  $('auto').ariaPressed = prefs.auto;
  $('paddles').hidden = !prefs.manual;
  $('running').classList.toggle('touch', hasTouch());
}
function hasTouch() {
  return (
    prefs.touch === 1 || (prefs.touch === 0 && (navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches))
  );
}
function setPhoto(active) {
  invalidate();
  viewing.photo = active;
  $('garage').classList.toggle('photo', active);
  $('inspect').title = t(active ? 'Exit photo mode (Esc)' : 'Photo mode');
  setIcon('inspect', active ? 'shrink' : 'expand');
  if (!active) {
    viewing.zAim = 1;
    viewing.yAim = 1.455;
  }
}
function configureLanguage(button) {
  button.innerHTML = '<span>EN</span> / <span>UA</span>';
  button.dataset.lang = language();
  button.title = t('Language') + ' · ' + (language() === 'uk' ? 'UA' : 'EN');
  button.onclick = () => {
    setLanguage(language() === 'uk' ? 'en' : 'uk');
    translateUI();
    if (overlay === 'settings') openPanel('settings', true);
  };
}
let applyCopy;
function translateUI() {
  document.documentElement.lang = language();
  applyCopy();
  configureLanguage($('quickLanguage'));
  updateAudioButton();
  showVehicle(true);
}
function setupGarageUI() {
  applyCopy = bindCopy(document.body);
  setupAccount(() => { refreshProfile(); translateUI(); });
  paintIcons();
  for (const c of cars) {
    const tile = document.createElement('button');
    tile.className = 'tile';
    tile.title = c.brand + ' ' + c.name;
    tile.setAttribute('aria-label', tile.title);

    tile.innerHTML =
      '<img alt="" draggable="false" src="./img/cars/' + c.id + '.webp"><span>' + c.short + '</span><small></small>';
    tile.onclick = () => selectCar(c.id);
    $('fleet').append(tile);
  }
  translateUI();

  for (const [id, key] of Object.entries(tabNames))
    $(id).onclick = () => {
      paintKey = key;
      renderPaint();
    };
  $('finish').onclick = () => {
    prefs.finishes[prefs.car] = (prefs.finishes[prefs.car] + 1) % finishes.length;
    applyFinish(model, config());
    renderPaint();
    persist();
    invalidate();
  };
  $('shop').onclick = () => openPanel('shop');
  $('fleet').onwheel = (e) => {
    if (abs(e.deltaY) > abs(e.deltaX)) {
      e.preventDefault();
      $('fleet').scrollLeft += e.deltaY;
    }
  };
  $('prev').onclick = () => selectCar(prefs.car - 1);
  $('next').onclick = () => selectCar(prefs.car + 1);
  $('setup').onclick = () => openPanel('setup');
  $('inspect').onclick = () => setPhoto(!viewing.photo);
  $('settingsButton').onclick = () => openPanel('settings');
  $('keysButton').onclick = () => openPanel('keys');
  $('audioButton').onclick = () => {
    prefs.mute = !prefs.mute;
    if (!prefs.mute && !prefs.volume) prefs.volume = 0.46;
    settingsChanged('mute');
    updateAudioButton();
  };
  updateAudioButton();
  $('drive').onclick = () => startRun();
  $('closePanel').onclick = backPanel;
  $('modal').onclick = (e) => {
    if (e.target === $('modal')) backPanel();
  };
  $('pause').onclick = () => pauseGame();
  $('camButton').onclick = () => switchCamera(activeView + 1);
  $('highBeam').onpointerdown = () => flashBeam();
  $('auto').onclick = () => {
    prefs.auto = !prefs.auto;
    refreshConditions();
    persist();
  };
  const orbit = $('orbit');
  orbit.onpointerdown = (e) => {
    if (viewing.drag) return;
    orbit.setPointerCapture(e.pointerId);
    orbit.classList.add('drag');
    viewing.drag = { x: e.clientX, y: e.clientY, id: e.pointerId, az: viewing.angle, el: viewing.height };
    viewing.idle = 0;
  };
  orbit.onlostpointercapture = (e) => {
    viewing.drag = null;
    orbit.classList.remove('drag');
  };
  orbit.onpointermove = (e) => {
    const a = viewing.drag;
    if (!a || a.id !== e.pointerId) return;
    viewing.target = a.az - ((e.clientX - a.x) / innerWidth) * 5.86;
    viewing.yAim = clamp(a.el + ((e.clientY - a.y) / innerHeight) * 4.3, 0.49, 3.08);
    viewing.moved = true;
    invalidate();
    $('spinHint').style.opacity = '0';
  };
  orbit.onwheel = (e) => {
    viewing.zAim = clamp(viewing.zAim + e.deltaY * 0.00075, viewing.photo ? 0.485 : 0.83, 1.157);
    e.preventDefault();
  };
  orbit.ondblclick = () => {
    Object.assign(viewing, { target: -0.767, yAim: 1.455, zAim: 1, idle: 0 });
    invalidate();
  };
}
const settingLabels = {
  weather: ['Weather', climates, 'rain'],
  map: ['Route', routes, 'road'],
  trafficSpeed: ['Traffic speed', ['Slow', 'Realistic', 'Fast', 'Autobahn'], 'traffic'],
  ai: ['Driver behavior', ['Calm', 'Realistic', 'Chaotic'], 'tune'],
  twoWay: ['Direction', ['One-way', 'Two-way'], 'road'],
  trucks: ['Heavy semi-trucks', null, 'traffic'],
  police: ['Police cruisers', null, 'traffic'],
  manual: ['Transmission', ['Auto', 'Manual paddles'], 'shift'],
  driverSide: ['Driver side', ['Left (LHD)', 'Right (RHD)'], 'camera'],
  brakePower: ['Brake Power', ['LOW', 'MEDIUM', 'BEST'], 'brake'],
  tc: ['Traction control', tcModes, 'road'],
  quality: ['Graphics', qualities, 'display'],
  touch: ['Touch controls', ['Automatic', 'On', 'Off'], 'keyboard'],
  auto: ['Auto throttle', null, 'pedal'],
  mute: ['Mute', null, 'sound'],
  dynamic: ['Adaptive resolution', null, 'display'],
};
const keysHelp = [
  ['Throttle / brake', 'W S|↑ ↓'],
  ['Steer', 'A D|← →'],
  ['Handbrake', 'Space'],
  ['Paddles down / up', 'Q E'],
  ['Cycle camera', 'C'],
  ['Choose view', '1 – 7'],
  ['Rotate camera', 'Drag'],
  ['Look behind', 'Hold V'],
  ['Flash high beams', 'F'],
  ['Hazard lights', 'Z'],
  ['Traction control', 'T'],
  ['Change weather', 'L'],
  ['Mute audio', 'M'],
  ['Pause / resume', 'Esc|P'],
  ['Start / restart', 'Enter'],
];
const panelHistory = [];
function rowHTML(key) {
  const [text, names, iconName] = settingLabels[key];
  const widget = names
    ? `<div class="stepper" data-key="${key}"><button aria-label="${t('Previous')} ${t(text)}" data-step="-1">${icon('left')}</button><button id="set-${key}" data-step="1">${names[Number(prefs[key])]}</button><button aria-label="${t('Next')} ${t(text)}" data-step="1">${icon('right')}</button></div>`
    : `<button data-toggle="${key}" class="toggle" aria-label="${text}" aria-pressed="${prefs[key]}">${prefs[key] ? 'On' : 'Off'}</button>`;
  return `<div class="row"><label><i data-icon="${iconName}"></i>${text}</label>${widget}</div>`;
}
function rangeHTML(k, label) {
  const value = k === 'density' ? prefs[k] : round(prefs[k] * 100);
  return `<div class="row"><label>${label}</label><div class="vol"><input aria-label="${label}" data-range="${k}" type="range" min="0" max="100" value="${value}"><output>${value}%</output></div></div>`;
}
const trafficKeys = ['trafficSpeed', 'ai', 'twoWay', 'trucks', 'police'];
function trafficSettings() {
  return (
    '<h3 class="groupTitle">Traffic settings</h3>' +
    rangeHTML('density', 'Traffic density') +
    trafficKeys.map(rowHTML).join('') +
    '<p class="note">0% clears the road. At 100% expect gridlock. Two-way traffic uses the left lanes for oncoming vehicles.</p>'
  );
}
function settingsChanged(k) {
  if (k === 'driverSide') invalidate();
  if (mode === 'pause' && (k === 'density' || trafficKeys.includes(k))) changeTraffic();

  if (k === 'quality' || k === 'dynamic') {
    resetResolution();
  }
  if (k === 'volume' || k === 'mute') {
    updateAudioButton();
    audioMix.volume();
  }
  refreshConditions();
  persist();
}
function actionBtn(id, label, primary = false) {
  return `<button id="${id}" class="${primary ? 'action' : 'secondary'}">${label}</button>`;
}
function openPanel(id, back = false) {
  if (!back && overlay && overlay !== id) panelHistory.push(overlay);
  overlay = id;
  const labels = {
    setup: 'Session setup',
    shop: 'Shop',
    settings: 'Settings',
    keys: 'Controls',
    pause: 'Paused',
    results: 'Run complete',
  };
  $('panelTitle').textContent = labels[id];
  $('panelOver').textContent =
    id === 'results' ? 'Impact detected' : id === 'pause' ? config().brand + ' ' + config().name : 'VELOX';
  const p = $('panelContent'),
    f = $('panelFooter');
  let body = '',
    feet = actionBtn('doneBtn', 'Done', true);
  $('closePanel').hidden = id === 'results';

  if (id === 'setup') {
    body = ['map', 'weather', 'manual', 'driverSide', 'brakePower', 'tc', 'auto'].map(rowHTML).join('') + trafficSettings();
    body += '<button id="moreSetup" class="menuBtn">Graphics & audio' + icon('right') + '</button>';
  } else if (id === 'shop') {
    const c = config(),
      owned = career.owned[c.id];
    $('panelOver').textContent = c.brand + ' ' + c.short + '  /  ' + money(career.cash);
    $('panelTitle').textContent = owned ? 'Performance shop' : 'Unlock car';
    body =
      '<div class="summary">' +
      c.hp +
      ' ' + t('HP') + ' <span>·</span> ' +
      c.nm +
      ' ' + t('Nm') + ' <span>·</span> ' +
      c.mass +
      ' ' + t('kg') + ' <span>·</span> ' +
      c.drive +
      '</div>';
    if (!owned) {
      body +=
        '<div class="showroom"><img alt="" src="./img/cars/' +
        c.id +
        '.webp"><strong>' +
        c.brand +
        ' ' +
        c.name +
        '</strong></div>';
      const short = c.price - career.cash;
      body +=
        '<p class="note">' +
        (short > 0
          ? t('Earn') + ' ' + money(short) + ' ' + t('more to unlock this car.')
          : t('Balance after purchase') + ' ' + money(-short) + '.') +
        ' ' + t('Earn $1 per 10 points. Your cash is banked at the end of each run and at service stops.') + '</p>';
      feet = actionBtn('doneBtn', 'Back') + actionBtn('buy', t('Buy') + ' ' + money(c.price), true);
    } else {
      body += categories
        .map(([title, desc], i) => {
          if (c.electric && i === 0) [title, desc] = ['Motor controller', 'Power and maximum motor speed'];
          if (c.electric && i === 1) [title, desc] = ['Inverter', 'More torque and peak power'];
          const tier = career.levels[c.id][i],
            price = cost(i);
          return (
            '<div class="upgrade"><div><strong>' +
            title +
            '</strong><small>' +
            desc +
            '</small><div class="pips" aria-label="' + t('Tier') + ' ' +
            tier +
            ' ' + t('of') + ' 5">' +
            Array.from({ length: 5 }, (_, j) => '<i class="' + (j < tier ? 'fitted' : '') + '"></i>').join('') +
            '</div></div><button class="glass" data-upgrade="' +
            i +
            '" ' +
            (!price || price > career.cash ? 'disabled' : '') +
            '>' +
            (price ? money(price) : 'MAX') +
            '</button></div>'
          );
        })
        .join('');
      body +=
        '<p class="note">Each purchase fits one tier to this car. Bank $1 per 10 points at a service stop or when you finish your run.</p>';
    }
  } else if (id === 'settings') {
    body =
      '<div class="row"><label>Language</label><button id="settingsLanguage" class="glass language"></button></div>' +
      ['quality', 'dynamic', 'touch', 'driverSide'].map(rowHTML).join('') +
      rangeHTML('shake', 'Camera shake') +
      rangeHTML('volume', 'Volume') +
      rowHTML('mute');
    if (mode === 'garage') body += '<button id="moreSetup" class="menuBtn">Session setup' + icon('right') + '</button>';
    body += '<button id="showKeys" class="menuBtn">Controls' + icon('right') + '</button>';
  } else if (id === 'keys') {
    body =
      '<div class="controlList">' +
      keysHelp
        .map(
          ([label, text]) =>
            '<div class="controlItem"><span>' +
            label +
            '</span><div>' +
            text
              .split('|')
              .map((s) => '<kbd>' + s + '</kbd>')
              .join(' / ') +
            '</div></div>',
        )
        .join('') +
      '</div>';
    body +=
      '<p class="note">Pass traffic above 100 km/h to score. Get close on either side for a higher multiplier. Flash a driver ahead to ask for space. A scrape breaks your combo. A direct traffic hit above 110 km/h relative speed or 0% integrity ends the run. Exit right and slow below 43 km/h at a fuel bay for repairs and banking, or pull into a parking area to bank and switch views.</p>';
  } else if (id === 'pause' || id === 'results') {
    const result = id === 'results';
    const stats = [
      ['Score', formatScore(run.score)],
      ['Personal best', formatScore(max(read('best', 0), run.score))],
      ['Top speed', round(run.top) + ' ' + t('km/h')],
      ['Distance', (run.dist / 1000).toFixed(2) + ' ' + t('km')],
      ['Best combo', run.maxCombo.toFixed(1) + '×'],
      ['Clean passes', run.passes],
    ];
    body = '<div class="runStats">' + stats.map(([s, v]) => '<div>' + s + '<b>' + v + '</b></div>').join('') + '</div>';
    body +=
      '<div class="summary">' +
      t(result ? 'Banked' : 'Run cash') +
      ' ' +
      money(earnings(run)) +
      ' <span>·</span> ' + t('Balance') + ' ' +
      money(career.cash) +
      '</div>';
    if (!result) body += rowHTML('weather') + rowHTML('driverSide') + rowHTML('brakePower') + trafficSettings();
    if (!result)
      body +=
        '<button class="menuBtn" id="showKeys">Controls' +
        icon('right') +
        '</button><button class="menuBtn" id="moreSetup">Settings' +
        icon('right') +
        '</button><button class="menuBtn" id="again">Restart run' +
        icon('right') +
        '</button>';
    feet =
      actionBtn('backToBay', 'Garage') + actionBtn(result ? 'again' : 'doneBtn', result ? 'Restart' : 'Resume', true);
  }
  p.innerHTML = body;
  f.innerHTML = feet;
  paintIcons(p);
  bindCopy($('dialog'))();
  if ($('settingsLanguage')) configureLanguage($('settingsLanguage'));
  p.scrollTop = 0;
  if ($('buy')) {
    $('buy').disabled = career.cash < config().price;
    $('buy').onclick = () => {
      if (buyCar()) {
        showVehicle(true);
        backPanel();
      }
    };
  }
  for (const el of $$('[data-upgrade]'))
    el.onclick = () => {
      const scroll = p.scrollTop;
      if (upgrade(Number(el.dataset.upgrade))) {
        showVehicle(true);
        openPanel('shop', true);
        p.scrollTop = scroll;
      }
    };
  for (const el of $$('[data-step]'))
    el.onclick = () => {
      const k = el.parentElement.dataset.key,
        values = settingLabels[k][1];
      const next = mod(Number(prefs[k]) + Number(el.dataset.step), values.length);
      prefs[k] = k === 'twoWay' ? Boolean(next) : next;
      $('set-' + k).textContent = t(values[Number(prefs[k])]);
      settingsChanged(k);
    };
  for (const el of $$('[data-toggle]'))
    el.onclick = () => {
      const k = el.dataset.toggle;
      prefs[k] = !prefs[k];
      el.ariaPressed = prefs[k];
      el.textContent = t(prefs[k] ? 'On' : 'Off');
      settingsChanged(k);
    };
  for (const el of $$('[data-range]'))
    el.oninput = () => {
      let k = el.dataset.range;
      prefs[k] = k === 'density' ? Number(el.value) : el.value / 100;
      el.nextElementSibling.value = el.value + '%';
      settingsChanged(k);
    };
  if ($('doneBtn')) $('doneBtn').onclick = backPanel;
  if ($('again')) $('again').onclick = () => startRun(true);
  if ($('backToBay')) $('backToBay').onclick = returnGarage;
  if ($('showKeys')) $('showKeys').onclick = () => openPanel('keys');
  if ($('moreSetup'))
    $('moreSetup').onclick = () => {
      const k = id === 'settings' ? 'setup' : 'settings';
      if (panelHistory[panelHistory.length - 1] === k) backPanel();
      else openPanel(k);
    };
  $('modal').hidden = false;
  setInert();
  document.activeElement?.blur();
}
function setInert() {
  $('garage').inert = !!overlay;
  $('running').inert = !!overlay;
}
function hidePanels() {
  panelHistory.length = 0;
  overlay = '';
  $('modal').hidden = true;
  setInert();
}
function backPanel() {
  if (overlay === 'results') return;
  if (panelHistory.length) {
    openPanel(panelHistory.pop(), true);
    return;
  }
  const paused = mode === 'pause';
  hidePanels();
  if (paused) resumeGame();
}

export {
  viewing,
  overlay,
  entered,
  showVehicle,
  selectCar,
  refreshConditions,
  hasTouch,
  setPhoto,
  setupGarageUI,
  settingsChanged,
  openPanel,
  hidePanels,
  backPanel,
};
