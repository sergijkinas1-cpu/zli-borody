// Адмінпанель Злі Бороди
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = (o) => JSON.parse(JSON.stringify(o));
const plain = (t) => String(t ?? '').replace(/[*~]/g, '').replace(/\s*\n\s*/g, ' ').trim();
const fmtDate = (ts, withYear) => new Date(ts).toLocaleString('uk-UA', { day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}), hour: '2-digit', minute: '2-digit' });
const fmtTime = (ts) => new Date(ts).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });

const ICON = {
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  del: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  dup: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M4 16V5.5A1.5 1.5 0 0 1 5.5 4H16"/></svg>',
};

/* ---------------- API ---------------- */
async function api(path, opts = {}) {
  const r = await fetch(path, { credentials: 'same-origin', ...opts, headers: { ...(opts.body && !(opts.body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) } });
  if (r.status === 401) { showLogin(); throw new Error('Сесія завершилась, увійдіть ще раз'); }
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json() : await r.text();
  if (!r.ok) throw new Error((data && data.error) || 'Помилка ' + r.status);
  return data;
}

/* ---------------- Сповіщення і вікна ---------------- */
function toast(text, err) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = text;
  $('#toasts').append(t);
  setTimeout(() => t.remove(), err ? 5000 : 2600);
}
// Дія вже виконана, кілька секунд її можна повернути
function undoToast(text, onUndo, ms = 7000) {
  const t = document.createElement('div');
  t.className = 'toast undo';
  t.innerHTML = `<span>${esc(text)}</span><button type="button">Повернути</button>`;
  let done = false;
  const end = () => { if (!done) { done = true; t.remove(); } };
  $('button', t).onclick = () => { if (done) return; end(); onUndo(); };
  $('#toasts').append(t);
  setTimeout(end, ms);
}
function modal(html, { wide } = {}) {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="dlg${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.append(m);
  const close = () => { m.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  m.addEventListener('mousedown', (e) => { if (e.target === m) close(); });
  setTimeout(() => { const f = $('input,textarea,button.btn-red', m); if (f) f.focus(); }, 30);
  return { el: m, close };
}
// Просте питання перед видаленням. Так або Ні
function sure(what) {
  return new Promise((res) => {
    const { el, close } = modal(`<h3>Ви впевнені?</h3>${what ? `<p>${esc(what)}</p>` : ''}<div class="dlg-act"><button class="btn btn-line" data-x>Ні</button><button class="btn btn-red" data-ok>Так</button></div>`);
    $('[data-x]', el).onclick = () => { close(); res(false); };
    $('[data-ok]', el).onclick = () => { close(); res(true); };
  });
}
function confirmBox(title, text, okLabel = 'Так', danger) {
  return new Promise((res) => {
    const { el, close } = modal(`<h3>${esc(title)}</h3>${text ? `<p>${text}</p>` : ''}<div class="dlg-act"><button class="btn btn-line" data-x>Скасувати</button><button class="btn btn-red" data-ok>${esc(okLabel)}</button></div>`);
    $('[data-x]', el).onclick = () => { close(); res(false); };
    $('[data-ok]', el).onclick = () => { close(); res(true); };
    void danger;
  });
}
function askFields(title, fields, okLabel = 'Готово') {
  return new Promise((res) => {
    const { el, close } = modal(`<h3>${esc(title)}</h3>${fields.map((f, i) => `<div class="f"><label for="ask${i}">${esc(f.label)}</label><input class="in" id="ask${i}" value="${esc(f.value || '')}" placeholder="${esc(f.placeholder || '')}" ${f.list ? 'list="siteLinks"' : ''}>${f.hint ? `<div class="hint">${f.hint}</div>` : ''}</div>`).join('')}<div class="dlg-act"><button class="btn btn-line" data-x>Скасувати</button><button class="btn btn-red" data-ok>${esc(okLabel)}</button></div>`);
    const done = () => { const v = fields.map((_, i) => $('#ask' + i, el).value.trim()); close(); res(v); };
    $('[data-x]', el).onclick = () => { close(); res(null); };
    $('[data-ok]', el).onclick = done;
    $$('input', el).forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); }));
  });
}

/* ---------------- Стан ---------------- */
const S = {
  user: null, content: null, published: null, draftAt: null,
  section: 'hero', postId: null, device: localStorage.getItem('zb-dev') || (innerWidth <= 760 ? 'mobile' : 'desktop'),
  previewPath: '/', viewVersion: null, saving: false, saveErr: false, open: {},
};
const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
function set(obj, path, v) { const ks = path.split('.'); const last = ks.pop(); const t = ks.reduce((o, k) => o[k], obj); t[last] = v; }

/* ---------------- Схема розділів ---------------- */
const SITE_LINKS = [
  ['#top', 'Початок головної'], ['#advantages', 'Блок «Переваги» на головній'], ['#services', 'Блок «Наші послуги»'], ['#works', 'Блок «Наші роботи»'], ['#team', 'Блок «Команда»'], ['#contacts', 'Блок «Де нас знайти»'], ['#about', 'Блок «Про нас»'],
  ['/', 'Головна сторінка'], ['/about', 'Сторінка «Про нас»'], ['/hodyna-u-krisli', 'Сторінка «Година у кріслі»'], ['/blog', 'Блог'], ['/privacy', 'Політика конфіденційності'], ['/oferta', 'Договір оферти'],
];
const btnFields = (base) => ({ group: 'Кнопка запису', hint: 'Порожні поля беруть текст і посилання з розділу «Контакти і запис»', fields: [
  { t: 'text', k: base + '.btnLabel', label: 'Текст кнопки', max: 24, ph: () => S.content.settings.bookingLabel },
  { t: 'link', k: base + '.btnUrl', label: 'Посилання кнопки', ph: () => S.content.settings.bookingUrl },
] });
const vis = (v) => String(v ?? '').replace(/\[[кКтТ]\]/g, '').replace(/[*~\n]/g, '');
// Перемикач показу блоку. Однаковий для всіх блоків сторінок «Про нас» і послуг
const blockToggle = (base) => ({ t: 'toggle', k: base + '.enabled', label: 'Показувати блок на сторінці', hint: 'Вимкнений блок ховається з сайту, але всі тексти і фото в ньому зберігаються' });
const BR_HINT = 'Enter — новий рядок. [к] — перенос лише на комп\'ютері, [т] — лише на телефоні. Слова можна вільно переносити між рядками';
const HEAD_HINT = 'Enter — новий рядок. [к] — перенос лише на комп\'ютері, [т] — лише на телефоні. Слова можна вільно переносити між рядками. Виділіть слово і натисніть «Червоним», щоб зробити його червоним';

