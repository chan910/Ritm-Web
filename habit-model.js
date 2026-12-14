export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
export const DEFAULT_PLAN = { schedule: 'daily', days: [], weekly: 3, goal: 0, unit: '' };
export const dayKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const fromKey = key => new Date(key + 'T12:00:00');
export const shift = (key, days) => {
  const date = fromKey(key);
  date.setDate(date.getDate() + days);
  return dayKey(date);
};
export const weekday = key => (fromKey(key).getDay() + 6) % 7;
export const weekStart = key => shift(key, -weekday(key));
export const validDay = key => typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key) && dayKey(fromKey(key)) === key;
export const validTime = time => typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
export const validOverrides = overrides => overrides && typeof overrides === 'object' && !Array.isArray(overrides) &&
  Object.entries(overrides).every(([day, value]) => validDay(day) && ['include', 'skip'].includes(value));

export function planAt(habit, key) {
  return habit.plans?.findLast(plan => plan.from <= key) ?? DEFAULT_PLAN;
}

export function isPaused(habit, key) {
  return habit.pauses?.some(pause => pause.from <= key && key <= pause.until) ?? false;
}

export function completedBetween(habit, from, until) {
  return habit.done.filter(date => from <= date && date <= until).length;
}

export function isScheduled(habit, date) {
  if (date < habit.created) return false;
  if (habit.done.includes(date)) return true;
  if (isPaused(habit, date)) return false;
  const override = habit.overrides?.[date];
  if (override) return override === 'include';
  const start = habit.starts ?? habit.created;
  if (date < start) return false;
  const { schedule, days, from = habit.created } = planAt(habit, date);
  if (schedule === 'once') return date === (from > start ? from : start);
  if (schedule === 'days') return days.includes(weekday(date));
  return true;
}

export function isDue(habit, date) {
  if (!isScheduled(habit, date)) return false;
  if (habit.done.includes(date) || habit.overrides?.[date] === 'include') return true;
  const { schedule, weekly } = planAt(habit, date);
  return schedule !== 'weekly' || completedBetween(habit, weekStart(date), shift(date, -1)) < weekly;
}

export function setDayPlan(habit, date, planned) {
  delete habit.overrides[date];
  if (planned && (!isDue(habit, date) || planAt(habit, date).schedule === 'weekly')) habit.overrides[date] = 'include';
  if (!planned && isScheduled(habit, date)) habit.overrides[date] = 'skip';
}

export function isReminderDue(habit, date) {
  return !habit.done.includes(date) && isDue(habit, date);
}

export function countAt(habit, date) {
  return habit.counts?.[date] ?? (habit.done.includes(date) ? planAt(habit, date).goal : 0);
}

export function recordCount(habit, date, count) {
  if (count > 0) habit.counts[date] = count;
  else delete habit.counts[date];
  markDone(habit, date, count >= planAt(habit, date).goal);
}

export function markDone(habit, date, done) {
  if (done && !habit.done.includes(date)) habit.done.push(date);
  if (!done) habit.done = habit.done.filter(key => key !== date);
}

export function updatePlan(habit, date, plan) {
  const current = planAt(habit, date);
  if (['schedule', 'weekly', 'goal', 'unit'].every(key => current[key] === plan[key]) &&
      current.days.join() === plan.days.join()) return;
  habit.plans = habit.plans.filter(item => item.from !== date);
  habit.plans.push({ ...plan, from: date });
  habit.plans.sort((a, b) => a.from.localeCompare(b.from));
}

export function setPause(habit, date, until) {
  habit.pauses = habit.pauses.flatMap(pause => {
    if (pause.until < date || pause.from > date) return [pause];
    return pause.from < date ? [{ ...pause, until: shift(date, -1) }] : [];
  });
  if (until) habit.pauses.push({ from: date, until });
}
