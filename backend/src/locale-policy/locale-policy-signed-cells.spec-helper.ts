/**
 * Test fixture only. The owner has signed no applicability cell of these
 * requirement ids, so the shipped table keeps them PENDING and their
 * operations are refused. A spec that proves the whole way of the routes
 * supplies signed cells for its own run and puts the table back afterwards.
 */
import { LOCALE_POLICY_APPLICABILITY } from './locale-policy-operations.catalogue';

export const UNSIGNED_CONTROL_REQUIREMENTS = [
  'BP-JURISDICTION-PROFILE-PUBLISH-001',
  'BP-PRIVACY-LEGAL-HOLD-001',
] as const;

export function withSignedCells(
  requirements: readonly string[] = UNSIGNED_CONTROL_REQUIREMENTS,
): void {
  const shipped = new Map<
    string,
    (typeof LOCALE_POLICY_APPLICABILITY)[string]
  >();
  beforeAll(() => {
    for (const id of requirements) {
      const cells = LOCALE_POLICY_APPLICABILITY[id];
      shipped.set(id, cells);
      LOCALE_POLICY_APPLICABILITY[id] = Object.fromEntries(
        Object.keys(cells).map((criterion) => [criterion, 'APPLIES']),
      );
    }
  });
  afterAll(() => {
    for (const [id, cells] of shipped) LOCALE_POLICY_APPLICABILITY[id] = cells;
  });
}
