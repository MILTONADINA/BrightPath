import { PENDING_MIGRATION } from './pending-schema.helper';

// File existence of every PENDING_MIGRATION value is enforced by
// scripts/check-applied-schema-deps.mjs: the canonical backend run mounts only
// backend/, so supabase/migrations is unreachable from a jest test.
describe('ASSESSMENT_SOFT_DELETE pending migration', () => {
  it('names the exact migration file the 503 tells operators to apply', () => {
    expect(PENDING_MIGRATION.ASSESSMENT_SOFT_DELETE).toBe(
      '20261018020000_assessment_soft_delete.sql',
    );
  });
});
