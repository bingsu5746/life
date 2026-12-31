// 습관: 오늘(성채) · 달 · 잠. 칸은 왼쪽(폰은 아래) 메뉴
import { useRef, useState } from 'react';
import { BarChart } from './charts';
import { Citadel, lightOf } from './Citadel';
import { sleepMinutes } from './condition';
import { addDays, isDate, shortDate, WEEKDAYS, weekday } from './dates';
import { autoChecks, byMade, habitOn, habitsOf, monthCount, toggleHabit, weekdayRates } from './habits';
import { alive, newId, type DayCondition, type Habit } from './model';
import { getStudy, getWords, put, remove, useStudy } from './store';
import { minutesText } from './timer';
import { confirmDelete, Empty, Field, go, Icon, Sheet, useToday, WeekdayPicker } from './ui';

/** 이보다 많으면 지키기 어렵다고 알려 준다 */
const MANY = 5;

/** sub: 'month' · 'sleep' · 'new'(만들기 창) · 날짜(그날 체크 고치기) */
export function HabitsPage({ sub }: { sub?: string }) {
  const today = useToday();
  if (sub === 'month') return <MonthView today={today} />;
  if (sub === 'sleep') return <SleepView today={today} />;
  return <DayView today={today} date={isDate(sub) && sub <= today ? sub : today} adding={sub === 'new'} />;
}

const nice = (d: string, today: string) => (d === today ? '오늘' : d === addDays(today, -1) ? '어제' : shortDate(d));

function DayView({ today, date, adding }: { today: string; date: string; adding: boolean }) {
  const d = useStudy();
  const [edit, setEdit] = useState<Habit | 'new' | null>(adding ? 'new' : null);
  const spark = useRef<{ i: number; el: Element } | null>(null);
  const hs = habitsOf(d, date);
  const all = alive(d.habits).sort(byMade);
  const live = all.filter((h) => !h.archived);
  const hidden = all.filter((h) => h.archived);
  const rest = live.filter((h) => !hs.includes(h));
  const n = hs.filter((h) => h.checks.includes(date)).length;
  const move = (to: string) => go(to === today ? '/habits' : `/habits/${to}`);
  return (
    <div className="hb">
      <Citadel done={hs.map((h) => h.checks.includes(date))} from={spark} />
      <div className="st-page narrow hb-panel">
        <div className="st-page-head">
          <div className="hb-day">
            <button className="st-iconbtn hb-prev" aria-label="전날" onClick={() => move(addDays(date, -1))}>
              <Icon name="chevron" />
            </button>
            <h2>{nice(date, today)}</h2>
            <button className="st-iconbtn hb-next" aria-label="다음 날" disabled={date >= today} onClick={() => move(addDays(date, 1))}>
              <Icon name="chevron" />
            </button>
          </div>
          <span className="st-muted">{hs.length ? (n === hs.length ? '다 했어요' : `${n}/${hs.length}`) : ''}</span>
          <button className="st-iconbtn" aria-label="습관 만들기" onClick={() => setEdit('new')}>
            <Icon name="plus" />
          </button>
        </div>
        {!live.length && <Empty title="아직 습관이 없어요">＋ 로 하나부터 넣어 보세요. 체크하면 성채에 불이 켜져요.</Empty>}
        {live.length > 0 && !hs.length && <p className="st-muted">이날 하기로 한 습관이 없어요.</p>}
        <ul className="hb-list">
          {hs.map((h, i) => {
            const on = h.checks.includes(date);
            return (
              <li key={h.id}>
                <button
                  className="hb-check"
                  role="checkbox"
                  aria-checked={on}
                  style={{ ['--c' as string]: lightOf(i) }}
                  onClick={(e) => {
                    if (!on) spark.current = { i, el: e.currentTarget.firstElementChild! };
                    put('habits', toggleHabit(h, date));
                  }}
                >
                  <i aria-hidden />
                  <span>{h.name}</span>
                  <small>이번 달 {monthCount(h, date)}회</small>
                </button>
                <button className="st-iconbtn" aria-label={`${h.name} 고치기`} onClick={() => setEdit(h)}>
                  <Icon name="more" />
                </button>
              </li>
            );
          })}
        </ul>
        {live.length > MANY && <p className="st-hint">지금 {live.length}개예요. {MANY}개가 넘으면 지키기 어려워요. 쉬어도 되는 것은 숨겨 두세요.</p>}
        {rest.length > 0 && (
          <details className="hb-more">
            <summary>다른 날 하는 습관 {rest.length}</summary>
            {rest.map((h) => (
              <button key={h.id} className="hb-rest" onClick={() => setEdit(h)}>
                {h.name}
                <small className="st-muted">{h.created > date ? `${shortDate(h.created)}부터` : days(h.weekdays)}</small>
              </button>
            ))}
          </details>
        )}
        {hidden.length > 0 && (
          <details className="hb-more">
            <summary>숨긴 습관 {hidden.length}</summary>
            {hidden.map((h) => (
              <div key={h.id} className="hb-rest">
                {h.name}
                <span className="st-inline">
                  <button className="st-link" onClick={() => put('habits', { ...h, archived: undefined })}>
                    다시 꺼내기
                  </button>
                  <button className="st-link st-danger" onClick={() => confirmDelete(`「${h.name}」과 지난 기록`) && remove('habits', h.id)}>
                    지우기
                  </button>
                </span>
              </div>
            ))}
          </details>
        )}
      </div>
      {edit && (
        <HabitSheet
          h={edit === 'new' ? undefined : edit}
          today={today}
          onClose={() => {
            setEdit(null);
            if (adding) go('/habits');
          }}
        />
      )}
    </div>
  );
}

