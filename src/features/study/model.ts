// 공부 도우미의 자료 모양 (설계: docs/superpowers/specs/2026-10-23-study-planner-design.md §8.1)
// 모든 항목은 고친 시각(updatedAt)을 갖고, 지운 항목은 deleted 표시로 남겨 다른 기기에도 알린다.

export type Id = string;
/** 날짜 YYYY-MM-DD (그 기기 시간대 기준) */
export type DateStr = string;
/** 페이지(또는 Day) 범위, 양 끝 포함 */
export type Range = [number, number];
/** 체크 기록: [시작, 끝, 체크한 시각] — 두 기기에서 따로 체크해도 합칠 수 있게 시각을 남긴다 */
export type Mark = [number, number, number];

export interface Stamp {
  updatedAt: number;
  deleted?: true;
}

export interface StudySettings {
  /** 하루가 시작되는 시각 (0~6시). 이 시각 전은 전날로 친다 */
  dayStart: number;
  /** 쉬는 요일 (0=일 … 6=토) */
  restDays: number[];
  /** 빼는 날짜 (여행·행사) */
  offDates: DateStr[];
  /** 과외 수업이 있는 날은 평소의 몇 배만 배정할지 (0~1) */
  tutorRatio: number;
  /** 하루 최대 (넘으면 경고만) */
  dailyMax: number | null;
  /** 다시 보기 간격 (상자 1~5, 일) */
  intervals: number[];
  /** 객관식으로 오를 수 있는 가장 높은 상자 */
  quizMaxBox: number;
  /** 모르는 단어 모음: 하루 새 단어 수 */
  inboxPerDay: number;
  /** 단어장 계획에도 과외 날 비율을 쓸지 */
  wordsUseTutorRatio: boolean;
  pomo: { work: number; short: number; long: number; every: number };
  /** 메뉴에서 숨긴 칸 (예: 'preview') */
  hiddenTabs?: string[];
  /** 주마다 요일별 공부 시간 목표(분): 그 주 월요일 → [월 … 일] */
  weekTargets?: Record<DateStr, number[]>;
  /** AI 코치가 짠 요일별 할 일 (주간 계획에 넣었을 때): 그 주 월요일 → [월 … 일][] */
  /** 오답 미니 모의고사 기록 (최근 100번): 날짜 · 과목(없으면 모든 과목) · 낸 문제 · 푼 문제 · 맞힌 문제 · 걸린 분 */
  miniTests?: { at: number; date: DateStr; subjectId?: Id; n: number; solved: number; right: number; minutes: number }[];
  weekItems?: Record<DateStr, { subject: string; what: string; minutes: number }[][]>;
  /** 풀이 AI 하루 한도 (서비스 화면에서 본 숫자를 직접 넣음) */
  solveLimits?: Record<string, number>;
  /** 메인 아침 루틴 숨기기 */
  morningOff?: boolean;
  /** 학교 시간표: 요일(1=월 … 5=금, 6=토)마다 그날 수업 과목 (교시 순) */
  schoolTimetable?: Record<string, Id[]>;
  /** 운동 목표: 일주일에 몇 번 · 몇 분 */
  fitnessGoal?: { perWeek?: number; minutes?: number };
  /** 한 달 지출 예산 (원) */
  monthlyBudget?: number;
  /** 내신 목표 역산: 과목마다 학기 목표 점수(100점 환산)와 반영 비율 · 이미 받은 점수 */
  semesterGoals?: Record<Id, SemesterGoal>;
  /** 일기 쓰라는 알림 시각 HH:MM */
  diaryTime?: string;
  /** 일기 안 쓴 날 밤 10시 ~ 새벽 2시 한 시간마다 알림. false 면 끔 (없으면 켜짐) */
  diaryNag?: boolean;
  /** 단어 퀴즈 알림 시각 (자주 틀린 단어 3개) */
  wordQuizTime?: string;
  /** 생일 · 선물 계획: 이름 · 월-일 · 선물 예산(원) · 선물 생각 */
  birthdays?: { id: Id; name: string; md: string; budget?: number; idea?: string }[];
  /** 일기 속 사람: 이름 · 다르게 부르는 말 (일기에서 찾아 모아 본다) */
  diaryPeople?: { id: Id; name: string; aliases: string[] }[];
  /** 이미 축하한 신기록 (최근 50개 key) */
  celebrated?: string[];
  /** 보고 싶은 영화 소식 (최근 40개): OTT · 극장 상영 · 재개봉. key 로 같은 소식은 한 번만 */
  movieNews?: { key: string; movieId: Id; text: string; at: number; read?: boolean }[];
  /** 쉬는 시간 단어 알림: 1교시 시작 · 수업 길이(분) · 쉬는 시간(분) · 하루 몇 번 */
  breakWords?: { start: string; len: number; rest: number; per: number };
  /** 하루 마감 체크인 알림 시각 HH:MM */
  checkinTime?: string;
  /** 잠 목표 (시간) */
  sleepGoal?: number;
  /** 잘 시간 알림: 다음 날 일어날 시각(평일 · 주말) − 잠 목표 = 잘 시각, 그보다 before 분 먼저 알림 */
  bedRemind?: { weekday: string; weekend: string; before: number };
  /** 약 · 영양제: 이름 · 먹는 시각들 (알림) */
  meds?: { id: Id; name: string; times: string[]; memo?: string }[];
  /** 먹었다고 체크한 것: 날짜 → 「약 id@시각」 목록 (최근 60일) */
  medLog?: Record<DateStr, string[]>;
  /** 집중 화면에서 틀 유튜브 (영상 · 재생목록, 이름은 내가 붙임) */
  focusVideos?: { kind: 'v' | 'list'; id: string; name: string }[];
  /** 시장: 포인트로 살 보상 · 산 기록 · 포인트 규칙 */
  market?: MarketSettings;
  /** 일정 날 비 예보 알림 (끄면 false) */
  rainRemind?: boolean;
  /** 방학 계획 */
  vacation?: { from: DateStr; to: DateStr; dailyMin: number; goals: { id: Id; text: string; done: boolean }[]; memo?: string };
  /** 시험 끝나고 할 것 (가장 가까운 시험이 끝나는 날 알려 준다) */
  afterExam?: { id: Id; text: string; done: boolean }[];
  /** 과목별 교과서 PDF: 책의 1쪽이 PDF 몇 번째 장인지 (파일은 이 기기 IndexedDB) */
  textbooks?: Record<Id, { name: string; offset: number }>;
  /** 일주일에 쓸 돈 한도 (넘으면 저녁 알림) */
  weeklyLimit?: number;
  /** 날씨 위치 (없으면 노원구) */
  weatherPlace?: { lat: number; lon: number; name: string };
  /** 내 학교 (나이스에서 급식·학사일정·시간표를 받을 때) */
  school?: { name: string; grade?: number; cls?: string };
  /** 마지막으로 백업 파일을 내려받은 날 */
  lastBackup?: DateStr;
  /** 시험 기간 게임 목표: 시험 examDays 일 전부터 하루 min 분까지 */
  gameLimit?: { min: number; examDays: number };
  /** 롤 라이엇 ID (이름#태그) */
  lolId?: string;
  /** 내 Steam ID (17자리, 가진 게임 · 찜 목록 보기) */
  steamId?: string;
  /** 슛 목표 (%): 야투 · 3점 · 2점 */
  shotGoals?: { fg?: number; three?: number; two?: number };
  /** 농구 목표 성공률 (%) */
  bbGoals?: { ft?: number; fg?: number; tp?: number };
  /** 올해 읽을 책 수 */
  readingGoal?: number;
  /** 새 시험 계획의 기본값 (지난 시험 돌아보기에서 정함) */
  examPlanDefaults?: { weekday: number; weekend: number; perLine: number };
  /** 일기 양식: 쓸 칸들 · 새 일기에 오늘 한 것을 미리 채울지 */
  diaryForm?: { parts: string[]; autoFill: boolean; known?: string[] };
  /** 메인 화면에서 숨긴 영역 (예: 'money') */
  hiddenAreas?: string[];
  /** 메인 화면: 카드 순서 · 숨긴 카드 · 숨긴 칸(바로 가기 · 아침 · 학교 · 쓸모없는 지식) */
  homeOrder?: string[];
  homeHide?: string[];
  /** 목표 등급: 성적 종류마다 과목 이름 → 등급 */
  gradeGoals?: { school?: Record<string, number>; mock?: Record<string, number> };
  /** 목표 대학 · 학과 (목표 성적은 직접 넣는다) */
  univGoals?: UnivGoal[];
  /** 수능 목표: 수능 날(직접 넣음) · 과목 이름 → 목표 등급 · 백분위 · 원점수 */
  csatGoal?: CsatGoal;
  /** 달력 칸 아래 점에서 뺄 종류 (과외 · 결제 …) */
  calHide?: string[];
  /** 수능 플래너: 시작한 날 · 첫 하루 목표(분) · 하루에 늘리는 분 · 최대(분) */
  csatPlan?: { from: DateStr; startMin: number; step: number; maxMin: number; habitsV?: number };
}