const BASE_SECTIONS = [
  { h: 'Загальне' },
  { id: 'settings', title: 'Контакти і запис', desc: 'Телефон, адреса, соцмережі і кнопка запису. Змінюєте тут, і вони змінюються всюди на сайті', path: '/', anchor: 'hdr', keys: ['settings.brand1', 'settings.brand2', 'settings.phone', 'settings.address', 'settings.mapUrl', 'settings.hours', 'settings.email', 'settings.instagram', 'settings.telegram', 'settings.viber', 'settings.tiktok', 'settings.facebook', 'settings.bookingLabel', 'settings.bookingUrl'], groups: [
    { group: 'Логотип', fields: [{ row: [{ t: 'text', k: 'settings.brand1', label: 'Перше слово', max: 8 }, { t: 'text', k: 'settings.brand2', label: 'Червоне слово', max: 10 }] }] },
    { group: 'Контакти', hint: 'Одне місце для всього сайту. Змінюються в шапці, меню, на головній, у блоці «Де нас знайти» і у футері', fields: [
      { row: [{ t: 'text', k: 'settings.phone', label: 'Телефон', max: 20, hint: 'Наприклад, +380 50 132 27 22' }, { t: 'text', k: 'settings.email', label: 'Пошта', max: 40 }] },
      { row: [{ t: 'text', k: 'settings.address', label: 'Адреса', max: 40, hint: 'Наприклад, м. Львів, вул. Мельника 2' }, { t: 'text', k: 'settings.hours', label: 'Графік роботи', max: 24, hint: 'Наприклад, Пн–Нд 10:00–20:00' }] },
      { t: 'url', k: 'settings.mapUrl', label: 'Посилання на Google Карти', hint: 'Відкривається, коли натискають на адресу або карту' },
    ] },
    { group: 'Соцмережі', hint: 'Можна вписати просто нік, посилання сайт складе сам', fields: [
      { row: [{ t: 'text', k: 'settings.instagram', label: 'Instagram', ph: '@angrybeards.lviv', hint: 'Нік або посилання на сторінку' }, { t: 'text', k: 'settings.telegram', label: 'Telegram', ph: '@angrybeards', hint: 'Псевдонім, наприклад @angrybeards' }] },
      { row: [{ t: 'text', k: 'settings.viber', label: 'Viber', ph: '+380 50 132 27 22', hint: 'Номер телефону, прив\'язаний до Viber' }, { t: 'text', k: 'settings.tiktok', label: 'TikTok', ph: '@angrybeards', hint: 'Нік або посилання' }] },
      { t: 'text', k: 'settings.facebook', label: 'Facebook', ph: 'https://facebook.com/…', hint: 'Посилання на сторінку' },
    ] },
    { group: 'Запис онлайн', fields: [{ t: 'text', k: 'settings.bookingLabel', label: 'Текст кнопки', max: 24 }, { t: 'url', k: 'settings.bookingUrl', label: 'Посилання на сервіс запису' }] },
  ] },
  { id: 'menu', title: 'Меню', desc: 'Пункти навігації в шапці сайту', path: '/', anchor: 'hdr', keys: ['settings.nav'], groups: [
    { fields: [{ t: 'list', k: 'settings.nav', label: 'Пункти меню', max: 8, title: (it) => it.label, add: 'Додати пункт', blank: { label: 'Новий пункт', href: '/' }, fields: [
      { t: 'text', k: 'label', label: 'Назва', max: 14 }, { t: 'link', k: 'href', label: 'Куди веде', hint: 'Оберіть блок або сторінку зі списку чи вставте будь-яке посилання' },
    ] }] },
  ] },
  { h: 'Головна сторінка' },
  { id: 'hero', title: 'Перший екран', desc: 'Відео на фоні, головний заголовок і кнопка', path: '/', anchor: 'top', keys: ['hero'], groups: [
    { fields: [
      { t: 'heading', k: 'hero.title', label: 'Заголовок', max: 24, lines: 2, line: 12, hint: HEAD_HINT },
      { t: 'textarea', k: 'hero.text', label: 'Підзаголовок', max: 110, lines: 2, cls: 'short' },
    ] },
    btnFields('hero'),
    { group: 'Фон', fields: [
      { t: 'video', k: 'hero.video', label: 'Відео на фоні', hint: 'MP4 до 30 МБ, без звуку. Порожнє поле залишить лише фото' },
      { t: 'image', k: 'hero.poster', label: 'Фото на фоні', maxPx: 2560, hint: 'Показується, поки вантажиться відео, і на телефонах в режимі економії' },
    ] },
  ] },
  { id: 'marquee', title: 'Бігуча стрічка', desc: 'Червона стрічка під першим екраном', path: '/', anchor: 'mq', keys: ['marquee'], groups: [
    { group: 'Акція', hint: 'Показується на головній і на сторінці «Про нас». Велике значення і короткий опис поруч повторюються по колу', fields: [
      { row: [{ t: 'text', k: 'marquee.value', label: 'Акція', max: 8, hint: 'Наприклад, −30%' }, { t: 'textarea', k: 'marquee.text', label: 'Опис', max: 40, lines: 2, cls: 'short', hint: 'Enter переносить рядок' }] },
    ] },
    { group: 'Картинка', hint: 'Показується на головній замість акції, коли поля акції порожні', fields: [{ t: 'image', k: 'marquee.image', label: 'Елемент стрічки', hint: 'PNG з прозорим фоном. Картинка повторюється по колу' }] },
  ] },
  { id: 'why', title: 'Переваги', desc: 'Чотири картки складені віялом, а при прокрутці розлітаються в ряд. У ряду чергуються фото і анімація', path: '/', anchor: 'advantages', keys: ['why'], groups: [
    { fields: [{ t: 'heading', k: 'why.title', label: 'Заголовок', max: 44, lines: 2, line: 24, dim: true, hint: 'Виділіть слово і натисніть «Червоним» або «Сірим». Enter переносить рядок' }] },
    { fields: [{ t: 'list', k: 'why.cards', label: 'Картки', fixed: true, title: (it) => plain(it.title), fields: (it, i) => [
      { t: 'heading', k: 'title', label: 'Заголовок картки', max: 44, lines: 2, line: 24, noColor: true, hint: 'Enter переносить рядок' },
      { t: 'textarea', k: 'text', label: 'Текст', max: 120, lines: 1, cls: 'short' },
      ...(i < 2 ? [{ t: 'image', k: 'image', label: 'Фото', hint: 'На сайті фото стає чорно-білим' }] : [{ t: 'note', text: 'У цій картці анімований малюнок, він не змінюється' }]),
    ] }] },
  ] },
  { id: 'services', title: 'Наші послуги', desc: 'Список послуг з цінами. Плашка веде на сторінку послуги, якщо її ввімкнено, або на запис', path: '/', anchor: 'services', keys: ['services'], groups: [
    { fields: [{ t: 'heading', k: 'services.title', label: 'Заголовок', max: 30, lines: 2, line: 18, hint: HEAD_HINT }, { t: 'textarea', k: 'services.lead', label: 'Підзаголовок', max: 110, lines: 2, cls: 'short' }] },
    { fields: [{ t: 'list', k: 'services.items', label: 'Послуги', max: 12, title: (it) => [it.name, it.price].filter(Boolean).join(' · ') || 'Нова послуга', add: 'Додати послугу', blank: { name: 'Нова послуга', price: 'від 500 грн', url: '', page: '' }, fields: [
      { row: [{ t: 'text', k: 'name', label: 'Назва', max: 28 }, { t: 'text', k: 'price', label: 'Ціна', max: 14, hint: 'Наприклад, від 500 грн' }] },
      { t: 'text', k: 'page', label: 'Сторінка цієї послуги', max: 60, hint: 'Адреса сторінки послуги без косої риски, наприклад cholovicha-stryzhka. Плашка веде на неї, лише коли сторінку ввімкнено для показу, інакше на запис' },
      { t: 'link', k: 'url', label: 'Посилання на запис цієї послуги', hint: 'Порожнє поле веде на загальний запис', ph: () => S.content.services.btnUrl || S.content.settings.bookingUrl },
    ] }] },
    btnFields('services'),
  ] },
  { id: 'works', title: 'Наші роботи', desc: 'Карусель з фото стрижок', path: '/', anchor: 'works', keys: ['works'], groups: [
    { fields: [{ t: 'heading', k: 'works.title', label: 'Заголовок', max: 30, lines: 2, line: 18, hint: HEAD_HINT }, { t: 'textarea', k: 'works.lead', label: 'Підзаголовок', max: 110, lines: 2, cls: 'short' }] },
    { fields: [{ t: 'list', k: 'works.items', label: 'Фото робіт', pic: 'image', title: (it, i) => `Фото ${i + 1}`, add: 'Додати фото', blank: { image: '', alt: '' }, fields: [
      { t: 'image', k: 'image', label: 'Фото', ratio: '335/480', px: [335, 480], hint: 'На сайті 335 на 480 пікселів, на телефоні 315 на 480. Фото обріжеться автоматично по центру' },
    ] }] },
    btnFields('works'),
  ] },
  { id: 'team', title: 'Команда', desc: 'Карусель з барберами', path: '/', anchor: 'team', keys: ['team'], groups: [
    { fields: [{ t: 'heading', k: 'team.title', label: 'Заголовок', max: 44, lines: 2, line: 26, hint: HEAD_HINT }, { t: 'textarea', k: 'team.lead', label: 'Підзаголовок', max: 110, lines: 2, cls: 'short' }] },
    { fields: [{ t: 'list', k: 'team.items', label: 'Барбери', min: 5, hint: 'Щонайменше 5 карток. Картка без фото показується на сайті як «Місце для майстра»', pic: 'photo', picEmpty: '/img/marquee-face.webp', title: (it) => (it.photo ? it.name || 'Новий барбер' : 'Місце для майстра'), add: 'Додати барбера', blank: { photo: '', name: '', role: '' }, fields: [
      { t: 'image', k: 'photo', label: 'Фото', ratio: '335/406', px: [335, 406], hint: 'На сайті картка 335 на 490 пікселів, з них фото 335 на 406, а плашка з іменем 335 на 84. Фото обріжеться автоматично. Без фото картка стане «Місцем для майстра»' },
      { row: [{ t: 'text', k: 'name', label: 'Ім\'я', max: 22 }, { t: 'text', k: 'role', label: 'Посада', max: 18 }] },
    ] }] },
  ] },
  { id: 'findUs', title: 'Де нас знайти', desc: 'Світлий блок з картою Львова, адресою і телефоном', path: '/', anchor: 'contacts', keys: ['findUs'], groups: [
    { fields: [{ t: 'heading', k: 'findUs.title', label: 'Заголовок', max: 20, lines: 2, line: 10, hint: HEAD_HINT }, { t: 'textarea', k: 'findUs.text', label: 'Текст унизу зліва', max: 160, lines: 1, cls: 'short' }] },
    { group: 'Плашка з містом і контактами', fields: [
      { t: 'text', k: 'findUs.city', label: 'Червона плашка з містом', max: 10 },
      { t: 'note', text: 'Саму адресу, телефон і посилання на карту змінюйте в розділі «Контакти і запис». Вони одразу оновляться тут і всюди на сайті' },
    ] },
    btnFields('findUs'),
  ] },
  { id: 'about', title: 'Про нас', desc: 'Червоний блок із зернистою текстурою, заголовком, логотипом і великим фото залу', path: '/', anchor: 'about', keys: ['about'], groups: [
    { fields: [{ t: 'text', k: 'about.label', label: 'Дрібний напис угорі', max: 24, hint: 'Повторюється тричі вздовж верхнього краю' }] },
    { group: 'Заголовок', hint: 'Слово між зірочками стоїть на білій плашці, наприклад *Злі Бороди*. Другий рядок виїжджає зліва направо при прокрутці, а після третього стоїть маленьке фото', fields: [
      { t: 'text', k: 'about.line1', label: 'Перший рядок', max: 26 }, { t: 'text', k: 'about.line2', label: 'Другий рядок', max: 18 }, { t: 'text', k: 'about.line3', label: 'Третій рядок', max: 12 },
      { t: 'image', k: 'about.inlineImage', label: 'Маленьке фото в заголовку' },
    ] },
    { group: 'Низ блоку', fields: [{ t: 'text', k: 'about.subtitle', label: 'Підзаголовок', max: 30 }, { t: 'textarea', k: 'about.text', label: 'Текст', max: 300, cls: 'tall', hint: 'Порожній рядок між абзацами починає новий абзац' }] },
    { fields: [{ t: 'image', k: 'about.photo', label: 'Велике фото', hint: 'На сайті фото стає чорно-білим' }] },
  ] },
  { id: 'footer', title: 'Футер', desc: 'Нижній блок з навігацією, контактами, соцмережами і юридичними посиланнями', path: '/', anchor: 'footer', keys: ['footer'], groups: [
    { fields: [{ row: [{ t: 'text', k: 'footer.brand', label: 'Назва зліва', max: 14 }, { t: 'text', k: 'footer.city', label: 'Напис на силуеті карти', max: 8 }] }] },
    { group: 'Навігація', fields: [
      { t: 'list', k: 'footer.nav', label: 'Пункти', max: 8, title: (it) => it.label, add: 'Додати пункт', blank: { label: 'Новий пункт', href: '/' }, fields: [
        { t: 'text', k: 'label', label: 'Назва', max: 16 }, { t: 'link', k: 'href', label: 'Куди веде' },
      ] },
    ] },
    { fields: [{ t: 'note', text: 'Адресу, графік, телефон, пошту і соцмережі у футері змінюйте в розділі «Контакти і запис»' }] },
    { group: 'Нижній рядок', fields: [
      { t: 'text', k: 'footer.copyright', label: 'Копірайт', max: 40 },
      { t: 'list', k: 'footer.links', label: 'Плашки з посиланнями', max: 5, title: (it) => it.label, add: 'Додати плашку', blank: { label: 'Нова плашка', href: '' }, fields: [
        { t: 'text', k: 'label', label: 'Текст', max: 30 }, { t: 'link', k: 'href', label: 'Посилання', hint: 'Порожнє поле залишає просто напис' },
      ] },
    ] },
    btnFields('footer'),
  ] },
  { h: 'Сторінка «Про нас»' },
  { id: 'aboutShow', pro: true, title: 'Показ і пошук', desc: 'Сторінка angrybeards.com.ua/about. Поки показ вимкнено, вона відкривається лише за прямим посиланням і прихована від Google', path: '/about', anchor: 'top', keys: ['aboutPage.enabled', 'aboutPage.seoTitle', 'aboutPage.seoDescription'], groups: [
    { fields: [
      { t: 'toggle', k: 'aboutPage.enabled', label: 'Показувати сторінку на сайті', hint: 'Увімкнено, пункт меню «Про нас» веде на цю сторінку, і вона з\'являється в карті сайту для Google. Вимкнено, сторінка прихована, а «Про нас» веде до блоку на головній' },
      { t: 'text', k: 'aboutPage.seoTitle', label: 'Заголовок для Google', max: 70 },
      { t: 'textarea', k: 'aboutPage.seoDescription', label: 'Опис для Google', max: 170, lines: 2, cls: 'short', hint: 'Порожнє поле візьме початок тексту про нас' },
      { t: 'note', text: 'Блоки «Наші послуги» і «Барбери» на цій сторінці ті самі, що на головній. Змінюйте їх у розділах «Наші послуги» і «Команда», і вони зміняться в обох місцях. Шапка і футер теж спільні' },
    ] },
  ] },
  { id: 'aboutHero', title: 'Перший екран', desc: 'Відео на фоні, заголовок і дві кнопки. Стрічка з акцією налаштовується в розділі «Бігуча стрічка»', path: '/about', anchor: 'top', keys: ['aboutPage.hero'], groups: [
    { fields: [
      { t: 'heading', k: 'aboutPage.hero.title', label: 'Заголовок', max: 30, lines: 2, line: 16, hint: HEAD_HINT },
      { t: 'textarea', k: 'aboutPage.hero.text', label: 'Підзаголовок', max: 110, lines: 2, cls: 'short' },
    ] },
    { group: 'Червона кнопка', hint: 'Порожні поля беруть текст і посилання з розділу «Контакти і запис»', fields: [
      { t: 'text', k: 'aboutPage.hero.btnLabel', label: 'Текст кнопки', max: 24, ph: () => S.content.settings.bookingLabel },
      { t: 'link', k: 'aboutPage.hero.btnUrl', label: 'Посилання кнопки', ph: () => S.content.settings.bookingUrl },
    ] },
    { group: 'Темна кнопка', hint: 'Порожній текст ховає кнопку', fields: [
      { row: [{ t: 'text', k: 'aboutPage.hero.btn2Label', label: 'Текст кнопки', max: 24 }, { t: 'link', k: 'aboutPage.hero.btn2Url', label: 'Куди веде', ph: '/#works' }] },
    ] },
    { group: 'Фон', fields: [
      { t: 'video', k: 'aboutPage.hero.video', label: 'Відео на фоні', hint: 'MP4 до 30 МБ, без звуку. Порожнє поле залишить лише фото' },
      { t: 'image', k: 'aboutPage.hero.poster', label: 'Фото на фоні', maxPx: 2560, hint: 'Показується, поки вантажиться відео' },
    ] },
  ] },
  { id: 'aboutIntro', title: 'Текст про нас', desc: 'Великий текст, який при прокрутці заливається білим слово за словом', path: '/about', anchor: 'intro', keys: ['aboutPage.intro'], groups: [
    { fields: [blockToggle('aboutPage.intro'), { t: 'textarea', k: 'aboutPage.intro.text', label: 'Текст', max: 300, cls: 'tall' }] },
  ] },
  { id: 'aboutFacts', title: 'Факти з відео', desc: 'Відео спершу маленьке, при прокрутці розкривається на весь екран, а цифри рахуються від нуля', path: '/about', anchor: 'facts', keys: ['aboutPage.facts'], groups: [
    { fields: [blockToggle('aboutPage.facts')] },
    { fields: [{ t: 'list', k: 'aboutPage.facts.items', label: 'Факти', max: 4, title: (it) => [it.value, it.label].filter(Boolean).join(' · ') || 'Новий факт', add: 'Додати факт', blank: { value: '100+', label: 'Підпис' }, fields: [
      { row: [{ t: 'text', k: 'value', label: 'Число', max: 8, hint: 'Наприклад, 5+, 80% або 5000+' }, { t: 'text', k: 'label', label: 'Підпис', max: 28 }] },
    ] }] },
    { group: 'Фон', fields: [
      { t: 'video', k: 'aboutPage.facts.video', label: 'Відео', hint: 'MP4 до 30 МБ, без звуку' },
      { t: 'image', k: 'aboutPage.facts.poster', label: 'Фото', maxPx: 2560, hint: 'Показується, поки вантажиться відео' },
    ] },
  ] },
  { id: 'aboutAdv', title: 'Чим ми кращі', desc: 'Пронумеровані рядки. На комп\'ютері за курсором їде нахилене фото, а наведений рядок стає червоним. На телефоні картки з фото', path: '/about', anchor: 'why-us', keys: ['aboutPage.adv'], groups: [
    { fields: [
      blockToggle('aboutPage.adv'),
      { t: 'heading', k: 'aboutPage.adv.title', label: 'Заголовок', max: 50, lines: 3, line: 22, hint: HEAD_HINT },
      { t: 'image', k: 'aboutPage.adv.photo', label: 'Фото', ratio: '347/375', px: [347, 375], hint: 'Спільне фото для всіх рядків. Для окремого рядка можна поставити своє фото нижче' },
      { t: 'toggle', k: 'aboutPage.adv.mobileList', label: 'На телефоні показувати списком', hint: 'Вимкнено, на телефоні переваги йдуть картками з фото, які гортаються стрілками. Увімкнено, повертається попередній вигляд списком' },
    ] },
    { fields: [{ t: 'list', k: 'aboutPage.adv.items', label: 'Переваги', max: 8, title: (it) => it.title || 'Нова перевага', add: 'Додати перевагу', blank: { title: 'Нова перевага', text: '', photo: '' }, fields: [
      { t: 'textarea', k: 'title', label: 'Назва', max: 26, cls: 'short' },
      { t: 'textarea', k: 'text', label: 'Опис', max: 160, lines: 2, cls: 'short' },
      { t: 'image', k: 'photo', label: 'Фото для цього рядка', ratio: '347/375', px: [347, 375], hint: 'Показується за курсором на комп\'ютері і в картці на телефоні. Порожнє поле бере спільне фото' },
    ] }] },
  ] },
  { id: 'aboutFaq', title: 'Запитання', desc: 'Заголовок зліва липне під шапкою, справа список запитань, що розкриваються', path: '/about', anchor: 'faq', keys: ['aboutPage.faq'], groups: [
    { fields: [
      blockToggle('aboutPage.faq'),
      { t: 'heading', k: 'aboutPage.faq.title', label: 'Заголовок', max: 40, lines: 2, line: 20, hint: HEAD_HINT },
      { t: 'textarea', k: 'aboutPage.faq.text', label: 'Опис', max: 200, lines: 2, cls: 'short' },
    ] },
    { fields: [{ t: 'list', k: 'aboutPage.faq.items', label: 'Запитання', max: 20, title: (it) => it.q || 'Нове запитання', add: 'Додати запитання', blank: { q: 'Нове запитання', a: '' }, fields: [
      { t: 'textarea', k: 'q', label: 'Запитання', max: 90, cls: 'short' },
      { t: 'textarea', k: 'a', label: 'Відповідь', max: 600, cls: 'tall' },
    ] }] },
  ] },
  // Сторінки послуг. Розділи будуються з SERVICE_BLOCKS для вибраної послуги, див. svcSections()
  { svc: true },
  { h: 'Блог' },
  { id: 'posts', title: 'Статті', desc: 'Створюйте, редагуйте і публікуйте статті', path: '/blog', keys: ['posts'], custom: renderPosts },
  { id: 'blog', title: 'Сторінка блогу', desc: 'Заголовок сторінки зі списком статей', path: '/blog', keys: ['blog'], groups: [
    { fields: [
      { t: 'heading', k: 'blog.title', label: 'Заголовок', max: 34, lines: 2, line: 22, hint: HEAD_HINT },
    ] },
  ] },
  { h: 'Юридичні сторінки' },
  { id: 'privacy', title: 'Політика конфіденційності', desc: 'Сторінка /privacy, посилання на неї стоїть у футері', path: '/privacy', keys: ['legal.privacyTitle', 'legal.privacyBody'], groups: [
    { fields: [{ t: 'heading', k: 'legal.privacyTitle', label: 'Заголовок', max: 60, lines: 2, noColor: true }, { t: 'rich', k: 'legal.privacyBody', label: 'Текст' }] },
  ] },
  { id: 'offer', title: 'Договір оферти', desc: 'Сторінка /oferta, посилання на неї стоїть у футері', path: '/oferta', keys: ['legal.offerTitle', 'legal.offerBody'], groups: [
    { fields: [{ t: 'heading', k: 'legal.offerTitle', label: 'Заголовок', max: 60, lines: 2, noColor: true }, { t: 'rich', k: 'legal.offerBody', label: 'Текст' }] },
  ] },
  { h: 'Керування' },
  { id: 'history', title: 'Історія змін', desc: 'Кожна публікація зберігається. Будь-яку версію можна переглянути і повернути на сайт', custom: renderHistory },
  { id: 'media', title: 'Медіатека', desc: 'Усі завантажені фото і відео', custom: renderMedia },
  { id: 'admins', title: 'Адміністратори', desc: 'Хто може входити в адмінку. Вхід лише через Google', custom: renderAdmins },
];
let SECTIONS = [], SEC = {};

