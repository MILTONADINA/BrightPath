import { describe, expect, it } from 'vitest';
import { createBulkImportUploadIntent } from '@/components/import/bulk-import/useImportWizard/helpers';

describe('createBulkImportUploadIntent', () => {
  it('gives a new selection of the same file a distinct intent identity', () => {
    const digest = 'a'.repeat(64);

    expect(createBulkImportUploadIntent(digest, 'selection-one')).not.toBe(
      createBulkImportUploadIntent(digest, 'selection-two'),
    );
  });

  it('keeps one selected upload intent stable for exact request retries', () => {
    const intent = createBulkImportUploadIntent('a'.repeat(64), 'selection-one');

    expect(intent).toBe(`${'a'.repeat(64)}:selection-one`);
  });
});
