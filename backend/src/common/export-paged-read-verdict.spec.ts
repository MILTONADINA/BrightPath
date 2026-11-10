import {
  SNAPSHOT_CONFLICT_LABEL,
  verdictForPagedRead,
  type PagedReadPage,
} from './export-paged-read-verdict.helper';

/**
 * FR-007 (BPB-API-COHORT-EXPORT, BP-EXPORT-GENERATE-001): a correction during
 * generation yields a typed conflict or the frozen cohort, never mixed-source
 * bytes; truncation evidence is recorded and a capped result is partial.
 */

const page = (overrides: Partial<PagedReadPage> = {}): PagedReadPage => ({
  snapshotDigest: 'sha256-p1',
  readDigest: 'sha256-p1',
  rowCount: 50,
  ...overrides,
});

describe('FR-007 paged reads of a frozen cohort', () => {
  it('FR-007 an unchanged read of every page is complete and records row count evidence', () => {
    const result = verdictForPagedRead({
      snapshotRowCount: 100,
      pages: [
        page(),
        page({ snapshotDigest: 'sha256-p2', readDigest: 'sha256-p2' }),
      ],
      rowCap: 5000,
    });
    expect(result).toEqual({
      verdict: 'COMPLETE',
      truncation: { truncated: false, rowCount: 100, rowCap: 5000 },
    });
  });

  it('FR-007 a source row corrected during generation is a typed conflict, never a mixed read', () => {
    const result = verdictForPagedRead({
      snapshotRowCount: 100,
      pages: [
        page(),
        page({
          snapshotDigest: 'sha256-p2',
          readDigest: 'sha256-p2-corrected',
        }),
      ],
      rowCap: 5000,
    });
    expect(result.verdict).toBe('CONFLICT');
    expect(result.conflictLabel).toBe(SNAPSHOT_CONFLICT_LABEL);
    expect(result.conflictLabel).toBe('EXPORT.SNAPSHOT.CONFLICT');
  });

  it('FR-007 rows added or removed between snapshot and read are a typed conflict', () => {
    const result = verdictForPagedRead({
      snapshotRowCount: 100,
      pages: [page({ rowCount: 49 })],
      rowCap: 5000,
    });
    expect(result.verdict).toBe('CONFLICT');
  });

  it('FR-007 a read over the row cap is labelled partial with truncation evidence, never complete', () => {
    const result = verdictForPagedRead({
      snapshotRowCount: 120,
      pages: [
        page({ rowCount: 60 }),
        page({
          rowCount: 60,
          snapshotDigest: 'sha256-p2',
          readDigest: 'sha256-p2',
        }),
      ],
      rowCap: 100,
    });
    expect(result).toEqual({
      verdict: 'PARTIAL',
      truncation: { truncated: true, rowCount: 120, rowCap: 100 },
    });
  });
});
