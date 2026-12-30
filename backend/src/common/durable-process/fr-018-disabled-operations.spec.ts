/**
 * FR-018 (feature 15): file, announcement and message operations stay
 * unavailable in a profile that does not enable them (OWNER-FILE-001,
 * LB-07-COMMS); a compiled-but-not-enabled operation is still denied by the
 * release-admission guard BEFORE any domain read (the guard is the first
 * guard on its controller, ahead of SupabaseGuard/RolesGuard role-row reads
 * and the global idempotency reservation), and again by each service entry
 * point before it touches Prisma.
 */
import 'reflect-metadata';
import { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { FileLifecycleController } from '../../files/lifecycle/file-lifecycle.controller';
import { FilesController } from '../../files/files.controller';
import { FilesManagementController } from '../../files/files-management.controller';
import { FilesUsageController } from '../../files/usage/files-usage.controller';
import { FilesCleanupController } from '../../files/usage/files-cleanup.controller';
import { FilesCronController } from '../../files/files-cron.controller';
import { AnnouncementVersionsController } from '../../communication/announcement-versions/announcement-versions.controller';
import { MessageVersionsController } from '../../messages/message-versions/message-versions.controller';
import { AnnouncementVersionsService } from '../../communication/announcement-versions/announcement-versions.service';
import { MessageVersionsService } from '../../messages/message-versions/message-versions.service';
import { FileReservationService } from '../../files/lifecycle/file-reservation.service';
import { FileConfirmationService } from '../../files/lifecycle/file-confirmation.service';
import {
  FILES_USE_OPERATION_KEY,
  FilesUseProfileGuard,
} from '../../files/usage/files-use-profile.guard';
import { DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES as COMMS } from '../capabilities/durable-process-release-comms.capabilities';
import { DURABLE_PROCESS_FILES_INTAKE_OPERATIONS } from '../capabilities/durable-process-files-intake.capabilities';
import {
  DURABLE_PROCESS_FILES_USE_CAPABILITIES,
  FILES_USE_PROFILE_OWNER_FILE_001,
} from '../capabilities/durable-process-files-use.capabilities';
import { FILE_LIFECYCLE_OPERATIONS } from '../../files/lifecycle/file-lifecycle-policy';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  DURABLE_PROCESS_OPERATION_KEY,
  DurableProcessAdmissionGuard,
} from './durable-process-admission.guard';
import {
  DURABLE_PROCESS_COMPILED_PROFILE,
  DURABLE_PROCESS_GATED_OPERATIONS,
  DurableProcessAdmissionProfile,
  isDurableProcessOperationAdmitted,
} from './durable-process-operations';

type Ctor = { name: string; prototype: Record<string, unknown> };
const asCtor = (c: unknown) => c as Ctor;

function routeHandlers(ctor: Ctor): Array<{ name: string; fn: object }> {
  return Object.getOwnPropertyNames(ctor.prototype)
    .filter((name) => name !== 'constructor')
    .map((name) => ({ name, fn: ctor.prototype[name] as object }))
    .filter(
      ({ fn }) =>
        typeof fn === 'function' && Reflect.hasMetadata(METHOD_METADATA, fn),
    );
}

const ADMISSION_CONTROLLERS = [
  FileLifecycleController,
  FilesController,
  FilesManagementController,
  AnnouncementVersionsController,
  MessageVersionsController,
].map(asCtor);
const FILES_USE_CONTROLLERS = [
  FilesUsageController,
  FilesCleanupController,
  FilesCronController,
].map(asCtor);

function denialCode(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (err) {
    return err instanceof DomainException ? err.code : 'other';
  }
  return undefined;
}

describe('FR-018 operation catalogue covers every file, announcement and message operation', () => {
  const gated = new Set(Object.keys(DURABLE_PROCESS_GATED_OPERATIONS));

  it('lists every comms capability except the release-authority control operations', () => {
    expect(Object.values(COMMS).length).toBeGreaterThan(0);
    for (const cap of Object.values(COMMS)) {
      if (cap.startsWith('release.')) continue;
      const covered = Object.values(DURABLE_PROCESS_GATED_OPERATIONS).some(
        (g) => g.family === 'COMMS' && g.capability === cap,
      );
      expect({ cap, covered }).toEqual({ cap, covered: true });
    }
  });

  it('lists every files-intake, lifecycle and files-use operation', () => {
    expect(
      Object.values(DURABLE_PROCESS_FILES_INTAKE_OPERATIONS).length,
    ).toBeGreaterThan(0);
    for (const op of Object.values(DURABLE_PROCESS_FILES_INTAKE_OPERATIONS)) {
      expect(gated.has(op)).toBe(true);
    }
    for (const op of Object.values(FILE_LIFECYCLE_OPERATIONS)) {
      // The machine scan-result record is gated in its service (FR-012).
      if (op === FILE_LIFECYCLE_OPERATIONS.SCAN_RESULT) continue;
      expect(gated.has(op)).toBe(true);
    }
    for (const cap of DURABLE_PROCESS_FILES_USE_CAPABILITIES) {
      expect(gated.has(cap)).toBe(true);
    }
  });

  it.each([...gated])('%s is not admitted by the compiled profile', (op) => {
    expect(isDurableProcessOperationAdmitted(op)).toBe(false);
  });

  it('refuses an unknown operation id', () => {
    expect(isDurableProcessOperationAdmitted('file.unlisted')).toBe(false);
  });
});

