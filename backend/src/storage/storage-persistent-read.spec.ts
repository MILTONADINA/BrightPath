import { NotFoundException } from '@nestjs/common';
import { signedReadTarget } from '../files/files-download.helper';
import { StorageService } from './storage.service';
import { StorageFilesService } from './storage-files.service';
import {
  buildPersistentRead,
  readCases,
  path,
  promotedPath,
  caller,
  sharedResourceId,
  operations,
} from './storage-persistent-read.spec-helper';

// SEC-014 / INV-AUTHZ-055 / API-FILE-AC-003: upload TTL is not read authority.
describe('persistent storage read authority', () => {
  afterEach(() => jest.useRealTimers());
  it.each(operations)(
    'binds the CURRENT file to the resource school even for a multi-school caller (%s)',
    async (operation) => {
      const b = await buildPersistentRead();
      b.reservation.expires_at = new Date('2099-01-01');
      b.record.organization_id = 'school-b';
      const multiSchool = {
        ...caller,
        scope: { tenantWide: false, organizationIds: ['school-a', 'school-b'] },
      };
      try {
        const result =
          operation === 'download'
            ? b.module
                .get(StorageFilesService)
                .download(multiSchool, { sharedResourceId })
            : b.module
                .get(StorageService)
                .createSignedUrl(multiSchool, { sharedResourceId });
        await expect(result).rejects.toThrow(
          new NotFoundException('Resource not found'),
        );
        expect(b.from).not.toHaveBeenCalled();
      } finally {
        await b.module.close();
      }
    },
  );
  it.each(
    readCases.flatMap((read) =>
      ['hour', 'year'].map((age) => ({ ...read, age })),
    ),
  )(
    'reads a USABLE file one $age after reservation expiry via $reference $operation',
    async ({ reference, operation, age }) => {
      jest.useFakeTimers({
        now: new Date(
          age === 'hour' ? '2025-01-01T01:10:00Z' : '2026-01-01T00:10:00Z',
        ),
      });
      const b = await buildPersistentRead();
      try {
        await expect(b.read(operation, reference)).resolves.toBeDefined();
        expect(b.reservationRead.mock.calls[0][0].where).not.toHaveProperty(
          'expires_at',
        );
        expect(b.recordRead).toHaveBeenCalledTimes(1);
        expect(b.from).toHaveBeenCalledWith('file-promoted');
      } finally {
        await b.module.close();
      }
    },
  );
  it.each(
    readCases.flatMap((read) =>
      ['unconfirmed', 'foreign tenant', 'foreign school'].map((reason) => ({
        ...read,
        reason,
      })),
    ),
  )(
    'keeps $reason reservation indistinguishable from absent via $reference $operation',
    async ({ reference, operation, reason }) => {
      const b = await buildPersistentRead();
      if (reason === 'unconfirmed') b.reservation.consumed_at = null;
      if (reason === 'foreign tenant') b.reservation.tenant_id = 'tenant-b';
      if (reason === 'foreign school')
        b.reservation.organization_id = 'school-b';
      try {
        await expect(b.read(operation, reference)).rejects.toThrow(
          new NotFoundException('Resource not found'),
        );
        expect(b.from).not.toHaveBeenCalled();
      } finally {
        await b.module.close();
      }
    },
  );
  it.each(
    readCases.flatMap((read) =>
      ['school changed', 'tenant changed', 'deleted', 'quarantined'].map(
        (reason) => ({ ...read, reason }),
      ),
    ),
  )(
    'rechecks CURRENT file record ($reason) via $reference $operation',
    async ({ reference, operation, reason }) => {
      const b = await buildPersistentRead();
      b.reservation.expires_at = new Date('2099-01-01');
      if (reason === 'school changed') b.record.organization_id = 'school-b';
      if (reason === 'tenant changed') b.record.tenant_id = 'tenant-b';
      if (reason === 'deleted') b.record.deleted_at = new Date();
      if (reason === 'quarantined') b.record.lifecycle_state = 'QUARANTINED';
      try {
        await expect(b.read(operation, reference)).rejects.toThrow(
          new NotFoundException('Resource not found'),
        );
        expect(b.from).not.toHaveBeenCalled();
      } finally {
        await b.module.close();
      }
    },
  );
});

describe('promoted-only storage reads', () => {
  it('does not turn a legacy promoted_path into an uploads read capability', () => {
    expect(
      signedReadTarget({
        lifecycle_state: 'USABLE',
        promoted_object_ref: null,
        promoted_digest: null,
        verified_digest: null,
        promoted_path: 'tenant-a/promoted/legacy',
      }),
    ).toBeUndefined();
  });
  it.each(readCases)(
    'uses the SAME FilesService target, never overwritten staging via $reference $operation',
    async ({ reference, operation }) => {
      const b = await buildPersistentRead();
      b.reservation.expires_at = new Date('2099-01-01');
      b.objects.set(
        `uploads:${path}`,
        'attacker replaced staging after confirmation',
      );
      try {
        const result = await b.read(operation, reference);
        const target = signedReadTarget(b.record);
        expect(target).toEqual({ bucket: 'file-promoted', path: promotedPath });
        expect(b.from).toHaveBeenCalledWith('file-promoted');
        expect(b.from).not.toHaveBeenCalledWith('uploads');
        if ('buffer' in result)
          expect(result.buffer.toString()).toBe('verified promoted bytes');
        else
          expect(result.signedUrl).toBe(
            `https://fixture.invalid/file-promoted/${promotedPath}`,
          );
      } finally {
        await b.module.close();
      }
    },
  );
  it.each(
    readCases.flatMap((read) =>
      [
        'missing',
        'digest mismatch',
        'unsafe promoted key',
        'legacy promoted path',
      ].map((reason) => ({ ...read, reason })),
    ),
  )(
    'refuses $reason without a provider call via $reference $operation',
    async ({ reference, operation, reason }) => {
      const b = await buildPersistentRead();
      b.reservation.expires_at = new Date('2099-01-01');
      if (reason === 'missing' || reason === 'legacy promoted path')
        b.record.promoted_object_ref = null;
      if (reason === 'legacy promoted path')
        b.record.promoted_path = 'tenant-a/promoted/legacy';
      if (reason === 'digest mismatch') b.record.promoted_digest = 'other';
      if (reason === 'unsafe promoted key')
        b.record.promoted_object_ref = 'tenant-b/stolen';
      try {
        await expect(b.read(operation, reference)).rejects.toThrow(
          new NotFoundException('Resource not found'),
        );
        expect(b.from).not.toHaveBeenCalled();
      } finally {
        await b.module.close();
      }
    },
  );
});
