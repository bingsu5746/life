import { describe, expect, it } from 'vitest';
import { applyParentItems, MOM_TUTOR } from './parentInbox';

const subjects = {
  m: { id: 'm', name: '수학', color: '', order: 0, updatedAt: 1 },
  k: { id: 'k', name: '국어', color: '', order: 1, updatedAt: 1 },
  s: { id: 's', name: '통합사회', color: '', order: 2, updatedAt: 1 },
};
let n = 0;
const id = () => `i${n++}`;

describe('엄마 링크로 들어온 것', () => {
  it('숙제는 엄마 과외 숙제로, 줄마다 하나씩', () => {
    const out = applyParentItems({ subjects, tutors: {} }, [{ id: 'aaaaaaaaaaaaaaaa', at: 1, kind: 'hw', subject: '수학', text: '쎈 120~140쪽\n개념원리 3단원', due: '2026-12-18' }], '2026-12-16', id);
    expect(out[0]).toMatchObject({ c: 'tutors', item: { id: MOM_TUTOR, name: '엄마', subjectId: 'm' } });
    expect(out[1]).toMatchObject({ c: 'homework', item: { id: 'parent-aaaaaaaaaaaaaaaa', due: '2026-12-18', dueManual: true } });
    expect((out[1].item.items as { text: string }[]).map((x) => x.text)).toEqual(['쎈 120~140쪽', '개념원리 3단원']);
  });
  it('다른 과목은 앞에 과목 이름, 진도는 그 과목에', () => {
    const out = applyParentItems({ subjects, tutors: { [MOM_TUTOR]: { id: MOM_TUTOR, name: '엄마', subjectId: 'm', weekdays: [], cancelled: [], extra: [], updatedAt: 1 } } }, [
      { id: 'bbbbbbbbbbbbbbbb', at: 1, kind: 'hw', subject: '탐구', text: '1단원 정리', due: '2026-12-17' },
      { id: 'cccccccccccccccc', at: 5, kind: 'progress', subject: '국어', text: '음운 변동까지' },
    ], '2026-12-16', id);
    expect(out.map((x) => x.c)).toEqual(['homework', 'subjects']);
    expect((out[0].item.items as { text: string }[])[0].text).toBe('[통합사회] 1단원 정리');
    expect(out[1].item).toMatchObject({ id: 'k', progress: [{ date: '2026-12-16', text: '음운 변동까지', at: 5 }] });
  });
});