/* ---------------- Сторінки послуг ---------------- */
// Блоки сторінки послуги. Вони однакові для всіх послуг, змінюється лише вміст.
// Новий блок додається одним записом тут, функцією в SERVICE_BLOCKS у lib/render.js і полем у defaults.json
const SERVICE_BLOCKS = [
  { id: 'svcHero', key: 'hero', title: 'Перший екран', desc: 'Фото на фоні, заголовок, дві кнопки і плашка з вартістю та тривалістю', anchor: 'top', groups: (b) => [
    { fields: [
      { t: 'heading', k: b + '.title', label: 'Заголовок', max: 30, lines: 2, line: 16, hint: HEAD_HINT },
      { t: 'textarea', k: b + '.text', label: 'Підзаголовок', max: 160, lines: 3, cls: 'short' },
      { t: 'image', k: b + '.image', label: 'Фото на фоні', maxPx: 2560 },
    ] },
    { group: 'Червона кнопка', hint: 'Порожні поля беруть текст і посилання з розділу «Контакти і запис»', fields: [
      { t: 'text', k: b + '.btnLabel', label: 'Текст кнопки', max: 24, ph: () => S.content.settings.bookingLabel },
      { t: 'link', k: b + '.btnUrl', label: 'Посилання кнопки', ph: () => S.content.settings.bookingUrl },
    ] },
    { group: 'Темна кнопка', hint: 'Порожній текст ховає кнопку', fields: [
      { row: [{ t: 'text', k: b + '.btn2Label', label: 'Текст кнопки', max: 24 }, { t: 'link', k: b + '.btn2Url', label: 'Куди веде', ph: '#works' }] },
    ] },
    { group: 'Плашка справа', hint: 'Порожнє значення ховає пункт', fields: [
      { row: [{ t: 'text', k: b + '.priceLabel', label: 'Підпис', max: 20 }, { t: 'text', k: b + '.price', label: 'Вартість', max: 16 }] },
      { row: [{ t: 'text', k: b + '.timeLabel', label: 'Підпис', max: 20 }, { t: 'text', k: b + '.time', label: 'Тривалість', max: 16 }] },
    ] },
  ] },
  { id: 'svcAbout', key: 'about', title: 'Про послугу', desc: 'Короткий опис послуги. Текст заливається по словах при скролі', anchor: 'about-service', groups: (b) => [
    { fields: [
      blockToggle(b),
      { t: 'text', k: b + '.label', label: 'Червона мітка над текстом', max: 24, hint: 'Порожнє поле ховає мітку' },
      { t: 'heading', k: b + '.text', label: 'Текст', max: 260, lines: 4, line: 60, hint: HEAD_HINT },
      { t: 'heading', k: b + '.sub', label: 'Опис під текстом', max: 400, lines: 4, cls: 'tall', hint: 'Дрібніший текст під основним, порожнє поле ховає його' },
      { t: 'text', k: b + '.style', label: 'Вигляд блоку', max: 1, hint: 'a — чистий фон, b — фото на фоні під темною заливкою, c — велике контурне слово позаду, d — текст праворуч і ціна з тривалістю ліворуч, e — текст із фактами і фото праворуч' },
      { t: 'image', k: b + '.image', label: 'Фото на фоні для вигляду b', maxPx: 2560 },
    ] },
  ] },
  { id: 'svcTimeline', key: 'timeline', title: 'Година у кріслі', desc: 'Етапи візиту з фото, лічильник хвилин і лінійка часу. Блок чоловічої стрижки також відкривається окремо за посиланням angrybeards.com.ua/hodyna-u-krisli', anchor: 'steps', groups: (b) => [
    { fields: [
      blockToggle(b),
      { t: 'heading', k: b + '.title', label: 'Заголовок', max: 30, lines: 2, line: 16, hint: HEAD_HINT },
      { row: [{ t: 'text', k: b + '.total', label: 'Тривалість візиту, хв', max: 3 }, { t: 'text', k: b + '.unit', label: 'Одиниця', max: 6 }] },
      { t: 'text', k: b + '.seoTitle', label: 'Заголовок вкладки окремої сторінки', max: 70 },
    ] },
    { fields: [{ t: 'list', k: b + '.stages', label: 'Етапи', max: 8, pic: 'image', title: (it) => vis(it.name) || 'Новий етап', add: 'Додати етап', blank: { from: '', to: '', chip: '', name: 'Новий етап', text: '', image: '', alt: '' }, fields: [
      { t: 'heading', k: 'name', label: 'Назва етапу', max: 44, lines: 2, hint: HEAD_HINT },
      { row: [{ t: 'text', k: 'from', label: 'Початок, хв', max: 3 }, { t: 'text', k: 'to', label: 'Кінець, хв', max: 3 }] },
      { t: 'text', k: 'chip', label: 'Червона мітка', max: 16, hint: 'Порожнє поле покаже час етапу, наприклад 15–45 хв' },
      { t: 'heading', k: 'text', label: 'Опис', max: 220, lines: 4, line: 50, hint: HEAD_HINT },
      { t: 'image', k: 'image', label: 'Фото етапу', maxPx: 1920 },
      { t: 'text', k: 'alt', label: 'Опис фото для Google', max: 90 },
    ] }] },
  ] },
  { id: 'svcGallery', key: 'gallery', title: 'Галерея', desc: 'Карусель з фото робіт і кнопка запису', anchor: 'works', groups: (b) => [
    { fields: [blockToggle(b), { t: 'heading', k: b + '.title', label: 'Заголовок', max: 44, lines: 2, line: 26, hint: HEAD_HINT }, { t: 'textarea', k: b + '.lead', label: 'Опис', max: 160, lines: 2, cls: 'short' }] },
    { fields: [{ t: 'list', k: b + '.items', label: 'Фото робіт', pic: 'image', title: (it, i) => `Фото ${i + 1}`, add: 'Додати фото', blank: { image: '', alt: '' }, fields: [
      { t: 'image', k: 'image', label: 'Фото', ratio: '335/480', px: [335, 480], hint: 'На сайті 335 на 480 пікселів. Фото обріжеться автоматично по центру' },
      { t: 'text', k: 'alt', label: 'Опис фото для Google', max: 90 },
    ] }] },
  ] },
  { id: 'svcFaq', key: 'faq', title: 'Запитання', desc: 'Заголовок зліва, справа список запитань, що розкриваються. Запитання потрапляють у пошук Google', anchor: 'faq', groups: (b) => [
    { fields: [
      blockToggle(b),
      { t: 'heading', k: b + '.title', label: 'Заголовок', max: 40, lines: 2, line: 20, hint: HEAD_HINT },
      { t: 'textarea', k: b + '.text', label: 'Опис', max: 200, lines: 2, cls: 'short' },
    ] },
    { fields: [{ t: 'list', k: b + '.items', label: 'Запитання', max: 20, title: (it) => it.q || 'Нове запитання', add: 'Додати запитання', blank: { q: 'Нове запитання', a: '' }, fields: [
      { t: 'textarea', k: 'q', label: 'Запитання', max: 90, cls: 'short' },
      { t: 'textarea', k: 'a', label: 'Відповідь', max: 600, cls: 'tall' },
    ] }] },
  ] },
];
// Адреси, які вже зайняті іншими сторінками сайту (такий самий список є в lib/store.js)
const RESERVED_SLUGS = ['about', 'blog', 'admin', 'api', 'privacy', 'oferta', 'hodyna-u-krisli', 'uploads', 'img', 'css', 'fonts', 'svc', 'sitemap', 'robots', 'index', 'favicon'];
S.svc = Number(localStorage.getItem('zb-svc')) || 0;
// Розширений режим для власника сайту. Вмикається адресою /admin/?pro=1, вимикається /admin/?pro=0
// У ньому видно показ сторінок, адреси, пошук Google і список послуг. Клієнт бачить лише тексти і фото
const PRO = (() => { try { const q = new URLSearchParams(location.search).get('pro'); if (q === '1') localStorage.setItem('zb-pro', '1'); if (q === '0') localStorage.removeItem('zb-pro'); return localStorage.getItem('zb-pro') === '1'; } catch { return false; } })();
const svcList = () => (S.content && S.content.servicePages) || [];
const svcIdx = () => Math.min(Math.max(0, S.svc || 0), Math.max(0, svcList().length - 1));
function pickSvc(i) { S.svc = i; localStorage.setItem('zb-svc', String(i)); }
function freeSlug(want, skip) {
  const taken = new Set([...RESERVED_SLUGS, ...svcList().filter((x) => x !== skip).map((x) => x.slug)]);
  const base = slugify(want) || 'posluga';
  let s = base, n = 2;
  while (taken.has(s)) s = `${base}-${n++}`;
  return s;
}
function svcSections() {
  const list = svcList(), i = svcIdx(), sp = list[i];
  if (!PRO) {
    const out = [{ h: 'Сторінки послуг' }];
    if (!sp) return out;
    const base = `servicePages.${i}`, path = '/' + sp.slug;
    out.push({ svcPick: true });
    for (const blk of SERVICE_BLOCKS) out.push({ id: blk.id, title: blk.title, desc: blk.desc, path, anchor: blk.anchor, pick: 'm', keys: [`${base}.${blk.key}`], groups: blk.groups(`${base}.${blk.key}`) });
    return out;
  }
  const out = [{ h: 'Сторінки послуг' }, { id: 'svcList', title: 'Усі послуги', desc: 'Список сторінок послуг', path: sp ? '/' + sp.slug : '/', anchor: 'top', keys: ['servicePages'], custom: renderSvcList }];
  if (!sp) return out;
  const base = `servicePages.${i}`, path = '/' + sp.slug;
  out.push({ h: `Послуга «${plain(sp.name)}»` });
  out.push({ id: 'svcShow', title: 'Назва, показ і пошук', path, anchor: 'top', pick: true, keys: [base + '.name', base + '.slug', base + '.enabled', base + '.seoTitle', base + '.seoDescription'], custom: renderSvcShow });
  for (const blk of SERVICE_BLOCKS) out.push({ id: blk.id, title: blk.title, desc: blk.desc, path, anchor: blk.anchor, pick: true, keys: [`${base}.${blk.key}`], groups: blk.groups(`${base}.${blk.key}`) });
  return out;
}
// Блоки, спільні з головною, теж є в розділі «Про нас». Тексти спільні, а перемикач ховає блок лише на цій сторінці
function sharedAboutSection(fromId, id, key, desc) {
  const src = BASE_SECTIONS.find((x) => x.id === fromId);
  return { id, title: src.title, desc, path: '/about', anchor: src.anchor, keys: [...src.keys, `aboutPage.${key}`], groups: [{ fields: [blockToggle(`aboutPage.${key}`)] }, ...src.groups] };
}
function buildSections() {
  const out = [];
  for (const s of BASE_SECTIONS) {
    if (s.svc) { out.push(...svcSections()); continue; }
    if (s.pro && !PRO) continue;
    out.push(s);
    if (s.id === 'aboutFacts') out.push(
      sharedAboutSection('services', 'aboutServices', 'services', 'Той самий блок, що й на головній. Назви і ціни послуг спільні для обох сторінок, а перемикач нижче ховає блок лише на сторінці «Про нас»'),
      sharedAboutSection('works', 'aboutWorks', 'works', 'Той самий блок, що й на головній. Фото робіт спільні для обох сторінок, а перемикач нижче ховає блок лише на сторінці «Про нас»'));
    if (s.id === 'aboutAdv') out.push(
      sharedAboutSection('team', 'aboutTeam', 'team', 'Той самий блок, що й на головній. Барбери спільні для обох сторінок, а перемикач нижче ховає блок лише на сторінці «Про нас»'));
  }
  SECTIONS = out;
  SEC = Object.fromEntries(out.filter((s) => s.id).map((s) => [s.id, s]));
}
buildSections();
const changedTitles = () => [...new Set(SECTIONS.filter((s) => s.keys && changedKeys(s.keys)).map((s) => s.title))];
// Перемикач послуги над розділом. Блоки ті самі, змінюється лише послуга
function svcPicker(m) {
  const list = svcList();
  if (list.length < 2) return '';
  return `<div class="f svc-pick${m === 'm' ? ' m' : ''}"><label for="svcPick">Послуга</label><select class="in" id="svcPick">${list.map((sp, i) => `<option value="${i}"${i === svcIdx() ? ' selected' : ''}>${esc(plain(sp.name))}</option>`).join('')}</select></div>`;
}
function bindSvcPicker(box) {
  const sel = $('#svcPick', box);
  if (sel) sel.onchange = () => { pickSvc(Number(sel.value)); renderSide(); renderSection(); syncPreviewTarget(); };
}
function splitTitle(name) {
  const w = String(name).trim().split(/\s+/);
  if (w.length < 2) return name;
  let k = 1; while (k < w.length - 1 && w.slice(0, k).join(' ').length < name.length / 2) k++;
  return `${w.slice(0, k).join(' ')}\n*${w.slice(k).join(' ')}*`;
}
function renderSvcList(box) {
  const list = svcList(), cur = svcIdx();
  box.insertAdjacentHTML('beforeend', `<div class="ed-h"><h2>Усі послуги</h2><button class="btn btn-red" id="newSvc">+ Нова послуга</button></div><p class="ed-desc">У кожної послуги своя сторінка з однаковими блоками. Натисніть на послугу, щоб редагувати її блоки. Нова послуга створюється копією вибраної, тож усі блоки вже на місці, лишається поміняти тексти і фото. Поки показ вимкнено, сторінка відкривається лише за прямим посиланням і прихована від Google</p>`);
  const el = document.createElement('div');
  el.className = 'posts svc-cards';
  list.forEach((sp, i) => {
    const pub = (S.published.content.servicePages || []).find((x) => x.id === sp.id);
    const state = !pub ? '<span class="pill red">Нова, не опублікована</span>' : sp.enabled ? '<span class="pill pub">Показується</span>' : '<span class="pill drf">Прихована</span>';
    const r = document.createElement('div');
    r.className = 'pcard' + (i === cur ? ' on' : '');
    r.innerHTML = `<span class="pic" style="${sp.hero && sp.hero.image ? `background-image:url('${esc(sp.hero.image)}')` : ''}"></span><div><h4>${esc(plain(sp.name))}</h4><small>${state}<span>/${esc(sp.slug)}</span></small></div>
      <div class="ord"><button type="button" class="icon-btn" data-a="up" title="Вище" ${i ? '' : 'disabled'}>${ICON.up}</button><button type="button" class="icon-btn" data-a="down" title="Нижче" ${i < list.length - 1 ? '' : 'disabled'}>${ICON.down}</button><button type="button" class="icon-btn danger" data-a="del" title="Видалити">${ICON.del}</button></div>`;
    r.onclick = async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) { pickSvc(i); return go('svcShow'); }
      if (a === 'del') {
        if (list.length < 2) return toast('Має лишитися хоча б одна послуга', true);
        if (!(await sure(`Видалити сторінку «${plain(sp.name)}»? Після публікації вона зникне з сайту`))) return;
        list.splice(i, 1); if (cur >= i) pickSvc(Math.max(0, cur - 1));
      } else {
        const j = a === 'up' ? i - 1 : i + 1;
        [list[i], list[j]] = [list[j], list[i]];
        if (cur === i) pickSvc(j); else if (cur === j) pickSvc(i);
      }
      changed({ now: true }); renderSide(); renderSection();
    };
    el.append(r);
  });
  box.append(el);
  $('#newSvc', box).onclick = async () => {
    const v = await askFields('Нова послуга', [{ label: 'Назва послуги', placeholder: 'Стрижка бороди + вусів' }], 'Створити');
    const name = v && v[0];
    if (!name) return;
    const sp = clone(list[cur] || list[0]);
    let id = slugify(name) || 'posluga'; while (list.some((x) => x.id === id)) id += '-' + Math.random().toString(36).slice(2, 5);
    Object.assign(sp, { id, name, slug: freeSlug(name), enabled: false, seoTitle: '', seoDescription: '' });
    sp.hero.title = splitTitle(name);
    list.push(sp); pickSvc(list.length - 1);
    changed({ now: true });
    go('svcShow');
    toast('Послугу створено. Вона прихована, поки ви не ввімкнете показ');
  };
}
function renderSvcShow(box) {
  const i = svcIdx(), sp = svcList()[i], base = `servicePages.${i}`;
  box.insertAdjacentHTML('beforeend', `<div class="ed-h"><h2>Назва, показ і пошук</h2></div><p class="ed-desc">Назва стоїть у навігації над заголовком і в пошуку Google. Адреса це посилання на сторінку, наприклад angrybeards.com.ua/${esc(sp.slug)}</p>${svcPicker()}`);
  bindSvcPicker(box);
  box.append(renderGroup({ fields: [
    { t: 'text', k: base + '.name', label: 'Назва послуги', max: 40 },
    { t: 'toggle', k: base + '.enabled', label: 'Показувати сторінку на сайті', hint: 'Увімкнено, сторінка з\'являється в карті сайту для Google. Вимкнено, сторінка прихована і відкривається лише за прямим посиланням' },
  ] }, S.content));
  // Адреса сторінки. Латиниця, цифри і дефіс. Зайнята адреса отримує номер
  const g = document.createElement('div');
  g.className = 'group';
  g.innerHTML = `<div class="f"><label for="svcSlug">Адреса сторінки</label><div class="row2" style="align-items:center"><input class="in" id="svcSlug" value="${esc(sp.slug)}" spellcheck="false"><button type="button" class="btn btn-sm btn-line" id="svcSlugAuto">Скласти з назви</button></div><div class="hint">Після зміни адреси старе посилання перестане працювати. Якщо сторінку вже показано на сайті, краще адресу не міняти</div></div>`;
  const inp = $('#svcSlug', g);
  const apply = (want) => { const s2 = freeSlug(want, sp); inp.value = s2; if (s2 === sp.slug) return; sp.slug = s2; S.previewPath = '/' + s2; changed({ now: true }); renderSide(); };
  inp.onchange = () => apply(inp.value);
  $('#svcSlugAuto', g).onclick = () => apply(sp.name);
  box.append(g);
  box.append(renderGroup({ group: 'Пошук Google', fields: [
    { t: 'text', k: base + '.seoTitle', label: 'Заголовок для Google', max: 70, ph: `${plain(sp.name)} у Львові | Барбершоп Злі Бороди` },
    { t: 'textarea', k: base + '.seoDescription', label: 'Опис для Google', max: 170, lines: 2, cls: 'short', hint: 'Порожнє поле візьме підзаголовок першого екрана' },
  ] }, S.content));
}

