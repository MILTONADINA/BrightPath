import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { UserRole } from '../auth/roles.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsEvidenceController } from './admissions-evidence.controller';
import { AdmissionsEvidenceRequestService } from './admissions-evidence-request.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { AdmissionsEvidenceItemController } from './admissions-evidence-item.controller';
import { AdmissionsEvidenceItemService } from './admissions-evidence-item.service';
import {
  AdmissionsEvidenceCustodyPort,
  AdmissionsEvidenceItemReleaseGuard,
  EvidenceCustodyObject,
} from './admissions-evidence-item-helper';
import {
  AdmissionsConfirmEvidenceReceiptDto,
  AdmissionsReserveEvidenceItemDto,
  AdmissionsVerifyEvidenceItemDto,
} from './dto/evidence-item.dto';
import { AdmissionsReviewController } from './admissions-review.controller';
import { AdmissionsReviewService } from './admissions-review.service';
import { AdmissionsApplicationQueryService } from './admissions-application-query.service';
import { ADMISSIONS_REVIEWER_PACKET_FIELDS } from './admissions-reviewer-packet.helper';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import { RecordReviewDto } from './dto/record-review.dto';
import { RequestEvidenceDto } from './dto/request-evidence.dto';
import { outboxDelegate } from './testing/admissions-outbox-test-double';
import {
  admissionsScopeProviders,
  userRolesDouble,
} from './testing/admissions-scope-test-double';

// US-04.2 (features/feature-04-admissions.md), implemented by FR-002 (evidence
// request) and FR-003 (conflict-checked review). The real controllers and services
// run against one in-memory Prisma double that honours where clauses, `in`,
// increment, newest-version ordering, rollback and P2002.

const TENANT = '10000000-0000-0000-0000-0000000a0402';
const SCHOOL = '20000000-0000-0000-0000-0000000a0402';
const APPLICATION = '30000000-0000-0000-0000-0000000a0402';
const POLICY_V1 = '40000000-0000-0000-0000-0000000a0402';
const POLICY_V2 = '40000000-0000-0000-0000-0000000a0403';
const REVIEWER = '50000000-0000-0000-0000-0000000a0402';
const OUTSIDER = '50000000-0000-0000-0000-0000000a04ff';

type Row = Record<string, unknown>;

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value && typeof value === 'object' && 'in' in value) {
      return (value as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === value;
  });
}