export interface CsatGoal {
  date?: DateStr;
  subjects: Record<string, { grade?: number; percentile?: number; raw?: number }>;
}

/** 시장: 은화(100 = 1금화)를 공부로 벌고, 오락 · 물건을 사고, 은행(적금 · 대출) · 과목 주식. 돈은 모두 은화로 적는다 */
export interface MarketSettings {
  /** 이날부터 센다 */
  since: DateStr;
  /** 일주일 공부 목표 (분, 주급 기준) */
  weeklyTarget: number;
  /** 하루 최소 공부 (분): 못 채우면 벌금 */
  minDay: { weekday: number; weekend: number };
  /** 실제 물건: 1금화 = 몇 원 */
  wonPerGold: number;
  items: MarketItem[];
  /** 산 것. 이용권은 expires 까지 쓸 수 있고(산 날 쓰면 벌금), 오락 이용권은 쓴 때(usedAt)를 적는다 */
  buys: { id: Id; itemId: Id; name: string; kind: MarketItem['kind']; minutes?: number; price: number; tax: number; at: number; used?: boolean; expires?: DateStr; usedAt?: number; passDate?: DateStr; effect?: MarketItem['effect']; piece?: boolean }[];
  savings: { id: Id; amount: number; at: number; weeks: number; rate: number; closedAt?: number }[];
  loans: { id: Id; amount: number; at: number; due: DateStr; rate: number; repays: { at: number; amount: number }[] }[];
  /** 과목 주식 사고판 기록 (qty: 산 것 +, 판 것 −) */
  trades: { id: Id; subjectId: Id; qty: number; price: number; at: number }[];
  /** 날마다 게임한 분 (Steam · 롤에서 받아 적어 둔 것) */
  play: Record<DateStr, number>;
  /** 주식에서 뺀 과목 · 시험 3주 전부터만 내리는 과목 */
  stockOff?: Id[];
  examOnly?: Id[];
  /** 악마의 계약서: 그날(date) 공부 minutes 를 채우면 stake × mult, 못 채우면 stake 를 잃는다 */
  contracts?: { id: Id; at: number; date: DateStr; minutes: number; stake: number; mult: number }[];
  /** 성적 배당권: until 까지 그 과목 성적이 target 등급 이내면 stake × mult */
  bets?: { id: Id; at: number; kind: 'school' | 'mock'; subject: string; target: number; stake: number; mult: number; until: DateStr }[];
  /** 공부 복권: 낸 돈 · 당첨 은화 */
  lotto?: { id: Id; at: number; price: number; prize: number }[];
  /** 티어 (3달마다 처음부터): 시즌 · 지금 등급 0 브론즈 ~ 3 다이아 */
  tier?: { season: string; rank: number };
  /** 시험이 끝난 주 할인 (0~0.9) */
  postExamSale?: number;
  /** 가격 판: 2 = 상점 값 1.5배로 올린 뒤 */
  priceV?: number;
}
export interface MarketItem {
  id: Id;
  name: string;
  /** game: 게임 이용권(분) · fun: 그 밖 오락(분) · meet: 약속(친구 · 가족, 사치세 없음) · thing: 실제 물건(원) */
  /** pass: 하루 쉬기권 (그날 하루 최소 공부 벌금 없음) */
  kind: 'game' | 'fun' | 'meet' | 'thing' | 'pass' | 'perk';
  /** 이용권 분 (game · fun) */
  minutes?: number;
  /** 기본 값 (은화). thing 이면 won 으로 계산 */
  price: number;
  won?: number;
  /** 물건: 몇 조각으로 나눠 사는지 (없으면 한 번에) */
  pieces?: number;
  /** 물건: 살 수 있는 티어 (0 브론즈 ~ 3 다이아) */
  tier?: number;
  /** 위시리스트에서 올린 것 */
  wishId?: Id;
  /** perk: fever 피버타임(1시간 공부 은화 2배) · shield 연속 실드 · half 내일 계획 반토막 · permit 허가권 */
  effect?: 'fever' | 'shield' | 'half' | 'permit';
}

