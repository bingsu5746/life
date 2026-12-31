// 공부 도우미: 탭과 하위 화면 (설계 docs/superpowers/specs/2026-10-23-study-planner-design.md)
import { findMovieNews } from '../life/movieNews';
import { kobisInfo, movieProviders } from '../auth/api';
import { Celebrate } from './Celebrate';
import { dueTodoRules } from './todoRules';
import { pendingExamLocks } from './examPlan';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import './study.css';
import { AddButton } from './Add';
import { pendingLocks, reviewCountToday } from './select';
import { getStudy, putMany, setSettings, useSaveFailed, useStudy, useWords } from './store';
import { alive, newId } from './model';
import { useTimerAlarm, useTimerView } from './timerStore';
import { clock } from './timer';
import { localTimes, uploadDigest } from './notify';
import { autoSaves, dueRuleTx } from '../life/calc';
import { tutorSessions } from './tutor';
import { eventSessions } from '../life/events';
import { autoDiaries } from '../life/diaryForm';
import { eventsBetween, rainReminders, reminders } from '../life/events';
import { DEFAULT_PLACE, getForecast } from '../life/weather';
import { addDays } from './dates';
import { medReminders } from './meds';
import { afterExamReminder } from './vacation';
import { examEnd, upcomingExams } from './exams';
import { notifyRemind } from '../auth/api';
// 시험 화면은 오늘 화면(D-day)과 같이 쓰여 함께 받는다
import { go, Icon, Sheet, toast, Toaster, useToday } from './ui';

/** 폰 아래 메뉴에 늘 보이는 공부 메뉴 (나머지는 「더 보기」) */
const PHONE_TABS: string[] = ['today', 'planner', 'exams', 'books', 'words', 'time'];

// 오늘 화면 말고는 열 때 받는다 (처음 여는 속도)
const Today = lazy(() => import('./Today').then((m) => ({ default: m.Today })));
const PlannerPage = lazy(() => import('./CsatPlanner').then((m) => ({ default: m.PlannerPage })));
const ParentLinkPage = lazy(() => import('./ParentLink').then((m) => ({ default: m.ParentLinkPage })));
const StudyHome = lazy(() => import('./CsatPlanner').then((m) => ({ default: m.StudyHome })));
const MathRoom = lazy(() => import('./MathRoom').then((m) => ({ default: m.MathRoom })));
const Books = lazy(() => import('./Books').then((m) => ({ default: m.Books })));
const HabitsPage = lazy(() => import('./HabitsPage').then((m) => ({ default: m.HabitsPage })));
const Life = lazy(() => import('./Life').then((m) => ({ default: m.Life })));
import { askedSubjects, useVaultCounts, VAULT_ITEMS, vaultItem } from './vault';
const Review = lazy(() => import('./Review').then((m) => ({ default: m.Review })));
const Settings = lazy(() => import('./Settings').then((m) => ({ default: m.Settings })));
const Time = lazy(() => import('./Time').then((m) => ({ default: m.Time })));
const Home = lazy(() => import('../life/Home').then((m) => ({ default: m.Home })));
const BasketballArea = lazy(() => import('../life/BasketballArea').then((m) => ({ default: m.BasketballArea })));
const FitnessMoved = lazy(() => import('../life/BasketballArea').then((m) => ({ default: m.FitnessMoved })));
const Money = lazy(() => import('../life/Money').then((m) => ({ default: m.Money })));
const Hobby = lazy(() => import('../life/Hobby').then((m) => ({ default: m.Hobby })));
const Exams = lazy(() => import('./Exams').then((m) => ({ default: m.Exams })));
const Travel = lazy(() => import('../life/Travel').then((m) => ({ default: m.Travel })));
const CalendarPage = lazy(() => import('../life/Calendar').then((m) => ({ default: m.CalendarPage })));
const WeekPlanPage = lazy(() => import('../life/WeekPlan').then((m) => ({ default: m.WeekPlanPage })));
const EvePage = lazy(() => import('./Eve').then((m) => ({ default: m.EvePage })));
const InsightsPage = lazy(() => import('../life/Insights').then((m) => ({ default: m.InsightsPage })));
const Games = lazy(() => import('../life/Games').then((m) => ({ default: m.Games })));
const Music = lazy(() => import('../life/Music').then((m) => ({ default: m.Music })));
const Movies = lazy(() => import('../life/Movies').then((m) => ({ default: m.Movies })));
const Search = lazy(() => import('../life/Search').then((m) => ({ default: m.Search })));
const LifeWeekPage = lazy(() => import('../life/LifeWeek').then((m) => ({ default: m.LifeWeekPage })));
const CheckinPage = lazy(() => import('../life/Checkin').then((m) => ({ default: m.CheckinPage })));
const WishPage = lazy(() => import('../life/Games').then((m) => ({ default: m.WishPage })));
const Diary = lazy(() => import('../life/Diary').then((m) => ({ default: m.Diary })));
const SubjectProblems = lazy(() => import('./SavedProblems').then((m) => ({ default: m.SubjectProblems })));
const Solve = lazy(() => import('./Solve').then((m) => ({ default: m.Solve })));
const Translate = lazy(() => import('./Translate').then((m) => ({ default: m.Translate })));
const Tutors = lazy(() => import('./Tutors').then((m) => ({ default: m.Tutors })));
const Words = lazy(() => import('./Words').then((m) => ({ default: m.Words })));

