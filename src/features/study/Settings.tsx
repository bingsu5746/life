// 공부 설정: 과목 · 시험 · 쉬는 날 · 과외 날 비율 · 복습 간격 · 타이머
import { StudyModeToggle } from '../life/StudyModeToggle';
import { useEffect, useState } from 'react';
import { HomeEditor } from '../life/Home';
import { shortDate } from './dates';
import { alive, newId, SUBJECT_COLORS, type StudyData, type Subject } from './model';
import { exportBackup, importBackup } from './backup';
import { getTheme, setTheme, type Theme } from '../../lib/theme';
import { AREAS, SETTING_CATS, TABS } from './tabs';
import { TimetableEditor } from './TimetableEditor';
import { SchoolSettings } from './SchoolPanel';
import { NotifyTime } from '../life/NotifyTime';
import { DEFAULT_PLACE } from '../life/weather';
import { DIARY_PARTS, formOf } from '../life/diaryForm';
import { disableNotify, enableNotify, localTimes, notifySupported } from './notify';
import { appLinkNew, appLinkOff, appLinkOn, isLoggedIn, notifyTest } from '../auth/api';
import { getStudy, put, remove, resetLocal, setSettings, useStudy } from './store';
import { confirmDelete, Field, go, NumInput, subjectsOf, TextInput, toast, useToday, WeekdayPicker } from './ui';

