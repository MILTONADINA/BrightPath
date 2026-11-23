/**
 * INV-AUTHZ-046: roster choices come only from the grant-scoped options read and
 * follow its section cursor; a cut-short list is reported, never silent.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));

import { fetchRosterOptions } from '@/lib/api/learner-batches';

const SCHOOL = '11111111-1111-4111-8111-111111111111';
const YEAR = '22222222-2222-4222-8222-222222222222';
const year = { id: YEAR, name: '2026', start_date: '2026-01-05', end_date: '2026-12-04', is_current: true };
const section = (id: string) => ({ id, name: id, grade_level_id: null, academic_year_id: YEAR, capacity: 40 });
const page = (ids: string[], next: string | null) => ({
  data: { academic_years: [year], academic_years_truncated: false, class_sections: ids.map(section), class_sections_next_cursor: next },
});

describe('INV-AUTHZ-046 fetchRosterOptions', () => {
  beforeEach(() => http.get.mockReset());

  it('INV-AUTHZ-046 reads one school (and period) from the options route only', async () => {
    http.get.mockResolvedValueOnce(page(['a'], null));
    const result = await fetchRosterOptions(SCHOOL, YEAR);
    expect(http.get).toHaveBeenCalledTimes(1);
    expect(http.get).toHaveBeenCalledWith('/enrollments/batches/options', {
      params: { organization_id: SCHOOL, academic_year_id: YEAR },
    });
    expect(result.class_sections.map((s) => s.id)).toEqual(['a']);
    expect(result.class_sections_truncated).toBe(false);
  });

  it('INV-AUTHZ-046 follows the section cursor and keeps the school on every page', async () => {
    http.get.mockResolvedValueOnce(page(['a', 'b'], 'b')).mockResolvedValueOnce(page(['c'], null));
    const result = await fetchRosterOptions(SCHOOL, YEAR);
    expect(http.get).toHaveBeenNthCalledWith(2, '/enrollments/batches/options', {
      params: { organization_id: SCHOOL, academic_year_id: YEAR, sections_after: 'b' },
    });
    expect(result.class_sections.map((s) => s.id)).toEqual(['a', 'b', 'c']);
    expect(result.class_sections_truncated).toBe(false);
  });

  it('INV-AUTHZ-046 stops at the page limit and reports the list as cut short', async () => {
    http.get.mockImplementation((...args: unknown[]) => {
      const after = (args[1] as { params?: { sections_after?: string } } | undefined)?.params?.sections_after;
      return Promise.resolve(page([`s${after ?? 0}`], `${Number(after ?? 0) + 1}`));
    });
    const result = await fetchRosterOptions(SCHOOL);
    expect(http.get).toHaveBeenCalledTimes(20);
    expect(result.class_sections).toHaveLength(20);
    expect(result.class_sections_truncated).toBe(true);
  });
});
