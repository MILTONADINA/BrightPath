import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { RecruitmentApplicationInboxService } from './recruitment-application-inbox.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

// Spec: features/feature-32-recruitment.md US-32.2 (staff side), API
// Requirements "Application inbox / reviewer packet" (recruitment.application.
// review + tenant + school + not conflicted; keyset, limit <= 100), Screen
// Requirements ("application inbox with factual completeness only (no score,
// rank or recommended column anywhere)") and FR-015. Acceptance:
// BP-RECRUITMENT-DATA-MINIMIZATION-AC-001 and BP-RECRUITMENT-HUMAN-DECISION-AC-001.
// Two tenants and two sibling schools are constructed separately.

const TENANT = 'tenant-1';
const OTHER_TENANT = 'tenant-2';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const REVIEWER = '5c000000-0000-4000-8000-00000000000c';
const CONFLICTED = '5c000000-0000-4000-8000-00000000000d';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const OTHER_TENANT_REQUISITION = '3e000000-0000-4000-8000-000000000009';

type Row = Record<string, unknown>;

function actor(overrides: Partial<RequisitionActor> = {}): RequisitionActor {
  return {
    tenantId: TENANT,
    userId: REVIEWER,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
    ...overrides,
  };
}

function application(index: number, overrides: Row = {}): Row {
  return {
    id: `a${String(index).padStart(7, '0')}-0000-4000-8000-000000000000`,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    requisition_id: REQUISITION,
    requisition_revision: 3,
    version: 1,
    fields: {
      full_name: `Applicant ${index}`,
      contact_email: `applicant${index}@example.test`,
      qualifications: 'Diploma in Education',
      // A protected key that must never surface, even if it were stored.
      date_of_birth: '1990-01-01',
    },
    contact_hash: 'h'.repeat(64),
    duplicate_review_flag: false,
    status: 'submitted',
    submitted_at: new Date(Date.UTC(2026, 10, 1, 8, index)),
    withdrawn_at: null,
    ...overrides,
  };
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (value !== null && typeof value === 'object' && 'in' in value) {
      return (value as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === value;
  });
}

function createPrisma(options: {
  requisitions?: Row[];
  applications?: Row[];
  policies?: Row[];
}) {
  const requisitions = options.requisitions ?? [
    {
      id: REQUISITION,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      revision: 4,
      conflict_declarations: [CONFLICTED],
    },
    {
      id: OTHER_TENANT_REQUISITION,
      tenant_id: OTHER_TENANT,
      organization_id: SCHOOL_A,
      revision: 1,
      conflict_declarations: [],
    },
  ];
  const applications = options.applications ?? [];
  const policies = options.policies ?? [
    {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      status: 'published',
      version_no: 2,
      required_application_fields: [
        'full_name',
        'qualifications',
        'availability',
      ],
    },
  ];
  const applicationQueries: Row[] = [];
  const policyQueries: Row[] = [];
  const prisma = {
    recruitment_requisitions: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          requisitions.find((row) => matches(row, where)) ?? null,
      ),
    },
    recruitment_applications: {
      findMany: jest.fn(
        async (args: {
          where: Row;
          take: number;
          cursor?: { id: string };
          skip?: number;
        }) => {
          applicationQueries.push(args.where);
          const ordered = applications
            .filter((row) => matches(row, args.where))
            .sort(
              (a, b) =>
                (a.submitted_at as Date).getTime() -
                  (b.submitted_at as Date).getTime() ||
                String(a.id).localeCompare(String(b.id)),
            );
          const start = args.cursor
            ? ordered.findIndex((row) => row.id === args.cursor?.id) +
              (args.skip ?? 0)
            : 0;
          return ordered.slice(start, start + args.take);
        },
      ),
    },
    recruitment_policy_versions: {
      findFirst: jest.fn(async ({ where }: { where: Row }) => {
        policyQueries.push(where);
        return policies.find((row) => matches(row, where)) ?? null;
      }),
    },
  };
  return {
    prisma,
    applicationQueries,
    policyQueries,
    service: new RecruitmentApplicationInboxService(
      prisma as unknown as PrismaService,
    ),
  };
}

async function refusalOf(promise: Promise<unknown>): Promise<DomainException> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a refusal');
}

const FORBIDDEN_KEYS = /score|rank|recommend|fit|rating|percentile/i;

function allKeys(value: unknown): string[] {
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value as Row).flatMap(([key, inner]) => [
    key,
    ...allKeys(inner),
  ]);
}