export function Settings({ cat: cat0 }: { cat?: string }) {
  const cat = SETTING_CATS.some((c) => c.key === cat0) ? cat0 : 'general';
  const d = useStudy();
  const s = d.settings;
  const today = useToday();
  const [off, setOff] = useState(today);
  const [subj, setSubj] = useState('');
  const [theme, setThemeState] = useState<Theme>(getTheme);
  const subjects = subjectsOf(d);
  return (
    <div className="st-page narrow">
      <div className="st-page-head">
        <h2>{SETTING_CATS.find((c) => c.key === cat)?.label ?? '설정'}</h2>
      </div>

      {cat === 'general' && (
        <>
          <section className="st-card st-more-mode">
            <span className="st-muted">공부 모드: 기록 · 단어만 보여요. 끄면 숨긴 화면(오늘 · 플래너 · 문제집 · 돈 · 일기 …)이 다시 다 보여요</span>
            <StudyModeToggle />
          </section>
          <h3 className="st-h">메인 화면</h3>
          <HomeEditor />
          <section className="st-card st-form">
            <h3 className="st-h">화면</h3>
            <div className="st-seg" role="radiogroup" aria-label="화면 밝기">
              {(
                [
                  ['system', '기기 설정'],
                  ['light', '밝게'],
                  ['dark', '어둡게'],
                ] as const
              ).map(([k, label]) => (
                <button key={k} role="radio" aria-checked={theme === k} className={theme === k ? 'on' : ''} onClick={() => (setTheme(k), setThemeState(k))}>
                  {label}
                </button>
              ))}
            </div>
          </section>

          <section className="st-card st-form">
            <h3 className="st-h">메인에 보일 영역</h3>
            <div className="st-chips">
              {AREAS.filter((a) => a.key !== 'home').map((a) => {
                const on = !s.hiddenAreas?.includes(a.key);
                return (
                  <button key={a.key} type="button" className={`st-chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setSettings({ hiddenAreas: on ? [...(s.hiddenAreas ?? []), a.key] : (s.hiddenAreas ?? []).filter((k) => k !== a.key) })}>
                    {a.label}
                  </button>
                );
              })}
            </div>
          </section>

          <WeatherSettings />
        </>
      )}
      {cat === 'study' && (
        <>
          <section className="st-card st-form">
            <h3 className="st-h">과목</h3>
            {subjects.map((x, i) => (
              <SubjectRow key={x.id} s={x} first={i === 0} last={i === subjects.length - 1} prev={subjects[i - 1]} next={subjects[i + 1]} />
            ))}
            <form
              className="st-inline"
              onSubmit={(e) => {
                e.preventDefault();
                if (!subj.trim()) return;
                put('subjects', { id: newId(), name: subj.trim(), color: SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length], order: subjects.length });
                setSubj('');
              }}
            >
              <input className="st-input sm" placeholder="새 과목" value={subj} onChange={(e) => setSubj(e.target.value)} />
              <button className="btn btn-sm">추가</button>
            </form>
          </section>

          <p className="st-hint">
            시험 날짜·범위는{' '}
            <button className="st-link" onClick={() => go('/exams')}>
              시험
            </button>{' '}
            화면에서 넣고 고쳐요.
          </p>

          <section className="st-card st-form">
            <h3 className="st-h">하루 분량 나누기</h3>
            <Field group label="쉬는 요일" hint="모든 계획에 적용 (계획마다 따로 정할 수도 있어요)">
              <WeekdayPicker value={s.restDays} onChange={(v) => setSettings({ restDays: v })} label="쉬는 요일" />
            </Field>
            <Field group label="빼는 날짜 (여행·행사)">
              <div className="st-chips">
                {s.offDates
                  .filter((x) => x >= today)
                  .map((x) => (
                    <button key={x} className="st-chip on" onClick={() => setSettings({ offDates: s.offDates.filter((y) => y !== x) })} aria-label={`${shortDate(x)} 빼기 취소`}>
                      {shortDate(x)} ✕
                    </button>
                  ))}
              </div>
              <span className="st-inline">
                <input className="st-input sm" type="date" min={today} value={off} onChange={(e) => setOff(e.target.value)} />
                <button className="btn btn-sm" onClick={() => !s.offDates.includes(off) && setSettings({ offDates: [...s.offDates.filter((x) => x >= today), off].sort() })}>
                  빼기
                </button>
              </span>
            </Field>
            <Field label={`과외 있는 날 분량: 평소의 ${Math.round(s.tutorRatio * 100)}%`}>
              <input type="range" min={0} max={100} step={10} value={s.tutorRatio * 100} onChange={(e) => setSettings({ tutorRatio: Number(e.target.value) / 100 })} />
            </Field>
            <label className="st-toggle">
              <input type="checkbox" checked={s.wordsUseTutorRatio} onChange={(e) => setSettings({ wordsUseTutorRatio: e.target.checked })} /> 단어장 계획에도 과외 날 비율 쓰기
            </label>
            <Field label="하루가 시작되는 시각" hint="이 시각 전에 공부해도 전날 분량으로 쳐요">
              <select className="st-input sm st-fit" value={s.dayStart} onChange={(e) => setSettings({ dayStart: Number(e.target.value) })}>
                {[0, 1, 2, 3, 4, 5, 6].map((h) => (
                  <option key={h} value={h}>
                    새벽 {h}시
                  </option>
                ))}
              </select>
            </Field>
            <Field label="하루 최대 쪽 (넘으면 알림)">
              <NumInput className="st-input xs" value={s.dailyMax} min={0} max={9999} allowEmpty placeholder="없음" onCommit={(v) => setSettings({ dailyMax: v && v > 0 ? Math.round(v) : null })} />
            </Field>
          </section>

          <section className="st-card st-form">
            <h3 className="st-h">복습 · 단어</h3>
            <Field label="단계별 다시 보기 간격 (일)" hint="맞히면 다음 단계, 틀리면 1단계로 돌아가요. 마지막 단계에서 맞히면 「외움」이에요.">
              <div className="st-inline wrap st-intervals">
                {s.intervals.map((v, i) => (
                  <NumInput
                    key={i}
                    className="st-input xs"
                    value={v}
                    min={1}
                    max={365}
                    aria-label={`${i + 1}단계`}
                    onCommit={(n) => {
                      const next = [...getStudy().settings.intervals];
                      next[i] = Math.round(n ?? v);
                      setSettings({ intervals: next });
                    }}
                  />
                ))}
              </div>
            </Field>
            <Field label="객관식으로 올라갈 수 있는 단계">
              <select className="st-input sm st-fit" value={s.quizMaxBox} onChange={(e) => setSettings({ quizMaxBox: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5].map((b) => (
                  <option key={b} value={b}>
                    {b}단계까지
                  </option>
                ))}
              </select>
            </Field>
            <Field label="모르는 단어 모음: 하루 새 단어">
              <NumInput className="st-input xs" value={s.inboxPerDay} min={1} max={200} onCommit={(v) => setSettings({ inboxPerDay: Math.round(v ?? s.inboxPerDay) })} />
            </Field>
          </section>

          <section className="st-card st-form">
            <h3 className="st-h">뽀모도로 (분)</h3>
            <div className="st-inline wrap">
              {(
                [
                  ['work', '공부'],
                  ['short', '휴식'],
                  ['long', '긴 휴식'],
                  ['every', '긴 휴식 간격(번)'],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="st-mini-field">
                  <small>{label}</small>
                  <NumInput className="st-input xs" value={s.pomo[k]} min={1} max={180} onCommit={(v) => setSettings({ pomo: { ...getStudy().settings.pomo, [k]: Math.round(v ?? s.pomo[k]) } })} />
                </label>
              ))}
            </div>
          </section>
          <section className="st-card st-form">
            <h3 className="st-h">공부 메뉴에 보일 칸</h3>
            <div className="st-chips">
              {TABS.filter((t) => t.key !== 'today').map((t) => {
                const on = !s.hiddenTabs?.includes(t.key);
                return (
                  <button key={t.key} type="button" className={`st-chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setSettings({ hiddenTabs: on ? [...(s.hiddenTabs ?? []), t.key] : (s.hiddenTabs ?? []).filter((k) => k !== t.key) })}>
                    {t.label}
                  </button>
                );
              })}
              {(() => {
                const on = !s.hiddenTabs?.includes('condition');
                return (
                  <button type="button" className={`st-chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setSettings({ hiddenTabs: on ? [...(s.hiddenTabs ?? []), 'condition'] : (s.hiddenTabs ?? []).filter((k) => k !== 'condition') })}>
                    잠·컨디션 (오늘 화면)
                  </button>
                );
              })()}
            </div>
          </section>
        </>
      )}
      {cat === 'school' && (
        <>
          <SchoolSettings />

          <section className="st-card st-form">
            <h3 className="st-h">학교 시간표</h3>
            <TimetableEditor />
          </section>
        </>
      )}
      {cat === 'notify' && (
        <>
          <NotifySettings />

          <NotifyTime k="checkinTime" label="하루 마감 알림" fallback="22:00" />
          <NotifyTime k="diaryTime" label="일기 알림" fallback="22:30" />
          <NotifyTime k="wordQuizTime" label="단어 퀴즈 알림 (자주 틀린 단어 3개)" fallback="07:30" />
          <BreakWordsSetting />
          <BedtimeSetting />
          <section className="st-card">
            <label className="st-toggle">
              <input type="checkbox" checked={d.settings.rainRemind !== false} onChange={(e) => setSettings({ rainRemind: e.target.checked ? undefined : false })} /> 일정 날 비 · 눈 예보 알림
            </label>
          </section>
        </>
      )}
      {cat === 'life' && (
        <>
          <GameAccounts />
          <LifeSettings />
        </>
      )}
      {cat === 'data' && (
        <>
          <AppLink />
          <section className="st-card st-form">
            <h3 className="st-h">백업</h3>
            <div className="st-row">
              <button className="btn btn-sm" onClick={exportBackup}>
                백업 파일 내려받기
              </button>
              <label className="btn btn-sm">
                백업에서 가져오기
                <input
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f)
                      void importBackup(f).then(
                        (r) => toast(`백업을 합쳤어요 (단어 ${r.words}개)`),
                        (err: Error) => toast(err.message),
                      );
                  }}
                />
              </label>
            </div>
            <button
              className="st-link st-danger"
              onClick={() => {
                if (!window.confirm('이 기기에 저장된 공부 자료를 모두 지울까요? (로그인했다면 계정 자료는 남아요)')) return;
                void resetLocal().then(() => toast('이 기기의 자료를 지웠어요'));
              }}
            >
              이 기기의 자료 모두 지우기
            </button>
          </section>
        </>
      )}
      <p className="st-hint center">로그인하면 공부 자료가 폰·PC에서 같이 보여요. 로그인하지 않으면 이 기기에만 저장돼요.</p>
    </div>
  );
}

function SubjectRow({ s, first, last, prev, next }: { s: Subject; first: boolean; last: boolean; prev?: Subject; next?: Subject }) {
  const swap = (o?: Subject) => {
    if (!o) return;
    put('subjects', { ...s, order: o.order === s.order ? o.order + (first ? 1 : -1) : o.order });
    put('subjects', { ...o, order: s.order });
  };
  return (
    <div className="st-subject-row">
      <input type="color" value={s.color} onChange={(e) => put('subjects', { ...getStudy().subjects[s.id], color: e.target.value })} aria-label={`${s.name} 색`} className="st-color" />
      <TextInput className="st-input sm" value={s.name} onCommit={(name) => put('subjects', { ...getStudy().subjects[s.id], name })} aria-label="과목 이름" />
      <span className="st-inline">
        <button className="st-x" disabled={first} onClick={() => swap(prev)} aria-label="위로">
          ↑
        </button>
        <button className="st-x" disabled={last} onClick={() => swap(next)} aria-label="아래로">
          ↓
        </button>
        <button className="st-x" aria-label="지우기" onClick={() => confirmDelete(`과목 「${s.name}」`, subjectUse(getStudy(), s.id)) && remove('subjects', s.id)}>
          ✕
        </button>
      </span>
    </div>
  );
}

/** 과목을 지울 때 알릴 것: 그 과목으로 넣은 자료 수 (자료는 남고 과목 표시만 없어진다) */
function subjectUse(d: StudyData, id: string): string {
  const parts = (
    [
      ['문제집', alive(d.books)],
      ['단어 목록', alive(d.wordLists)],
      ['과외', alive(d.tutors)],
      ['오답', alive(d.notes)],
      ['카드 묶음', alive(d.decks)],
    ] as const
  )
    .map(([label, xs]) => [label, (xs as { subjectId: string }[]).filter((x) => x.subjectId === id).length] as const)
    .filter(([, n]) => n > 0)
    .map(([label, n]) => `${label} ${n}개`);
  return parts.length ? `이 과목으로 넣은 ${parts.join(' · ')}는 지워지지 않고 과목 없이 남아요.` : '';
}

/** 앱 연동 코드: 내 플래너 · 여가 앱에 붙여 넣으면 오늘 습관 수와 여행 장소를 읽는다 (읽기만) */
function AppLink() {
  const logged = isLoggedIn();
  const [on, setOn] = useState<boolean | null>(null);
  const [code, setCode] = useState('');
  useEffect(() => {
    if (logged) void appLinkOn().then(setOn, () => setOn(null));
  }, [logged]);
  const fail = (e: unknown) => toast(e instanceof Error ? e.message : '하지 못했어요');
  async function make() {
    if (on && !window.confirm('새 코드를 만들면 예전 코드는 쓸 수 없어요. 플래너와 여가 앱에 다시 넣어야 해요. 만들까요?')) return;
    try {
      setCode(await appLinkNew());
      setOn(true);
    } catch (e) {
      fail(e);
    }
  }
  return (
    <section className="st-card st-form">
      <h3 className="st-h">앱 연동 코드</h3>
      <p className="st-hint">플래너와 여가 앱의 설정에 넣으면 오늘 습관 수와 여행 장소만 읽어요. 일기 · 돈 · 성적은 볼 수 없어요.</p>
      {!logged ? (
        <p className="st-muted">로그인한 뒤에 만들 수 있어요.</p>
      ) : (
        <>
          {code && (
            <div className="pl-link">
              <code>{code}</code>
              <button className="btn btn-primary btn-sm" onClick={() => void navigator.clipboard.writeText(code).then(() => toast('코드를 복사했어요'), fail)}>
                복사
              </button>
              <small className="st-muted">이 화면을 나가면 다시 볼 수 없어요.</small>
            </div>
          )}
          <div className="st-row">
            <button className="btn btn-sm" onClick={() => void make()}>
              {on ? '새 코드 만들기' : '코드 만들기'}
            </button>
            {on && (
              <button className="st-link st-danger" onClick={() => window.confirm('연동을 끌까요?') && void appLinkOff().then(() => (setOn(false), setCode('')), fail)}>
                끄기
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** 폰·PC 알림: 정한 시각에 오늘 할 것 · 내일 준비 */
function NotifySettings() {
  const [times, setTimes] = useState<string[] | null>(localTimes);
  const [am, setAm] = useState(times?.[0] ?? '07:30');
  const [pm, setPm] = useState(times?.[1] ?? '21:00');
  const [useAm, setUseAm] = useState(times ? times.includes(am) : true);
  const [usePm, setUsePm] = useState(times ? times.includes(pm) : true);
  const [busy, setBusy] = useState(false);
  const want = [useAm && am, usePm && pm].filter((x): x is string => !!x);
  async function on() {
    if (!want.length) return toast('알림 시각을 하나 이상 골라 주세요');
    setBusy(true);
    try {
      await enableNotify(want);
      setTimes(want);
      toast('알림을 켰어요');
    } catch (e) {
      toast(e instanceof Error ? e.message : '알림을 켜지 못했어요');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="st-card st-form">
      <h3 className="st-h">알림</h3>
      {!notifySupported() ? (
        <p className="st-hint">이 브라우저는 알림을 받을 수 없어요. 아이폰은 Safari에서 「공유 → 홈 화면에 추가」로 사이트를 추가한 뒤, 홈 화면에서 열어 켜 주세요.</p>
      ) : !isLoggedIn() ? (
        <p className="st-hint">알림은 로그인한 뒤에 켤 수 있어요 (정한 시각에 서버가 보내요).</p>
      ) : (
        <>
          <div className="st-inline wrap">
            <label className="st-toggle">
              <input type="checkbox" checked={useAm} onChange={(e) => setUseAm(e.target.checked)} /> 아침
            </label>
            <input className="st-input sm" type="time" value={am} onChange={(e) => setAm(e.target.value)} aria-label="아침 알림 시각" />
            <span className="st-muted">오늘 할 것</span>
          </div>
          <div className="st-inline wrap">
            <label className="st-toggle">
              <input type="checkbox" checked={usePm} onChange={(e) => setUsePm(e.target.checked)} /> 저녁
            </label>
            <input className="st-input sm" type="time" value={pm} onChange={(e) => setPm(e.target.value)} aria-label="저녁 알림 시각" />
            <span className="st-muted">내일 준비 (예습·숙제·수행평가)</span>
          </div>
          <div className="st-row">
            <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => void on()}>
              {times ? '시각 바꾸기' : '이 기기에서 알림 켜기'}
            </button>
            {times && (
              <>
                <button
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={() =>
                    void notifyTest()
                      .then((r) => toast(`알림을 ${r.sent}곳에 보냈어요`))
                      .catch((e: Error) => toast(e.message))
                  }
                >
                  알림 시험해 보기
                </button>
                <button className="btn btn-sm" disabled={busy} onClick={() => void disableNotify().then(() => (setTimes(null), toast('이 기기의 알림을 껐어요')))}>
                  끄기
                </button>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** 날씨 위치: 기본 노원구, 「지금 위치로」 */
function WeatherSettings() {
  const d = useStudy();
  const p = d.settings.weatherPlace ?? DEFAULT_PLACE;
  return (
    <section className="st-card st-form">
      <h3 className="st-h">날씨 위치</h3>
      <div className="st-inline wrap">
        <span>{p.name}</span>
        <button
          className="btn btn-sm"
          onClick={() =>
            navigator.geolocation?.getCurrentPosition(
              (pos) => (setSettings({ weatherPlace: { lat: Math.round(pos.coords.latitude * 100) / 100, lon: Math.round(pos.coords.longitude * 100) / 100, name: '지금 위치' } }), toast('날씨 위치를 바꿨어요')),
              () => toast('위치를 받을 수 없어요. 브라우저에서 위치 권한을 허용해 주세요'),
            )
          }
        >
          지금 위치로
        </button>
        {d.settings.weatherPlace && (
          <button className="st-link" onClick={() => setSettings({ weatherPlace: undefined })}>
            노원구로 되돌리기
          </button>
        )}
      </div>
    </section>
  );
}

/** 운동 · 돈 · 취미 · 일기 설정 (각 화면에 흩어진 목표를 한곳에서) */
function LifeSettings() {
  const d = useStudy();
  const s = d.settings;
  const num = (v: string) => (v.trim() ? Math.max(0, Math.round(Number(v.replace(/[^\d]/g, '')))) || undefined : undefined);
  return (
    <>
      <section className="st-card st-form">
        <h3 className="st-h">메인</h3>
        <label className="st-inline">
          <input type="checkbox" checked={!s.morningOff} onChange={(e) => setSettings({ morningOff: e.target.checked ? undefined : true })} /> 아침 루틴 보기 (일어난 시각 · 아침 습관 · 오늘 꼭 할 것 3개)
        </label>
      </section>
      <section className="st-card st-form">
        <h3 className="st-h">운동</h3>
        <div className="st-inline wrap">
          일주일에
          <input className="st-input xs" inputMode="numeric" defaultValue={s.fitnessGoal?.perWeek ?? ''} onBlur={(e) => setSettings({ fitnessGoal: { ...s.fitnessGoal, perWeek: num(e.target.value) } })} aria-label="일주일 운동 날" />
          일 ·
          <input
            className="st-input xs"
            inputMode="numeric"
            defaultValue={s.fitnessGoal?.minutes ? Math.round(s.fitnessGoal.minutes / 60) : ''}
            onBlur={(e) => setSettings({ fitnessGoal: { ...s.fitnessGoal, minutes: num(e.target.value) ? num(e.target.value)! * 60 : undefined } })}
            aria-label="일주일 운동 시간"
          />
          시간
        </div>
        <div className="st-inline wrap">
          잠 목표
          <select className="st-input xs" value={s.sleepGoal ?? ''} onChange={(e) => setSettings({ sleepGoal: e.target.value ? Number(e.target.value) : undefined })} aria-label="잠 목표">
            <option value="">없음</option>
            {[6, 6.5, 7, 7.5, 8, 8.5, 9].map((h) => (
              <option key={h} value={h}>
                {h}시간
              </option>
            ))}
          </select>
        </div>
      </section>
      <section className="st-card st-form">
        <h3 className="st-h">돈</h3>
        <div className="st-inline wrap">
          한 달 예산
          <input className="st-input sm" inputMode="numeric" defaultValue={s.monthlyBudget?.toLocaleString('ko-KR') ?? ''} onBlur={(e) => setSettings({ monthlyBudget: num(e.target.value) })} aria-label="한 달 예산" />원
        </div>
        <div className="st-inline wrap">
          일주일 한도
          <input className="st-input sm" inputMode="numeric" defaultValue={s.weeklyLimit?.toLocaleString('ko-KR') ?? ''} onBlur={(e) => setSettings({ weeklyLimit: num(e.target.value) })} aria-label="일주일 한도" />원
        </div>
      </section>
      <section className="st-card st-form">
        <h3 className="st-h">취미 · 일기</h3>
        <div className="st-inline wrap">
          올해 책
          <input className="st-input xs" inputMode="numeric" defaultValue={s.readingGoal ?? ''} onBlur={(e) => setSettings({ readingGoal: num(e.target.value) })} aria-label="올해 읽을 책" />권
        </div>
        <label className="st-toggle">
          <input type="checkbox" checked={formOf(d).autoFill} onChange={(e) => setSettings({ diaryForm: { parts: formOf(d).parts, autoFill: e.target.checked, known: DIARY_PARTS.map((p) => p.key) } })} /> 새 일기에 오늘 한 것 미리 채우기
        </label>
        <button className="st-link" onClick={() => go('/diary/form')}>
          일기 양식 고치기
        </button>
      </section>
    </>
  );
}

/** 게임 계정: 롤 라이엇 ID(이름#태그) · Steam ID (한 번 저장하면 게임 화면에서 바로) */
function GameAccounts() {
  const d = useStudy();
  const [lol, setLol] = useState(d.settings.lolId ?? '');
  const [steam, setSteam] = useState(d.settings.steamId ?? '');
  const lolOk = !lol.trim() || /^.{2,16}#[^#\s]{2,5}$/.test(lol.trim());
  const steamOk = !steam.trim() || /^\d{17}$/.test(steam.trim());
  return (
    <section className="st-card st-form">
      <h3 className="st-h">게임 계정</h3>
      <Field label="롤 라이엇 ID" hint="이름#태그 (예: Hide on bush#KR1)">
        <input className="st-input" value={lol} onChange={(e) => setLol(e.target.value)} placeholder="이름#태그" aria-label="롤 라이엇 ID" />
      </Field>
      <Field label="Steam ID" hint="17자리 숫자 · 프로필이 「공개」여야 가진 게임을 볼 수 있어요">
        <input className="st-input" inputMode="numeric" value={steam} onChange={(e) => setSteam(e.target.value.replace(/\D/g, '').slice(0, 17))} placeholder="7656119…" aria-label="Steam ID" />
      </Field>
      {!lolOk && <p className="bad">라이엇 ID 는 「이름#태그」 처럼 넣어 주세요.</p>}
      {!steamOk && <p className="bad">Steam ID 는 17자리 숫자예요.</p>}
      <div className="st-row end">
        <button className="btn btn-primary btn-sm" disabled={!lolOk || !steamOk} onClick={() => (setSettings({ lolId: lol.trim() || undefined, steamId: steam.trim() || undefined }), toast('게임 계정을 저장했어요'))}>
          저장
        </button>
      </div>
    </section>
  );
}

/** 쉬는 시간 단어 알림: 학교 시간표의 교시가 끝날 때 자주 틀린 단어 3개 */
function BreakWordsSetting() {
  const d = useStudy();
  const bw = d.settings.breakWords;
  const [start, setStart] = useState(bw?.start ?? '08:40');
  const [len, setLen] = useState(String(bw?.len ?? 50));
  const [rest, setRest] = useState(String(bw?.rest ?? 10));
  const [per, setPer] = useState(bw?.per ?? 3);
  const hasTT = Object.values(d.settings.schoolTimetable ?? {}).some((x) => x.length > 1);
  const save = (on: boolean) => {
    setSettings({ breakWords: on ? { start, len: Math.max(30, Math.min(120, Number(len) || 50)), rest: Math.max(5, Math.min(30, Number(rest) || 10)), per } : undefined });
    toast(on ? '쉬는 시간 단어 알림을 켰어요' : '쉬는 시간 단어 알림을 껐어요');
  };
  return (
    <section className="st-card">
      <div className="st-inline between">
        <h3 className="st-h">쉬는 시간 단어 알림</h3>
        {bw && <span className="st-pill">켜짐</span>}
      </div>
      {!hasTT && <p className="st-hint bad">먼저 「학교」 설정에서 시간표를 넣어 주세요 (교시 수를 시간표로 알아요).</p>}
      <div className="st-inline wrap">
        <label className="st-cond-time">
          1교시 시작
          <input className="st-input sm" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="st-cond-time">
          수업(분)
          <input className="st-input xs" inputMode="numeric" value={len} onChange={(e) => setLen(e.target.value.replace(/\D/g, ''))} />
        </label>
        <label className="st-cond-time">
          쉬는 시간(분)
          <input className="st-input xs" inputMode="numeric" value={rest} onChange={(e) => setRest(e.target.value.replace(/\D/g, ''))} />
        </label>
      </div>
      <div className="st-inline wrap">
        <span className="st-muted">하루</span>
        <div className="st-seg sm">
          {[1, 2, 3, 5].map((x) => (
            <button key={x} className={per === x ? 'on' : ''} onClick={() => setPer(x)}>
              {x}번
            </button>
          ))}
        </div>
      </div>
      <div className="st-row end">
        {bw && (
          <button className="btn btn-sm" onClick={() => save(false)}>
            끄기
          </button>
        )}
        <button className="btn btn-sm btn-primary" disabled={!hasTT} onClick={() => save(true)}>
          {bw ? '저장' : '켜기'}
        </button>
      </div>
      <small className="st-muted">로그인하고 이 기기 알림을 켜 둬야 와요. 점심시간도 쉬는 시간으로 세요.</small>
    </section>
  );
}

/** 잘 시간 알림: 일어날 시각(평일 · 주말)과 잠 목표로 잘 시각을 계산해 그보다 조금 먼저 알린다 */
function BedtimeSetting() {
  const d = useStudy();
  const br = d.settings.bedRemind;
  const [goal, setGoal] = useState(d.settings.sleepGoal ?? 7.5);
  const [wd, setWd] = useState(br?.weekday ?? '07:00');
  const [we, setWe] = useState(br?.weekend ?? '09:00');
  const [before, setBefore] = useState(br?.before ?? 30);
  // 잘 시각 미리 보기 (일어날 시각 − 잠 목표)
  const bed = (wake: string) => {
    const [h, m] = wake.split(':').map(Number);
    const min = (((h * 60 + m - Math.round(goal * 60)) % 1440) + 1440) % 1440;
    return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  };
  const save = (on: boolean) => {
    setSettings(on ? { sleepGoal: goal, bedRemind: { weekday: wd, weekend: we, before } } : { bedRemind: undefined });
    toast(on ? '잘 시간 알림을 켰어요' : '잘 시간 알림을 껐어요');
  };
  return (
    <section className="st-card">
      <div className="st-inline between">
        <h3 className="st-h">잘 시간 알림</h3>
        {br && <span className="st-pill">켜짐</span>}
      </div>
      <div className="st-inline wrap">
        <label className="st-cond-time">
          잠 목표
          <select className="st-input xs" value={goal} onChange={(e) => setGoal(Number(e.target.value))} aria-label="잠 목표">
            {[6, 6.5, 7, 7.5, 8, 8.5, 9].map((h) => (
              <option key={h} value={h}>
                {h}시간
              </option>
            ))}
          </select>
        </label>
        <label className="st-cond-time">
          평일 일어날 시각
          <input className="st-input sm" type="time" value={wd} onChange={(e) => e.target.value && setWd(e.target.value)} />
        </label>
        <label className="st-cond-time">
          주말 일어날 시각
          <input className="st-input sm" type="time" value={we} onChange={(e) => e.target.value && setWe(e.target.value)} />
        </label>
      </div>
      <div className="st-inline wrap">
        <span className="st-muted">알림</span>
        <div className="st-seg sm">
          {[0, 15, 30, 60].map((x) => (
            <button key={x} className={before === x ? 'on' : ''} onClick={() => setBefore(x)}>
              {x ? `${x}분 전` : '잘 시각에'}
            </button>
          ))}
        </div>
      </div>
      <p className="st-sub">
        일~목요일 밤 {bed(wd)} · 금 · 토요일 밤 {bed(we)}에 자면 돼요
      </p>
      <div className="st-row end">
        {br && (
          <button className="btn btn-sm" onClick={() => save(false)}>
            끄기
          </button>
        )}
        <button className="btn btn-sm btn-primary" onClick={() => save(true)}>
          {br ? '저장' : '켜기'}
        </button>
      </div>
      <small className="st-muted">로그인하고 이 기기 알림을 켜 둬야 와요.</small>
    </section>
  );
}
