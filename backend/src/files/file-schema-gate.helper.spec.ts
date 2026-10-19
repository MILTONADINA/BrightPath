import { PendingMigrationException } from '../common/pending-schema.helper';
import { withAppliedFileSchema } from './file-schema-gate.helper';

describe('withAppliedFileSchema (INV-CONTRACT-008)', () => {
  it('passes the result through when the schema is applied', async () => {
    await expect(
      withAppliedFileSchema('File read', async () => 42),
    ).resolves.toBe(42);
  });

  it('turns a missing lifecycle column (Prisma P2022) into a 503 naming the migration', async () => {
    const p2022 = Object.assign(
      new Error('The column `file_records.ingest_state` does not exist'),
      { code: 'P2022' },
    );
    await expect(
      withAppliedFileSchema('File read', async () => {
        throw p2022;
      }),
    ).rejects.toMatchObject({
      constructor: PendingMigrationException,
      migration: '20261018060000_file_ingest_lifecycle.sql',
      feature: 'File read',
    });
  });

  it('propagates every other failure untouched', async () => {
    const genuine = new Error('connection refused');
    await expect(
      withAppliedFileSchema('File read', async () => {
        throw genuine;
      }),
    ).rejects.toBe(genuine);
  });
});