/** 목표 대학 · 학과 하나: 내신 목표 평균 등급 · 모의고사 과목별 목표 (등급 · 백분위) */
export interface UnivGoal {
  id: Id;
  univ: string;
  major?: string;
  /** 내신 목표 평균 등급 (1~9) */
  school?: number;
  /** 모의고사 과목 이름 → 목표 */
  mock?: Record<string, { grade?: number; percentile?: number }>;
  memo?: string;
}

export interface Subject extends Stamp {
  id: Id;
  name: string;
  color: string;
  order: number;
  /** 주간 목표 공부 시간 (분) */
  weeklyGoal?: number;
  /** 학교 진도 기록 (오래된 것부터, 최근 30개) */
  progress?: ProgressEntry[];
}

/** 학교에서 어디까지 나갔는지 */
export interface ProgressEntry {
  date: DateStr;
  text: string;
  /** 고친 시각 (두 기기에서 따로 고쳤을 때 합치기용) */
  at?: number;
}

/** 시험 범위 한 줄 (체크하며 공부) */
export interface ScopeLine {
  id: Id;
  text: string;
  done: boolean;
  /** 체크·고친 시각 (두 기기에서 따로 체크해도 합칠 수 있게) */
  at?: number;
}

/** 한 과목의 시험 범위 */
export interface ExamScope {
  id: Id;
  subjectId: Id;
  /** 이 과목 시험 날 (없으면 시험 날) */
  date?: DateStr;
  lines: ScopeLine[];
  note?: string;
  /** 고친 시각 */
  at?: number;
}

/** 시험 기간의 하루: 그날 보는 과목들 */
export interface ExamDay {
  date: DateStr;
  subjectIds: Id[];
  /** 고친 시각 */
  at?: number;
}

/** school: 내신(학교 시험), mock: 모의고사·수능, other: 그 밖 */
export type ExamKind = 'school' | 'mock' | 'other';

export interface SemesterGoal {
  /** 학기 목표 (100점 환산) */
  target: number;
  /** 반영 항목: 중간 · 기말 · 수행평가 … (비율 %, 받은 점수는 100점 만점으로) */
  parts: { name: string; weight: number; score?: number }[];
}

/** 시험 공부 자동 계획 설정 (시험마다) */
export interface ExamPlanSettings {
  on: boolean;
  /** 하루에 쓸 수 있는 시간 (분): 평일 · 주말 */
  weekday: number;
  weekend: number;
  /** 범위 한 줄을 처음 공부하는 데 드는 시간 (분) */
  perLine: number;
  /** 복습 시간 = 처음 공부 시간 × 이 값 */
  review: number;
  /** 과목마다 내가 정한 시간 배수 */
  weights?: Record<Id, number>;
  /** 복습·훑어보기·오답 항목을 끝낸 날 */
  done?: Record<string, DateStr>;
  /** 오늘 할 것을 고정한 목록 */
  lock?: { date: DateStr; ids: string[] };
  /** 계획을 처음 켠 날 */
  started?: DateStr;
}

export interface Exam extends Stamp {
  id: Id;
  name: string;
  /** 시험 시작 날 (과목마다 다르면 첫날) */
  date: DateStr;
  /** 여러 날 보는 시험의 마지막 날 (하루만 보면 없음) */
  end?: DateStr;
  kind?: ExamKind;
  /** 날짜별 시험 과목 (여러 날 보는 시험) */
  days?: ExamDay[];
  scopes?: ExamScope[];
  /** 자동 계획 설정 */
  plan?: ExamPlanSettings;
}

/** 성적 한 과목 */
export interface GradeScore {
  id: Id;
  /** 과목 이름 (모의고사 과목은 내 과목 목록과 다를 수 있어 이름으로 둔다) */
  subject: string;
  /** 원점수 */
  raw?: number;
  /** 만점 (없으면 100) */
  full?: number;
  /** 등급 (1~9) */
  grade?: number;
  /** 내신: 과목 평균 */
  average?: number;
  /** 모의고사: 표준점수 */
  standard?: number;
  /** 모의고사: 백분위 */
  percentile?: number;
  /** 틀린 문항 번호 */
  wrong?: number[];
  at?: number;
}

/** 예습 한 가지: 수업 전에 미리 볼 곳 */
export interface PreviewItem extends Stamp {
  id: Id;
  subjectId: Id;
  /** 수업 날 (이날 수업 전까지 예습) */
  date: DateStr;
  /** 예습할 곳 (예: 3단원 2절, 교과서 58~63쪽) */
  text: string;
  done: boolean;
  doneAt?: number;
  /** 예습하며 궁금했던 것 (수업 때 확인) */
  questions?: string;
  /** 수업 듣고 나서: ok 이해함, some 조금 헷갈림, no 모르겠음 */
  after?: 'ok' | 'some' | 'no';
  created: number;
}