const PRELOAD = [
  () => import('../life/Home'),
  () => import('../life/BasketballArea'),
  () => import('../life/Money'),
  () => import('../life/Hobby'),
  () => import('../life/Movies'),
  () => import('../life/Games'),
  () => import('../life/Music'),
  () => import('../life/Diary'),
  () => import('./Today'),
  () => import('./Books'),
  () => import('./HabitsPage'),
  () => import('./Life'),
  () => import('./Review'),
  () => import('./Settings'),
  () => import('./Time'),
  () => import('./Translate'),
  () => import('./Solve'),
  () => import('./Tutors'),
  () => import('./Words'),
];

import { STUDY_MODE_AREAS, useStudyMode } from '../../lib/studyMode';
import { HABIT_ITEMS, habitItem, STUDY_NAV, STUDY_MORE, STUDY_MODE_HIDE_EXAM } from './tabs';
import { autoChecks } from './habits';
import { HABITS_V, migrateHabits } from './csatPlan';
import { applyParentItems, unmatchedProgress } from './parentInbox';
import { isLoggedIn, parentAck, parentInbox } from '../auth/api';
import { StudyModeToggle } from '../life/StudyModeToggle';
import { activeItem, AREA_ITEMS, CAL_ITEMS, AREAS, BASKETBALL_ITEMS, basketballItem, EXAM_ITEMS, examItem, GAME_ITEMS, gameItem, champItems, champItem, HOBBY_PARTS, MOVIE_ITEMS, movieItem, NBA_ITEMS, nbaItem, REVIEW_ITEMS, reviewItem, SETTING_CATS, TABS, TRAVEL_ITEMS, travelItem, type AreaKey } from './tabs';
export { TABS };
/** 메뉴에는 없지만 열 수 있는 화면 (설정은 맨 위 막대의 톱니) */
const HIDDEN = ['settings'];

