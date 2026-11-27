import { INestApplication, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { FileReservationService } from './file-reservation.service';
import { FileQuarantineConfirmService } from './file-quarantine-confirm.service';
import { FilePromotionService } from './file-promotion.service';
import { FileScanAttachService } from './file-scan-attach.service';
import { FilePromotedReadService } from './file-promoted-read.service';
import { STAGING_BUCKET } from './file-object-store.port';
import { FileCategory } from './dto';
import { ApiFileIssuanceController } from './api-file-issuance.controller';
import { FileLifecycleReadController } from './file-lifecycle-read.controller';
import { FileIssuanceAdmissionGuard } from './file-issuance-admission.guard';
import { FILE_ISSUANCE_ADMITTED_OPERATIONS } from '../common/capabilities/file-issuance.capabilities';
import { FilesController } from './files.controller';
import { LEGACY_FILE_PATH_KEY } from '../common/decorators/legacy-file-path.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';
import {
  fakePrisma,
  grantCapabilities,
  InMemoryObjectStore,
  PDF_BYTES,
  scope,
  TENANT,
} from './file-lifecycle.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

const SAMPLE = '11111111-1111-4111-8111-111111111111';

describe('FR-003 the only private-ingest protocol is reserve, transfer, confirm, scan, attach', () => {
  afterEach(() => jest.restoreAllMocks());

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-003 runs the full protocol, each step separately authorized, with a server-chosen opaque address', async () => {
    grantCapabilities('all');
    const prisma = fakePrisma();
    const p = prisma as unknown as PrismaService;
    const store = new InMemoryObjectStore();
    const reservation = await new FileReservationService(p, store).reserve(
      scope(),
      {
        category: FileCategory.DOCUMENT,
        fileName: 'report.pdf',
        mimeType: 'application/pdf',
        sizeBytes: PDF_BYTES.length,
      },
    );
    expect(JSON.stringify(reservation)).not.toContain(TENANT);
    const path = prisma.file_upload_intents.rows[0].path as string;
    expect(path).not.toContain(TENANT);
    expect(reservation).not.toHaveProperty('path');

    store.put(STAGING_BUCKET, path, PDF_BYTES);
    const confirmed = await new FileQuarantineConfirmService(
      p,
      store,
    ).confirmIntoQuarantine(scope(), reservation.reservationId);
    expect(confirmed.state).toBe('QUARANTINED');
    const reader = new FilePromotedReadService(p, store);
    await expect(
      reader.readContent(scope(), confirmed.id),
    ).rejects.toMatchObject({
      code: 'FILE.QUARANTINED',
    });

    await new FilePromotionService(p, store).promote(scope(), confirmed.id);
    const scanAttach = new FileScanAttachService(p, store, {
      policyVersion: 'test-policy-1',
      scan: async () => 'CLEAN',
    });
    await scanAttach.scan(scope(), confirmed.id);
    const attached = await scanAttach.attach(scope(), confirmed.id, {
      entityType: 'assignment_submission',
      entityId: SAMPLE,
    });
    expect(attached).toMatchObject({ state: 'USABLE', attached: true });
    expect(
      (await reader.readContent(scope(), confirmed.id)).bytes.equals(PDF_BYTES),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-003 refuses a reservation over the open-reservation quota before issuing any capability', async () => {
    grantCapabilities('all');
    const prisma = fakePrisma();
    const store = new InMemoryObjectStore();
    const capability = jest.spyOn(store, 'createUploadCapability');
    jest.spyOn(prisma.file_upload_intents, 'count').mockResolvedValue(50);
    await expect(
      new FileReservationService(
        prisma as unknown as PrismaService,
        store,
      ).reserve(scope(), {
        category: FileCategory.DOCUMENT,
        fileName: 'a.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 10,
      }),
    ).rejects.toMatchObject({ code: 'QUOTA.EXCEEDED' });
    expect(capability).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-003 closes the superseded upload-url and confirm routes as legacy paths', () => {
    for (const handler of ['requestUploadUrl', 'confirmUpload']) {
      const fn = (
        FilesController.prototype as unknown as Record<string, object>
      )[handler];
      expect(Reflect.getMetadata(LEGACY_FILE_PATH_KEY, fn)).toBe(true);
    }
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-003 admits no lifecycle operation in release 1', () => {
    expect(FILE_ISSUANCE_ADMITTED_OPERATIONS.size).toBe(0);
    const guard = new FileIssuanceAdmissionGuard(new Reflector());
    const ctx = {
      getHandler: () => ApiFileIssuanceController.prototype.reserve,
    } as unknown as ExecutionContext;
    expect(() => guard.canActivate(ctx)).toThrow(DomainException);
  });

  describe('every lifecycle route answers RELEASE.OPERATION.DISABLED before any domain read', () => {
    let app: INestApplication;
    const proxy = () =>
      new Proxy({}, { get: (_t, k) => (k === 'then' ? undefined : jest.fn()) });
    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        controllers: [ApiFileIssuanceController, FileLifecycleReadController],
      })
        .useMocker(proxy)
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      app = moduleRef.createNestApplication();
      await app.init();
    });
    afterAll(async () => app.close());

    it.each([
      ['post', '/files/reservations'],
      ['post', `/files/reservations/${SAMPLE}/confirm`],
      ['post', `/files/${SAMPLE}/promote`],
      ['post', `/files/${SAMPLE}/scan`],
      ['post', `/files/${SAMPLE}/attach`],
      ['get', `/files/${SAMPLE}/lifecycle`],
      ['get', `/files/${SAMPLE}/content`],
    ] as const)('%s %s', async (method, path) => {
      const res = await request(app.getHttpServer())[method](path).send({});
      expect(res.status).toBe(404);
    });
  });
});
