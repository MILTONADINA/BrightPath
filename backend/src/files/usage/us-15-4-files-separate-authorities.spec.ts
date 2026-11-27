/**
 * US-15.4 — Scan, attach, read and clean up files as separate authorities.
 *
 * Cross-cutting behaviour of the files-use slice (attach / read / cleanup):
 * each is its own gated operation and capability, the legacy routes are
 * migrated onto the same services, and the shipped posture is deny-by-default.
 */
import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  DENY_ALL_FILES_USE_GRANTS,
  DURABLE_PROCESS_FILES_USE_CAPABILITIES,
  FILES_USE_PROFILE_OWNER_FILE_001,
} from '../../common/capabilities/durable-process-files-use.capabilities';
import {
  FilesUseProfileGuard,
  FILES_USE_OPERATION_KEY,
} from './files-use-profile.guard';
import { FilesManagementController } from '../files-management.controller';
import { FilesCronController } from '../files-cron.controller';
import { FilesAttachService } from './files-attach.service';
import { PROXY_ONLY_READ_MODE_POLICY } from './files-use-policy';

function contextWith(operation: string | undefined): ExecutionContext {
  const handler = () => undefined;
  if (operation)
    Reflect.defineMetadata(FILES_USE_OPERATION_KEY, operation, handler);
  return {
    getHandler: () => handler,
    getClass: () => class {},
  } as unknown as ExecutionContext;
}

describe('US-15.4 files are scanned, attached, read and cleaned up as separate authorities', () => {
  it('ships with every files-use operation disabled and no capability granted', async () => {
    expect(FILES_USE_PROFILE_OWNER_FILE_001).toEqual({
      attach: false,
      read: false,
      cleanup: false,
    });
    expect(DURABLE_PROCESS_FILES_USE_CAPABILITIES).toEqual([
      'file.attach',
      'file.read',
      'file.cleanup',
    ]);
    for (const capability of DURABLE_PROCESS_FILES_USE_CAPABILITIES) {
      await expect(
        DENY_ALL_FILES_USE_GRANTS.holds({
          capability,
          tenantId: 't',
          organizationId: 'o',
          actorUserId: 'u',
          recordType: 'r',
          recordId: 'i',
          purpose: 'p',
        }),
      ).resolves.toBe(false);
    }
    expect(PROXY_ONLY_READ_MODE_POLICY('anything')).toBe('PROXY');
  });

  it.each(['attach', 'read', 'cleanup'])(
    'the profile gate denies %s with the registered disabled-operation code',
    (operation) => {
      const guard = new FilesUseProfileGuard(
        new Reflector(),
        FILES_USE_PROFILE_OWNER_FILE_001,
      );
      expect(() => guard.canActivate(contextWith(operation))).toThrow(
        expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
      );
    },
  );

  it('enabling one operation does not enable another (separate authorities)', () => {
    const guard = new FilesUseProfileGuard(new Reflector(), {
      attach: false,
      read: true,
      cleanup: false,
    });
    expect(guard.canActivate(contextWith('read'))).toBe(true);
    expect(() => guard.canActivate(contextWith('attach'))).toThrow();
    expect(() => guard.canActivate(contextWith('cleanup'))).toThrow();
  });

  it('a files-use route without an operation gate is refused (fail closed)', () => {
    const guard = new FilesUseProfileGuard(new Reflector(), {
      attach: true,
      read: true,
      cleanup: true,
    });
    expect(() => guard.canActivate(contextWith(undefined))).toThrow();
  });

  it('scanner timeout leaves the object QUARANTINED, so attachment is denied (0401-R01/R02)', async () => {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      file_objects: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'o',
          tenant_id: 't',
          organization_id: 's',
          state: 'QUARANTINED',
          purpose: 'identity_document',
          server_path: 't/s/identity_document/o',
          bytes: BigInt(1),
          checksum: 'e'.repeat(64),
          content_type: 'image/png',
          legal_hold: false,
          created_by: 'u',
        }),
      },
      file_attachments: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(),
    };
    const service = new FilesAttachService(
      prisma as never,
      { attach: true, read: true, cleanup: true },
      { holds: jest.fn().mockResolvedValue(true) },
      [],
    );
    await expect(
      service.attach(
        'o',
        {
          record_ref: { type: 'admission_application', id: 'r' },
          purpose: 'identity_document',
          intent_id: 'i',
        },
        { tenantId: 't', userId: 'u' },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_USABLE });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('legacy GET /files/:id is the FR-010 read envelope (no parallel file API)', async () => {
    const readService = {
      envelope: jest.fn().mockResolvedValue({ mode: 'PROXY' }),
    };
    const controller = new FilesManagementController(
      {} as never,
      readService as never,
    );
    const req = {
      user: {
        tenant_id: '11111111-1111-4111-8111-111111111111',
        sub: '33333333-3333-4333-8333-333333333333',
      },
    };
    await expect(
      controller.getFile('44444444-4444-4444-8444-444444444444', req as never),
    ).resolves.toEqual({ mode: 'PROXY' });
    expect(readService.envelope).toHaveBeenCalledWith(
      '44444444-4444-4444-8444-444444444444',
      { variant: 'original' },
      { tenantId: req.user.tenant_id, userId: req.user.sub },
    );
  });

  it('legacy GET /internal/cron/file-purge runs the FR-008 cleanup, gated as cleanup', async () => {
    const cleanup = {
      runOnce: jest
        .fn()
        .mockResolvedValue({ reconciled: 0, outcome: 'NOTHING_DUE' }),
    };
    const controller = new FilesCronController(cleanup as never);
    await expect(controller.run()).resolves.toMatchObject({
      outcome: 'NOTHING_DUE',
    });
    expect(
      Reflect.getMetadata(
        FILES_USE_OPERATION_KEY,
        FilesCronController.prototype.run,
      ),
    ).toBe('cleanup');
    expect(
      Reflect.getMetadata(
        FILES_USE_OPERATION_KEY,
        FilesManagementController.prototype.getFile,
      ),
    ).toBe('read');
  });
});
