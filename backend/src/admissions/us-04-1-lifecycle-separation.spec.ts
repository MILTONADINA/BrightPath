import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsDecisionController } from './admissions-decision.controller';
import { AdmissionsDecisionService } from './admissions-decision.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { RecordDecisionDto } from './dto/record-decision.dto';
import {
  build as buildCapacity,
  dto as capacityDto,
  offerId,
  requestAs as capacityRequestAs,
  TENANT as CAPACITY_TENANT,
} from './testing/admissions-capacity.spec-helper';
import { outboxDelegate } from './testing/admissions-outbox-test-double';
import {
  admissionsScopeProviders,
  userRolesDouble,
} from './testing/admissions-scope-test-double';

// US-04.1 (features/feature-04-admissions.md), implemented by FR-001. Application,
// decision, offer, reservation and outbox are separate aggregates with their own
// ids and outcomes. Recording one transition must never create an account,
// guardian, invoice, payment, enrolment or academic decision. The real decision
// and capacity services run against in-memory doubles whose Prisma surface holds
// ONLY admissions delegates: a service that reached for any other aggregate would
// throw on an undefined delegate, so the absence of foreign writes is behavioural.

const TENANT = '10000000-0000-0000-0000-0000000a0401';
const SCHOOL = '20000000-0000-0000-0000-0000000a0401';
const APPLICATION = '30000000-0000-0000-0000-0000000a0401';
const DECIDER = '50000000-0000-0000-0000-0000000a0401';

type Row = Record<string, unknown>;

/** Every delegate name a foreign aggregate would need; none may appear. */
const DECISION_CAPACITY_V1 = '60000000-0000-0000-0000-0000000a0411';
const DECISION_POLICY_V1 = '70000000-0000-0000-0000-0000000a0411';
const DECISION_PROGRAMME = '80000000-0000-0000-0000-0000000a0411';
const DECISION_PERIOD = '90000000-0000-0000-0000-0000000a0411';

const FOREIGN_AGGREGATES = [
  'students',
  'enrollments',
  'enrolments',
  'guardians',
  'parents',
  'invoices',
  'payments',
  'users',
  'user_roles_grants',
  'grades',
];

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value && typeof value === 'object' && 'in' in value) {
      return (value as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === value;
  });
}

function decisionDouble() {
  const tables: Record<string, Row[]> = {
    admission_applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'UNDER_REVIEW',
        version: 1,
      },
    ],
    admission_reviews: [
      {
        id: 'review-us041',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        review_state: 'READY_FOR_DECISION',
      },
    ],
    admission_decisions: [],
  };
  // Published capacity/policy versions the FR-004 decision basis is checked
  // against; read-only, so kept out of `tables` (the written aggregates).
  const versions: Record<string, Row[]> = {
    admission_capacity_versions: [
      {
        id: DECISION_CAPACITY_V1,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        programme_id: DECISION_PROGRAMME,
        period_id: DECISION_PERIOD,
        version: 1,
      },
    ],
    admission_policy_versions: [
      {
        id: DECISION_POLICY_V1,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        policy_kind: 'ADMISSION_CRITERIA',
        version: 1,
      },
    ],
  };
  const latest = (rows: Row[], args: { where?: Row; orderBy?: Row }) => {
    const found = rows.filter((row) => matches(row, args.where));
    if (args.orderBy?.version === 'desc') {
      found.sort((a, b) => Number(b.version) - Number(a.version));
    }
    return found[0] ?? null;
  };
  const prisma = {
    admission_capacity_versions: {
      findFirst: async (args: { where?: Row; orderBy?: Row }) =>
        latest(versions.admission_capacity_versions, args),
    },
    admission_policy_versions: {
      findFirst: async (args: { where?: Row; orderBy?: Row }) =>
        latest(versions.admission_policy_versions, args),
    },
    admission_outbox: outboxDelegate(),
    user_roles: userRolesDouble(TENANT, [
      { role: UserRole.REGISTRAR, organization_id: SCHOOL },
    ]),
    admission_applications: {
      findFirst: async (args: { where?: Row }) =>
        tables.admission_applications.find((row) => matches(row, args.where)),
      updateMany: async (args: { where?: Row; data: Row }) => {
        const targets = tables.admission_applications.filter((row) =>
          matches(row, args.where),
        );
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
    },
    admission_reviews: {
      findFirst: async (args: { where?: Row }) =>
        tables.admission_reviews.find((row) => matches(row, args.where)),
    },
    admission_decisions: {
      findFirst: async (args: { where?: Row }) =>
        tables.admission_decisions.find((row) => matches(row, args.where)),
      create: async (args: { data: Row }) => {
        if (
          tables.admission_decisions.some(
            (row) =>
              row.tenant_id === args.data.tenant_id &&
              (row.intent_id === args.data.intent_id ||
                row.application_id === args.data.application_id),
          )
        ) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        const row: Row = {
          id: `decision-us041-${tables.admission_decisions.length + 1}`,
          decision_version: 1,
          notice_state: 'PENDING',
          created_at: new Date('2026-11-10T13:00:00Z'),
          ...args.data,
        };
        tables.admission_decisions.push(row);
        return row;
      },
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const snapshot = JSON.stringify(tables);
      try {
        return await fn(prisma);
      } catch (error) {
        Object.assign(tables, JSON.parse(snapshot) as Record<string, Row[]>);
        throw error;
      }
    },
  };
  return { prisma, tables };
}