describe('FR-018 admission guard runs first on every compiled route', () => {
  const routes = [
    ...ADMISSION_CONTROLLERS.flatMap((c) =>
      routeHandlers(c).map((h) => ({ c, ...h })),
    ),
  ];

  it.each(ADMISSION_CONTROLLERS.map((c) => [c.name, c] as const))(
    '%s lists DurableProcessAdmissionGuard as its first guard',
    (_name, c) => {
      const guards = Reflect.getMetadata(GUARDS_METADATA, c) as unknown[];
      expect(guards[0]).toBe(DurableProcessAdmissionGuard);
    },
  );

  it.each(FILES_USE_CONTROLLERS.map((c) => [c.name, c] as const))(
    '%s lists FilesUseProfileGuard as its first guard and gates every route',
    (_name, c) => {
      const guards = Reflect.getMetadata(GUARDS_METADATA, c) as unknown[];
      expect(guards[0]).toBe(FilesUseProfileGuard);
      for (const h of routeHandlers(c)) {
        const op = Reflect.getMetadata(FILES_USE_OPERATION_KEY, h.fn);
        expect(FILES_USE_PROFILE_OWNER_FILE_001[op as 'attach']).toBe(false);
      }
    },
  );

  const guard = new DurableProcessAdmissionGuard(new Reflector());
  const ctx = (c: Ctor, fn: object) =>
    ({
      getHandler: () => fn,
      getClass: () => c,
      switchToHttp: () => {
        throw new Error('admission must not read the request');
      },
    }) as unknown as ExecutionContext;

  it.each(routes.map((r) => [`${r.c.name}.${r.name}`, r] as const))(
    '%s is compiled, carries a gated operation id and is denied',
    (_label, r) => {
      const op = Reflect.getMetadata(
        DURABLE_PROCESS_OPERATION_KEY,
        r.fn,
      ) as string;
      expect(Object.keys(DURABLE_PROCESS_GATED_OPERATIONS)).toContain(op);
      expect(denialCode(() => guard.canActivate(ctx(r.c, r.fn)))).toBe(
        ErrorCode.RELEASE_OPERATION_DISABLED,
      );
    },
  );

  it('admits the same compiled route only when a profile enables it (not vacuous)', () => {
    const enabled: DurableProcessAdmissionProfile = {
      ...DURABLE_PROCESS_COMPILED_PROFILE,
      comms: new Set([COMMS.ANNOUNCEMENT_PUBLISH]),
    };
    const open = new DurableProcessAdmissionGuard(new Reflector(), enabled);
    const publish = AnnouncementVersionsController.prototype.publish;
    const withdraw = AnnouncementVersionsController.prototype.withdraw;
    const c = asCtor(AnnouncementVersionsController);
    expect(open.canActivate(ctx(c, publish))).toBe(true);
    expect(denialCode(() => open.canActivate(ctx(c, withdraw)))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
  });

  it('refuses a handler without an operation id (no implicit admission)', () => {
    const c = asCtor(AnnouncementVersionsController);
    expect(
      denialCode(() => guard.canActivate(ctx(c, function undeclared() {}))),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  });
});

describe('FR-018 services refuse before any Prisma access (defence in depth)', () => {
  const touched: string[] = [];
  const prisma = new Proxy(
    {},
    {
      get: (_t, prop) => {
        touched.push(String(prop));
        throw new Error(`domain read before admission: ${String(prop)}`);
      },
    },
  ) as never;
  const store = new Proxy(
    {},
    {
      get: () => {
        throw new Error('storage touched');
      },
    },
  ) as never;
  const ID = '7f1c2a8e-4b3d-4c5e-8f6a-1b2c3d4e5f60';
  const actor = { id: 'u', tenantId: 't', roles: ['admin'], roleRows: [] };
  const fileCaller = { tenantId: 't', userId: 'u', roles: ['admin'] } as never;

  beforeEach(() => touched.splice(0));

  const announcements = new AnnouncementVersionsService(prisma);
  const messages = new MessageVersionsService(prisma);
  const reservations = new FileReservationService(prisma, store);
  const confirmations = new FileConfirmationService(prisma, store);

  const calls: Array<[string, () => Promise<unknown>]> = [
    [
      'announcement.publish',
      () => announcements.publish({ intent_id: ID } as never, actor as never),
    ],
    [
      'announcement.correct',
      () =>
        announcements.correct(ID, { intent_id: ID } as never, actor as never),
    ],
    [
      'announcement.withdraw',
      () =>
        announcements.withdraw(ID, { intent_id: ID } as never, actor as never),
    ],
    [
      'announcement.republish',
      () =>
        announcements.republish(ID, { intent_id: ID } as never, actor as never),
    ],
    [
      'announcement.history.read',
      () => announcements.history(ID, {} as never, actor as never),
    ],
    [
      'message.edit',
      () =>
        messages.edit(
          ID,
          { body: 'x', baseVersion: 1, intentId: ID } as never,
          actor,
        ),
    ],
    ['message.retract', () => messages.retract(ID, ID, actor)],
    ['message.history.read', () => messages.history(ID, {} as never, actor)],
    [
      'file.reserve',
      () => reservations.reserve({ intent_id: ID } as never, fileCaller),
    ],
    [
      'file.reserve.reacquire',
      () =>
        reservations.reacquire('ref', { offset: 0, intent_id: ID }, fileCaller),
    ],
    [
      'file.confirm',
      () =>
        confirmations.confirm(
          'ref',
          { bytes: 1, checksum: 'a'.repeat(64), intent_id: ID },
          fileCaller,
        ),
    ],
  ];

  it.each(calls)(
    '%s answers RELEASE.OPERATION.DISABLED with no domain read',
    async (_op, call) => {
      await expect(call()).rejects.toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
      expect(touched).toEqual([]);
    },
  );
});