const days = (w: number[]) => (w.length ? [...w].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((x) => WEEKDAYS[x]).join('·') : '매일');

const AUTO = [
  { key: '', label: '직접' },
  { key: 'study', label: '공부 시간', unit: '분', first: 60 },
  { key: 'words', label: '단어', unit: '개', first: 20 },
] as const;

function HabitSheet({ h, today, onClose }: { h?: Habit; today: string; onClose: () => void }) {
  const [name, setName] = useState(h?.name ?? '');
  const [weekdays, setWeekdays] = useState<number[]>(h?.weekdays ?? []);
  const [auto, setAuto] = useState<string>(h?.auto?.kind ?? '');
  const [num, setNum] = useState(String(h?.auto?.n ?? ''));
  const pick = AUTO.find((a) => a.key === auto)!;
  function save() {
    const n = Math.min(1440, Math.round(Number(num)));
    const next = { ...(h ?? { id: newId(), icon: '', checks: [], created: today, made: Date.now() }), name: name.trim().slice(0, 60), weekdays, auto: auto && n > 0 ? { kind: auto as 'study' | 'words', n } : undefined };
    put('habits', next);
    // 이미 채웠으면 바로 체크
    for (const x of autoChecks(getStudy(), getWords(), today)) if (x.id === next.id) put('habits', x);
    onClose();
  }
  return (
    <Sheet title={h ? '습관 고치기' : '습관 만들기'} onClose={onClose}>
      <div className="st-form">
        <Field label="이름">
          <input className="st-input" autoFocus={!h} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field group label="하는 요일" hint="안 고르면 매일">
          <WeekdayPicker value={weekdays} onChange={setWeekdays} label="하는 요일" />
        </Field>
        <Field group label="체크">
          <div className="st-seg">
            {AUTO.map((a) => (
              <button
                key={a.key}
                type="button"
                className={auto === a.key ? 'on' : ''}
                aria-pressed={auto === a.key}
                onClick={() => {
                  setAuto(a.key);
                  if ('first' in a) setNum(h?.auto?.kind === a.key ? String(h.auto.n) : String(a.first));
                }}
              >
                {a.label}
              </button>
            ))}
          </div>
        </Field>
        {'unit' in pick && (
          <label className="st-inline">
            하루
            <input className="st-input xs" inputMode="numeric" value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, '').slice(0, 4))} aria-label={`하루 ${pick.unit}`} />
            {pick.unit === '분' ? '분을' : '개를'} 채우면 저절로 체크
          </label>
        )}
        <div className="st-row end">
          {h && (
            <button className="btn btn-sm" onClick={() => (put('habits', { ...h, archived: true }), onClose())}>
              숨기기
            </button>
          )}
          <button className="btn btn-primary" disabled={!name.trim() || (!!auto && !(Number(num) > 0))} onClick={save}>
            저장
          </button>
        </div>
      </div>
    </Sheet>
  );
}

/* ===== 달 ===== */
const shiftMonth = (m: string, n: number) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7);
};

