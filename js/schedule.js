// The day's plan. Pure functions, no drawing: this is what the tests cover.
export const DEFAULT_SCHEDULE = [
  { t: '06:30', a: 'wake' }, { t: '07:00', a: 'coffee' }, { t: '08:00', a: 'ready' },
  { t: '09:00', a: 'work' }, { t: '12:00', a: 'lunch' }, { t: '13:00', a: 'work' },
  { t: '17:00', a: 'finish' }, { t: '18:00', a: 'dinner' }, { t: '19:00', a: 'relax' },
  { t: '22:00', a: 'winddown' }, { t: '23:00', a: 'sleep' },
];
/** Is this minute of the day between two times? The window may cross midnight. */
export const within = (m, from, to) => { const a = toMin(from), b = toMin(to); return a <= b ? m >= a && m < b : m >= a || m < b; };
export const BLOCK_NAMES = {
  wake: 'Waking up', coffee: 'Coffee and breakfast', ready: 'Getting ready', work: 'Working', lunch: 'Lunch',
  finish: 'Finishing work', dinner: 'Making dinner', relax: 'Relaxing', free: 'Free time', winddown: 'Getting sleepy', sleep: 'Sleeping',
};
export const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

/** Keep only valid entries, one per minute, in time order. */
export function tidySchedule(list) {
  const seen = new Map();
  for (const e of Array.isArray(list) ? list : []) if (e && /^([01]\d|2[0-3]):[0-5]\d$/.test(e.t) && BLOCK_NAMES[e.a]) seen.set(e.t, { t: e.t, a: e.a });
  const out = [...seen.values()].sort((a, b) => toMin(a.t) - toMin(b.t));
  return out.length ? out : DEFAULT_SCHEDULE.map((e) => ({ ...e }));
}

/**
 * Which block covers this moment, and how long it has been running. Before the
 * first entry of the day, last night's final block is still going.
 */
export function blockAt(schedule, date) {
  const now = date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
  let i = -1;
  schedule.forEach((e, n) => { if (toMin(e.t) <= now) i = n; });
  const overnight = i < 0; if (overnight) i = schedule.length - 1;
  const e = schedule[i], next = schedule[(i + 1) % schedule.length];
  const since = (now - toMin(e.t) + 1440) % 1440;
  const until = (toMin(next.t) - now + 1440) % 1440 || 1440;
  return { act: e.a, key: `${e.t}-${e.a}`, since, until, next };
}