function createDouble() {
  const tables: Record<string, Row[]> = {
    admission_applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'SUBMITTED',
        version: 1,
      },
    ],
    // Two criteria versions: the request must cite the newest one.
    admission_policy_versions: [
      {
        id: POLICY_V1,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        policy_kind: 'EVIDENCE_CRITERIA',
        version: 1,
        allowed_evidence_purposes: ['BIRTH_CERTIFICATE', 'PRIOR_REPORT'],
        deadline_policy_ref: 'DEADLINE-POLICY-1',
      },
      {
        id: POLICY_V2,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        policy_kind: 'EVIDENCE_CRITERIA',
        version: 2,
        allowed_evidence_purposes: ['BIRTH_CERTIFICATE'],
        deadline_policy_ref: 'DEADLINE-POLICY-2',
      },
    ],
    admission_evidence_requests: [],
    admission_reviews: [],
    admission_evidence_items: [],
    admission_evidence_verifications: [],
  };
  let nextId = 1;
  const table = (name: string) => ({
    findFirst: async (args: { where?: Row; orderBy?: unknown }) => {
      let found = tables[name].filter((row) => matches(row, args.where));
      if (args.orderBy) {
        found = [...found].sort(
          (a, b) => Number(b.version) - Number(a.version),
        );
      }
      return found[0] ?? null;
    },
    create: async (args: { data: Row }) => {
      if (
        tables[name].some(
          (row) =>
            row.tenant_id === args.data.tenant_id &&
            row.intent_id === args.data.intent_id,
        )
      ) {
        throw new Prisma.PrismaClientKnownRequestError('Unique constraint', {
          code: 'P2002',
          clientVersion: 'test',
        });
      }
      const row: Row = {
        id: `${name}-${nextId++}`,
        ...(name === 'admission_evidence_requests'
          ? { delivery_state: 'PENDING' }
          : {}),
        created_at: new Date('2026-11-10T12:00:00Z'),
        ...args.data,
      };
      tables[name].push(row);
      return row;
    },
    updateMany: async (args: { where?: Row; data: Row }) => {
      const targets = tables[name].filter((row) => matches(row, args.where));
      for (const row of targets) {
        for (const [key, value] of Object.entries(args.data)) {
          row[key] =
            value && typeof value === 'object' && 'increment' in value
              ? Number(row[key]) + Number(value.increment)
              : value;
        }
      }
      return { count: targets.length };
    },
  });
  const prisma = {
    admission_outbox: outboxDelegate(),
    // Only REVIEWER holds a role; OUTSIDER has no grant at all.
    user_roles: {
      findMany: (args: { where?: { tenant_id?: string; user_id?: string } }) =>
        args.where?.user_id === REVIEWER
          ? userRolesDouble(TENANT, [
              { role: UserRole.REGISTRAR, organization_id: SCHOOL },
            ]).findMany(args)
          : Promise.resolve([]),
    },
    admission_applications: table('admission_applications'),
    admission_policy_versions: table('admission_policy_versions'),
    admission_evidence_requests: table('admission_evidence_requests'),
    admission_reviews: table('admission_reviews'),
    admission_evidence_items: table('admission_evidence_items'),
    admission_evidence_verifications: table('admission_evidence_verifications'),
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      // structuredClone keeps the BigInt sizes and Dates evidence items carry.
      const snapshot = structuredClone(tables);
      try {
        return await fn(prisma);
      } catch (error) {
        Object.assign(tables, snapshot);
        throw error;
      }
    },
  };
  return { prisma, tables };
}

async function harness() {
  const double = createDouble();
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsEvidenceController, AdmissionsReviewController],
    providers: [
      AdmissionsEvidenceRequestService,
      AdmissionsReviewService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: double.prisma },
      ...admissionsScopeProviders(double.prisma),
      { provide: AuditService, useValue: audit },
    ],
  }).compile();
  return {
    evidence: moduleRef.get(AdmissionsEvidenceController),
    reviews: moduleRef.get(AdmissionsReviewController),
    double,
    audit,
  };
}

function as(actor: string): Request {
  return { user: { sub: actor, tenant_id: TENANT } } as Request;
}

function evidenceDto(over: Partial<RequestEvidenceDto> = {}) {
  return Object.assign(new RequestEvidenceDto(), {
    intent_id: 'intent-us042-evidence',
    organization_id: SCHOOL,
    purpose: 'BIRTH_CERTIFICATE',
    ...over,
  });
}

function reviewDto(over: Partial<RecordReviewDto> = {}) {
  return Object.assign(new RecordReviewDto(), {
    intent_id: 'intent-us042-review',
    organization_id: SCHOOL,
    state: 'IN_REVIEW',
    source_versions: { evidence_criteria_version: 2, application_version: 1 },
    conflict_declaration: false,
    ...over,
  });
}

const VERIFICATION_KEYS = [
  'verified',
  'accepted',
  'verification_state',
  'verified_at',
  'verified_by',
];

