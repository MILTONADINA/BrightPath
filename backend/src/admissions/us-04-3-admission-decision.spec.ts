import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { UserRole } from '../auth/roles.decorator';
import { AdmissionsCapability } from '../common/capabilities/admissions.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsDecisionController } from './admissions-decision.controller';
import { AdmissionsDecisionService } from './admissions-decision.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { RecordDecisionDto } from './dto/record-decision.dto';
import {
  build as buildCapacity,
  codeOf,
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

// US-04.3 (features/feature-04-admissions.md), implemented by FR-004 with the
// FR-021 outbox and FR-019 idempotency. The real decision controller and service
// run against an in-memory Prisma double that honours where clauses, version
// compare-and-set, rollback and P2002, and whose surface holds ONLY admissions
// delegates (so an enrolment, payment or offer write would throw). Gaps the
// implementation does not yet cover are it.todo entries naming the gap.

const TENANT = '10000000-0000-0000-0000-0000000a0403';
const SCHOOL = '20000000-0000-0000-0000-0000000a0403';
const APPLICATION = '30000000-0000-0000-0000-0000000a0403';
const SUBMITTED = '30000000-0000-0000-0000-0000000a0404';
const DECIDER = '50000000-0000-0000-0000-0000000a0403';
const INTENT = 'intent-us043-decision';

type Row = Record<string, unknown>;

interface Seed {
  outboxFails?: boolean;
  only?: readonly AdmissionsCapability[];
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value && typeof value === 'object' && 'in' in value) {
      return (value as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === value;
  });
}

function createDouble(seed: Seed) {
  const tables: Record<string, Row[]> = {
    admission_applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'UNDER_REVIEW',
        version: 1,
      },
      {
        id: SUBMITTED,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'SUBMITTED',
        version: 1,
      },
    ],
    admission_reviews: [
      {
        id: 'review-us043',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        review_state: 'READY_FOR_DECISION',
      },
      {
        id: 'review-us043-submitted',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: SUBMITTED,
        review_state: 'READY_FOR_DECISION',
      },
    ],
    admission_decisions: [],
    admission_outbox: [],
  };
  const outbox = outboxDelegate(() => tables.admission_outbox);
  const prisma = {
    admission_outbox: seed.outboxFails
      ? {
          ...outbox,
          create: () => Promise.reject(new Error('outbox unavailable')),
        }
      : outbox,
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
          id: `decision-us043-${tables.admission_decisions.length + 1}`,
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
        const restored = JSON.parse(snapshot) as Record<string, Row[]>;
        for (const name of Object.keys(tables)) {
          tables[name].splice(0, tables[name].length, ...restored[name]);
        }
        throw error;
      }
    },
  };
  return { prisma, tables };
}

async function harness(seed: Seed = {}) {
  const double = createDouble(seed);
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsDecisionController],
    providers: [
      AdmissionsDecisionService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: double.prisma },
      ...admissionsScopeProviders(double.prisma, seed.only),
      { provide: AuditService, useValue: audit },
    ],
  }).compile();
  return {
    controller: moduleRef.get(AdmissionsDecisionController),
    double,
    audit,
  };
}

function dto(overrides: Partial<RecordDecisionDto> = {}): RecordDecisionDto {
  return Object.assign(new RecordDecisionDto(), {
    intent_id: INTENT,
    organization_id: SCHOOL,
    outcome: 'ADMIT',
    reasons: ['Meets published criterion 2.1 (evidence request v2)'],
    base_versions: { application_version: 1 },
    ...overrides,
  });
}

function decider(): Request {
  return { user: { sub: DECIDER, tenant_id: TENANT } } as Request;
}

/** The production pipe options (app-setup.ts) applied to a raw decision body. */
function validateBody(body: Row): Promise<unknown> {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  return pipe.transform(body, { type: 'body', metatype: RecordDecisionDto });
}

function rawBody(over: Row = {}): Row {
  return {
    intent_id: INTENT,
    organization_id: SCHOOL,
    outcome: 'ADMIT',
    reasons: ['Meets published criterion 2.1'],
    base_versions: { application_version: 1 },
    ...over,
  };
}

const FOREIGN_AGGREGATES = [
  'admission_offers',
  'admission_capacity_reservations',
  'enrollments',
  'enrolments',
  'students',
  'invoices',
  'payments',
];

