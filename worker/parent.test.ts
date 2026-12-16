import { describe, expect, it } from 'vitest';
import { isParentToken, kstToday, parseParentItem } from './parent';

describe('부모님 입력 링크', () => {
  const today = '2026-12-16';
  it('숙제 · 진도만 받는다', () => {
    expect(parseParentItem({ kind: 'hw', subject: '수학', text: ' 쎈 수열 120~140쪽 \n\n 개념원리 3단원 ', due: '2026-12-18' }, today)).toEqual({ kind: 'hw', subject: '수학', text: '쎈 수열 120~140쪽\n개념원리 3단원', due: '2026-12-18' });
    expect(parseParentItem({ kind: 'progress', subject: '수학', text: '등차수열까지' }, today)).toEqual({ kind: 'progress', subject: '수학', text: '등차수열까지' });
  });
  it('이상한 값은 막는다', () => {
    expect(typeof parseParentItem({ kind: 'hw', subject: '수학', text: 'x', due: '2026-12-15' }, today)).toBe('string');
    expect(typeof parseParentItem({ kind: 'hw', subject: '해킹', text: 'x', due: '2026-12-18' }, today)).toBe('string');
    expect(typeof parseParentItem({ kind: 'read', subject: '수학', text: 'x' }, today)).toBe('string');
    expect(typeof parseParentItem({ kind: 'hw', subject: '수학', text: '   ', due: '2026-12-18' }, today)).toBe('string');
    expect(typeof parseParentItem({ kind: 'hw', subject: '수학', text: 'a\nb\nc\nd\ne\nf\ng\nh\ni\nj\nk', due: '2026-12-18' }, today)).toBe('string');
  });
  it('토큰 모양 · 한국 날짜', () => {
    expect(isParentToken('0123456789abcdef0123456789abcdef')).toBe(true);
    expect(isParentToken('../x')).toBe(false);
    expect(kstToday(Date.parse('2026-12-15T16:00:00Z'))).toBe('2026-12-16');
  });
});