export function Study({ path, loggedIn, syncReady = true, onLogin }: { path: string[]; loggedIn: boolean; syncReady?: boolean; onLogin: () => void }) {
  const d = useStudy();
  const lastRemind = useRef('');
  const words = useWords();
  const today = useToday();
  const [more, setMore] = useState(false);
  // 공부 모드(기본 켜짐): 공부와 상관없는 알림 · 소식은 쉬게 한다
  const studyMode = useStudyMode();
  // 영역: 주소 맨 앞이 없으면 메인, fitness·money·hobby·movies 면 그 영역, 그 밖(study·공부 칸들·설정)은 공부
  const p0 = path[0];
  const isSearch = p0 === 'search';
  const isWeek = p0 === 'week' || p0 === 'month';
  const isCheckin = p0 === 'checkin';
  const isInsights = p0 === 'insights';
  const isNba = p0 === 'basketball' && path[1] === 'nba';
  const isChamp = p0 === 'games' && path[1] === 'champ';
  const isPage = p0 === 'calendar' || p0 === 'plan' || p0 === 'eve' || p0 === 'family';
  const area: AreaKey = !p0 || isSearch || isWeek || isCheckin || isInsights || isPage ? 'home' : (HOBBY_PARTS as readonly string[]).includes(p0) || p0 === 'fitness' ? 'hobby' : ((AREAS.some((a) => a.key === p0) && p0 !== 'study' ? p0 : 'study') as AreaKey);
  const spath = p0 === 'study' ? path.slice(1) : path;
  const tab = area !== 'study' ? '' : TABS.some((t) => t.key === spath[0]) || HIDDEN.includes(spath[0]) ? spath[0] : 'today';
  const [, id, sub] = area === 'study' ? spath : path;

  // 오늘 분량을 오늘 처음 볼 때 고정한다 (설계 §5.4)
  // 로그인했으면 서버 자료를 받은 뒤에 (옛 자료로 고정한 분량이 다른 기기의 것을 덮지 않게)
  useEffect(() => {
    if (!syncReady) return;
    const locks = pendingLocks(d, words, today);
    if (locks.length) putMany(locks.map((p) => ({ c: 'plans' as const, item: p as never })));
  }, [d, words, today, syncReady]);
  // 시험 공부 계획: 오늘 할 것을 오늘 처음 볼 때 고정한다 (오늘 동안 바뀌지 않게)
  useEffect(() => {
    if (!syncReady) return;
    const locks = pendingExamLocks(d, today);
    if (locks.length) putMany(locks.map((e) => ({ c: 'exams' as const, item: e as never })));
  }, [d, today, syncReady]);
  // 수능 플래너: 예전 판이 넣은 긴 체크리스트를 짧게 (한 번만)
  useEffect(() => {
    if (!syncReady) return;
    const plan = d.settings.csatPlan;
    if (!plan || (plan.habitsV ?? 0) >= HABITS_V) return;
    const changed = migrateHabits(alive(d.habits));
    if (changed.length) putMany(changed.map((h) => ({ c: 'habits' as const, item: h as never })));
    setSettings({ csatPlan: { ...plan, habitsV: HABITS_V } });
  }, [d, syncReady]);
  // 엄마 입력 링크로 들어온 숙제 · 진도: 앱을 열 때와 화면으로 돌아올 때(1분에 한 번까지) 가져와서 넣는다
  useEffect(() => {
    if (!loggedIn || !syncReady || !isLoggedIn()) return;
    let last = 0;
    let gone = false;
    const pull = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 60_000) return;
      last = Date.now();
      try {
        const items = await parentInbox();
        if (gone || !items.length) return;
        const cur = getStudy();
        const puts = applyParentItems(cur, items, today, newId);
        if (puts.length) putMany(puts as never);
        await parentAck(items.map((x) => x.id));
        const hw = items.filter((x) => x.kind === 'hw').length;
        const pr = items.length - hw;
        const miss = unmatchedProgress(alive(cur.subjects), items).length;
        toast(`엄마가 ${[hw ? `숙제 ${hw}개` : '', pr ? `진도 ${pr}개` : ''].filter(Boolean).join(' · ')}를 넣었어요${miss ? ` (과목이 없어 못 넣은 진도 ${miss}개)` : ''}`);
      } catch (e) {
        // 다음에 (화면으로 돌아올 때 다시)
        last = 0;
        console.warn('엄마 입력함', e);
      }
    };
    void pull();
    const on = () => void pull();
    document.addEventListener('visibilitychange', on);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', on);
    };
  }, [loggedIn, syncReady, today]);
  // 습관: 공부 시간 · 단어 기록으로 저절로 체크 (오늘 직접 푼 것은 다시 체크하지 않는다)
  useEffect(() => {
    if (!syncReady) return;
    const auto = autoChecks(d, words, today);
    if (auto.length) putMany(auto.map((h) => ({ c: 'habits' as const, item: h as never })));
  }, [d, words, today, syncReady]);
  // 반복 할 일: 오늘 것을 만든다
  useEffect(() => {
    if (!syncReady) return;
    const due = dueTodoRules(d, today);
    if (due.length) putMany(due.map((t) => ({ c: 'todos' as const, item: t as never })));
  }, [d, today, syncReady]);
  // 고정 지출·수입: 날이 된 것을 자동으로 넣는다 (같은 날·같은 규칙은 같은 id 라 두 기기에서 넣어도 하나)
  useEffect(() => {
    if (!syncReady) return;
    const due = dueRuleTx(d, today);
    if (due.length) putMany(due.map((t) => ({ c: 'moneyTx' as const, item: t as never })));
    const saves = autoSaves(d);
    if (saves.length) putMany(saves.map((g) => ({ c: 'savings' as const, item: g as never })));
    // 끝난 과외 수업은 공부 기록으로
    // 「공부로 기록」 일정(학원 · 과외)도 끝나면 공부 기록으로
    const tut = [...tutorSessions(d, today), ...eventSessions(d, today)];
    if (tut.length) putMany(tut.map((x) => ({ c: 'sessions' as const, item: x as never })));
    // 일기를 안 쓴 지난날은 그날 기록(잠 · 컨디션 · 공부 · 운동)만으로 하나 만든다
    const auto = autoDiaries(d, today);
    if (auto.length) putMany(auto.map((x) => ({ c: 'diary' as const, item: x as never })));
  }, [d, today, syncReady]);
  // 알림을 켜 둔 기기: 자료가 바뀌면 잠시 뒤 알림 글을 다시 올린다
  useEffect(() => {
    if (!loggedIn || !localTimes()) return;
    const t = setTimeout(() => void uploadDigest().catch(() => {}), 5000);
    return () => clearTimeout(t);
  }, [d, words, today, loggedIn]);
  // 달력 일정 알림: 바뀌었을 때만 서버에 다시 올린다
  useEffect(() => {
    if (!loggedIn || !localTimes()) return;
    let gone = false;
    const t = setTimeout(() => {
      // 쉬는 시간 단어 계산은 첫 화면에 필요 없어서 이때 받는다
      // 일정 날 비 예보: 앞으로 일주일 안에 일정이 있을 때만 날씨를 받는다
      const place = d.settings.weatherPlace ?? DEFAULT_PLACE;
      const wantRain = d.settings.rainRemind !== false && eventsBetween(d, today, addDays(today, 7)).size > 0;
      const fc = wantRain ? getForecast(place.lat, place.lon).catch(() => null) : Promise.resolve(null);
      void Promise.all([import('./notifyDigest'), fc])
        .then(([{ breakWordReminders, bedtimeReminders, diaryNagReminders }, forecast]) => {
          if (gone) return;
          // 일정 · 빚 갚을 날 · 쉬는 시간 단어 · 잘 시간 · 일기 안 쓴 밤 · 약 · 비 예보 (서버는 60개까지라 가까운 것부터)
          const items = [...reminders(d, today), ...breakWordReminders(d, words, today), ...bedtimeReminders(d, today), ...(studyMode ? [] : diaryNagReminders(d, today)), ...medReminders(d, today), ...(forecast ? rainReminders(d, forecast, today) : []), ...afterExamReminder(upcomingExams(d, today)[0] ? examEnd(upcomingExams(d, today)[0]) : null, d.settings.afterExam)].sort((a, b) => a.at - b.at).slice(0, 60);
          const key = JSON.stringify(items);
          if (lastRemind.current === key) return;
          return notifyRemind(items).then(() => (lastRemind.current = key));
        })
        .catch(() => {});
    }, 4000);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [d.events, d.moneyTx, d.diary, d.settings.diaryNag, d.settings.breakWords, d.settings.schoolTimetable, d.settings.birthdays, d.settings.movieNews, d.settings.bedRemind, d.settings.sleepGoal, d.settings.meds, d.settings.medLog, d.settings.rainRemind, d.settings.weatherPlace, d.settings.afterExam, d.exams, words, today, loggedIn, studyMode]); // eslint-disable-line react-hooks/exhaustive-deps
  // 보고 싶은 영화 소식: 하루 한 번 (이 기기) OTT · 극장 상영 · 재개봉을 찾아 새 것만 남긴다
  useEffect(() => {
    if (!loggedIn || !syncReady || studyMode) return;
    const want = alive(d.movies).filter((m) => m.status === 'want').slice(0, 40);
    if (!want.length) return;
    let day = '';
    try {
      day = localStorage.getItem('my-study.movienews.day') ?? '';
    } catch {
      /* 무시 */
    }
    if (day === today) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem('my-study.movienews.day', today);
      } catch {
        /* 무시 */
      }
      void Promise.all([kobisInfo().catch(() => null), movieProviders(want.map((m) => ({ title: m.title, year: m.year }))).then((r) => r.providers).catch(() => null)]).then(([k, p]) => {
        const s = getStudy().settings;
        const news = findMovieNews(want, k, p, new Set((s.movieNews ?? []).map((n) => n.key)));
        if (news.length) setSettings({ movieNews: [...(s.movieNews ?? []), ...news].slice(-40) });
      });
    }, 8000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn, syncReady, today, studyMode]);
  // 새 영단어에 예문을 저절로 (로그인했을 때, 단어가 바뀌고 잠시 뒤)
  useEffect(() => {
    if (!loggedIn || !syncReady) return;
    const t = setTimeout(() => void import('./autoExamples').then((m) => m.autoFillExamples(words)).catch(() => {}), 4000);
    return () => clearTimeout(t);
  }, [words, loggedIn, syncReady]);
  const saveFailed = useSaveFailed();
  // 다른 화면 코드는 잠시 뒤 미리 받아 둔다 (누를 때 「여는 중」이 오래 보이지 않게, 오프라인에서도 열리게)
  useEffect(() => {
    const t = setTimeout(() => {
      for (const load of PRELOAD) void load().catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  const reviewCount = reviewCountToday(d, today);
  const running = id && (sub === 'learn' || sub === 'prep' || sub === 'weak' || (tab === 'review' && (id === 'redo' || id?.startsWith('redo?') || id?.startsWith('cards-run') || id?.startsWith('blank-run'))));

  let content;
  if (isCheckin) content = <CheckinPage />;
  else if (isInsights) content = <InsightsPage tab={path[1]} />;
  else if (p0 === 'calendar') content = <CalendarPage sub={path[1]} />;
  else if (p0 === 'plan') content = <WeekPlanPage />;
  else if (p0 === 'eve') content = <EvePage />;
  else if (p0 === 'family') content = <ParentLinkPage />;
  else if (isWeek) content = <LifeWeekPage day={path[1]} monthly={p0 === 'month'} />;
  else if (isSearch) content = <Search q0={path[1] ? decodeURIComponent(path[1]) : ''} />;
  else if (area === 'home') content = studyMode && !p0 ? <Time /> : studyMode ? <StudyHome /> : <Home loggedIn={loggedIn} onLogin={onLogin} />;
  else if (p0 === 'fitness') content = <FitnessMoved sub={path[1]} sub2={path[2]} />;
  else if (p0 === 'basketball') content = <BasketballArea sub={path[1]} sub2={path[2]} />;
  else if (area === 'money' && path[1] === 'wish') content = <WishPage />;
  else if (area === 'money') content = <Money sub={path[1]} />;
  else if (p0 === 'movies') content = <Movies sub={path[1]} />;
  else if (p0 === 'games') content = <Games sub={path[1]} sub2={path[2]} sub3={path[3]} />;
  else if (p0 === 'music') content = <Music sub={path[1]} />;
  else if (p0 === 'travel') content = <Travel sub={path[1]} />;
  else if (area === 'hobby') content = <Hobby sub={path[1]} sub2={path[2]} />;
  else if (area === 'diary') content = <Diary sub={path[1]} />;
  else if (area === 'ai' && path[1] === 's' && path[2]) content = <SubjectProblems subject={path[2]} />;
  else if (area === 'ai') content = <Solve open={path[1]} />;
  else if (tab === 'planner') content = <PlannerPage />;
  else if (tab === 'books') content = <Books id={id} sub={sub} />;
  else if (tab === 'tutor') content = <Tutors sub={id} />;
  else if (tab === 'math') content = <MathRoom />;
  else if (tab === 'words') content = <Words id={id} sub={sub} />;
  else if (tab === 'review') content = <Review sub={id} />;
  else if (tab === 'time') content = <Time sub={id} />;
  else if (tab === 'habits') content = <HabitsPage sub={id} />;
  else if (tab === 'life') content = <Life />;
  else if (tab === 'settings') content = <Settings cat={path[1]} />;
  else if (tab === 'translate') content = <Translate loggedIn={loggedIn} onLogin={onLogin} />;
  else if (tab === 'exams') content = <Exams id={id} sub={sub} />;
  else content = <Today />;

  const studyTabs = TABS.filter((t) => t.key === 'today' || t.key === tab || !d.settings.hiddenTabs?.includes(t.key));
  return (
    <main className={`study ${running ? 'running' : ''}`}>
      {!running && <Celebrate />}
      {!running && p0 === 'calendar' && (
        <nav className="st-nav" aria-label="달력 메뉴">
          <button className="st-tab st-tab-home" onClick={() => go('/')}>
            <Icon name="area-home" />
            <span className="st-tab-label">메인으로</span>
            <span className="st-tab-short">메인</span>
          </button>
          {CAL_ITEMS.map((it) => {
            const on = (path[1] === 'week' || path[1] === 'list' ? path[1] : '') === it.key;
            return (
              <button key={it.key} className={`st-tab ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => go(it.to!)}>
                <Icon name={it.icon} />
                <span className="st-tab-label">{it.label}</span>
                <span className="st-tab-short">{it.label}</span>
              </button>
            );
          })}
        </nav>
      )}
      {!running && studyMode && ((area === 'home' && !isWeek && !isInsights && p0 !== 'calendar') || (area === 'study' && tab !== 'settings' && tab !== 'review' && tab !== 'exams' && tab !== 'habits')) && <StudyModeNav active={!p0 ? 'time' : area === 'study' ? tab : ''} />}
      {!running && !studyMode && area === 'home' && !isWeek && !isInsights && p0 !== 'calendar' && (
        <nav className="st-nav" aria-label="영역">
          {AREAS.filter((a) => (a.key === 'home' || !d.settings.hiddenAreas?.includes(a.key)) && (!studyMode || STUDY_MODE_AREAS.includes(a.key))).map((a) => (
            <button key={a.key} className={`st-tab ${area === a.key ? 'on' : ''}`} aria-current={area === a.key ? 'page' : undefined} onClick={() => go(a.key === 'home' ? '/' : `/${a.key}`)}>
              <Icon name={`area-${a.key}`} />
              <span className="st-tab-label">{a.label}</span>
              <span className="st-tab-short">{a.label}</span>
            </button>
          ))}
        </nav>
      )}
      {!running && area === 'ai' && <AiNav path={path} />}
      {!running && (isWeek || isInsights) && (
        <nav className="st-nav" aria-label="통계 메뉴">
          <button className="st-tab st-tab-home" onClick={() => go('/')}>
            <Icon name="area-home" />
            <span className="st-tab-label">메인으로</span>
            <span className="st-tab-short">메인</span>
          </button>
          {REVIEW_ITEMS.map((it) => {
            const on = reviewItem(p0, path[1]) === it.key;
            return (
              <button key={it.key} className={`st-tab ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => go(it.to!)}>
                <Icon name={it.icon} />
                <span className="st-tab-label">{it.label}</span>
                <span className="st-tab-short">{it.label}</span>
              </button>
            );
          })}
        </nav>
      )}
      {!running && area !== 'home' && area !== 'study' && area !== 'ai' && (
        <nav className="st-nav" aria-label={`${AREAS.find((a) => a.key === area)?.label} 메뉴`}>
          <button className="st-tab st-tab-home" onClick={() => go('/')}>
            <Icon name="area-home" />
            <span className="st-tab-label">메인으로</span>
            <span className="st-tab-short">메인</span>
          </button>
          {(p0 === 'movies' ? MOVIE_ITEMS : isChamp ? champItems(path[2] ?? '', (path[3] ?? '').split('-')[1] ?? '') : p0 === 'games' ? GAME_ITEMS : p0 === 'travel' ? TRAVEL_ITEMS : isNba ? NBA_ITEMS : p0 === 'basketball' ? BASKETBALL_ITEMS : AREA_ITEMS[area])
            .map((it) => {
            const on = (p0 === 'movies' ? movieItem(path[1]) : isChamp ? champItem(path[3]) : p0 === 'games' ? gameItem(path[1]) : p0 === 'travel' ? travelItem(path[1]) : isNba ? nbaItem(path[2]) : p0 === 'basketball' ? basketballItem(path[1]) : activeItem(area, path[1], p0)) === it.key;
            return (
              <button key={it.key} className={`st-tab ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => go(it.to ?? (it.key ? `/${area}/${it.key}` : `/${area}`))}>
                <Icon name={it.icon} />
                <span className="st-tab-label">{it.label}</span>
                <span className="st-tab-short">{it.label}</span>
              </button>
            );
          })}
        </nav>
      )}
      {!running && tab === 'settings' && (
        <nav className="st-nav" aria-label="설정 메뉴">
          <button className="st-tab st-tab-home" onClick={() => go('/')}>
            <Icon name="area-home" />
            <span className="st-tab-label">메인으로</span>
            <span className="st-tab-short">메인</span>
          </button>
          {SETTING_CATS.filter((c) => !studyMode || c.key !== 'life' || path[1] === 'life').map((c) => {
            const on = (path[1] ?? 'general') === c.key || (!SETTING_CATS.some((x) => x.key === path[1]) && c.key === 'general');
            return (
              <button key={c.key} className={`st-tab ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => go(`/settings/${c.key}`)}>
                <Icon name={c.icon} />
                <span className="st-tab-label">{c.label}</span>
                <span className="st-tab-short">{c.label.split('·')[0]}</span>
              </button>
            );
          })}
        </nav>
      )}
      {!running && tab === 'review' && <VaultNav sub={id} />}
      {!running && tab === 'habits' && <HabitNav sub={id} />}
      {!running && tab === 'exams' && <ExamNav id={id} />}
      {!running && !studyMode && area === 'study' && tab !== 'settings' && tab !== 'review' && tab !== 'exams' && tab !== 'habits' && (
        <nav className="st-nav" aria-label="공부 메뉴">
          <button className="st-tab st-tab-home" onClick={() => go('/')}>
            <Icon name="area-home" />
            <span className="st-tab-label">메인으로</span>
            <span className="st-tab-short">메인</span>
          </button>
          {studyTabs.map((t) => (
            <button key={t.key} className={`st-tab ${tab === t.key ? 'on' : ''} ${PHONE_TABS.includes(t.key) || t.key === tab ? '' : 'st-tab-extra'}`} aria-current={tab === t.key ? 'page' : undefined} onClick={() => go(t.key === 'today' ? '/study' : `/${t.key}`)}>
              <Icon name={t.key} />
              <span className="st-tab-label">{t.label}</span>
              <span className="st-tab-short">{'short' in t ? t.short : t.label}</span>
              {t.key === 'review' && reviewCount > 0 && <b className="st-count">{reviewCount}</b>}
              {t.key === 'time' && tab !== 'time' && <TimerChip />}
            </button>
          ))}
          {/* 폰: 자주 쓰는 것만 아래에 두고 나머지는 「더 보기」에서 */}
          <button className="st-tab st-tab-more" aria-label="공부 메뉴 더 보기" onClick={() => setMore(true)}>
            <Icon name="more" />
            <span className="st-tab-short">더 보기</span>
          </button>
        </nav>
      )}
      {more && (
        <Sheet title={studyMode ? '더 보기' : '공부 메뉴'} onClose={() => setMore(false)}>
          {studyMode ? (
            <>
              <div className="st-more-grid">
                {STUDY_MORE.map((x) => (
                  <button
                    key={x.to}
                    onClick={() => {
                      setMore(false);
                      go(x.to);
                    }}
                  >
                    <Icon name={x.icon} />
                    {x.label}
                  </button>
                ))}
              </div>
              <div className="st-more-mode">
                <span className="st-muted">끄면 돈 · 취미 · 일기 같은 칸이 다시 보여요</span>
                <StudyModeToggle />
              </div>
            </>
          ) : (
          <div className="st-more-grid">
            {studyTabs
              .filter((t) => !PHONE_TABS.includes(t.key) && t.key !== tab)
              .map((t) => (
                <button
                  key={t.key}
                  onClick={() => {
                    setMore(false);
                    go(`/${t.key}`);
                  }}
                >
                  <Icon name={t.key} />
                  {t.label}
                </button>
              ))}
            <button
              onClick={() => {
                setMore(false);
                go('/');
              }}
            >
              <Icon name="area-home" />
              메인으로
            </button>
          </div>
          )}
        </Sheet>
      )}
      <div className="st-main">
        {saveFailed && (
          <div className="st-banner bad" role="alert">
            이 기기의 저장 공간이 꽉 차서 방금 고친 것을 저장하지 못했어요. 새로 고치면 사라질 수 있으니 설정에서 백업 파일을 내려받고, 쓰지 않는 단어 목록을 지워 주세요.
          </div>
        )}
        {!loggedIn && (tab === 'today' || area === 'home') && <LoginHint onLogin={onLogin} />}
        {/* 주소가 바뀌면 화면을 새로 연다 (「＋」에서 같은 화면의 「새로 넣기」 창을 열 때도) */}
        <div className="st-page-wrap" key={path.join('/')}>
          <Suspense fallback={<p className="st-muted">여는 중…</p>}>{content}</Suspense>
        </div>
      </div>
      {!running && !studyMode && area === 'study' && tab !== 'settings' && <AddButton today={today} tab={tab} />}
      <Toaster />
      <TimerAlarm />
    </main>
  );
}

/** 타이머 알림·탭 제목 (1초마다 다시 그려지는 것은 이 부품뿐) */
function TimerAlarm() {
  useTimerAlarm();
  return null;
}

/** 메뉴의 「기록」 옆 남은 시간 */
function TimerChip() {
  const { timer, v } = useTimerView();
  return timer && v ? <b className="st-timechip">{clock(v.shownMs)}</b> : null;
}

function LoginHint({ onLogin }: { onLogin: () => void }) {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem('my-study.study.login-hint') === 'off';
    } catch {
      return false;
    }
  });
  if (hidden) return null;
  return (
    <div className="st-banner">
      <span>
        지금은 이 기기에만 저장돼요.{' '}
        <button className="st-link" onClick={onLogin}>
          로그인
        </button>
        하면 폰·PC에서 같이 볼 수 있어요.
      </span>
      <button
        className="st-x"
        aria-label="닫기"
        onClick={() => {
          try {
            localStorage.setItem('my-study.study.login-hint', 'off');
          } catch {
            /* 무시 */
          }
          setHidden(true);
        }}
      >
        ✕
      </button>
    </div>
  );
}

