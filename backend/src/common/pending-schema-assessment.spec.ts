import { PENDING_MIGRATION } from './pending-schema.helper';
import * as fs from 'fs';
import * as path from 'path';

describe('ASSESSMENT_SOFT_DELETE pending migration', () => {
  it('names the exact migration file the 503 tells operators to apply', () => {
    expect(PENDING_MIGRATION.ASSESSMENT_SOFT_DELETE).toBe(
      '20261016090000_assessment_soft_delete.sql',
    );
  });

  it('names a migration file that exists in supabase/migrations', () => {
    const dir = path.resolve(__dirname, '../../../supabase/migrations');
    expect(
      fs.existsSync(path.join(dir, PENDING_MIGRATION.ASSESSMENT_SOFT_DELETE)),
    ).toBe(true);
  });
});
