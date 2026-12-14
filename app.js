import {
  WEEKDAYS, DEFAULT_PLAN, dayKey, fromKey, shift, validDay, weekStart, planAt, isPaused, isDue, isScheduled, isReminderDue,
  completedBetween, countAt, markDone, recordCount, updatePlan, setPause, setDayPlan
} from './habit-model.js';
import { readBackup } from './backup.js';
import { createDockMotion } from './dock-motion.js';
import { STORAGE_KEY, decodeSnapshot, readLocalSnapshot, loadSnapshot, persistSnapshot } from './state-store.js';

const icons = {
  sprout: '<path d="M12 21v-8c0-5 3-8 8-9 0 6-3 10-8 10m0 2c0-4-3-7-8-7 0 5 3 8 8 8M7 21h10"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  chart: '<path d="M4 4v16h16M9 15v2m5-7v7m5-12v12"/>',
  settings: '<path d="m9 3-.8 2.8-2.7.8L3 9l2 3-2 3 2.5 2.4 2.7.8L9 21h6l.8-2.8 2.7-.8L21 15l-2-3 2-3-2.5-2.4-2.7-.8L15 3z"/><circle cx="12" cy="12" r="3"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m5 5h.01m3.99 0h.01m3.99 0h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  pause: '<path d="M9 5v14m6-14v14"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M10 18.5h4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  circleCheck: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  flame: '<path d="M12 22c4 0 7-3 7-7 0-3-1.6-5.3-3.6-7-.2 1.8-1 2.6-2 3C14 6 11 3 9 2c.4 3.5-.8 5-2.4 7C5.4 10.5 5 12 5 15c0 4 3 7 7 7Z"/><path d="M12 22c2 0 3.5-1.5 3.5-3.5 0-1.5-1-2.7-2.6-4-.4 2.5-4.4 2.7-4.4 4a3.5 3.5 0 0 0 3.5 3.5Z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  star: '<path d="m12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.6l6.2-.9L12 3Z"/>',
  snowflake: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M5 10l4-1-1-4m11 9-4 1 1 4M5 14l4 1-1 4m11-9-4-1 1-4"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  water: '<path d="M12 3C9.3 7.2 6 10.2 6 14a6 6 0 0 0 12 0c0-3.8-3.3-6.8-6-11Z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
  book: '<path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14"/>',
  movement: '<path d="M3 13h4l3-7 4 12 3-6h4"/>',
  leaf: '<path d="M20 4C8 3 3 8 5 15s14 7 15-11ZM4 20l10-10"/>',
  moon: '<path d="M20.8 15a8.6 8.6 0 0 1-11.7-11 8.7 8.7 0 1 0 11.7 11Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  pencil: '<path d="m13.5 6.5 4 4M4 20l4.4-1L20 7.3 16.7 4 5 15.6 4 20Z"/>',
  left: '<path d="m14 6-6 6 6 6"/>',
  right: '<path d="m10 6 6 6-6 6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] ?? icons.sprout}</svg>`;
const escapeHtml = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const $ = selector => document.querySelector(selector);
const addDays = (date, offset) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset, 12);
const formatDate = (date, options) => new Intl.DateTimeFormat('ru-RU', options).format(date);
const capitalize = text => text[0].toUpperCase() + text.slice(1);
const today = () => dayKey();
const habitIcons = { water:'Вода', book:'Книга', movement:'Движение', leaf:'Лист', moon:'Луна', sun:'Солнце', sprout:'Росток', target:'Цель' };
const iconColors = { water:'mist', book:'rose', movement:'sand', leaf:'sage', moon:'lilac', sun:'sand', sprout:'sage', target:'rose' };
const initHabit = habit => ({ plans: [], counts: {}, pauses: [], overrides: {}, reminder: '', ...habit });

function exampleHabits() {
  const now = new Date();
  const created = dayKey(addDays(now, -18));
  return [
    ['Выпить стакан воды', 'Сразу после пробуждения', 'water', [0,1,2,3,4,5,8,9,10,12,16,17]],
    ['Читать 10 страниц', 'В любое удобное время', 'book', [0,1,2,3,5,8,9,10,16]],
    ['Сделать разминку', '10 минут движения', 'movement', [1,2,3,5,8,9,16]],
    ['Выйти на прогулку', 'Хоть на 15 минут', 'leaf', [1,2,4,5,9,16]],
    ['Отложить телефон перед сном', 'За 30 минут до сна', 'moon', [1,3,4,5,9,16]]
  ].map(([name, detail, symbol, days], index) => ({
    id: 'example-' + index, name, detail, symbol, created, example: true,
    done: days.map(offset => dayKey(addDays(now, -offset)))
  }));
}

function hydrate(snapshot) {
  const favoriteDates = Array.isArray(snapshot.favoriteDates) ? [...new Set(snapshot.favoriteDates.filter(validDay))] : [];
  return { ...snapshot, favoriteDates, habits: snapshot.habits.map(initHabit) };
}

const saved = await loadSnapshot();
let state = hydrate(saved ?? { habits: exampleHabits(), reminder: { enabled: false, time: '20:00' } });
let selected = today();
let calendarDate = fromKey(selected);
let editing = null;
let toastTimer;
let reminderBusy = false;
let observedDay = today();
let confirmingRemoval = null;
let counting = null;
let calendarExpanded = false;
let habitPeriod = 7;
let progressWeek = 0;
let pendingRestore = null;
const habitDialog = $('#habit-dialog');
const deleteDialog = $('#delete-dialog');
const manageDialog = $('#manage-dialog');
const planningDialog = $('#planning-dialog');
async function save(options) {
  const snapshot = state;
  const pending = persistSnapshot(snapshot, options);
  const version = snapshot.savedAt;
  const stored = await pending;
  if (state === snapshot && state.savedAt === version) $('#storage-warning').hidden = stored;
  return stored;
}

async function saveHabits() {
  const stored = await save();
  if (stored) queueReminderSync();
  return stored;
}
void save({ restore: true });
document.querySelectorAll('[data-icon]').forEach(node => node.innerHTML = icon(node.dataset.icon));
const themeSwitch = $('#theme-switch');
const native = window.ritmAndroid;

function applyTheme() {
  const night = state.theme === 'night';
  document.documentElement.dataset.theme = night ? 'night' : 'day';
  document.querySelector('meta[name="theme-color"]').content = night ? '#111E1C' : '#1C2733';
  themeSwitch.setAttribute('aria-checked', String(night));
  void native?.call?.('theme', night ? 'night' : 'day').catch(() => {});
}

themeSwitch.addEventListener('click', () => {
  state.theme = state.theme === 'night' ? 'day' : 'night';
  applyTheme();
  void save();
});

function toast(message, duration = 3400) {
  const node = $('#toast');
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, duration);
}

function progress(key) {
  const habits = state.habits.filter(habit => isDue(habit, key));
  const completed = habits.filter(habit => habit.done.includes(key)).length;
  const activity = completed > 0 || habits.some(habit => planAt(habit, key).goal && countAt(habit, key) > 0);
  return { habits, completed, activity, percent: habits.length ? Math.round(completed / habits.length * 100) : 0 };
}

function streak() {
  const first = state.habits.reduce((earliest, habit) =>
    habit.done.reduce((start, date) => date < start ? date : start, earliest), today());
  let date = today();
  if (!progress(date).completed) date = shift(date, -1);
  let count = 0;
  while (date >= first) {
    const { completed, habits } = progress(date);
    if (completed) count++;
    else if (habits.length) break;
    date = shift(date, -1);
  }
  return count;
}

