// 수능 플래너: 메인 · 오늘 맨 위 카드 + 플래너 화면 (로드맵 · 하루 시간표 · 최근 기록 · 설정)
import { lazy, Suspense, useState } from 'react';
import { dday, shortDate } from './dates';
import { CSAT_DATE, csatDate, DAY_TABLE, GROUPS, groupMinutes, newPlan, PASS, planView, ROADMAP, roadmapIndex, share, STARTER_HABITS, type CsatPlan } from './csatPlan';
import { habitOn, toggleHabit } from './habits';
import { alive, newId } from './model';
import { getStudy, put, putMany, setSettings, useStudy } from './store';
import { minutesText } from './timer';
import { Bar, Check, Field, go, Sheet, subjectsOf, toast, useNow, useToday } from './ui';
import { clock, elapsed, start as startTimer } from './timer';
import { askNotify, saveTimer, useTimer } from './timerStore';

const Today = lazy(() => import('./Today').then((m) => ({ default: m.Today })));

/** 공부 모드 첫 화면: 플래너(목표 · 바로 시작 · 오늘 체크) + 오늘 할 것만 */
export function StudyHome() {
  return (
    <div className="st-today cp-home">
      <PlannerCard />
      <Suspense fallback={null}>
        <Today lean />
      </Suspense>
    </div>
  );
}

