import { describe, expect, it } from 'vitest';
import { fmtLate } from './time';

describe('fmtLate', () => {
  it('is exact up to 2 h and says «over 2 h» beyond, so the demo never shows a day-late tow', () => {
    expect(fmtLate(-9 * 60_000)).toBe('9 min');
    expect(fmtLate(-(60 + 3) * 60_000)).toBe('1 h 3 min');
    expect(fmtLate(-120 * 60_000)).toBe('2 h 0 min');
    expect(fmtLate(-(23 * 60 + 53) * 60_000)).toBe('over 2 h');
  });
});