function pluralForm(value, cases) {
  if (value % 100 >= 11 && value % 100 <= 14) return cases[2];
  return cases[value % 10 === 1 ? 0 : value % 10 >= 2 && value % 10 <= 4 ? 1 : 2];
}

const pluralDays = value => pluralForm(value, ['день', 'дня', 'дней']);
const pluralMarks = value => pluralForm(value, ['отметка', 'отметки', 'отметок']);

const routes = { today: 'Мой день', progress: 'Прогресс', stats: 'Статистика', settings: 'Настройки' };
const currentRoute = () => {
  const route = location.hash.slice(1);
  if (route === 'habits') {
    history.replaceState(history.state, '', '#progress');
    return 'progress';
  }
  return Object.hasOwn(routes, route) ? route : 'today';
};

function summary() {
  const { completed, habits, percent } = progress(today());
  const consecutive = streak();
  return `<div class="summary" aria-label="Итоги на сегодня">
    <article class="card metric">
      <span class="tile sage">${icon('circleCheck')}</span>
      <div><p>Выполнено сегодня</p><div class="metric-value">${completed} <small>из ${habits.length}</small></div></div>
    </article>
    <article class="card metric">
      <span class="tile rose">${icon('flame')}</span>
      <div><p>Текущая серия</p><div class="metric-value">${consecutive} <small>${pluralDays(consecutive)}</small></div></div>
    </article>
    <article class="card metric progress-metric">
      <span class="tile sand">${icon('target')}</span>
      <div><p>Прогресс дня</p><div class="metric-value">${percent}<small>%</small></div></div>
      <svg class="progress-ring" width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="19" pathLength="100" stroke-dasharray="${percent} 100" transform="rotate(-90 24 24)"/>
      </svg>
    </article>
  </div>`;
}

function favoriteButton() {
  const favorite = state.favoriteDates.includes(selected);
  const date = formatDate(fromKey(selected), { day:'numeric', month:'long' });
  return `<button class="icon-button favorite-date-button" type="button" data-favorite-date
    aria-label="Избранная дата, ${date}" aria-pressed="${favorite}"
    title="${favorite ? 'Убрать дату из избранного' : 'Добавить дату в избранное'}">${icon('star')}</button>`;
}

function favoriteStar() {
  return `<span class="calendar-favorite" aria-hidden="true">${icon('star')}</span>`;
}

function calendarView() {
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const length = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, index) => {
    const date = addDays(first, index - offset);
    const key = dayKey(date);
    const active = date.getMonth() === month;
    const status = active ? progress(key) : null;
    const label = formatDate(date, { day:'numeric', month:'long', year:'numeric' });
    const future = key > today();
    const color = future ? (status?.habits.length ? 'planned' : '') :
      status?.percent === 100 ? 'full' : status?.activity ? 'partial' : '';
    const detail = status?.habits.length ? (future ? ', в плане ' + status.habits.length :
      ', выполнено ' + status.completed + ' из ' + status.habits.length) : '';
    const favorite = active && state.favoriteDates.includes(key);
    return `<button class="calendar-day ${color} ${key === selected ? 'selected' : ''} ${key === today() ? 'current' : ''}"
      data-date="${key}" aria-label="${label}${detail}${favorite ? ', избранная дата' : ''}"
      aria-pressed="${key === selected}" ${active ? '' : 'disabled'}>${date.getDate()}${favorite ? favoriteStar() : ''}</button>`;
  }).join('');
  return `<section class="card calendar-card" aria-labelledby="calendar-title">
    <div class="section-title"><div class="winter-heading"><h2 id="calendar-title">Календарь</h2>${winterSlot('calendar')}</div><div class="calendar-favorite-control">
      <span>${formatDate(fromKey(selected), { day:'numeric', month:'long' })}</span>${favoriteButton()}</div></div>
    <div class="month-nav"><strong>${capitalize(formatDate(first, { month:'long', year:'numeric' }).replace(/\s*г\.$/, ''))}</strong>
      <div><button class="icon-button month-button" data-month="-1" aria-label="Предыдущий месяц">${icon('left')}</button>
      <button class="icon-button month-button" data-month="1" aria-label="Следующий месяц">${icon('right')}</button></div>
    </div>
    <div class="calendar-grid">
      ${WEEKDAYS.map(label => `<span class="weekday">${label}</span>`).join('')}
      ${days}
    </div>
    <div class="calendar-legend"><span><i class="full"></i>Всё выполнено</span><span><i class="partial"></i>Частично</span><span><i class="planned"></i>В плане</span></div>
  </section>`;
}

function scheduleLabel(plan) {
  if (plan.schedule === 'once') return 'Разовая привычка';
  if (plan.schedule === 'days') return plan.days.map(day => WEEKDAYS[day]).join(' · ');
  if (plan.schedule === 'weekly') return `${plan.weekly} из 7 дней в неделю`;
  return 'Каждый день';
}

function habitRow(habit, key) {
  const plan = planAt(habit, key);
  const done = habit.done.includes(key);
  const name = escapeHtml(habit.name);
  const count = countAt(habit, key);
  const active = !isPaused(habit, key);
  const future = key > today();
  const placed = habit.overrides[key] === 'include';
  const weekly = plan.schedule === 'weekly' ? `${completedBetween(habit, weekStart(key), key)} / ${plan.weekly} за неделю` : '';
  const countText = `${count} / ${plan.goal}${plan.unit ? ' ' + escapeHtml(plan.unit) : ''}`;
  return `<li class="habit-row ${done ? 'habit-finished' : ''} ${plan.goal && !future ? 'counter-row' : ''}">
    <span class="tile ${iconColors[habit.symbol] || 'sage'}">${icon(habit.symbol)}</span>
    <div class="habit-copy"><strong>${name}</strong>
      ${habit.detail ? `<small>${escapeHtml(habit.detail)}</small>` : ''}
      ${(weekly && !future) || habit.reminder || !active || (placed && future) ? `<div class="row-meta">${weekly && !future ? `<span>${weekly}</span>` : ''}
        ${placed && future ? '<span>На эту дату</span>' : ''}
        ${habit.reminder && active ? `<span>${icon('bell')}${habit.reminder}</span>` : ''}
        ${!active ? '<span>На паузе</span>' : ''}</div>` : ''}
      ${future && plan.goal ? `<small>Цель · ${plan.goal}${plan.unit ? ' ' + escapeHtml(plan.unit) : ''}</small>` : ''}
      ${plan.goal && !future ? `<div class="counter-progress" role="progressbar" aria-label="Цель на день" aria-valuenow="${Math.min(count, plan.goal)}" aria-valuemax="${plan.goal}">
        <span style="width:${Math.min(100, count / plan.goal * 100)}%"></span></div>` : ''}
    </div>
    <button class="icon-button edit-habit" type="button" data-edit="${habit.id}" aria-label="Изменить привычку «${name}»">${icon('pencil')}</button>
    ${future ? `<button class="icon-button unplan-habit" type="button" data-unplan="${habit.id}" aria-label="Убрать «${name}» из плана на этот день" title="Убрать из плана">${icon('minus')}</button>` :
    plan.goal ? `<div class="counter-controls">
      <button type="button" data-step="-1" data-count-id="${habit.id}" aria-label="Уменьшить количество для «${name}»" ${!count || !active ? 'disabled' : ''}>${icon('minus')}</button>
      <button type="button" class="count-display" data-count="${habit.id}" aria-label="Ввести количество для «${name}»" ${!active ? 'disabled' : ''}>${countText}</button>
      <button type="button" data-step="1" data-count-id="${habit.id}" aria-label="Увеличить количество для «${name}»" ${count >= 99999 || !active ? 'disabled' : ''}>${icon('plus')}</button>
    </div>` : `<button class="habit-check ${done ? 'done' : ''}" type="button" data-toggle="${habit.id}" ${active ? '' : 'disabled'}
      aria-pressed="${done}" aria-label="Отметка привычки «${name}»">${done ? icon('check') : ''}</button>`}
  </li>`;
}

