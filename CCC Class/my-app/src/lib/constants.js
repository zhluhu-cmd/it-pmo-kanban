// Frequency definitions drive the form select, streak period and targets.
export const FREQUENCY = Object.freeze({
  DAILY: 'daily',
  THREE_PER_WEEK: 'three_per_week',
});

export const FREQUENCIES = Object.freeze({
  [FREQUENCY.DAILY]: { label: 'Daily', period: 'day', target: 1 },
  [FREQUENCY.THREE_PER_WEEK]: { label: '3× a week', period: 'week', target: 3 },
});

export const STORAGE_KEY = 'habit-tracker';
export const SCHEMA_VERSION = 2;
