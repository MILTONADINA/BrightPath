import { readFileSync } from 'fs';
import { join } from 'path';

// The migration SQL lives outside the backend-only canonical mount; it is
// asserted by scripts/assessment-soft-delete-migration.test.mjs.
describe('assessments soft-delete index', () => {
  const schema = readFileSync(
    join(__dirname, '../../prisma/schema.prisma'),
    'utf8',
  );

  it('does not mirror a plain deleted_at index in schema.prisma', () => {
    expect(schema).not.toContain('idx_assessments_deleted_at');
  });

  it('does not declare the partial live-row index as a Prisma @@index', () => {
    expect(schema).not.toMatch(/@@index\([^)]*idx_assessments_live_tenant/);
  });
});