async function decisionHarness() {
  const double = decisionDouble();
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsDecisionController],
    providers: [
      AdmissionsDecisionService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: double.prisma },
      ...admissionsScopeProviders(double.prisma),
      { provide: AuditService, useValue: audit },
    ],
  }).compile();
  return {
    controller: moduleRef.get(AdmissionsDecisionController),
    double,
    audit,
  };
}

function decisionDto(): RecordDecisionDto {
  return Object.assign(new RecordDecisionDto(), {
    intent_id: 'intent-us041-decision',
    organization_id: SCHOOL,
    outcome: 'ADMIT',
    reasons: ['Meets the published criteria'],
    base_versions: {
      application_version: 1,
      capacity_version_id: DECISION_CAPACITY_V1,
      policy_version_id: DECISION_POLICY_V1,
    },
    conflict_declaration: false,
  });
}

function decider(): Request {
  return { user: { sub: DECIDER, tenant_id: TENANT } } as Request;
}

describe('BPA-ADMISSIONS US-04.1 lifecycle separation', () => {
  it('BP-BLUEPRINT-0190-AC-001: Lifecycle separation: application, offer, payment and enrolment keep distinct ids and outcomes', async () => {
    // Decision transition: the decision is its own aggregate with its own id; the
    // application keeps its id and moves only to DECIDED, never to OFFERED,
    // ACCEPTED or ENROLLED. No offer row is created by deciding.
    const decide = await decisionHarness();
    const decision = await decide.controller.recordDecision(
      decider(),
      APPLICATION,
      decisionDto(),
    );

    expect(decision.id).not.toBe(APPLICATION);
    expect(decision.application_id).toBe(APPLICATION);
    expect(decision.outcome).toBe('ADMIT');
    expect(decide.double.tables.admission_applications[0]).toMatchObject({
      id: APPLICATION,
      state: 'DECIDED',
    });
    expect(Object.keys(decide.double.tables).sort()).toEqual([
      'admission_applications',
      'admission_decisions',
      'admission_reviews',
    ]);
    for (const name of FOREIGN_AGGREGATES) {
      expect(decide.double.prisma).not.toHaveProperty(name);
    }
    // The outbox fact names the decision aggregate only and carries no identity.
    expect(decide.double.prisma.admission_outbox.all()).toEqual([
      expect.objectContaining({
        aggregate_type: 'AdmissionDecision',
        aggregate_id: decision.id,
        // FR-021 (5ec0c5014): the relayed fact also names the decision version.
        payload: { outcome: 'ADMIT', decision_version: 1 },
      }),
    ]);

    // Reservation transition: the reservation is its own aggregate, distinct from
    // the offer and the application, and its outcome is RESERVED (a held place),
    // never an accepted admission, an enrolment or a payment.
    const capacity = await buildCapacity({ capacity: 2 });
    const reservation = await capacity.controller.reserve(
      capacityRequestAs(CAPACITY_TENANT),
      offerId(1),
      capacityDto(),
    );
    const offer = capacity.double.tables.admission_offers[0];

    expect(new Set([reservation.id, offer.id, offer.application_id]).size).toBe(
      3,
    );
    expect(reservation).toMatchObject({
      offer_id: offer.id,
      application_id: offer.application_id,
      state: 'RESERVED',
    });
    expect(offer.offer_state).toBe('ISSUED');
    expect(Object.keys(capacity.double.tables).sort()).toEqual([
      'admission_capacity_reservations',
      'admission_capacity_versions',
      'admission_offers',
      'admission_outbox',
    ]);
    for (const name of FOREIGN_AGGREGATES) {
      expect(capacity.double.prisma).not.toHaveProperty(name);
    }
    // Neither transition audited anything but its own admissions aggregate.
    const audited = [
      ...decide.audit.logAwait.mock.calls,
      ...capacity.audit.logAwait.mock.calls,
    ].map(([fact]) => (fact as { resourceType: string }).resourceType);
    expect(audited).toEqual([
      'AdmissionDecision',
      'AdmissionCapacityReservation',
    ]);
  });

  it('BP-BLUEPRINT-0190-AC-001: a decision cannot be replayed into a second outcome for the same application', async () => {
    const { controller, double } = await decisionHarness();
    const first = await controller.recordDecision(
      decider(),
      APPLICATION,
      decisionDto(),
    );

    const replay = await controller.recordDecision(
      decider(),
      APPLICATION,
      decisionDto(),
    );

    expect(replay.id).toBe(first.id);
    expect(double.tables.admission_decisions).toHaveLength(1);
    expect(double.prisma.admission_outbox.all()).toHaveLength(1);
  });
});
