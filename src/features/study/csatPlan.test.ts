import { describe, expect, it } from 'vitest';
import { groupOf, migrateHabits, share, targets, PLAN_DEFAULT } from './csatPlan';

const plan = { from: '2026-12-16', ...PLAN_DEFAULT };

describe('수능 플래너 목표', () => {
  it('80% 를 채운 날만 다음 날 30분 늘린다', () => {
    const by = new Map([
      ['2026-12-16', 200], // 240 의 80% = 192 → 늘림
      ['2026-12-17', 100], // 270 의 80% = 216 → 그대로
      ['2026-12-18', 300],
    ]);
    const t = targets(plan, by, '2026-12-19');
    expect([...t.values()]).toEqual([240, 270, 270, 300]);
  });
  it('최대를 넘지 않고, 시작 전에는 비어 있다', () => {
    const by = new Map(Array.from({ length: 40 }, (_, i) => [`2027-01-${String(i + 1).padStart(2, '0')}`, 900] as [string, number]));
    const t = targets({ ...plan, from: '2027-01-01' }, by, '2027-01-31');
    expect(Math.max(...t.values())).toBe(660);
    expect(targets(plan, new Map(), '2026-12-15').size).toBe(0);
  });
  it('과목 이름으로 묶는다', () => {
    expect(groupOf('수학')).toBe('math');
    expect(groupOf('미적분I')).toBe('math');
    expect(groupOf('국어 문법')).toBe('kor');
    expect(groupOf('통합사회')).toBe('inq');
    expect(groupOf('한국사')).toBe('etc');
    expect(groupOf('영어')).toBe('etc');
    expect(groupOf(undefined)).toBe('etc');
    expect(share(240, 0.55)).toBe(130);
  });
});

describe('체크리스트 정리', () => {
  it('예전에 넣은 긴 항목은 보관하고, 이름만 짧게, 직접 만든 습관은 그대로', () => {
    const out = migrateHabits([{ name: '5시 기상' }, { name: '영어 단어 20분' }, { name: '국어 문법 강의 1강' }, { name: '내가 만든 습관' }, { name: '한국사 강의 1강', archived: true }]);
    expect(out).toEqual([{ name: '영단어' }, { name: '국어 문법 강의 1강', archived: true }]);
  });
});