function MonthView({ today }: { today: string }) {
  const d = useStudy();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [y, m] = month.split('-').map(Number);
  const first = `${month}-01`;
  const dates = Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => addDays(first, i));
  const past = dates.filter((x) => x <= today);
  const live = alive(d.habits).filter((h) => !h.archived).sort(byMade);
  const cell = (x: string) => {
    const hs = x <= today ? habitsOf(d, x) : [];
    return { all: hs.length, n: hs.filter((h) => h.checks.includes(x)).length };
  };
  const full = past.filter((x) => {
    const c = cell(x);
    return c.all > 0 && c.n === c.all;
  }).length;
  const rows = live.map((h, i) => ({ h, i, due: past.filter((x) => x >= h.created && habitOn(h, x)) })).filter((r) => r.due.length);
  return (
    <div className="st-page">
      <div className="st-page-head">
        <div className="hb-day">
          <button className="st-iconbtn hb-prev" aria-label="지난달" onClick={() => setMonth(shiftMonth(month, -1))}>
            <Icon name="chevron" />
          </button>
          <h2>
            {y}년 {m}월
          </h2>
          <button className="st-iconbtn hb-next" aria-label="다음 달" disabled={month >= today.slice(0, 7)} onClick={() => setMonth(shiftMonth(month, 1))}>
            <Icon name="chevron" />
          </button>
        </div>
        {full > 0 && <span className="st-muted">다 한 날 {full}일</span>}
      </div>
      <div className="st-two">
        <div className="hb-cal">
          {[1, 2, 3, 4, 5, 6, 0].map((w) => (
            <small key={w}>{WEEKDAYS[w]}</small>
          ))}
          {Array.from({ length: (weekday(first) + 6) % 7 }, (_, i) => (
            <span key={`x${i}`} />
          ))}
          {dates.map((x, i) => {
            const c = cell(x);
            const p = c.all ? c.n / c.all : 0;
            return (
              <button key={x} disabled={x > today} className={`${p >= 0.35 ? 'lit' : ''} ${p === 1 ? 'full' : ''} ${x === today ? 'now' : ''}`} style={{ ['--p' as string]: `${p * 100}%` }} aria-label={`${shortDate(x)}${c.all ? ` ${c.all}개 중 ${c.n}개` : ''}`} onClick={() => go(x === today ? '/habits' : `/habits/${x}`)}>
                {i + 1}
              </button>
            );
          })}
        </div>
        <div className="hb-bars">
          {rows.map(({ h, i, due }) => {
            const n = due.filter((x) => h.checks.includes(x)).length;
            return (
              <div key={h.id}>
                <div className="st-inline between">
                  <span>{h.name}</span>
                  <b>
                    {n}
                    <small className="st-muted"> / {due.length}일</small>
                  </b>
                </div>
                <div className="hb-bar">
                  <i style={{ width: `${(n / due.length) * 100}%`, background: lightOf(i) }} />
                </div>
              </div>
            );
          })}
          {!rows.length && <p className="st-muted">이달에는 습관 기록이 없어요.</p>}
          <Weekdays habits={live} today={today} />
        </div>
      </div>
    </div>
  );
}

/** 요일별 달성률: 어느 요일에 잘 빠지는지 (한 주 이상 지난 습관부터) */
function Weekdays({ habits, today }: { habits: Habit[]; today: string }) {
  const rates = weekdayRates(habits, today);
  if (rates.reduce((n, r) => n + r.due, 0) < 7) return null;
  const known = rates.filter((r) => r.pct !== null && r.due >= 3);
  const worst = known.length > 1 ? [...known].sort((a, b) => a.pct! - b.pct!)[0] : null;
  return (
    <details className="hb-more">
      <summary>요일별 달성률 (최근 12주)</summary>
      <BarChart label="요일별 달성률" height={130} bars={[1, 2, 3, 4, 5, 6, 0].map((w) => ({ label: WEEKDAYS[w], title: `${WEEKDAYS[w]}요일 ${rates[w].done}/${rates[w].due}`, value: rates[w].pct ?? 0, strong: worst?.weekday === w }))} format={(v) => `${v}%`} tickUnit={50} />
    </details>
  );
}

