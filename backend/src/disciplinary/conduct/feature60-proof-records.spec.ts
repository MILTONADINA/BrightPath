import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import {
  ForbiddenException,
  NotFoundException,
  ValidationPipe,
  UnprocessableEntityException,
} from '@nestjs/common';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { DisciplinaryHearingsService } from '../disciplinary-hearings.service';
import { UpdateIncidentDto, UpdateSanctionDto } from '../dto/disciplinary.dto';
import { CreateProtectiveMeasureDto } from '../dto/conduct-protective-measure.dto';
import { ConductCaseListService } from './conduct-case-list.service';
import { ConductEvidenceDisclosureService } from './conduct-evidence-disclosure.service';
import { ConductProtectiveMeasureService } from './conduct-protective-measure.service';
import { ConductWitnessStatementService } from './conduct-witness-statement.service';
import {
  appendCustodyEvent,
  type CustodyEvent,
} from './conduct-evidence-custody.policy';
import {
  excludeProtectiveMeasures,
  protectiveMeasuresNeedingEscalation,
  protectiveStatusAt,
} from './conduct-protective-measure.policy';
import { resolvePartitionAccess } from './conduct-partition-grant.policy';
import { CONDUCT_PARTITIONS } from './conduct-disclosure.policy';

/**
 * Feature 60 proof rows FR-002, FR-003, FR-005 and FR-008 through the real
 * services and policies. Only Prisma is stubbed.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '00000000-0000-4000-8000-000000000002';
const PRINCIPAL = '00000000-0000-4000-8000-0000000000aa';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';
const CASE = '00000000-0000-4000-8000-0000000000c1';
const NOW = new Date('2026-11-12T08:00:00Z');

const grant = (partition: string, over: Record<string, unknown> = {}) => ({
  partition,
  principal_id: PRINCIPAL,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  expires_at: null,
  ...over,
});

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

describe('feature 60 FR-002 protective measures', () => {
  const later = (h: number) => new Date(NOW.getTime() + h * 3_600_000);

  function buildMeasureService() {
    const created: Record<string, any> = {};
    const prisma = {
      behavior_incidents: {
        findFirst: jest.fn(async () => ({ student_id: 'student-1' })),
      },
      students: {
        findFirst: jest.fn(async () => ({
          id: 'student-1',
          organization_id: SCHOOL,
        })),
      },
      conduct_safety_assignments: {
        findFirst: jest.fn(async () => ({ id: 'assignment-1' })),
      },
      conduct_protective_measures: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async (a: any) => {
          created.data = a.data;
          return {
            id: 'measure-1',
            intent_id: a.data.intent_id,
            request_digest: a.data.request_digest,
            action: a.data.action,
            safety_authority_id: a.data.safety_authority_id,
            created_at: a.data.created_at,
            review_by: a.data.review_by,
            expires_at: a.data.expires_at,
          };
        }),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn(async () => ({})) },
      $transaction: jest.fn(async (fn: (c: unknown) => unknown) => fn(prisma)),
    };
    const service = new ConductProtectiveMeasureService(
      prisma as unknown as PrismaService,
    );
    return { service, prisma, created };
  }

  const body = (over: Record<string, unknown> = {}) =>
    Object.assign(new CreateProtectiveMeasureDto(), {
      intent_id: '55555555-5555-4555-8555-555555555555',
      action: 'monitoring',
      reason_code: 'SAFETY_TRIAGE',
      review_by: later(24).toISOString(),
      expires_at: later(48).toISOString(),
      ...over,
    });

  it('BP-BLUEPRINT-0735-001 FR-002: a measure is its own record with the approved least-restrictive action, review-by, expiry and the named safety authority', async () => {
    const { service, created } = buildMeasureService();
    const view = await service.record(
      TENANT,
      PRINCIPAL,
      'incident-1',
      body(),
      NOW,
    );

    expect(created.data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      action: 'monitoring',
      safety_authority_id: PRINCIPAL,
    });
    expect(created.data.review_by.getTime()).toBeLessThan(
      created.data.expires_at.getTime(),
    );
    for (const key of ['finding', 'sanction', 'decision', 'status']) {
      expect(created.data).not.toHaveProperty(key);
    }
    expect(view.status).toBe('active');
  });

  it('BP-BLUEPRINT-0735-001 FR-002: an action outside the approved list, or a review-by after expiry, is refused before any write', async () => {
    for (const over of [
      { action: 'permanent_exclusion' },
      { review_by: later(72).toISOString() },
    ]) {
      const { service, prisma } = buildMeasureService();
      await expect(
        service.record(TENANT, PRINCIPAL, 'incident-1', body(over), NOW),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0735-001 FR-002: a caller with no safety-authority assignment cannot record a measure', async () => {
    const { service, prisma } = buildMeasureService();
    prisma.conduct_safety_assignments.findFirst.mockResolvedValue(
      null as never,
    );
    await expect(
      service.record(TENANT, PRINCIPAL, 'incident-1', body(), NOW),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0735-001 FR-002: an overdue or expired measure escalates for independent review and never shows in finding or sanction lists', () => {
    const base = {
      action: 'monitoring',
      safetyAuthorityId: PRINCIPAL,
      createdAt: NOW.toISOString(),
      kind: 'protective_measure' as const,
    };
    const fresh = {
      ...base,
      id: 'a',
      reviewBy: later(24).toISOString(),
      expiresAt: later(48).toISOString(),
    };
    const overdue = {
      ...base,
      id: 'b',
      reviewBy: later(-1).toISOString(),
      expiresAt: later(48).toISOString(),
    };
    const expired = {
      ...base,
      id: 'c',
      reviewBy: later(-5).toISOString(),
      expiresAt: later(-2).toISOString(),
    };

    expect(protectiveStatusAt(fresh, NOW)).toBe('active');
    expect(protectiveStatusAt(overdue, NOW)).toBe('review_overdue');
    expect(protectiveStatusAt(expired, NOW)).toBe('expired');
    expect(
      protectiveMeasuresNeedingEscalation([fresh, overdue, expired], NOW).map(
        (m) => m.id,
      ),
    ).toEqual(['b', 'c']);

    const mixed = [
      { id: 'finding-1', kind: 'finding' },
      { id: 'b', kind: 'protective_measure' },
      { id: 'sanction-1', kind: 'sanction' },
    ];
    expect(excludeProtectiveMeasures(mixed).map((r) => r.id)).toEqual([
      'finding-1',
      'sanction-1',
    ]);
  });
});

describe('feature 60 FR-003 independent versioned records', () => {
  it('BP-BLUEPRINT-0736-001 FR-003: a client cannot set a case status, finding, resolution or tenant through an edit', async () => {
    const reject = (metatype: new () => object, value: object) =>
      expect(
        pipe.transform(value, { type: 'body', metatype }),
      ).rejects.toBeDefined();
    await reject(UpdateIncidentDto, { status: 'resolved' });
    await reject(UpdateIncidentDto, { resolution_notes: 'guilty' });
    await reject(UpdateIncidentDto, { tenant_id: TENANT });
    await reject(UpdateSanctionDto, { status: 'active' });
  });

  it('BP-BLUEPRINT-0736-001 FR-003: a hearing starts pending and never carries a finding, and mutating a hearing is tenant-scoped so another tenant cannot be traversed', async () => {
    const created: Record<string, any> = {};
    const hearings = {
      findFirst: jest.fn(async () => ({ id: 'h1', is_final: false })),
      create: jest.fn(async (a: any) => {
        created.data = a.data;
        return { id: 'h1' };
      }),
      updateMany: jest.fn(async () => ({ count: 0 })),
    };
    const prisma: Record<string, any> = {
      user_roles: {
        findMany: jest.fn(async () => [
          { role: 'admin', organization_id: SCHOOL },
        ]),
      },
      behavior_incidents: { findFirst: jest.fn(async () => ({ id: 'i1' })) },
      disciplinary_hearings: hearings,
      public_users: { findFirst: jest.fn(async () => ({ id: PRINCIPAL })) },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    prisma.$transaction = jest.fn(async (fn: (c: unknown) => unknown) =>
      fn(prisma),
    );
    const service = new DisciplinaryHearingsService(
      prisma as unknown as PrismaService,
    );
    const actor = { tenantId: TENANT, actorId: PRINCIPAL };

    await service.scheduleHearing(actor, {
      incident_id: '00000000-0000-4000-8000-000000000003',
      hearing_date: '2026-11-20',
      panel_members: ['Principal'],
    });
    expect(created.data.decision).toBe('pending');
    expect(created.data.tenant_id).toBe(TENANT);
    expect(created.data).not.toHaveProperty('decision_rationale');

    await service
      .updateHearing(
        'h1',
        { tenantId: OTHER_TENANT, actorId: PRINCIPAL },
        { venue: 'Hall' },
      )
      .catch(() => undefined);
    for (const call of hearings.updateMany.mock.calls as any[][]) {
      expect(call[0].where.tenant_id).toBe(OTHER_TENANT);
      expect(call[0].where.tenant_id).not.toBe(TENANT);
    }
    for (const call of hearings.findFirst.mock.calls as any[][]) {
      expect(call[0].where.tenant_id).toBeDefined();
    }
  });
});

describe('feature 60 FR-005 witness and evidence partition', () => {
  function chainOf(digest: string): CustodyEvent[] {
    return appendCustodyEvent([], {
      kind: 'ingested',
      objectDigest: digest,
      custodianId: 'custodian-1',
    });
  }
  const rowsOf = (chain: CustodyEvent[]) =>
    chain.map((e) => ({
      seq: e.seq,
      kind: e.kind,
      object_digest: e.objectDigest,
      custodian_id: e.custodianId,
      chain_digest: e.chainDigest,
      intent_id: 'i',
      request_digest: 'r',
      created_at: NOW,
    }));

  function buildDisclosure(grants: unknown[], rows: unknown[]) {
    const prisma = {
      user_roles: {
        findMany: jest.fn(async () => [
          { role: UserRole.ADMIN, organization_id: SCHOOL },
        ]),
      },
      conduct_evidence_items: {
        findFirst: jest.fn(async () => ({
          id: 'ev-1',
          organization_id: SCHOOL,
        })),
      },
      conduct_purpose_grants: { findMany: jest.fn(async () => grants) },
      conduct_custody_events: { findMany: jest.fn(async () => rows) },
      ...auditFactsFake(),
      // No retention run names the item: nothing is sealed (FR-014).
      conduct_retention_runs: { findMany: jest.fn(async () => []) },
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    return {
      prisma,
      service: new ConductEvidenceDisclosureService(
        prisma as unknown as PrismaService,
      ),
    };
  }

  it('BP-BLUEPRINT-0738-001 FR-005: a wrong-purpose request cannot read witness statements through general incident access', async () => {
    const prisma = {
      user_roles: {
        findMany: jest.fn(async () => [
          { role: UserRole.ADMIN, organization_id: SCHOOL },
        ]),
      },
      conduct_purpose_grants: {
        findMany: jest.fn(async () => [grant('allegation')]),
      },
      behavior_incidents: {
        findFirst: jest.fn(async () => ({
          id: CASE,
          witnesses: 'Witness note',
          students: { organization_id: SCHOOL },
        })),
      },
      disciplinary_hearings: { findMany: jest.fn(async () => []) },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    const service = new ConductWitnessStatementService(
      prisma as unknown as PrismaService,
    );
    const failure = await service
      .listWitnessStatements(TENANT, PRINCIPAL, CASE, {}, NOW)
      .catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(ForbiddenException);
    expect((failure as ForbiddenException).getResponse()).toMatchObject({
      code: 'PURPOSE_NOT_GRANTED',
    });
    expect(prisma.disciplinary_hearings.findMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0738-001 FR-005: protected evidence is disclosed only with the exact grant, an intact chain, a non-quarantined object and the current digest', async () => {
    const chain = chainOf('sha256:aaa');
    const ok = buildDisclosure([grant('protected_evidence')], rowsOf(chain));
    await expect(
      ok.service.disclose(TENANT, PRINCIPAL, 'ev-1', 'sha256:aaa', NOW),
    ).resolves.toEqual({ evidence_id: 'ev-1', object_digest: 'sha256:aaa' });
    expect(ok.prisma.audit_logs.create).toHaveBeenCalledTimes(1);

    const noGrant = buildDisclosure(
      [grant('allegation'), grant('witness')],
      rowsOf(chain),
    );
    await expect(
      noGrant.service.disclose(TENANT, PRINCIPAL, 'ev-1', 'sha256:aaa', NOW),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      noGrant.prisma.conduct_custody_events.findMany,
    ).not.toHaveBeenCalled();

    const tampered = rowsOf(chain).map((r) => ({
      ...r,
      object_digest: 'sha256:evil',
    }));
    const broken = buildDisclosure([grant('protected_evidence')], tampered);
    await expect(
      broken.service.disclose(TENANT, PRINCIPAL, 'ev-1', 'sha256:evil', NOW),
    ).rejects.toMatchObject({ response: { code: 'CUSTODY_BROKEN' } });

    const quarantined = appendCustodyEvent(chain, {
      kind: 'quarantined',
      objectDigest: 'sha256:aaa',
      custodianId: 'custodian-1',
    });
    const held = buildDisclosure(
      [grant('protected_evidence')],
      rowsOf(quarantined),
    );
    await expect(
      held.service.disclose(TENANT, PRINCIPAL, 'ev-1', 'sha256:aaa', NOW),
    ).rejects.toMatchObject({ response: { code: 'DISCLOSURE_DENIED' } });

    const wrongObject = buildDisclosure(
      [grant('protected_evidence')],
      rowsOf(chain),
    );
    await expect(
      wrongObject.service.disclose(
        TENANT,
        PRINCIPAL,
        'ev-1',
        'sha256:other',
        NOW,
      ),
    ).rejects.toMatchObject({ response: { code: 'CUSTODY_BROKEN' } });
  });

  it('BP-BLUEPRINT-0738-001 FR-005: a correction appends an attributable event and keeps the lawful original', () => {
    const original = chainOf('sha256:aaa');
    const corrected = appendCustodyEvent(original, {
      kind: 'correction_appended',
      objectDigest: 'sha256:bbb',
      custodianId: 'custodian-2',
    });
    expect(corrected).toHaveLength(2);
    expect(corrected[0]).toEqual(original[0]);
    expect(corrected[1]).toMatchObject({ seq: 2, custodianId: 'custodian-2' });
  });

  it('BP-BLUEPRINT-0738-001 FR-005: evidence outside the caller school is the same 404 as an unknown id', async () => {
    const { prisma, service } = buildDisclosure(
      [grant('protected_evidence')],
      [],
    );
    prisma.conduct_evidence_items.findFirst.mockResolvedValue(null as never);
    await expect(
      service.disclose(TENANT, PRINCIPAL, 'ev-x', 'sha256:aaa', NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.conduct_evidence_items.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: 'ev-x',
      tenant_id: TENANT,
    });
  });
});

describe('feature 60 FR-008 purpose-partitioned access', () => {
  it('BP-BLUEPRINT-0741-001 FR-008: school-admin role holders with no purpose grant list no case and read no partition', async () => {
    const prisma = {
      user_roles: {
        findMany: jest.fn(async () => [
          { role: UserRole.ADMIN, organization_id: null },
        ]),
      },
      conduct_purpose_grants: { findMany: jest.fn(async () => []) },
      behavior_incidents: { findMany: jest.fn(async () => []) },
    };
    const service = new ConductCaseListService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.listCases(TENANT, PRINCIPAL, {}, NOW),
    ).resolves.toEqual({
      items: [],
      next_cursor: null,
    });
    expect(prisma.behavior_incidents.findMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0741-001 FR-008: only partitions with an exact current grant for the same principal, tenant and school are returned', () => {
    const toPolicy = (g: ReturnType<typeof grant>) => ({
      partition: g.partition as (typeof CONDUCT_PARTITIONS)[number],
      principalId: g.principal_id,
      tenantId: g.tenant_id,
      organizationId: g.organization_id,
      expiresAt: g.expires_at as string | null,
    });
    const decision = resolvePartitionAccess({
      principalId: PRINCIPAL,
      tenantId: TENANT,
      organizationId: SCHOOL,
      requested: [...CONDUCT_PARTITIONS],
      at: NOW,
      grants: [
        toPolicy(grant('allegation')),
        toPolicy(grant('witness', { organization_id: SCHOOL_B })),
        toPolicy(grant('protected_evidence', { tenant_id: OTHER_TENANT })),
        toPolicy(grant('appeal', { principal_id: 'someone-else' })),
        toPolicy(grant('outcome', { expires_at: '2026-11-01T00:00:00Z' })),
        toPolicy(grant('safeguarding', { expires_at: '2026-12-01T00:00:00Z' })),
      ],
    });
    expect(decision.granted).toEqual(['allegation', 'safeguarding']);
    expect(decision.denied).toEqual([
      'witness',
      'protected_evidence',
      'appeal',
      'outcome',
    ]);
  });

  it('BP-BLUEPRINT-0741-001 FR-008: the case list predicates tenant and the granted leaf, and names withheld partitions by class only', async () => {
    const prisma = {
      user_roles: {
        findMany: jest.fn(async () => [
          { role: UserRole.ADMIN, organization_id: SCHOOL },
          { role: UserRole.ADMIN, organization_id: SCHOOL_B },
        ]),
      },
      conduct_purpose_grants: {
        findMany: jest.fn(async () => [grant('allegation')]),
      },
      behavior_incidents: {
        findMany: jest.fn(async () => [
          {
            id: CASE,
            created_at: new Date('2026-11-01T08:00:00Z'),
            students: { organization_id: SCHOOL },
            conduct_allegations: [
              {
                id: 'alg-1',
                learner_status: 'allegation',
                reported_at_instant: new Date('2026-11-01T07:00:00Z'),
              },
            ],
          },
        ]),
      },
    };
    const service = new ConductCaseListService(
      prisma as unknown as PrismaService,
    );
    const page = await service.listCases(TENANT, PRINCIPAL, {}, NOW);

    const where = prisma.behavior_incidents.findMany.mock.calls[0][0].where;
    expect(where.tenant_id).toBe(TENANT);
    expect(where.students.organization_id).toEqual({ in: [SCHOOL] });
    expect(page.items).toHaveLength(1);
    const serialized = JSON.stringify(page.items[0]);
    for (const withheld of [
      'witness',
      'protected_evidence',
      'safeguarding',
      'appeal',
      'outcome',
    ]) {
      expect(serialized).toContain(withheld);
    }
    expect(serialized).not.toContain('narrative');
  });
});
