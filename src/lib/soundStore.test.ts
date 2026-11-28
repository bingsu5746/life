import { describe, expect, it } from 'vitest';
import { middleRange } from './soundStore';

describe('시험장 소리 가운데 구간', () => {
  it('30분 이상이면 앞뒤 10분을 뺀다', () => {
    expect(middleRange(3600)).toEqual([600, 3000]);
    expect(middleRange(1800)).toEqual([600, 1200]);
  });
  it('30분이 안 되면 앞뒤 20%씩만 뺀다', () => {
    expect(middleRange(1000)).toEqual([200, 800]);
  });
  it('길이를 모르면 구간 없음', () => {
    expect(middleRange(NaN)).toEqual([0, 0]);
    expect(middleRange(Infinity)).toEqual([0, 0]);
  });
});
