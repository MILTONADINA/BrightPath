/**
 * Tests for lib/api/rubrics.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchRubrics,
  fetchRubricDetails,
  createRubric,
  updateRubric,
  deleteRubric,
  fetchSubmissionRubricScores,
  saveRubricScore,
  calculateRubricScore,
  RUBRIC_ACTIVE_TOGGLE_AVAILABLE,
} from '@/lib/api/rubrics';

describe('api/rubrics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({ data: { id: 'updated' } });
    mockDelete.mockResolvedValue({});
  });

  // ---- Rubric Queries ----

  it('fetchRubrics calls GET /rubrics with activeOnly param', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'r1', name: 'Essay Rubric' }] });
    const result = await fetchRubrics(undefined, true);
    expect(mockGet).toHaveBeenCalledWith('/rubrics', { params: { activeOnly: true } });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('r1');
  });

  it('fetchRubrics passes undefined activeOnly when not specified', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchRubrics();
    expect(mockGet).toHaveBeenCalledWith('/rubrics', { params: { activeOnly: undefined } });
  });

  it('fetchRubrics propagates failure instead of reporting no rubrics (INV-TRUTH-001)', async () => {
    const failure = new Error('database unavailable');
    mockGet.mockRejectedValue(failure);
    await expect(fetchRubrics()).rejects.toBe(failure);
  });

  it('fetchRubricDetails calls GET /rubrics/:id', async () => {
    const rubric = { id: 'r1', name: 'Essay', criteria: [{ id: 'c1', levels: [] }] };
    mockGet.mockResolvedValue({ data: rubric });
    const result = await fetchRubricDetails('r1');
    expect(mockGet).toHaveBeenCalledWith('/rubrics/r1');
    expect(result.id).toBe('r1');
  });

  // ---- Rubric Mutations ----

  it('createRubric calls POST /rubrics with input', async () => {
    const rubric = { id: 'r1', name: 'Lab Rubric', max_points: 100 };
    mockPost.mockResolvedValue({ data: rubric });
    const result = await createRubric({ name: 'Lab Rubric', max_points: 100 });
    expect(mockPost).toHaveBeenCalledWith('/rubrics', expect.objectContaining({ name: 'Lab Rubric', max_points: 100 }));
    expect(result.id).toBe('r1');
  });

  it('updateRubric calls PATCH /rubrics/:id with updates', async () => {
    const updated = { id: 'r1', name: 'Updated Rubric', max_points: 50 };
    mockPatch.mockResolvedValue({ data: updated });
    const result = await updateRubric('r1', { name: 'Updated Rubric', max_points: 50 });
    expect(mockPatch).toHaveBeenCalledWith('/rubrics/r1', { name: 'Updated Rubric', max_points: 50 });
    expect(result.name).toBe('Updated Rubric');
  });

  it('updateRubric strips is_active (no backing column until owner migration)', async () => {
    await updateRubric('r1', { name: 'X', is_active: true });
    const payload = mockPatch.mock.calls[0][1] as Record<string, unknown>;
    expect(payload).not.toHaveProperty('is_active');
    expect(payload).toEqual({ name: 'X' });
  });

  it('keeps the active toggle owner-gated until the migration lands', () => {
    expect(RUBRIC_ACTIVE_TOGGLE_AVAILABLE).toBe(false);
  });

  it('deleteRubric calls DELETE /rubrics/:id', async () => {
    await deleteRubric('r1');
    expect(mockDelete).toHaveBeenCalledWith('/rubrics/r1');
  });

  // ---- Rubric Scoring ----

  it('fetchSubmissionRubricScores calls GET /rubrics/submissions/:id/scores', async () => {
    const scores = [{ id: 'sc1', points_awarded: 8 }];
    mockGet.mockResolvedValue({ data: scores });
    const result = await fetchSubmissionRubricScores('sub1');
    expect(mockGet).toHaveBeenCalledWith('/rubrics/submissions/sub1/scores');
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('sc1');
  });

  it('saveRubricScore calls POST /rubrics/submissions/:id/scores', async () => {
    const score = { id: 'sc1', submission_id: 'sub1', criteria_id: 'cr1', points_awarded: 10 };
    mockPost.mockResolvedValue({ data: score });
    const result = await saveRubricScore({
      submission_id: 'sub1',
      criteria_id: 'cr1',
      level_id: 'lv1',
      points_awarded: 10,
      feedback: 'good',
    });
    // submission_id is a route param, not a body field — the backend DTO
    // whitelists only criteria_id/level_id/points_awarded/feedback and would
    // 400 on an extra submission_id key.
    expect(mockPost).toHaveBeenCalledWith('/rubrics/submissions/sub1/scores', {
      criteria_id: 'cr1',
      level_id: 'lv1',
      points_awarded: 10,
      feedback: 'good',
    });
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(body).not.toHaveProperty('submission_id');
    expect(result.id).toBe('sc1');
  });

  it('calculateRubricScore calls GET /rubrics/submissions/:id/calculate and returns totalScore', async () => {
    mockGet.mockResolvedValue({ data: { totalScore: 87 } });
    const result = await calculateRubricScore('sub1');
    expect(mockGet).toHaveBeenCalledWith('/rubrics/submissions/sub1/calculate');
    expect(result).toBe(87);
  });
});
