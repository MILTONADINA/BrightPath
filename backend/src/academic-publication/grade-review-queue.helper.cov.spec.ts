import { loadReviewsByLearner } from './grade-review-queue.helper';

describe('loadReviewsByLearner', () => {
  it('groups reviews by learner and keeps the note', async () => {
    const decided = new Date('2026-11-01T00:00:00Z');
    const db = {
      grade_reviews: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'rev-1',
            kind: 'MODERATION',
            outcome: 'PASS',
            reviewer_id: 'user-1',
            note: 'checked',
            conflict_declared: false,
            base_version: 1,
            result_version_id: 'ver-1',
            decided_at: decided,
            grade_versions: { learner_id: 'learner-1' },
          },
        ]),
      },
    };
    const grouped = await loadReviewsByLearner(
      db as never,
      { tenantId: 'tenant-1', organizationId: 'org-1' } as never,
      'assessment-1',
      ['learner-1'],
    );
    expect(grouped.get('learner-1')).toEqual([
      expect.objectContaining({
        id: 'rev-1',
        note: 'checked',
        decided_at: decided.toISOString(),
      }),
    ]);
    expect(db.grade_reviews.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
        }),
        orderBy: { decided_at: 'desc' },
      }),
    );
  });
});
