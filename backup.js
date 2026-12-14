import { validDay, validTime, validOverrides } from './habit-model.js';

const isInt = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

function validateHabit(habit) {
  if (!habit || typeof habit.id !== 'string' || !/^[a-zA-Z0-9-]{1,60}$/.test(habit.id) ||
      typeof habit.name !== 'string' || !habit.name.trim() || habit.name.length > 70 ||
      typeof habit.detail !== 'string' || habit.detail.length > 100 ||
      typeof habit.symbol !== 'string' || !validDay(habit.created) || !Array.isArray(habit.done) ||
      !habit.done.every(validDay)) throw new Error('Invalid habit');

  const { plans = [], pauses = [], counts = {}, reminder = '', reminderFrom, starts, overrides = {} } = habit;
  if ((starts !== undefined && (!validDay(starts) || starts < habit.created)) || !validOverrides(overrides)) {
    throw new Error('Invalid schedule');
  }
  if (!Array.isArray(plans) || !plans.every(plan =>
    plan && validDay(plan.from) && ['once', 'daily', 'days', 'weekly'].includes(plan.schedule) &&
    Array.isArray(plan.days) && plan.days.every(day => isInt(day, 0, 6)) &&
    (plan.schedule !== 'days' || plan.days.length > 0) && isInt(plan.weekly, 1, 7) &&
    isInt(plan.goal, 0, 9999) && typeof plan.unit === 'string' && plan.unit.length <= 20) ||
    !Array.isArray(pauses) || !pauses.every(pause =>
      pause && validDay(pause.from) && validDay(pause.until) && pause.until >= pause.from) ||
    !counts || typeof counts !== 'object' || Array.isArray(counts) ||
    !Object.entries(counts).every(([day, value]) => validDay(day) && isInt(value, 1, 99999)) ||
    (reminder !== '' && !validTime(reminder)) || (reminderFrom !== undefined && !validDay(reminderFrom))) {
    throw new Error('Invalid habit settings');
  }

  return {
    id: habit.id, name: habit.name, detail: habit.detail, symbol: habit.symbol, created: habit.created,
    example: habit.example === true, done: [...new Set(habit.done)], counts, reminder, reminderFrom, starts, overrides,
    plans: plans.map(({ from, schedule, days, weekly, goal, unit }) =>
      ({ from, schedule, days: [...new Set(days)].sort(), weekly, goal, unit })).sort((a, b) => a.from.localeCompare(b.from)),
    pauses: pauses.map(({ from, until }) => ({ from, until }))
  };
}

export function readBackup(source) {
  const data = JSON.parse(source);
  if (data?.app !== 'ritm' || data.version !== 1 || !Array.isArray(data.habits)) throw new Error('Invalid backup');
  const habits = data.habits.map(validateHabit);
  if (new Set(habits.map(habit => habit.id)).size !== habits.length) throw new Error('Duplicate habits');
  const { dailyReminder } = data;
  if (dailyReminder !== undefined && (!dailyReminder || typeof dailyReminder.enabled !== 'boolean' || !validTime(dailyReminder.time))) {
    throw new Error('Invalid daily reminder');
  }
  const theme = ['day', 'night'].includes(data.theme) ? data.theme : undefined;
  const { favoriteDates } = data;
  if (favoriteDates !== undefined && (!Array.isArray(favoriteDates) || !favoriteDates.every(validDay))) {
    throw new Error('Invalid favorite dates');
  }
  return {
    habits, dailyReminder: dailyReminder && { enabled: dailyReminder.enabled, time: dailyReminder.time }, theme,
    favoriteDates: favoriteDates === undefined ? undefined : [...new Set(favoriteDates)]
  };
}
