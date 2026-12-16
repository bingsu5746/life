// 수능 플래너: 하루 목표 순공 시간을 실제 공부 기록으로 조금씩 늘리고, 과목 묶음별로 나눈다
import { addDays, daysBetween } from './dates';
import { alive, type DateStr, type StudyData, type StudySettings } from './model';

/** 2028학년도 수능 (교육부 발표: 2027-11-18 목). 수능 목표에 날을 넣었으면 그 날을 쓴다 */
export const CSAT_DATE = '2027-11-18';

export type CsatPlan = NonNullable<StudySettings['csatPlan']>;
export const PLAN_DEFAULT = { startMin: 240, step: 30, maxMin: 660 } as const;
/** 전날 목표의 이만큼을 채우면 다음 날 늘린다 */
export const PASS = 0.8;

export const csatDate = (s: Pick<StudySettings, 'csatGoal'>) => s.csatGoal?.date ?? CSAT_DATE;

/** 날짜 → 그날 공부한 분 */
export function minutesByDay(d: Pick<StudyData, 'sessions'>): Map<DateStr, number> {
  const by = new Map<DateStr, number>();
  for (const s of alive(d.sessions)) by.set(s.date, (by.get(s.date) ?? 0) + s.minutes);
  return by;
}

/** 시작한 날부터 날마다의 목표(분). 전날 목표의 80% 를 채웠으면 step 만큼 늘리고, 아니면 그대로 */
export function targets(plan: CsatPlan, by: Map<DateStr, number>, until: DateStr): Map<DateStr, number> {
  const out = new Map<DateStr, number>();
  if (until < plan.from) return out;
  let g = Math.min(plan.startMin, plan.maxMin);
  for (const day of daysBetween(plan.from, until)) {
    out.set(day, g);
    if ((by.get(day) ?? 0) >= g * PASS) g = Math.min(plan.maxMin, g + plan.step);
  }
  return out;
}

export type Group = 'math' | 'kor' | 'inq' | 'etc';
export const GROUPS: { key: Group; label: string; share: number }[] = [
  { key: 'math', label: '수학', share: 0.55 },
  { key: 'kor', label: '국어', share: 0.25 },
  { key: 'inq', label: '탐구 (통사 · 통과)', share: 0.15 },
  { key: 'etc', label: '영단어 · 한국사', share: 0.05 },
];

/** 과목 이름으로 묶음을 정한다 (과목 없이 넣은 시간은 기타) */
export function groupOf(name: string | undefined): Group {
  const n = (name ?? '').replace(/\s/g, '');
  if (/수학|대수|미적|확통|확률/.test(n)) return 'math';
  if (/국어|문학|독서|문법|언매|화작|언어와매체|화법/.test(n)) return 'kor';
  if (/한국사/.test(n)) return 'etc';
  if (/통합|사회|과학|탐구|물리|화학|생명|지구|윤리|지리|경제|정치/.test(n)) return 'inq';
  return 'etc';
}

/** 그날 묶음별 공부한 분 */
export function groupMinutes(d: Pick<StudyData, 'sessions' | 'subjects'>, day: DateStr): Record<Group, number> {
  const out: Record<Group, number> = { math: 0, kor: 0, inq: 0, etc: 0 };
  for (const s of alive(d.sessions)) {
    if (s.date !== day) continue;
    out[groupOf(s.subjectId ? d.subjects[s.subjectId]?.name : undefined)] += s.minutes;
  }
  return out;
}

/** 목표를 묶음 비율로 나눈 분 (10분 단위) */
export const share = (goal: number, r: number) => Math.round((goal * r) / 10) * 10;

export interface PlanView {
  goal: number;
  done: number;
  next: number;
  /** 최근 날들: 날짜 · 목표 · 한 것 */
  recent: { day: DateStr; goal: number; done: number }[];
  started: boolean;
  dayN: number;
}

export function planView(d: Pick<StudyData, 'sessions' | 'settings'>, plan: CsatPlan, today: DateStr, days = 14): PlanView {
  const by = minutesByDay(d);
  const t = targets(plan, by, today);
  const goal = t.get(today) ?? plan.startMin;
  const done = by.get(today) ?? 0;
  const next = done >= goal * PASS ? Math.min(plan.maxMin, goal + plan.step) : goal;
  const recent = [...t].slice(-days).map(([day, g]) => ({ day, goal: g, done: by.get(day) ?? 0 }));
  return { goal, done, next, recent, started: today >= plan.from, dayN: t.size };
}

/** 플래너를 시작할 때 습관으로 넣어 주는 체크리스트: 공부 자체는 목표 시간이 재니까, 생활 습관만 짧게 */
export const STARTER_HABITS: { name: string; icon: string; weekdays: number[] }[] = [
  { name: '5시 기상', icon: '🌅', weekdays: [] },
  { name: '영단어', icon: '📖', weekdays: [] },
  { name: '22시 취침', icon: '😴', weekdays: [] },
];

