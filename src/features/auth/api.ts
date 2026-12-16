// 로그인 서버(worker/accounts.ts)와 이야기하는 부분.
// 로그인 토큰은 서버가 HttpOnly 쿠키로만 주고 받는다 (이 페이지의 자바스크립트는 토큰을 볼 수 없음).
// 이 기기에는 「로그인했는지」 표시와 계정 id(자료 주인 확인용)만 남긴다.

export interface Account {
  id: string;
  username: string;
  nickname: string;
}

const FLAG_KEY = 'my-study.logged-in.v2';
/** 마지막으로 확인한 계정 (인터넷이 안 될 때도 로그인한 채로 보이게). 토큰이 아니라 이름만 */
const ACCOUNT_KEY = 'my-study.logged-in.account';

function readFlag(): string | null {
  try {
    return localStorage.getItem(FLAG_KEY);
  } catch {
    return null;
  }
}
/** 로그인했다고 기억하고 있는지 (진짜 확인은 서버의 /api/me) */
export const isLoggedIn = () => !!readFlag();
export const loggedInUserId = () => readFlag();

/** 이 기기에 기억한 계정 (로그인 표시와 같은 계정일 때만) */
export function cachedAccount(): Account | null {
  try {
    const a = JSON.parse(localStorage.getItem(ACCOUNT_KEY) ?? 'null') as Account | null;
    return a && typeof a.id === 'string' && a.id === readFlag() ? a : null;
  } catch {
    return null;
  }
}

function setFlag(user: Account | null) {
  try {
    if (user) {
      localStorage.setItem(FLAG_KEY, user.id);
      localStorage.setItem(ACCOUNT_KEY, JSON.stringify({ id: user.id, username: user.username, nickname: user.nickname }));
    } else {
      localStorage.removeItem(FLAG_KEY);
      localStorage.removeItem(ACCOUNT_KEY);
    }
  } catch {
    // 저장할 수 없는 환경
  }
  window.dispatchEvent(new Event('my-study-auth'));
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** ms: 이 시간 안에 답이 없으면 그만 (화면이 「받는 중」에 멈추지 않게) */
async function call<T>(path: string, method = 'GET', body?: unknown, ms?: number): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, { method, credentials: 'same-origin', headers: body === undefined ? {} : { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal: ms ? AbortSignal.timeout(ms) : undefined });
  } catch (e) {
    if (e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError')) throw new ApiError('서버가 오래 답하지 않아요. 잠시 뒤 다시 해 주세요.', 0);
    throw new ApiError('서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.', 0);
  }
  let data: { error?: string } & T;
  try {
    data = await res.json();
  } catch {
    throw new ApiError('서버에 연결할 수 없어요.', res.status);
  }
  if (!res.ok) {
    // 로그인이 풀림 (비밀번호가 틀린 것은 401 이 아니라 403 으로 온다: 로그인 화면 빼고)
    if (res.status === 401 && path !== 'auth/login' && readFlag()) setFlag(null);
    throw new ApiError(data.error ?? '오류가 났어요.', res.status);
  }
  return data;
}

export async function signup(username: string, password: string, nickname: string) {
  const r = await call<{ user: Account }>('auth/signup', 'POST', { username, password, nickname });
  setFlag(r.user);
  return r.user;
}
export async function login(username: string, password: string) {
  const r = await call<{ user: Account }>('auth/login', 'POST', { username, password });
  setFlag(r.user);
  return r.user;
}
/**
 * 로그아웃. 이 기기만이면 서버에 못 알려도(인터넷 끊김) 이 기기에서는 로그아웃하고 오류를 던진다.
 * 모든 기기에서면 서버가 받아야 의미가 있으므로, 실패하면 로그인한 채로 두고 오류를 던진다 (다시 할 수 있게).
 */
export async function logout(everywhere = false) {
  if (everywhere) {
    await call('auth/logout-all', 'POST', {});
    setFlag(null);
    return;
  }
  try {
    await call('auth/logout', 'POST', {});
  } finally {
    setFlag(null);
  }
}
export async function me() {
  try {
    const user = (await call<{ user: Account }>('me')).user;
    const c = cachedAccount();
    if (!c || c.id !== user.id || c.nickname !== user.nickname || c.username !== user.username) setFlag(user);
    return user;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) setFlag(null);
    throw e;
  }
}
export const changeNickname = (nickname: string) =>
  call<{ user: Account }>('me/nickname', 'PUT', { nickname }).then((r) => {
    setFlag(r.user);
    return r.user;
  });
export const changePassword = (current: string, password: string) => call('me/password', 'PUT', { current, password });
export async function deleteAccount(password: string) {
  await call('me', 'DELETE', { password });
  setFlag(null);
}

