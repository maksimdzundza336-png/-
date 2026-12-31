import { read, save } from './core.js';

// English source strings double as keys and as the fallback locale.
const uk = {
  'Unable to load the 3D scene. Check WebGL2 support and hardware acceleration.':'Не вдалося завантажити сцену. Перевірте підтримку WebGL2 й апаратне прискорення.',
  RPM:'ОБ/ХВ', BAR:'БАР', OIL:'ОЛИВА', 'Naturally Aspirated':'Атмосферний',Supercharged:'Компресорний', Diesel:'Дизель', 'Dual Motor Electric':'Два електродвигуни',
  'Signal Red':'Сигнальний червоний', 'Fern Green':'Зелена папороть',
  Previous:'Назад',Next:'Далі',Tier:'Рівень',of:'з',kg:'кг',Earn:'Заробіть', 'more to unlock this car.':'ще, щоб відкрити авто.', 'Balance after purchase':'Залишок після купівлі',
  'Earn $1 per 10 points. Your cash is banked at the end of each run and at service stops.':'Кожні 10 очок дають $1. Гроші зараховуються наприкінці заїзду й на зупинках.',
  'Opening garage':'Відкриваємо гараж','Lighting Tokyo Bay':'Освітлюємо Токійську затоку','Restoring your run':'Відновлюємо заїзд',
  'Joining the expressway':'Виїжджаємо на трасу', Building:'Створюємо', 'Run restored':'Заїзд відновлено',
  'Interactive 3D vehicle and expressway':'Автомобіль і траса у 3D','Rotate the car':'Обертати авто',
  'Drag to rotate':'Тягніть для обертання','Drag to rotate • Scroll to zoom':'Тягніть для обертання • Коліщатко для масштабу',
  Shop:'Магазин', Controls:'Керування', Settings:'Налаштування', Mute:'Вимкнути звук', Unmute:'Увімкнути звук', Sound:'Звук',
  Power:'Потужність', Torque:'Момент', Drivetrain:'Привід', HP:'к.с.', Nm:'Н·м', Paint:'Колір', Rims:'Диски', Calipers:'Супорти', Tint:'Тонування',
  'Cycle paint finish':'Змінити покриття','Photo mode':'Фоторежим','Exit photo mode (Esc)':'Вийти з фоторежиму (Esc)',
  'Vehicle select':'Вибір авто','Previous car':'Попереднє авто','Next car':'Наступне авто','Session setup':'Параметри заїзду',
  'Start run':'Старт', Buy:'Купити', Back:'Назад', Done:'Готово', Close:'Закрити', Garage:'Гараж',
  Metallic:'Металік', Satin:'Сатин', Pearl:'Перламутр', Gloss:'Глянець',
  'Mineral Graphite':'Мінеральний графіт','Midnight Sapphire':'Нічний сапфір','Fjord Green':'Зелений фіорд',
  'Carbon Black':'Вугільний','Chalk White':'Крейдяний','Glacier Silver':'Льодяне срібло','Solar Orange':'Сонячний помаранчевий',
  'Strait Blue':'Синя протока','Polar White':'Полярний білий','Quarry Grey':'Кам’яний сірий',Aventurine:'Авантюрин',
  'Nitro Yellow':'Нітро-жовтий','Plum Mist':'Сливовий','Satin Bronze':'Матова бронза','Jet Black':'Смоляний',
  'Brushed Silver':'Матове срібло',Graphite:'Графіт','Polished Titanium':'Полірований титан','Racing Red':'Гоночний червоний',
  'Ceramic Gold':'Золота кераміка',Ultramarine:'Ультрамарин','Acid Green':'Кислотний зелений',Anthracite:'Антрацит',
  Factory:'Заводське',Clear:'Прозоре',Smoke:'Димчасте',Privacy:'Темне',
  'Performance shop':'Тюнінг','Unlock car':'Розблокувати авто','Engine / ECU':'Двигун / ЕБУ',
  'Power, top speed and exhaust crackle':'Потужність, максимальна швидкість і звук вихлопу',
  'Turbo / induction':'Турбіна / впуск','Midrange torque and faster spool':'Більше тяги на середніх обертах і швидший наддув',
  'Tires & suspension':'Шини й підвіска','Sharper turn-in and wet grip':'Краща керованість і зчеплення в дощ',
  Brakes:'Гальма','Stopping force and rotor cooling':'Сила гальмування й охолодження дисків',
  'Chassis & aero':'Шасі й аеродинаміка','Less weight, more impact resistance':'Менша вага й більша міцність',
  'Motor controller':'Контролер двигуна','Power and maximum motor speed':'Потужність і граничні оберти',
  Inverter:'Інвертор','More torque and peak power':'Більше тяги та пікової потужності', MAX:'МАКС',
  'Each purchase fits one tier to this car. Bank $1 per 10 points at a service stop or when you finish your run.':
    'Кожна покупка додає один рівень цьому авто. Отримуйте $1 за 10 очок на зупинці або наприкінці заїзду.',
  'Graphics & audio':'Графіка й звук',Graphics:'Графіка',Ultra:'Ультра',High:'Висока',Medium:'Середня',Low:'Низька',
  'Adaptive resolution':'Адаптивна роздільність','Touch controls':'Сенсорне керування',Automatic:'Автоматично',On:'Увімк.',Off:'Вимк.',
  'Camera shake':'Тремтіння камери',Volume:'Гучність',Weather:'Погода',Route:'Маршрут',
  'Wet Night (RainFX)':'Нічний дощ (RainFX)','Wet Night':'Нічний дощ','Dry Midnight':'Суха опівніч',Midnight:'Опівніч',
  'Heavy Thunderstorm':'Сильна гроза',Storm:'Гроза','Dense Night Fog':'Густий нічний туман',Fog:'Туман',
  'Golden Sunset':'Золотий захід',Sunset:'Захід сонця','Dusk Twilight':'Вечірні сутінки',Twilight:'Сутінки','Clear Sunny Day':'Сонячний день',Day:'День',
  'Traffic settings':'Трафік','Traffic density':'Щільність руху','Traffic speed':'Швидкість руху',Slow:'Повільно',Realistic:'Реалістично',
  Fast:'Швидко',Autobahn:'Автобан','Driver behavior':'Стиль водіння',Calm:'Спокійно',Chaotic:'Хаотично',Direction:'Напрямок',
  'One-way':'Односторонній','Two-way':'Двосторонній','Heavy semi-trucks':'Вантажівки','Police cruisers':'Поліція',
  '0% clears the road. At 100% expect gridlock. Two-way traffic uses the left lanes for oncoming vehicles.':
    '0% — порожня траса, 100% — затори. За двостороннього руху ліві смуги зустрічні.',
  Transmission:'Коробка передач',Auto:'Автомат','Manual paddles':'Пелюстки','Driver side':'Кермо','Left (LHD)':'Ліворуч','Right (RHD)':'Праворуч',
  'Brake Power':'Сила гальм',LOW:'Низька',MEDIUM:'Середня',BEST:'Найвища','Traction control':'Антипробуксовка',
  'TC On':'TC увімк.','TC Sport':'TC спорт','TC Off':'TC вимк.','Auto throttle':'Автогаз','Auto gas':'Автогаз',
  'Throttle / brake':'Газ / гальма',Steer:'Кермо',Handbrake:'Ручне гальмо',Space:'Пробіл','Paddles down / up':'Передача вниз / вгору',
  'Cycle camera':'Змінити камеру','Choose view':'Вибрати камеру','Look behind':'Погляд назад','Hold V':'Утримуйте V',
  'Rotate camera':'Обертати камеру',Drag:'Потягніть по екрану',
  'Flash high beams':'Блимнути дальнім','Hazard lights':'Аварійка','Change weather':'Змінити погоду','Mute audio':'Вимкнути звук',
  'Pause / resume':'Пауза / далі','Start / restart':'Старт / перезапуск',
  'Pass traffic above 100 km/h to score. Get close on either side for a higher multiplier. Flash a driver ahead to ask for space. A scrape breaks your combo. A direct traffic hit above 110 km/h relative speed or 0% integrity ends the run. Exit right and slow below 43 km/h at a fuel bay for repairs and banking, or pull into a parking area to bank and switch views.':
    'Обганяйте на швидкості понад 100 км/год, щоб набирати очки. Ближчі обгони підвищують множник. Блимніть дальнім, щоб попросити дорогу. Дотик обриває комбо. Пряме зіткнення на відносній швидкості понад 110 км/год або 0% міцності завершують заїзд. Зверніть праворуч і сповільніться до менш ніж 43 км/год на АЗС для ремонту й зарахування грошей. На стоянці можна зарахувати гроші й змінити огляд.',
  Pause:'Пауза',Paused:'Пауза','Run complete':'Заїзд завершено','Impact detected':'Зіткнення',Score:'Очки','Personal best':'Рекорд',
  'Top speed':'Макс. швидкість',Distance:'Відстань','Best combo':'Найкраще комбо','Clean passes':'Чисті обгони',
  Banked:'Зараховано',Balance:'Баланс','Run cash':'Дохід','Restart run':'Почати заново',Restart:'Заново',Resume:'Далі',
  Integrity:'Міцність',Trip:'Пробіг','Speed factor':'Швидкість',Slipstream:'Сліпстрим','WRONG WAY ×3':'ЗУСТРІЧНА ×3',
  'Steer left':'Ліворуч','Steer right':'Праворуч',Brake:'Гальмо',Throttle:'Газ',Downshift:'Нижча передача',Upshift:'Вища передача',
  'Switch camera':'Змінити камеру','High beams':'Дальнє світло','Chase Close':'Ззаду зблизька','Chase Far':'Ззаду здалеку',
  'Cockpit POV':'Салон','Hood Cam':'Капот','Bumper Cam':'Бампер','Fender / Wheel Cam':'Крило / колесо','Front / Reverse':'Спереду',
  'Wrong way ×3':'Зустрічна ×3','Threaded the needle!':'Між двома авто!','Close shave':'Впритул','Near miss':'На межі',
  'Clean pass':'Чистий обгін',Impact:'Зіткнення',Sideswipe:'Бічний удар',Guardrail:'Відбійник',
  'Hazards on':'Аварійку ввімкнено','Hazards off':'Аварійку вимкнено','Automatic transmission':'Автоматична коробка',
  'Sound off':'Звук вимкнено','Sound on':'Звук увімкнено','Slow below 43 km/h to bank':'Сповільніться до менш ніж 43 км/год',
  'Fuel • repair & bank':'АЗС • ремонт і виплата','Parking • bank cash':'Стоянка • виплата','Below 43 km/h':'Менше 43 км/год',
  'REPAIRED & CASH BANKED!':'АВТО ВІДРЕМОНТОВАНО, ГРОШІ ЗАРАХОВАНО!','Cash banked  ·  C to switch camera':'Гроші зараховано · C — камера',
  'km/h':'км/год',km:'км','KM/H':'КМ/ГОД',POWER:'ПОТУЖ.',BOOST:'НАДДУВ',LOAD:'НАВАНТ.',BEAM:'ДАЛЬНЄ',REGEN:'РЕКУП.', 'DUAL MOTOR':'ДВА МОТОРИ',
  Language:'Мова',Account:'Акаунт',Username:'Ім’я користувача',Password:'Пароль','Sign Up':'Реєстрація','Log In':'Увійти','Log Out':'Вийти',
  'Sync Now':'Синхронізувати','Cloud Synced':'Синхронізовано','Sync pending':'Очікує синхронізації','Total distance':'Загальний пробіг',
  'Use 3–20 letters A–Z, digits or underscores.':'Введіть 3–20 латинських літер, цифр або знаків підкреслення.',
  'Password must be at least 6 characters.':'Пароль має містити щонайменше 6 символів.',
  'This username is already taken. Use Log In instead.':'Цей нікнейм уже зайнятий. Натисніть «Увійти».','Incorrect username or password.':'Неправильне ім’я або пароль.',
  'No internet connection. Try again.':'Немає з’єднання з інтернетом. Спробуйте ще раз.',
  'Email confirmation must be disabled for username accounts.':'Для входу за іменем вимкніть підтвердження пошти в Supabase.',
  'Too many attempts. Try again later.':'Забагато спроб. Повторіть пізніше.',
  'Log in again to sync.':'Увійдіть знову для синхронізації.',
};
let locale = read('language', 'en') === 'uk' ? 'uk' : 'en';
export const language = () => locale;
export const t = key => locale === 'uk' && Object.hasOwn(uk, key) ? uk[key] : key;
export function setLanguage(value) {
  locale = value === 'uk' ? 'uk' : 'en';
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
  save('language', locale);
}

// Capture the English copy once for static markup, or once per new panel.
export function bindCopy(root) {
  const bindings = [];
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const node = nodes.currentNode, key = node.data.trim();
    if (Object.hasOwn(uk, key)) bindings.push(() => { node.data = t(key); });
  }
  for (const el of root.querySelectorAll('[title],[aria-label]')) {
    for (const attr of ['title','aria-label']) {
      const key = el.getAttribute(attr);
      if (key) bindings.push(() => el.setAttribute(attr, key.replace(/^(.*?)( \(\w+\))?$/, (_, label, hotkey) => t(label) + (hotkey || ''))));
    }
  }
  return () => bindings.forEach(apply => apply());
}