/** 예전 판이 넣은 체크리스트 정리: 이름 바꿀 것 · 보관할 것 (사용자가 직접 만든 습관은 건드리지 않는다) */
export const OLD_HABIT_RENAME: Record<string, string> = { '영어 단어 20분': '영단어' };
export const OLD_HABIT_ARCHIVE = ['공부할 때 폰은 다른 방에', '오늘 배운 수학 개념 부모님께 설명하기', '국어 문법 강의 1강', '탐구 강의 1강 + 그날 복습', '한국사 강의 1강'];
export const HABITS_V = 2;

export function migrateHabits<H extends { name: string; archived?: boolean }>(list: H[]): H[] {
  const out: H[] = [];
  for (const h of list) {
    if (h.archived) continue;
    if (OLD_HABIT_ARCHIVE.includes(h.name)) out.push({ ...h, archived: true });
    else if (OLD_HABIT_RENAME[h.name]) out.push({ ...h, name: OLD_HABIT_RENAME[h.name] });
  }
  return out;
}

/** 월별 로드맵 (그 달 첫날 기준으로 지금 달을 고른다) */
export const ROADMAP: { from: string; title: string; label: string; items: string[] }[] = [
  { from: '2026-12', title: '12월', label: '리셋', items: ['생활 복구: 5시 기상 · 22시 취침', '부모님과 수학 진단: 어느 단원부터 무너졌는지', '국어 문법 · 탐구 · 한국사: 무엇으로 공부할지 정하기 (가진 문제집 · 인강)'] },
  { from: '2027-01', title: '1월', label: '방학 · 수학 대수', items: ['수학: 지수 · 로그 → 삼각함수 → 수열 개념 + 기본 문제', '국어: 문법 개념 정리, 기출 지문 매일 (시간 재기)', '통합사회 개념 1회독 · 한국사 개념 1회독'] },
  { from: '2027-02', title: '2월', label: '미적분I · 확통', items: ['수학: 극한 · 연속 → 미분 → 적분, 확통 정리', '국어: 문법 문제집 시작, 문학 갈래별 기출', '통합과학 개념 1회독 · 통합사회 마무리'] },
  { from: '2027-03', title: '3월', label: '진단', items: ['3월 학평으로 위치 확인', '평가원 2028 수능 시행 기본계획(출제범위) 확인 → 계획 맞추기', '수학: 유형 문제로 개념 굳히기'] },
  { from: '2027-04', title: '4–5월', label: '기출 1회독', items: ['수학: 출제범위 기출 1회독, 틀린 문항 표시', '국어: 기출 세트를 실전 시간으로, 마지막 지문 시간 확보', '탐구: 학평 · 예시문항'] },
  { from: '2027-06', title: '6월', label: '평가원 첫 확인', items: ['6월 모의평가 → 과목별 점검, 목표 대학 라인 다시 보기'] },
  { from: '2027-07', title: '7–8월', label: '여름방학', items: ['수학: 기출 2회독 + 약점 단원', '국어: 주 2회 실전 모의고사', '탐구: 실전 모의고사 · 오답'] },
  { from: '2027-09', title: '9월', label: '마지막 점검', items: ['9월 모의평가 → 최종 목표 라인', '부족한 단원만 집중'] },
  { from: '2027-10', title: '10월–수능', label: '실전', items: ['전 과목 실전 모의고사, 시간 배분 고정', '수능 시간표대로 생활 리듬', '새것보다 오답 반복'] },
];
export function roadmapIndex(today: DateStr): number {
  const ym = today.slice(0, 7);
  return ROADMAP.reduce((a, r, i) => (r.from <= ym ? i : a), 0);
}

/** 방학 하루 시간표 (최종 목표 11시간 기준) */
export const DAY_TABLE: { time: string; what: string; math?: boolean }[] = [
  { time: '05:00', what: '기상 · 홈트 15분 · 영단어 20분' },
  { time: '06:00–08:30', what: '수학 개념 (부모님 영상)', math: true },
  { time: '09:00–11:30', what: '국어: 문법 개념 → 기출 지문 (시간 재기)' },
  { time: '12:30–15:00', what: '수학 문제 (오늘 개념 확인)', math: true },
  { time: '15:20–17:00', what: '탐구 개념 + 복습 (월수금 통사 · 화목토 통과)' },
  { time: '18:30–20:30', what: '수학: 부모님과 질문 · 검사', math: true },
  { time: '20:30–21:30', what: '오늘 오답 · 수/토 한국사' },
  { time: '21:30', what: '내일 할 것 적기 → 22시 취침' },
];

export const newPlan = (today: DateStr): CsatPlan => ({ from: today, ...PLAN_DEFAULT, habitsV: HABITS_V });
export const yesterday = (today: DateStr) => addDays(today, -1);