describe('RecruitmentApplicationInboxService', () => {
  it('US-32.2 lists the applications of an in-scope requisition with factual completeness only', async () => {
    const { service } = createPrisma({
      applications: [
        application(1),
        application(2, {
          fields: {
            full_name: 'Applicant 2',
            availability: 'Now',
            qualifications: 'BEd',
          },
        }),
      ],
    });

    const page = await service.list(actor(), REQUISITION, {});

    expect(page.requisition_id).toBe(REQUISITION);
    expect(page.data).toHaveLength(2);
    expect(page.data[0].completeness).toEqual({
      policy_version_no: 2,
      required_fields: ['full_name', 'qualifications', 'availability'],
      missing: ['availability'],
      complete: false,
    });
    expect(page.data[1].completeness?.complete).toBe(true);
    expect(page.has_more).toBe(false);
    expect(page.next_after).toBeNull();
  });

  it('US-32.2 has no score, rank, recommendation or fit field anywhere in the page', async () => {
    const { service } = createPrisma({
      applications: [application(1), application(2)],
    });

    const page = await service.list(actor(), REQUISITION, {});

    expect(allKeys(page).filter((key) => FORBIDDEN_KEYS.test(key))).toEqual([]);
  });

  it('US-32.2 projects only the name as written: no contact data and no protected field', async () => {
    const { service } = createPrisma({ applications: [application(1)] });

    const [row] = (await service.list(actor(), REQUISITION, {})).data;

    expect(row.full_name).toBe('Applicant 1');
    expect(JSON.stringify(row)).not.toContain('applicant1@example.test');
    expect(JSON.stringify(row)).not.toContain('1990-01-01');
    expect(row).not.toHaveProperty('fields');
    expect(row).not.toHaveProperty('contact_hash');
  });

  it('US-32.2 flags an application made against an earlier requisition revision as a fact, not a judgement', async () => {
    const { service } = createPrisma({ applications: [application(1)] });

    const [row] = (await service.list(actor(), REQUISITION, {})).data;

    expect(row.requisition_revision).toBe(3);
    expect(row.requisition_revision_changed).toBe(true);
  });

  it('US-32.2 refuses a cross-tenant actor with a non-disclosing 404 and reads no application', async () => {
    const { service, prisma } = createPrisma({
      applications: [application(1)],
    });

    const refusal = await refusalOf(
      service.list(
        actor({
          tenantId: OTHER_TENANT,
          scope: { tenantWide: true, organizationIds: [] },
        }),
        REQUISITION,
        {},
      ),
    );

    expect(refusal.code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(refusal.getStatus()).toBe(404);
    expect(prisma.recruitment_applications.findMany).not.toHaveBeenCalled();
  });

  it('US-32.2 refuses a sibling-school actor with a non-disclosing 404 and reads no application', async () => {
    const { service, prisma } = createPrisma({
      applications: [application(1)],
    });

    const refusal = await refusalOf(
      service.list(
        actor({ scope: { tenantWide: false, organizationIds: [SCHOOL_B] } }),
        REQUISITION,
        {},
      ),
    );

    expect(refusal.code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(prisma.recruitment_applications.findMany).not.toHaveBeenCalled();
  });

  it('US-32.2 never returns another tenant or a sibling school application stored under the same requisition id', async () => {
    const { service } = createPrisma({
      applications: [
        application(1),
        application(2, { tenant_id: OTHER_TENANT }),
        application(3, { organization_id: SCHOOL_B }),
      ],
    });

    const page = await service.list(actor(), REQUISITION, {});

    expect(page.data.map((row) => row.full_name)).toEqual(['Applicant 1']);
  });

  it('US-32.2 refuses a reviewer the requisition declares conflicted before any application is read', async () => {
    const { service, prisma } = createPrisma({
      applications: [application(1)],
    });

    const refusal = await refusalOf(
      service.list(actor({ userId: CONFLICTED }), REQUISITION, {}),
    );

    expect(refusal.code).toBe(
      ErrorCode.RECRUITMENT_REQUISITION_ACTOR_CONFLICTED,
    );
    expect(refusal.getStatus()).toBe(403);
    expect(prisma.recruitment_applications.findMany).not.toHaveBeenCalled();
  });

  it('US-32.2 predicates every application and policy query on tenant and the requisition school', async () => {
    const { service, applicationQueries, policyQueries } = createPrisma({
      applications: [application(1)],
    });

    await service.list(actor(), REQUISITION, { status: 'submitted' });

    expect(applicationQueries).toEqual([
      {
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        requisition_id: REQUISITION,
        status: 'submitted',
      },
    ]);
    expect(policyQueries[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
    });
  });

  it('US-32.2 pages by keyset with a default of 25 and declares completeness with has_more', async () => {
    const rows = Array.from({ length: 30 }, (_, i) => application(i + 1));
    const { service, prisma } = createPrisma({ applications: rows });

    const first = await service.list(actor(), REQUISITION, {});
    expect(first.data).toHaveLength(25);
    expect(first.has_more).toBe(true);
    expect(first.next_after).toBe(first.data[24].id);
    expect(prisma.recruitment_applications.findMany.mock.calls[0][0].take).toBe(
      26,
    );

    const second = await service.list(actor(), REQUISITION, {
      after: first.next_after ?? undefined,
    });
    expect(second.data).toHaveLength(5);
    expect(second.has_more).toBe(false);
    expect(second.next_after).toBeNull();
    expect(
      new Set([...first.data, ...second.data].map((row) => row.id)).size,
    ).toBe(30);
  });

  it('US-32.2 never reads more than 100 applications plus the look-ahead row', async () => {
    const { service, prisma } = createPrisma({
      applications: [application(1)],
    });

    await service.list(actor(), REQUISITION, { limit: 500 });

    expect(prisma.recruitment_applications.findMany.mock.calls[0][0].take).toBe(
      101,
    );
  });

  it('US-32.2 reports completeness as unavailable when no recruitment policy is published', async () => {
    const { service } = createPrisma({
      applications: [application(1)],
      policies: [],
    });

    const [row] = (await service.list(actor(), REQUISITION, {})).data;

    expect(row.completeness).toBeNull();
  });

  it('US-32.2 performs no write: the inbox is a read and creates no decision, offer or message', async () => {
    const { service, prisma } = createPrisma({
      applications: [application(1)],
    });

    await service.list(actor(), REQUISITION, {});

    const surfaces = Object.values(prisma).flatMap((model) =>
      Object.keys(model),
    );
    expect(surfaces.sort()).toEqual(['findFirst', 'findFirst', 'findMany']);
  });
});
