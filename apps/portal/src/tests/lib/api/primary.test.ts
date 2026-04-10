/**
 * Tests for lib/api/primary.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  fetchReadingLevelsWithStudents,
  recordReadingAssessment,
  getReadingLevelStats,
} from '@/lib/api/primary';

describe('api/primary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
  });

  // ---- fetchReadingLevelsWithStudents ----

  it('fetchReadingLevelsWithStudents calls GET /primary/reading-levels', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 's1',
          first_name: 'Aisha',
          last_name: 'Mwangi',
          class_id: 'c1',
          reading_level: 'B',
          fluency_wpm: 60,
          accuracy_percent: 92,
          last_assessment: '2026-01-10',
        },
        {
          id: 's2',
          first_name: 'Brian',
          last_name: 'Otieno',
          class_id: 'c1',
          reading_level: 'A',
          fluency_wpm: 45,
          accuracy_percent: 85,
          last_assessment: null,
        },
      ],
    });
    const result = await fetchReadingLevelsWithStudents();
    expect(mockGet).toHaveBeenCalledWith('/primary/reading-levels', { params: { classId: undefined } });
    expect(result).toHaveLength(2);
    expect(result[0].reading_level).toBe('B');
    expect(result[1].last_assessment).toBeNull();
  });

  it('fetchReadingLevelsWithStudents passes classId filter when provided', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchReadingLevelsWithStudents(undefined, 'class1');
    expect(mockGet).toHaveBeenCalledWith('/primary/reading-levels', {
      params: { classId: 'class1' },
    });
  });

  it('fetchReadingLevelsWithStudents ignores tenantId (JWT-derived)', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 's3', reading_level: 'C' }] });
    await fetchReadingLevelsWithStudents('any-tenant-id', 'class2');
    // tenantId is ignored; only classId is passed
    expect(mockGet).toHaveBeenCalledWith('/primary/reading-levels', {
      params: { classId: 'class2' },
    });
  });

  // ---- recordReadingAssessment ----

  it('recordReadingAssessment posts to /primary/students/:id/reading-assessment', async () => {
    await recordReadingAssessment('s1', {
      reading_level: 'C',
      fluency_wpm: 75,
      accuracy_percent: 95,
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/primary/students/s1/reading-assessment',
      { reading_level: 'C', fluency_wpm: 75, accuracy_percent: 95 }
    );
  });

  it('recordReadingAssessment works with only reading_level (optional wpm/accuracy)', async () => {
    await recordReadingAssessment('s2', { reading_level: 'A' });
    expect(mockPost).toHaveBeenCalledWith(
      '/primary/students/s2/reading-assessment',
      { reading_level: 'A' }
    );
  });

  // ---- getReadingLevelStats ----

  it('getReadingLevelStats calls GET /primary/reading-levels/stats without classId', async () => {
    mockGet.mockResolvedValue({
      data: {
        averageFluency: 65,
        averageAccuracy: 89,
        levelDistribution: { A: 5, B: 10, C: 8, D: 3 },
      },
    });
    const result = await getReadingLevelStats();
    expect(mockGet).toHaveBeenCalledWith('/primary/reading-levels/stats', {
      params: { classId: undefined },
    });
    expect(result.averageFluency).toBe(65);
    expect(result.levelDistribution['B']).toBe(10);
  });

  it('getReadingLevelStats passes classId when provided', async () => {
    mockGet.mockResolvedValue({
      data: {
        averageFluency: 70,
        averageAccuracy: 91,
        levelDistribution: { A: 2, B: 8, C: 5 },
      },
    });
    const result = await getReadingLevelStats('class1');
    expect(mockGet).toHaveBeenCalledWith('/primary/reading-levels/stats', {
      params: { classId: 'class1' },
    });
    expect(result.averageAccuracy).toBe(91);
  });
});