function habitsView() {
  const { habits } = progress(selected);
  const future = selected > today();
  const description = selected === today() ? (habits.length && habits.every(habit => habit.example) ? 'Примеры на сегодня' : 'Задачи на сегодня') :
    (future ? 'План на ' : '') + formatDate(fromKey(selected), { day:'numeric', month:'long' });
  const empty = state.habits.length ? 'На этот день ничего не запланировано' : 'Добавьте свою первую привычку';
  return `<section class="card habits-card" id="day-habits" aria-labelledby="habits-heading">
    <div class="habit-heading">
      <div><h2 id="habits-heading">Мои привычки</h2><p>${description}</p></div>
      <div class="habit-actions">
        ${state.habits.length ? `<button class="icon-button manage-button" type="button" data-manage aria-label="Все привычки" title="Все привычки">${icon('list')}</button>` : ''}
        ${future ? `<button class="primary-button add-habit plan-button" type="button" data-planning aria-label="Запланировать привычку">${icon('plus')}<span>Запланировать</span></button>` :
          `<button class="primary-button add-habit" data-add aria-label="Добавить привычку">${icon('plus')}<span>Добавить<span class="add-full"> привычку</span></span></button>`}
      </div>
    </div>
    ${habits.length ? `<ul class="habits-list">${habits.map(habit => habitRow(habit, selected)).join('')}</ul>` :
      `<div class="empty-state">${icon('sprout')}<p>${empty}</p></div>`}
    ${habits.some(habit => habit.example) ? '<button class="example-link text-button" data-remove-examples>Убрать примеры</button>' : ''}
  </section>`;
}

function mobileWeek() {
  const first = weekStart(selected);
  return `<section class="mobile-week card" aria-label="План на неделю">
    <div class="week-heading"><div class="week-navigation">
      <button class="icon-button" data-week="-1" type="button" aria-label="Предыдущая неделя">${icon('left')}</button>
      <strong>${weekLabel(WEEKDAYS.map((_, offset) => shift(first, offset)))}</strong>
      <button class="icon-button" data-week="1" type="button" aria-label="Следующая неделя">${icon('right')}</button>
    </div>
      <div class="week-actions">${favoriteButton()}
        <button type="button" class="text-button mobile-calendar-toggle" data-calendar aria-label="Календарь" aria-controls="month-view" aria-expanded="${calendarExpanded}">${icon('calendar')}<span>Календарь</span></button>
      </div></div>
    <div class="week-days">${WEEKDAYS.map((day, index) => {
      const key = shift(first, index);
      const activity = progress(key);
      const favorite = state.favoriteDates.includes(key);
      return `<button type="button" data-date="${key}" aria-label="${formatDate(fromKey(key), {weekday:'long', day:'numeric', month:'long'})}${favorite ? ', избранная дата' : ''}"
        aria-pressed="${key === selected}">
        <span>${day}</span><strong>${fromKey(key).getDate()}</strong><i class="${key > today() ? (activity.habits.length ? 'planned' : '') : activity.percent === 100 ? 'full' : activity.activity ? 'partial' : ''}"></i>
        ${favorite ? favoriteStar() : ''}
      </button>`;
    }).join('')}</div>
  </section>`;
}

const snowPositions = [9, 17, 24, 31, 37, 43, 48, 52, 57, 61, 65, 69, 73, 77, 80, 83, 87, 90, 94, 97];

function heroSnow() {
  const phase = performance.now() / 1000;
  const flakes = snowPositions.map((left, index) => {
    const crystal = index % 4 === 2;
    const duration = 7.6 + (index * 7 % 11) * .46;
    const delay = -((phase + index * 3.17) % duration);
    const size = crystal ? 6 + index % 3 : 1.8 + (index * 3 % 5) * .48;
    const drift = (index % 2 ? 1 : -1) * (8 + index % 4 * 3);
    const opacity = .44 + (index * 7 % 6) * .08;
    return `<span class="hero-flake" style="--flake-x:${left}%;--flake-size:${size}px;--flake-fall:${duration}s;--flake-offset:${delay}s;--flake-drift:${drift}px;--flake-opacity:${opacity}">
      <span class="hero-flake-shape${crystal ? ' crystal' : ''}">${crystal ? icon('snowflake') : ''}</span></span>`;
  }).join('');
  return `<div class="hero-snow" aria-hidden="true">${flakes}</div>`;
}

function winterOrnaments(style) {
  const wreath = '<img class="winter-wreath" src="./assets/winter-wreath.webp" alt="" draggable="false">';
  const balls = '<span class="winter-ball oxblood"></span><span class="winter-ball juniper"></span><span class="winter-ball tinsel"></span>';
  return `<span class="winter-ornaments ${style}" aria-hidden="true">${style !== 'baubles' ? wreath : ''}${style !== 'wreath' ? balls : ''}</span>`;
}

const winterStyles = {
  calendar: 'wreath',
  progress: 'garland',
  statsTitle: 'garland',
  statsChart: 'baubles',
  settingsTitle: 'wreath',
  settingsBackup: 'baubles'
};

function winterSlot(name) {
  return `<span class="winter-slot ${winterStyles[name]}" data-winter-anchor="${name}" aria-hidden="true"></span>`;
}

function dashboard() {
  const { completed, habits, percent } = progress(today());
  return `<section class="hero" data-winter-anchor="hero">
    ${heroSnow()}
    <div class="hero-copy">
      <div class="hero-date">${icon('calendar')}${formatDate(new Date(), { weekday:'long', day:'numeric', month:'long' })}</div>
      <h1>Ваш день,<br>ваш ритм<span>.</span></h1>
      <p class="desktop-hero-copy">Отмечайте привычки и следите за прогрессом.</p>
      <div class="mobile-progress" role="progressbar" aria-label="Привычки выполнены сегодня" aria-valuetext="${completed} из ${habits.length}" aria-valuenow="${percent}"><span>${completed} из ${habits.length} выполнено</span><i><b style="width:${percent}%"></b></i></div>
    </div>
  </section>
  <div class="today-summary">${summary()}</div>
  ${mobileWeek()}
  <div class="dashboard-grid">
    ${habitsView()}
    <div id="month-view" class="month-view ${calendarExpanded ? 'expanded' : ''}">${calendarView()}</div>
  </div>`;
}

