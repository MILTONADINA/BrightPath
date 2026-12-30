import { Logger } from '@nestjs/common';
import {
  FIRST_SCHOOL_PORTAL_V1,
  STORAGE_LIFECYCLE_STATES,
  advanceStorageLifecycle,
  assertStorageUploadAdmitted,
  insertOrCompensate,
  reportStorageObject,
  type StorageBucket,
  type StorageObjectLifecycleFacts,
} from './storage-object';
import { DomainException } from './errors/domain.exception';
import { draftRestoreVerdict } from './ux/ux-draft-file.helper';

describe('insertOrCompensate storage cleanup', () => {
  const bucket = (remove: jest.Mock): StorageBucket =>
    ({ remove }) as unknown as StorageBucket;

  it('reports a resolved cleanup error while preserving the insert failure', async () => {
    const insertError = new Error('database unavailable');
    const remove = jest
      .fn()
      .mockResolvedValue({ error: { message: 'storage unavailable' } });
    const logger = { warn: jest.fn() } as unknown as Logger;

    await expect(
      insertOrCompensate(
        bucket(remove),
        'tenant/documents/report.pdf',
        async () => {
          throw insertError;
        },
        logger,
      ),
    ).rejects.toBe(insertError);

    expect(remove).toHaveBeenCalledWith(['tenant/documents/report.pdf']);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('storage unavailable'),
    );
  });

  it('does not report a cleanup failure when storage confirms success', async () => {
    const remove = jest.fn().mockResolvedValue({ error: null });
    const logger = { warn: jest.fn() } as unknown as Logger;

    await expect(
      insertOrCompensate(
        bucket(remove),
        'tenant/documents/report.pdf',
        () => {
          throw new Error('database unavailable');
        },
        logger,
      ),
    ).rejects.toThrow('database unavailable');

    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('reports a missing mutation outcome instead of assuming cleanup', async () => {
    const remove = jest.fn().mockResolvedValue(undefined);
    const logger = { warn: jest.fn() } as unknown as Logger;

    await expect(
      insertOrCompensate(
        bucket(remove),
        'tenant/documents/report.pdf',
        () => {
          throw new Error('database unavailable');
        },
        logger,
      ),
    ).rejects.toThrow('database unavailable');

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('storage returned no observable result'),
    );
  });
});

/**
 * Feature 40 D4 anchor (features/feature-40-ux-accessibility.md, Test
 * Coverage Map). Per the Anchor scope notes this proves only the server
 * facet: an object is not reported attached before quarantine, scan and use
 * authorization; uploads and drafts are a denial/absence case in
 * FIRST_SCHOOL_PORTAL_V1 (FR-007). The client restart/progress rendering is
 * the D3 Vitest case.
 */
