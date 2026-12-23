/**
 * PREFLIGHT G4.5 (API_DESIGN_SPEC section 3, API-FILE-001): reserve, exact
 * byte transfer, confirm into quarantine, scan, then a separate attach, over
 * HTTP through the real controller, DTO pipe and lifecycle services.
 *
 * Fakes: sign-in, the database, the object store and the scanner. Release 1
 * admits no lifecycle operation, so this spec alone opens the three admission
 * guards and grants the capabilities; g45-upload-path-census.spec.ts proves the
 * shipped refusal of every upload route, the legacy ones included.
 */
import { INestApplication, type ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DurableProcessAdmissionGuard } from '../common/durable-process/durable-process-admission.guard';
import { ProviderCustodyAdmissionGuard } from '../integrations/provider-custody-admission.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { ApiFileIssuanceController } from './api-file-issuance.controller';
import { FileIssuanceAdmissionGuard } from './file-issuance-admission.guard';
import { FILE_OBJECT_STORE, STAGING_BUCKET } from './file-object-store.port';
import { FILE_SCANNER } from './file-scanner.port';
import { FilePromotionService } from './file-promotion.service';
import { FileQuarantineConfirmService } from './file-quarantine-confirm.service';
import { FileReservationService } from './file-reservation.service';
import { FileScanAttachService } from './file-scan-attach.service';
import {
  ACTOR,
  fakePrisma,
  grantCapabilities,
  InMemoryObjectStore,
  PDF_BYTES,
  SCHOOL,
  TENANT,
} from './file-lifecycle.spec-helper';

const ENTITY = '66666666-6666-4666-8666-666666666666';

describe('G4.5 the upload lifecycle over HTTP', () => {
  let app: INestApplication;
  let db: ReturnType<typeof fakePrisma>;
  let store: InMemoryObjectStore;

  beforeEach(async () => {
    grantCapabilities('all');
    db = fakePrisma();
    store = new InMemoryObjectStore();
    const roles = {
      findMany: () =>
        Promise.resolve([{ role: 'admin', organization_id: SCHOOL }]),
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [ApiFileIssuanceController],
      providers: [
        FileReservationService,
        FileQuarantineConfirmService,
        FilePromotionService,
        FileScanAttachService,
        {
          provide: PrismaService,
          useValue: Object.assign(db, { user_roles: roles }),
        },
        { provide: FILE_OBJECT_STORE, useValue: store },
        {
          provide: FILE_SCANNER,
          useValue: {
            policyVersion: 'test-policy-1',
            scan: () => Promise.resolve('CLEAN'),
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: ACTOR,
            tenant_id: TENANT,
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FileIssuanceAdmissionGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(DurableProcessAdmissionGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ProviderCustodyAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  const post = (path: string, body: object) =>
    request(app.getHttpServer())
      .post(path)
      .set('Idempotency-Key', randomUUID())
      .send(body);

  const reservationBody = (extra: object = {}) => ({
    organization_id: SCHOOL,
    category: 'document',
    file_name: 'report.pdf',
    mime_type: 'application/pdf',
    size_bytes: PDF_BYTES.length,
    intent_id: randomUUID(),
    ...extra,
  });

  /** Reserve, then PUT `bytes` to the address the server picked. */
  async function transfer(bytes: Buffer): Promise<string> {
    const reserved = await post('/files/reservations', reservationBody());
    expect(reserved.status).toBe(200);
    expect(Object.keys(reserved.body as object).sort()).toEqual([
      'expiresAt',
      'reservationId',
      'uploadUrl',
    ]);
    const intent = db.file_upload_intents.rows.at(-1) as { path: string };
    store.put(STAGING_BUCKET, intent.path, bytes);
    return (reserved.body as { reservationId: string }).reservationId;
  }

  const confirm = (reservationId: string) =>
    post(`/files/reservations/${reservationId}/confirm`, {
      organization_id: SCHOOL,
      intent_id: randomUUID(),
    });
  const step = (fileId: string, name: 'promote' | 'scan') =>
    post(`/files/${fileId}/${name}`, { organization_id: SCHOOL });
  const attach = (fileId: string) =>
    post(`/files/${fileId}/attach`, {
      organization_id: SCHOOL,
      entity_type: 'assignment_submission',
      entity_id: ENTITY,
    });
  const attachedTo = () =>
    db.file_records.rows.map((row) => row.attached_entity_id);

  it('G4.5 API-FILE-001 an upload is attachable only after reserve, transfer, confirm into quarantine, scan and a separate attach', async () => {
    const reservationId = await transfer(PDF_BYTES);
    // A transferred but unconfirmed reservation is not a file.
    expect((await attach(reservationId)).status).toBe(404);

    const confirmed = await confirm(reservationId);
    expect(confirmed.body).toMatchObject({
      state: 'QUARANTINED',
      attached: false,
    });
    const id = (confirmed.body as { id: string }).id;

    for (const refused of [await attach(id), await step(id, 'scan')]) {
      expect(refused.body).toMatchObject({ code: 'FILE.QUARANTINED' });
    }
    expect((await step(id, 'promote')).body).toMatchObject({
      state: 'SCAN_PENDING',
    });
    expect((await attach(id)).body).toMatchObject({
      code: 'FILE.QUARANTINED',
    });
    expect(attachedTo()).toEqual([null]);

    // Scan makes the object usable; it does not attach it.
    expect((await step(id, 'scan')).body).toMatchObject({
      state: 'USABLE',
      attached: false,
    });
    expect((await attach(id)).body).toMatchObject({
      state: 'USABLE',
      attached: true,
    });
    expect(attachedTo()).toEqual([ENTITY]);
  });

  it('G4.5 API-FILE-001 the server picks the address: a client-sent bucket or path is refused and nothing is reserved', async () => {
    for (const extra of [{ path: 'other-tenant/a.pdf' }, { bucket: 'public' }]) {
      const res = await post('/files/reservations', reservationBody(extra));
      expect(res.status).toBe(400);
    }
    expect(db.file_upload_intents.rows).toEqual([]);
    expect(store.objects.size).toBe(0);
  });

  it('G4.5 API-FILE-001 confirm checks the stored bytes: executable content claimed as a PDF becomes no file', async () => {
    const executable = Buffer.alloc(PDF_BYTES.length);
    executable.write('MZ');
    const res = await confirm(await transfer(executable));
    expect(res.body).toMatchObject({ code: 'FILE.RESERVATION.INVALID' });
    expect(db.file_records.rows).toEqual([]);
  });
});