// ===== 기기끼리 맞추는 묶음 자료 (gzip 으로 줄여 base64 글자로 보낸다) =====
async function gzipB64(text: string): Promise<string> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}
async function gunzipB64(b64: string): Promise<string> {
  const bin = atob(b64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}
export type StoreName = 'study' | 'words';
/** since 뒤로 바뀐 게 없으면 unchanged */
export async function getStore<T>(name: StoreName, since = 0): Promise<{ unchanged: true; updatedAt: number } | { unchanged?: false; value: T | null; updatedAt: number }> {
  const r = await call<{ data?: string | null; unchanged?: boolean; updatedAt?: number }>(`store/${name}${since ? `?since=${since}` : ''}`);
  if (r.unchanged) return { unchanged: true, updatedAt: r.updatedAt ?? since };
  return { value: r.data ? (JSON.parse(await gunzipB64(r.data)) as T) : null, updatedAt: r.updatedAt ?? 0 };
}
/** base(기기가 아는 서버 판)를 주면, 그 사이 다른 기기가 올렸을 때 conflict */
export async function putStore(name: StoreName, value: unknown, base?: number): Promise<{ ok: true; updatedAt: number } | { conflict: true }> {
  try {
    const r = await call<{ updatedAt?: number }>('store/' + name, 'PUT', { data: await gzipB64(JSON.stringify(value)), ...(base === undefined ? {} : { base }) });
    return { ok: true, updatedAt: r.updatedAt ?? 0 };
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) return { conflict: true };
    throw e;
  }
}

// ===== 오답 노트 사진 =====
export const putStudyPhoto = (id: string, data: string) => call('study-photo/' + id, 'PUT', { data });
export const getStudyPhoto = (id: string) => call<{ data: string }>('study-photo/' + id).then((r) => r.data);
export const deleteStudyPhoto = (id: string) => call('study-photo/' + id, 'DELETE');
export const putStudyVideo = (id: string, data: string) => call('study-video/' + id, 'PUT', { data }, 60_000);
export const getStudyVideo = (id: string) => call<{ data: string }>('study-video/' + id, 'GET', undefined, 60_000).then((r) => r.data);
export const deleteStudyVideo = (id: string) => call('study-video/' + id, 'DELETE');

/** 한국어 ↔ 영어 번역 (로그인한 사람만, worker/translate.ts) */
export interface TranslateResult {
  text: string;
  to: 'ko' | 'en';
  mode: 'text' | 'both' | 'dict';
  /** 직역 (의역·직역을 함께 고를 때) */
  literal?: string;
  /** 낱말 뜻 (품사별) */
  senses?: { pos: string; text: string }[];
  examples?: { a: string; b: string }[];
}
/** literal: 의역과 직역을 함께. 아니면 짧은 말은 사전처럼, 긴 글은 자연스럽게 */
export async function translate(text: string, to: 'ko' | 'en', literal = false) {
  return call<TranslateResult>('translate', 'POST', { text, to, mode: literal ? 'both' : undefined });
}

/** 영어 낱말들의 뜻 (로그인한 사람만, 한 번에 60개까지) */
export async function wordMeanings(words: string[]) {
  return call<{ words: string[]; meanings: string[] }>('translate', 'POST', { words });
}

// ===== 알림 (웹 푸시) =====
export async function notifyInfo() {
  return call<{ publicKey: string; times: string[]; devices: number }>('notify');
}
export async function notifyOn(subscription: PushSubscriptionJSON, times: string[], tzOffset: number) {
  return call<{ ok: true }>('notify', 'PUT', { subscription, times, tzOffset });
}
export async function notifyOff(endpoint?: string) {
  return call<{ ok: true }>('notify', 'DELETE', { endpoint });
}
export async function notifyDigest(entries: { date: string; slot: number; title: string; body: string; url?: string }[]) {
  return call<{ ok: true }>('notify/digest', 'PUT', { entries });
}
export async function notifyRemind(items: { at: number; title: string; body: string; url?: string }[]) {
  return call<{ ok: true; n: number }>('notify/remind', 'PUT', { items });
}
export async function notifyTest() {
  return call<{ ok: true; sent: number }>('notify/test', 'POST', {});
}

/** 영어 낱말 예문 (로그인한 사람만, 한 번에 30개까지). 단어 순서대로, 못 만든 것은 null */
export async function wordExamples(items: { term: string; meaning: string }[]) {
  return call<{ examples: ({ s: string; ko: string } | null)[] }>('translate', 'POST', { examples: items });
}

export interface KobisInfo {
  today: string;
  boxOffice?: { rank: number; title: string; open?: string; audience?: number; code?: string }[];
  upcoming?: { code: string; title: string; titleEn?: string; open: string; genre?: string; nation?: string; director?: string }[];
  errors: string[];
}
/** 영화진흥위원회(KOBIS) 어제 박스오피스 · 개봉 예정 (서버가 6시간 저장해 둠) */
export async function kobisInfo() {
  return call<KobisInfo>('movies/kobis');
}

