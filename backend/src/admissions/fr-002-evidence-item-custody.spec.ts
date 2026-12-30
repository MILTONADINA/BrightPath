import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AdmissionsCapability } from '../common/capabilities/admissions.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsEvidenceItemController } from './admissions-evidence-item.controller';
import { AdmissionsEvidenceItemService } from './admissions-evidence-item.service';
import {
  AdmissionsEvidenceCustodyPort,
  AdmissionsEvidenceItemReleaseGuard,
  EvidenceCustodyObject,
  NoAdmissionsEvidenceCustody,
} from './admissions-evidence-item-helper';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import {
  ADMISSIONS_EVIDENCE_ITEM_OPERATIONS,
  isAdmissionsEvidenceItemOperationAdmitted,
} from './admissions-release-profile';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import {
  AdmissionsConfirmEvidenceReceiptDto,
  AdmissionsReserveEvidenceItemDto,
  AdmissionsVerifyEvidenceItemDto,
} from './dto/evidence-item.dto';
import { outboxDelegate } from './testing/admissions-outbox-test-double';
import { later } from './testing/admissions-later';

// FR-002, acceptance BP-APPLICATION-EVIDENCE-REQUEST-AC-001
// (features/feature-04-admissions.md): responses use private file custody and
// receipt/delivery are separate from evidence verification. The real service
// runs against an in-memory Prisma double that honours where clauses, newest
// version ordering, the unique keys of the migration, rollback and P2002. The
// routes are proven denied under FIRST_SCHOOL_PORTAL_V1 through both guards.

const TENANT = '10000000-0000-0000-0000-00000000e002';
const SCHOOL = '20000000-0000-0000-0000-00000000e002';
const OTHER_SCHOOL = '20000000-0000-0000-0000-00000000e003';
const APPLICATION = '30000000-0000-0000-0000-00000000e002';
const REQUEST = '60000000-0000-0000-0000-00000000e002';
const DROPPED_REQUEST = '60000000-0000-0000-0000-00000000e003';
const RECEIVER = '50000000-0000-0000-0000-00000000e002';
const VERIFIER = '50000000-0000-0000-0000-00000000e003';
const OUTSIDER = '50000000-0000-0000-0000-00000000e0ff';

type Row = Record<string, unknown>;

const UNIQUE_KEYS: Record<string, string[][]> = {
  admission_evidence_items: [
    ['tenant_id', 'intent_id'],
    ['tenant_id', 'receipt_intent_id'],
    ['tenant_id', 'custody_path'],
    ['tenant_id', 'organization_id', 'evidence_request_id', 'item_version'],
  ],
  admission_evidence_verifications: [
    ['tenant_id', 'intent_id'],
    [
      'tenant_id',
      'organization_id',
      'evidence_item_id',
      'verification_version',
    ],
  ],
};

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

