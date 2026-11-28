// 시험장 소리 같은 음원 파일: 이 기기의 IndexedDB 에 저장한다 (서버로 보내지 않는다).
// public/sounds/exam.mp3 가 있으면 그것을 먼저 쓴다 (앱에 함께 올린 음원).
const DB = 'life-sounds';
const STORE = 'files';

function open(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}

export async function saveSound(key: string, file: Blob): Promise<void> {
  const db = await open();
  await new Promise<void>((ok, fail) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(file, key);
    tx.oncomplete = () => ok();
    tx.onerror = () => fail(tx.error);
  });
}

export async function deleteSound(key: string): Promise<void> {
  const db = await open();
  await new Promise<void>((ok) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(key);
    tx.oncomplete = () => ok();
    tx.onerror = () => ok();
  });
}

/**
 * 시험장 소리에서 쓸 구간 [시작, 끝] (초). 앞뒤에 종소리 같은 소리가 있어서 처음 · 마지막 10분은 뺀다.
 * 30분이 안 되는 파일은 앞뒤 20%씩만 뺀다.
 */
export function middleRange(duration: number): [number, number] {
  if (!Number.isFinite(duration) || duration <= 0) return [0, 0];
  const cut = duration >= 30 * 60 ? 10 * 60 : duration * 0.2;
  return [cut, duration - cut];
}

/** 영어 듣기: 다음 영어 시험에 한 번만 트는 파일 또는 링크 (다 들으면 지운다) */
const LISTEN_NAME = 'my-study.listening.name';
const LISTEN_URL = 'my-study.listening.url';
export function listeningInfo(): { name: string; url?: string } | null {
  try {
    const url = localStorage.getItem(LISTEN_URL) ?? undefined;
    const name = localStorage.getItem(LISTEN_NAME);
    return name || url ? { name: name || url!, url } : null;
  } catch {
    return null;
  }
}
export async function setListening(v: { file: File } | { url: string } | null): Promise<void> {
  try {
    localStorage.removeItem(LISTEN_URL);
    localStorage.removeItem(LISTEN_NAME);
  } catch {
    /* 무시 */
  }
  await deleteSound('listening').catch(() => {});
  if (!v) return;
  if ('file' in v) {
    await saveSound('listening', v.file);
    localStorage.setItem(LISTEN_NAME, v.file.name.slice(0, 80));
  } else {
    localStorage.setItem(LISTEN_URL, v.url);
    localStorage.setItem(LISTEN_NAME, decodeURIComponent(v.url.split('/').pop() || v.url).slice(0, 80));
  }
}
/** 틀 주소 (링크면 그대로, 파일이면 blob 주소). 없으면 null */
export async function listeningSrc(): Promise<string | null> {
  const info = listeningInfo();
  if (info?.url) return info.url;
  const b = await loadSound('listening').catch(() => null);
  return b ? URL.createObjectURL(b) : null;
}

export async function loadSound(key: string): Promise<Blob | null> {
  const db = await open();
  return new Promise((ok) => {
    const r = db.transaction(STORE).objectStore(STORE).get(key);
    r.onsuccess = () => ok((r.result as Blob | undefined) ?? null);
    r.onerror = () => ok(null);
  });
}

/** 시험장 소리 주소: 앱에 올린 파일 → 이 기기에 넣은 파일 → 없음 */
export async function examSoundUrl(): Promise<string | null> {
  try {
    const r = await fetch('/sounds/exam.mp3', { method: 'HEAD' });
    if (r.ok && (r.headers.get('content-type') ?? '').startsWith('audio')) return '/sounds/exam.mp3';
  } catch {
    /* 없음 */
  }
  try {
    const b = await loadSound('exam');
    return b ? URL.createObjectURL(b) : null;
  } catch {
    return null;
  }
}
