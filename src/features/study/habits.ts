// 습관: 하는 날 · 이번 달 횟수 · 저절로 체크 · 요일별 달성률
import { addDays, weekday } from './dates';
import { alive, type DateStr, type Habit, type StudyData, type WordsData } from './model';

export const habitOn = (h: Pick<Habit, 'weekdays'>, date: DateStr) => !h.weekdays.length || h.weekdays.includes(weekday(date));

/** 그날 하기로 한 습관 (만든 날부터, 숨긴 것은 빼고). 만든 순서대로 */
export const habitsOf = (d: Pick<StudyData, 'habits'>, date: DateStr): Habit[] =>
  alive(d.habits)
    .filter((h) => !h.archived && date >= h.created && habitOn(h, date))
    .sort(byMade);
export const byMade = (a: Habit, b: Habit) => a.created.localeCompare(b.created) || (a.made ?? 0) - (b.made ?? 0) || a.id.localeCompare(b.id);

/** 그달에 한 횟수 (date 까지). 끊기면 의욕이 떨어지는 연속 일수 대신 쓴다 */
export const monthCount = (h: Pick<Habit, 'checks'>, date: DateStr) => h.checks.filter((c) => c.slice(0, 7) === date.slice(0, 7) && c <= date).length;

/** 저절로 체크할 습관: 오늘 공부 시간 · 답한 단어 수가 정한 만큼이면. 오늘 직접 푼 것(log 가 음수)은 건드리지 않는다 */
export function autoChecks(d: Pick<StudyData, 'habits' | 'sessions'>, words: WordsData, today: DateStr, now = Date.now()): Habit[] {
  const due = habitsOf(d, today).filter((h) => h.auto && !h.checks.includes(today) && !((h.log?.[today] ?? 0) < 0));
  if (!due.length) return [];
  let min: number | undefined;
  let seen: number | undefined;
  return due
    .filter((h) => {
      if (h.auto!.kind === 'study') return (min ??= alive(d.sessions).reduce((a, s) => a + (s.date === today ? s.minutes : 0), 0)) >= h.auto!.n;
      return (seen ??= alive(words).filter((w) => w.seen === today).length) >= h.auto!.n;
    })
    .map((h) => toggleHabit(h, today, now));
}

/** 체크 기록은 최근 400일치만 */
const KEEP = 400;

/** 그날 체크·해제 (log 에 시각을 남겨 다른 기기와 합칠 수 있게) */
export function toggleHabit(h: Habit, date: DateStr, now = Date.now()): Habit {
  const on = h.checks.includes(date);
  const checks = on ? h.checks.filter((x) => x !== date) : [...h.checks, date].sort().slice(-KEEP);
  const log = Object.fromEntries(
    Object.entries({ ...(h.log ?? {}), [date]: on ? -now : now })
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-KEEP),
  );
  return { ...h, checks, log };
}

/** 두 기기의 체크 합치기: 날짜마다 늦게 한 것(체크·해제). 기록(log)이 없는 옛 체크는 「아주 예전에 체크함」으로 본다 */
export function mergeHabitChecks(a: Pick<Habit, 'checks' | 'log'>, b: Pick<Habit, 'checks' | 'log'>): Pick<Habit, 'checks' | 'log'> {
  const state = new Map<DateStr, number>();
  const log: Record<DateStr, number> = {};
  for (const h of [a, b]) {
    for (const d of h.checks ?? []) if (!state.has(d)) state.set(d, 0);
    for (const [d, t] of Object.entries(h.log ?? {})) {
      if (Math.abs(t) >= Math.abs(state.get(d) ?? 0)) state.set(d, t);
      if (Math.abs(t) > Math.abs(log[d] ?? 0)) log[d] = t;
    }
  }
  // 체크 목록: 마지막이 체크(+) 이거나 기록 없이 체크돼 있던(0) 날
  const checks = [...state].filter(([, t]) => t >= 0).map(([d]) => d).sort().slice(-KEEP);
  const keep = Object.keys(log).sort().slice(-KEEP);
  return { checks, log: Object.fromEntries(keep.map((d) => [d, log[d]])) };
}

export interface WeekdayRate {
  /** 0 일 ~ 6 토 */
  weekday: number;
  /** 하기로 한 날 수 · 한 날 수 */
  due: number;
  done: number;
  /** 0~100, 하기로 한 날이 없으면 null */
  pct: number | null;
}

/** 최근 weeks 주 동안 요일별 달성률. 오늘은 안 했으면 아직 안 센다 */
export function weekdayRates(habits: Pick<Habit, 'weekdays' | 'checks' | 'created'>[], today: DateStr, weeks = 12): WeekdayRate[] {
  const out: WeekdayRate[] = Array.from({ length: 7 }, (_, weekdayIdx) => ({ weekday: weekdayIdx, due: 0, done: 0, pct: null }));
  for (const h of habits) {
    const checks = new Set(h.checks);
    for (let i = 0; i < weeks * 7; i++) {
      const d = addDays(today, -i);
      if (d < h.created || !habitOn(h, d)) continue;
      const on = checks.has(d);
      if (d === today && !on) continue;
      const r = out[weekday(d)];
      r.due++;
      if (on) r.done++;
    }
  }
  for (const r of out) r.pct = r.due ? Math.round((r.done / r.due) * 100) : null;
  return out;
}