export interface CatalogState {
  year: number;
  page: number;
  done: boolean;
  count: number;
}
export interface CatalogFilm {
  code: string;
  title: string;
  open: string;
  genre: string | null;
  nation: string | null;
  director: string | null;
  type?: string | null;
}
export interface CatalogQuery {
  q?: string;
  genre?: string;
  nation?: string;
  from?: number;
  to?: number;
  type?: '' | '장편' | '단편';
  adult?: boolean;
  offset?: number;
  facets?: boolean;
}
/** 서버에 쌓아 둔 영화 목록(1990년~)에서 제목·감독으로 찾고 장르·나라·연도·유형으로 거르기 */
/** quick: 같은 찾기는 1분 동안 다시 묻지 않는다 (치는 대로 찾기에서 지웠다 다시 칠 때 바로) */
export async function catalogSearch(q: string | CatalogQuery, quick = false) {
  const o: CatalogQuery = typeof q === 'string' ? { q } : q;
  const sp = new URLSearchParams();
  if (o.q) sp.set('q', o.q);
  if (o.genre) sp.set('genre', o.genre);
  if (o.nation) sp.set('nation', o.nation);
  if (o.from) sp.set('from', String(o.from));
  if (o.to) sp.set('to', String(o.to));
  if (o.type) sp.set('type', o.type);
  if (o.adult) sp.set('adult', '1');
  if (o.offset) sp.set('offset', String(o.offset));
  if (o.facets) sp.set('facets', '1');
  const get = () => call<{ items: CatalogFilm[]; more?: boolean; state: CatalogState; facets?: { genres: string[]; nations: string[] } }>(`movies/catalog?${sp}`);
  return quick ? remember(`cat:${sp}`, MIN, get) : get();
}
/** 영화 목록을 몇 쪽 더 받는다 (done 이 될 때까지 되풀이) */
export async function catalogSync(recent = false) {
  return call<{ state: CatalogState; last?: number; error?: string; busy?: boolean }>('movies/catalog/sync', 'POST', recent ? { recent: true } : {});
}
export interface RecommendInput {
  wish?: string;
  liked: { title: string; rating: number; note?: string }[];
  disliked: { title: string; rating: number; note?: string }[];
  seen: string[];
}
/** 내 별점·감상이나 지금 보고 싶은 것으로 영화 추천 (영화 목록에서 확인된 것만) */
export async function recommendMovies(input: RecommendInput) {
  return call<{ items: (CatalogFilm & { reason: string })[] }>('movies/recommend', 'POST', input);
}
/** 영화마다 한국에서 구독으로 볼 수 있는 서비스 이름들 (모르면 null) */
export async function movieProviders(items: { title: string; year?: number }[]) {
  return call<{ providers: (string[] | null)[] }>('movies/ott', 'POST', { items });
}

// ===== 학교 (나이스: 급식 · 학사일정 · 시간표) =====
export interface SchoolMeal {
  date: string;
  kind: string;
  dishes: string[];
  cal?: string;
}
export interface SchoolEvent {
  date: string;
  name: string;
  off: boolean;
}
export interface SchoolPeriod {
  date: string;
  period: number;
  subject: string;
}
/** NBA 하루 경기 (미국 날짜, balldontlie) */
export interface NbaTeam {
  abbr: string;
  name: string;
  city: string;
  conf?: string;
}
export interface NbaGame {
  id: number;
  date: string;
  home: NbaTeam;
  away: NbaTeam;
  homeScore: number;
  awayScore: number;
  status: string;
  period: number;
  time: string;
  start?: string;
  season?: number;
}
export interface NbaStanding {
  abbr: string;
  name: string;
  city: string;
  conf: string;
  w: number;
  l: number;
}
export interface NbaLine {
  playerId: number;
  name: string;
  pos: string;
  team: string;
  min: string;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  fgm: number;
  fga: number;
  fg3m: number;
  fg3a: number;
  ftm: number;
  fta: number;
  tov: number;
  pf: number;
}
export interface NbaAverage {
  /** NBA 공식 선수 번호 (공식 데이터에서 찾았을 때) */
  id?: number;
  gp: number;
  min: string;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  fgPct: number;
  fg3Pct: number;
  ftPct: number;
  tov: number;
}
/** 같은 화면을 다시 열 때 서버를 또 부르지 않게, 이 창에서 잠시 기억해 둔다 (ms 동안. 실패한 것은 기억하지 않음) */
const memo = new Map<string, { at: number; p: Promise<unknown> }>();
function remember<T>(key: string, ms: number, get: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.p as Promise<T>;
  const p = get().catch((e) => {
    memo.delete(key);
    throw e;
  });
  memo.set(key, { at: Date.now(), p });
  return p;
}
const MIN = 60_000;
export const nbaStandings = () => remember('standings', 30 * MIN, () => call<{ season: number; rows: NbaStanding[]; at: number; from: 'nba' | 'hl' | 'api' | 'games'; building?: boolean }>('nba/standings', 'GET', undefined, 40_000));
/** 경기 선수 기록: NBA 공식 기록을 찾으려고 날짜 · 홈 · 원정 약자도 보낸다. src: 어디서 왔는지 (선수 번호가 달라서) */
export const nbaBox = (g: { id: number; date: string; home: string; away: string; homeName: string; awayName: string; final: boolean }) =>
  remember(`box:${g.id}:${g.final ? 1 : 0}`, g.final ? 24 * 60 * MIN : MIN, () =>
    call<{ lines: NbaLine[]; at: number; src: 'nba' | 'bdl' | 'hl' }>(`nba/box?${new URLSearchParams({ game: String(g.id), date: g.date, home: g.home, away: g.away, homeName: g.homeName, awayName: g.awayName, ...(g.final ? { final: '1' } : {}) })}`, 'GET', undefined, 40_000),
  );