/** 저장소 안에서는 옆(폰은 아래) 메뉴가 저장소 칸들로 바뀐다 */
function VaultNav({ sub }: { sub?: string }) {
  const counts = useVaultCounts();
  const on = vaultItem(sub);
  return (
    <nav className="st-nav" aria-label="저장소 메뉴">
      <button className="st-tab st-tab-home" onClick={() => go('/study')}>
        <Icon name="area-study" />
        <span className="st-tab-label">공부로</span>
        <span className="st-tab-short">공부</span>
      </button>
      {VAULT_ITEMS.map((it) => (
        <button key={it.key} className={`st-tab ${on === it.key ? 'on' : ''}`} aria-current={on === it.key ? 'page' : undefined} onClick={() => go(it.to)}>
          <Icon name={it.icon} />
          <span className="st-tab-label">{it.label}</span>
          <span className="st-tab-short">{it.short}</span>
          {counts[it.key] > 0 && <b className="st-count">{counts[it.key]}</b>}
        </button>
      ))}
    </nav>
  );
}

/** 시험 화면 옆(폰은 아래) 메뉴: 시험 · 수행평가 · 성적 · 내신 목표 · 목표 대학 · 채점 */
function ExamNav({ id }: { id?: string }) {
  const on = examItem(id);
  const studyMode = useStudyMode();
  return (
    <nav className="st-nav" aria-label="시험 메뉴">
      <button className="st-tab st-tab-home" onClick={() => go('/study')}>
        <Icon name="area-study" />
        <span className="st-tab-label">공부로</span>
        <span className="st-tab-short">공부</span>
      </button>
      {EXAM_ITEMS.filter((it) => !studyMode || !STUDY_MODE_HIDE_EXAM.includes(it.key) || it.key === on).map((it) => (
        <button key={it.key} className={`st-tab ${on === it.key ? 'on' : ''}`} aria-current={on === it.key ? 'page' : undefined} onClick={() => go(it.to!)}>
          <Icon name={it.icon} />
          <span className="st-tab-label">{it.label}</span>
          <span className="st-tab-short">{it.short}</span>
        </button>
      ))}
    </nav>
  );
}

