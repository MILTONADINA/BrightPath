import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get } }));

import {
  fetchEffectiveGradeScale,
  fetchGradeScaleSnapshot,
} from '@/lib/api/grades/grade-scale';
import { letterFromScale } from '@/lib/grades/letter-from-scale';
import { letterFromScale as studentLetter } from '@/pages/student/gradeUtils';
import { letterFromScale as parentLetter } from '@/components/parent/GradesSummary.helpers';

const band = (grade: string, min_score: number, max_score: number) => ({
  grade, min_score, max_score, points: 1, description: null, is_active: true,
});

beforeEach(() => { get.mockReset(); });

describe('INV-CONTRACT-004 grade-scale wire decoding', () => {
  it.each([fetchEffectiveGradeScale, fetchGradeScaleSnapshot])(
    '%s accepts the server array, including nullable descriptions and an empty scale',
    async (fetch) => {
      get.mockResolvedValue({ data: [band('MERIT', 63, 100)] });
      await expect(fetch()).resolves.toEqual([{ ...band('MERIT', 63, 100), description: '' }]);
      get.mockResolvedValue({ data: [] });
      await expect(fetch()).resolves.toEqual([]);
    },
  );

  it.each([
    null,
    {},
    { success: true, data: [] },
    { data: [], meta: { total: 0 } },
    [null],
    [{ grade: 'invented' }],
    [{ ...band('MERIT', 63, 100), min_score: '63' }],
    [{ ...band('MERIT', 63, 100), points: Number.NaN }],
    [{ ...band('MERIT', 63, 100), is_active: 'false' }],
  ])('rejects a malformed success instead of fabricating an empty scale: %j', async (payload) => {
    get.mockResolvedValue({ data: payload });
    await expect(fetchEffectiveGradeScale()).rejects.toThrow('Invalid grade scale response');
    await expect(fetchGradeScaleSnapshot()).rejects.toThrow('Invalid grade scale response');
  });

  it('propagates a failed authoritative read', async () => {
    const failure = new Error('backend unavailable');
    get.mockRejectedValue(failure);
    await expect(fetchEffectiveGradeScale()).rejects.toBe(failure);
    await expect(fetchGradeScaleSnapshot()).rejects.toBe(failure);
  });
});

describe('INV-CONTRACT-006 server-owned grade bands', () => {
  it('uses the effective endpoint and derives parent and student letters from changing server bands', async () => {
    for (const threshold of [37, 63, 81]) {
      get.mockResolvedValue({ data: [
        band(`TENANT-${threshold}`, threshold, 100),
        band('TENANT-FLOOR', 0, threshold - 1),
      ] });
      const bands = await fetchEffectiveGradeScale();
      expect(get).toHaveBeenLastCalledWith('/grading/scale/effective');
      expect(studentLetter).toBe(letterFromScale);
      expect(parentLetter).toBe(letterFromScale);
      for (const letter of [studentLetter, parentLetter]) {
        expect(letter(threshold, bands)).toBe(`TENANT-${threshold}`);
        expect(letter(threshold - 1, bands)).toBe('TENANT-FLOOR');
        expect(letter(100, [])).toBeNull();
      }
    }
  });
});