function renderManageList() {
  const date = today();
  const rows = state.habits.map(habit => {
    const plan = planAt(habit, date);
    const pause = habit.pauses.find(item => item.from <= date && date <= item.until);
    const name = escapeHtml(habit.name);
    return `<li class="management-row">
      <button type="button" class="management-edit" data-edit="${habit.id}" aria-label="Изменить привычку «${name}»">
        <span class="tile ${iconColors[habit.symbol] || 'sage'}">${icon(habit.symbol)}</span>
        <span class="habit-copy"><strong>${name}</strong>
          <small>${scheduleLabel(plan)}${plan.goal ? ` · ${plan.goal}${plan.unit ? ' ' + escapeHtml(plan.unit) : ''} за день` : ''}</small>
          ${pause ? `<small class="pause-label">${icon('pause')} До ${formatDate(fromKey(pause.until), {day:'numeric', month:'long'})} включительно</small>` : ''}
        </span>${icon('right')}
      </button>
    </li>`;
  }).join('');
  $('#manage-list').innerHTML = rows || '<li class="empty-state">Добавьте свою первую привычку</li>';
}

function renderPlanningList() {
  $('#planning-title').textContent = 'План на ' + formatDate(fromKey(selected), { day:'numeric', month:'long' });
  const candidates = state.habits.filter(habit => habit.created <= selected && !isPaused(habit, selected) &&
    (!isDue(habit, selected) || (planAt(habit, selected).schedule === 'weekly' && habit.overrides[selected] !== 'include')));
  const rows = candidates.map(habit => {
    const name = escapeHtml(habit.name);
    return `<li class="management-row"><button type="button" class="management-edit" data-plan-habit="${habit.id}" aria-label="Запланировать «${name}»">
      <span class="tile ${iconColors[habit.symbol] || 'sage'}">${icon(habit.symbol)}</span>
      <span class="habit-copy"><strong>${name}</strong><small>${scheduleLabel(planAt(habit, selected))}</small></span>${icon('plus')}
    </button></li>`;
  }).join('');
  $('#planning-list').innerHTML = rows ?
    `<p>Выберите привычку для этого дня.</p><ul class="management-list">${rows}</ul>` :
    '<p>Можно создать новую привычку для этого дня.</p>';
}

function weekLabel(dates) {
  const first = fromKey(dates[0]);
  const last = fromKey(dates.at(-1));
  const options = { day: 'numeric', month: 'long' };
  const end = formatDate(last, options);
  return first.getMonth() === last.getMonth() ? `${first.getDate()}–${end}` :
    `${formatDate(first, options)} – ${end}`;
}

function weeklyProgress(habit, dates, now) {
  const end = dates.at(-1) < now ? dates.at(-1) : now;
  const plan = planAt(habit, end);
  const days = dates.map(date => {
    const dayPlan = planAt(habit, date);
    const done = date <= now && habit.done.includes(date);
    const paused = isPaused(habit, date);
    const scheduled = isScheduled(habit, date);
    const count = date <= now && dayPlan.goal ? countAt(habit, date) : 0;
    return { date, done, paused, scheduled, count, goal: dayPlan.goal };
  });
  const marks = days.filter(day => day.done).length;
  const scheduled = days.filter(day => day.scheduled).length;
  const target = plan.schedule === 'weekly' ? Math.min(plan.weekly, scheduled) : scheduled;
  return { habit, days, marks, target };
}

function progressDay(day, index, now) {
  let status = 'Нет в плане';
  let style = 'off';
  if (day.done) {
    status = 'Выполнено';
    style = 'done';
  } else if (day.count) {
    status = `${day.count} из ${day.goal}`;
    style = 'partial';
  } else if (day.paused) {
    status = 'На паузе';
    style = 'paused';
  } else if (day.scheduled) {
    status = day.date > now ? 'Запланировано' : 'Без отметки';
    style = day.date > now ? 'upcoming' : 'pending';
  }
  return `<li class="progress-day" title="${status}" aria-label="${formatDate(fromKey(day.date), { weekday:'long', day:'numeric', month:'long' })} · ${status}">
    <span aria-hidden="true">${WEEKDAYS[index]}</span>
    <i class="${style}" aria-hidden="true">${style === 'done' ? icon('check') : ''}</i>
  </li>`;
}

function progressPage() {
  const now = today();
  const first = shift(weekStart(now), progressWeek * 7);
  const dates = WEEKDAYS.map((_, offset) => shift(first, offset));
  const results = state.habits
    .filter(habit => habit.created <= dates.at(-1) && habit.created <= now)
    .map(habit => weeklyProgress(habit, dates, now));
  const targets = results.filter(result => result.target);
  const reached = targets.filter(result => result.marks >= result.target).length;
  const marks = results.reduce((sum, result) => sum + result.marks, 0);
  const planned = targets.reduce((sum, result) => sum + result.target, 0);
  const credited = targets.reduce((sum, result) => sum + Math.min(result.marks, result.target), 0);
  const percent = planned ? Math.round(credited * 100 / planned) : 0;
  const cards = results.map(({ habit, days, marks, target }) => {
    const name = escapeHtml(habit.name);
    const goalMet = target > 0 && marks >= target;
    const label = target ? `${goalMet ? 'Цель достигнута' : 'Выполнено'} · ${marks} из ${target}` : 'Цель не запланирована';
    return `<article class="card progress-habit">
      <div class="progress-habit-heading">
        <span class="tile ${iconColors[habit.symbol] || 'sage'}">${icon(habit.symbol)}</span>
        <div class="habit-copy"><h3>${name}</h3><small>${label}</small></div>
        ${goalMet ? `<span class="progress-achieved">${icon('circleCheck')}</span>` : ''}
      </div>
      <ol class="progress-days" aria-label="Отметки по дням">${days.map((day, index) => progressDay(day, index, now)).join('')}</ol>
    </article>`;
  }).join('');

  return `<div class="page-heading progress-heading">
    <h1>Прогресс</h1>
    <div class="progress-week-controls" aria-label="Выбор недели">
      <button class="icon-button" type="button" data-progress-week="-1" aria-label="Предыдущая неделя">${icon('left')}</button>
      <span>${weekLabel(dates)}</span>
      <button class="icon-button" type="button" data-progress-week="1" aria-label="Следующая неделя" ${progressWeek >= 0 ? 'disabled' : ''}>${icon('right')}</button>
    </div>
  </div>
  <section class="progress-overview" aria-labelledby="progress-overview-title">
    <div>
      <h2 id="progress-overview-title">Цели недели</h2>
      <p class="progress-overview-count"><strong>${reached}</strong> из ${targets.length} выполнено</p>
      <p class="progress-overview-marks">${marks} ${pluralMarks(marks)} за неделю</p>
    </div>
    <div class="progress-overview-ring" role="progressbar" aria-label="Выполнено от недельного плана" aria-valuenow="${percent}">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="${percent} 100" transform="rotate(-90 50 50)"/>
      </svg><span aria-hidden="true">${percent}%<small>от плана</small></span>
    </div>
  </section>
  <section class="progress-details" aria-labelledby="progress-details-title">
    <div class="section-title"><h2 id="progress-details-title">По привычкам</h2>${winterSlot('progress')}</div>
    ${cards ? `<div class="progress-cards">${cards}</div>` :
      `<div class="card empty-state"><span class="tile sage">${icon('target')}</span>
        <p>${state.habits.length ? 'На этой неделе привычек ещё не было' : 'Прогресс появится, когда вы добавите привычку'}</p>
        ${!state.habits.length ? '<a href="#today" class="text-button">Перейти к привычкам</a>' : ''}</div>`}
  </section>`;
}