function createDouble() {
  const tables: Record<string, Row[]> = {
    admission_applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'UNDER_REVIEW',
        version: 2,
      },
    ],
    admission_policy_versions: [
      {
        id: 'policy-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        policy_kind: 'EVIDENCE_CRITERIA',
        version: 1,
        allowed_evidence_purposes: ['BIRTH_CERTIFICATE', 'PRIOR_REPORT'],
      },
      {
        id: 'policy-2',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        policy_kind: 'EVIDENCE_CRITERIA',
        version: 2,
        allowed_evidence_purposes: ['BIRTH_CERTIFICATE'],
      },
    ],
    admission_evidence_requests: [
      {
        id: REQUEST,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        purpose: 'BIRTH_CERTIFICATE',
      },
      // Issued under policy v1; v2 dropped the purpose, so no response may be reserved.
      {
        id: DROPPED_REQUEST,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        purpose: 'PRIOR_REPORT',
      },
    ],
    admission_evidence_items: [],
    admission_evidence_verifications: [],
    admission_outbox: [],
  };
  let nextId = 1;
  const versionKey: Record<string, string> = {
    admission_policy_versions: 'version',
    admission_evidence_items: 'item_version',
    admission_evidence_verifications: 'verification_version',
  };
  const delegate = (name: string) => ({
    findFirst: (args: { where?: Row; orderBy?: unknown }) =>
      later(() => {
        let found = tables[name].filter((row) => matches(row, args.where));
        if (args.orderBy) {
          const key = versionKey[name];
          found = [...found].sort((a, b) => Number(b[key]) - Number(a[key]));
        }
        return found[0] ?? null;
      }),
    create: (args: { data: Row }) =>
      later(() => {
        for (const key of UNIQUE_KEYS[name] ?? []) {
          const clash = tables[name].some((row) =>
            key.every(
              (col) =>
                row[col] !== null &&
                row[col] !== undefined &&
                row[col] === args.data[col],
            ),
          );
          if (clash) {
            throw new Prisma.PrismaClientKnownRequestError(
              'Unique constraint',
              {
                code: 'P2002',
                clientVersion: 'test',
              },
            );
          }
        }
        const row: Row = {
          id: `${name}-${nextId++}`,
          created_at: new Date('2026-11-12T08:00:00Z'),
          ...(name === 'admission_evidence_items'
            ? {
                receipt_state: 'RESERVED',
                received_at: null,
                receipt_intent_id: null,
                custody_file_ref: null,
              }
            : {}),
          ...args.data,
        };
        tables[name].push(row);
        return row;
      }),
    updateMany: (args: { where?: Row; data: Row }) =>
      later(() => {
        const targets = tables[name].filter((row) => matches(row, args.where));
        for (const row of targets) Object.assign(row, args.data);
        return { count: targets.length };
      }),
  });
  const prisma = {
    admission_applications: delegate('admission_applications'),
    admission_policy_versions: delegate('admission_policy_versions'),
    admission_evidence_requests: delegate('admission_evidence_requests'),
    admission_evidence_items: delegate('admission_evidence_items'),
    admission_evidence_verifications: delegate(
      'admission_evidence_verifications',
    ),
    admission_outbox: outboxDelegate(() => tables.admission_outbox),
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const snapshot = structuredClone(tables);
      try {
        return await fn(prisma);
      } catch (error) {
        for (const key of Object.keys(tables)) tables[key] = snapshot[key];
        throw error;
      }
    },
  };
  return { prisma, tables };
}

/** Custody double: records issued paths and answers what "arrived" per path. */
function createCustody() {
  const issued: Array<{ path: string; expiresInSeconds: number }> = [];
  const stored = new Map<string, EvidenceCustodyObject>();
  const port: AdmissionsEvidenceCustodyPort = {
    issueUploadCapability: (input) => {
      issued.push({
        path: input.path,
        expiresInSeconds: input.expiresInSeconds,
      });
      return Promise.resolve({
        uploadUrl: `https://custody.test/upload?token=${issued.length}`,
      });
    },
    inspectStoredObject: (input) =>
      Promise.resolve(stored.get(input.path) ?? null),
  };
  return { port, issued, stored };
}

const GRANTS: Record<string, AdmissionsCapability[]> = {
  [RECEIVER]: ['admissions.evidence_receive'],
  [VERIFIER]: ['admissions.evidence_verify'],
};

function harness() {
  const double = createDouble();
  const custody = createCustody();
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const scope = new AdmissionsSchoolScope({
    grantedScope: (_tenant, actor, capability) =>
      Promise.resolve(
        GRANTS[actor]?.includes(capability)
          ? { tenantWide: false, organizationIds: [SCHOOL] }
          : null,
      ),
  });
  const service = new AdmissionsEvidenceItemService(
    double.prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    scope,
    custody.port,
  );
  return { service, double, custody, audit };
}

const reserveDto = (over: Partial<AdmissionsReserveEvidenceItemDto> = {}) =>
  Object.assign(new AdmissionsReserveEvidenceItemDto(), {
    intent_id: 'intent-e002-reserve',
    organization_id: SCHOOL,
    mime_type: 'application/pdf',
    size_bytes: 120_000,
    ...over,
  });
const receiptDto = (over: Partial<AdmissionsConfirmEvidenceReceiptDto> = {}) =>
  Object.assign(new AdmissionsConfirmEvidenceReceiptDto(), {
    intent_id: 'intent-e002-receipt',
    organization_id: SCHOOL,
    ...over,
  });