export const nbaAvg = (p: { id: number; name: string; season: number; src: 'nba' | 'bdl' }) =>
  remember(`avg:${p.id}:${p.name}:${p.season}`, 60 * MIN, () => call<{ avg: NbaAverage | null; at: number }>(`nba/avg?${new URLSearchParams({ player: String(p.id), name: p.name, season: String(p.season), src: p.src })}`, 'GET', undefined, 40_000));
export interface NbaRosterPlayer {
  id: number;
  name: string;
  num: string;
  pos: string;
  height: string;
  weight: string;
  age: number;
  exp: string;
  school: string;
}
export interface NbaCareerRow {
  season: string;
  team: string;
  gp: number;
  min: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  fgPct: number;
  fg3Pct: number;
  ftPct: number;
}
export interface NbaPlayerRow extends NbaAverage {
  id: number;
  name: string;
  team: string;
  age: number;
  fg3m: number;
}
export interface Nba2kPlayer {
  name: string;
  slug: string;
  team: string;
  ovr: number;
  pos: string[];
  attrs: Record<string, number>;
}
export const nba2k = () => remember('2k', 6 * 60 * MIN, () => call<{ players: Nba2kPlayer[]; at: number; key: boolean }>('nba/2k', 'GET', undefined, 40_000));
export interface HlSeason {
  season: number;
  kind: string;
  team: string;
  stats: { name: string; value: number; category: string }[];
}
export const hlPlayer = (name: string) => remember(`hl:${name}`, 12 * 60 * MIN, () => call<{ player: { id: number; seasons: HlSeason[] } | null; at: number }>(`nba/hlplayer?name=${encodeURIComponent(name)}`, 'GET', undefined, 40_000));
export const nbaPlayers = () => remember('players', 60 * MIN, () => call<{ season: number; players: NbaPlayerRow[]; at: number; src?: '2k' }>('nba/players', 'GET', undefined, 40_000));
export const nbaRoster = (team: string) => remember(`roster:${team}`, 6 * 60 * MIN, () => call<{ season: number; players: NbaRosterPlayer[]; at: number; src?: 'nba' | 'bdl' | '2k' }>(`nba/roster?team=${team}`, 'GET', undefined, 40_000));
export const nbaCareer = (player: number) => remember(`career:${player}`, 12 * 60 * MIN, () => call<{ rows: NbaCareerRow[]; at: number }>(`nba/career?player=${player}`, 'GET', undefined, 40_000));
export const nbaGames = (date: string) => remember(`games:${date}`, MIN, () => call<{ games: NbaGame[]; at: number; stale?: boolean }>(`nba/games?date=${date}`, 'GET', undefined, 40_000));

/** 쓸모없는 지식 (영어 → 한국어, 오늘 것 · random 이면 아무거나) */
export const uselessFact = (random = false) => call<{ en: string; ko: string; day?: string }>(random ? 'fact?random=1' : 'fact');

/** 공휴일 · 기념일 (한국천문연구원 특일 정보, 서버가 7일 기억) */
export interface SpecialDay {
  date: string;
  name: string;
  holiday: boolean;
  /** 24절기 */
  term?: boolean;
}
export const specialDays = (year: number) => call<{ days: SpecialDay[] }>(`holidays?year=${year}`);

export async function schoolInfo(body: { name: string; grade?: number; cls?: string; from: string; to: string; want: ('meals' | 'events' | 'timetable')[] }) {
  return call<{ school: string; meals?: SchoolMeal[]; events?: SchoolEvent[]; timetable?: SchoolPeriod[] }>('school', 'POST', body);
}

/** 국어 낱말 뜻 (표준국어대사전, 로그인한 사람만) */
export async function dictKo(word: string, detail = false) {
  return call<{ senses: { word: string; pos?: string; definition: string; examples?: string[] }[] }>('dict/ko', 'POST', detail ? { word, detail: true } : { word });
}

// ===== 이름으로 찾기 (게임 · 책 · 음반) · 음악 추천 =====
export interface Found {
  title: string;
  by?: string;
  year?: number;
  image?: string;
  extra?: string;
}
export function lookup(type: 'game' | 'book' | 'music', q: string) {
  return remember(`lk:${type}:${q}`, 30 * MIN, () => call<{ items: Found[] }>('lookup', 'POST', { type, q }));
}
export async function musicSimilar(artists: string[], have: string[]) {
  return call<{ items: { name: string; because: string[] }[] }>('music/similar', 'POST', { artists, have });
}