/** 수행평가 */
export interface Assessment extends Stamp {
  id: Id;
  subjectId: Id;
  title: string;
  /** 내는 날 · 발표하는 날 */
  due: DateStr;
  /** 준비할 것 (체크하며) */
  steps: ScopeLine[];
  done: boolean;
  memo?: string;
  created: number;
}

/** 백지 복습: 단원 이름만 보고 떠올려 쓴 뒤 핵심 내용과 비교 */
export interface BlankSheet extends Stamp, Review {
  id: Id;
  subjectId: Id;
  /** 단원 이름 (떠올릴 때 보이는 것) */
  title: string;
  /** 핵심 내용 (한 줄에 하나) */
  points: ScopeLine[];
  /** 떠올려 본 기록 (최근 10개) */
  tries: { id: Id; date: DateStr; missed: Id[]; at?: number }[];
  created: number;
}

/** 하루 잠·컨디션 (id 는 날짜) */
export interface DayCondition extends Stamp {
  id: DateStr;
  /** 잠든 시각 HH:MM (전날 밤) */
  sleep?: string;
  /** 일어난 시각 HH:MM */
  wake?: string;
  /** 컨디션 1(나쁨)~5(좋음) */
  mood?: number;
  /** 오늘 계획을 다 못 했을 때 고른 이유 */
  missed?: string[];
}

/** 주간 돌아보기 한 줄 (id 는 그 주 월요일) */
export interface WeekNote extends Stamp {
  id: DateStr;
  text: string;
  /** 다음 주에 바꿀 한 가지 (이 주를 돌아보며 정함) */
  change?: string;
  /** 다음 주가 끝날 때: 지켰는지 */
  kept?: boolean;
}

/** 지난 성적 (시험 한 번) */
export interface GradeRecord extends Stamp {
  id: Id;
  kind: 'school' | 'mock';
  /** 모의고사 학년 (학교에서 보는 것 · 혼자 푸는 고3·수능) */
  level?: '고1' | '고2' | '고3';
  /** 예: 1학년 2학기 기말고사, 6월 모의고사 */
  name: string;
  date: DateStr;
  /** 이 앱의 시험에서 넣었으면 그 시험 */
  examId?: Id;
  scores: GradeScore[];
  memo?: string;
}

export interface Unit {
  name: string;
  from: number;
  to: number;
  /** 계획에서 뺄 단원 */
  skip?: boolean;
}

export interface Book extends Stamp {
  id: Id;
  name: string;
  subjectId: Id;
  units: Unit[];
  done: Mark[];
  undone: Mark[];
  /** 쪽 없는 문제집: 단원 하나가 한 칸 (계획 · 진도를 단원 수로) */
  unitOnly?: boolean;
}

/** 오늘 분량: 오늘 처음 볼 때 정해서 오늘 동안은 바꾸지 않는다 (§5.4) */
export interface TodayLock {
  date: DateStr;
  items: number[];
}

export interface Plan extends Stamp {
  id: Id;
  /** 문제집(book) 또는 단어장(words: 단위는 Day) */
  target: 'book' | 'words';
  targetId: Id;
  /** 계획에 넣을 범위 (단원·페이지를 고른 결과) */
  range: Range[];
  start: DateStr;
  examId?: Id;
  due?: DateStr;
  /** 마감 날도 공부하는 날에 넣을지 */
  includeDue: boolean;
  /** 이 계획만의 쉬는 요일 (없으면 공부 설정) */
  restDays?: number[];
  dailyMax?: number | null;
  todayLock?: TodayLock;
  /** 지난 오늘 분량 중 못 한 양 (「밀려서 늘었어요」 안내용) */
  carried?: { date: DateStr; count: number };
  /** 처음 계획한 하루 평균 (너무 많음 경고의 기준) */
  baseline: number;
  finished?: boolean;
}

export interface Tutor extends Stamp {
  id: Id;
  name: string;
  subjectId: Id;
  weekdays: number[];
  /** 수업 시각 HH:MM (선택) */
  time?: string;
  /** 수업 길이 (분). 시각과 함께 있으면 수업이 끝난 뒤 공부 기록에 저절로 들어간다 */
  minutes?: number;
  /** 수업하는 곳 (집 · 학원 · 카페 …) */
  place?: string;
  cancelled: DateStr[];
  extra: DateStr[];
}

export interface HwItem {
  id: Id;
  kind: 'pages' | 'text' | 'words';
  /** 내 문제집이면 그 id (풀면 문제집 진도에도 들어감) */
  bookId?: Id;
  bookName?: string;
  range?: Range;
  text?: string;
  wordListId?: Id;
  /** 페이지 숙제: 푼 페이지 (내 문제집이 아닐 때), 그 밖: 다 했는지 */
  doneRanges?: Range[];
  done?: boolean;
  /** 질문 메모 (다음 수업에서 물어볼 것) */
  question?: string;
  /** 고친 시각 (두 기기에서 따로 체크해도 합칠 수 있게) */
  at?: number;
}

export interface Homework extends Stamp {
  id: Id;
  tutorId: Id;
  given: DateStr;
  due: DateStr;
  dueManual: boolean;
  /** 마감 날(수업 날)까지 나눌지, 전날까지 나눌지 */
  includeDue: boolean;
  items: HwItem[];
  note: string;
}

export type WrongReason = 'concept' | 'calc' | 'misread' | 'time' | 'guess' | 'etc';

export interface Review {
  /** 0 = 아직 안 봄, 1~5 상자 */
  box: number;
  due: DateStr;
  wrong: number;
  learned?: boolean;
}