/* ---------------- Вхід ---------------- */
let authCfg = null;
async function boot() {
  try { authCfg = await (await fetch('/api/auth', { credentials: 'same-origin' })).json(); }
  catch { authCfg = { setup: ['NETWORK'] }; }
  if (authCfg.user) return start(authCfg.user);
  showLogin();
}
function showLogin(err) {
  $('#app').hidden = true;
  $('#login').hidden = false;
  const e = $('#loginErr');
  const setup = (authCfg && authCfg.setup) || [];
  if (setup.length) {
    const names = { GOOGLE_CLIENT_ID: 'Google Client ID для входу', DATABASE: 'сховище даних Vercel Blob', SESSION_SECRET: 'секретний ключ сесії SESSION_SECRET', NETWORK: 'зв\'язок із сервером' };
    e.hidden = false;
    e.innerHTML = `Адмінку ще не до кінця налаштовано. Бракує ${setup.map((s) => names[s] || s).join(', ')}. Інструкція є у файлі ADMIN.md у репозиторії сайту`;
  } else if (err) { e.hidden = false; e.innerHTML = err; } else e.hidden = true;
  if (authCfg && authCfg.devLogin) {
    const f = $('#devForm'); f.hidden = false;
    f.onsubmit = async (ev) => { ev.preventDefault(); await login({ devEmail: $('#devEmail').value }); };
  }
  if (authCfg && authCfg.clientId) loadGoogle();
}
let gLoaded = false;
function loadGoogle() {
  const init = () => {
    google.accounts.id.initialize({ client_id: authCfg.clientId, callback: (r) => login({ credential: r.credential }), ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true });
    google.accounts.id.renderButton($('#gbtn'), { theme: 'filled_black', size: 'large', shape: 'rectangular', text: 'signin_with', logo_alignment: 'left', locale: 'uk', width: 300 });
  };
  if (gLoaded) return init();
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => { gLoaded = true; init(); };
  s.onerror = () => showLogin('Не вдалося завантажити вхід Google. Перевірте інтернет або вимкніть блокувальник реклами');
  document.head.append(s);
}
async function login(body) {
  try {
    const r = await fetch('/api/auth', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json();
    if (r.status === 403 && d.error === 'no-access') return showLogin(`Акаунт <b>${esc(d.email)}</b> не має доступу до адмінки. Попросіть адміністратора додати цю пошту або увійдіть іншим акаунтом`);
    if (!r.ok) return showLogin(esc(d.error || 'Не вдалося увійти'));
    start(d.user);
  } catch { showLogin('Не вдалося увійти, спробуйте ще раз'); }
}

/* ---------------- Старт ---------------- */
async function start(user) {
  S.user = user;
  $('#login').hidden = true;
  $('#app').hidden = false;
  const mb = $('#meBtn');
  mb.innerHTML = user.picture ? `<img src="${esc(user.picture)}" alt="" referrerpolicy="no-referrer">` : esc((user.name || user.email)[0]);
  $('#meName').textContent = user.name || 'Адміністратор';
  $('#meEmail').textContent = user.email;
  const d = await api('/api/content');
  S.published = d.published;
  S.content = clone(d.draft ? d.draft.content : d.published.content);
  S.draftAt = d.draft ? d.draft.at : null;
  buildSections();
  const h = location.hash.slice(1).split('/');
  if (SEC[h[0]]) { S.section = h[0]; if (h[0] === 'posts' && h[1]) S.postId = h[1]; }
  bindChrome();
  renderSide();
  renderSection();
  updateStatus();
  setDevice(S.device);
  refreshPreview(true);
  if (S.draftAt && isDirty()) setTimeout(remindDraft, 300);
}
// Нагадування при вході. Зміни, яких ще немає на сайті, і що з ними зробити
function remindDraft() {
  const secs = changedTitles();
  const { el, close } = modal(`<h3>Є неопубліковані зміни</h3><p>Ви змінили сайт ${esc(fmtDate(S.draftAt, true))}, але не натиснули «Опублікувати». Цих змін ще немає на сайті${secs.length ? `:<br><b>${secs.map(esc).join(', ')}</b>` : ''}</p>
    <div class="dlg-act"><button class="btn btn-line" data-drop>Скасувати зміни</button><button class="btn btn-line" data-x>Переглянути</button><button class="btn btn-red" data-ok>Опублікувати</button></div>`);
  $('[data-x]', el).onclick = close;
  $('[data-ok]', el).onclick = () => { close(); doPublish(); };
  $('[data-drop]', el).onclick = () => { close(); doDiscard(); };
}

function bindChrome() {
  $('#meBtn').onclick = (e) => { e.stopPropagation(); $('#meMenu').hidden = !$('#meMenu').hidden; };
  document.addEventListener('click', () => { $('#meMenu').hidden = true; });
  $$('#meMenu [data-go]').forEach((b) => (b.onclick = () => go(b.dataset.go)));
  $('#logout').onclick = async () => {
    if (isDirty() && !(await confirmBox('Вийти без публікації?', 'Є зміни, яких ще немає на сайті. Вони збережуться як чернетка, і при наступному вході адмінка про них нагадає', 'Вийти'))) return;
    await saveDraft(); S.leaving = true;
    await fetch('/api/auth', { method: 'DELETE', credentials: 'same-origin' }); location.reload();
  };
  $('#publish').onclick = doPublish;
  $('#discard').onclick = doDiscard;
  $$('.seg button').forEach((b) => (b.onclick = () => setDevice(b.dataset.dev)));
  $('#pvReload').onclick = () => refreshPreview(true);
  $('#pvToggle').onclick = () => { const o = $('#app').classList.toggle('pv-open'); $('#pvToggle').textContent = o ? 'Редагувати' : 'Перегляд'; layoutPreview(); if (o) refreshPreview(true); };
  $('#pvClose').onclick = () => { $('#app').classList.remove('pv-open'); $('#pvToggle').textContent = 'Перегляд'; };
  addEventListener('resize', layoutPreview);
  new ResizeObserver(layoutPreview).observe($('#pvStage'));
  addEventListener('message', onFrameMessage);
  addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveDraft(true); } });
  addEventListener('beforeunload', (e) => { if (!S.leaving && (saveTimer || S.saving || isDirty())) { e.preventDefault(); e.returnValue = 'Є неопубліковані зміни'; } });
  addEventListener('hashchange', () => {
    const h = location.hash.slice(1).split('/');
    if (SEC[h[0]] && (h[0] !== S.section || (h[1] || null) !== S.postId)) { S.section = h[0]; S.postId = h[0] === 'posts' ? h[1] || null : null; renderSide(); renderSection(); syncPreviewTarget(); }
  });
  const dl = document.createElement('datalist'); dl.id = 'siteLinks'; document.body.append(dl);
}
function updateLinkList() {
  const posts = (S.content.posts || []).map((p) => [`/blog/${p.slug}`, 'Стаття ' + plain(p.title)]);
  const svcs = svcList().map((sp) => ['/' + sp.slug, 'Послуга «' + plain(sp.name) + '»']);
  $('#siteLinks').innerHTML = [...SITE_LINKS, ...svcs, ...posts].map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
}

/* ---------------- Бокове меню ---------------- */
function changedKeys(keys) {
  return keys.some((k) => JSON.stringify(get(S.content, k)) !== JSON.stringify(get(S.published.content, k)));
}
function renderSide() {
  buildSections();
  let html = '', opts = '';
  for (const s of SECTIONS) {
    if (s.h) { html += (html ? '</nav>' : '') + `<h6>${esc(s.h)}</h6><nav>`; opts += (opts ? '</optgroup>' : '') + `<optgroup label="${esc(s.h)}">`; continue; }
    if (s.svcPick) { const list = svcList(); html += `<div class="side-svc"><select class="in" id="sideSvc" aria-label="Послуга">${list.map((sp, i) => `<option value="${i}"${i === svcIdx() ? ' selected' : ''}>${esc(plain(sp.name))}</option>`).join('')}</select></div>`; continue; }
    const dirty = s.keys && changedKeys(s.keys);
    html += `<a href="#${s.id}" class="${s.id === S.section ? 'on' : ''}" data-sec="${s.id}"><span>${esc(s.title)}</span>${dirty ? '<b title="Є неопубліковані зміни"></b>' : ''}</a>`;
    opts += `<option value="${s.id}"${s.id === S.section ? ' selected' : ''}>${esc(s.title)}${dirty ? ' •' : ''}</option>`;
  }
  $('#side').innerHTML = html + '</nav>';
  $$('#side a').forEach((a) => (a.onclick = (e) => { e.preventDefault(); go(a.dataset.sec); }));
  const ss = $('#sideSvc'); if (ss) ss.onchange = () => { pickSvc(Number(ss.value)); const onSvc = SERVICE_BLOCKS.some((x) => x.id === S.section); go(onSvc ? S.section : SERVICE_BLOCKS[0].id); };
  S.sideSel = `<select class="in side-sel" id="sideSel">${opts}</optgroup></select>`;
  const sel = $('#sideSel'); if (sel) sel.outerHTML = S.sideSel, bindSideSel();
}
function bindSideSel() { const sel = $('#sideSel'); if (sel) sel.onchange = () => go(sel.value); }
function go(id, postId = null) {
  S.section = id; S.postId = postId;
  history.replaceState(null, '', '#' + id + (postId ? '/' + postId : ''));
  renderSide(); renderSection(); syncPreviewTarget();
  $('#editor').scrollTop = 0;
}

/* ---------------- Статус і збереження ---------------- */
const isDirty = () => JSON.stringify(S.content) !== JSON.stringify(S.published.content);
function updateStatus() {
  const st = $('#status'), dirty = isDirty();
  let cls = '', txt;
  if (S.saveErr) { cls = 'err'; txt = 'Не вдалося зберегти чернетку. Перевірте інтернет'; }
  else if (S.saving || saveTimer) { cls = 'saving'; txt = 'Зберігаю чернетку'; }
  else if (dirty) { cls = 'dirty'; txt = `Є неопубліковані зміни${S.draftAt ? ' · чернетку збережено о ' + fmtTime(S.draftAt) : ''}`; }
  else txt = S.published.at ? `Усе опубліковано · ${fmtDate(S.published.at)}` : 'Сайт показує початковий контент';
  st.className = 'status ' + cls;
  st.innerHTML = `<i></i><span>${esc(txt)}</span>`;
  const ms = $('#mobStatus'); if (ms) ms.innerHTML = st.innerHTML;
  $('#publish').disabled = !dirty;
  $('#discard').disabled = !dirty;
}
let saveTimer = null, pvTimer = null;
function changed(opts = {}) {
  updateStatus();
  clearTimeout(saveTimer); saveTimer = setTimeout(() => saveDraft(), 3000);
  clearTimeout(pvTimer); pvTimer = setTimeout(() => refreshPreview(), opts.now ? 0 : 450);
  clearTimeout(changed.side); changed.side = setTimeout(renderSide, 300);
}
async function saveDraft(manual) {
  clearTimeout(saveTimer); saveTimer = null;
  if (S.saving) { saveTimer = setTimeout(() => saveDraft(manual), 600); return; }
  S.saving = true; updateStatus();
  try {
    if (isDirty()) { const r = await api('/api/content', { method: 'PUT', body: JSON.stringify({ content: S.content }) }); S.draftAt = r.at; }
    else if (S.draftAt) { await api('/api/content', { method: 'DELETE' }); S.draftAt = null; }
    S.saveErr = false;
    if (manual) toast('Чернетку збережено');
  } catch (e) { S.saveErr = true; if (manual) toast(e.message, true); }
  S.saving = false; updateStatus();
}
// Видалення статті. Зі сайту знімаємо одразу, решту неопублікованих змін не чіпаємо.
// Так не буває стану «стаття на сайті, а в адмінці її нема»
async function removePostNow(id) {
  clearTimeout(saveTimer); saveTimer = null;
  const di = S.content.posts.findIndex((x) => x.id === id), dp = S.content.posts[di];
  const pi = S.published.content.posts.findIndex((x) => x.id === id), pp = S.published.content.posts[pi];
  S.content.posts = S.content.posts.filter((x) => x.id !== id);
  if (pp) {
    const site = clone(S.published.content);
    const t = site.posts.find((x) => x.id === id);
    site.posts = site.posts.filter((x) => x.id !== id);
    try {
      const r = await api('/api/content', { method: 'POST', body: JSON.stringify({ content: site, note: 'Видалено статтю ' + plain(t?.title || '') }) });
      S.published = r.published;
      toast('Статтю видалено');
    } catch (e) { toast(e.message, true); }
  }
  await saveDraft();
  renderSide(); updateStatus(); refreshPreview();
}
// Стаття виходить одразу. Дата і час стають теперішніми
function publishNow(p) {
  const n = kyivNow(); p.date = n.date; p.time = n.time; p.published = true;
  changed({ now: true }); renderSection(); doPublish();
}
// Публікація одним натиском. Попередня версія сама зберігається в «Історії змін»
async function doPublish() {
  if (S.publishing) return;
  S.publishing = true;
  const b = $('#publish'), label = b.textContent;
  b.disabled = true; b.textContent = 'Публікую';
  try {
    clearTimeout(saveTimer); saveTimer = null;
    const r = await api('/api/content', { method: 'POST', body: JSON.stringify({ content: S.content, note: changedTitles().join(', ').slice(0, 200) }) });
    S.published = r.published; S.content = clone(r.published.content); S.draftAt = null;
    toast('Опубліковано. Зміни вже на сайті');
    renderSide(); renderSection(); refreshPreview();
  } catch (e) { toast(e.message, true); }
  S.publishing = false; b.textContent = label; updateStatus();
}
async function doDiscard() {
  const prev = clone(S.content), prevPost = S.postId;
  clearTimeout(saveTimer); saveTimer = null;
  S.content = clone(S.published.content);
  try { await api('/api/content', { method: 'DELETE' }); } catch (e) { toast(e.message, true); }
  S.draftAt = null;
  if (S.postId && !S.content.posts.find((p) => p.id === S.postId)) S.postId = null;
  renderSide(); renderSection(); updateStatus(); refreshPreview();
  undoToast('Зміни скасовано', () => { S.content = prev; S.postId = prevPost; changed({ now: true }); renderSection(); });
}