describe('BPA-ADMISSIONS US-04.3 one authorized, reasoned admission decision', () => {
  it('BP-ADMISSION-DECIDE-AC-001: Admission decision: stale evidence, conflicts, unauthorized reviewers and duplicates keep one appealable decision', async () => {
    // Unauthorized: a caller holding only the review capability cannot decide.
    const unauthorized = await harness({ only: ['admissions.review'] });
    await expect(
      unauthorized.controller.recordDecision(decider(), APPLICATION, dto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(unauthorized.double.tables.admission_decisions).toHaveLength(0);

    const { controller, double } = await harness();
    // Stale evidence: a decision from an older application version is refused.
    await expect(
      controller.recordDecision(
        decider(),
        APPLICATION,
        dto({
          intent_id: 'intent-us043-stale',
          base_versions: { application_version: 0 },
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_DECISION_STALE_EVIDENCE,
    });

    const decision = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    // Duplicate: a second decision, even with another intent, is refused.
    await expect(
      controller.recordDecision(
        decider(),
        APPLICATION,
        dto({ intent_id: 'intent-us043-second', outcome: 'REJECT' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ADMISSIONS_DECISION_DUPLICATE });

    // Exactly one decision; its notice is PENDING (not delivered) and nothing
    // was enrolled, offered or reserved.
    expect(double.tables.admission_decisions).toHaveLength(1);
    expect(decision).toMatchObject({ outcome: 'ADMIT', notice_state: 'PENDING' });
    expect(double.tables.admission_applications[0].state).toBe('DECIDED');
    for (const name of FOREIGN_AGGREGATES) {
      expect(double.prisma).not.toHaveProperty(name);
    }
  });

  it.todo(
    'BP-ADMISSION-DECIDE-AC-001: GAP decision-time conflict of interest (RecordDecisionDto has no conflict declaration and the decision service checks no decider conflict)',
  );
  it.todo(
    'BP-ADMISSION-DECIDE-AC-001: GAP stale capacity version (base_versions carries only application_version; capacity/policy versions are not compared)',
  );

  it('BP-BLUEPRINT-0193-R02-AC-001: Admission decision: Applications retain distinct versioned review and offer states', async () => {
    const { controller, double } = await harness();
    await controller.recordDecision(decider(), APPLICATION, dto());

    // The application moved one step (UNDER_REVIEW -> DECIDED) with a version
    // bump; the review row keeps its own state and is untouched.
    expect(double.tables.admission_applications[0]).toMatchObject({
      state: 'DECIDED',
      version: 2,
    });
    expect(double.tables.admission_reviews[0].review_state).toBe(
      'READY_FOR_DECISION',
    );

    // An expired or withdrawn offer cannot be treated as accepted: it cannot even
    // hold a place, the first step toward acceptance.
    for (const offerState of ['EXPIRED', 'WITHDRAWN']) {
      const capacity = await buildCapacity({ capacity: 2, offerState });
      const error = await capacity.controller
        .reserve(capacityRequestAs(CAPACITY_TENANT), offerId(1), capacityDto())
        .catch((caught: unknown) => caught);
      expect(codeOf(error)).toBe(ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT);
      expect(capacity.double.tables.admission_capacity_reservations).toEqual(
        [],
      );
      expect(capacity.double.tables.admission_offers[0].offer_state).toBe(
        offerState,
      );
    }
  });

  it('BP-BLUEPRINT-0195-R02-AC-001: Admission decision: Application validation uses current identity, capacity and evidence versions', async () => {
    const { controller, double } = await harness();
    // The application changed after the packet was read (version 1 -> 2).
    double.tables.admission_applications[0].version = 2;

    await expect(
      controller.recordDecision(decider(), APPLICATION, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_DECISION_STALE_EVIDENCE,
    });
    expect(double.tables.admission_decisions).toHaveLength(0);

    // A current scoped review of the current version is then required and works;
    // the decision records the exact version it was made from.
    const current = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto({
        intent_id: 'intent-us043-current',
        base_versions: { application_version: 2 },
      }),
    );
    expect(current.application_id).toBe(APPLICATION);
    expect(double.tables.admission_decisions[0].base_versions).toEqual({
      application_version: 2,
    });
    // No other application (a possible duplicate candidate) was touched.
    expect(double.tables.admission_applications[1]).toMatchObject({
      id: SUBMITTED,
      state: 'SUBMITTED',
      version: 1,
    });
  });

  it.todo(
    'BP-BLUEPRINT-0195-R02-AC-001: GAP duplicate or shared-contact candidates are presented without silent merge (no candidate-matching surface exists in FR-004)',
  );
  it.todo(
    'BP-BLUEPRINT-0195-R02-AC-001: GAP capacity or policy change after submission invalidates the decision basis (not in base_versions)',
  );

  it('BP-BLUEPRINT-0196-R01-AC-001: Admission decisions remain human-authorized, reasoned and appealable', async () => {
    // An opaque or transparent score has no field: the production pipe refuses a
    // body that tries to supply one as the basis, and a decision needs reasons.
    await expect(validateBody(rawBody({ score: 87 }))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      validateBody(rawBody({ auto_decide: true })),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(validateBody(rawBody({ reasons: [] }))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(validateBody(rawBody())).resolves.toBeInstanceOf(
      RecordDecisionDto,
    );

    // A valid human decider records source-linked reasons; the decision names
    // who decided and which version it read, and creates no notice or placement.
    const { controller, double, audit } = await harness();
    const decision = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    expect(decision.reasons).toEqual([
      'Meets published criterion 2.1 (evidence request v2)',
    ]);
    expect(double.tables.admission_decisions[0]).toMatchObject({
      decided_by: DECIDER,
      base_versions: { application_version: 1 },
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ userId: DECIDER, action: 'CREATE' }),
      expect.anything(),
    );
    expect(decision.notice_state).toBe('PENDING');
  });

  it.todo(
    'BP-BLUEPRINT-0196-R01-AC-001: GAP a conflicted decider is denied at decision time (only the review step checks conflict_declaration)',
  );
  it.todo(
    'BP-BLUEPRINT-0196-R01-AC-001: GAP a transparent score is shown to the decider as evidence (no score evidence read model exists)',
  );

  it('BP-BLUEPRINT-0197-R01-AC-001: Admission decision: Admission notice preserves version, local deadline and appeal rights', async () => {
    const { controller, double } = await harness();
    const original = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );

    // A recorded decision is never overwritten: a later different decision is
    // refused and the original terms stay as recorded, with their version.
    await expect(
      controller.recordDecision(
        decider(),
        APPLICATION,
        dto({ intent_id: 'intent-us043-overwrite', outcome: 'REJECT' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ADMISSIONS_DECISION_DUPLICATE });
    expect(double.tables.admission_decisions).toEqual([
      expect.objectContaining({
        id: original.id,
        outcome: 'ADMIT',
        decision_version: 1,
      }),
    ]);
  });

  it.todo(
    'BP-BLUEPRINT-0197-R01-AC-001: GAP the accessible correction and appeal notice identifies the current decision/offer version (no notice composer exists)',
  );
  it.todo(
    'BP-BLUEPRINT-0197-R01-AC-001: GAP the school-local deadline is rendered identically across device offsets (no notice rendering path exists)',
  );

  it('BP-BLUEPRINT-0199-R01-AC-001: Admission decision: Notification failure cannot change an admission decision', async () => {
    const { controller, double } = await harness();
    const decision = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    const [fact] = double.tables.admission_outbox;
    expect(fact).toMatchObject({
      event_type: 'ADMISSION_DECISION_RECORDED',
      aggregate_id: decision.id,
      delivery_state: 'PENDING',
    });

    // A channel/recipient fails: delivery is external work recorded on the
    // outbox fact, never on the decision.
    fact.delivery_state = 'FAILED';
    fact.attempts = 1;

    // Retrying the same intent returns the same decision; no new decision and
    // no new outbox fact is issued.
    const retried = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    expect(retried.id).toBe(decision.id);
    expect(retried.outcome).toBe('ADMIT');
    expect(double.tables.admission_decisions).toHaveLength(1);
    expect(double.tables.admission_outbox).toHaveLength(1);
    expect(double.tables.admission_applications[0].state).toBe('DECIDED');
  });

  it.todo(
    'BP-BLUEPRINT-0199-R01-AC-001: GAP a truthful per-channel delivery failure state and retry relay for admission_outbox (no relay/notifier consumes the outbox; notice_state never leaves PENDING)',
  );

  it('BP-BLUEPRINT-0200-R02-AC-001: Admission decision: Admission transitions commit required audit and intent atomically', async () => {
    // Audit failure at the decision boundary rolls every write back.
    const auditDown = await harness();
    auditDown.audit.logAwait.mockRejectedValueOnce(
      new Error('audit unavailable'),
    );
    await expect(
      auditDown.controller.recordDecision(decider(), APPLICATION, dto()),
    ).rejects.toThrow('audit unavailable');
    expect(auditDown.double.tables.admission_decisions).toHaveLength(0);
    expect(auditDown.double.tables.admission_outbox).toHaveLength(0);
    expect(auditDown.double.tables.admission_applications[0]).toMatchObject({
      state: 'UNDER_REVIEW',
      version: 1,
    });

    // Outbox failure at the decision boundary rolls every write back too.
    const outboxDown = await harness({ outboxFails: true });
    await expect(
      outboxDown.controller.recordDecision(decider(), APPLICATION, dto()),
    ).rejects.toThrow('outbox unavailable');
    expect(outboxDown.double.tables.admission_decisions).toHaveLength(0);
    expect(outboxDown.double.tables.admission_applications[0]).toMatchObject({
      state: 'UNDER_REVIEW',
      version: 1,
    });

    // Outbox failure at the reservation boundary holds no place.
    const reservation = await buildCapacity({ capacity: 1, outboxFails: true });
    await expect(
      reservation.controller.reserve(
        capacityRequestAs(CAPACITY_TENANT),
        offerId(1),
        capacityDto(),
      ),
    ).rejects.toThrow('outbox unavailable');
    expect(reservation.double.tables.admission_capacity_reservations).toEqual(
      [],
    );

    // After recovery the same intent commits once, with exactly one PENDING fact:
    // external delivery stays explicit pending work, never an admission.
    const recovered = await harness();
    await recovered.controller.recordDecision(decider(), APPLICATION, dto());
    expect(recovered.double.tables.admission_outbox).toEqual([
      expect.objectContaining({ delivery_state: 'PENDING' }),
    ]);
    expect(recovered.double.tables.admission_applications[0].state).toBe(
      'DECIDED',
    );
  });

  it.todo(
    'BP-BLUEPRINT-0200-R02-AC-001: GAP audit/outbox injection at the submission and offer-response boundaries (no application submission or offer-response service exists yet)',
  );

  it('BP-BLUEPRINT-0202-R03-AC-001: Admission decision: Application fees cannot silently decide admission or prove payment', async () => {
    // A client redirect or prompt cannot be offered as proof of fee settlement:
    // the production pipe refuses any fee or payment field on the decision body.
    for (const proof of [
      { fee_paid: true },
      { payment_redirect: 'https://pay.example.test/return?status=ok' },
      { payment_reference: 'AMBIGUOUS-123' },
    ]) {
      await expect(validateBody(rawBody(proof))).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }

    // Nonpayment never auto-rejects: an application under review stays under
    // review until a human records a decision, and the decision path touches no
    // payment or invoice aggregate.
    const { controller, double } = await harness();
    expect(double.tables.admission_applications[0].state).toBe('UNDER_REVIEW');
    const decision = await controller.recordDecision(
      decider(),
      APPLICATION,
      dto(),
    );
    expect(decision.outcome).toBe('ADMIT');
    expect(double.prisma).not.toHaveProperty('payments');
    expect(double.prisma).not.toHaveProperty('invoices');
  });

  it.todo(
    'BP-BLUEPRINT-0202-R03-AC-001: GAP any nonpayment effect preserves the approved waiver, hardship, notice and appeal paths (no application-fee operation exists)',
  );

  it('BP-BLUEPRINT-0470-R02-AC-001: Admission decision: Separate application, assessment, offer and enrollment with human decisions and appeal', async () => {
    // ENROLLED is not a decision outcome, so a score cannot carry a move to it.
    await expect(
      validateBody(rawBody({ outcome: 'ENROLLED', score: 99 })),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      validateBody(rawBody({ outcome: 'ENROLLED' })),
    ).rejects.toBeInstanceOf(BadRequestException);

    // A submitted application that skipped review cannot be decided, let alone
    // enrolled: the move is refused and nothing is written.
    const { controller, double } = await harness();
    await expect(
      controller.recordDecision(decider(), SUBMITTED, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });
    expect(double.tables.admission_decisions).toHaveLength(0);
    expect(double.tables.admission_applications[1]).toMatchObject({
      state: 'SUBMITTED',
      version: 1,
    });
    for (const name of FOREIGN_AGGREGATES) {
      expect(double.prisma).not.toHaveProperty(name);
    }
  });

  it('BP-BLUEPRINT-0545-R02-AC-001: Admission decision: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps', async () => {
    // Waitlist, inquiry and equivalency outcomes stay closed until their own
    // criteria are supplied: the decision contract admits only ADMIT or REJECT.
    for (const outcome of ['WAITLIST', 'INQUIRY', 'EQUIVALENCY', 'DEFER']) {
      await expect(
        validateBody(rawBody({ outcome })),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    for (const outcome of ['ADMIT', 'REJECT']) {
      await expect(validateBody(rawBody({ outcome }))).resolves.toMatchObject({
        outcome,
      });
    }
  });

  it.todo(
    'BP-BLUEPRINT-0545-R02-AC-001: OPEN tertiary inquiry, equivalency and waitlist operations (no exact criteria supplied by the spec or BLUEPRINT; kept disabled)',
  );
});