export interface WrongNote extends Stamp, Review {
  id: Id;
  subjectId: Id;
  bookId?: Id;
  page?: number;
  number?: string;
  question: string;
  photos: Id[];
  myAnswer: string;
  answer: string;
  reason: WrongReason | null;
  memo: string;
  /** 나에게 한마디 (실수 안 하려고 적어 두는 짧은 글, 오래된 것부터) */
  comments?: NoteComment[];
  /** 기출·모의고사 풀이에서 넣은 오답이면 그 풀이 */
  paperId?: Id;
  /** 다시 풀기에서 연달아 맞힌 횟수 (2번이면 졸업 = 해결됨) */
  okRun?: number;
  /** 영어 어법 오답이면 그 유형 (src/features/study/grammar.ts 의 key) */
  grammar?: string;
  created: number;
}

/** AI 풀이 대화 (저장소에 모아 둔다. 사진은 R2 열쇠만) */
export interface SolvedProblem extends Stamp {
  id: Id;
  title: string;
  subjectId?: Id;
  at: number;
  /** 답에는 고른 서비스(engine) · 걸린 시간(ms) · 사진 문제였는지(img) */
  msgs: { role: 'user' | 'assistant'; text: string; model?: string; error?: boolean; imgKeys?: string[]; engine?: string; ms?: number; img?: boolean }[];
}

export interface NoteComment {
  id: Id;
  date: DateStr;
  text: string;
  at?: number;
}

/** 기출·모의고사 풀이 기록 (옛 수능·모의고사를 찾아 풀었거나 모의고사 모음집) */
export interface PastPaper extends Stamp {
  id: Id;
  subjectId: Id;
  /** csat: 수능, kice: 평가원 모의평가, edu: 교육청 학력평가, other: 사설·기타 */
  kind: 'csat' | 'kice' | 'edu' | 'other';
  /** 학년 (고2 · 고3 수능) */
  level?: '고1' | '고2' | '고3';
  /** 수능 · 모의고사 영역 (국어 · 수학 · 영어 · 한국사 · 탐구 …) */
  section?: string;
  /** 시험 이름 (예: 2025학년도 수능, 2024년 6월 모의평가) */
  title: string;
  /** 모의고사 모음 문제집이면 그 문제집 */
  bookId?: Id;
  /** 푼 날 */
  date: DateStr;
  score?: number;
  /** 만점 (없으면 100) */
  full?: number;
  grade?: number;
  /** 걸린 시간 (분) */
  minutes?: number;
  /** 틀린 문항 번호 */
  wrong: number[];
  /** 문항별 걸린 초 (모의고사 보기에서 문항별 시간을 쟀을 때) */
  qTimes?: Record<number, number>;
  memo?: string;
  created: number;
}

// ===== 공부 밖의 영역: 운동 · 돈 · 취미 =====

/** 운동 한 번 */
export interface Workout extends Stamp {
  id: Id;
  date: DateStr;
  /** 종류 (예: 달리기, 헬스, 홈트) */
  kind: string;
  minutes?: number;
  /** 거리 km */
  distance?: number;
  /** 근력 운동 내용 (예: 스쿼트 3×10 40kg) */
  detail?: string;
  /** 힘든 정도 1 가볍게 · 2 보통 · 3 힘들게 */
  effort?: number;
  memo?: string;
  /** 농구 기록 (종류가 농구일 때) */
  bb?: BasketballStat;
  created: number;
}

/** 농구 한 번의 기록 (경기면 내 기록, 연습이면 슈팅 수 등) */
export interface BasketballStat {
  mode: 'game' | 'practice';
  /** 경기 결과 */
  result?: 'win' | 'lose' | 'draw';
  pts?: number;
  reb?: number;
  ast?: number;
  stl?: number;
  blk?: number;
  /** 2점슛 넣은 수 · 던진 수 */
  fgm?: number;
  fga?: number;
  /** 3점슛 */
  tpm?: number;
  tpa?: number;
  /** 자유투 */
  ftm?: number;
  fta?: number;
  /** 연습: 무엇을 연습했고 몇 개 중 몇 개 넣었는지 */
  items?: PracticeItem[];
  /** 코트 (어디서 했는지) */
  court?: string;
  /** 슛 위치 (홈코트 사진에서): [가로 0~1000, 세로 0~1000(베이스라인이 0), 넣었으면 1] */
  shots?: [number, number, 0 | 1][];
  /** 홈코트 화면에 적힌 값 (페인트 · 미드레인지 · 3점 %, 걸린 초) */
  hc?: { paint?: number; mid?: number; three?: number; secs?: number };
}

export interface PracticeItem {
  name: string;
  /** 어느 슛으로 셀지 (없으면 성공률만) */
  kind?: 'fg' | 'tp' | 'ft';
  made?: number;
  att?: number;
}

/** 몸무게·키 (id 는 날짜) */
export interface BodyLog extends Stamp {
  id: DateStr;
  weight?: number;
  /** 키 cm */
  height?: number;
}

/** 영화: 보고 싶은 것 · 본 것 (별점 · 한줄평) */
export interface Movie extends Stamp {
  id: Id;
  title: string;
  /** 개봉한 해 (같은 제목 구분용, 선택) */
  year?: number;
  status: 'want' | 'watched';
  /** 0.5 ~ 5 (0.5 단위) */
  rating?: number;
  comment?: string;
  /** 명대사 */
  quote?: string;
  /** 긴 리뷰 */
  review?: string;
  /** 영화 목록에서 골랐을 때 따라오는 정보 (시상식 요약용) */
  genre?: string;
  nation?: string;
  director?: string;
  /** 보고 싶은 이유 · 추천해 준 사람 (보기 전 메모) */
  why?: string;
  recBy?: string;
  /** 본 영화 중 또 보고 싶은 것 */
  rewish?: boolean;
  /** 태그 (혼자 · 울었다 …) */
  tags?: string[];
  /** 처음 본 뒤에 또 본 기록 */
  again?: { date: DateStr; where?: string }[];
  /** 본 날 */
  watched?: DateStr;
  /** 개봉일 (보고 싶은 영화) */
  release?: DateStr;
  /** 어디서 (극장 · 넷플릭스 …) */
  where?: string;
  created: number;
}

