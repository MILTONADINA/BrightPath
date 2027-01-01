/**
 * Feature 77 FR-038 test double: what a research write's transaction asks
 * before it writes - the school lock and this session's live second factor.
 */
export function fenceRaw() {
  return {
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    $queryRaw: jest.fn(() =>
      Promise.resolve([
        {
          factor_id: 'factor-1',
          elevated_at: new Date(),
          principal_epoch: 1,
          has_verified_factor: true,
        },
      ]),
    ),
  };
}