describe('BPA-UX-ACCESSIBILITY D4', () => {
  const SCANNER = 'a'.repeat(64);
  const base: StorageObjectLifecycleFacts = {
    transfer: { bytes_received: 512, bytes_expected: 1024, protocol: 'tus' },
    quarantined_at: null,
    scan: null,
    use_authorization: null,
    attached_at: null,
  };
  const quarantined = { ...base, quarantined_at: '2026-11-12T08:00:00.000Z' };
  const scanned = {
    ...quarantined,
    scan: {
      verdict: 'CLEAN' as const,
      scanned_at: '2026-11-12T08:00:05.000Z',
      scanner_digest: SCANNER,
    },
  };
  const authorized = {
    ...scanned,
    use_authorization: {
      operation_id: 'documents.attach',
      authorized_at: '2026-11-12T08:00:06.000Z',
    },
  };
  const attached = { ...authorized, attached_at: '2026-11-12T08:00:07.000Z' };

  it('BP-UX-DRAFT-FILE-AC-001: restart restores only the promised encrypted draft; attached never shown before scan', () => {
    // Given a transfer in progress: progress is shown, attached is not, and
    // resume is not offered for an unproven protocol.
    const transferring = reportStorageObject(base);
    expect(transferring).toEqual({
      state: 'UPLOADING',
      label_key: 'files.state.uploading',
      attached: false,
      progress_percent: 50,
      resume_offered: false,
      inconsistent: false,
    });
    // Every byte received is still not an attachment.
    const allBytes = reportStorageObject({
      ...base,
      transfer: { ...base.transfer, bytes_received: 1024 },
    });
    expect(allBytes.state).toBe('UPLOADING');
    expect(allBytes.attached).toBe(false);
    expect(allBytes.progress_percent).toBe(100);

    // The four post-transfer states are distinct and ordered; only the last
    // one reports attached, and only its label says attached.
    const walk = [quarantined, scanned, authorized, attached].map(
      reportStorageObject,
    );
    expect(walk.map((r) => r.state)).toEqual([
      'QUARANTINED',
      'SCANNED',
      'AUTHORIZED',
      'ATTACHED',
    ]);
    expect(walk.map((r) => r.attached)).toEqual([false, false, false, true]);
    expect(walk.map((r) => r.label_key)).toEqual([
      'files.state.checking',
      'files.state.checking',
      'files.state.checking',
      'files.state.attached',
    ]);
    expect(
      walk.every(
        (r) => r.inconsistent === false && r.progress_percent === null,
      ),
    ).toBe(true);

    // A recorded attachment without its prerequisites is never reported
    // attached: missing scan, pending scan, scan without scanner digest, scan
    // before quarantine, missing use authorization, authorization before scan.
    const claimedEarly: StorageObjectLifecycleFacts[] = [
      { ...base, attached_at: attached.attached_at },
      { ...quarantined, attached_at: attached.attached_at },
      { ...attached, scan: { ...scanned.scan, verdict: 'PENDING' } },
      { ...attached, scan: { ...scanned.scan, scanner_digest: null } },
      {
        ...attached,
        scan: { ...scanned.scan, scanned_at: '2026-11-12T07:59:00.000Z' },
      },
      { ...scanned, attached_at: attached.attached_at },
      {
        ...attached,
        use_authorization: {
          operation_id: 'documents.attach',
          authorized_at: '2026-11-12T08:00:01.000Z',
        },
      },
      {
        ...attached,
        use_authorization: {
          operation_id: '',
          authorized_at: '2026-11-12T08:00:06.000Z',
        },
      },
      { ...attached, attached_at: '2026-11-12T08:00:05.500Z' },
    ];
    for (const facts of claimedEarly) {
      const report = reportStorageObject(facts);
      expect(report.attached).toBe(false);
      expect(report.state).not.toBe('ATTACHED');
      expect(report.label_key).not.toBe('files.state.attached');
      expect(report.inconsistent).toBe(true);
    }
    // A failed scan rejects the object even if an attachment was recorded.
    for (const verdict of ['INFECTED', 'UNSCANNABLE'] as const) {
      const rejected = reportStorageObject({
        ...attached,
        scan: { ...scanned.scan, verdict },
      });
      expect(rejected).toMatchObject({
        state: 'REJECTED',
        attached: false,
        label_key: 'files.state.rejected',
      });
    }

    // No step may be skipped.
    expect(advanceStorageLifecycle('UPLOADING', 'QUARANTINED')).toBe(
      'QUARANTINED',
    );
    expect(() => advanceStorageLifecycle('UPLOADING', 'ATTACHED')).toThrow(
      TypeError,
    );
    expect(() => advanceStorageLifecycle('QUARANTINED', 'AUTHORIZED')).toThrow(
      TypeError,
    );
    expect(() => advanceStorageLifecycle('SCANNED', 'ATTACHED')).toThrow(
      TypeError,
    );
    expect(() => advanceStorageLifecycle('ATTACHED', 'QUARANTINED')).toThrow(
      TypeError,
    );
    expect(STORAGE_LIFECYCLE_STATES).toEqual(
      expect.arrayContaining([
        'QUARANTINED',
        'SCANNED',
        'AUTHORIZED',
        'ATTACHED',
      ]),
    );

    // FR-007: FIRST_SCHOOL_PORTAL_V1 enables no uploads (OWNER-FILE-001):
    // the denial path is a typed 403, not a silent no-op.
    expect(() => assertStorageUploadAdmitted(FIRST_SCHOOL_PORTAL_V1)).toThrow(
      DomainException,
    );
    expect(() => assertStorageUploadAdmitted(FIRST_SCHOOL_PORTAL_V1)).toThrow(
      expect.objectContaining({ code: 'OPERATION.NOT_PERMITTED' }),
    );
    expect(() => assertStorageUploadAdmitted('UNKNOWN_PROFILE')).toThrow(
      DomainException,
    );

    // After a restart only a PROMISED encrypted partitioned draft is
    // restored; V1 promises no draft journey, so even an encrypted draft of
    // the same principal, tenant and school is not restored (absence case).
    const partition = {
      principal_id: 'p-1',
      tenant_id: 't-1',
      school_id: 's-1',
    };
    expect(
      draftRestoreVerdict(
        FIRST_SCHOOL_PORTAL_V1,
        { journey_id: 'attendance.register', partition, encrypted: true },
        partition,
      ),
    ).toEqual({ restore: false, reason: 'not_promised' });
  });
});