function statistics() {
  const dates = Array.from({ length: 7 }, (_, index) => addDays(new Date(), index - 6));
  const bars = dates.map(date => {
    const key = dayKey(date);
    const { percent, completed, habits } = progress(key);
    return `<button class="chart-day ${key === today() ? 'current' : ''}" data-history="${key}"
      aria-label="${formatDate(date, {day:'numeric', month:'long'})}, выполнено ${completed} из ${habits.length}">
      <span class="chart-track"><span style="height:${percent}%"></span></span>
      <strong>${percent}%</strong>
      <span>${formatDate(date, { weekday:'short' })}, ${date.getDate()}</span>
    </button>`;
  }).join('');
  const until = today();
  const since = shift(until, 1 - habitPeriod);
  const habitStats = state.habits.map(habit => {
    const plan = planAt(habit, until);
    const count = completedBetween(habit, since, until);
    const week = completedBetween(habit, weekStart(until), until);
    return `<li class="habit-stat">
      <span class="tile ${iconColors[habit.symbol] || 'sage'}">${icon(habit.symbol)}</span>
      <div class="habit-copy"><strong>${escapeHtml(habit.name)}</strong>
        <small>${plan.schedule === 'weekly' ? `На этой неделе ${week} из ${plan.weekly}` : scheduleLabel(plan)}</small></div>
      <strong class="stat-count">${count} <small>${pluralDays(count)}</small></strong></li>`;
  }).join('');
  return `<div class="page-heading"><div class="winter-heading"><h1>Статистика</h1>${winterSlot('statsTitle')}</div><p>Прогресс за последние семь дней</p></div>
    ${summary()}
    <section class="card chart-card"><div class="section-title"><h2>Прогресс за неделю</h2>${winterSlot('statsChart')}</div>
    <div class="chart">${bars}</div></section>
    <section class="card chart-card habit-stats"><div class="section-title"><h2>По привычкам</h2><div class="segment" aria-label="Период">
      <button type="button" data-period="7" aria-pressed="${habitPeriod === 7}">7 дней</button>
      <button type="button" data-period="30" aria-pressed="${habitPeriod === 30}">30 дней</button>
    </div></div>
    ${habitStats ? `<ul>${habitStats}</ul>` : '<p class="form-note">Здесь появится статистика ваших привычек.</p>'}</section>`;
}

function settings() {
  const { enabled, time, mode } = state.reminder;
  const pageOnly = enabled && (mode !== 'push' || !nativeNotificationState.allowed);
  const status = enabled ? `Включено · ежедневно в ${time}${pageOnly ? ' в открытом приложении' : ''}` : 'Напоминание выключено';
  return `<div class="page-heading"><div class="winter-heading"><h1>Настройки</h1>${winterSlot('settingsTitle')}</div></div>
    <section class="card settings-card">
      <div class="settings-heading"><span class="tile sage">${icon('bell')}</span><div><h2>Ежедневное напоминание</h2>
      <p>Выберите время ежедневного напоминания. Фоновая доставка настраивается ниже.</p></div></div>
      <form id="reminder-form">
        <label class="field time-field">Время напоминания <input type="time" value="${escapeHtml(time)}" name="time" required ${reminderBusy ? 'disabled' : ''}></label>
        <p class="timezone">Часовой пояс устройства: ${escapeHtml(Intl.DateTimeFormat().resolvedOptions().timeZone)}</p>
        <div class="settings-actions">
          <button class="primary-button" type="submit" ${reminderBusy ? 'disabled' : ''}>${enabled ? 'Сохранить время' : 'Включить напоминание'}</button>
          ${enabled ? `<button class="secondary-button" type="button" data-disable-reminder ${reminderBusy ? 'disabled' : ''}>Отключить</button>` : ''}
        </div>
        <p class="settings-status" role="status">${escapeHtml(status)}</p>
      </form>
    </section>
    <section class="card settings-card"><div class="settings-heading"><span class="tile sage">${icon('bell')}</span><div><h2>Фоновые уведомления</h2>
      <p>Android может показать напоминание при закрытом «Ритме».</p></div></div>
      <div class="settings-actions"><button type="button" class="secondary-button" data-background ${reminderBusy ? 'disabled' : ''}>
        ${mode === 'push' ? 'Выключить фоновую доставку' : 'Включить фоновую доставку'}</button>
        ${mode === 'push' && nativeNotificationState.allowed && !nativeNotificationState.exact ? '<button type="button" class="secondary-button" data-exact-alarms>Разрешить точное время</button>' : ''}
        ${!nativeNotificationState.allowed && (mode === 'push' || backgroundMessage) ? '<button type="button" class="secondary-button" data-notification-settings>Открыть настройки Android</button>' : ''}
      </div>
      <p class="settings-status" role="status">${escapeHtml(backgroundMessage || (mode === 'push' ?
        (!nativeNotificationState.allowed ? 'Откройте настройки Android и разрешите уведомления.' :
          nativeNotificationState.exact ? 'Фоновая доставка включена.' : 'Фоновая доставка включена. Без разрешения на точное время Android может задерживать напоминания.') :
        'Напоминания появляются, пока приложение открыто на экране.'))}</p>
    </section>
    <section class="card settings-card local-card"><div class="section-title"><h2>Данные и резервная копия</h2>${winterSlot('settingsBackup')}</div><p>Изменения автоматически сохраняются в этом браузере после закрытия приложения. Для переноса на другое устройство скачайте копию.</p>
    <div class="settings-actions"><button class="secondary-button" type="button" data-export>${icon('download')} Скачать копию</button>
      <button class="secondary-button" type="button" data-import>Восстановить из файла</button></div>
    ${state.habits.some(habit => habit.example) ? '<button class="text-button example-settings" data-remove-examples>Убрать примеры привычек</button>' : ''}</section>`;
}

const mainContent = $('#main-content');
const winterLayer = $('#winter-layer');
winterLayer.innerHTML = `<div class="winter-decoration holiday-hero-decoration" data-winter-decoration="hero" hidden>
    <img class="holiday-sprig" src="./assets/holiday-sprig.webp" alt="" draggable="false">
    <span class="holiday-sparkle holiday-sparkle-large" aria-hidden="true"></span>
    <span class="holiday-sparkle holiday-sparkle-small" aria-hidden="true"></span>
    <span class="holiday-greeting" lang="en">Merry Christmas</span>
    <span class="hero-baubles">${winterOrnaments('baubles')}</span>
  </div>` + Object.entries(winterStyles).map(([name, style]) =>
    `<div class="winter-decoration" data-winter-decoration="${name}" hidden>${winterOrnaments(style)}</div>`).join('');

const winterDecorations = Array.from(winterLayer.children);
function placeWinterDecorations() {
  const layer = winterLayer.getBoundingClientRect();
  const anchors = new Map(Array.from(mainContent.querySelectorAll('[data-winter-anchor]'), anchor =>
    [anchor.dataset.winterAnchor, anchor.getBoundingClientRect()]));
  for (const decoration of winterDecorations) {
    const box = anchors.get(decoration.dataset.winterDecoration);
    decoration.hidden = !box?.width;
    if (!box?.width) continue;
    decoration.style.left = `${box.left - layer.left}px`;
    decoration.style.top = `${box.top - layer.top}px`;
    decoration.style.width = `${box.width}px`;
    decoration.style.height = `${box.height}px`;
  }
}

new ResizeObserver(placeWinterDecorations).observe(mainContent);
document.fonts?.ready.then(placeWinterDecorations);
const moveDock = createDockMotion($('.sidebar nav'), mainContent);