/** 돈: 쓴 것 · 들어온 것 */
export interface MoneyTx extends Stamp {
  id: Id;
  date: DateStr;
  type: 'out' | 'in';
  /** 원 */
  amount: number;
  category: string;
  memo?: string;
  /** 고정 지출·수입에서 자동으로 넣은 것이면 그 규칙 */
  ruleId?: Id;
  /** 빚: 갚을 날 (그 전날 아침 알림) */
  due?: DateStr;
  created: number;
}

/** 고정 지출·수입: 매일 · 매주 · 매달 · 매년 자동으로 넣는다 */
export interface MoneyRule extends Stamp {
  id: Id;
  /** 예: 넷플릭스, 용돈 */
  name: string;
  type: 'out' | 'in';
  amount: number;
  category: string;
  freq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  /** 매주: 요일(0=일 … 6=토), 매달: 날짜(1~31, 그 달에 없으면 마지막 날) */
  day?: number;
  /** 이날부터 (매년이면 이 날짜의 월·일마다) */
  start: DateStr;
  /** 이날까지 (없으면 계속) */
  end?: DateStr;
  paused?: boolean;
  created: number;
}

/** 모으기 목표 */
export interface SavingGoal extends Stamp {
  id: Id;
  name: string;
  /** 목표 금액 (원) */
  target: number;
  /** 모은 기록 (빼면 음수) */
  deposits: { id: Id; date: DateStr; amount: number; at?: number }[];
  due?: DateStr;
  done?: boolean;
  /** 용돈이 들어오면 이 비율(%)만큼 저절로 모으기 · 이 날부터 들어온 용돈만 */
  autoPct?: number;
  autoSince?: DateStr;
  created: number;
}

export interface Hobby extends Stamp {
  id: Id;
  name: string;
  /** 일주일 목표 시간 (분) */
  weeklyGoal?: number;
  order: number;
}

/** 취미 한 번 */
export interface HobbyLog extends Stamp {
  id: Id;
  hobbyId: Id;
  date: DateStr;
  minutes?: number;
  memo?: string;
  created: number;
}

/** 하고 싶은 것 (책·영화·드라마·게임·장소·그 밖) */
export interface WishItem extends Stamp {
  id: Id;
  kind: 'book' | 'movie' | 'show' | 'game' | 'place' | 'thing' | 'other';
  title: string;
  /** 물건: 가격 (원) · 파는 곳 주소 */
  won?: number;
  link?: string;
  status: 'want' | 'doing' | 'done';
  /** 별점 1~5 (끝낸 것) */
  rating?: number;
  note?: string;
  doneDate?: DateStr;
  created: number;
}

/** 일기 (id 는 날짜, 하루에 하나) */
export interface DiaryEntry extends Stamp {
  id: DateStr;
  /** 기분 1(나쁨)~5(좋음) */
  mood?: number;
  title?: string;
  text: string;
  /** 양식 칸마다 쓴 것 (오늘 한 것 · 좋았던 것 · 꿈 …) */
  parts?: Record<string, string>;
  /** 사진 (오답 사진처럼 기기에 저장, 최대 4장) */
  photos?: Id[];
  /** 짧은 영상 (10초까지, 최대 2개) */
  videos?: Id[];
  /** 일기를 안 쓴 날 기록만으로 저절로 만든 것 (직접 저장하면 사라짐) */
  auto?: boolean;
}

/** 국어·영어 지문 (헷갈리는 지문을 다시 보려고 모아 둔다) */
export interface Passage extends Stamp {
  id: Id;
  lang: 'ko' | 'en';
  title: string;
  /** 출처: 교재·쪽·시험 */
  source?: string;
  text: string;
  /** 헷갈린 점 · 핵심 · 주제 */
  note?: string;
  /** 영어 지문 해석 */
  translation?: string;
  /** 헷갈려서 다시 볼 지문 */
  confusing: boolean;
  /** 다시 본 날들 */
  seen?: DateStr[];
  photos?: Id[];
  created: number;
}

/** 게임 (하는 중 · 하고 싶은 것 · 끝낸 것) */
export interface Game extends Stamp {
  id: Id;
  title: string;
  /** 기기: PC · 스위치 · 플스 · 폰 … */
  platform?: string;
  status: 'want' | 'playing' | 'done';
  /** 0.5 ~ 5 */
  rating?: number;
  /** 한 시간 (대략) */
  hours?: number;
  note?: string;
  started?: DateStr;
  finished?: DateStr;
  /** Steam 번호 · 작은 그림 · 값 알림(한국 Steam 값이 이 값(원) 아래로 내려가면) */
  steamAppId?: number;
  thumb?: string;
  watchWon?: number;
  /** 예전(CheapShark) 번호 · 달러 값 알림: 열 때 Steam 번호로 옮긴다 */
  csId?: number;
  watchPrice?: number;
  created: number;
}

/** 음반 (LP 등): 가진 것 · 사고 싶은 것 */
export interface MusicRecord extends Stamp {
  id: Id;
  /** 앨범 이름 */
  title: string;
  artist: string;
  format: 'lp' | 'cd' | 'tape' | 'digital';
  status: 'have' | 'want';
  year?: number;
  /** 산 값 (원) · 산 날 · 산 곳 */
  price?: number;
  bought?: DateStr;
  shop?: string;
  /** 판 상태 (민트 · 좋음 …) */
  condition?: string;
  rating?: number;
  note?: string;
  /** 들은 날들 */
  listens?: DateStr[];
  /** 표지 사진 주소 (Discogs 에서 찾아 넣었을 때) · Discogs 번호 · 장르 */
  cover?: string;
  discogsId?: number;
  genre?: string;
  created: number;
}

