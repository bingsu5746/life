// 집중 화면: 공부 타이머 · 모의고사 보기. 지금 시각은 보여 주지 않는다.
import { useEffect, useRef, useState } from 'react';
import { NOISE_NAME, playNoise, setNoiseVolume, stopNoise, type NoiseKind } from '../../lib/noise';
import { embedUrl, parseYoutube, type YtRef } from '../../lib/youtube';
import { examSoundUrl, listeningInfo, listeningSrc, loadSound, middleRange, saveSound, setListening } from '../../lib/soundStore';
import { addSession } from './actions';
import { alive } from './model';
import { encodeQ, hhmm, MOCK_SUBJECTS, mockMinutes, mockSection, mockView, QUESTION_COUNT, qSeconds, slowest, startPerQ, switchQ, type MockState } from './mockExam';
import { getStudy, setSettings, useStudy, useWords } from './store';
import { clock, minutesText, nextPhase, pause, resume, view, type TimerState } from './timer';
import { primeAudio } from './timerStore';
import { go, toast, useNow, useToday } from './ui';

/** 전체 화면 (iPad·PC. 아이폰 Safari 는 지원하지 않아 그냥 화면을 가득 채운다) + 화면 꺼짐 막기 */
function useImmersive() {
  useEffect(() => {
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
    try {
      if (!document.fullscreenElement) void (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.())?.catch?.(() => {});
    } catch {
      /* 지원 안 함 */
    }
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    void nav.wakeLock
      ?.request('screen')
      .then((l) => (lock = l))
      .catch(() => {});
    document.body.classList.add('focus-on');
    return () => {
      document.body.classList.remove('focus-on');
      void lock?.release().catch(() => {});
      try {
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      } catch {
        /* 무시 */
      }
    };
  }, []);
}

/** 손을 대면 잠깐 단추가 보이고, 4초 뒤 다시 숨는다 */
function useReveal(): [boolean, () => void] {
  const [shown, setShown] = useState(true);
  const t = useRef(0);
  const poke = () => {
    setShown(true);
    clearTimeout(t.current);
    t.current = window.setTimeout(() => setShown(false), 4000);
  };
  useEffect(() => {
    poke();
    return () => clearTimeout(t.current);
  }, []);
  return [shown, poke];
}