function render() {
  const route = currentRoute();
  applyTheme();
  $('#page-title').textContent = routes[route];
  $('#today-label').textContent = capitalize(formatDate(new Date(), { weekday:'short', day:'numeric', month:'long' }));
  $('#today-label').dateTime = today();
  document.querySelectorAll('[data-route]').forEach(link => {
    if (link.dataset.route === route) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const { enabled, time } = state.reminder;
  $('#sidebar-reminder').innerHTML = `<span class="sidebar-reminder-icon">${icon('bell')}</span>
    <span><strong>Напоминание</strong><small>${enabled ? `Каждый день в ${escapeHtml(time)}` : 'Настроить время'}</small></span>${icon('right')}`;
  mainContent.innerHTML = ({ today: dashboard, progress: progressPage, stats: statistics, settings })[route]();
  placeWinterDecorations();
  if (manageDialog.open) renderManageList();
  if (planningDialog.open) renderPlanningList();
  moveDock(Object.keys(routes).indexOf(route));
}

function openHabit(id) {
  editing = state.habits.find(habit => habit.id === id) ?? null;
  $('#dialog-title').textContent = editing ? 'Изменить привычку' : 'Новая привычка';
  $('#habit-name').value = editing?.name ?? '';
  $('#habit-detail').value = editing?.detail ?? '';
  $('#habit-name').setCustomValidity('');
  $('#delete-habit').hidden = !editing;
  const date = today();
  const start = editing ? (editing.starts ?? date) : (selected > date ? selected : date);
  const editableStart = !editing || start > date;
  $('#habit-start-field').hidden = !editableStart;
  const startField = $('#habit-start');
  startField.disabled = !editableStart;
  startField.required = editableStart;
  startField.min = date;
  startField.value = editableStart ? start : '';
  const plan = editing ? planAt(editing, date) : { ...DEFAULT_PLAN, schedule: start > date ? 'once' : 'daily' };
  const pause = editing?.pauses.find(item => item.from <= date && date <= item.until);
  habitDialog.querySelector('#habit-schedule').value = plan.schedule;
  $('#habit-type').value = plan.goal ? 'counter' : 'check';
  $('#habit-goal').value = plan.goal || 1;
  $('#habit-unit').value = plan.unit;
  $('#habit-weekly').value = plan.weekly;
  $('#habit-reminder').value = editing?.reminder ?? '';
  $('#habit-pause-field').hidden = !editing;
  $('#habit-pause').min = date;
  $('#habit-pause').value = pause?.until ?? '';
  $('#resume-habit').hidden = !pause;
  $('#habit-days').innerHTML = WEEKDAYS.map((day, index) => `<label class="weekday-choice">
    <input type="checkbox" name="habit-day" value="${index}" ${plan.days.includes(index) ? 'checked' : ''}><span>${day}</span></label>`).join('');
  $('#icon-picker').innerHTML = Object.entries(habitIcons).map(([name, label]) => `<label class="icon-choice">
    <input type="radio" name="habit-icon" value="${name}" aria-label="${label}" ${name === (editing?.symbol ?? 'leaf') ? 'checked' : ''}>
    <span class="tile ${iconColors[name]}" title="${label}">${icon(name)}</span>
  </label>`).join('');
  updateHabitFields();
  habitDialog.showModal();
  habitDialog.scrollTop = 0;
  if (matchMedia('(pointer: fine)').matches) $('#habit-name').focus();
  else $('#close-dialog').focus();
}

function updateHabitFields() {
  const schedule = $('#habit-schedule').value;
  const counter = $('#habit-type').value === 'counter';
  $('#habit-days-field').hidden = schedule !== 'days';
  $('#days-error').hidden = true;
  $('#habit-weekly-field').hidden = schedule !== 'weekly';
  $('#habit-weekly').disabled = schedule !== 'weekly';
  $('#habit-weekly').required = schedule === 'weekly';
  $('#habit-counter-fields').hidden = !counter;
  $('#habit-goal').disabled = !counter;
  $('#habit-goal').required = counter;
}

$('#habit-schedule').onchange = updateHabitFields;
$('#habit-type').onchange = updateHabitFields;
$('#habit-days').onchange = () => { $('#days-error').hidden = true; };
$('#resume-habit').onclick = () => {
  $('#habit-pause').value = '';
  $('#resume-habit').hidden = true;
  $('#habit-pause').focus();
};

$('#habit-name').addEventListener('input', event => event.target.setCustomValidity(''));
$('#habit-form').addEventListener('submit', async event => {
  event.preventDefault();
  const field = $('#habit-name');
  const name = field.value.trim();
  if (!name) {
    field.setCustomValidity('Введите название привычки');
    field.reportValidity();
    return;
  }
  const form = new FormData(event.currentTarget);
  const schedule = $('#habit-schedule').value;
  const days = form.getAll('habit-day').map(Number);
  if (schedule === 'days' && !days.length) {
    $('#days-error').hidden = false;
    $('#habit-days input').focus();
    return;
  }
  const date = today();
  const detail = $('#habit-detail').value.trim();
  const symbol = form.get('habit-icon');
  const previous = state.habits.find(habit => habit.id === editing?.id);
  const habit = previous ?? initHabit({ id: crypto.randomUUID(), created: date, done: [] });
  const previousStart = habit.starts;
  const start = $('#habit-start').disabled ? habit.starts : $('#habit-start').value;
  if (start) habit.starts = start;
  const oldCount = countAt(habit, date);
  const goal = $('#habit-type').value === 'counter' ? $('#habit-goal').valueAsNumber : 0;
  const reminder = $('#habit-reminder').value;
  if (reminder && habit.reminder !== reminder) habit.reminderFrom = startForTime(reminder);
  Object.assign(habit, { name, detail, symbol, reminder, example: false });
  updatePlan(habit, date, {
    schedule, days: schedule === 'days' ? days : [], weekly: schedule === 'weekly' ? $('#habit-weekly').valueAsNumber : 3,
    goal, unit: goal ? $('#habit-unit').value.trim() : ''
  });
  if (oldCount && goal) recordCount(habit, date, oldCount);
  const pause = habit.pauses.find(item => item.from <= date && date <= item.until);
  const requestedPause = previous ? $('#habit-pause').value : '';
  if ((pause?.until ?? '') !== requestedPause) setPause(habit, date, requestedPause);
  if (!previous) state.habits.push(habit);
  if (!previous || (previousStart === selected && previousStart !== habit.starts)) {
    selected = start || date;
    calendarDate = fromKey(selected);
  }
  const message = previous ? 'Привычка обновлена' : 'Привычка добавлена';
  const stored = saveHabits();
  habitDialog.close();
  render();
  if (await stored) toast(message);
});

$('#close-dialog').onclick = () => habitDialog.close();
$('#cancel-dialog').onclick = () => habitDialog.close();

function confirmRemoval(id) {
  confirmingRemoval = id;
  $('#delete-title').textContent = id === 'examples' ? 'Убрать примеры привычек?' : 'Удалить привычку?';
  $('#delete-dialog p').textContent = id === 'examples' ?
    'Примеры и их отметки будут удалены. Ваши привычки сохранятся.' :
    'Привычка и все её отметки будут удалены.';
  deleteDialog.returnValue = '';
  deleteDialog.showModal();
  deleteDialog.querySelector('[value="cancel"]').focus();
}

$('#delete-habit').onclick = () => confirmRemoval(editing.id);
deleteDialog.addEventListener('close', async () => {
  if (deleteDialog.returnValue !== 'delete') return;
  state.habits = confirmingRemoval === 'examples' ? state.habits.filter(habit => !habit.example) :
    state.habits.filter(habit => habit.id !== confirmingRemoval);
  if (habitDialog.open) habitDialog.close();
  const message = confirmingRemoval === 'examples' ? 'Примеры убраны' : 'Привычка удалена';
  const stored = saveHabits();
  render();
  if (await stored) toast(message);
});

$('#sidebar-reminder').onclick = () => { location.hash = 'settings'; };
$('#close-manage').onclick = () => manageDialog.close();
$('#close-planning').onclick = () => planningDialog.close();
$('#create-planned-habit').onclick = () => {
  planningDialog.close();
  openHabit();
};

async function changeDayPlan(id, planned) {
  const habit = state.habits.find(item => item.id === id);
  if (!habit || selected <= today() || isPaused(habit, selected)) return;
  setDayPlan(habit, selected, planned);
  const stored = saveHabits();
  if (planningDialog.open) planningDialog.close();
  render();
  $('[data-planning]')?.focus({ preventScroll: true });
  if (await stored) toast(planned ? 'Привычка добавлена в план' : 'Привычка убрана из плана');
}

planningDialog.addEventListener('click', event => {
  const button = event.target.closest('[data-plan-habit]');
  if (button) void changeDayPlan(button.dataset.planHabit, true);
});

manageDialog.addEventListener('click', event => {
  const edit = event.target.closest('[data-edit]');
  if (!edit) return;
  manageDialog.close();
  openHabit(edit.dataset.edit);
});
document.querySelector('[data-route="today"]').addEventListener('click', () => {
  selected = today();
  calendarDate = fromKey(selected);
  calendarExpanded = false;
  if (currentRoute() === 'today') {
    render();
    window.scrollTo(0, 0);
  }
});

function adjustCount(habit, value) {
  recordCount(habit, selected, Math.max(0, Math.min(99999, value)));
  void saveHabits();
  render();
}

$('#cancel-count').onclick = () => $('#count-dialog').close();
$('#count-form').onsubmit = event => {
  event.preventDefault();
  const habit = state.habits.find(item => item.id === counting);
  $('#count-dialog').close();
  if (habit) {
    adjustCount(habit, $('#count-value').valueAsNumber);
    document.querySelector(`[data-count="${habit.id}"]`)?.focus({ preventScroll: true });
  }
};

function openCount(habit) {
  counting = habit.id;
  $('#count-title').textContent = habit.name;
  $('#count-label').textContent = planAt(habit, selected).unit || 'Количество';
  $('#count-value').value = countAt(habit, selected);
  $('#count-dialog').showModal();
  $('#count-value').select();
}

$('#main').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { toggle, edit, date, month, week, unplan, history, count, countId, step, period } = button.dataset;
  if (selected > today() && (toggle || countId || count)) return;
  if (toggle) {
    const habit = state.habits.find(item => item.id === toggle);
    markDone(habit, selected, !habit.done.includes(selected));
    void saveHabits();
    render();
    document.querySelector(`[data-toggle="${toggle}"]`)?.focus({ preventScroll: true });
  } else if (countId) {
    const habit = state.habits.find(item => item.id === countId);
    adjustCount(habit, countAt(habit, selected) + Number(step));
    const focused = document.querySelector(`[data-count-id="${countId}"][data-step="${step}"]:not(:disabled)`) ??
      document.querySelector(`[data-count="${countId}"]`);
    focused?.focus({ preventScroll: true });
  } else if (count) {
    openCount(state.habits.find(item => item.id === count));
  } else if (edit || 'add' in button.dataset) openHabit(edit);
  else if (unplan) void changeDayPlan(unplan, false);
  else if ('planning' in button.dataset) {
    renderPlanningList();
    planningDialog.showModal();
  }
  else if ('manage' in button.dataset) {
    renderManageList();
    manageDialog.showModal();
  }
  else if (date) {
    selected = date;
    calendarDate = fromKey(date);
    const fromMonth = button.classList.contains('calendar-day');
    render();
    const area = fromMonth ? '.calendar-grid' : '.week-days';
    document.querySelector(`${area} [data-date="${date}"]`)?.focus({ preventScroll: true });
  } else if (week) {
    selected = shift(selected, Number(week) * 7);
    calendarDate = fromKey(selected);
    render();
    document.querySelector(`[data-week="${week}"]`)?.focus({ preventScroll: true });
  } else if (month) {
    calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + Number(month), 1, 12);
    render();
    const next = document.querySelector(`[data-month="${month}"]:not(:disabled)`) ?? $('[data-month="-1"]');
    next?.focus({ preventScroll: true });
  } else if (history) {
    selected = history;
    calendarDate = fromKey(history);
    location.hash = 'today';
  } else if ('calendar' in button.dataset) {
    calendarExpanded = !calendarExpanded;
    calendarDate = fromKey(selected);
    render();
    $('[data-calendar]').focus({ preventScroll: true });
    if (calendarExpanded) $('#month-view').scrollIntoView({ block: 'nearest' });
  } else if ('favoriteDate' in button.dataset) {
    const favorite = state.favoriteDates.includes(selected);
    state.favoriteDates = favorite ? state.favoriteDates.filter(key => key !== selected) : [...state.favoriteDates, selected];
    const stored = save();
    const area = button.closest('.calendar-card') ? '.calendar-card' : '.mobile-week';
    render();
    document.querySelector(`${area} [data-favorite-date]`)?.focus({ preventScroll: true });
    void stored.then(ok => {
      if (ok) toast(favorite ? 'Дата убрана из избранного' : 'Дата добавлена в избранное');
    });
  } else if ('progressWeek' in button.dataset) {
    const delta = Number(button.dataset.progressWeek);
    progressWeek = Math.min(0, progressWeek + delta);
    render();
    const next = document.querySelector(`[data-progress-week="${delta}"]:not(:disabled)`) ?? $('[data-progress-week="-1"]');
    next?.focus({ preventScroll: true });
  } else if (period) {
    habitPeriod = Number(period);
    render();
    document.querySelector(`[data-period="${period}"]`).focus({ preventScroll: true });
  } else if ('removeExamples' in button.dataset) confirmRemoval('examples');
  else if ('disableReminder' in button.dataset) void changeReminder(false);
  else if ('background' in button.dataset) void changeBackground();
  else if ('exactAlarms' in button.dataset) void native.call('exactSettings').catch(() => toast('Не удалось открыть настройки Android.'));
  else if ('notificationSettings' in button.dataset) void native.call('notificationSettings').catch(() => toast('Не удалось открыть настройки Android.'));
  else if ('export' in button.dataset) exportBackup();
  else if ('import' in button.dataset) $('#backup-file').click();
});