const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}` : `${min}m`);

/** 플래너 시작: 오늘부터 · 추천 체크리스트를 습관으로 (같은 이름은 빼고) */
function start(today: string) {
  const d = getStudy();
  setSettings({ csatPlan: newPlan(today), csatGoal: d.settings.csatGoal?.date ? d.settings.csatGoal : { ...(d.settings.csatGoal ?? { subjects: {} }), date: CSAT_DATE } });
  const have = new Set(alive(d.habits).filter((h) => !h.archived).map((h) => h.name.trim()));
  const add = STARTER_HABITS.filter((h) => !have.has(h.name)).map((h) => ({ c: 'habits' as const, item: { id: newId(), checks: [], created: today, ...h } }));
  putMany(add);
  toast(add.length ? `플래너를 시작했어요 · 체크리스트 ${add.length}개를 습관에 넣었어요` : '플래너를 시작했어요');
}

export function PlannerCard({ page, checks = true }: { page?: boolean; checks?: boolean }) {
  const d = useStudy();
  const today = useToday();
  const plan = d.settings.csatPlan;
  const exam = csatDate(d.settings);
  if (!plan) {
    return (
      <section className="st-card cp">
        <div className="cp-top">
          <span className="cp-dday">수능 {dday(today, exam)}</span>
        </div>
        <p className="st-sub">하루 4시간부터 시작해서, 전날 목표의 80%를 채우면 다음 날 30분씩 늘려요. 공부 시간은 타이머 · 기록에서 저절로 가져와요.</p>
        <button className="btn btn-primary" onClick={() => start(today)}>
          오늘부터 시작
        </button>
      </section>
    );
  }
  const v = planView(d, plan, today);
  const g = groupMinutes(d, today);
  const habits = alive(d.habits).filter((h) => !h.archived && habitOn(h, today));
  const hDone = habits.filter((h) => h.checks.includes(today)).length;
  const r = ROADMAP[roadmapIndex(today)];
  return (
    <section className="st-card cp">
      <div className="cp-top">
        <span className="cp-dday">수능 {dday(today, exam)}</span>
        <small className="st-muted">{v.started ? `${v.dayN}일째` : `${shortDate(plan.from)} 시작`}</small>
        {!page && (
          <button className="st-link cp-more" onClick={() => go('/planner')}>
            플래너
          </button>
        )}
      </div>
      <div className="cp-goal">
        <b>{minutesText(v.done)}</b>
        <span>/ 오늘 목표 {minutesText(v.goal)}</span>
      </div>
      <Bar value={v.done} max={v.goal} label="오늘 목표 순공" />
      <small className="st-muted">
        {v.done >= v.goal * PASS ? `목표의 80%를 넘었어요 · 내일 목표 ${minutesText(v.next)}` : `${minutesText(Math.max(0, Math.ceil(v.goal * PASS) - v.done))} 더 하면 내일 목표가 ${minutesText(v.next === v.goal ? Math.min(plan.maxMin, v.goal + plan.step) : v.next)}로 올라요`}
      </small>
      <div className="cp-groups">
        {GROUPS.map((x) => {
          const goal = share(v.goal, x.share);
          return (
            <div key={x.key} className="cp-row">
              <span>{x.label}</span>
              <div className="cp-track" aria-hidden>
                <i style={{ transform: `scaleX(${goal ? Math.min(1, g[x.key] / goal) : 0})` }} />
              </div>
              <em>
                {hm(g[x.key])} / {hm(goal)}
              </em>
            </div>
          );
        })}
      </div>
      <StartRow />
      <small className="st-muted cp-month">
        이번 달: {r.title} · {r.label}
      </small>
      {checks && habits.length > 0 && (
        <div className="cp-checks">
          <small className="st-muted">
            오늘 체크 {hDone}/{habits.length}
          </small>
          {habits.map((h) => {
            const on = h.checks.includes(today);
            return (
              <div key={h.id} className={`cp-check ${on ? 'done' : ''}`}>
                <Check on={on} label={h.name} onClick={() => put('habits', toggleHabit(h, today))} />
                <span>{h.name}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function PlannerPage() {
  const d = useStudy();
  const today = useToday();
  const plan = d.settings.csatPlan;
  const [edit, setEdit] = useState(false);
  const now = roadmapIndex(today);
  const v = plan ? planView(d, plan, today) : null;
  const top = Math.max(60, ...(v?.recent.map((x) => Math.max(x.goal, x.done)) ?? [60]));
  return (
    <div className="st-page cp-page">
      <div className="st-inline between">
        <h2 className="st-h">수능 플래너</h2>
        {plan && (
          <button className="st-link" onClick={() => setEdit(true)}>
            목표 규칙
          </button>
        )}
      </div>
      <PlannerCard page />
      {v && v.recent.length > 1 && (
        <section className="st-card">
          <h3 className="st-h">최근 {v.recent.length}일</h3>
          <div className="cp-hist">
            {v.recent.map((x) => (
              <div key={x.day} className="cp-day" title={`${shortDate(x.day)} ${minutesText(x.done)} / ${minutesText(x.goal)}`}>
                <div className="cp-col">
                  <i className={x.done >= x.goal * PASS ? 'ok' : ''} style={{ height: `${Math.min(100, (x.done / top) * 100)}%` }} />
                  <s style={{ bottom: `${(x.goal / top) * 100}%` }} />
                </div>
                <small>{Number(x.day.slice(8))}</small>
              </div>
            ))}
          </div>
          <small className="st-muted">막대는 한 시간, 선은 그날 목표. 목표의 80%를 채운 날은 진하게.</small>
        </section>
      )}
      <section className="st-card">
        <h3 className="st-h">월별 로드맵</h3>
        <p className="st-sub">수학 55 · 국어 25 · 탐구 15 · 영단어 · 한국사 5 (%). 3월에 평가원 기본계획이 나오면 다시 맞춰요.</p>
        <ol className="cp-road">
          {ROADMAP.map((r, i) => (
            <li key={r.from} className={i === now ? 'now' : i < now ? 'past' : ''}>
              <b>
                {r.title} <span>{r.label}</span>
              </b>
              <ul>
                {r.items.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>
      <section className="st-card">
        <h3 className="st-h">방학 하루 시간표</h3>
        <p className="st-sub">하루 11시간이 됐을 때의 모습. 그 전에는 오늘 목표만큼 위에서부터 채워요. 일요일 오후는 쉬거나 한 주 오답.</p>
        <div className="cp-table">
          {DAY_TABLE.map((x) => (
            <div key={x.time} className={x.math ? 'math' : ''}>
              <span>{x.time}</span>
              <span>{x.what}</span>
            </div>
          ))}
        </div>
      </section>
      {!plan && <p className="st-hint">위에서 「오늘부터 시작」을 누르면 목표 시간이 날마다 계산돼요.</p>}
      {edit && plan && <RuleSheet plan={plan} onClose={() => setEdit(false)} />}
    </div>
  );
}

function RuleSheet({ plan, onClose }: { plan: CsatPlan; onClose: () => void }) {
  const [from, setFrom] = useState(plan.from);
  const [s, setS] = useState(String(plan.startMin / 60));
  const [step, setStep] = useState(String(plan.step));
  const [max, setMax] = useState(String(plan.maxMin / 60));
  const num = (x: string) => Number(x.replace(/[^\d.]/g, '')) || 0;
  return (
    <Sheet title="목표 규칙" onClose={onClose}>
      <div className="st-form">
        <Field label="시작한 날">
          <input className="st-input sm" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <div className="st-inline wrap">
          <Field label="첫날 목표 (시간)">
            <input className="st-input xs" inputMode="decimal" value={s} onChange={(e) => setS(e.target.value)} />
          </Field>
          <Field label="하루에 늘리는 분">
            <input className="st-input xs" inputMode="numeric" value={step} onChange={(e) => setStep(e.target.value)} />
          </Field>
          <Field label="최대 (시간)">
            <input className="st-input xs" inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} />
          </Field>
        </div>
        <div className="st-row end">
          <button
            className="btn btn-sm st-danger"
            onClick={() => window.confirm('플래너를 멈출까요? (공부 기록과 습관은 그대로 남아요)') && (setSettings({ csatPlan: undefined }), onClose())}
          >
            플래너 멈추기
          </button>
          <button
            className="btn btn-primary"
            disabled={!from}
            onClick={() => {
              const startMin = Math.round(Math.min(15, Math.max(0.5, num(s))) * 60);
              setSettings({ csatPlan: { from, startMin, step: Math.round(Math.min(120, num(step))), maxMin: Math.max(startMin, Math.round(Math.min(15, num(max) || 11) * 60)) } });
              toast('목표 규칙을 저장했어요');
              onClose();
            }}
          >
            저장
          </button>
        </div>
      </div>
    </Sheet>
  );
}

/** 과목을 누르면 바로 스톱워치 시작 (공부 중이면 지금 시간 · 이어 보기) */
function StartRow() {
  const d = useStudy();
  const timer = useTimer();
  const subs = subjectsOf(d).slice(0, 6);
  if (timer) return <Running />;
  return (
    <div className="cp-start">
      {subs.length ? (
        <>
          <small className="st-muted">눌러서 바로 시작</small>
          <div className="cp-subs">
            {subs.map((s) => (
              <button
                key={s.id}
                className="btn btn-sm"
                onClick={() => {
                  askNotify();
                  saveTimer(startTimer('watch', s.name, Date.now(), s.id));
                  go('/time');
                }}
              >
                {s.name}
              </button>
            ))}
            <button className="st-link" onClick={() => go('/time')}>
              시간 직접 넣기
            </button>
          </div>
        </>
      ) : (
        <button className="btn btn-primary btn-sm" onClick={() => go('/time')}>
          타이머 · 기록
        </button>
      )}
    </div>
  );
}

function Running() {
  const timer = useTimer();
  const now = useNow(1000);
  if (!timer) return null;
  return (
    <button className="cp-running" onClick={() => go('/time')}>
      <i aria-hidden />
      <span>{timer.label || '공부'} 중</span>
      <b>{clock(elapsed(timer, now))}</b>
      <small>열기 ›</small>
    </button>
  );
}
