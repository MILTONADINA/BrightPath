import { readFileSync } from 'fs';
import { join } from 'path';

describe('assessments soft-delete index', () => {
  const sql = readFileSync(
    join(
      __dirname,
      '../../../supabase/migrations/20261016090000_assessment_soft_delete.sql',
    ),
    'utf8',
  );
  const schema = readFileSync(
    join(__dirname, '../../prisma/schema.prisma'),
    'utf8',
  );

  it('uses a tenant-scoped partial index over live rows', () => {
    expect(sql).toMatch(
      /CREATE INDEX IF NOT EXISTS idx_assessments_live_tenant\s+ON public\.assessments \(tenant_id\)\s+WHERE deleted_at IS NULL;/,
    );
    expect(sql).not.toMatch(/idx_assessments_deleted_at/);
  });

  it('does not mirror a plain deleted_at index in schema.prisma', () => {
    expect(schema).not.toContain('idx_assessments_deleted_at');
  });
});
