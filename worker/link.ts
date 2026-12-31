// 앱끼리 잇기: 연동 코드를 가진 내 다른 앱(플래너 · 여가)이 읽기만 한다.
// 줄 수 있는 것은 오늘 습관 몇 개 했는지와 여행 장소뿐이고, 일기 · 돈 · 성적 같은 것은 여기로 나가지 않는다.

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const live = (x: unknown): Obj[] => (isObj(x) ? Object.values(x).filter((v): v is Obj => isObj(v) && !v.deleted) : []);
const str = (x: unknown, max: number) => (typeof x === 'string' && x ? x.slice(0, max) : undefined);
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);

/** 기기가 올린 묶음 자료 (gzip · base64) 풀기 */
export async function unpack(b64: string): Promise<Obj> {
  const bin = atob(b64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  const text = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const v: unknown = JSON.parse(text);
  return isObj(v) ? v : {};
}

/** 한국의 「공부 날짜」: 하루가 dayStart 시에 시작한다 (기본 새벽 4시) */
export function linkDay(study: Obj, now = Date.now()): string {
  const start = isObj(study.settings) ? (num(study.settings.dayStart) ?? 4) : 4;
  return new Date(now + (9 - start) * 3600_000).toISOString().slice(0, 10);
}

/** 오늘 하기로 한 습관 수 · 한 수 */
export function linkHabits(study: Obj, day: string): { date: string; done: number; total: number } {
  const wd = new Date(`${day}T00:00:00Z`).getUTCDay();
  const due = live(study.habits).filter((h) => !h.archived && String(h.created ?? '') <= day && (!Array.isArray(h.weekdays) || !h.weekdays.length || h.weekdays.includes(wd)));
  return { date: day, done: due.filter((h) => Array.isArray(h.checks) && h.checks.includes(day)).length, total: due.length };
}

const KINDS = ['food', 'cafe', 'sight', 'stay', 'etc'];
export interface LinkPlace {
  id: string;
  name: string;
  kind: string;
  status: 'want' | 'visited';
  region?: string;
  visited?: string;
  rating?: number;
  note?: string;
  lat?: number;
  lon?: number;
  addr?: string;
  url?: string;
  photos: string[];
  created: number;
}
/** 여행 장소 (여가 앱으로 옮길 때) */
export function linkPlaces(study: Obj): LinkPlace[] {
  return live(study.places)
    .filter((p) => typeof p.id === 'string' && typeof p.name === 'string')
    .map((p) => ({
      id: String(p.id).slice(0, 40),
      name: String(p.name).slice(0, 200),
      kind: KINDS.includes(String(p.kind)) ? String(p.kind) : 'etc',
      status: p.status === 'visited' ? 'visited' : 'want',
      region: str(p.region, 100),
      visited: str(p.visited, 10),
      rating: num(p.rating),
      note: str(p.note, 4000),
      lat: num(p.lat),
      lon: num(p.lon),
      addr: str(p.addr, 300),
      url: str(p.url, 500),
      photos: Array.isArray(p.photos) ? p.photos.filter((x): x is string => typeof x === 'string' && /^[a-z0-9]{6,32}$/.test(x)).slice(0, 10) : [],
      created: num(p.created) ?? 0,
    }));
}