/* ===== 잠: 저녁 8시부터 다음 날 낮 12시까지 ===== */
const FROM = 20 * 60;
const SPAN = 16 * 60;
const toMin = (t: string) => (Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) - FROM + 1440) % 1440;
const toTime = (m: number) => {
  const t = (FROM + m) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
const W = 360;
const H = 250;
const X = (m: number) => 26 + (m / SPAN) * (W - 52);
const Y = (m: number) => 112 + 66 * Math.sin((m / SPAN) * Math.PI);
const arc = (a: number, b: number) => {
  let o = '';
  for (let m = a; m < b; m += 10) o += `${o ? 'L' : 'M'}${X(m).toFixed(1)} ${Y(m).toFixed(1)}`;
  return `${o || `M${X(a)} ${Y(a)}`}L${X(b)} ${Y(b)}`;
};

function SleepView({ today }: { today: string }) {
  const d = useStudy();
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ k: 'sleep' | 'wake'; m: number } | null>(null);
  const of = (x: string) => (d.conditions[x]?.deleted ? undefined : d.conditions[x]);
  const c = of(today);
  const save = (patch: Partial<DayCondition>) => put('conditions', { ...(c ?? {}), ...patch, id: today } as DayCondition);
  const now = { sleep: drag?.k === 'sleep' ? toTime(drag.m) : c?.sleep, wake: drag?.k === 'wake' ? toTime(drag.m) : c?.wake };
  const slept = sleepMinutes(now);
  // 아직 안 넣은 것은 흐리게 (잔 시각 23시 · 일어난 시각 7시 자리에 둔다. 저장된 값이 아니다)
  const at = { sleep: now.sleep ? Math.min(SPAN, toMin(now.sleep)) : 180, wake: now.wake ? Math.min(SPAN, toMin(now.wake)) : 660 };
  const limit = (k: 'sleep' | 'wake', m: number) => {
    const v = Math.round(m / 5) * 5;
    return k === 'sleep' ? Math.max(0, Math.min((now.wake ? at.wake : SPAN) - 30, v)) : Math.min(SPAN, Math.max((now.sleep ? at.sleep : 0) + 30, v));
  };
  const where = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return (((e.clientX - r.x) / r.width) * W - 26) * (SPAN / (W - 52));
  };
  const knob = (k: 'sleep' | 'wake') => {
    const m = at[k];
    const set = !!now[k];
    return (
      <g
        className={`hb-knob ${set ? '' : 'empty'}`}
        transform={`translate(${X(m)} ${Y(m)})`}
        tabIndex={0}
        role="slider"
        aria-label={k === 'sleep' ? '잔 시각' : '일어난 시각'}
        aria-valuemin={0}
        aria-valuemax={SPAN}
        aria-valuenow={m}
        aria-valuetext={now[k] ?? '아직 안 넣음'}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag({ k, m: limit(k, m) });
        }}
        onPointerMove={(e) => drag?.k === k && setDrag({ k, m: limit(k, where(e)) })}
        onPointerUp={() => {
          if (drag) save({ [k]: toTime(drag.m) });
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          const step = ({ ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 } as Record<string, number>)[e.key];
          if (!step) return;
          e.preventDefault();
          save({ [k]: toTime(limit(k, m + step)) });
        }}
      >
        <circle r="30" fill={k === 'sleep' ? '#f6eadc' : '#ffe08f'} opacity=".2" />
        <circle r="14" fill={k === 'sleep' ? '#f6eadc' : '#ffe08f'} />
        {k === 'sleep' && <circle cx="-4" cy="-3" r="3.5" fill="#cfae9f" />}
        <text y="-34" textAnchor="middle">
          {now[k] ?? (k === 'sleep' ? '잔 시각' : '일어난 시각')}
        </text>
      </g>
    );
  };
  const nights = Array.from({ length: 7 }, (_, i) => addDays(today, -i))
    .map((x) => ({ x, c: of(x), n: sleepMinutes(of(x)) }))
    .filter((r) => r.n !== null);
  return (
    <div className="st-page narrow">
      <div className="st-page-head">
        <h2>잠</h2>
        {slept !== null && <span className="st-muted">{minutesText(slept)}</span>}
      </div>
      <svg ref={svg} className="hb-sleep" viewBox={`0 0 ${W} ${H}`}>
        <path d={arc(0, SPAN)} fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.5" strokeDasharray="2 6" />
        {now.sleep && now.wake && <path d={arc(at.sleep, at.wake)} fill="none" stroke="#ffe9b0" strokeWidth="6" strokeLinecap="round" />}
        {[60, 240, 420, 600, 780].map((m) => (
          <text key={m} className="tick" x={X(m)} y={H - 12} textAnchor="middle">
            {toTime(m).slice(0, 2)}
          </text>
        ))}
        {knob('sleep')}
        {knob('wake')}
      </svg>
      <div className="st-inline wrap">
        <label className="st-cond-time">
          잔 시각
          <input className="st-input sm" type="time" value={c?.sleep ?? ''} onChange={(e) => save({ sleep: e.target.value || undefined })} />
        </label>
        <label className="st-cond-time">
          일어난 시각
          <input className="st-input sm" type="time" value={c?.wake ?? ''} onChange={(e) => save({ wake: e.target.value || undefined })} />
        </label>
      </div>
      {nights.length > 0 && (
        <section className="hb-nights">
          <div className="st-inline between">
            <h3 className="st-h">지난 7일</h3>
            <span className="st-muted">평균 {minutesText(Math.round(nights.reduce((a, r) => a + r.n!, 0) / nights.length))}</span>
          </div>
          {nights.map((r) => {
            const a = Math.min(SPAN, toMin(r.c!.sleep!));
            const b = Math.min(SPAN, Math.max(a, toMin(r.c!.wake!)));
            return (
              <div key={r.x} className="hb-night">
                <span className="st-muted">{r.x === today ? '오늘' : WEEKDAYS[weekday(r.x)]}</span>
                <div>
                  <i style={{ left: `${(a / SPAN) * 100}%`, width: `${((b - a) / SPAN) * 100}%` }} />
                </div>
                <span>{minutesText(r.n!)}</span>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
