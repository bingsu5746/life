// 새 판이 배포된 뒤, 열려 있던 옛 판이 이제 없는 코드 조각을 부르면
// 서버가 첫 쪽(HTML)을 돌려줘서 「'text/html' is not a valid JavaScript MIME type」 같은 오류가 난다.
// 이런 오류면 새 판으로 한 번 다시 연다 (계속 되풀이되지 않게 1분에 한 번까지).

const KEY = 'my-study.stale-reload';

export function isStaleChunkError(e: unknown): boolean {
  const m = e instanceof Error ? `${e.name} ${e.message}` : String(e ?? '');
  return /not a valid JavaScript MIME type|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|ChunkLoadError/i.test(m);
}

/** 1분 안에 이미 다시 열었으면 false (그때는 오류 화면을 보여 준다) */
export function reloadForNewVersion(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  void (async () => {
    try {
      await navigator.serviceWorker?.getRegistration().then((r) => r?.update());
    } catch {
      // 무시
    }
    location.reload();
  })();
  return true;
}