/* ---------------- Поля форми ---------------- */
let uid = 0;
function renderSection() {
  updateLinkList();
  const s = SEC[S.section] || SEC.hero;
  const box = $('#edIn');
  box.innerHTML = '';
  const top = document.createElement('div');
  top.innerHTML = `${S.sideSel || ''}<div class="mob-status" id="mobStatus"></div>`;
  box.append(...top.childNodes);
  bindSideSel();
  if (s.custom) { s.custom(box); updateStatus(); return; }
  box.insertAdjacentHTML('beforeend', `<div class="ed-h"><h2>${esc(s.title)}</h2></div><p class="ed-desc">${esc(s.desc || '')}</p>${s.pick ? svcPicker(s.pick) : ''}`);
  if (s.pick) bindSvcPicker(box);
  for (const g of s.groups) box.append(renderGroup(g, S.content));
  updateStatus();
}
function renderGroup(g, root) {
  const el = document.createElement('div');
  el.className = 'group';
  // Згорнутий блок, як налаштування SEO у WordPress. Відкривається кліком по заголовку
  if (g.fold) {
    el.classList.add('fold');
    el.innerHTML = `<button type="button" class="fold-h"><span>${esc(g.group)}</span><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button><div class="fold-b"></div>`;
    const b = $('.fold-b', el);
    if (g.hint) b.insertAdjacentHTML('beforeend', `<div class="hint">${esc(g.hint)}</div>`);
    for (const f of g.fields) b.append(renderField(f, root));
    $('.fold-h', el).onclick = () => el.classList.toggle('open');
    return el;
  }
  if (g.group) el.insertAdjacentHTML('beforeend', `<h3>${esc(g.group)}</h3>`);
  if (g.hint) el.insertAdjacentHTML('beforeend', `<div class="hint" style="margin-top:-8px">${esc(g.hint)}</div>`);
  for (const f of g.fields) el.append(renderField(f, root));
  return el;
}
function renderField(f, root) {
  if (f.row) { const r = document.createElement('div'); r.className = 'row2'; f.row.forEach((x) => r.append(renderField(x, root))); return r; }
  const w = document.createElement('div');
  w.className = 'f';
  const id = 'f' + ++uid;
  const val = f.k ? get(root, f.k) : '';
  // Підказка про переноси для кожного тексту, що показується на сайті. Описи для Google її не мають
  const brHint = (f.t === 'heading' || f.t === 'textarea') && !/seo|Google/i.test(f.k + ' ' + f.label) && !String(f.hint || '').includes('[к]') ? (f.t === 'heading' && !f.noColor ? HEAD_HINT : BR_HINT) : '';
  const hintText = [f.hint, brHint].filter(Boolean).join('. ');
  const hint = hintText ? `<div class="hint">${esc(hintText)}</div>` : '';
  const ph = typeof f.ph === 'function' ? f.ph() : f.ph || '';
  const lim = f.max && f.t !== 'number';
  const cnt = (v) => `${vis(v).length}/${f.max}` + ((f.t === 'heading' || f.t === 'textarea') ? ` · рядків ${String(v ?? '').split('\n').length}` : '');
  const count = lim ? `<span class="count" data-count>${cnt(val)}</span>` : '';
  const upd = (v) => { set(root, f.k, v); if (lim) { const c = $('[data-count]', w); c.textContent = cnt(v); c.classList.toggle('over', vis(v).length > f.max); } if (f.onInput) f.onInput(v); changed(); };
  // Жорстке обмеження. Довший текст або зайвий рядок не приймаються, щоб не зламати композицію
  const fits = (v, prev) => {
    if (f.soft) return true;
    const n = vis(v).length, ln = String(v).split('\n').length;
    const okLen = !lim || n <= f.max || n <= vis(prev).length;
    // Рядки не обмежуються. Слова можна вільно переносити між рядками, рахується лише кількість символів
    return okLen;
  };
  const guard = (el) => {
    let last = el.value;
    el.addEventListener('beforeinput', () => { last = el.value; });
    el.addEventListener('input', (e) => {
      if (fits(el.value, last)) { last = el.value; return; }
      const tooMany = false, tooLong = false;
      const pos = Math.max(0, el.selectionStart - (el.value.length - last.length));
      el.value = last; try { el.setSelectionRange(pos, pos); } catch {}
      e.stopImmediatePropagation();
      const now = Date.now();
      if (now - (guard.t || 0) > 2500) { guard.t = now; toast(tooMany ? `Тут не більше ${f.lines === 1 ? 'одного рядка' : f.lines + ' рядків'}, щоб не зламати дизайн` : tooLong ? `В одному рядку не більше ${f.line} символів. Перенесіть частину на новий рядок через Enter` : `Тут не більше ${f.max} символів, щоб не зламати дизайн`); }
    }, true);
  };
  switch (f.t) {
    case 'note': w.innerHTML = `<div class="hint">${esc(f.text)}</div>`; break;
    case 'text': case 'url': case 'link': case 'number': case 'date': case 'time': {
      const type = f.t === 'number' ? 'number' : f.t === 'date' ? 'date' : f.t === 'time' ? 'time' : 'text';
      w.innerHTML = `<label for="${id}">${esc(f.label)}${count}</label><input class="in" id="${id}" type="${type}" value="${esc(val)}" placeholder="${esc(ph)}"${f.t === 'link' ? ' list="siteLinks"' : ''}${f.min ? ` min="${f.min}"` : ''}${f.max && f.t === 'number' ? ` max="${f.max}"` : ''}${f.t !== 'text' ? ' spellcheck="false"' : ''}>${hint}`;
      const i = $('input', w);
      if (lim) guard(i);
      i.addEventListener('input', () => upd(f.t === 'number' ? Number(i.value) || 0 : i.value));
      if (f.t === 'url' || f.t === 'link') i.addEventListener('change', () => { const v = i.value.trim(); if (v && !/^(https?:|mailto:|tel:|#|\/)/i.test(v) && /\./.test(v)) { i.value = 'https://' + v; upd(i.value); } });
      break;
    }
    case 'textarea': case 'heading': {
      const tools = f.t === 'heading' && !f.noColor ? `<div class="mini-tools"><button type="button" class="chip red" data-wrap="*">Червоним</button>${f.dim ? '<button type="button" class="chip dim" data-wrap="~">Сірим</button>' : ''}<button type="button" class="chip" data-clear>Прибрати колір</button></div>` : '';
      w.innerHTML = `<label for="${id}">${esc(f.label)}${count}</label><textarea class="in ${f.cls || (f.t === 'heading' ? 'short' : '')}" id="${id}" placeholder="${esc(ph)}" rows="${f.t === 'heading' ? 2 : 3}">${esc(val)}</textarea>${tools}${hint}`;
      const ta = $('textarea', w);
      if (lim) guard(ta);
      const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight + 2, f.t === 'heading' ? 64 : 84) + 'px'; };
      ta.addEventListener('input', () => { fit(); upd(ta.value); });
      requestAnimationFrame(fit);
      $$('[data-wrap]', w).forEach((b) => (b.onclick = () => {
        const m = b.dataset.wrap, a = ta.selectionStart, z = ta.selectionEnd;
        if (a === z) return toast('Спершу виділіть слово в заголовку');
        const sel = ta.value.slice(a, z).replace(/[*~]/g, '');
        ta.setRangeText(m + sel + m, a, z, 'select'); ta.focus(); fit(); upd(ta.value);
      }));
      const cl = $('[data-clear]', w); if (cl) cl.onclick = () => { ta.value = ta.value.replace(/[*~]/g, ''); fit(); upd(ta.value); };
      break;
    }
    case 'toggle': {
      w.innerHTML = `<label class="tog"><input type="checkbox" ${val ? 'checked' : ''}><i></i><span>${esc(f.label)}</span></label>${hint}`;
      $('input', w).onchange = (e) => upd(e.target.checked);
      break;
    }
    case 'image': case 'video': w.append(mediaField(f, val, upd, hint)); break;
    case 'list': w.append(listField(f, root)); break;
    case 'rich': w.append(richField(f, val, upd)); break;
  }
  return w;
}

/* Фото і відео */
function mediaField(f, val, upd, hint) {
  const box = document.createElement('div');
  const isVid = f.t === 'video';
  if (!isVid) hint += '<div class="hint">Можна завантажувати будь-яке фото (JPG, PNG, HEIC з телефона). Сайт сам переведе його у WebP і стисне під цей блок</div>';
  box.innerHTML = `<div class="lbl">${esc(f.label)}</div><div class="img-f"><div class="thumb"></div><div class="img-side"><div class="img-btns"><button type="button" class="btn btn-sm" data-up>Завантажити</button><button type="button" class="btn btn-sm btn-line" data-lib>З медіатеки</button><button type="button" class="btn btn-sm btn-line" data-rm>Прибрати</button></div><input class="in" spellcheck="false" placeholder="або вставте посилання" value="${esc(val)}">${hint}</div></div>`;
  const th = $('.thumb', box), inp = $('input', box);
  const note = document.createElement('div'); note.className = 'shr-box'; $('.img-side', box).append(note);
  const upOpts = { px: f.px, q: f.q, max: f.maxPx };
  if (f.ratio) { th.style.aspectRatio = f.ratio; th.classList.add('crop'); }
  const show = (v) => {
    th.classList.toggle('empty', !v);
    th.style.backgroundImage = !isVid && v ? `url("${v.replace(/"/g, '%22')}")` : '';
    th.innerHTML = !v ? (isVid ? 'Без відео' : 'Немає фото') : isVid ? `<video src="${esc(v)}" muted loop autoplay playsinline></video>` : '';
    $('[data-rm]', box).hidden = !v;
  };
  const apply = (v) => { inp.value = v; show(v); upd(v); };
  show(val);
  inp.addEventListener('change', () => apply(inp.value.trim()));
  $('[data-rm]', box).onclick = () => apply('');
  $('[data-lib]', box).onclick = async () => { const u = await pickMedia(isVid ? 'video' : 'image', upOpts, note); if (u) { apply(u); } };
  $('[data-rm]', box).addEventListener('click', () => { note.innerHTML = ''; });
  const doUpload = async (file) => {
    if (!file) return;
    th.insertAdjacentHTML('beforeend', '<div class="busy">Вантажу</div>');
    try { const m = await uploadFile(file, upOpts); apply(m.url); note.innerHTML = shrinkNote(m.info); shrinkToast(m.info); }
    catch (e) { toast(e.message, true); show(inp.value); }
  };
  $('[data-up]', box).onclick = () => chooseFile(isVid ? 'video/mp4,video/webm' : 'image/*', doUpload);
  dropTarget(th, (files) => doUpload(files[0]));
  return box;
}
function chooseFile(accept, cb, multiple) {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = accept; i.multiple = Boolean(multiple);
  i.onchange = () => (multiple ? cb([...i.files]) : cb(i.files[0]));
  i.click();
}
function dropTarget(el, cb) {
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drag'); });
  el.addEventListener('dragleave', () => el.classList.remove('drag'));
  el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('drag'); if (e.dataTransfer.files.length) cb([...e.dataTransfer.files]); });
}
// Усі фото перед завантаженням переводимо у WebP. Розмір під свій блок з запасом удвічі для чітких екранів
// o.px це розмір фото на сайті [ширина, висота], o.q якість. Без o.px фото зменшується до 2400px по довшій стороні
const KB = (n) => (n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1).replace('.', ',') + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ');
async function shrink(file, o = {}) {
  const isImg = /^image\//.test(file.type) || /\.(heic|heif)$/i.test(file.name);
  if (!isImg || /svg|gif/.test(file.type)) return { file, info: null };
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) {
    if (/heic|heif/i.test(file.type + file.name)) throw new Error('Цей браузер не відкриває HEIC. Збережіть фото як JPG або завантажте з iPhone через Safari');
    return { file, info: null };
  }
  const W = bmp.width, H = bmp.height;
  const k = o.px ? Math.min(1, Math.max((o.px[0] * 2) / W, (o.px[1] * 2) / H)) : Math.min(1, (o.max || 2400) / Math.max(W, H));
  const c = document.createElement('canvas');
  c.width = Math.round(W * k); c.height = Math.round(H * k);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  let blob = await new Promise((r) => c.toBlob(r, 'image/webp', o.q || 0.85));
  // Старий браузер без WebP. Тоді хоча б стиснутий JPG
  if (!blob || blob.type !== 'image/webp') blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
  let out = file;
  if (blob && (blob.size < file.size || file.type !== 'image/webp')) out = new File([blob], file.name.replace(/\.[a-z0-9]{2,5}$/i, '') + (blob.type === 'image/webp' ? '.webp' : '.jpg'), { type: blob.type });
  const info = { from: file.size, to: out.size, fromType: (file.type.split('/')[1] || file.name.split('.').pop() || '').toUpperCase().replace('JPEG', 'JPG'), w: c.width, h: c.height, warn: [] };
  if (o.px && (W < o.px[0] || H < o.px[1])) info.warn.push(`Фото замале для цього блоку (${W} на ${H}). На сайті воно буде розмитим. Найкраще від ${o.px[0] * 2} на ${o.px[1] * 2} пікселів`);
  if (out.size > (o.heavy || 600) * 1024) info.warn.push(`Фото важке навіть після стиснення (${KB(out.size)}). Сторінка може вантажитись довше. Спробуйте інше фото або обріжте зайве`);
  return { file: out, info };
}
async function uploadFile(file, o) {
  const { file: f, info } = await shrink(file, o);
  if (f.size > 30 * 1024 * 1024) throw new Error(`Файл ${file.name} завеликий. Максимум 30 МБ`);
  const m = await api('/api/media', { method: 'POST', body: f, headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Filename': encodeURIComponent(f.name) } });
  return { ...m, info };
}
// Підпис під фото після завантаження. Зелений коли все добре, червона плашка коли є проблема
function shrinkNote(info) {
  if (!info) return '';
  const head = info.from > info.to ? `Стиснуто з ${KB(info.from)} до ${KB(info.to)}, WebP, ${info.w} на ${info.h}` : `Фото вже легке, ${KB(info.to)}, ${info.w} на ${info.h}`;
  return `<div class="shr ok">${head}</div>${info.warn.map((w) => `<div class="shr warn">${esc(w)}</div>`).join('')}`;
}
function shrinkToast(info) {
  if (!info) return toast('Файл завантажено');
  if (info.warn.length) toast(info.warn[0], true);
  else toast(info.from > info.to ? `Фото стиснуто з ${KB(info.from)} до ${KB(info.to)}` : 'Фото завантажено');
}

// Фото, що вже є на сайті, теж доступні для вибору
const BUILTIN = ['/hero-poster.jpg', '/img/about.jpg', '/img/about-inline.jpg', '/img/card-result.jpg', '/img/card-service.jpg', '/img/work-1.jpg', '/img/work-2.jpg', '/img/work-3.jpg', '/img/work-4.jpg', '/img/team-1.jpg', '/img/marquee-unit.png', '/about/hero-poster.jpg', '/about/facts-poster.jpg', '/svc/haircut-hero.jpg', '/blog/img/post-1.jpg', '/blog/img/post-2.jpg', '/blog/img/post-3.jpg', '/blog/img/post-4.jpg', '/blog/img/article-hall.jpg'].map((url) => ({ url, name: url.split('/').pop(), type: 'image/' + (url.endsWith('png') ? 'png' : 'jpeg'), builtin: true }));
const BUILTIN_VID = [{ url: '/hero.mp4', name: 'hero.mp4', type: 'video/mp4', builtin: true }, { url: '/about/hero.mp4', name: 'about-hero.mp4', type: 'video/mp4', builtin: true }, { url: '/about/facts.mp4', name: 'about-facts.mp4', type: 'video/mp4', builtin: true }];
async function pickMedia(kind, upOpts, note) {
  let items = [];
  try { items = (await api('/api/media')).items; } catch (e) { toast(e.message, true); }
  const all = [...items, ...(kind === 'video' ? BUILTIN_VID : BUILTIN)].filter((m) => m.type.startsWith(kind));
  return new Promise((res) => {
    const { el, close } = modal(`<div class="ed-h"><h3 style="flex:1">Медіатека</h3><button class="btn btn-sm" data-up>Завантажити нове</button></div>
      ${all.length ? `<div class="media">${all.map((m, i) => `<div class="mcell" data-i="${i}" style="${kind === 'image' ? `background-image:url('${esc(m.url)}')` : ''}" title="${esc(m.name)}">${kind === 'video' ? `<video src="${esc(m.url)}" muted preload="metadata"></video>` : ''}<span>${esc(m.name)}</span></div>`).join('')}</div>` : '<div class="empty">Тут поки порожньо</div>'}
      <div class="dlg-act"><button class="btn btn-line" data-x>Закрити</button></div>`, { wide: true });
    $('[data-x]', el).onclick = () => { close(); res(null); };
    $$('.mcell', el).forEach((c) => (c.onclick = () => { close(); res(all[c.dataset.i].url); }));
    $('[data-up]', el).onclick = () => chooseFile(kind === 'video' ? 'video/mp4,video/webm' : 'image/*', async (f) => {
      if (!f) return;
      try { const m = await uploadFile(f, upOpts); close(); res(m.url); if (note) note.innerHTML = shrinkNote(m.info); shrinkToast(m.info); } catch (e) { toast(e.message, true); }
    });
  });
}

/* Списки з однаковими елементами */
function listField(f, root) {
  const box = document.createElement('div');
  const arr = () => get(root, f.k);
  const key = S.section + ':' + f.k;
  const draw = () => {
    const items = arr();
    const full = f.max && items.length >= f.max;
    box.innerHTML = `<div class="lbl">${esc(f.label)} <span class="count">${items.length}${f.max ? ' з ' + f.max : ''}</span></div>${f.hint ? `<div class="hint" style="margin:-2px 0 8px">${esc(f.hint)}</div>` : ''}<div class="list"></div>${f.fixed || full ? '' : `<button type="button" class="btn btn-sm btn-line add">+ ${esc(f.add || 'Додати')}</button>`}`;
    const list = $('.list', box);
    items.forEach((it, i) => {
      const open = S.open[key + ':' + i];
      const el = document.createElement('div');
      el.className = 'item' + (open ? ' open' : '');
      const pv = f.pic ? it[f.pic] || f.picEmpty : '';
      const pic = pv ? `<span class="pic${it[f.pic] ? '' : ' ph'}" style="background-image:url('${esc(pv)}')"></span>` : '';
      el.innerHTML = `<div class="item-h"><span class="num">${i + 1}</span>${pic}<span class="ttl">${esc(f.title(it, i) || 'Без назви')}</span>
        ${f.fixed ? '' : `<button type="button" class="icon-btn" data-a="up" title="Вище" ${i ? '' : 'disabled'}>${ICON.up}</button><button type="button" class="icon-btn" data-a="down" title="Нижче" ${i < items.length - 1 ? '' : 'disabled'}>${ICON.down}</button>${full ? '' : `<button type="button" class="icon-btn" data-a="dup" title="Дублювати">${ICON.dup}</button>`}<button type="button" class="icon-btn danger" data-a="del" title="Видалити">${ICON.del}</button>`}${ICON.chev}</div><div class="item-b"></div>`;
      const body = $('.item-b', el);
      const fields = typeof f.fields === 'function' ? f.fields(it, i) : f.fields;
      const renderBody = () => { body.innerHTML = ''; fields.forEach((x) => body.append(renderField({ ...x, onInput: () => { $('.ttl', el).textContent = f.title(it, i) || 'Без назви'; if (f.pic) { let p = $('.pic', el); const pv = it[f.pic] || f.picEmpty; if (!p && pv) { p = document.createElement('span'); p.className = 'pic'; $('.num', el).after(p); } if (p) { p.style.backgroundImage = pv ? `url('${pv}')` : ''; p.classList.toggle('ph', !it[f.pic]); } } } }, it))); };
      if (open) renderBody();
      $('.item-h', el).onclick = async (e) => {
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (!a) { const o = !el.classList.contains('open'); S.open[key + ':' + i] = o; el.classList.toggle('open', o); if (o && !body.childNodes.length) renderBody(); return; }
        e.stopPropagation();
        if (a === 'del') { if (f.min && items.length <= f.min) { toast(`Тут має бути щонайменше ${f.min} карток. Замість видалення приберіть фото, і картка стане «Місцем для майстра»`, true); return; } if (!(await sure('Видалити «' + (f.title(it, i) || 'елемент') + '»?'))) return; items.splice(i, 1); }
        if (a === 'up' || a === 'down') { const j = a === 'up' ? i - 1 : i + 1; [items[i], items[j]] = [items[j], items[i]]; const o = S.open[key + ':' + i]; S.open[key + ':' + i] = S.open[key + ':' + j]; S.open[key + ':' + j] = o; }
        if (a === 'dup') items.splice(i + 1, 0, clone(it));
        draw(); changed({ now: true });
      };
      list.append(el);
    });
    const add = $('.add', box);
    if (add) add.onclick = () => { items.push(clone(f.blank)); S.open[key + ':' + (items.length - 1)] = true; draw(); changed({ now: true }); };
  };
  draw();
  return box;
}

/* Текст статті. Редактор у стилі класичного WordPress */
const RI = {
  b: '<svg viewBox="0 0 20 20"><path d="M6 4h5a3 3 0 0 1 0 6H6zM6 10h6a3 3 0 0 1 0 6H6z" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  i: '<svg viewBox="0 0 20 20"><path d="M9 4h6M5 16h6M12 4 8 16" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  ul: '<svg viewBox="0 0 20 20"><circle cx="4" cy="5" r="1.4"/><circle cx="4" cy="10" r="1.4"/><circle cx="4" cy="15" r="1.4"/><path d="M8 5h9M8 10h9M8 15h9" stroke="currentColor" stroke-width="1.6"/></svg>',
  ol: '<svg viewBox="0 0 20 20"><text x="1.5" y="7" font-size="5.5" fill="currentColor">1</text><text x="1.5" y="12.5" font-size="5.5" fill="currentColor">2</text><text x="1.5" y="18" font-size="5.5" fill="currentColor">3</text><path d="M8 5h9M8 10h9M8 15h9" stroke="currentColor" stroke-width="1.6"/></svg>',
  q: '<svg viewBox="0 0 20 20"><path d="M3 15V10.5C3 7.5 4.5 5.5 7.5 5v2C6 7.5 5.5 8.5 5.5 10H8v5zM11 15V10.5c0-3 1.5-5 4.5-5.5v2c-1.5.5-2 1.5-2 3H16v5z"/></svg>',
  al: '<svg viewBox="0 0 20 20"><path d="M3 4h14M3 8h9M3 12h14M3 16h9" stroke="currentColor" stroke-width="1.6"/></svg>',
  ac: '<svg viewBox="0 0 20 20"><path d="M3 4h14M5.5 8h9M3 12h14M5.5 16h9" stroke="currentColor" stroke-width="1.6"/></svg>',
  ar: '<svg viewBox="0 0 20 20"><path d="M3 4h14M8 8h9M3 12h14M8 16h9" stroke="currentColor" stroke-width="1.6"/></svg>',
  link: '<svg viewBox="0 0 20 20"><path d="M8.5 11.5l3-3M7 9.5 5 11.5a2.8 2.8 0 0 0 4 4l2-2M13 10.5l2-2a2.8 2.8 0 0 0-4-4l-2 2" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  more: '<svg viewBox="0 0 20 20"><path d="M2 5h16v3H2zM2 12h16v3H2z" fill="currentColor" opacity=".9"/><path d="M2 10h3M7 10h2M11 10h2M15 10h3" stroke="currentColor" stroke-width="1.2"/></svg>',
  full: '<svg viewBox="0 0 20 20"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4M3 3l5 5M17 3l-5 5M17 17l-5-5M3 17l5-5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  kit: '<svg viewBox="0 0 20 20"><path d="M2 4h16v12H2z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M4 7h2M7 7h2M10 7h2M13 7h3M4 10h2M7 10h2M10 10h2M13 10h3M5 13h10" stroke="currentColor" stroke-width="1.4"/></svg>',
  undo: '<svg viewBox="0 0 20 20"><path d="M7 5 3 9l4 4M3 9h9a5 5 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  redo: '<svg viewBox="0 0 20 20"><path d="M13 5l4 4-4 4M17 9H8a5 5 0 0 0 0 10" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  clr: '<svg viewBox="0 0 20 20"><path d="M5 4h10M10 4 7 16M4 16l12-12" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  media: '<svg viewBox="0 0 20 20"><path d="M2 4h11v9H2z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="6" cy="7.5" r="1.3"/><path d="M15 7v9H5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
};
// Дата і час статті за Києвом
function kyivOff(ms) {
  const d = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Kyiv', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms));
  const g = (t) => Number(d.find((x) => x.type === t).value);
  return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - Math.floor(ms / 1000) * 1000;
}
function kyivAt(p) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(p.date || ''); if (!m) return 0;
  const t = /^(\d{1,2}):(\d{2})/.exec(p.time || '') || [0, 0, 0];
  const local = Date.UTC(+m[1], +m[2] - 1, +m[3], +t[1], +t[2]);
  return local - kyivOff(local - kyivOff(local));
}
function kyivNow() {
  const d = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  const [date, time] = d.split(' ');
  return { date, time };
}
function kyivLabel(p) {
  const t = kyivAt(p); if (!t) return '';
  return new Date(t).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'long', year: 'numeric', ...(p.time ? { hour: '2-digit', minute: '2-digit' } : {}) });
}
const ART_IMG = { max: 1800, q: 0.8, heavy: 450 };
const IMG_ALIGN = [['al-l', 'Ліворуч'], ['al-c', 'По центру'], ['al-r', 'Праворуч'], ['', 'Без вирівнювання']];
const IMG_W = [['40', 'Малий'], ['70', 'Середній'], ['100', 'Великий']];
const AL_ICON = { 'al-l': '<svg viewBox="0 0 20 20"><path d="M2 4h7v7H2z" fill="currentColor"/><path d="M11 5h7M11 9h7M2 14h16M2 17h16" stroke="currentColor" stroke-width="1.5"/></svg>', 'al-c': '<svg viewBox="0 0 20 20"><path d="M6 4h8v8H6z" fill="currentColor"/><path d="M2 15h16M4 18h12" stroke="currentColor" stroke-width="1.5"/></svg>', 'al-r': '<svg viewBox="0 0 20 20"><path d="M11 4h7v7h-7z" fill="currentColor"/><path d="M2 5h7M2 9h7M2 14h16M2 17h16" stroke="currentColor" stroke-width="1.5"/></svg>', '': '<svg viewBox="0 0 20 20"><path d="M2 3h11v9H2z" fill="currentColor"/><path d="M2 15h16M2 18h16" stroke="currentColor" stroke-width="1.5"/></svg>' };
const PEN = '<svg viewBox="0 0 20 20"><path d="M4 16l1-4 8-8 3 3-8 8zM12 5l3 3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const XX = '<svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="2"/></svg>';
function richField(f, val, upd) {
  const box = document.createElement('div');
  box.className = 'wpe-box';
  box.innerHTML = `<div class="lbl">${esc(f.label)}</div>
  <div class="wpe-top"><button type="button" class="wpe-media" data-x="img">${RI.media}<span>Додати медіа</span></button><div class="wpe-tabs"><button type="button" data-tab="vis" class="on">Візуальний</button><button type="button" data-tab="txt">Текст</button></div></div>
  <div class="rte wpe"><div class="rte-bar wpe-bar">
    <select class="wpe-fmt" title="Формат"><option value="p">Параграф</option><option value="h2">Заголовок 2</option><option value="h3">Заголовок 3</option><option value="blockquote">Цитата</option></select>
    <button type="button" data-c="bold" title="Жирний (Ctrl+B)">${RI.b}</button><button type="button" data-c="italic" title="Курсив (Ctrl+I)">${RI.i}</button>
    <button type="button" data-c="insertUnorderedList" title="Маркований список">${RI.ul}</button><button type="button" data-c="insertOrderedList" title="Нумерований список">${RI.ol}</button>
    <button type="button" data-b="blockquote" title="Цитата">${RI.q}</button>
    <button type="button" data-c="justifyLeft" title="Вирівняти ліворуч">${RI.al}</button><button type="button" data-c="justifyCenter" title="Вирівняти по центру">${RI.ac}</button><button type="button" data-c="justifyRight" title="Вирівняти праворуч">${RI.ar}</button>
    <button type="button" data-x="link" title="Вставити посилання">${RI.link}</button><button type="button" data-x="more" title="Роздільна лінія">${RI.more}</button>
    <button type="button" data-x="full" title="На весь екран">${RI.full}</button><button type="button" data-x="kit" title="Показати другий ряд кнопок">${RI.kit}</button>
    <div class="wpe-row2"><button type="button" data-c="underline" title="Підкреслений"><u>U</u></button><button type="button" data-c="removeFormat" title="Очистити форматування">${RI.clr}</button><button type="button" data-c="outdent" title="Зменшити відступ">⇤</button><button type="button" data-c="indent" title="Збільшити відступ">⇥</button><button type="button" data-c="undo" title="Скасувати (Ctrl+Z)">${RI.undo}</button><button type="button" data-c="redo" title="Повторити (Ctrl+Y)">${RI.redo}</button></div>
  </div><div class="rte-area" contenteditable="true" data-ph="Почніть писати статтю"></div><textarea class="wpe-code" spellcheck="false"></textarea>
  <div class="wpe-imgbar">${IMG_ALIGN.map(([k, l]) => `<button type="button" data-al="${k}" title="${l}">${AL_ICON[k]}</button>`).join('')}<span class="sep"></span><button type="button" data-x="imgedit" title="Редагувати">${PEN}</button><button type="button" data-x="imgdel" title="Видалити">${XX}</button></div><div class="wpe-hd"><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div></div></div>
  <div class="hint" style="margin-top:6px">Розділи статті оформлюйте як «Заголовок 2», а підрозділи як «Заголовок 3». Клікніть на фото, щоб вирівняти, редагувати або видалити його. Тягніть за кутики, щоб змінити розмір</div>`;
  const wrap = $('.rte', box), area = $('.rte-area', box), code = $('.wpe-code', box), fmt = $('.wpe-fmt', box), ib = $('.wpe-imgbar', box);
  area.innerHTML = cleanHtml(val || '');
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch {}
  let mode = 'vis';
  const emit = () => upd(cleanHtml(mode === 'txt' ? code.value : area.innerHTML));
  area.addEventListener('focus', () => { if (!area.innerHTML.trim()) { area.innerHTML = '<p><br></p>'; const r = document.createRange(); r.setStart(area.firstChild, 0); r.collapse(true); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } });
  area.addEventListener('input', emit);
  code.addEventListener('input', emit);
  // Візуальний і Текст
  const pretty = (h) => h.replace(/(<\/(p|h2|h3|ul|ol|li|blockquote|figure)>|<hr>)/g, '$1\n').replace(/\n{2,}/g, '\n').trim();
  $$('[data-tab]', box).forEach((t) => (t.onclick = () => {
    const m = t.dataset.tab; if (m === mode) return;
    if (m === 'txt') { code.value = pretty(cleanHtml(area.innerHTML)); code.style.height = Math.max(360, area.offsetHeight) + 'px'; }
    else { area.innerHTML = cleanHtml(code.value); }
    mode = m; wrap.classList.toggle('code', m === 'txt'); $$('[data-tab]', box).forEach((x) => x.classList.toggle('on', x === t)); selImg(null); emit();
  }));
  // Фото як у WordPress. Клік показує панель над фото і кутики для зміни розміру
  let curImg = null;
  const hd = $('.wpe-hd', box);
  const figOf = (img) => { let fig = img.closest('figure'); if (!fig) { fig = document.createElement('figure'); img.replaceWith(fig); fig.append(img); } return fig; };
  const place = () => {
    if (!curImg || !curImg.isConnected) return selImg(null);
    const r = curImg.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    const t = r.top - w.top, l = r.left - w.left;
    Object.assign(hd.style, { top: t + 'px', left: l + 'px', width: r.width + 'px', height: r.height + 'px' });
    const bw = ib.offsetWidth || 260;
    ib.style.left = Math.max(6, Math.min(w.width - bw - 6, l + r.width / 2 - bw / 2)) + 'px';
    ib.style.top = Math.max(6, t - ib.offsetHeight - 10) + 'px';
  };
  const selImg = (img) => {
    area.querySelectorAll('img.sel').forEach((i) => i.classList.remove('sel'));
    curImg = img; ib.classList.toggle('on', !!img); hd.classList.toggle('on', !!img);
    if (!img) return;
    img.classList.add('sel');
    const fig = img.closest('figure'), k = fig ? (fig.className.match(/al-[lcr]/) || [''])[0] : '';
    $$('[data-al]', ib).forEach((b) => b.classList.toggle('on', b.dataset.al === k));
    place();
  };
  area.addEventListener('click', (e) => selImg(e.target.tagName === 'IMG' ? e.target : null));
  area.addEventListener('scroll', place);
  addEventListener('resize', place);
  const delImg = () => { if (!curImg) return false; const fig = curImg.closest('figure') || curImg; const next = fig.nextElementSibling; fig.remove(); selImg(null); if (next && next.tagName === 'P' && !next.textContent.trim() && !next.querySelector('img')) next.remove(); emit(); return true; };
  area.addEventListener('keydown', (e) => { if (curImg && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); delImg(); } else if (curImg) selImg(null); });
  area.addEventListener('input', () => { if (curImg) place(); });
  $$('button', ib).forEach((b) => b.addEventListener('mousedown', (e) => e.preventDefault()));
  $$('[data-al]', ib).forEach((b) => (b.onclick = () => { if (!curImg) return; const fig = figOf(curImg); fig.classList.remove('al-l', 'al-c', 'al-r'); if (b.dataset.al) fig.classList.add(b.dataset.al); emit(); selImg(curImg); }));
  $('[data-x="imgdel"]', ib).onclick = delImg;
  $('[data-x="imgedit"]', ib).onclick = async () => {
    const img = curImg; if (!img) return;
    const fig = figOf(img);
    const v = await askImage({ alt: img.getAttribute('alt') || '', src: img.getAttribute('src'), align: (fig.className.match(/al-[lcr]/) || [''])[0], width: parseFloat(fig.style.width) || 100, edit: true });
    if (!v) return;
    if (v.src) img.setAttribute('src', v.src);
    img.setAttribute('alt', v.alt);
    fig.classList.remove('al-l', 'al-c', 'al-r', 'sz-s', 'sz-m', 'sz-l'); if (v.align) fig.classList.add(v.align);
    if (!fig.className) fig.removeAttribute('class');
    fig.style.width = v.width + '%';
    emit(); selImg(img);
  };
  // Подвійний клік по фото відкриває редагування, як у WordPress
  area.addEventListener('dblclick', (e) => { if (e.target.tagName === 'IMG') { selImg(e.target); $('[data-x="imgedit"]', ib).click(); } });
  // Фото можна просто перетягнути з комп'ютера в текст
  area.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); area.classList.add('drop'); } });
  area.addEventListener('dragleave', () => area.classList.remove('drop'));
  area.addEventListener('drop', async (e) => {
    const files = [...(e.dataTransfer?.files || [])].filter((x) => /^image\//.test(x.type) || /\.(heic|heif)$/i.test(x.name));
    area.classList.remove('drop');
    if (!files.length) return;
    e.preventDefault();
    const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
    if (r) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); keep(); }
    for (const file of files) {
      try { toast('Завантажую фото'); const m = await uploadFile(file, ART_IMG); shrinkToast(m.info); restore(); document.execCommand('insertHTML', false, `<figure style="width:100%"><img src="${esc(m.url)}" alt=""></figure><p><br></p>`); emit(); }
      catch (err) { toast(err.message, true); }
    }
  });
  // Розмір мишкою. Тягнемо за будь-який кутик, пропорції зберігаються
  $$('[data-h]', hd).forEach((h) => h.addEventListener('pointerdown', (e) => {
    if (!curImg) return;
    e.preventDefault(); h.setPointerCapture(e.pointerId);
    const fig = figOf(curImg), x0 = e.clientX, w0 = curImg.getBoundingClientRect().width;
    const cs = getComputedStyle(area), full = area.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const dir = /w/.test(h.dataset.h) ? -1 : 1, k = fig.classList.contains('al-c') ? 2 : 1;
    fig.classList.remove('sz-s', 'sz-m', 'sz-l');
    const move = (ev) => { const w = Math.max(full * 0.15, Math.min(full, w0 + dir * k * (ev.clientX - x0))); fig.style.width = Math.round((w / full) * 1000) / 10 + '%'; place(); };
    const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); emit(); place(); };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
  }));
  // Вставка тексту. У заголовок іде лише один рядок, решта стає звичайними абзацами під ним
  area.addEventListener('paste', (e) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain');
    const s = getSelection();
    const at = s.anchorNode && (s.anchorNode.nodeType === 3 ? s.anchorNode.parentNode : s.anchorNode);
    const head = at && at.closest && at.closest('h2,h3');
    if (head && area.contains(head)) {
      const lines = (text || '').split(/\n+/).map((x, i) => (i ? x.trim() : x.replace(/\s+$/, ''))).filter((x) => x.trim());
      if (lines.length <= 1) { document.execCommand('insertText', false, lines[0] || ''); emit(); return; }
      document.execCommand('insertText', false, lines.shift());
      const after = lines.map((l) => { const p = document.createElement('p'); p.textContent = l; return p; });
      head.after(...after);
      const r = document.createRange(); r.selectNodeContents(after[after.length - 1]); r.collapse(false); s.removeAllRanges(); s.addRange(r);
      emit(); sync(); return;
    }
    const ins = html ? cleanHtml(html) : esc(text).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
    document.execCommand('insertHTML', false, ins);
    fixBlocksDom(area, false);
    emit(); sync();
  });
  // Enter у кінці заголовка завжди починає звичайний абзац. Після вводу лагодимо вкладені блоки
  area.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    const s = getSelection(); if (!s.rangeCount) return;
    const at = s.anchorNode.nodeType === 3 ? s.anchorNode.parentNode : s.anchorNode;
    const head = at.closest && at.closest('h2,h3');
    if (!head || !area.contains(head)) return;
    const r = s.getRangeAt(0).cloneRange(); r.selectNodeContents(head); r.setStart(s.anchorNode, s.anchorOffset);
    if (r.toString().length) return;
    e.preventDefault();
    const p = document.createElement('p'); p.innerHTML = '<br>'; head.after(p);
    const nr = document.createRange(); nr.setStart(p, 0); nr.collapse(true); s.removeAllRanges(); s.addRange(nr);
    emit(); sync();
  });
  area.addEventListener('input', () => { if (fixBlocksDom(area, false)) emit(); });

  let saved = null;
  const keep = () => { const s = getSelection(); if (s.rangeCount && area.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); };
  // Список «Параграф» показує формат блоку під курсором
  const sync = () => { keep(); const s = getSelection(); let n = s.anchorNode; if (!n || !area.contains(n)) return; n = n.nodeType === 3 ? n.parentNode : n; const b = n.closest('h2,h3,blockquote,p,li'); const t = b ? b.tagName.toLowerCase() : 'p'; fmt.value = ['h2', 'h3', 'blockquote'].includes(t) ? t : 'p'; };
  area.addEventListener('keyup', sync); area.addEventListener('mouseup', sync); area.addEventListener('blur', keep);
  document.addEventListener('selectionchange', () => { const s = getSelection(); if (s.anchorNode && area.contains(s.anchorNode)) sync(); });
  const restore = () => { if (mode === 'txt') return false; area.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } return true; };
  $$('.wpe-bar button, .wpe-top button', box).forEach((b) => b.addEventListener('mousedown', (e) => e.preventDefault()));
  fmt.onchange = () => { if (!restore()) return; document.execCommand('formatBlock', false, fmt.value); fixBlocksDom(area, false); emit(); sync(); };
  $$('[data-b]', box).forEach((b) => (b.onclick = () => { if (!restore()) return; document.execCommand('formatBlock', false, b.dataset.b); emit(); sync(); }));
  $$('.wpe-bar [data-c]', box).forEach((b) => (b.onclick = () => { if (!restore()) return; document.execCommand(b.dataset.c, false, null); emit(); }));
  $('[data-x="more"]', box).onclick = () => { if (!restore()) return; document.execCommand('insertHTML', false, '<hr><p><br></p>'); emit(); };
  $('[data-x="kit"]', box).onclick = (e) => { wrap.classList.toggle('kit'); e.currentTarget.classList.toggle('on'); };
  $('[data-x="full"]', box).onclick = (e) => { const on = wrap.classList.toggle('full'); e.currentTarget.classList.toggle('on', on); document.body.classList.toggle('wpe-lock', on); selImg(null); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && wrap.classList.contains('full')) $('[data-x="full"]', box).click(); });
  $('[data-x="link"]', box).onclick = async () => {
    if (mode === 'txt') return;
    keep();
    const r = saved; const txt = r ? r.toString() : '';
    const v = await askFields('Посилання', [{ label: 'Адреса', placeholder: 'https://', list: true, value: '' }, ...(txt ? [] : [{ label: 'Текст посилання', value: '' }])], 'Вставити');
    if (!v || !v[0]) return;
    let href = v[0]; if (!/^(https?:|mailto:|tel:|#|\/)/i.test(href)) href = 'https://' + href;
    restore();
    if (txt) document.execCommand('createLink', false, href);
    else document.execCommand('insertHTML', false, `<a href="${esc(href)}">${esc(v[1] || href)}</a>`);
    emit();
  };
  // Додати медіа. Вибір фото, опис і розмір, як у WordPress
  $('[data-x="img"]', box).onclick = async () => {
    keep();
    const u = await pickMedia('image', ART_IMG);
    if (!u) return;
    const v = await askImage({ src: u, alt: '', align: '', width: 100 });
    if (!v) return;
    const html = `<figure${v.align ? ` class="${v.align}"` : ''} style="width:${v.width}%"><img src="${esc(v.src || u)}" alt="${esc(v.alt)}"></figure>`;
    if (mode === 'txt') { const p = code.selectionStart ?? code.value.length; code.value = code.value.slice(0, p) + '\n' + html + '\n' + code.value.slice(p); emit(); return; }
    restore();
    document.execCommand('insertHTML', false, html + '<p><br></p>');
    emit();
  };
  return box;
}
// Налаштування фото. Опис, вирівнювання, розмір і заміна, як у WordPress
function askImage(o) {
  return new Promise((res) => {
    let src = o.src;
    const { el, close } = modal(`<h3>${o.edit ? 'Редагувати фото' : 'Параметри фото'}</h3><div class="wpe-dlg"><div class="wpe-dlg-pic" style="background-image:url('${esc(src)}')"></div><div>
      <div class="f"><label for="imA">Опис фото</label><input class="in" id="imA" placeholder="Що на фото" value="${esc(o.alt)}"><div class="hint">Необов\'язково. Кілька слів про фото для пошуку Google</div></div>
      <div class="f"><label>Вирівнювання</label><div class="wpe-sizes">${IMG_ALIGN.map(([k, l]) => `<label><input type="radio" name="imL" value="${k}"${k === o.align ? ' checked' : ''}> ${l}</label>`).join('')}</div></div>
      <div class="f"><label>Розмір</label><div class="wpe-sizes">${IMG_W.map(([k, l]) => `<label><input type="radio" name="imS" value="${k}"${Number(k) === Math.round(o.width) ? ' checked' : ''}> ${l}</label>`).join('')}<label><input type="radio" name="imS" value="${o.width}"${IMG_W.some(([k]) => Number(k) === Math.round(o.width)) ? '' : ' checked'}> Свій, ${Math.round(o.width)}%</label></div><div class="hint">Розмір також можна змінити в тексті, якщо потягнути за кутик фото. На телефоні фото завжди на всю ширину</div></div>
      ${o.edit ? '<button type="button" class="btn btn-sm btn-line" data-rep>Замінити фото</button>' : ''}
    </div></div><div class="dlg-act"><button type="button" class="btn btn-line" data-x>Скасувати</button><button type="button" class="btn btn-red" data-ok>${o.edit ? 'Зберегти' : 'Вставити в статтю'}</button></div>`, { wide: true });
    const rep = $('[data-rep]', el);
    if (rep) rep.onclick = async () => { const u = await pickMedia('image', ART_IMG); if (u) { src = u; $('.wpe-dlg-pic', el).style.backgroundImage = `url('${u}')`; } };
    $('[data-x]', el).onclick = () => { close(); res(null); };
    $('[data-ok]', el).onclick = () => { const v = { src, alt: $('#imA', el).value.trim(), align: ($('input[name="imL"]:checked', el) || {}).value || '', width: Number(($('input[name="imS"]:checked', el) || {}).value) || 100 }; close(); res(v); };
  });
}
// Абзаци, що опинились всередині заголовка чи абзацу, виносимо назовні. Працює і в редакторі, і перед збереженням
function fixBlocksDom(root, splitBr) {
  const BL = /^(P|H2|H3|UL|OL|FIGURE|BLOCKQUOTE|HR|DIV)$/;
  const isBr = (n) => n && n.nodeName === 'BR';
  const blank = (n) => n && n.nodeType === 3 && !n.textContent.trim();
  let changed = false;
  const split = (el) => {
    const out = []; let cur = [];
    const flush = () => {
      while (cur.length && (isBr(cur[cur.length - 1]) || blank(cur[cur.length - 1]))) cur.pop();
      while (cur.length && (isBr(cur[0]) || blank(cur[0]))) cur.shift();
      if (cur.length) { const e = el.cloneNode(false); cur.forEach((c) => e.append(c)); out.push(e); }
      cur = [];
    };
    const kids = [...el.childNodes];
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i];
      if (k.nodeType === 1 && BL.test(k.nodeName)) { changed = true; flush(); if (/^(P|H2|H3|DIV)$/.test(k.nodeName)) { const t = k.nodeName === 'DIV' ? document.createElement(el.nodeName === 'P' ? 'p' : 'p') : null; if (t) { [...k.childNodes].forEach((c) => t.append(c)); out.push(...split(t)); } else out.push(...split(k)); } else out.push(k); continue; }
      if (splitBr && el.nodeName === 'P' && isBr(k)) { let j = i + 1; while (j < kids.length && blank(kids[j])) j++; if (isBr(kids[j])) { changed = true; flush(); i = j; continue; } }
      cur.push(k);
    }
    flush();
    return out;
  };
  [...root.children].forEach((el) => {
    if (!/^(P|H2|H3)$/.test(el.nodeName)) return;
    const hasBlock = [...el.children].some((c) => BL.test(c.nodeName));
    if (!hasBlock && !(splitBr && el.nodeName === 'P' && /<br>\s*<br>/i.test(el.innerHTML))) return;
    const parts = split(el);
    if (!parts.length) parts.push(Object.assign(el.cloneNode(false), { innerHTML: '<br>' }));
    el.replaceWith(...parts);
  });
  return changed;
}
// Чистимо вставлений текст до простої розмітки
function cleanHtml(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const ok = { P: 1, H2: 1, H3: 1, STRONG: 1, B: 1, EM: 1, I: 1, UL: 1, OL: 1, LI: 1, A: 1, BR: 1, FIGURE: 1, IMG: 1, BLOCKQUOTE: 1, FIGCAPTION: 1, HR: 1, U: 1 };
  const map = { H1: 'H2', H4: 'H3', H5: 'H3', H6: 'H3', DIV: 'P' };
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) return;
      if (n.nodeType !== 1) return n.remove();
      walk(n);
      let tag = map[n.tagName] || n.tagName;
      if (['SCRIPT', 'STYLE', 'META', 'LINK', 'IFRAME', 'OBJECT'].includes(tag)) return n.remove();
      if (!ok[tag]) { n.replaceWith(...n.childNodes); return; }
      if (tag !== n.tagName) { const r = doc.createElement(tag); r.append(...n.childNodes); n.replaceWith(r); n = r; }
      const ta = /^(P|H2|H3|LI|BLOCKQUOTE)$/.test(tag) ? ((n.getAttribute('style') || '').match(/text-align:\s*(left|center|right)/) || [])[1] || (n.getAttribute('align') || '').match(/^(center|right)$/)?.[0] : null;
      [...n.attributes].forEach((a) => { if (!((tag === 'A' && a.name === 'href') || (tag === 'IMG' && (a.name === 'src' || a.name === 'alt')) || (tag === 'FIGURE' && (a.name === 'class' || a.name === 'style')))) n.removeAttribute(a.name); });
      if (ta && ta !== 'left') n.setAttribute('style', 'text-align:' + ta);
      if (tag === 'FIGURE') { const cl = (n.getAttribute('class') || '').split(/\s+/).filter((x) => /^(sz-[sml]|al-[lcr])$/.test(x)).join(' '); if (cl) n.setAttribute('class', cl); else n.removeAttribute('class'); const fw = parseFloat((n.getAttribute('style') || '').match(/width:\s*([\d.]+)%/)?.[1]); if (fw > 0 && fw <= 100) n.setAttribute('style', 'width:' + fw + '%'); else n.removeAttribute('style'); }
      if (tag === 'A' && /^\s*javascript:/i.test(n.getAttribute('href') || '')) n.removeAttribute('href');
    });
  };
  const root = doc.body.firstChild;
  walk(root);
  fixBlocksDom(root, true);
  // Текст без абзацу загортаємо в абзац
  let buf = [];
  const flush = (before) => { if (!buf.length) return; const p = doc.createElement('p'); root.insertBefore(p, before); buf.forEach((n) => p.append(n)); buf = []; };
  [...root.childNodes].forEach((n) => { const inl = n.nodeType === 3 || ['STRONG', 'B', 'EM', 'I', 'A', 'BR'].includes(n.tagName); if (inl) { if (n.nodeType === 3 && !n.textContent.trim() && !buf.length) return n.remove(); buf.push(n); } else flush(n); });
  flush(null);
  return root.innerHTML.replace(/<p>(\s|&nbsp;|<br>)*<\/p>/g, '').trim();
}

