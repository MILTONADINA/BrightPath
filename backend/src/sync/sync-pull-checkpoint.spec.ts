import { nextPullCheckpoint } from './sync-pull-cursor.helper';

/**
 * FR-017 (BP-OFFLINE-PULL-001): equal timestamps must not lose changes. A row
 * stamped at the pull instant but committed after the checkpoint was captured
 * must still be >= the checkpoint the next pull resumes from.
 */
describe('nextPullCheckpoint (FR-017)', () => {
  const PULL_INSTANT = Date.UTC(2026, 10, 10, 12, 0, 0);

  it('FR-017: the checkpoint is rewound behind the pull instant so an equal-timestamp row is re-delivered', () => {
    const checkpoint = Date.parse(nextPullCheckpoint(PULL_INSTANT));
    expect(checkpoint).toBeLessThan(PULL_INSTANT);
    expect(PULL_INSTANT).toBeGreaterThanOrEqual(checkpoint);
  });

  it('FR-017: a row stamped exactly at the pull instant is not skipped by the next resume', () => {
    const rowUpdatedAt = PULL_INSTANT;
    const resumeFrom = Date.parse(nextPullCheckpoint(PULL_INSTANT));
    // The pull resumes with updated_at > checkpoint; equality must not drop it.
    expect(rowUpdatedAt > resumeFrom).toBe(true);
  });
});