describe('BPA-ADMISSIONS US-04.2 evidence request and conflict-checked review', () => {
  it('BP-APPLICATION-EVIDENCE-REQUEST-AC-001: Evidence request: a request cannot expand collection or imply rejection', async () => {
    const { evidence, double } = await harness();

    // A purpose the newest approved criteria version dropped is refused, even
    // though an older version allowed it: the request cannot expand collection.
    await expect(
      evidence.requestEvidence(
        as(REVIEWER),
        APPLICATION,
        evidenceDto({
          intent_id: 'intent-us042-outside',
          purpose: 'PRIOR_REPORT',
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_EVIDENCE_OUTSIDE_CRITERIA,
    });
    // A caller without the evidence-request capability is answered as not-found.
    await expect(
      evidence.requestEvidence(as(OUTSIDER), APPLICATION, evidenceDto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(double.tables.admission_evidence_requests).toHaveLength(0);

    const issued = await evidence.requestEvidence(
      as(REVIEWER),
      APPLICATION,
      evidenceDto(),
    );

    // Versioned against the newest criteria; delivery is its own PENDING fact.
    expect(issued).toMatchObject({
      policy_version_id: POLICY_V2,
      deadline_policy_ref: 'DEADLINE-POLICY-2',
      delivery_state: 'PENDING',
    });
    // Receipt/delivery is not verification: no verification fact exists.
    for (const key of VERIFICATION_KEYS) {
      expect(issued).not.toHaveProperty(key);
    }
    // The request implies no rejection: the application state and version are
    // untouched and no decision table is reached.
    expect(double.tables.admission_applications[0]).toMatchObject({
      state: 'SUBMITTED',
      version: 1,
    });
    expect(double.prisma).not.toHaveProperty('admission_decisions');
    expect(double.prisma.admission_outbox.all()).toEqual([
      expect.objectContaining({
        event_type: 'ADMISSION_EVIDENCE_REQUESTED',
        payload: { purpose: 'BIRTH_CERTIFICATE', policy_version: 2 },
      }),
    ]);
  });

  it('BP-APPLICATION-EVIDENCE-REQUEST-AC-001: responses use private file custody and receipt is separate from verification', async () => {
    const { evidence, reviews, double, audit } = await harness();
    const request = await evidence.requestEvidence(
      as(REVIEWER),
      APPLICATION,
      evidenceDto(),
    );

    // The evidence-item routes are refused by the active release profile, the
    // same way as every admissions row, before any handler runs.
    const reflector = new Reflector();
    for (const handler of ['reserve', 'confirmReceipt', 'verify'] as const) {
      const context = {
        getHandler: () => AdmissionsEvidenceItemController.prototype[handler],
        getClass: () => AdmissionsEvidenceItemController,
      } as unknown as ExecutionContext;
      expect(() =>
        new AdmissionsEvidenceItemReleaseGuard(reflector).canActivate(context),
      ).toThrow(DomainException);
      expect(() =>
        new AdmissionsReleaseGuard(reflector).canActivate(context),
      ).toThrow(DomainException);
    }

    // Behind the gate: the real service, with a custody double that reports a
    // clean stored object. REVIEWER may receive evidence but not verify it.
    const stored = new Map<string, EvidenceCustodyObject>();
    const custody: AdmissionsEvidenceCustodyPort = {
      issueUploadCapability: () =>
        Promise.resolve({ uploadUrl: 'https://custody.test/upload' }),
      inspectStoredObject: ({ path }) =>
        Promise.resolve(stored.get(path) ?? null),
    };
    const items = new AdmissionsEvidenceItemService(
      double.prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      new AdmissionsSchoolScope({
        grantedScope: (_tenant, actor, capability) =>
          Promise.resolve(
            actor === REVIEWER && capability === 'admissions.evidence_receive'
              ? { tenantWide: false, organizationIds: [SCHOOL] }
              : null,
          ),
      }),
      custody,
    );
    const reserved = await items.reserve(
      TENANT,
      APPLICATION,
      request.id,
      Object.assign(new AdmissionsReserveEvidenceItemDto(), {
        intent_id: 'intent-us042-item',
        organization_id: SCHOOL,
        mime_type: 'application/pdf',
        size_bytes: 2048,
      }),
      REVIEWER,
    );
    // Private custody: the server chose the path; the client sees only a
    // one-purpose upload capability, never the storage path.
    const row = double.tables.admission_evidence_items[0];
    expect(String(row.custody_path)).toMatch(
      new RegExp(`^admissions-evidence/${TENANT}/${SCHOOL}/${request.id}/`),
    );
    expect(reserved.upload).toMatchObject({ expires_in: 600 });
    expect(JSON.stringify(reserved)).not.toContain('admissions-evidence/');

    stored.set(String(row.custody_path), {
      fileRef: 'file-us042',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      scanState: 'CLEAN',
    });
    const received = await items.confirmReceipt(
      TENANT,
      APPLICATION,
      reserved.item.id,
      Object.assign(new AdmissionsConfirmEvidenceReceiptDto(), {
        intent_id: 'intent-us042-receipt',
        organization_id: SCHOOL,
      }),
      REVIEWER,
    );
    // Receipt does not verify: no verification fact exists and the item view
    // carries no verification field.
    expect(received.receipt_state).toBe('RECEIVED');
    for (const key of VERIFICATION_KEYS)
      expect(received).not.toHaveProperty(key);
    expect(double.tables.admission_evidence_verifications).toHaveLength(0);
    // Holding the receipt capability does not grant verification.
    await expect(
      items.verify(
        TENANT,
        APPLICATION,
        reserved.item.id,
        Object.assign(new AdmissionsVerifyEvidenceItemDto(), {
          intent_id: 'intent-us042-verify',
          organization_id: SCHOOL,
          verification_state: 'VERIFIED',
        }),
        REVIEWER,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });

    // Review still sees the item as unverified: recording a review writes no
    // verification fact and leaves the receipt as it was.
    await reviews.recordReview(as(REVIEWER), APPLICATION, reviewDto());
    expect(double.tables.admission_evidence_verifications).toHaveLength(0);
    expect(double.tables.admission_evidence_items[0]).toMatchObject({
      receipt_state: 'RECEIVED',
    });
    for (const key of VERIFICATION_KEYS) {
      expect(double.tables.admission_evidence_items[0]).not.toHaveProperty(key);
    }
  });

  it('BP-APPLICATION-REVIEW-AC-001: Application review: submitted evidence is not verified evidence', async () => {
    const { reviews, evidence, double } = await harness();
    await evidence.requestEvidence(as(REVIEWER), APPLICATION, evidenceDto());

    // A conflicted reviewer is refused and nothing is recorded.
    await expect(
      reviews.recordReview(
        as(REVIEWER),
        APPLICATION,
        reviewDto({
          intent_id: 'intent-us042-conflicted',
          conflict_declaration: true,
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_REVIEW_CONFLICT_DECLARED,
    });
    expect(double.tables.admission_reviews).toHaveLength(0);

    const review = await reviews.recordReview(
      as(REVIEWER),
      APPLICATION,
      reviewDto(),
    );

    // The review preserves the source versions it read, verbatim.
    expect(review.source_versions).toEqual({
      evidence_criteria_version: 2,
      application_version: 1,
    });
    // Recording a review neither verifies nor accepts evidence and decides nothing.
    for (const key of VERIFICATION_KEYS) {
      expect(review).not.toHaveProperty(key);
    }
    expect(double.tables.admission_evidence_requests[0]).toMatchObject({
      delivery_state: 'PENDING',
    });
    expect(double.tables.admission_applications[0].state).toBe('UNDER_REVIEW');
    expect(double.tables.admission_reviews[0]).toMatchObject({
      reviewer_id: REVIEWER,
      conflict_declared: false,
      review_state: 'IN_REVIEW',
    });
    // The review stores no applicant attribute that could serve as an
    // eligibility proxy: only ids, state, versions and the intent.
    expect(Object.keys(double.tables.admission_reviews[0]).sort()).toEqual(
      [
        'application_id',
        'conflict_declared',
        'created_at',
        'id',
        'intent_id',
        'organization_id',
        'review_state',
        'reviewer_id',
        'source_versions',
        'tenant_id',
      ].sort(),
    );
  });

  it('BP-APPLICATION-REVIEW-AC-001: reviewers see minimum permitted fields and the source versions they reviewed', async () => {
    // The store answers every column (as if `select` were ignored), including
    // evidence custody paths, a free-text reason and person ids: the packet must
    // still return only the closed allowlist.
    const rows: Record<string, Row[]> = {
      admission_reviews: [
        {
          id: 'rev-1',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          application_id: APPLICATION,
          reviewer_id: REVIEWER,
          review_state: 'IN_REVIEW',
          source_versions: {
            evidence_criteria_version: 2,
            application_version: 1,
          },
          created_at: new Date('2026-11-10T12:10:00Z'),
        },
      ],
      admission_corrections: [],
      admission_evidence_requests: [
        {
          id: 'req-1',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          application_id: APPLICATION,
          purpose: 'BIRTH_CERTIFICATE',
          delivery_state: 'PENDING',
          requested_by: REVIEWER,
          storage_path: 'private/evidence/req-1.pdf',
          created_at: new Date('2026-11-10T12:20:00Z'),
        },
      ],
      admission_evidence_items: [],
      admission_evidence_verifications: [],
      admission_offers: [],
      admission_capacity_reservations: [],
      admission_offer_responses: [],
    };
    const delegate = (name: string) => ({
      findMany: (args: { where?: Row }) =>
        Promise.resolve(
          (rows[name] ?? []).filter((row) =>
            Object.entries(args.where ?? {}).every(([key, value]) =>
              value && typeof value === 'object' && 'in' in value
                ? (value as { in: unknown[] }).in.includes(row[key])
                : row[key] === value,
            ),
          ),
        ),
    });
    const prisma = {
      admission_applications: {
        findFirst: () =>
          Promise.resolve({
            id: APPLICATION,
            organization_id: SCHOOL,
            state: 'UNDER_REVIEW',
            version: 2,
            created_at: new Date('2026-11-10T12:00:00Z'),
            updated_at: new Date('2026-11-10T12:10:00Z'),
          }),
      },
      ...Object.fromEntries(Object.keys(rows).map((n) => [n, delegate(n)])),
    };
    const queries = new AdmissionsApplicationQueryService(
      prisma as unknown as PrismaService,
      new AdmissionsSchoolScope({
        grantedScope: (_tenant, actor, capability) =>
          Promise.resolve(
            actor === REVIEWER && capability === 'admissions.review'
              ? { tenantWide: false, organizationIds: [SCHOOL] }
              : null,
          ),
      }),
    );

    const packet = await queries.reviewPacket(
      TENANT,
      REVIEWER,
      APPLICATION,
      SCHOOL,
    );
    expect(Object.keys(packet).sort()).toEqual(
      [...ADMISSIONS_REVIEWER_PACKET_FIELDS.packet].sort(),
    );
    expect(packet.evidence_requests).toEqual([
      {
        id: 'req-1',
        purpose: 'BIRTH_CERTIFICATE',
        delivery_state: 'PENDING',
        created_at: new Date('2026-11-10T12:20:00Z'),
      },
    ]);
    expect(packet.latest_review).toEqual({
      review_state: 'IN_REVIEW',
      source_versions: { evidence_criteria_version: 2, application_version: 1 },
      created_at: new Date('2026-11-10T12:10:00Z'),
    });
    // The request arrived after the review: the queue banner must say so.
    expect(packet.evidence_changed_since_review).toBe(true);
    const text = JSON.stringify(packet);
    expect(text).not.toContain('private/evidence');
    expect(text).not.toContain(REVIEWER);
    for (const key of VERIFICATION_KEYS) expect(packet).not.toHaveProperty(key);

    // A caller without the review capability sees nothing.
    await expect(
      queries.reviewPacket(TENANT, OUTSIDER, APPLICATION, SCHOOL),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
  });
  // OPEN (unproven, tracked in workers/open-questions/backend-it-todo-2026-11-18.md): BP-APPLICATION-REVIEW-AC-001: OPEN QUESTION reviewers cannot infer eligibility from prohibited proxies (spec and BLUEPRINT name no prohibited-proxy catalogue; the reviewer packet infers nothing and keeps a closed allowlist until one is approved)
});