/** 여행 · 가 볼 곳 (맛집 · 관광지 · 카페 …) */
export interface TravelPlace extends Stamp {
  id: Id;
  name: string;
  kind: 'food' | 'cafe' | 'sight' | 'stay' | 'etc';
  /** 지역 (예: 부산 해운대) */
  region?: string;
  status: 'want' | 'visited';
  visited?: DateStr;
  rating?: number;
  /** 메뉴 · 가격 · 팁 */
  note?: string;
  /** 지도 위치 */
  lat?: number;
  lon?: number;
  /** 사진 (일기 사진과 같은 저장소, 4장까지) */
  photos?: Id[];
  /** 주소 · 카카오맵 장소 페이지 */
  addr?: string;
  url?: string;
  created: number;
}

/** 반복 할 일: 정한 요일마다 그날 할 일이 생긴다 */
export interface TodoRule extends Stamp {
  id: Id;
  title: string;
  /** 0 일 ~ 6 토 (비면 매일) */
  weekdays: number[];
  start: DateStr;
  paused?: boolean;
  created: number;
}

/** 농구 혼자 연습 드릴 한 번 (드릴 목록은 life/drills.ts) */
export interface DrillLog extends Stamp {
  id: Id;
  date: DateStr;
  drillId: string;
  /** 슛 연습이면 넣은 수 · 던진 수 */
  made?: number;
  shots?: number;
  minutes?: number;
  created: number;
}

/** 읽은 책 · 읽는 중 · 읽고 싶은 책 */
export interface Reading extends Stamp {
  id: Id;
  title: string;
  author?: string;
  status: 'want' | 'reading' | 'done';
  /** 전체 쪽수 · 지금 읽은 곳(쪽) */
  pages?: number;
  read?: number;
  /** 읽은 곳을 고친 날과 그때 쪽 (날마다 마지막 것) */
  log?: { date: DateStr; read: number }[];
  /** 0.5 ~ 5 */
  rating?: number;
  comment?: string;
  review?: string;
  /** 밑줄 친 문장 (쪽) */
  quotes?: { text: string; page?: number }[];
  /** 책 찾기(국립중앙도서관)로 넣었으면: 표지 · ISBN · 출판사 · 정가(원) */
  cover?: string;
  isbn?: string;
  publisher?: string;
  price?: number;
  started?: DateStr;
  finished?: DateStr;
  created: number;
}

export interface CardDeck extends Stamp {
  id: Id;
  name: string;
  subjectId: Id;
}

export interface MemoCard extends Stamp, Review {
  id: Id;
  deckId: Id;
  front: string;
  back: string;
  /** 넣은 시각 (새 카드 순서) */
  created?: number;
  /** 처음 본 날 (하루 새 카드 수 세기) */
  firstSeen?: DateStr;
}

export interface WordList extends Stamp {
  id: Id;
  name: string;
  /** book: 단어장 (Day), test: 단어 시험, inbox: 모르는 단어 모음 */
  kind: 'book' | 'test' | 'inbox';
  /** 국어 단어장이면 'ko' (없으면 영어) */
  lang?: 'ko';
  subjectId: Id;
  /** 단어장의 Day 수 */
  days?: number;
  done: Mark[];
  undone: Mark[];
  testDate?: DateStr;
  /** 단어 시험: 오늘 새로 익힐 단어 (오늘 동안 고정) */
  todayLock?: { date: DateStr; ids: Id[] };
}

export interface Word extends Stamp, Review {
  id: Id;
  listId: Id;
  term: string;
  meaning: string;
  day?: number;
  /** 넣은 순서 */
  order: number;
  /** 처음 익힌 날 */
  firstSeen?: DateStr;
  /** 예문: 문장 안의 그 단어(활용형)를 [ ] 로 감싼다. 예: They [abandoned] the car. */
  example?: { s: string; ko: string };
  /** 어디서 만난 단어인지 (예: 지문 제목) */
  from?: string;
}

export interface StudySession extends Stamp {
  id: Id;
  subjectId?: Id;
  bookId?: Id;
  start: number;
  end: number;
  minutes: number;
  date: DateStr;
  kind: 'pomo' | 'watch' | 'manual';
  /** 공부한 곳 (집 · 독서실 …) */
  place?: string;
  /** 무엇을 했는지 한 줄 (타이머를 멈출 때) */
  memo?: string;
  /** 배운 것 한 줄 (다음 날 오늘 화면에서 다시 떠올려 본다) · 떠올려 본 결과 */
  learned?: string;
  learnedCheck?: 'ok' | 'fuzzy';
}

export interface Todo extends Stamp {
  id: Id;
  title: string;
  due?: DateStr;
  done: boolean;
  doneAt?: number;
  /** 오늘 꼭 할 것 ⭐ */
  star?: boolean;
  /** 「숙제 나누기」로 만든 할 일이면 같은 숙제끼리 묶는 id */
  group?: string;
  /** 나눈 숙제 한 몫: 이름 · 단위 · 번호 범위 (다시 나눌 때 씀) */
  split?: { base: string; unit: string; from: number; to: number };
  created: number;
}

export interface Habit extends Stamp {
  id: Id;
  name: string;
  icon: string;
  /** 하는 요일 (비면 매일) */
  weekdays: number[];
  checks: DateStr[];
  /** 날짜마다 마지막으로 체크(+시각)·해제(-시각)한 때: 두 기기에서 다른 날을 체크해도 합칠 수 있게 */
  log?: Record<DateStr, number>;
  created: DateStr;
  archived?: boolean;
  /** 아침 루틴에 넣은 습관 */
  morning?: boolean;
}

