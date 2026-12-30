/**
 * US-15.3 behaviour spec: reserve, transfer and confirm a file into
 * quarantine only. Independent test: a caller-chosen path is rejected; correct
 * bytes confirm to QUARANTINED only; a killed client resumes from only the
 * opaque reference with a fresh capability. Also proves the legacy routes are
 * migrated onto this contract (feature 15 current-state delta item 2) and that
 * every operation is denied while the profile does not admit files (FR-018).
 */
import { createHash } from 'crypto';
import { ErrorCode } from '../../common/errors/error-codes';
import { DurableProcessReserveFileDto } from '../dto/durable-process-file-reservation.dto';
import { FilesController } from '../files.controller';
import { FilesService } from '../files.service';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { LegacyFilePathGuard } from '../../common/guards/legacy-file-path.guard';
import { DomainExceptionFilterForTests } from '../legacy-file-path-test-filter';
import { FileReservationService } from './file-reservation.service';
import { FileConfirmationService } from './file-confirmation.service';
import {
  assertFileOperationAdmitted,
  refuseLegacyFileRoute,
} from './file-lifecycle-admission';
import { FILE_LIFECYCLE_OPERATIONS as OPS } from './file-lifecycle-policy';
import {
  canTransitionFileObject,
  FILE_OBJECT_STATES,
} from './file-object-state';
import {
  FakeLifecycleDb,
  FakeObjectStore,
  PDF_HEAD,
  SCHOOL_A,
  STAFF,
  TENANT,
  callerFor,
  seedSchoolAuthority,
} from './file-lifecycle-fakes.spec-helper';

jest.mock('./file-lifecycle-policy', () => ({
  ...jest.requireActual('./file-lifecycle-policy'),
  FILE_OPERATIONS_ENABLED: true,
  FILE_TENANT_BYTE_QUOTA: BigInt(1_000_000_000),
}));
jest.mock(
  '../../common/capabilities/durable-process-files-intake.capabilities',
  () => ({
    ...jest.requireActual(
      '../../common/capabilities/durable-process-files-intake.capabilities',
    ),
    isDurableProcessFilesIntakeGranted: (_op: string, roles: string[]) =>
      roles.includes('teacher'),
  }),
);

/** Code of the exception a synchronous call throws (undefined if none). */
const codeOf = (fn: () => unknown): unknown => {
  try {
    fn();
  } catch (error) {
    return (error as { code?: unknown }).code;
  }
  return undefined;
};

const BYTES = Buffer.concat([Buffer.from(PDF_HEAD), Buffer.alloc(504, 1)]);
const SHA = createHash('sha256').update(BYTES).digest('hex');

describe('US-15.3 reserve, transfer and confirm into quarantine only', () => {
  it('walks reserve -> kill -> reacquire -> transfer -> confirm and ends QUARANTINED', async () => {
    const db = new FakeLifecycleDb();
    const store = new FakeObjectStore();
    seedSchoolAuthority(db);
    const reservations = new FileReservationService(db.client, store);
    const confirmations = new FileConfirmationService(db.client, store);

    const reserved = await reservations.reserve(
      Object.assign(new DurableProcessReserveFileDto(), {
        purpose: 'document',
        scope_ref: SCHOOL_A,
        expected_bytes: BYTES.byteLength,
        content_type: 'application/pdf',
        checksum: SHA,
        intent_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      }),
      callerFor(),
    );

    // Client killed: only the opaque ref survives (FR-007).
    const persistedByClient = { ref: reserved.reservation_ref, offset: 0 };
    const resumed = await reservations.reacquire(
      persistedByClient.ref,
      { offset: 0 },
      callerFor(),
    );
    expect(resumed.capability.url).not.toBe(reserved.capability.url);

    // Bytes arrive at the exact server-assigned path only.
    store.stored.set(db.objects[0].server_path, {
      bytes: BYTES.byteLength,
      sha256: SHA,
      head: new Uint8Array(BYTES.subarray(0, 16)),
    });
    const confirmed = await confirmations.confirm(
      persistedByClient.ref,
      { bytes: BYTES.byteLength, checksum: SHA },
      callerFor(),
    );
    expect(confirmed.state).toBe('QUARANTINED');
    expect(db.objects[0].state).toBe('QUARANTINED');
  });

  it('confirmation, scan and attachment stay separate transitions (no shortcuts)', () => {
    expect(canTransitionFileObject('RESERVED', 'USABLE')).toBe(false);
    expect(canTransitionFileObject('RESERVED', 'QUARANTINED')).toBe(true);
    expect(canTransitionFileObject('QUARANTINED', 'USABLE')).toBe(true);
    expect(canTransitionFileObject('USABLE', 'REJECTED')).toBe(false);
    expect(canTransitionFileObject('PURGED', 'RESERVED')).toBe(false);
    expect(FILE_OBJECT_STATES).toEqual([
      'RESERVED',
      'QUARANTINED',
      'USABLE',
      'REJECTED',
      'EXPIRED',
      'PURGED',
    ]);
  });

  it('the legacy upload-url and confirm routes issue no URL and register nothing', async () => {
    // Feature 15 current-state delta (2): the legacy routes are denied by the
    // admission layer before the handler runs; the FR-003 legacy-file-path
    // guard answers the disabled code and points at the lifecycle.
    const files = { requestUploadUrl: jest.fn(), confirmUpload: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      controllers: [FilesController],
      providers: [{ provide: FilesService, useValue: files }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (c: {
          switchToHttp: () => { getRequest: () => Record<string, unknown> };
        }) => {
          c.switchToHttp().getRequest().user = {
            sub: STAFF,
            tenant_id: TENANT,
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app = moduleRef.createNestApplication();
    app.useGlobalFilters(new DomainExceptionFilterForTests());
    await app.init();
    try {
      for (const [path, body] of [
        ['/files/upload-url', { fileName: 'x.pdf', category: 'document' }],
        ['/files/confirm', { path: `${TENANT}/x.pdf`, category: 'document' }],
      ] as const) {
        const res = await request(app.getHttpServer()).post(path).send(body);
        expect(res.status).toBe(404);
        expect(res.body.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
        expect(JSON.stringify(res.body)).not.toMatch(/https?:\/\//);
      }
      expect(files.requestUploadUrl).not.toHaveBeenCalled();
      expect(files.confirmUpload).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
    // The guard's denial names the lifecycle the caller must use instead.
    expect(() => new LegacyFilePathGuard().canActivate()).toThrow(
      expect.objectContaining({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      }),
    );
    try {
      new LegacyFilePathGuard().canActivate();
    } catch (error) {
      expect(
        JSON.stringify((error as { getResponse: () => unknown }).getResponse()),
      ).toContain(ErrorCode.FILE_LIFECYCLE_REQUIRED);
    }
  });

  it.each(Object.values(OPS))(
    'FR-018: %s is denied before any read while the profile does not admit files',
    (operation) => {
      expect(codeOf(() => assertFileOperationAdmitted(operation, false))).toBe(
        ErrorCode.RELEASE_OPERATION_DISABLED,
      );
    },
  );

  it('FR-018: legacy routes answer the disabled code first, never the lifecycle pointer', () => {
    expect(
      codeOf(() => refuseLegacyFileRoute(OPS.LEGACY_UPLOAD_URL, false)),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(codeOf(() => refuseLegacyFileRoute(OPS.LEGACY_CONFIRM, true))).toBe(
      ErrorCode.FILE_LIFECYCLE_REQUIRED,
    );
  });
});
