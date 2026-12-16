// 부모님 입력 링크: 링크를 가진 사람은 숙제 · 진도를 「넣기」만 한다 (아이 자료는 아무것도 보지 못한다)
// 넣은 것은 입력함(parent_inbox)에 쌓였다가, 아이 앱이 가져가서 과외 숙제 · 학교 진도로 넣고 지운다.

export const PARENT_SUBJECTS = ['수학', '국어', '영어', '탐구', '한국사', '기타'] as const;
export type ParentItem = { kind: 'hw'; subject: string; text: string; due: string } | { kind: 'progress'; subject: string; text: string };

const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
/** 줄바꿈은 남기고 그 밖의 조절 문자는 뺀다 */
const clean = (s: string, max: number) =>
  s
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n')
    .slice(0, max);

/** 링크로 보낸 것을 확인한다. 틀리면 오류 글 */
export function parseParentItem(b: Record<string, unknown>, today: string): ParentItem | string {
  const subject = typeof b.subject === 'string' && (PARENT_SUBJECTS as readonly string[]).includes(b.subject) ? b.subject : '';
  if (!subject) return '과목을 골라 주세요.';
  const text = typeof b.text === 'string' ? clean(b.text, b.kind === 'hw' ? 400 : 120) : '';
  if (!text) return '내용을 적어 주세요.';
  if (b.kind === 'hw') {
    if (!isDate(b.due) || b.due < today) return '마감 날을 오늘이나 그 뒤로 골라 주세요.';
    if (b.due > addDays(today, 120)) return '마감 날이 너무 멀어요.';
    if (text.split('\n').length > 10) return '숙제는 한 번에 10줄까지 넣을 수 있어요.';
    return { kind: 'hw', subject, text, due: b.due };
  }
  if (b.kind === 'progress') return { kind: 'progress', subject, text: text.replace(/\n/g, ' ') };
  return '잘못된 요청이에요.';
}

function addDays(s: string, n: number) {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 한국 날짜 (부모님 · 아이 모두 한국) */
export const kstToday = (now = Date.now()) => new Date(now + 9 * 3600_000).toISOString().slice(0, 10);

/** 링크 토큰: 32자리 16진수 */
export const isParentToken = (t: unknown): t is string => typeof t === 'string' && /^[0-9a-f]{32}$/.test(t);
/** 아이 한 명의 입력함에 쌓아 둘 수 있는 최대 개수 (가져가면 지워진다) */
export const INBOX_MAX = 200;
