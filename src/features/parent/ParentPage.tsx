// 부모님 입력 화면 (#/p/<링크>): 숙제 · 진도를 넣기만 한다. 아이의 자료는 아무것도 받지도 보여 주지도 않는다
import { useState } from 'react';
import { parentSend } from '../auth/api';

const SUBJECTS = ['수학', '국어', '영어', '탐구', '한국사', '기타'];
const kst = (add = 0) => new Date(Date.now() + 9 * 3600_000 + add * 86_400_000).toISOString().slice(0, 10);

export function ParentPage({ token }: { token: string }) {
  const [kind, setKind] = useState<'hw' | 'progress'>('hw');
  const [subject, setSubject] = useState('수학');
  const [text, setText] = useState('');
  const [due, setDue] = useState(kst(1));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const valid = /^[0-9a-f]{32}$/.test(token);

  async function send() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await parentSend(token, kind === 'hw' ? { kind, subject, text, due } : { kind, subject, text });
      setMsg({ ok: true, text: kind === 'hw' ? '숙제를 보냈어요.' : '진도를 보냈어요.' });
      setText('');
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : '보내지 못했어요. 잠시 뒤 다시 해 주세요.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="pp">
      <header className="pp-head">
        <img src="/icon.svg" alt="" width={36} height={36} />
        <div>
          <h1>숙제 · 진도 넣기</h1>
          <p>여기서 넣은 것은 아이 앱의 오늘 할 일로 들어가요. 이 화면에서는 아이의 기록을 볼 수 없어요.</p>
        </div>
      </header>
      {!valid ? (
        <p className="pp-msg bad">링크가 올바르지 않아요. 아이에게 링크를 다시 받아 주세요.</p>
      ) : (
        <form
          className="pp-form"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <div className="pp-seg" role="tablist" aria-label="종류">
            {(
              [
                ['hw', '숙제'],
                ['progress', '진도'],
              ] as const
            ).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? 'on' : ''} onClick={() => (setKind(k), setMsg(null))}>
                {l}
              </button>
            ))}
          </div>
          <fieldset className="pp-field">
            <legend>과목</legend>
            <div className="pp-chips">
              {SUBJECTS.map((s) => (
                <button key={s} type="button" aria-pressed={subject === s} className={subject === s ? 'on' : ''} onClick={() => setSubject(s)}>
                  {s}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="pp-field">
            <span>{kind === 'hw' ? '숙제 (한 줄에 하나)' : '오늘 어디까지 했는지'}</span>
            {kind === 'hw' ? (
              <textarea rows={4} value={text} maxLength={400} onChange={(e) => setText(e.target.value)} placeholder={'쎈 수열 120~140쪽\n개념원리 3단원 연습문제 1~20번'} />
            ) : (
              <input value={text} maxLength={120} onChange={(e) => setText(e.target.value)} placeholder="예: 등차수열까지" />
            )}
          </label>
          {kind === 'hw' && (
            <label className="pp-field">
              <span>마감</span>
              <input type="date" value={due} min={kst()} onChange={(e) => setDue(e.target.value)} />
            </label>
          )}
          <button className="btn btn-primary btn-lg" disabled={!text.trim() || busy || (kind === 'hw' && !due)}>
            {busy ? '보내는 중…' : '보내기'}
          </button>
          {msg && (
            <p className={`pp-msg ${msg.ok ? '' : 'bad'}`} role="status">
              {msg.text}
            </p>
          )}
        </form>
      )}
    </main>
  );
}