function exportBackup() {
  const { enabled, time } = state.reminder;
  const contents = JSON.stringify({
    app: 'ritm', version: 1, habits: state.habits, favoriteDates: state.favoriteDates, dailyReminder: { enabled, time },
    theme: state.theme === 'night' ? 'night' : 'day'
  }, null, 2);
  void native.call('exportBackup', { name: `ritm-${today()}.json`, contents })
    .then(saved => { if (saved) toast('Резервная копия сохранена'); })
    .catch(() => toast('Не удалось открыть сохранение файла.'));
}

$('#backup-file').addEventListener('change', async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    pendingRestore = readBackup(await file.text());
    $('#restore-description').textContent = 'Привычки, отметки и время напоминаний будут восстановлены из файла. Разрешения браузера сохранятся.';
    $('#restore-dialog').returnValue = '';
    $('#restore-dialog').showModal();
  } catch {
    toast('Не удалось прочитать файл. Выберите резервную копию «Ритма».');
  }
});

$('#restore-dialog').addEventListener('close', async () => {
  if ($('#restore-dialog').returnValue === 'restore' && pendingRestore) {
    const previous = state;
    const { habits, dailyReminder, theme = state.theme, favoriteDates = state.favoriteDates } = pendingRestore;
    const reminder = dailyReminder ? {
      ...state.reminder, ...dailyReminder, startsOn: startForTime(dailyReminder.time)
    } : state.reminder;
    state = { ...state, habits, reminder, theme, favoriteDates };
    const restored = state;
    if (await saveHabits()) {
      render();
      toast('Резервная копия восстановлена');
    } else if (state === restored) state = previous;
  }
  pendingRestore = null;
});

