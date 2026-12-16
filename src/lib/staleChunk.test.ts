import { describe, expect, it } from 'vitest';
import { isStaleChunkError } from './staleChunk';

describe('옛 판 코드 조각 오류', () => {
  it('배포 뒤 없는 조각을 부를 때 나는 오류를 알아본다', () => {
    expect(isStaleChunkError(new TypeError("'text/html' is not a valid JavaScript MIME type."))).toBe(true);
    expect(isStaleChunkError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/Today-abc.js'))).toBe(true);
    expect(isStaleChunkError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isStaleChunkError(new TypeError("Cannot read properties of undefined (reading 'x')"))).toBe(false);
  });
});
