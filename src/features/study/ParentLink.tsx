// 엄마 입력 링크 만들기 · 끄기 (더 보기 › 엄마 입력 링크)
import { useEffect, useState } from 'react';
import { parentLinkNew, parentLinkOff, parentLinkOn } from '../auth/api';
import { isLoggedIn } from '../auth/api';
import { toast } from './ui';

const KEY = 'my-study.parent-link';

export function ParentLinkPage() {
  const [on, setOn] = useState<boolean | null>(null);
  const [link, setLink] = useState(() => {
    try {
      return localStorage.getItem(KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [busy, setBusy] = useState(false);
  const logged = isLoggedIn();
  useEffect(() => {
    if (!logged) return;
    parentLinkOn()
      .then(setOn)
      .catch(() => setOn(null));
  }, [logged]);
  const keep = (v: string) => {
    setLink(v);
    try {
      if (v) localStorage.setItem(KEY, v);
      else localStorage.removeItem(KEY);
    } catch {
      /* 무시 */
    }
  };
  async function make() {
    if (on && !window.confirm('새 링크를 만들면 예전 링크는 더 이상 쓸 수 없어요. 만들까요?')) return;
    setBusy(true);
    try {
      const t = await parentLinkNew();
      keep(`${location.origin}/#/p/${t}`);
      setOn(true);
    } catch (e) {
      toast(e instanceof Error ? e.message : '만들지 못했어요');
    } finally {
      setBusy(false);
    }
  }
  async function off() {
    if (!window.confirm('링크를 끌까요? 엄마가 더 이상 넣을 수 없어요.')) return;
    setBusy(true);
    try {
      await parentLinkOff();
      keep('');
      setOn(false);
      toast('링크를 껐어요');
    } catch (e) {
      toast(e instanceof Error ? e.message : '끄지 못했어요');
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: '숙제 · 진도 넣기', url: link });
      else {
        await navigator.clipboard.writeText(link);
        toast('링크를 복사했어요');
      }
    } catch {
      /* 닫음 */
    }
  }
  return (
    <div className="st-page narrow">
      <div className="st-page-head">
        <h2>엄마 입력 링크</h2>
      </div>
      <section className="st-card">
        <p className="st-sub">엄마가 이 링크로 숙제와 진도를 넣으면, 숙제는 오늘 화면에(마감까지 나눠서), 진도는 그 과목의 학교 진도에 들어가요. 링크로는 넣기만 할 수 있고 내 기록은 하나도 볼 수 없어요.</p>
        {!logged ? (
          <p className="st-muted">로그인해야 쓸 수 있어요 (엄마가 넣은 것이 서버를 거쳐 이 앱으로 와요).</p>
        ) : (
          <div className="st-form">
            {on && link && (
              <div className="pl-link">
                <code>{link}</code>
                <button className="btn btn-primary" onClick={() => void share()}>
                  엄마에게 보내기
                </button>
              </div>
            )}
            {on && !link && <p className="st-muted">링크가 켜져 있어요. 링크 주소는 만든 기기에만 남아 있어서, 여기서 보려면 새로 만들어야 해요.</p>}
            <div className="st-inline">
              <button className={`btn ${on ? '' : 'btn-primary'}`} disabled={busy} onClick={() => void make()}>
                {on ? '새 링크 만들기' : '링크 만들기'}
              </button>
              {on && (
                <button className="btn st-danger" disabled={busy} onClick={() => void off()}>
                  링크 끄기
                </button>
              )}
            </div>
            <small className="st-muted">링크를 가진 사람은 누구나 숙제를 넣을 수 있어요. 다른 곳에 퍼졌으면 새로 만들거나 꺼 주세요.</small>
          </div>
        )}
      </section>
    </div>
  );
}