const localTime = (date = new Date()) => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
const startForTime = time => localTime() >= time ? shift(today(), 1) : today();
let backgroundMessage = '';
let lastPushed = '';
let pushSync = Promise.resolve();

let nativeNotificationState = { allowed: false, exact: false };

function reminderRules() {
  const { enabled, time, startsOn } = state.reminder;
  const rules = state.habits.filter(habit => habit.reminder).map(habit => ({
    id: 'habit-' + habit.id, name: habit.name, time: habit.reminder, startsOn: habit.reminderFrom ?? habit.created, habit
  }));
  return enabled ? [{ id: 'daily', time, startsOn }, ...rules] : rules;
}

function reminderPayload() {
  const date = today();
  const first = weekStart(date);
  const rules = reminderRules().map(({ id, name, time, startsOn, habit }) => ({
    id, name, time, startsOn, habit: habit ? {
      created: habit.created,
      starts: habit.starts,
      overrides: Object.fromEntries(Object.entries(habit.overrides).filter(([key]) => key >= date)),
      done: habit.done.filter(key => key >= first && key <= date).sort(),
      plans: [planAt(habit, date), ...habit.plans.filter(plan => plan.from > date)].map(plan => ({
        from: plan.from ?? habit.created, schedule: plan.schedule, days: plan.days, weekly: plan.weekly
      })),
      pauses: habit.pauses.filter(pause => pause.until >= date)
    } : undefined
  }));
  return rules;
}

async function publishReminders(force = false) {
  const rules = reminderPayload();
  const body = JSON.stringify(rules);
  if (!force && body === lastPushed) return;
  await native.call('syncReminders', rules);
  lastPushed = body;
}

function queueReminderSync(force = false) {
  if (state.reminder.mode !== 'push' || reminderBusy) return;
  pushSync = pushSync.then(async () => {
    if (state.reminder.mode !== 'push' || reminderBusy) return;
    try {
      await publishReminders(force);
      if (backgroundMessage) {
        backgroundMessage = '';
        if (currentRoute() === 'settings') render();
      }
    } catch {
      backgroundMessage = 'Не удалось сохранить расписание в Android. Ритм повторит попытку.';
      lastPushed = '';
      if (currentRoute() === 'settings') render();
    }
  });
}

async function refreshNativeNotifications() {
  try {
    nativeNotificationState = await native.call('notificationState');
    if (currentRoute() === 'settings') render();
    queueReminderSync(true);
  } catch {
    // The local list and the on-screen reminder remain available.
  }
}

async function changeReminder(enabled, time = state.reminder.time) {
  if (reminderBusy) return;
  const reminder = state.reminder;
  if (enabled && (!reminder.enabled || reminder.time !== time)) reminder.startsOn = startForTime(time);
  Object.assign(reminder, { enabled, time });
  const stored = saveHabits();
  render();
  if (await stored) toast(enabled ? `Напоминание настроено на ${time}` : 'Напоминание выключено');
}

async function changeBackground() {
  if (reminderBusy) return;
  reminderBusy = true;
  const enabling = state.reminder.mode !== 'push';
  try {
    backgroundMessage = 'Сохраняем настройки…';
    render();
    await pushSync;
    if (enabling) {
      nativeNotificationState = await native.call('requestNotifications');
      if (!nativeNotificationState.allowed) {
        backgroundMessage = 'Уведомления выключены в Android. Разрешите их в системных настройках «Ритма».';
        return;
      }
      await publishReminders(true);
      state.reminder.mode = 'push';
    } else {
      await native.call('clearReminders');
      state.reminder.mode = 'page';
      lastPushed = '';
    }
    backgroundMessage = '';
    await save();
  } catch {
    backgroundMessage = 'Не удалось сохранить настройки уведомлений Android.';
  } finally {
    reminderBusy = false;
    render();
  }
}

$('#main').addEventListener('submit', event => {
  if (event.target.id !== 'reminder-form') return;
  event.preventDefault();
  changeReminder(true, new FormData(event.target).get('time'));
});

function checkPageReminder() {
  if (document.visibilityState !== 'visible') return;
  const local = readLocalSnapshot();
  const { reminder } = local && (local.savedAt ?? 0) >= (state.savedAt ?? 0) ? local : state;
  const permitted = nativeNotificationState.allowed;
  if (reminder.mode === 'push' && permitted) return;
  const date = today();
  const time = localTime();
  const shown = reminder.noticeDate === date ? [...(reminder.notices ?? [])] : [];
  if (reminder.pageLastDate === date && !shown.includes('daily')) shown.push('daily');
  const due = reminderRules().filter(rule =>
    rule.time <= time && (!rule.startsOn || rule.startsOn <= date) && !shown.includes(rule.id) &&
    (!rule.habit || isReminderDue(rule.habit, date)));
  if (!due.length) return;
  state.reminder.noticeDate = date;
  state.reminder.notices = [...shown, ...due.map(rule => rule.id)];
  void save();
  const names = due.filter(rule => rule.habit).map(rule => rule.name);
  toast(names.length ? `Время для привычек: ${names.join(', ')}` : 'Время для привычек. Отметьте, что удалось сделать сегодня.', 8500);
}

function updateDate() {
  const now = today();
  if (observedDay === now) return;
  if (selected === observedDay) {
    selected = now;
    calendarDate = fromKey(now);
  }
  observedDay = now;
  render();
}

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});
window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY || !event.newValue) return;
  const snapshot = decodeSnapshot(event.newValue);
  if (!snapshot || (snapshot.savedAt ?? 0) < (state.savedAt ?? 0)) return;
  state = hydrate(snapshot);
  applyTheme();
  $('#storage-warning').hidden = true;
  queueReminderSync();
  if (!habitDialog.open && !deleteDialog.open) render();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  updateDate();
  checkPageReminder();
  queueReminderSync(true);
});
setInterval(() => {
  updateDate();
  checkPageReminder();
}, 15000);
render();
window.addEventListener('ritmforeground', () => {
  updateDate();
  void refreshNativeNotifications().then(checkPageReminder);
});
void refreshNativeNotifications().then(checkPageReminder);
native?.call?.('ready').catch(() => {});
setInterval(() => queueReminderSync(), 60000);
