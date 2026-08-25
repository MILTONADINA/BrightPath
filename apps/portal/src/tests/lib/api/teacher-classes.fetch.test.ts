import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import { fetchMappedTeacherClasses } from '@/lib/api/teacher-classes.fetch';

describe('fetchMappedTeacherClasses', () => {
  beforeEach(() => vi.clearAllMocks());

  it('maps an authoritative nonzero student count', async () => {
    mockGet.mockResolvedValue({
      data: [{
        id: 'entry-1',
        class_section_id: 'section-1',
        class_sections: { id: 'section-1', name: 'A' },
      }],
    });
    mockPost.mockResolvedValue({ data: { 'section-1': 23 } });

    const rows = await fetchMappedTeacherClasses();

    expect(rows[0].studentCount).toBe(23);
  });

  it('propagates a count outage instead of reporting zero enrolment', async () => {
    mockGet.mockResolvedValue({
      data: [{
        id: 'entry-1',
        class_section_id: 'section-1',
        class_sections: { id: 'section-1', name: 'A' },
      }],
    });
    mockPost.mockRejectedValue(new Error('count unavailable'));

    await expect(fetchMappedTeacherClasses()).rejects.toThrow(
      'count unavailable',
    );
  });
});
