/*
 * PENDING-MIGRATION-COVERAGE: privacy_incidents @ 20261110124443_81_privacy_incident_register.sql
 * PENDING-MIGRATION-COVERAGE: privacy_incident_events @ 20261110124443_81_privacy_incident_register.sql
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SecurityIncidentsService } from './security-incidents.service';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';
import { SecurityIncidentActorsService } from './security-incident-actors.service';
import {
  actorOf as d3ActorOf,
  SCHOOL_A as D3_SCHOOL_A,
  SCHOOL_B as D3_SCHOOL_B,
  SecurityOpsFakeDb,
  seedProfile,
  TENANT as D3_TENANT,
} from './security-ops-fake-db.spec-helper';

const TENANT = 'tenant-1';
const USER = 'user-1';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('SecurityIncidentsService', () => {
  let service: SecurityIncidentsService;
  let prisma: {
    $queryRaw: jest.Mock;
    profiles: { findUnique: jest.Mock; findFirst: jest.Mock };
    security_incidents: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
        findFirst: jest.fn(),
      },
      security_incidents: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'i1' }),
        update: jest.fn().mockResolvedValue({ id: 'i1' }),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityIncidentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(SecurityIncidentsService);
  });

  afterEach(() => jest.clearAllMocks());

  const dto = () => ({
    id: '20000000-0000-4000-8000-000000000001',
    incident_type: 'theft',
    severity: 'high',
    title: 'Stolen laptop',
    description: 'A laptop was reported missing from the lab',
    location: 'Computer Lab',
  });

  describe('create', () => {
    it('derives tenant + reported_by from the caller and creates', async () => {
      await service.create(dto(), USER, TENANT_WIDE);
      const data = prisma.security_incidents.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: TENANT,
        reported_by: USER,
        incident_type: 'theft',
        severity: 'high',
        title: 'Stolen laptop',
        location: 'Computer Lab',
        status: 'open',
        witnesses: [],
        persons_involved: [],
      });
      expect(data.occurred_at).toBeInstanceOf(Date);
      expect(data.created_at).toBeInstanceOf(Date);
      expect(data.updated_at).toBeInstanceOf(Date);
    });

    it('rejects when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.create(dto(), USER, TENANT_WIDE),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('accepts the reporter school and rejects an unrelated school scope', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        organization_id: 'school-A',
      });
      await expect(
        service.create(dto(), USER, {
          tenantWide: false,
          organizationIds: ['school-A'],
        }),
      ).resolves.toEqual({ id: 'i1' });

      prisma.security_incidents.findFirst.mockResolvedValue(null);
      await expect(
        service.create(dto(), USER, {
          tenantWide: false,
          organizationIds: ['school-B'],
        }),
      ).rejects.toThrow('not scoped to that campus');
    });

    it('uses the supplied occurred_at when provided', async () => {
      const when = '2026-01-01T08:00:00.000Z';
      await service.create({ ...dto(), occurred_at: when }, USER, TENANT_WIDE);
      const data = prisma.security_incidents.create.mock.calls[0][0].data;
      expect(data.occurred_at).toEqual(new Date(when));
    });

    it('R77: idempotent replay is a NO-OP — returns the existing row, never overwrites investigation state', async () => {
      // Server-side state after a supervisor resolved + investigated it.
      const resolved = {
        id: 'fixed-id',
        status: 'resolved',
        witnesses: ['w1'],
        persons_involved: ['p1'],
        action_taken: 'Detained and reported',
      };
      prisma.security_incidents.findFirst.mockResolvedValue(resolved);
      const result = await service.create(
        { ...dto(), id: 'fixed-id' },
        USER,
        TENANT_WIDE,
      );
      // The replay must NOT reopen ('open') or wipe the investigation arrays.
      expect(result).toBe(resolved);
      expect(prisma.security_incidents.update).not.toHaveBeenCalled();
      expect(prisma.security_incidents.create).not.toHaveBeenCalled();
    });

    it('idempotent replay: creates with the supplied id when new', async () => {
      prisma.security_incidents.findFirst.mockResolvedValue(null);
      await service.create({ ...dto(), id: 'fixed-id' }, USER, TENANT_WIDE);
      const data = prisma.security_incidents.create.mock.calls[0][0].data;
      expect(data.id).toBe('fixed-id');
      expect(data.tenant_id).toBe(TENANT);
    });

    it('returns the reporter-owned winner when concurrent creates collide', async () => {
      const winner = {
        id: dto().id,
        tenant_id: TENANT,
        reported_by: USER,
        title: 'Stolen laptop',
      };
      prisma.security_incidents.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(winner);
      prisma.security_incidents.create.mockRejectedValue({ code: 'P2002' });

      await expect(service.create(dto(), USER, TENANT_WIDE)).resolves.toBe(
        winner,
      );
      expect(prisma.security_incidents.findFirst).toHaveBeenLastCalledWith({
        where: { id: dto().id, tenant_id: TENANT, reported_by: USER },
      });
    });

    it('does not resolve a UUID collision to another tenant or reporter', async () => {
      prisma.security_incidents.findFirst.mockResolvedValue(null);
      prisma.security_incidents.create.mockRejectedValue({ code: 'P2002' });

      await expect(
        service.create(dto(), USER, TENANT_WIDE),
      ).rejects.toMatchObject({
        code: 'P2002',
      });
    });

    it('threads action_taken through', async () => {
      await service.create(
        { ...dto(), action_taken: 'reported to police' },
        USER,
        TENANT_WIDE,
      );
      const data = prisma.security_incidents.create.mock.calls[0][0].data;
      expect(data.action_taken).toBe('reported to police');
    });
  });

  describe('list', () => {
    it('scopes to the tenant and paginates', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([{ id: 'i1' }])
        .mockResolvedValueOnce([{ total: 1n }]);
      const res = await service.list(USER, { page: 2, limit: 10 }, TENANT_WIDE);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
      expect(res.meta).toEqual({ total: 1, page: 2, limit: 10 });
    });

    it('applies default pagination', async () => {
      await service.list(USER, {}, TENANT_WIDE);
      const query = prisma.$queryRaw.mock.calls[0][0];
      expect(query.strings.join('?')).toContain('OFFSET ? LIMIT ?');
      expect(query.values).toEqual(expect.arrayContaining([0, 25]));
    });

    it('filters a school-scoped list on the school recorded on the incident', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      await service.list(
        USER,
        {},
        {
          tenantWide: false,
          organizationIds: ['school-A'],
        },
      );
      const sql = prisma.$queryRaw.mock.calls[0][0];
      expect(sql.strings.join('?')).toContain('incident.organization_id IN');
      expect(sql.values).toContain('school-A');
    });
  });
});

// Feature 81 (BPB-SECURITY-OPERATIONS-INCIDENTS) D3 domain anchors: the
// privacy-incident register (privacy_incidents*, DC-2) is a separate record
// family from this patrol/campus-incident service.
import { randomUUID as f81Uuid } from 'node:crypto';
import { TRACKED_ITEMS as F81_ITEMS } from '../common/graph-security-operations-incidents-policy-helper';
import {
  HANDLER as F81_HANDLER,
  NOW as F81_NOW,
  STRANGER as F81_STRANGER,
  privacyIncidentWorld as f81World,
} from './testing/privacy-incident-world';
import { refusalOf as f81Refusal } from './testing/privacy-incident-refusal';

describe('BPB-SECURITY-OPERATIONS-INCIDENTS domain', () => {
  it('BP-INCIDENT-MANAGE-AC-001 Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently', async () => {
    expect(Array.from(F81_ITEMS).length).toBeGreaterThan(0);
    for (const left of F81_ITEMS) {
      const w = await f81World();
      await w.toCorrection([left]);
      const r = await f81Refusal(
        w.helper.transition(
          F81_HANDLER,
          w.id,
          { intent_id: f81Uuid(), to: 'CLOSED', baseVersion: w.version() },
          'c',
          F81_NOW,
        ),
      );
      expect(r.details).toMatchObject({
        refusal: 'INCIDENT_NOT_CLOSABLE',
        unresolvedItems: [left],
      });
    }
  });

  it('BP-BLUEPRINT-0439-AC-001 Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline', async () => {
    const w = await f81World();
    await w.step('TRIAGE');
    await w.step('CONTAINMENT');
    await w.step('EVIDENCE');
    await w.step('ASSESSMENT', { evidence_digest: 'sha256:f' });
    expect(await w.step('NOTIFICATION_DECISION')).toMatchObject({
      deadlineBasis: 'UNDECIDED',
      deadlineState: 'UNDECIDED',
      routeTo: 'COMPETENT_AUTHORITY',
    });
    expect(w.prisma.privacy_incidents.rows[0].deadline_basis).toBe('UNDECIDED');
  });

  it('BP-BLUEPRINT-0490-AC-001 Skipping from report to notified on an unverified story is refused', async () => {
    const w = await f81World();
    const r = await f81Refusal(
      w.helper.transition(
        F81_HANDLER,
        w.id,
        { intent_id: f81Uuid(), to: 'NOTIFIED', baseVersion: 1 },
        'k',
        F81_NOW,
      ),
    );
    expect(r).toMatchObject({
      code: 'PRIVACY_INCIDENT.TRANSITION.NOT_ALLOWED',
      details: { refusal: 'TRANSITION_NOT_ALLOWED' },
    });
    expect(
      w.prisma.privacy_incident_events.rows.some(
        (e) =>
          e.kind === 'REFUSAL' && e.refusal_code === 'TRANSITION_NOT_ALLOWED',
      ),
    ).toBe(true);
  });

  it('BP-INCIDENT-MANAGE-AC-001 Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access', async () => {
    const w = await f81World();
    expect(await w.helper.get(F81_HANDLER, w.id, F81_NOW)).toMatchObject({
      suspectedOrConfirmed: 'SUSPECTED',
      scopeUncertain: true,
      open: true,
    });
    expect(
      (await f81Refusal(w.helper.get(F81_STRANGER, w.id, F81_NOW))).code,
    ).toBe('RESOURCE.NOT_FOUND');
  });
});

describe('feature 81 incident register is not yet deployed', () => {
  // The tables come from 20261110124443_81_privacy_incident_register.sql; this file's fixtures model them
  // before deployment, so the deployment-catalog gate requires this label.
  const pendingSchema = () =>
    readFileSync(join(__dirname, '../../prisma/schema.prisma'), 'utf8');
  it('declares the Prisma model the pending migration creates [PENDING MIGRATION — NOT DEPLOYED: privacy_incidents]', () => {
    expect(pendingSchema()).toMatch(/^model privacy_incidents \{/m);
  });
  it('declares the Prisma model the pending migration creates [PENDING MIGRATION — NOT DEPLOYED: privacy_incident_events]', () => {
    expect(pendingSchema()).toMatch(/^model privacy_incident_events \{/m);
  });
});

// ---------------------------------------------------------------------------
// Feature 33 anchor (Test Coverage Map, D3): the restricted incident record.
// ---------------------------------------------------------------------------

describe('SecurityIncidentEvidenceService (FR-004, FR-005, FR-006, US-33.3)', () => {
  const REPORTER = '33333333-3333-4333-8333-333333333333';
  const FORMER = '66666666-6666-4666-8666-666666666666';
  const CURRENT = '88888888-8888-4888-8888-888888888888';
  const REVIEWER = '99999999-9999-4999-8999-999999999999';
  const LEARNER_REF = 'learner-ref-0042';
  const uuid = (n: number) =>
    `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const t0 = new Date('2026-05-01T09:00:00Z');
  const t1 = new Date('2026-05-01T12:00:00Z');
  const t1Later = new Date('2026-05-01T13:00:00Z');
  const afterRetention = new Date('2026-05-04T09:00:00Z');
  const SUMMARY_KEYS = [
    'external_reports',
    'id',
    'incident_type',
    'legal_hold',
    'location',
    'occurred_at',
    'retention_class',
    'severity',
    'status',
    'title',
  ];

  it('BPA-SECURITY-OPERATIONS D3 BP-SECURITY-INCIDENT-AC-001: category or history cannot infer dangerousness; evidence follows current actors', async () => {
    const db = new SecurityOpsFakeDb();
    for (const p of [REPORTER, FORMER, CURRENT, REVIEWER]) seedProfile(db, p);
    db.seed('security_retention_policies', {
      tenant_id: D3_TENANT,
      organization_id: D3_SCHOOL_A,
      record_kind: 'incident_evidence',
      retention_class: 'incident_lb08',
      period_days: 1,
      version: 1,
    });
    const prisma = db as unknown as PrismaService;
    const evidence = new SecurityIncidentEvidenceService(prisma);
    const actors = new SecurityIncidentActorsService(prisma);
    const reporter = d3ActorOf(REPORTER);
    const review = d3ActorOf(REVIEWER);
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch' as never)
      .mockImplementation((() => {
        throw new Error('outbound call from security-ops');
      }) as never);

    try {
      // Prior history: two earlier weapon allegations naming the same learner.
      for (const n of [1, 2]) {
        await evidence.record(
          reporter,
          {
            id: uuid(100 + n),
            incident_type: 'weapon',
            severity: 'high',
            title: `Prior ${n}`,
            description: 'Earlier allegation',
            location: 'Gate',
          },
          t0,
        );
        await evidence.appendEvidence(
          reporter,
          uuid(100 + n),
          {
            intent_id: uuid(200 + n),
            description: 'Names learner',
            reason: 'detail',
            persons_involved: [LEARNER_REF],
          },
          t0,
        );
      }
      // The incident under test: category "weapon", same learner.
      const INCIDENT = uuid(300);
      const summary = await evidence.record(
        reporter,
        {
          id: INCIDENT,
          incident_type: 'weapon',
          severity: 'high',
          title: 'Gate report',
          description: 'Alleged item seen',
          location: 'Block C',
        },
        t0,
      );
      await evidence.appendEvidence(
        reporter,
        INCIDENT,
        {
          intent_id: uuid(301),
          description: 'Alleged item seen',
          reason: 'persons',
          persons_involved: [LEARNER_REF],
        },
        t0,
      );

      // No dangerousness flag, risk score, person label or external report.
      expect(Object.keys(summary).sort()).toEqual(SUMMARY_KEYS);
      expect(summary.external_reports).toEqual([]);
      expect(fetchSpy).not.toHaveBeenCalled();
      const inferenceWords = /danger|risk|score|label|flag|threat/i;
      for (const row of db.rows('security_incidents')) {
        expect(Object.keys(row).filter((k) => inferenceWords.test(k))).toEqual(
          [],
        );
      }
      expect(db.writtenTables().sort()).toEqual([
        'audit_logs',
        'security_incident_actors',
        'security_incident_evidence_versions',
        'security_incidents',
      ]);
      await expect(
        evidence.record(
          reporter,
          {
            id: uuid(302),
            incident_type: 'weapon',
            severity: 'high',
            title: 't',
            description: 'd',
            location: 'l',
            dangerousness: 'high',
          } as never,
          t0,
        ),
      ).rejects.toMatchObject({
        code: 'SECURITY.INCIDENT.INFERENCE_FORBIDDEN',
      });

      // Evidence follows the current actor set.
      await actors.change(
        review,
        INCIDENT,
        {
          intent_id: uuid(400),
          principal_id: FORMER,
          role: 'handler',
          action: 'add',
        },
        t0,
      );
      await actors.change(
        review,
        INCIDENT,
        {
          intent_id: uuid(401),
          principal_id: FORMER,
          role: 'handler',
          action: 'end',
        },
        t1,
      );
      await actors.change(
        review,
        INCIDENT,
        {
          intent_id: uuid(402),
          principal_id: CURRENT,
          role: 'handler',
          action: 'add',
        },
        t1,
      );
      await expect(
        evidence.readEvidence(d3ActorOf(CURRENT), INCIDENT, t1Later),
      ).resolves.toMatchObject({ reader_role: 'handler' });
      await expect(
        evidence.readEvidence(d3ActorOf(FORMER), INCIDENT, t1Later),
      ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
      await expect(
        evidence.readEvidence(
          d3ActorOf(CURRENT, D3_SCHOOL_B),
          INCIDENT,
          t1Later,
        ),
      ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });

      // After the lawful retention period, absent a legal hold, no actor reads.
      for (const who of [REPORTER, CURRENT]) {
        await expect(
          evidence.readEvidence(d3ActorOf(who), INCIDENT, afterRetention),
        ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
      }
      const held = db
        .rows('security_incidents')
        .find((r) => r.id === INCIDENT)!;
      held.legal_hold = true;
      await expect(
        evidence.readEvidence(d3ActorOf(CURRENT), INCIDENT, afterRetention),
      ).resolves.toBeDefined();
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