/** 습관 화면 옆(폰은 아래) 메뉴: 오늘 · 달 · 잠 */
function HabitNav({ sub }: { sub?: string }) {
  const on = habitItem(sub);
  const studyMode = useStudyMode();
  return (
    <nav className="st-nav" aria-label="습관 메뉴">
      <button className="st-tab" onClick={() => go(studyMode ? '/' : '/study')}>
        <Icon name={studyMode ? 'time' : 'area-study'} />
        <span className="st-tab-label">{studyMode ? '기록으로' : '공부로'}</span>
        <span className="st-tab-short">{studyMode ? '기록' : '공부'}</span>
      </button>
      {HABIT_ITEMS.map((it) => (
        <button key={it.key} className={`st-tab ${on === it.key ? 'on' : ''}`} aria-current={on === it.key ? 'page' : undefined} onClick={() => go(it.to)}>
          <Icon name={it.icon} />
          <span className="st-tab-label">{it.label}</span>
          <span className="st-tab-short">{it.label}</span>
        </button>
      ))}
    </nav>
  );
}

/** AI 화면 옆(폰은 아래) 메뉴: 새 대화 + 한 번이라도 물어본 과목들. 과목을 누르면 그 과목 질문 목록 */
function AiNav({ path }: { path: string[] }) {
  const d = useStudy();
  const subjects = askedSubjects(d);
  const openSubject = path[1] === 's' ? path[2] : path[1] ? (d.problems[path[1]]?.subjectId ?? 'none') : undefined;
  return (
    <nav className="st-nav" aria-label="AI 메뉴">
      <button className="st-tab st-tab-home" onClick={() => go('/')}>
        <Icon name="area-home" />
        <span className="st-tab-label">메인으로</span>
        <span className="st-tab-short">메인</span>
      </button>
      <button className={`st-tab ${!path[1] ? 'on' : ''}`} aria-current={!path[1] ? 'page' : undefined} onClick={() => go('/ai')}>
        <Icon name="plus" />
        <span className="st-tab-label">새 대화</span>
        <span className="st-tab-short">새 대화</span>
      </button>
      {subjects.map((s) => (
        <button key={s.id} className={`st-tab ${openSubject === s.id ? 'on' : ''}`} aria-current={openSubject === s.id ? 'page' : undefined} onClick={() => go(`/ai/s/${s.id}`)}>
          <span className="st-icon ai-dot" style={{ background: d.subjects[s.id]?.color ?? 'var(--muted)' }} aria-hidden />
          <span className="st-tab-label">{s.name}</span>
          <span className="st-tab-short">{s.name}</span>
          <b className="st-count muted">{s.n}</b>
        </button>
      ))}
    </nav>
  );
}

/** 공부 모드 메뉴: 오늘 · 플래너 · 타이머 · 문제집 · 단어 · 복습 · 성적 + 더 보기 (영역을 거치지 않고 바로) */
function StudyModeNav({ active }: { active: string }) {
  return (
    <nav className="st-nav st-nav-flat st-nav-two" aria-label="공부 메뉴">
      {STUDY_NAV.map((t) => (
        <button key={t.key} className={`st-tab ${active === t.key ? 'on' : ''}`} aria-current={active === t.key ? 'page' : undefined} onClick={() => go(t.to)}>
          <Icon name={t.icon} />
          <span className="st-tab-label">{t.label}</span>
          <span className="st-tab-short">{t.label}</span>
          {t.key === 'time' && active !== 'time' && <TimerChip />}
        </button>
      ))}
    </nav>
  );
}