/** 공부 타이머 집중 화면 */
export function FocusTimer({ timer, update, onStop, onExit }: { timer: TimerState; update: (t: TimerState | null) => void; onStop: () => void; onExit: () => void }) {
  useImmersive();
  const d = useStudy();
  const today = useToday();
  const now = useNow(500);
  const pomo = timer.pomo ?? d.settings.pomo;
  const v = view(timer, now, pomo);
  const [shown, poke] = useReveal();
  const [noise, setNoise] = useState<NoiseKind | ''>('');
  const [vol, setVol] = useState(0.5);
  const [yt, setYt] = useState<YtRef | null>(null);
  const [ytOpen, setYtOpen] = useState(false);
  useEffect(() => () => stopNoise(), []);
  const studiedNow = timer.kind === 'watch' ? v.shownMs : timer.studiedMs + (timer.phase === 'work' ? Math.min(now - (timer.runningSince ?? now) + timer.elapsedMs, pomo.work * 60_000) : 0);
  const todayMin =
    alive(d.sessions)
      .filter((s) => s.date === today)
      .reduce((a, s) => a + s.minutes, 0) + Math.floor(studiedNow / 60_000);
  const paused = timer.runningSince === null;
  const r = 140;
  const c = 2 * Math.PI * r;
  return (
    <div className={`focus ${timer.phase !== 'work' && timer.kind === 'pomo' ? 'rest' : ''} ${shown ? 'show' : ''}`} onPointerDown={poke}>
      <div className="focus-top">
        <span>{timer.label}</span>
        <small>{timer.kind === 'watch' ? '스톱워치' : timer.phase === 'work' ? `${pomo.work}분 · ${timer.round}번째` : timer.phase === 'long' ? '긴 휴식' : '휴식'}</small>
      </div>
      <div className="focus-main">
        <svg viewBox="0 0 320 320" className="focus-ring" aria-hidden>
          <circle cx="160" cy="160" r={r} className="track" />
          <circle cx="160" cy="160" r={r} className="fill" strokeDasharray={c} strokeDashoffset={c * (1 - v.progress)} transform="rotate(-90 160 160)" />
        </svg>
        <div className="focus-time">
          <b className={paused ? 'paused' : ''}>{clock(v.shownMs)}</b>
          {v.finished ? (
            <small>{timer.phase === 'work' ? '공부 끝! 쉬어요' : '휴식 끝'}</small>
          ) : (
            <div className="focus-mini" onPointerDown={(e) => e.stopPropagation()}>
              <button aria-label={paused ? '이어서' : '멈춤'} onClick={() => (paused ? (primeAudio(), update(resume(timer, Date.now()))) : update(pause(timer, Date.now())))}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  {paused ? <path d="M8 5.5v13l10.5-6.5z" /> : <path d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z" />}
                </svg>
              </button>
              <button aria-label="끝내고 기록" onClick={onStop}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <rect x="6.5" y="6.5" width="11" height="11" rx="2" />
                </svg>
              </button>
              <button aria-label="집중 화면 닫기 (타이머는 계속)" onClick={onExit}>
                <svg viewBox="0 0 24 24" aria-hidden className="line">
                  {/* 축소(안쪽으로 모이는 화살표): 전체 화면에서 나가기 */}
                  <path d="M4 10h6V4M20 14h-6v6M4 4l6 6M20 20l-6-6" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>
      {yt && (
        <div className="fy-player" onPointerDown={(e) => e.stopPropagation()}>
          <iframe src={embedUrl(yt)} title="유튜브" allow="autoplay; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" />
          <button aria-label="유튜브 끄기" onClick={() => setYt(null)}>
            ✕
          </button>
        </div>
      )}
      {timer.kind === 'pomo' && timer.phase !== 'work' && <Stretch />}
      {timer.kind === 'pomo' && timer.phase !== 'work' && <BreakWords dark />}
      <div className="focus-bottom">
        <span>오늘 {minutesText(todayMin)}</span>
      </div>
      <div className="focus-ctl" onPointerDown={(e) => e.stopPropagation()}>
        <div className="focus-noise">
          {(Object.keys(NOISE_NAME) as NoiseKind[]).map((k) => (
            <button
              key={k}
              className={noise === k ? 'on' : ''}
              onClick={() => {
                if (noise === k) {
                  stopNoise();
                  setNoise('');
                } else {
                  playNoise(k, vol);
                  setNoise(k);
                }
              }}
            >
              {NOISE_NAME[k]}
            </button>
          ))}
          {noise && <input type="range" min={0} max={1} step={0.05} value={vol} onChange={(e) => (setVol(Number(e.target.value)), setNoiseVolume(Number(e.target.value)))} aria-label="소리 크기" />}
          <button className={yt || ytOpen ? 'on' : ''} onClick={() => setYtOpen(!ytOpen)}>
            유튜브
          </button>
          <MyAudio onStart={() => (stopNoise(), setNoise(''), setYt(null))} />
        </div>
        {ytOpen && <YtPicker onPick={(r) => (stopNoise(), setNoise(''), setYt(r), setYtOpen(false))} />}
        <div className="focus-btns">
          {timer.kind === 'pomo' && (v.finished || timer.phase !== 'work') && (
            <button className="primary" onClick={() => (primeAudio(), update(nextPhase(timer, Date.now(), pomo).state))}>
              {timer.phase === 'work' ? '휴식 시작' : '다음 공부'}
            </button>
          )}
          {v.finished && <button onClick={onStop}>끝내고 기록</button>}
        </div>
      </div>
    </div>
  );
}

/** 내 음원 파일: 이 기기에 넣어 두고 집중 화면에서 되풀이해 튼다 (파일은 서버로 보내지 않음) */
const MY_AUDIO = 'my-study.focus.audio';
function MyAudio({ onStart }: { onStart: () => void }) {
  const [list, setList] = useState<{ id: string; name: string }[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(MY_AUDIO) ?? '[]');
    } catch {
      return [];
    }
  });
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState('');
  const a = useRef<HTMLAudioElement | null>(null);
  const url = useRef('');
  const stop = () => {
    a.current?.pause();
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = '';
    setOn('');
  };
  useEffect(() => () => stop(), []);
  const keep = (l: { id: string; name: string }[]) => {
    setList(l);
    try {
      localStorage.setItem(MY_AUDIO, JSON.stringify(l));
    } catch {
      /* 무시 */
    }
  };
  async function play(id: string) {
    stop();
    const b = await loadSound(`focus:${id}`);
    if (!b) return toast('이 기기에서 파일을 찾지 못했어요');
    onStart();
    url.current = URL.createObjectURL(b);
    a.current = new Audio(url.current);
    a.current.loop = true;
    void a.current.play().then(() => setOn(id), () => toast('눌러서 다시 틀어 주세요'));
  }
  return (
    <>
      <button className={on || open ? 'on' : ''} onClick={() => (on ? stop() : setOpen(!open))}>
        {on ? '내 음원 끄기' : '내 음원'}
      </button>
      {open && !on && (
        <div className="fy-pick">
          <div className="focus-noise">
            {list.map((x) => (
              <span key={x.id} className="fy-saved">
                <button onClick={() => (setOpen(false), void play(x.id))}>{x.name}</button>
                <button aria-label={`${x.name} 지우기`} onClick={() => keep(list.filter((y) => y.id !== x.id))}>
                  ✕
                </button>
              </span>
            ))}
            <label className="fy-file">
              ＋ 파일 넣기
              <input
                type="file"
                accept={SOUND_ACCEPT}
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  const id = Math.random().toString(36).slice(2, 10);
                  const err = await keepSound(`focus:${id}`, f);
                  if (err) return toast(err);
                  keep([...list, { id, name: f.name.replace(/\.[^.]+$/, '').slice(0, 30) }].slice(-20));
                  setOpen(false);
                  void play(id);
                }}
              />
            </label>
          </div>
          <small>가지고 있는 음원 파일(mp3 등)을 이 기기에 넣어 두고 되풀이해 틀어요.</small>
        </div>
      )}
    </>
  );
}