/* ---------------- Статті ---------------- */
function slugify(s) {
  const TR = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia', ы: 'y', э: 'e', ё: 'io', ъ: '' };
  return String(s || '').toLowerCase().replace(/[*~]/g, '').split('').map((c) => (c in TR ? TR[c] : c)).join('').replace(/['’ʼ`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
}
function renderPosts(box) {
  if (S.postId) { const p = S.content.posts.find((x) => x.id === S.postId); if (p) return renderPost(box, p); S.postId = null; }
  const posts = S.content.posts;
  box.insertAdjacentHTML('beforeend', `<div class="ed-h"><h2>Статті</h2><button class="btn btn-red" id="newPost">+ Нова стаття</button></div><p class="ed-desc">Порядок тут такий самий, як у блозі. Нова стаття з'являється першою</p>`);
  // Заплановані статті. Найближча зверху
  const plans = posts.filter((p) => p.published !== false && kyivAt(p) > Date.now()).sort((x, y) => kyivAt(x) - kyivAt(y));
  const pl = document.createElement('div'); pl.className = 'plans';
  pl.innerHTML = `<h3>Заплановані${plans.length ? ` <span class="pill plan">${plans.length}</span>` : ''}</h3>` + (plans.length ? '' : '<div class="hint">Запланованих статей немає. Щоб запланувати, відкрийте статтю і в блоці «Публікація» поставте майбутню дату і час</div>');
  plans.forEach((p) => {
    const pubP = S.published.content.posts.find((x) => x.id === p.id);
    const live = pubP && pubP.published !== false && kyivAt(pubP) === kyivAt(p);
    const r = document.createElement('div'); r.className = 'plan-row';
    r.innerHTML = `<div><b>${esc(kyivLabel(p))}</b><span>${esc(plain(p.title) || 'Без назви')}</span>${live ? '' : '<small>Ще не збережено на сайті. Відкрийте статтю і натисніть «Запланувати»</small>'}</div>
      <div class="acts"><button type="button" class="btn btn-sm btn-line" data-open>Змінити час</button><button type="button" class="btn btn-sm" data-now>Опублікувати зараз</button></div>`;
    $('[data-open]', r).onclick = () => go('posts', p.id);
    $('[data-now]', r).onclick = () => publishNow(p);
    pl.append(r);
  });
  box.append(pl);
  const lost = S.published.content.posts.filter((x) => !posts.some((y) => y.id === x.id));
  if (lost.length) {
    const lb = document.createElement('div'); lb.className = 'plans lost';
    lb.innerHTML = '<h3>Видалені тут, але ще є на сайті</h3><div class="hint">Ці статті прибрали в адмінці, але зміну не опублікували. Поверніть статтю, щоб редагувати її, або приберіть із сайту</div>';
    lost.forEach((x) => {
      const r = document.createElement('div'); r.className = 'plan-row';
      r.innerHTML = `<div><span>${esc(plain(x.title) || 'Без назви')}</span></div><div class="acts"><button type="button" class="btn btn-sm btn-line" data-back>Повернути в адмінку</button><button type="button" class="btn btn-sm" data-rm>Прибрати з сайту</button></div>`;
      $('[data-back]', r).onclick = () => { const i = S.published.content.posts.findIndex((y) => y.id === x.id); posts.splice(Math.min(i, posts.length), 0, clone(x)); changed({ now: true }); renderSection(); toast('Статтю повернуто'); };
      $('[data-rm]', r).onclick = async () => { if (!(await sure('Прибрати статтю «' + (plain(x.title) || 'Без назви') + '» з сайту?'))) return; await removePostNow(x.id); renderSection(); };
      lb.append(r);
    });
    box.append(lb);
  }
  const list = document.createElement('div');
  list.className = 'posts';
  if (!posts.length) list.innerHTML = '<div class="empty">Статей поки немає</div>';
  posts.forEach((p, i) => {
    const pubP = S.published.content.posts.find((x) => x.id === p.id);
    const when = kyivAt(p);
    const state = p.published === false ? '<span class="pill drf">Чернетка</span>' : !pubP ? '<span class="pill red">Нова, не опублікована</span>' : when > Date.now() ? '<span class="pill plan">Заплановано</span>' : '<span class="pill pub">На сайті</span>';
    const el = document.createElement('div');
    el.className = 'pcard';
    el.innerHTML = `<span class="pic" style="${p.cover ? `background-image:url('${esc(p.cover)}')` : ''}"></span><div><h4>${esc(plain(p.title) || 'Без назви')}</h4><small>${state}${p.date ? `<span>${esc(kyivLabel(p))}</span>` : ''}</small></div>
      <div class="ord"><button type="button" class="icon-btn" data-a="up" title="Вище" ${i ? '' : 'disabled'}>${ICON.up}</button><button type="button" class="icon-btn" data-a="down" title="Нижче" ${i < posts.length - 1 ? '' : 'disabled'}>${ICON.down}</button></div>`;
    el.onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return go('posts', p.id);
      const j = a === 'up' ? i - 1 : i + 1;
      [posts[i], posts[j]] = [posts[j], posts[i]];
      changed({ now: true }); renderSection();
    };
    list.append(el);
  });
  box.append(list);
  $('#newPost').onclick = () => {
    const id = Math.random().toString(36).slice(2, 10);
    posts.unshift({ id, slug: 'nova-stattia-' + id.slice(0, 4), published: true, date: kyivNow().date, time: kyivNow().time, title: '', excerpt: '', cover: '', coverAlt: '', body: '', ctaLabel: '', ctaUrl: '', seoTitle: '', seoDescription: '' });
    changed({ now: true });
    go('posts', id);
  };
}
function renderPost(box, p) {
  // Форма як у WordPress. Заголовок, посилання, короткий опис, головне фото, повний опис і публікація
  box.insertAdjacentHTML('beforeend', `<a href="#posts" class="back ul" id="toPosts">${ICON.back}<span>Усі статті</span></a><div class="ed-h"><h2>${esc(plain(p.title) || 'Нова стаття')}</h2></div>`);
  $('#toPosts').onclick = (e) => { e.preventDefault(); go('posts'); };
  let autoSlug = !p.title || p.slug === slugify(p.title) || /^nova-stattia-/.test(p.slug);
  const host = location.host.replace(/^www\./, '');
  const perm = document.createElement('div');
  perm.className = 'perm';
  const drawPerm = (edit) => {
    perm.innerHTML = edit
      ? `<span>Постійне посилання</span><span class="perm-url">${esc(host)}/blog/</span><input class="in" value="${esc(p.slug)}" spellcheck="false"><button type="button" class="btn btn-sm" data-ok>Готово</button><button type="button" class="btn btn-sm btn-line" data-x>Скасувати</button>`
      : `<span>Постійне посилання</span><a class="perm-url" href="/blog/${esc(p.slug)}" target="_blank" rel="noopener">${esc(host)}/blog/<b>${esc(p.slug)}</b>/</a><button type="button" class="btn btn-sm btn-line" data-ed>Редагувати</button>`;
    if (edit) {
      const inp = $('input', perm); inp.focus(); inp.select();
      const ok = () => { const v = slugify(inp.value) || p.slug; if (v !== p.slug) { p.slug = v; autoSlug = false; S.previewPath = '/blog/' + v; changed(); } drawPerm(false); };
      $('[data-ok]', perm).onclick = ok; $('[data-x]', perm).onclick = () => drawPerm(false);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } if (e.key === 'Escape') drawPerm(false); });
    } else $('[data-ed]', perm).onclick = () => drawPerm(true);
  };
  drawPerm(false);
  const groups = [
    { cls: 'post-main', fields: [
      { t: 'heading', k: 'title', label: 'Заголовок', noColor: true, hint: 'Показується і в картці в блозі, і на сторінці статті. Enter переносить рядок у картці', onInput: (v) => {
        $('.ed-h h2', box).textContent = plain(v) || 'Нова стаття';
        if (autoSlug) { p.slug = slugify(v) || p.slug; S.previewPath = '/blog/' + p.slug; drawPerm(false); }
      } },
      { t: 'textarea', k: 'excerpt', label: 'Короткий опис', max: 320, cls: 'short', hint: 'Показується лише в картці статті у списку блогу, під заголовком' },
    ] },
    { fields: [
      { t: 'image', k: 'cover', label: 'Головне зображення', ratio: '335/370', px: [335, 370], q: 0.8, hint: 'Фото на картці статті у списку блогу. 335 на 370 пікселів, на телефоні 335 на 310. Обріжеться автоматично по центру' },
    ] },
    { fields: [{ t: 'rich', k: 'body', label: 'Повний опис' }] },
  ];
  groups.forEach((g, i) => { const el = renderGroup(g, p); if (g.cls) el.classList.add(g.cls); box.append(el); if (i === 0) $('.f, .fld, div', el) && el.children[0].after(perm); });
  // Публікація. Видимість, дата і видалення, як у правій колонці WordPress
  const pub = renderGroup({ group: 'Публікація', fields: [
    { t: 'toggle', k: 'published', label: 'Показувати на сайті', hint: 'Вимкніть, щоб сховати статтю з блогу', onInput: () => {} },
    { row: [{ t: 'date', k: 'date', label: 'Дата публікації', onInput: () => planNote() }, { t: 'time', k: 'time', label: 'Час', onInput: () => planNote() }] },
  ] }, p);
  // Планування як у WordPress. Майбутня дата означає, що стаття з'явиться на сайті сама в цей час
  const plan = document.createElement('div'); plan.className = 'hint';
  const planNote = () => {
    const t = kyivAt(p);
    plan.innerHTML = p.published === false ? 'Стаття вимкнена і на сайті не показується'
      : t > Date.now() ? `<b style="color:#f2c94c">Заплановано на ${esc(kyivLabel(p))}</b>. Натисніть «Запланувати», і в цей час стаття з'явиться в блозі сама`
      : 'Час за Києвом. Щоб запланувати статтю, поставте майбутню дату і час, тоді вона з\'явиться на сайті сама. Сама дата на сайті не показується, вона потрібна для порядку і для Google';
  };
  planNote(); pub.append(plan);
  const acts = document.createElement('div'); acts.className = 'pub-acts';
  acts.innerHTML = '<button type="button" class="btn btn-red" data-now>Опублікувати зараз</button><button type="button" class="btn btn-line" data-plan>Запланувати</button>';
  $('[data-now]', acts).onclick = () => publishNow(p);
  $('[data-plan]', acts).onclick = () => {
    if (kyivAt(p) <= Date.now()) {
      // Минула дата. Ставимо завтра на 10:00, далі можна змінити
      const t = new Date(Date.now() + 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Kyiv' });
      p.date = t; p.time = '10:00'; p.published = true; changed({ now: true }); renderSection();
      toast('Оберіть дату і час виходу, потім ще раз натисніть «Запланувати»');
      setTimeout(() => { const i = document.querySelector('.ed input[type=date]') || document.querySelector('input[type=date]'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }, 50);
      return;
    }
    p.published = true; changed({ now: true }); doPublish();
  };
  pub.append(acts);
  pub.addEventListener('input', () => setTimeout(planNote));
  pub.addEventListener('change', () => setTimeout(planNote));
  const del = document.createElement('button');
  del.className = 'btn btn-line'; del.style.cssText = 'justify-self:start;color:#ff7a84'; del.textContent = 'Видалити статтю';
  del.onclick = async () => {
    if (!(await sure('Видалити статтю «' + (plain(p.title) || 'Без назви') + '»? Вона одразу зникне з сайту'))) return;
    go('posts'); await removePostNow(p.id); renderSection();
  };
  pub.append(del);
  box.append(pub);
}

/* ---------------- Історія ---------------- */
async function renderHistory(box) {
  box.insertAdjacentHTML('beforeend', `<div class="ed-h"><h2>Історія змін</h2></div><p class="ed-desc">${esc(SEC.history.desc)}. Зберігаються останні 50 публікацій</p><div class="hist" id="hist"><div class="empty">Завантаження</div></div>`);
  let items;
  try { items = (await api('/api/history')).items; } catch (e) { $('#hist').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (S.section !== 'history') return;
  const h = $('#hist');
  if (!items.length) { h.innerHTML = '<div class="empty">Ще не було жодної публікації. Після першої тут з\'явиться запис</div>'; return; }
  h.innerHTML = items.map((it, i) => `<div class="hrow${i === 0 ? ' cur' : ''}"><div><b>${esc(fmtDate(it.at, true))}</b> ${i === 0 ? '<span class="pill pub">Зараз на сайті</span>' : ''}<small>${esc(it.note || 'Без опису')} · ${esc(it.by || '')}</small></div>
    <div class="acts"><button class="btn btn-sm btn-line" data-view="${it.id}">Переглянути</button>${i ? `<button class="btn btn-sm" data-back="${it.id}">Повернути</button>` : ''}</div></div>`).join('');
  $$('[data-view]', h).forEach((b) => (b.onclick = () => viewVersion(items.find((x) => x.id === b.dataset.view))));
  $$('[data-back]', h).forEach((b) => (b.onclick = () => restoreVersion(items.find((x) => x.id === b.dataset.back))));
}
async function viewVersion(it) {
  try {
    const v = await api('/api/history?id=' + encodeURIComponent(it.id));
    S.viewVersion = v;
    S.previewPath = '/';
    const bn = $('#pvBanner');
    bn.hidden = false;
    bn.innerHTML = `<span>Ви переглядаєте версію від ${esc(fmtDate(it.at, true))}</span><button class="btn btn-sm" data-back>Повернути її на сайт</button><button class="btn btn-sm btn-line" data-close>Закрити</button>`;
    $('[data-close]', bn).onclick = closeVersion;
    $('[data-back]', bn).onclick = () => restoreVersion(it);
    if (innerWidth <= 1080) $('#app').classList.add('pv-open');
    refreshPreview(true);
  } catch (e) { toast(e.message, true); }
}
function closeVersion() { S.viewVersion = null; $('#pvBanner').hidden = true; refreshPreview(true); }
async function restoreVersion(it) {
  const prevSite = clone(S.published.content), prevDraft = clone(S.content);
  try {
    const r = await api('/api/history', { method: 'POST', body: JSON.stringify({ id: it.id }) });
    clearTimeout(saveTimer); saveTimer = null;
    S.published = r.published; S.content = clone(r.published.content); S.draftAt = null;
    S.viewVersion = null; $('#pvBanner').hidden = true;
    undoToast('Версію від ' + fmtDate(it.at, true) + ' повернуто на сайт', async () => {
      try { const r2 = await api('/api/content', { method: 'POST', body: JSON.stringify({ content: prevSite, note: 'Скасовано повернення версії' }) }); S.published = r2.published; } catch (e) { toast(e.message, true); return; }
      S.content = prevDraft; await saveDraft(); renderSide(); renderSection(); updateStatus(); refreshPreview(true);
    });
    renderSide(); renderSection(); updateStatus(); refreshPreview(true);
  } catch (e) { toast(e.message, true); }
}

/* ---------------- Медіатека ---------------- */
async function renderMedia(box) {
  box.insertAdjacentHTML('beforeend', `<div class="ed-h"><h2>Медіатека</h2></div><p class="ed-desc">${esc(SEC.media.desc)}. Великі фото автоматично зменшуються. Максимальний розмір файлу 30 МБ</p>
    <div class="drop" id="drop">Перетягніть файли сюди або <button class="link-btn ul" type="button" id="pick">оберіть на комп'ютері</button></div><div class="media" id="mgrid" style="margin-top:14px"></div>`);
  const draw = async () => {
    let items;
    try { items = (await api('/api/media')).items; } catch (e) { $('#mgrid').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    if (S.section !== 'media') return;
    const g = $('#mgrid');
    g.innerHTML = items.length ? items.map((m, i) => `<div class="mcell" data-i="${i}" title="${esc(m.name)}" style="${m.type.startsWith('image') ? `background-image:url('${esc(m.url)}')` : ''}">${m.type.startsWith('video') ? `<video src="${esc(m.url)}" muted preload="metadata"></video>` : ''}<button class="icon-btn danger del" data-del="${i}" title="Видалити">${ICON.del}</button><span>${esc(m.name)}</span></div>`).join('') : '<div class="empty" style="grid-column:1/-1">Ще нічого не завантажено</div>';
    $$('.mcell', g).forEach((c) => (c.onclick = async (e) => {
      const m = items[c.dataset.i];
      if (e.target.closest('[data-del]')) {
        if (!(await sure('Видалити файл? Якщо він стоїть на сайті, там буде порожнє місце'))) return;
        try { await api('/api/media?url=' + encodeURIComponent(m.url), { method: 'DELETE' }); draw(); toast('Файл видалено'); } catch (er) { toast(er.message, true); }
        return;
      }
      try { await navigator.clipboard.writeText(m.url); toast('Посилання на файл скопійовано'); } catch { toast(m.url); }
    }));
  };
  const up = async (files) => {
    for (const f of files) { try { await uploadFile(f); } catch (e) { toast(e.message, true); } }
    toast('Готово'); draw();
  };
  $('#pick').onclick = () => chooseFile('image/*,video/mp4,video/webm', up, true);
  dropTarget($('#drop'), up);
  draw();
}

/* ---------------- Адміністратори ---------------- */
async function renderAdmins(box) {
  box.insertAdjacentHTML('beforeend', `<div class="ed-h"><h2>Адміністратори</h2></div><p class="ed-desc">${esc(SEC.admins.desc)}. Людина входить зі свого Google-акаунта з цією поштою</p>
    <div class="group"><h3>Додати адміністратора</h3><form class="add-row" id="addAdm"><input class="in" type="email" placeholder="name@gmail.com" required><button class="btn btn-red">Додати</button></form></div><div class="hist" id="adms"></div>`);
  let isMain = false;
  const draw = (items, me) => {
    $('#adms').innerHTML = items.map((a) => `<div class="arow"><span class="av" style="${a.picture ? `background-image:url('${esc(a.picture)}')` : ''}">${a.picture ? '' : esc(a.email[0])}</span>
      <div style="min-width:0"><b>${esc(a.name || a.email)}</b> ${a.main ? '<span class="pill pub">Головний власник</span>' : a.owner ? '<span class="pill pub">Власник</span>' : ''} ${a.email === me ? '<span class="pill drf">Це ви</span>' : ''}<small>${esc(a.email)} · ${a.lastLogin ? 'останній вхід ' + esc(fmtDate(a.lastLogin)) : 'ще не входив'}</small></div>
      ${a.main || a.email === me || (a.owner && !isMain) ? '<span></span>' : `<button class="icon-btn danger" data-rm="${esc(a.email)}" title="Забрати доступ">${ICON.del}</button>`}</div>`).join('');
    $$('[data-rm]', $('#adms')).forEach((b) => (b.onclick = async () => {
      if (!(await sure('Забрати доступ до адмінки у ' + b.dataset.rm + '?'))) return;
      try { const r = await api('/api/admins?email=' + encodeURIComponent(b.dataset.rm), { method: 'DELETE' }); draw(r.items, me); toast('Доступ забрано'); } catch (e) { toast(e.message, true); }
    }));
  };
  let me;
  try { const r = await api('/api/admins'); me = r.me; isMain = Boolean(r.isMain); draw(r.items, me); } catch (e) { toast(e.message, true); }
  $('#addAdm').onsubmit = async (e) => {
    e.preventDefault();
    const i = $('input', e.target);
    try { const r = await api('/api/admins', { method: 'POST', body: JSON.stringify({ email: i.value }) }); i.value = ''; draw(r.items, me); toast('Адміністратора додано'); } catch (er) { toast(er.message, true); }
  };
}

/* ---------------- Перегляд ---------------- */
const PATH_NAMES = (p) => p === '/' ? 'Головна' : p.startsWith('/blog?') ? 'Блог, сторінка ' + p.split('=')[1] : p === '/blog' ? 'Блог' : p.startsWith('/blog/') ? 'Стаття ' + (plain((S.content.posts.find((x) => '/blog/' + x.slug === p) || {}).title) || p) : p;
function syncPreviewTarget() {
  const s = SEC[S.section];
  let path = s.path || S.previewPath;
  if (S.section === 'posts' && S.postId) { const p = S.content.posts.find((x) => x.id === S.postId); if (p) path = '/blog/' + p.slug; }
  const anchor = s.anchor;
  if (path !== S.previewPath) { S.previewPath = path; S.pendingAnchor = anchor; refreshPreview(true); }
  else if (anchor) frontFrame().contentWindow.postMessage({ zbScrollTo: anchor, smooth: true }, '*');
}
let front = 'pvA', lastScroll = 0, pvSeq = 0;
const frontFrame = () => $('#' + front);
async function refreshPreview(resetScroll) {
  if (!S.content) return;
  if (innerWidth <= 1080 && !$('#app').classList.contains('pv-open')) return;
  const seq = ++pvSeq;
  const content = S.viewVersion ? S.viewVersion.content : S.content;
  $('#pvPath').textContent = PATH_NAMES(S.previewPath);
  const stage = $('#pvStage');
  let spin = $('.pv-load', stage); if (!spin) { spin = document.createElement('div'); spin.className = 'pv-load'; stage.append(spin); }
  try {
    const r = await fetch('/api/preview', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content, path: S.previewPath }) });
    if (r.status === 401) return showLogin();
    const html = await r.text();
    if (seq !== pvSeq) return;
    const back = front === 'pvA' ? 'pvB' : 'pvA';
    const bf = $('#' + back);
    const keepY = resetScroll ? 0 : lastScroll;
    const anchor = S.pendingAnchor; S.pendingAnchor = null;
    bf.onload = () => {
      if (seq !== pvSeq) return;
      const w = bf.contentWindow;
      if (anchor) w.postMessage({ zbScrollTo: anchor }, '*'); else w.postMessage({ zbScrollY: keepY }, '*');
      setTimeout(() => {
        if (seq !== pvSeq) return;
        bf.classList.remove('back'); frontFrame().classList.add('back'); front = back;
        spin.remove();
      }, 120);
    };
    bf.srcdoc = html;
  } catch { spin.remove(); }
}
function onFrameMessage(e) {
  const d = e.data || {};
  if (e.source !== frontFrame().contentWindow) return;
  if (typeof d.zbScroll === 'number') lastScroll = d.zbScroll;
  if (d.zbPreviewNav) {
    const h = d.zbPreviewNav;
    if (/^https?:/i.test(h)) return window.open(h, '_blank', 'noopener');
    const u = new URL(h, location.origin);
    if (u.origin !== location.origin) return;
    const path = u.pathname.replace(/\/$/, '') + u.search || '/';
    S.previewPath = path || '/';
    S.pendingAnchor = u.hash ? u.hash.slice(1) : null;
    refreshPreview(true);
  }
}
function setDevice(d) {
  S.device = d; localStorage.setItem('zb-dev', d);
  $$('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.dev === d));
  $('#preview').classList.toggle('mobile', d === 'mobile');
  layoutPreview();
}
function layoutPreview() {
  const st = $('#pvStage'), box = $('#pvBox');
  const W = st.clientWidth, H = st.clientHeight;
  if (!W) return;
  if (S.device === 'mobile') {
    const w = 390, h = 844, k = Math.min(1, (H - 40) / h, (W - 40) / w);
    box.style.width = w + 'px'; box.style.height = h + 'px';
    box.style.transform = `translateX(-50%) scale(${k})`;
  } else {
    const w = Math.max(W, 1440), k = W / w;
    box.style.width = w + 'px'; box.style.height = H / k + 'px';
    box.style.transform = `translateX(-50%) scale(${k})`;
  }
}

boot();