const verifyDto = (over: Partial<AdmissionsVerifyEvidenceItemDto> = {}) =>
  Object.assign(new AdmissionsVerifyEvidenceItemDto(), {
    intent_id: 'intent-e002-verify',
    organization_id: SCHOOL,
    verification_state: 'VERIFIED' as const,
    ...over,
  });

const VERIFICATION_KEYS = [
  'verified',
  'accepted',
  'verification_state',
  'verified_at',
  'verified_by',
];

function contextFor(
  handler: keyof AdmissionsEvidenceItemController,
): ExecutionContext {
  return {
    getHandler: () => AdmissionsEvidenceItemController.prototype[handler],
    getClass: () => AdmissionsEvidenceItemController,
  } as unknown as ExecutionContext;
}

describe('FR-002 BP-APPLICATION-EVIDENCE-REQUEST-AC-001 evidence item custody', () => {
  it('denies every evidence-item route under FIRST_SCHOOL_PORTAL_V1 and binds a deny-all custody port', async () => {
    const reflector = new Reflector();
    for (const handler of ['reserve', 'confirmReceipt', 'verify'] as const) {
      for (const guard of [
        new AdmissionsReleaseGuard(reflector),
        new AdmissionsEvidenceItemReleaseGuard(reflector),
      ]) {
        let denial: unknown;
        try {
          guard.canActivate(contextFor(handler));
        } catch (error) {
          denial = error;
        }
        expect(denial).toMatchObject({
          code: ErrorCode.RELEASE_OPERATION_DISABLED,
        });
      }
    }
    for (const operation of ADMISSIONS_EVIDENCE_ITEM_OPERATIONS) {
      expect(isAdmissionsEvidenceItemOperationAdmitted(operation)).toBe(false);
    }
    expect(
      isAdmissionsEvidenceItemOperationAdmitted('EVIDENCE-ITEM-ANYTHING'),
    ).toBe(false);
    const none = new NoAdmissionsEvidenceCustody();
    await expect(none.issueUploadCapability()).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    await expect(none.inspectStoredObject()).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
  });

  it('reserves one item into a server-issued private custody path with a short-lived one-purpose capability', async () => {
    const { service, double, custody } = harness();
    const result = await service.reserve(
      TENANT,
      APPLICATION,
      REQUEST,
      reserveDto(),
      RECEIVER,
    );

    expect(result.item).toMatchObject({
      evidence_request_id: REQUEST,
      purpose: 'BIRTH_CERTIFICATE',
      item_version: 1,
      receipt_state: 'RESERVED',
      received_at: null,
    });
    expect(result.upload).toEqual({
      upload_url: expect.stringContaining('https://custody.test/'),
      expires_in: 600,
    });
    const row = double.tables.admission_evidence_items[0];
    expect(row.custody_path).toBe(
      `admissions-evidence/${TENANT}/${SCHOOL}/${REQUEST}/${String(row.custody_path).split('/').pop()}`,
    );
    expect(custody.issued).toEqual([
      { path: row.custody_path, expiresInSeconds: 600 },
    ]);
    // The view never exposes the custody path or any verification fact.
    expect(JSON.stringify(result)).not.toContain('admissions-evidence/');
    for (const key of VERIFICATION_KEYS)
      expect(result.item).not.toHaveProperty(key);
    expect(double.tables.admission_outbox).toEqual([
      expect.objectContaining({
        event_type: 'ADMISSION_EVIDENCE_ITEM_RESERVED',
        payload: {
          purpose: 'BIRTH_CERTIFICATE',
          item_version: 1,
          receipt_state: 'RESERVED',
        },
      }),
    ]);

    // Same intent replays the committed item and never re-mints a capability.
    const replay = await service.reserve(
      TENANT,
      APPLICATION,
      REQUEST,
      reserveDto(),
      RECEIVER,
    );
    expect(replay).toEqual({ item: result.item, upload: null });
    expect(custody.issued).toHaveLength(1);
    // Same intent for a different file is refused.
    await expect(
      service.reserve(
        TENANT,
        APPLICATION,
        REQUEST,
        reserveDto({ size_bytes: 99 }),
        RECEIVER,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    // A second response is an appended version, never an overwrite.
    const second = await service.reserve(
      TENANT,
      APPLICATION,
      REQUEST,
      reserveDto({ intent_id: 'intent-e002-reserve-2' }),
      RECEIVER,
    );
    expect(second.item.item_version).toBe(2);
    expect(double.tables.admission_evidence_items).toHaveLength(2);
  });

  it('refuses a response outside the approved criteria, a disallowed file, and any out-of-scope caller', async () => {
    const { service, double, custody } = harness();
    await expect(
      service.reserve(
        TENANT,
        APPLICATION,
        DROPPED_REQUEST,
        reserveDto(),
        RECEIVER,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_EVIDENCE_OUTSIDE_CRITERIA,
    });
    await expect(
      service.reserve(
        TENANT,
        APPLICATION,
        REQUEST,
        reserveDto({ mime_type: 'text/html' }),
        RECEIVER,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_TYPE_NOT_ALLOWED });
    // No capability, a verifier-only grant, or a foreign school: one not-found answer.
    for (const [actor, school] of [
      [OUTSIDER, SCHOOL],
      [VERIFIER, SCHOOL],
      [RECEIVER, OTHER_SCHOOL],
    ]) {
      await expect(
        service.reserve(
          TENANT,
          APPLICATION,
          REQUEST,
          reserveDto({ organization_id: school }),
          actor,
        ),
      ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    }
    // An unknown request id is the same not-found answer.
    await expect(
      service.reserve(
        TENANT,
        APPLICATION,
        '60000000-0000-0000-0000-00000000e0ff',
        reserveDto(),
        RECEIVER,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(double.tables.admission_evidence_items).toHaveLength(0);
    expect(custody.issued).toHaveLength(0);
  });

  it('confirms receipt only for the reserved object scanned clean, and receipt never verifies', async () => {
    const { service, double, custody } = harness();
    const { item } = await service.reserve(
      TENANT,
      APPLICATION,
      REQUEST,
      reserveDto(),
      RECEIVER,
    );
    const path = String(double.tables.admission_evidence_items[0].custody_path);

    await expect(
      service.confirmReceipt(
        TENANT,
        APPLICATION,
        item.id,
        receiptDto(),
        RECEIVER,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_EVIDENCE_ITEM_NOT_RECEIVABLE,
    });
    custody.stored.set(path, {
      fileRef: 'file-1',
      mimeType: 'application/pdf',
      sizeBytes: 120_000,
      scanState: 'PENDING',
    });
    await expect(
      service.confirmReceipt(
        TENANT,
        APPLICATION,
        item.id,
        receiptDto(),
        RECEIVER,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_EVIDENCE_ITEM_NOT_RECEIVABLE,
    });
    custody.stored.set(path, {
      fileRef: 'file-1',
      mimeType: 'image/png',
      sizeBytes: 120_000,
      scanState: 'CLEAN',
    });
    await expect(
      service.confirmReceipt(
        TENANT,
        APPLICATION,
        item.id,
        receiptDto(),
        RECEIVER,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_EVIDENCE_ITEM_NOT_RECEIVABLE,
    });
    expect(double.tables.admission_evidence_items[0].receipt_state).toBe(
      'RESERVED',
    );

    custody.stored.set(path, {
      fileRef: 'file-1',
      mimeType: 'application/pdf',
      sizeBytes: 120_000,
      scanState: 'CLEAN',
    });
    const received = await service.confirmReceipt(
      TENANT,
      APPLICATION,
      item.id,
      receiptDto(),
      RECEIVER,
    );
    expect(received).toMatchObject({ id: item.id, receipt_state: 'RECEIVED' });
    for (const key of VERIFICATION_KEYS)
      expect(received).not.toHaveProperty(key);
    expect(double.tables.admission_evidence_verifications).toHaveLength(0);
    expect(double.tables.admission_outbox.map((row) => row.event_type)).toEqual(
      ['ADMISSION_EVIDENCE_ITEM_RESERVED', 'ADMISSION_EVIDENCE_ITEM_RECEIVED'],
    );

    // Replay returns the committed receipt; a second receipt intent is refused.
    await expect(
      service.confirmReceipt(
        TENANT,
        APPLICATION,
        item.id,
        receiptDto(),
        RECEIVER,
      ),
    ).resolves.toMatchObject({
      receipt_state: 'RECEIVED',
    });
    await expect(
      service.confirmReceipt(
        TENANT,
        APPLICATION,
        item.id,
        receiptDto({ intent_id: 'intent-e002-receipt-2' }),
        RECEIVER,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_EVIDENCE_ITEM_STATE_CONFLICT,
    });
  });

  it('refuses receipt after the reservation expired', async () => {
    const { service, double, custody } = harness();
    const { item } = await service.reserve(
      TENANT,
      APPLICATION,
      REQUEST,
      reserveDto(),
      RECEIVER,
    );
    const row = double.tables.admission_evidence_items[0];
    row.reservation_expires_at = new Date(Date.now() - 1000);
    custody.stored.set(String(row.custody_path), {
      fileRef: 'f',
      mimeType: 'application/pdf',
      sizeBytes: 120_000,
      scanState: 'CLEAN',
    });
    await expect(
      service.confirmReceipt(
        TENANT,
        APPLICATION,
        item.id,
        receiptDto(),
        RECEIVER,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_EVIDENCE_ITEM_RESERVATION_EXPIRED,
    });
    expect(row.receipt_state).toBe('RESERVED');
  });

  it('verification is a separate fact behind its own capability, for received evidence only', async () => {
    const { service, double, custody } = harness();
    const { item } = await service.reserve(
      TENANT,
      APPLICATION,
      REQUEST,
      reserveDto(),
      RECEIVER,
    );

    // Not yet received: the verifier is refused.
    await expect(
      service.verify(TENANT, APPLICATION, item.id, verifyDto(), VERIFIER),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_EVIDENCE_ITEM_STATE_CONFLICT,
    });
    const path = String(double.tables.admission_evidence_items[0].custody_path);
    custody.stored.set(path, {
      fileRef: 'file-1',
      mimeType: 'application/pdf',
      sizeBytes: 120_000,
      scanState: 'CLEAN',
    });
    await service.confirmReceipt(
      TENANT,
      APPLICATION,
      item.id,
      receiptDto(),
      RECEIVER,
    );

    // Holding the receipt capability never grants verification.
    await expect(
      service.verify(TENANT, APPLICATION, item.id, verifyDto(), RECEIVER),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    const verification = await service.verify(
      TENANT,
      APPLICATION,
      item.id,
      verifyDto(),
      VERIFIER,
    );
    expect(verification).toMatchObject({
      evidence_item_id: item.id,
      verification_version: 1,
      verification_state: 'VERIFIED',
    });
    expect(double.tables.admission_evidence_verifications).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        verified_by: VERIFIER,
      }),
    ]);
    // The item row itself is unchanged by verification.
    for (const key of VERIFICATION_KEYS) {
      expect(double.tables.admission_evidence_items[0]).not.toHaveProperty(key);
    }
    // Replay is the same fact; reuse for a different outcome is refused.
    await expect(
      service.verify(TENANT, APPLICATION, item.id, verifyDto(), VERIFIER),
    ).resolves.toEqual(verification);
    await expect(
      service.verify(
        TENANT,
        APPLICATION,
        item.id,
        verifyDto({ verification_state: 'NOT_VERIFIED' }),
        VERIFIER,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    // The application state is never changed by evidence custody or verification.
    expect(double.tables.admission_applications[0]).toMatchObject({
      state: 'UNDER_REVIEW',
      version: 2,
    });
  });

  it('rolls back the item when the audit/outbox fact cannot be written', async () => {
    const { service, double, audit, custody } = harness();
    audit.logAwait.mockRejectedValueOnce(new Error('audit down'));
    await expect(
      service.reserve(TENANT, APPLICATION, REQUEST, reserveDto(), RECEIVER),
    ).rejects.toThrow('audit down');
    expect(double.tables.admission_evidence_items).toHaveLength(0);
    expect(custody.issued).toHaveLength(0);
  });
});