/** 집중 화면 유튜브: 링크 넣기 · 넣어 둔 것 고르기 (영상 소리를 삽입 플레이어로 튼다) */
function YtPicker({ onPick }: { onPick: (r: YtRef) => void }) {
  const d = useStudy();
  const saved = d.settings.focusVideos ?? [];
  const [link, setLink] = useState('');
  const [name, setName] = useState('');
  const r = parseYoutube(link);
  return (
    <div className="fy-pick">
      {saved.length > 0 && (
        <div className="focus-noise">
          {saved.map((v) => (
            <span key={v.id} className="fy-saved">
              <button onClick={() => onPick(v)}>{v.name}</button>
              <button aria-label={`${v.name} 지우기`} onClick={() => setSettings({ focusVideos: saved.filter((x) => x.id !== v.id) })}>
                ✕
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="fy-add">
        <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="유튜브 링크 붙여 넣기" aria-label="유튜브 링크" />
        {r && <input value={name} onChange={(e) => setName(e.target.value)} placeholder="이름 (예: 비 오는 카페)" aria-label="이름" />}
        <button
          disabled={!r}
          onClick={() => {
            if (!r) return;
            if (!saved.some((x) => x.id === r.id)) setSettings({ focusVideos: [...saved, { ...r, name: name.trim().slice(0, 30) || (r.kind === 'list' ? '재생목록' : '유튜브') }].slice(-10) });
            setLink('');
            setName('');
            onPick(r);
          }}
        >
          {link && !r ? '링크를 못 읽었어요' : '넣고 틀기'}
        </button>
      </div>
      <small>영상은 유튜브 플레이어로 틀어요 (음원을 따로 내려받지 않아요). 화면을 끄면 멈출 수 있어요.</small>
    </div>
  );
}

/** 아날로그 시계 (시험장 시각) */
function AnalogClock({ min }: { min: number }) {
  const h = ((min / 60) % 12) * 30;
  const m = (min % 60) * 6;
  const s = ((min * 60) % 60) * 6;
  return (
    <svg viewBox="0 0 200 200" className="mk-clock" aria-hidden>
      <circle cx="100" cy="100" r="96" className="face" />
      {Array.from({ length: 60 }, (_, i) => (
        <line key={i} x1="100" y1={i % 5 ? 8 : 6} x2="100" y2={i % 5 ? 12 : 20} transform={`rotate(${i * 6} 100 100)`} className={i % 5 ? 'tick' : 'tick big'} />
      ))}
      {Array.from({ length: 12 }, (_, i) => {
        const a = ((i + 1) * 30 * Math.PI) / 180;
        return (
          <text key={i} x={100 + 70 * Math.sin(a)} y={100 - 70 * Math.cos(a) + 6} textAnchor="middle" className="num">
            {i + 1}
          </text>
        );
      })}
      <line x1="100" y1="100" x2="100" y2="50" transform={`rotate(${h} 100 100)`} className="hand h" />
      <line x1="100" y1="100" x2="100" y2="28" transform={`rotate(${m} 100 100)`} className="hand m" />
      <line x1="100" y1="112" x2="100" y2="22" transform={`rotate(${s} 100 100)`} className="hand s" />
      <circle cx="100" cy="100" r="4" className="pin" />
    </svg>
  );
}

const MOCK_KEY = 'my-study.mock';
export function loadMock(): MockState | null {
  try {
    return JSON.parse(localStorage.getItem(MOCK_KEY) ?? 'null');
  } catch {
    return null;
  }
}
function saveMock(s: MockState | null) {
  try {
    if (s) localStorage.setItem(MOCK_KEY, JSON.stringify(s));
    else localStorage.removeItem(MOCK_KEY);
  } catch {
    /* 무시 */
  }
}

/** 시험장 소리: 처음 · 마지막 10분(종소리 등)은 빼고 가운데만 되풀이 */
function loopMiddle(el: HTMLAudioElement) {
  el.ontimeupdate = () => {
    const [from, to] = middleRange(el.duration);
    if (to > from && (el.currentTime >= to || el.currentTime < from)) el.currentTime = from;
  };
  el.onended = () => {
    el.currentTime = middleRange(el.duration)[0];
    void el.play().catch(() => {});
  };
}
/** 가운데 구간의 아무 곳 (매번 같은 소리로 시작하지 않게) */
function seekMiddle(el: HTMLAudioElement) {
  const [from, to] = middleRange(el.duration);
  if (to > from) el.currentTime = from + Math.random() * (to - from) * 0.8;
}
/** 소리가 끊김 없이 나올 만큼 받아질 때까지 (실패 · 시간 초과면 false) */
function whenReady(el: HTMLAudioElement, ev: 'loadedmetadata' | 'canplay', ms = 20_000): Promise<boolean> {
  if (el.readyState >= (ev === 'canplay' ? 3 : 1)) return Promise.resolve(true);
  return new Promise((ok) => {
    const done = (v: boolean) => {
      clearTimeout(t);
      el.removeEventListener(ev, yes);
      el.removeEventListener('error', no);
      ok(v);
    };
    const yes = () => done(true);
    const no = () => done(false);
    const t = setTimeout(no, ms);
    el.addEventListener(ev, yes);
    el.addEventListener('error', no);
  });
}

/** 영어: 미리 받아 둔 시험장 소리 · 듣기를 시험 화면에 넘긴다 (같은 시작 시각일 때만 쓴다) */
let handoff: { startedAt: number; exam: HTMLAudioElement | null; listen: HTMLAudioElement | null } | null = null;

/** 소리가 실제로 흘러나오기 시작할 때까지 (실패 · 시간 초과면 false) */
function whenPlaying(el: HTMLAudioElement, ms = 45_000): Promise<boolean> {
  return new Promise((ok) => {
    const t0 = Date.now();
    const tick = () => {
      if (el.error) return ok(false);
      if (!el.paused && el.currentTime > 0.05 && el.readyState >= 3) return ok(true);
      if (Date.now() - t0 > ms) return ok(false);
      setTimeout(tick, 100);
    };
    tick();
  });
}

/** 미리 만들어 둔 소리 (모의고사 화면을 열 때 만든다). 누르는 순간 바로 틀 수 있게 */
type Pre = { exam: HTMLAudioElement | null; listen: HTMLAudioElement | null };
async function makePre(): Promise<Pre> {
  const [eu, lu] = await Promise.all([examSoundUrl().catch(() => null), listeningSrc().catch(() => null)]);
  const mk = (u: string | null) => {
    if (!u) return null;
    const a = new Audio(u);
    a.preload = 'auto';
    return a;
  };
  return { exam: mk(eu), listen: mk(lu) };
}
/**
 * 누른 순간(손가락 동작 안)에 소리 없이 튼다. 아이패드 · 아이폰은 누르기 전에는 음원을 받지 않고,
 * 누름 없이 틀면 막기 때문. 이렇게 틀어 두면 받기 시작하고, 나중에 소리를 켜도 막히지 않는다
 */
function primePlay(pre: Pre): Promise<boolean> {
  return Promise.all(
    [pre.exam, pre.listen].map((el) => {
      if (!el) return true;
      el.muted = true;
      return el.play().then(
        () => true,
        // 기기가 막은 것만 실패로 친다 (파일 · 링크 문제는 뒤에서 따로 본다)
        (e: unknown) => !(e instanceof DOMException && e.name === 'NotAllowedError'),
      );
    }),
  ).then((r) => r.every(Boolean));
}

/** 영어 영역 시작: 소리 없이 틀어 둔 시험장 소리 · 듣기가 둘 다 나오기 시작하면, 처음으로 돌려 소리를 켜고 시계를 함께 시작한다 */
function MockPrep({ base, pre, primed, onStart, onCancel }: { base: Omit<MockState, 'startedAt' | 'perQ'> & { perQ: boolean }; pre: Pre | null; primed: Promise<boolean> | null; onStart: (s: MockState) => void; onCancel: () => void }) {
  const [phase, setPhase] = useState<'loading' | 'tap' | 'nolisten'>('loading');
  const els = useRef<Pre>(pre ?? { exam: null, listen: null });
  const run = useRef(0);
  const go = async (p: Promise<boolean> | null) => {
    const my = ++run.current;
    setPhase('loading');
    if (!p) {
      // 미리 못 만들었으면 지금 만든다 (이때는 기기가 막으면 「시작」을 한 번 더 눌러야 함)
      if (!els.current.exam && !els.current.listen) els.current = await makePre();
      p = primePlay(els.current);
    }
    if (!(await p)) {
      if (my === run.current) setPhase('tap');
      return;
    }
    if (my !== run.current) return;
    const { exam, listen } = els.current;
    const [okExam, okListen] = await Promise.all([exam ? whenPlaying(exam) : true, listen ? whenPlaying(listen) : true]);
    if (my !== run.current) return;
    if (listen && !okListen) {
      listen.pause();
      setPhase('nolisten');
      return;
    }
    if (exam && !okExam) {
      exam.pause();
      els.current.exam = null;
    }
    // 둘 다 나오기 시작: 듣기는 처음으로, 시험장 소리는 가운데 아무 곳으로 옮기고 소리를 켠다
    if (listen) listen.currentTime = 0;
    if (els.current.exam) {
      seekMiddle(els.current.exam);
      loopMiddle(els.current.exam);
    }
    for (const el of [els.current.exam, listen]) if (el) el.muted = false;
    const startedAt = Date.now();
    handoff = { startedAt, exam: els.current.exam, listen };
    onStart({ ...base, startedAt, perQ: base.perQ ? startPerQ(startedAt) : undefined });
  };
  useEffect(() => {
    void go(primed);
    return () => {
      run.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const cancel = () => {
    run.current++;
    els.current.exam?.pause();
    els.current.listen?.pause();
    onCancel();
  };
  return (
    <div className="st-page narrow mk-prep">
      <p>{phase === 'loading' ? (els.current.listen ? '영어 듣기를 받는 중…' : '준비하는 중…') : phase === 'tap' ? '눌러서 시작해 주세요' : '영어 듣기를 불러오지 못했어요'}</p>
      <div className="st-inline">
        {phase === 'tap' && (
          <button
            className="btn btn-primary"
            onClick={() => void go(primePlay(els.current))}
          >
            시작
          </button>
        )}
        {phase === 'nolisten' && (
          <button
            className="btn btn-primary"
            onClick={() => {
              els.current.listen = null;
              void go(primePlay(els.current));
            }}
          >
            듣기 없이 시작
          </button>
        )}
        <button className="btn" onClick={cancel}>
          취소
        </button>
      </div>
    </div>
  );
}

/** 모의고사 보기: 과목 고르기 → 시험 화면 */
export function MockExamPage() {
  const [state, setState] = useState<MockState | null>(loadMock);
  const [prep, setPrep] = useState<{ base: Omit<MockState, 'startedAt' | 'perQ'> & { perQ: boolean }; pre: Pre | null; primed: Promise<boolean> | null } | null>(null);
  // 영어 시험장 소리 · 듣기는 이 화면을 열 때 미리 만들어 둔다 (파일 · 링크를 바꾸면 다시)
  const pre = useRef<Pre | null>(null);
  const [soundVer, setSoundVer] = useState(0);
  const choosing = !state && !prep;
  useEffect(() => {
    let gone = false;
    pre.current = null;
    // 과목 고르는 화면일 때만 (시험을 마치고 돌아오면 다시 만든다: 한 번 쓴 듣기는 빠졌으니)
    if (!choosing) return;
    void makePre().then((x) => {
      if (!gone) pre.current = x;
    });
    return () => {
      gone = true;
    };
  }, [soundVer, choosing]);
  const [title, setTitle] = useState('과학탐구');
  // 문항별 시간 재기 (켜 두면 시험 화면에 번호판이 나온다)
  const [perQOn, setPerQOn] = useState(() => {
    try {
      return localStorage.getItem('my-study.mock.perq') === '1';
    } catch {
      return false;
    }
  });
  const togglePerQ = (on: boolean) => {
    setPerQOn(on);
    try {
      localStorage.setItem('my-study.mock.perq', on ? '1' : '0');
    } catch {
      /* 무시 */
    }
  };
  const set = (s: MockState | null) => (setState(s), saveMock(s));
  if (prep && !state)
    return (
      <MockPrep
        base={prep.base}
        pre={prep.pre}
        primed={prep.primed}
        onStart={(s) => {
          setPrep(null);
          set(s);
        }}
        onCancel={() => setPrep(null)}
      />
    );
  if (state)
    return (
      <MockScreen
        state={state}
        onUpdate={set}
        onRestart={() => set({ ...state, startedAt: Date.now(), finishedAt: undefined, perQ: state.perQ ? startPerQ(Date.now()) : undefined })}
        onFinish={() => set({ ...state, finishedAt: Date.now() })}
        onQuit={() => set(null)}
      />
    );
  return (
    <div className="st-page narrow">
      <div className="st-page-head">
        <button className="st-back" onClick={() => go('/time')} aria-label="공부 기록">
          ‹
        </button>
        <h2>모의고사 보기</h2>
      </div>
      <div className="st-seg sm">
        {['과학탐구', '사회탐구'].map((t) => (
          <button key={t} className={title === t ? 'on' : ''} onClick={() => setTitle(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="mk-list">
        {MOCK_SUBJECTS.map((s) => (
          <button
            key={s.key}
            className="mk-item"
            onClick={() =>
              // 영어: 시험장 소리 · 듣기를 다 받은 뒤 소리와 시계를 한꺼번에 시작
              s.key === 'english' ? setPrep({ base: { key: s.key, perQ: perQOn }, pre: pre.current, primed: pre.current ? primePlay(pre.current) : null }) : set({ key: s.key, title: s.key.startsWith('inquiry') ? title : undefined, startedAt: Date.now(), perQ: perQOn ? startPerQ(Date.now()) : undefined })
            }
          >
            <b>{s.key.startsWith('inquiry') ? s.name.replace('탐구', title) : s.name}</b>
            <small>
              {hhmm(s.parts[0].from)} ~ {hhmm(s.parts[s.parts.length - 1].to)} · {s.parts[s.parts.length - 1].to - s.parts[0].from}분
            </small>
          </button>
        ))}
      </div>
      <label className="st-toggle">
        <input type="checkbox" checked={perQOn} onChange={(e) => togglePerQ(e.target.checked)} /> 문항별 시간 재기 (문제를 옮길 때마다 번호를 눌러요. 끝나면 오래 걸린 번호를 보여 줘요)
      </label>
      <ExamSoundPicker onChange={() => setSoundVer((v) => v + 1)} />
      <ListeningPicker onChange={() => setSoundVer((v) => v + 1)} />
    </div>
  );
}

/** 영어 듣기: 파일이나 링크를 넣어 두면 다음 영어 영역을 시작할 때 한 번 틀고, 다 들으면 지운다 */
function ListeningPicker({ onChange }: { onChange: () => void }) {
  const [info, setInfo] = useState(listeningInfo);
  const [link, setLink] = useState('');
  const put = async (v: Parameters<typeof setListening>[0]) => {
    try {
      await setListening(v);
      setInfo(listeningInfo());
      onChange();
      setLink('');
    } catch {
      toast('영어 듣기를 넣지 못했어요');
    }
  };
  if (info)
    return (
      <div className="mk-listen">
        <small className="st-muted">영어 듣기: {info.name} (다음 영어 영역에서 한 번)</small>
        <button className="st-link" onClick={() => void put(null)}>
          빼기
        </button>
      </div>
    );
  return (
    <div className="mk-listen">
      <label className="st-link mk-sound">
        영어 듣기 파일 넣기
        <input
          type="file"
          accept={SOUND_ACCEPT}
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            const url = URL.createObjectURL(f);
            const ok = await whenReady(new Audio(url), 'loadedmetadata', 15_000);
            URL.revokeObjectURL(url);
            if (!ok) return toast(`이 기기에서 틀 수 없는 파일이에요 (${f.name})`);
            void put({ file: f });
          }}
        />
      </label>
      <form
        className="st-inline"
        onSubmit={(e) => {
          e.preventDefault();
          const u = link.trim();
          if (!/^https?:\/\/\S+$/i.test(u)) return toast('링크를 확인해 주세요');
          void put({ url: u });
        }}
      >
        <input className="st-input sm" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="또는 듣기 링크 (mp3)" aria-label="영어 듣기 링크" />
        {link.trim() && <button className="btn btn-sm">넣기</button>}
      </form>
    </div>
  );
}

/** 문항 번호 이름 (탐구 2과목은 21번부터 제2선택 1번) */
const qName = (key: string, q: number) => (key === 'inquiry2' && q > 20 ? `②${q - 20}` : String(q));
const secText = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${s}초`);

function ExamSoundPicker({ onChange }: { onChange: () => void }) {
  const [has, setHas] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void examSoundUrl().then((u) => setHas(!!u));
  }, []);
  return (
    <label className="st-link mk-sound">
      {busy ? '넣는 중…' : has ? '시험장 소리 바꾸기' : '시험장 소리 파일 넣기'}
      <input
        type="file"
        accept={SOUND_ACCEPT}
        hidden
        disabled={busy}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          setBusy(true);
          const err = await keepSound('exam', f);
          setBusy(false);
          if (err) return toast(err);
          setHas(true);
          onChange();
          toast('시험장 소리를 이 기기에 넣었어요');
        }}
      />
    </label>
  );
}

/**
 * 소리 파일 고르기: 종류를 막지 않는다. 아이패드 · 아이폰은 accept 를 걸면 mp3 도 흐리게 나와 못 고를 때가 있어서,
 * 아무 파일이나 고르게 하고 틀 수 있는지는 고른 뒤에 본다 (keepSound · whenReady)
 */
const SOUND_ACCEPT = undefined;

/** 이 기기에서 틀 수 있는지 보고 저장. 안 되면 까닭을 돌려준다 */
async function keepSound(key: string, f: File): Promise<string | null> {
  const mb = Math.round(f.size / 1_048_576);
  const url = URL.createObjectURL(f);
  try {
    const ok = await whenReady(new Audio(url), 'loadedmetadata', 15_000);
    if (!ok) return `이 기기에서 틀 수 없는 파일이에요 (${f.name})`;
  } finally {
    URL.revokeObjectURL(url);
  }
  try {
    // 큰 파일은 저장 공간을 오래 쓰도록 부탁해 둔다 (브라우저가 정리할 때 지우지 않게)
    await navigator.storage?.persist?.().catch(() => false);
    const est = await navigator.storage?.estimate?.().catch(() => undefined);
    if (est?.quota && est.usage !== undefined && est.quota - est.usage < f.size) return `저장 공간이 모자라요 (파일 ${mb}MB, 남은 공간 ${Math.round((est.quota - est.usage) / 1_048_576)}MB)`;
    await saveSound(key, f);
    return null;
  } catch (e) {
    return `파일(${mb}MB)을 저장하지 못했어요${e instanceof Error && e.message ? `: ${e.message}` : ''}`;
  }
}

function MockScreen({ state, onUpdate, onRestart, onFinish, onQuit }: { state: MockState; onUpdate: (s: MockState) => void; onRestart: () => void; onFinish: () => void; onQuit: () => void }) {
  useImmersive();
  const now = useNow(250);
  const v = mockView(state, now);
  const [shown, poke] = useReveal();
  const [vol, setVol] = useState(0.6);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    let url: string | null = null;
    let a: HTMLAudioElement | null = null;
    let gone = false;
    // 영어: 준비 화면에서 이미 틀어 둔 소리를 그대로 쓴다
    const h = handoff?.startedAt === state.startedAt ? handoff.exam : null;
    if (h) {
      h.volume = vol;
      audio.current = h;
      if (h.paused) void h.play().catch(() => {});
      return () => h.pause();
    }
    void examSoundUrl().then((u) => {
      // 받는 사이 화면을 나갔으면 틀지 않는다 (안 그러면 소리가 계속 남음)
      if (!u || gone) {
        if (u?.startsWith('blob:')) URL.revokeObjectURL(u);
        return;
      }
      url = u;
      a = new Audio(u);
      const el = a;
      el.onloadedmetadata = () => seekMiddle(el);
      loopMiddle(el);
      a.volume = vol;
      audio.current = a;
      void a.play().catch(() => {});
    });
    return () => {
      gone = true;
      a?.pause();
      if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.startedAt]);
  // 영어 듣기: 영어 영역이면 시작과 함께 한 번 튼다 (막히면 「듣기 틀기」 단추)
  const listen = useRef<HTMLAudioElement | null>(null);
  const [listenState, setListenState] = useState<'none' | 'playing' | 'blocked' | 'ended' | 'paused'>('none');
  useEffect(() => {
    if (state.key !== 'english') return;
    const onEnd = () => {
      setListenState('ended');
      void setListening(null);
    };
    // 준비 화면에서 시계와 함께 튼 듣기: 다시 연 화면이면 지난 시간만큼 넘긴다
    const h = handoff?.startedAt === state.startedAt ? handoff.listen : null;
    if (h) {
      listen.current = h;
      h.onended = onEnd;
      const off = (Date.now() - state.startedAt) / 1000;
      if (h.ended || off >= h.duration) setListenState('ended');
      else {
        if (Math.abs(h.currentTime - off) > 1.5) h.currentTime = off;
        if (h.paused)
          void h.play().then(
            () => setListenState('playing'),
            () => setListenState('blocked'),
          );
        else setListenState('playing');
      }
      return () => {
        h.pause();
        listen.current = null;
        setListenState('none');
      };
    }
    let url: string | null = null;
    let a: HTMLAudioElement | null = null;
    let gone = false;
    void listeningSrc()
      .then((src) => {
        if (!src || gone) {
          if (src?.startsWith('blob:')) URL.revokeObjectURL(src);
          return;
        }
        url = src;
        a = new Audio(src);
        listen.current = a;
        // 한 번 들으면 끝: 다 들으면 지운다
        a.onended = onEnd;
        a.onerror = () => setListenState('blocked');
        // 시험을 시작한 지 시간이 지났으면(다시 연 화면) 그만큼 넘겨서
        const off = (Date.now() - state.startedAt) / 1000;
        a.onloadedmetadata = () => {
          if (a && off > 2) {
            if (off >= a.duration) return setListenState('ended');
            a.currentTime = off;
          }
        };
        void a.play().then(
          () => setListenState('playing'),
          () => setListenState('blocked'),
        );
      })
      .catch(() => {});
    return () => {
      gone = true;
      a?.pause();
      if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
      listen.current = null;
      setListenState('none');
    };
  }, [state.key, state.startedAt]);
  // 듣기 동안은 시험장 소리를 줄인다
  useEffect(() => {
    if (audio.current) audio.current.volume = listenState === 'playing' ? Math.min(vol, 0.15) : vol;
  }, [listenState, vol]);
  useEffect(() => {
    if (v?.done) {
      audio.current?.pause();
      // 듣기를 틀었던 영어 시험이 끝나면 듣기 파일 · 링크는 지운다 (한 번만)
      if (listen.current) void setListening(null);
      listen.current?.pause();
    }
  }, [v?.done]);
  if (!v) return null;
  const pq = state.perQ;
  const nQ = QUESTION_COUNT[state.key] ?? 20;
  const qEnd = state.finishedAt ?? Math.min(now, state.startedAt + mockMinutes(state) * 60_000);
  const qSec = pq ? qSeconds(pq, qEnd) : null;
  const goQ = (q: number) => pq && !v.done && onUpdate({ ...state, perQ: switchQ(pq, Math.max(1, Math.min(nQ, q)), Date.now()) });
  const s = v.subject;
  const name = state.title ? s.name.replace('탐구', state.title) : s.name;
  // 실제로 푼 시간 (시간 전에 다 풀었으면 그때까지)
  const total = mockMinutes(state);
  const full = s.parts[s.parts.length - 1].to - s.parts[0].from;
  return (
    <div className={`focus mock ${pq && !v.done ? 'perq' : ''} ${shown ? 'show' : ''}`} onPointerDown={poke}>
      <div className="focus-top">
        <span>{v.part.label.replace('탐구 영역', state.title ? `${state.title} 영역` : '탐구 영역')}</span>
        <small>
          {hhmm(s.parts[0].from)} ~ {hhmm(s.parts[s.parts.length - 1].to)}
        </small>
      </div>
      <div className="focus-main">
        <AnalogClock min={v.clockMin} />
      </div>
      {pq && !v.done && (
        <div className="mk-q" onPointerDown={(e) => e.stopPropagation()}>
          <div className="mk-q-now">
            <button onClick={() => goQ(pq.cur - 1)} aria-label="앞 문제" disabled={pq.cur <= 1}>
              ‹
            </button>
            <span>
              <b>{qName(state.key, pq.cur)}번</b>
              <small>{secText(qSec?.[pq.cur] ?? 0)}</small>
            </span>
            <button className="next" onClick={() => goQ(pq.cur + 1)} aria-label="다음 문제" disabled={pq.cur >= nQ}>
              다음 ›
            </button>
          </div>
          <div className="mk-q-grid" role="group" aria-label="문제 번호">
            {Array.from({ length: nQ }, (_, i) => i + 1).map((q) => (
              <button key={q} className={`${q === pq.cur ? 'on' : ''} ${qSec?.[q] ? 'seen' : ''}`} onClick={() => goQ(q)} aria-pressed={q === pq.cur}>
                {qName(state.key, q)}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="focus-bottom">
        {v.done && <span>{state.finishedAt ? `다 풀었어요 · ${total}분 걸림 (${full}분 중 ${full - total}분 남김)` : '시험 끝'}</span>}
        {v.done && qSec && Object.keys(qSec).length > 0 && (
          <span className="mk-slow">
            오래 걸린 번호: {slowest(qSec).map((x) => `${qName(state.key, x.q)}번 ${secText(x.sec)}`).join(' · ')}
          </span>
        )}
      </div>
      <div className="focus-ctl" onPointerDown={(e) => e.stopPropagation()}>
        {!v.done && listenState !== 'none' && (
          <div className="focus-noise">
            <span>영어 듣기 {listenState === 'playing' ? '나오는 중' : listenState === 'ended' ? '끝' : listenState === 'blocked' ? '(눌러서 틀기)' : '멈춤'}</span>
            {listenState !== 'ended' && (
              <button
                onClick={() => {
                  const a = listen.current;
                  if (!a) return;
                  if (listenState === 'playing') {
                    a.pause();
                    setListenState('paused');
                  } else
                    void a.play().then(
                      () => setListenState('playing'),
                      () => setListenState('blocked'),
                    );
                }}
              >
                {listenState === 'playing' ? '멈춤' : '듣기 틀기'}
              </button>
            )}
          </div>
        )}
        {!v.done && (
          <div className="focus-noise">
            <span>시험장 소리</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={vol}
              onChange={(e) => {
                setVol(Number(e.target.value));
                if (audio.current) audio.current.volume = Number(e.target.value);
              }}
              aria-label="시험장 소리 크기"
            />
          </div>
        )}
        <div className="focus-btns">
          {v.done && !saved && (
            <button
              className="primary"
              onClick={() => {
                const sub = alive(getStudy().subjects).find((x) => x.name.includes(name.replace(/ \d과목|영역/g, '').slice(0, 2)));
                const end = state.finishedAt ?? Date.now();
                addSession({ subjectId: sub?.id, start: end - total * 60_000, end, minutes: total, date: new Date(end + 9 * 3_600_000).toISOString().slice(0, 10), kind: 'manual' });
                setSaved(true);
                toast(`${name} ${total}분을 공부 기록에 넣었어요`);
              }}
            >
              공부 기록에 넣기
            </button>
          )}
          {v.done && (
            <button
              className={saved ? 'primary' : ''}
              onClick={() => {
                onQuit();
                // 풀이 기록: 영역 · 걸린 시간을 채워서 (점수 · 등급 · 틀린 번호는 거기서)
                go(`/review/papers-new?section=${encodeURIComponent(mockSection(state))}&min=${total}&rec=${saved ? 0 : 1}${qSec && Object.keys(qSec).length ? `&qt=${encodeQ(qSec)}` : ''}`);
              }}
            >
              점수 · 틀린 번호 넣기
            </button>
          )}
          {v.done && (
            <button
              onClick={() => {
                onQuit();
                go(`/exams/grades/self-${state.key}`);
              }}
            >
              성적표에 넣기
            </button>
          )}
          {!v.done && (
            <button className="primary" onClick={() => window.confirm('다 풀었나요? 지금까지 걸린 시간을 기록해요') && onFinish()}>
              다 풀었어요
            </button>
          )}
          <button onClick={() => window.confirm('처음부터 다시 볼까요?') && onRestart()}>처음부터</button>
          <button onClick={() => (v.done || window.confirm('시험을 그만둘까요? 기록은 남지 않아요')) && onQuit()}>{v.done ? '닫기' : '그만두기'}</button>
        </div>
      </div>
    </div>
  );
}

/** 쉬는 시간 단어 퀴즈: 내 단어장에서 몇 개 뽑아 뜻 맞혀 보기 (누르면 뜻) */
export function BreakWords({ dark }: { dark?: boolean }) {
  const d = useStudy();
  const words = useWords();
  const [seed, setSeed] = useState(() => Math.random());
  const [open, setOpen] = useState<Set<string>>(new Set());
  const pool = alive(words).filter((w) => d.wordLists[w.listId] && !d.wordLists[w.listId].deleted && w.term && w.meaning);
  if (pool.length < 3) return null;
  // 틀린 적 있는 단어를 먼저, 그다음은 섞어서
  const pick = pool
    .map((w, i) => {
      const r = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453;
      return { w, k: (w.wrong ? 0 : 1) + (r - Math.floor(r)) };
    })
    .sort((a, b) => a.k - b.k)
    .slice(0, 4)
    .map((x) => x.w);
  return (
    <div className={`bw ${dark ? 'dark' : ''}`} onPointerDown={(e) => e.stopPropagation()}>
      {pick.map((w) => (
        <button key={w.id} className={`bw-card ${open.has(w.id) ? 'on' : ''}`} onClick={() => setOpen(new Set(open).add(w.id))}>
          <b>{w.term}</b>
          <span>{open.has(w.id) ? w.meaning : '뜻 보기'}</span>
        </button>
      ))}
      <button
        className="bw-more"
        onClick={() => {
          setSeed(Math.random());
          setOpen(new Set());
        }}
      >
        다른 단어
      </button>
    </div>
  );
}

/** 쉬는 시간 스트레칭: 30초짜리 하나씩 (쉬는 시간마다 바뀜). 아프면 멈추기 */
const STRETCHES: [string, string][] = [
  ['목 옆으로 늘이기', '오른손으로 머리를 오른쪽으로 살짝 당겨 15초, 반대도 15초'],
  ['어깨 으쓱', '어깨를 귀까지 올렸다가 툭 내리기 10번'],
  ['어깨 뒤로 돌리기', '어깨를 크게 뒤로 10번 돌리기'],
  ['가슴 펴기', '두 손을 등 뒤로 깍지 끼고 가슴을 펴서 15초'],
  ['손목 풀기', '팔을 앞으로 뻗고 손가락을 몸 쪽으로 당겨 10초씩, 양손'],
  ['고개 숙이기', '턱을 가슴 쪽으로 당겨 목 뒤를 늘이며 15초'],
  ['옆구리 늘이기', '두 팔을 위로 뻗고 왼쪽 · 오른쪽으로 10초씩 기울이기'],
  ['일어나서 걷기', '자리에서 일어나 30초 걷고 물 한 모금'],
  ['눈 쉬기', '창밖 먼 곳을 20초 보기 (가까운 화면에서 눈 쉬기)'],
  ['허리 비틀기', '앉아서 몸통을 왼쪽 · 오른쪽으로 천천히 15초씩 돌리기'],
];
function Stretch() {
  const [i, setI] = useState(() => Math.floor(Date.now() / 600_000) % STRETCHES.length);
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left === null || left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const [name, how] = STRETCHES[i];
  return (
    <div className="fs-stretch" onPointerDown={(e) => e.stopPropagation()}>
      <small>쉬는 시간 스트레칭</small>
      <b>🤸 {name}</b>
      <span>{how}</span>
      <div className="fs-stretch-btns">
        <button onClick={() => setLeft(30)}>{left === null ? '30초 시작' : left > 0 ? `${left}초` : '끝! 잘했어요'}</button>
        <button onClick={() => (setI((i + 1) % STRETCHES.length), setLeft(null))}>다른 것</button>
      </div>
      <small className="fs-stretch-note">아프면 바로 멈춰요.</small>
    </div>
  );
}