// ===== 문제 풀이 AI =====
export type SolveEngine = 'gemini' | 'openrouter' | 'mistral' | 'groq' | 'siliconflow' | 'nvidia' | 'huggingface' | 'cloudflare';
export interface SolveTurn {
  role: 'user' | 'assistant';
  text: string;
  images?: { mime: string; data: string }[];
  /** 저장소(R2)에 둔 사진 (서버가 꺼내 붙인다) */
  imgKeys?: string[];
}
export const solveAsk = (engine: SolveEngine, turns: SolveTurn[]) => call<{ text: string; model: string }>('solve', 'POST', { engine, turns });
export interface R2Info {
  bytes: number;
  a: number;
  b: number;
  free: { bytes: number; a: number; b: number };
  stop: { bytes: number; a: number; b: number };
}
export const solveUsage = () => call<{ available: SolveEngine[]; vision?: Record<string, boolean>; used: Record<string, number>; out: Record<string, boolean>; left: Record<string, number>; gemini?: { flash: number; lite: number; gemma: number } | null; r2: R2Info | null }>('solve/usage');
/** 문제 사진을 R2 에 올리기 → 열쇠 */
export const solveImgPut = (mime: string, data: string) => call<{ key: string }>('solve/img', 'POST', { mime, data });
export const solveImgUrl = (key: string) => `/api/solve/img/${key}`;
/** 풀이를 서버에 맡기기 (바로 돌아옴) · 끝났는지 묻기 */
export const solveJobStart = (engine: SolveEngine, turns: SolveTurn[], jobId: string, web = false) => call<{ jobId: string }>('solve', 'POST', { engine, turns, jobId, ...(web ? { web: true } : {}) });
export const solveJobGet = (jobId: string) => call<{ running?: boolean; step?: string; missing?: boolean; done?: boolean; code?: number; result?: unknown }>(`solve/job/${jobId}`);

/** 홈코트 화면 사진 → 숫자 (서버 AI 가 읽음) */
export interface HcRead {
  kind: 'chart' | 'zones' | 'other';
  when: string | null;
  duration: string | null;
  make: number | null;
  attempt: number | null;
  paint: number | null;
  mid: number | null;
  three: number | null;
  zones: { made: number; att: number }[];
}
/** 뒤에서 읽게 하고 2초마다 결과를 묻는다 (AI 가 오래 걸려도 연결이 끊기지 않게, 최대 4분) */
export async function bbScan(image: { mime: string; data: string }): Promise<{ read: HcRead; model: string }> {
  const { jobId } = await call<{ jobId: string }>('bb/scan', 'POST', { image }, 60_000);
  for (let i = 0; i < 120; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const r = await call<{ running?: boolean; missing?: boolean; done?: boolean; read?: HcRead; model?: string; error?: string }>(`bb/scan/${jobId}`, 'GET', undefined, 20_000).catch(
      () => ({ running: true }) as { running: boolean; missing?: boolean; done?: boolean; read?: HcRead; model?: string; error?: string },
    );
    if (r.done) {
      if (r.read) return { read: r.read, model: r.model ?? '' };
      throw new Error(r.error ?? '사진을 읽지 못했어요');
    }
    if (r.missing) throw new Error('서버가 다시 시작돼서 결과를 잃었어요. 다시 해 주세요.');
  }
  throw new Error('사진 읽기가 너무 오래 걸려요. 다시 해 주세요.');
}

