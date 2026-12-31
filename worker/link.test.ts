import { describe, expect, it } from 'vitest';
import { gzipSync } from 'node:zlib';
import { linkDay, linkHabits, linkPlaces, unpack } from './link';

const study = {
  settings: { dayStart: 4 },
  habits: {
    a: { id: 'a', name: '공부', weekdays: [], checks: ['2026-12-31'], created: '2026-12-01' },
    b: { id: 'b', name: '운동', weekdays: [1], checks: [], created: '2026-12-01' }, // 월요일만
    c: { id: 'c', name: '책', weekdays: [], checks: [], created: '2026-12-01' },
    d: { id: 'd', name: '숨김', weekdays: [], checks: [], created: '2026-12-01', archived: true },
    e: { id: 'e', name: '지움', weekdays: [], checks: [], created: '2026-12-01', deleted: true },
  },
  places: {
    p: { id: 'p1', name: '국밥집', kind: 'food', status: 'visited', visited: '2026-11-01', rating: 4, photos: ['abcdef12', '../x'], created: 5, secret: 'x' },
    q: { id: 'p2', name: '지운 곳', deleted: true },
  },
  diary: { x: { text: '비밀' } },
};

describe('앱끼리 잇기', () => {
  it('오늘 습관 수: 요일 · 숨김 · 지움을 따진다 (2026-12-31 은 목요일)', () => {
    expect(linkHabits(study, '2026-12-31')).toEqual({ date: '2026-12-31', done: 1, total: 2 });
    expect(linkHabits({}, '2026-12-31')).toEqual({ date: '2026-12-31', done: 0, total: 0 });
  });
  it('한국 새벽 4시까지는 전날', () => {
    expect(linkDay(study, Date.parse('2026-12-31T18:59:00Z'))).toBe('2026-12-31');
    expect(linkDay(study, Date.parse('2026-12-31T19:00:00Z'))).toBe('2027-01-01');
  });
  it('장소: 정한 칸만 나간다', () => {
    const r = linkPlaces(study);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ id: 'p1', status: 'visited', photos: ['abcdef12'] });
    expect(JSON.stringify(r)).not.toContain('secret');
  });
  it('묶음 자료 풀기', async () => {
    expect(await unpack(gzipSync(JSON.stringify({ a: 1 })).toString('base64'))).toEqual({ a: 1 });
  });
});