export interface StudyData {
  v: 1;
  settings: StudySettings & Stamp;
  subjects: Record<Id, Subject>;
  exams: Record<Id, Exam>;
  books: Record<Id, Book>;
  plans: Record<Id, Plan>;
  tutors: Record<Id, Tutor>;
  homework: Record<Id, Homework>;
  notes: Record<Id, WrongNote>;
  decks: Record<Id, CardDeck>;
  cards: Record<Id, MemoCard>;
  wordLists: Record<Id, WordList>;
  sessions: Record<Id, StudySession>;
  todos: Record<Id, Todo>;
  habits: Record<Id, Habit>;
  grades: Record<Id, GradeRecord>;
  previews: Record<Id, PreviewItem>;
  assessments: Record<Id, Assessment>;
  blanks: Record<Id, BlankSheet>;
  conditions: Record<Id, DayCondition>;
  weekNotes: Record<Id, WeekNote>;
  papers: Record<Id, PastPaper>;
  workouts: Record<Id, Workout>;
  bodyLogs: Record<Id, BodyLog>;
  moneyTx: Record<Id, MoneyTx>;
  savings: Record<Id, SavingGoal>;
  hobbies: Record<Id, Hobby>;
  hobbyLogs: Record<Id, HobbyLog>;
  wishes: Record<Id, WishItem>;
  diary: Record<Id, DiaryEntry>;
  moneyRules: Record<Id, MoneyRule>;
  movies: Record<Id, Movie>;
  reads: Record<Id, Reading>;
  drillLogs: Record<Id, DrillLog>;
  todoRules: Record<Id, TodoRule>;
  passages: Record<Id, Passage>;
  games: Record<Id, Game>;
  records: Record<Id, MusicRecord>;
  places: Record<Id, TravelPlace>;
  problems: Record<Id, SolvedProblem>;
  events: Record<Id, CalEvent>;
  letters: Record<Id, Letter>;
}

/** 미래의 나에게 편지: openOn 날이 되기 전에는 글을 볼 수 없다 */
export interface Letter extends Stamp {
  id: Id;
  /** 쓴 날 */
  written: DateStr;
  /** 열리는 날 */
  openOn: DateStr;
  title?: string;
  text: string;
  /** 처음 열어 본 때 */
  openedAt?: number;
  created: number;
}

/** 달력 일정 (내가 넣는 것) */
export interface CalEvent extends Stamp {
  id: Id;
  title: string;
  /** 시작 날 */
  date: DateStr;
  /** 여러 날 일정의 끝 날 (같은 날이면 없음) */
  endDate?: DateStr;
  allDay: boolean;
  /** 시작 · 끝 시각 HH:MM (하루 종일이 아닐 때) */
  start?: string;
  end?: string;
  /** 색 이름 (EVENT_COLORS 의 키) */
  color: string;
  /** 반복: 매일 · 매주(요일) · 매달(같은 날) · 매년 */
  repeat?: { freq: 'daily' | 'weekly' | 'monthly' | 'yearly'; every: number; weekdays?: number[]; until?: DateStr };
  /** 반복 중 뺀 날 */
  skip?: DateStr[];
  /** 몇 분 전에 알림 (없으면 알림 없음, 0 = 정각) */
  remind?: number;
  place?: string;
  memo?: string;
  /** 끝나면 공부 기록으로 넣기 (학원 · 과외처럼 시각이 있는 일정). 그 과목 */
  study?: boolean;
  subjectId?: Id;
  created: number;
}

/** 단어는 많아질 수 있어 따로 묶는다 */
export type WordsData = Record<Id, Word>;

export const COLLECTIONS = [
  'subjects',
  'exams',
  'books',
  'plans',
  'tutors',
  'homework',
  'notes',
  'decks',
  'cards',
  'wordLists',
  'sessions',
  'todos',
  'habits',
  'grades',
  'previews',
  'assessments',
  'blanks',
  'conditions',
  'weekNotes',
  'papers',
  'workouts',
  'bodyLogs',
  'moneyTx',
  'savings',
  'hobbies',
  'hobbyLogs',
  'wishes',
  'diary',
  'moneyRules',
  'movies',
  'reads',
  'drillLogs',
  'todoRules',
  'passages',
  'games',
  'records',
  'places',
  'problems',
  'events',
  'letters',
] as const;
export type Collection = (typeof COLLECTIONS)[number];

export const DEFAULT_SETTINGS: StudySettings = {
  dayStart: 4,
  restDays: [],
  offDates: [],
  tutorRatio: 0.5,
  dailyMax: null,
  intervals: [1, 3, 7, 14, 30],
  quizMaxBox: 3,
  inboxPerDay: 10,
  wordsUseTutorRatio: false,
  pomo: { work: 25, short: 5, long: 15, every: 4 },
};

export function emptyStudy(): StudyData {
  return {
    v: 1,
    settings: { ...DEFAULT_SETTINGS, updatedAt: 0 },
    subjects: {},
    exams: {},
    books: {},
    plans: {},
    tutors: {},
    homework: {},
    notes: {},
    decks: {},
    cards: {},
    wordLists: {},
    sessions: {},
    todos: {},
    habits: {},
    grades: {},
    previews: {},
    assessments: {},
    blanks: {},
    conditions: {},
    weekNotes: {},
    papers: {},
    workouts: {},
    bodyLogs: {},
    moneyTx: {},
    savings: {},
    hobbies: {},
    hobbyLogs: {},
    wishes: {},
    diary: {},
    moneyRules: {},
    movies: {},
    reads: {},
    drillLogs: {},
    todoRules: {},
    passages: {},
    games: {},
    records: {},
    places: {},
    problems: {},
    events: {},
    letters: {},
  };
}

export const REASONS: Record<WrongReason, string> = {
  concept: '개념 모름',
  calc: '계산 실수',
  misread: '문제 잘못 읽음',
  time: '시간 부족',
  guess: '찍음',
  etc: '기타',
};

/** 과목 색: 흑백 화면에서 점·막대로만 조금 보이게, 채도를 낮춘 색 */
export const SUBJECT_COLORS = ['#3f3f46', '#b4533c', '#4d7c5f', '#4a6a8f', '#8a6d3b', '#6b5b8c', '#3f7f7f', '#8c5a6e', '#71717a', '#a16207'];

export function newId(): Id {
  const a = new Uint8Array(9);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => (b % 36).toString(36)).join('');
}

/** 지우지 않은 항목만 */
export function alive<T extends Stamp>(rec: Record<Id, T>): T[] {
  return Object.values(rec).filter((x) => !x.deleted);
}