/** Discogs 음반 찾기 (2000년 이후 · 모은 사람 100명 넘는 것, 인기 순) */
export interface DiscogsHit {
  id: number;
  artist: string;
  title: string;
  year: number;
  cover: string;
  genre: string[];
  style: string[];
  have: number;
  want: number;
}
/** 서버가 Discogs 에 막히면(같은 주소를 여럿이 써서 1분 횟수가 바닥) 이 기기에서 키 없이 직접 찾는다 → 표지는 없음 */
export async function discogsSearch(q: string): Promise<{ list: DiscogsHit[]; direct?: boolean }> {
  const r = await call<{ list: DiscogsHit[]; busy?: boolean }>(`music/discogs?q=${encodeURIComponent(q)}`, 'GET', undefined, 25_000);
  if (!r.busy) return r;
  const res = await fetch(`https://api.discogs.com/database/search?${new URLSearchParams({ q, type: 'master', per_page: '50' })}`, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
  if (!res?.ok) throw new ApiError('Discogs 가 잠깐 바빠요. 1분 뒤 다시 해 주세요.', 429);
  const j = (await res.json()) as { results?: { id?: number; title?: string; year?: string; genre?: string[]; style?: string[]; community?: { have?: number; want?: number } }[] };
  const list = (j.results ?? [])
    .map((x) => {
      const [artist, ...rest] = (x.title ?? '').split(' - ');
      return {
        id: x.id ?? 0,
        artist: rest.length ? artist.replace(/\s*\(\d+\)$/, '').replace(/\*$/, '') : '',
        title: rest.length ? rest.join(' - ') : artist,
        year: Number(x.year) || 0,
        cover: '',
        genre: (x.genre ?? []).slice(0, 3),
        style: (x.style ?? []).slice(0, 3),
        have: x.community?.have ?? 0,
        want: x.community?.want ?? 0,
      };
    })
    .filter((x) => x.id && x.year >= 2000 && x.have >= 100)
    .sort((a, b) => b.have - a.have)
    .slice(0, 20);
  return { list, direct: true };
}
/** 등록된 서비스 키 (있는지만) */
export const keysInfo = () => call<{ serpapi: boolean; serpUsed: number; discogs: boolean; datagokr: boolean; gemini: boolean; steam?: boolean; riot?: boolean; nl?: boolean; yes24?: boolean; kakaomap?: boolean }>('keys');
/** 응원팀 경기 알림 (시작 · 끝). subs: 이 계정에 알림을 받는 기기 수 */
export const nbaFavGet = () => call<{ team: string; subs: number }>('nba/fav');
export const nbaFavSet = (team: string) => call<{ team: string; subs: number }>('nba/fav', 'PUT', { team });

/** Steam (한국 상점 값, 원): 찾기 · 지금 값 · 값 알림 · 내 Steam */
export interface SteamHit {
  appid: number;
  name: string;
  final: number | null;
  initial: number | null;
  thumb: string;
}
export interface SteamPrice {
  final: number;
  initial: number;
  discount: number;
  /** 이 앱이 본 가장 싼 값과 그때 */
  low: number;
  lowAt: number;
}
export interface SteamMe {
  name: string;
  avatar: string;
  owned: { appid: number; name: string; minutes: number; recent: number; last: number; icon?: string }[];
  count: number;
}
export const gameSearch = (q: string) => call<{ list: SteamHit[] }>(`games/search?q=${encodeURIComponent(q)}`, 'GET', undefined, 25_000);
export const gamePrices = (ids: number[]) => remember(`gp:${ids.join(',')}`, 30 * MIN, () => call<{ prices: Record<number, SteamPrice> }>(`games/prices?ids=${ids.join(',')}`, 'GET', undefined, 25_000));
export const gameWatch = (list: { id: number; title: string; target: number }[]) => call<{ ok: true; n: number }>('games/watch', 'PUT', { list });
export const csMap = (ids: number[]) => call<{ map: Record<string, number> }>(`games/csmap?ids=${ids.join(',')}`, 'GET', undefined, 25_000);
export const steamMe = (steamid: string) => remember(`steam:${steamid}`, 10 * MIN, () => call<{ me: SteamMe | null; wish: { appid: number; added: number }[]; needKey?: boolean; hist?: Record<string, Record<number, number>> }>(`steam/me?steamid=${steamid}`, 'GET', undefined, 30_000));
export const steamWatchGet = () => call<{ on: boolean }>('steam/watch');
export const steamWatchSet = (steamid: string, on: boolean) => call<{ on: boolean }>('steam/watch', 'PUT', { steamid, on });
/** 알림 없이 Steam 게임 시간만 서버가 6시간마다 적어 두게 */
export const steamTrack = (steamid: string) => call<{ on: boolean }>('steam/watch', 'PUT', { steamid, track: true });
export const steamAch = (steamid: string, appid: number) =>
  remember(`ach:${steamid}:${appid}`, 30 * MIN, () => call<{ done: number; total: number; list: { name: string; desc: string; at: number }[]; stats: { name: string; value: number }[] }>(`steam/ach?steamid=${steamid}&appid=${appid}`, 'GET', undefined, 30_000));
export const steamNames = (ids: number[]) => call<{ names: Record<number, string> }>(`steam/names?ids=${ids.join(',')}`, 'GET', undefined, 25_000).then((r) => r.names);
export const steamThumbs = (ids: number[]) => call<{ thumbs: Record<number, string> }>(`steam/thumbs?ids=${ids.join(',')}`, 'GET', undefined, 20_000).then((r) => r.thumbs);
export const steamStore = (appid: number) => `https://store.steampowered.com/app/${appid}/`;
export const steamThumb = (appid: number) => `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/capsule_231x87.jpg`;

/** AI 로 읽기 (뒤에서 하고 2초마다 묻는다) */
async function aiJob<T>(path: string, body: unknown): Promise<T> {
  const { jobId } = await call<{ jobId: string }>(path, 'POST', body, 60_000);
  for (let i = 0; i < 90; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const r = await call<{ running?: boolean; missing?: boolean; done?: boolean; read?: T; error?: string }>(`bb/scan/${jobId}`, 'GET', undefined, 20_000).catch(() => ({ running: true }) as { running: boolean; missing?: boolean; done?: boolean; read?: T; error?: string });
    if (r.done) {
      if (r.read) return r.read;
      throw new Error(r.error ?? 'AI 가 읽지 못했어요');
    }
    if (r.missing) throw new Error('서버가 다시 시작돼서 결과를 잃었어요. 다시 해 주세요.');
  }
  throw new Error('너무 오래 걸려요. 다시 해 주세요.');
}
/** 문제 사진 → 과목 · 번호 · 문제 글 */
export const noteScan = (image: { mime: string; data: string }, subjects: string[]) => aiJob<{ subject: string | null; number: string | null; question: string | null }>('ai/note', { image, subjects });
/** 영수증 사진 → 금액 · 날짜 · 가게 */
export const receiptScan = (image: { mime: string; data: string }) => aiJob<{ amount: number | null; date: string | null; store: string | null; items: string[] }>('ai/receipt', { image });
/** 감상문 도우미: 생각을 끌어내는 질문 4개 */
export const reviewQuestions = (kind: 'book' | 'movie', title: string, by: string, mine: string) => aiJob<{ questions: string[] }>('ai/reviewq', { kind, title, by, mine });
/** 시험 범위 공지 사진들 → 과목별 범위 줄 */
export const scopeScan = (images: { mime: string; data: string }[], subjects: string[]) => aiJob<{ scopes: { subject: string; date: string | null; lines: string[] }[] }>('ai/scope', { images, subjects });
/** 성적표 사진들 → 성적 (적힌 값만) */
export interface GradeCardRead {
  kind: 'school' | 'mock' | null;
  name: string | null;
  date: string | null;
  scores: { subject: string; raw: number | null; full: number | null; grade: number | null; average: number | null; standard: number | null; percentile: number | null }[];
}
export const gradeCardScan = (images: { mime: string; data: string }[]) => aiJob<GradeCardRead>('ai/gradecard', { images });
/** 세계 뉴스 (Guardian, 한국어 번역 포함) */
export interface WorldNews {
  id: string;
  title: string;
  trail: string;
  url: string;
  section: string;
  at: string;
  thumb?: string;
  ko?: { title: string; trail: string };
}
/** 국내 뉴스 (Google 뉴스 RSS) */
export const krNews = (topic: string) => call<{ items: WorldNews[]; at: number }>(`news/kr?topic=${encodeURIComponent(topic)}`, 'GET', undefined, 30_000);
export const worldNews = (section: string) => call<{ items: WorldNews[]; at: number }>(`news/world?section=${encodeURIComponent(section)}`, 'GET', undefined, 60_000);
/** 교과서 글 → 백지 복습 카드 */
export const blankScan = (text: string, subject: string, pages: string) => aiJob<{ sheets: { title: string; points: string[] }[] }>('ai/blank', { text, subject, pages });
/** 목차 사진들 → 단원 · 쪽 */
export const tocScan = (images: { mime: string; data: string }[]) => aiJob<{ units: { name: string; from: number | null; to: number | null }[] }>('ai/toc', { images });
/** 책 찾기 (국립중앙도서관) */
export interface BookHit {
  src?: 'yes24' | 'nl';
  sale?: number;
  link?: string;
  tocText?: string;
  title: string;
  author: string;
  publisher: string;
  isbn: string;
  cover: string;
  toc: string;
  price: number;
  pages: string;
  date: string;
}
export const bookSearch = (q: string) => remember(`bk:${q}`, 60 * MIN, () => call<{ list: BookHit[]; needKey?: boolean }>(`books/search?q=${encodeURIComponent(q)}`, 'GET', undefined, 20_000));
export const bookToc = (url: string) => call<{ text: string }>(`books/toc?url=${encodeURIComponent(url)}`, 'GET', undefined, 20_000);
/** ISBN 으로 국립중앙도서관 목차 (예스24 목차에 쪽이 없을 때) */
export const bookTocIsbn = (isbn: string) => remember(`tocisbn:${isbn}`, 60 * MIN, () => call<{ text: string }>(`books/toc?isbn=${encodeURIComponent(isbn)}`, 'GET', undefined, 25_000));
/** 받아쓴 일기 → 칸 나누기 */
/** 일기 → 제목 추천 3개 (지금까지 쓴 제목 느낌으로) */
export const diaryTitles = (text: string, past: string[]) => aiJob<{ titles: string[] }>('ai/title', { text, past });
export const diarySplit = (text: string) => aiJob<Partial<Record<'good' | 'hard' | 'thanks' | 'learned' | 'fix' | 'worry' | 'tomorrow' | 'dream', string>>>('ai/diary', { text });
export const diaryAsk = (worry: string, entries: { date: string; text: string }[]) => aiJob<{ summary: string; items: { date: string; situation: string; did: string; result: string; quote: string }[] }>('ai/diaryask', { worry, entries });
/** 카카오맵 JS 키 (브라우저용, 등록한 사이트에서만 동작) */
export const kakaoKey = () => call<{ key: string }>('kakao/key');
/** AI 코치: 기록 글 → 다음 주 계획 */
export interface CoachPlan {
  good: string | null;
  fix: string | null;
  focus: string[];
  plan: { day: string; items: { subject: string; minutes: number; what: string }[] }[];
  tip: string | null;
}
export const coachPlan = (text: string) => aiJob<CoachPlan>('ai/coach', { text });
/** 녹음(base64) → 받아쓴 글 (서버 Whisper) */
export const speechToText = (audio: string) => call<{ text: string }>('ai/stt', 'POST', { audio }, 70_000).then((r) => r.text);

/** 롤 (Riot API): 프로필 · 경기 (서버가 모아 둔다) */
export interface LolProfile {
  puuid: string;
  gameName: string;
  tagLine: string;
  level: number;
  icon: number;
  ranks: { queue: string; tier: string; rank: string; lp: number; wins: number; losses: number }[];
  mastery: { champ: number; level: number; points: number; last: number }[];
}
export const lolProfile = (id: string) => remember(`lolp:${id}`, 5 * MIN, () => call<LolProfile>(`lol/profile?id=${encodeURIComponent(id)}`, 'GET', undefined, 30_000));
export const lolGames = (puuid: string, older = false) => call<{ games: import('../life/lolStats').LolGame[]; more: boolean; end: boolean; warn: string }>(`lol/games?puuid=${encodeURIComponent(puuid)}${older ? '&older=1' : ''}`, 'GET', undefined, 90_000);

/** 롤 챔피언 통계 (서버가 모은 마스터 이상 솔랭) */
export interface LolAggRow {
  k: string;
  g: number;
  w: number;
  kk: number;
  dd: number;
  aa: number;
  dmg: number;
  kp: number;
}
export interface LolMetaStatus {
  matches: number;
  last: { at: number; counted: number } | null;
  err: { at: number; msg: string } | null;
  burst?: number;
  writes?: { today: LolWrites; hist: LolWrites[]; cap: number; limit: number };
}
export interface LolWrites {
  day: string;
  all: number;
  lol: number;
}
export const lolCrawl = (minutes: number) => call<{ burst: number }>('lol/crawl', 'POST', { minutes });
/** 기억해 둔 것 없이 바로 (모으는 중 상태 보기) */
export const lolMetaNow = (patch = '') => {
  memo.delete(`lolmeta:${patch}`);
  return lolMeta(patch);
};
export const lolMeta = (patch = '') =>
  remember(`lolmeta:${patch}`, 5 * MIN, () =>
    call<{ patch: string; patches: { patch: string; games: number }[]; status: LolMetaStatus; total: number; rows: { cid: number; pos: string; g: number; w: number; kk: number; dd: number; aa: number }[]; bans: Record<number, number> }>(
      `lol/meta${patch ? `?patch=${encodeURIComponent(patch)}` : ''}`,
      'GET',
      undefined,
      20_000,
    ),
  );
export const lolChampMeta = (cid: number, patch = '') =>
  remember(`lolchamp:${cid}:${patch}`, 5 * MIN, () =>
    call<{ patch: string; patches: { patch: string; games: number }[]; status: LolMetaStatus; total: number; bans: number; pos: LolAggRow[]; items: LolAggRow[]; runes: LolAggRow[]; spells: LolAggRow[]; builds?: LolAggRow[]; mine: LolAggRow[]; theirs: LolAggRow[] }>(
      `lol/champ?cid=${cid}${patch ? `&patch=${encodeURIComponent(patch)}` : ''}`,
      'GET',
      undefined,
      20_000,
    ),
  );

// ===== Discord 수학 서버 =====
export interface DcMsg {
  id: string;
  at: string;
  author: string;
  bot: boolean;
  text: string;
  files: { name: string; url: string; type: string; size: number }[];
  links: string[];
}
export const discordInfo = () => call<{ bot: string; appId: string; contentIntent: boolean; invite: string; guilds: { id: string; name: string }[] }>('discord/info', 'GET', undefined, 20_000);
export const discordChannels = (guild: string) => call<{ channels: { id: string; name: string; cat: string }[] }>(`discord/channels?guild=${guild}`, 'GET', undefined, 20_000).then((r) => r.channels);
export const discordMsgs = (channel: string, before?: string) => call<{ msgs: DcMsg[] }>(`discord/msgs?channel=${channel}${before ? `&before=${before}` : ''}`, 'GET', undefined, 20_000).then((r) => r.msgs);
export const discordSend = (channel: string, text: string) => call<{ ok: boolean }>('discord/send', 'POST', { channel, text }, 20_000);

export interface InvenSkin {
  code: number;
  name: string;
  num: number | null;
  price: string;
  votes: number;
  avg: number;
  ingame: string;
  image: string;
}
export const lolSkinVideo = (code: number) => remember(`lolsv:${code}`, 60 * MIN, () => call<{ id: string | null }>(`lol/skinvideo?code=${code}`, 'GET', undefined, 25_000));
export const lolSkins = (name: string) => remember(`lolskins:${name}`, 60 * MIN, () => call<{ skins: InvenSkin[]; comments: { skin: number; text: string; date: string }[] }>(`lol/skins?name=${encodeURIComponent(name)}`, 'GET', undefined, 60_000));
export interface LolMatchP {
  puuid: string;
  name: string;
  team: number;
  win: boolean;
  champ: string;
  lvl: number;
  pos: string;
  k: number;
  d: number;
  a: number;
  cs: number;
  gold: number;
  dmg: number;
  taken: number;
  vision: number;
  wards: number;
  items: number[];
  spells: number[];
}
export interface LolMatch {
  id: string;
  at: number;
  dur: number;
  q: number;
  players: LolMatchP[];
  teams: { id: number; win: boolean; obj: Record<string, number> }[];
}
export const lolMatch = (id: string) => remember(`lolm:${id}`, 60 * MIN, () => call<LolMatch>(`lol/match?id=${encodeURIComponent(id)}`, 'GET', undefined, 20_000));


// ===== 부모님 입력 링크 (worker/parent.ts) =====
export type ParentInboxItem = { id: string; at: number } & ({ kind: 'hw'; subject: string; text: string; due: string } | { kind: 'progress'; subject: string; text: string });
export const parentLinkOn = () => call<{ on: boolean }>('parent/link').then((r) => r.on);
/** 새 링크 (예전 링크는 꺼진다). 토큰은 이때 한 번만 받는다 */
export const parentLinkNew = () => call<{ token: string }>('parent/link', 'POST', {}).then((r) => r.token);
export const parentLinkOff = () => call<{ ok: true }>('parent/link', 'DELETE', {});
export const parentInbox = () => call<{ items: ParentInboxItem[] }>('parent/inbox', 'GET', undefined, 15_000).then((r) => r.items);
export const parentAck = (ids: string[]) => call<{ ok: true }>('parent/inbox', 'POST', { ids });
/** 부모님 화면에서 보내기 (로그인 없음) */
export const parentSend = (token: string, item: { kind: 'hw' | 'progress'; subject: string; text: string; due?: string }) => call<{ ok: true }>('parent/send', 'POST', { token, ...item }, 15_000);
