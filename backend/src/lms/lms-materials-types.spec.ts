import { Logger } from '@nestjs/common';
import {
  MATERIAL_DETAIL_CAP,
  MATERIAL_PAGE_CAP,
  warnIfCapped,
} from './lms-materials-types';

// R78: these material reads are bounded by a fixed `take` (no cursor) because
// materials-per-class sits far below the cap in the real domain. The cap itself
// is fine; truncating SILENTLY is not. warnIfCapped makes an (unexpected)
// cap-hit visible in the logs instead of returning a quietly short list.

describe('warnIfCapped', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('returns the rows unchanged and stays silent below the cap', () => {
    const rows = [{ id: 'a' }, { id: 'b' }];
    expect(warnIfCapped(rows, 500, 'listRawForClass')).toBe(rows);
    expect(warn).not.toHaveBeenCalled();
  });

  it('stays silent on an empty result', () => {
    expect(warnIfCapped([], 500, 'listRawForClass')).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('WARNS (naming the cap + context) when the read returns exactly the cap', () => {
    const rows = Array.from({ length: 500 }, (_, i) => ({ id: String(i) }));
    expect(warnIfCapped(rows, 500, 'listRawForCourses')).toBe(rows);
    expect(warn).toHaveBeenCalledTimes(1);
    const msg = String(warn.mock.calls[0][0]);
    expect(msg).toContain('listRawForCourses');
    expect(msg).toContain('500');
    expect(msg).toMatch(/truncat/i);
  });

  it('exposes the caps the query service uses', () => {
    expect(MATERIAL_PAGE_CAP).toBe(500);
    expect(MATERIAL_DETAIL_CAP).toBe(100);
  });
});
