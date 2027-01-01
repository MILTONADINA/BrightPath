/** Stand-in for the elevation store a fresh step-up is read from. */
export const ELEVATION_ROW = () => ({
  factor_id: 'factor-1',
  elevated_at: new Date(),
  principal_epoch: 1,
});

export const isElevationRead = (query: unknown): boolean =>
  JSON.stringify(
    (query as { strings?: readonly string[] } | undefined)?.strings ?? null,
  ).includes('auth_mfa_elevations');
