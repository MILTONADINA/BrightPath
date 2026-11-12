import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RespondWaitlistOfferDto } from './dto/tertiary-waitlist.dto';
import { TertiaryWaitlistResponseController } from './tertiary-waitlist-response.controller';
import { UniversityWaitlistResponseService } from './university-waitlist-response.service';
import { TertiaryWaitlistNotifier } from './university-waitlist-notifier';
import {
  DenyAllTertiaryCapabilityGrants,
  TertiaryCapabilityGrants,
} from './university-capability-grants';
import { planOfferResponse } from './university-waitlist-response.helper';
import {
  buildTertiaryPrisma,
  type Tables,
} from './university-tertiary-prisma.spec-helper';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-015 / US-88.7 / BP-BLUEPRINT-0509-001: waitlist offer response and expiry
 * through the real controller route and service. No notification provider is
 * bound; the notifier is an adapter double. A response never enrols or reserves.
 */

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '99999999-9999-4999-8999-999999999999';
const OFFERING = '11111111-1111-4111-8111-111111111111';
const RELEASE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OFFER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const learner = (n: number) => `0000000${n}-0000-4000-8000-000000000000`;
const profile = (n: number) => `profile-${n}`;
const HOUR = 3_600_000;

const grantsOf = (...caps: string[]) => ({
  has: (_c: unknown, capability: string) =>
    Promise.resolve(caps.includes(capability)),
});

const position = (n: number, rank: number, status = 'waiting') => ({
  id: `pos-${n}`,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  offering_id: OFFERING,
  student_id: learner(n),
  rank,
  status,
  intent_id: `intent-join-${n}`,
});

function fixture(expiresAt: Date): Tables {
  return {
    tertiary_offering_publications: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFFERING,
        programme_key: 'BSC-CS',
      },
    ],
    tertiary_waitlist_policies: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        programme_key: 'BSC-CS',
        version: 1,
        offer_expiry_hours: 48,
        effective_from: new Date('2020-01-01'),
      },
    ],
    students: [2, 3, 4].map((n) => ({
      id: learner(n),
      profile_id: profile(n),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
    })),
    programs: [
      {
        id: 'prog-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        program_code: 'BSC-CS',
      },
    ],
    student_program_enrollments: [2, 3, 4].map((n) => ({
      id: `enr-${n}`,
      tenant_id: TENANT,
      student_id: learner(n),
      program_id: 'prog-1',
      status: 'active',
    })),
    // Learner 2 holds the open offer for the released seat; 3 and 4 wait behind.
    tertiary_waitlist_positions: [
      position(2, 1, 'offered'),
      position(3, 2),
      position(4, 3),
    ],
    tertiary_waitlist_offers: [
      {
        id: OFFER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFFERING,
        student_id: learner(2),
        release_id: RELEASE,
        status: 'offered',
        expires_at: expiresAt,
        actor_id: 'registrar-1',
        responded_at: null,
        response_intent_id: null,
        responded_by: null,
      },
    ],
    tertiary_course_reservations: [],
    tertiary_registration_transitions: [],
    tertiary_registration_aggregates: [],
    audit_logs: [],
  };
}

async function setup(
  opts: {
    grants?: unknown;
    delivered?: boolean;
    expiresAt?: Date;
  } = {},
) {
  const tables = fixture(opts.expiresAt ?? new Date(Date.now() + 24 * HOUR));
  const prisma = buildTertiaryPrisma(tables);
  const notify = jest.fn().mockResolvedValue(opts.delivered ?? true);
  const moduleRef = await Test.createTestingModule({
    controllers: [TertiaryWaitlistResponseController],
    providers: [
      UniversityWaitlistResponseService,
      { provide: PrismaService, useValue: prisma },
      {
        provide: TertiaryCapabilityGrants,
        useValue: opts.grants ?? new DenyAllTertiaryCapabilityGrants(),
      },
      { provide: TertiaryWaitlistNotifier, useValue: { notify } },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiaryWaitlistResponseController);
  const asLearner = (n: number) =>
    universityTestRequest(TENANT, profile(n), 'student', SCHOOL);
  const asRegistrar = (school: string = SCHOOL) =>
    universityTestRequest(TENANT, 'registrar-1', 'registrar', school);
  const body = (
    intent: string,
    decision: 'accept' | 'decline',
    over: Record<string, unknown> = {},
  ) =>
    ({
      intent_id: intent,
      organization_id: SCHOOL,
      decision,
      ...over,
    }) as RespondWaitlistOfferDto;
  return { tables, notify, controller, asLearner, asRegistrar, body };
}

async function refusal(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse: () => { code?: string } }).getResponse()
      .code;
  }
  return undefined;
}

const offerRow = (tables: Tables, id = OFFER) =>
  tables.tertiary_waitlist_offers.find((o) => o.id === id);
const positionOf = (tables: Tables, n: number) =>
  tables.tertiary_waitlist_positions.find((p) => p.student_id === learner(n));
const currentOffers = (tables: Tables) =>
  tables.tertiary_waitlist_offers.filter(
    (o) =>
      o.release_id === RELEASE &&
      ['offered', 'notification_pending', 'accepted'].includes(
        o.status as string,
      ),
  );

describe('FR-015 / US-88.7 waitlist offer response and expiry (BP-BLUEPRINT-0509-001)', () => {
  it('FR-015 the offered learner accepts within expiry; acceptance is recorded and nobody is enrolled or reserved', async () => {
    const h = await setup();
    const result = await h.controller.respond(
      OFFER,
      h.body('intent-accept', 'accept'),
      h.asLearner(2),
    );
    expect(result).toMatchObject({
      status: 'accepted',
      replayed: false,
      offer_id: OFFER,
      enrolled: false,
      reserved: false,
      seat_reoffered: false,
    });
    expect(offerRow(h.tables)).toMatchObject({
      status: 'accepted',
      response_intent_id: 'intent-accept',
      responded_by: profile(2),
    });
    expect(offerRow(h.tables)?.responded_at).toBeInstanceOf(Date);
    expect(positionOf(h.tables, 2)?.status).toBe('accepted');
    expect(h.tables.tertiary_course_reservations).toHaveLength(0);
    expect(h.tables.tertiary_registration_transitions).toHaveLength(0);
    expect(h.tables.tertiary_registration_aggregates).toHaveLength(0);
    expect(h.tables.audit_logs).toHaveLength(1);
    expect(h.tables.audit_logs[0]).toMatchObject({
      action: 'tertiary.waitlist.offer_accepted',
      school_id: SCHOOL,
    });
  });

  it('FR-015 a replay of the same intent returns the stored answer with no second write', async () => {
    const h = await setup();
    const first = await h.controller.respond(
      OFFER,
      h.body('intent-accept', 'accept'),
      h.asLearner(2),
    );
    const again = await h.controller.respond(
      OFFER,
      h.body('intent-accept', 'accept'),
      h.asLearner(2),
    );
    expect(again).toEqual({ ...first, replayed: true });
    expect(h.tables.audit_logs).toHaveLength(1);
    const flipped = await refusal(
      h.controller.respond(
        OFFER,
        h.body('intent-accept', 'decline'),
        h.asLearner(2),
      ),
    );
    expect(flipped).toBe('TERTIARY.WAITLIST.RESPONSE_INTENT_REUSED');
  });

  it('FR-015 another learner cannot answer the offer and a staff member needs the waitlist capability', async () => {
    const h = await setup();
    expect(
      await refusal(
        h.controller.respond(OFFER, h.body('i-x', 'accept'), h.asLearner(3)),
      ),
    ).toBe('LEARNER_ACCESS_WRONG_LEARNER');
    expect(
      await refusal(
        h.controller.respond(OFFER, h.body('i-y', 'accept'), h.asRegistrar()),
      ),
    ).toBe('WAITLIST_RESPONSE_AUTHORITY_REFUSED');
    expect(
      await refusal(
        h.controller.respond(
          OFFER,
          h.body('i-z', 'accept'),
          h.asRegistrar(OTHER_SCHOOL),
        ),
      ),
    ).toBe('WAITLIST_SCHOOL_SCOPE_REFUSED');
    expect(offerRow(h.tables)?.status).toBe('offered');
    expect(h.tables.audit_logs).toHaveLength(0);

    const staff = await setup({
      grants: grantsOf('TERTIARY_WAITLIST_MANAGE'),
    });
    const result = await staff.controller.respond(
      OFFER,
      staff.body('i-staff', 'accept'),
      staff.asRegistrar(),
    );
    expect(result.status).toBe('accepted');
  });

  it('FR-015 an offer in another school is not found', async () => {
    const h = await setup();
    h.tables.tertiary_waitlist_offers[0].organization_id = OTHER_SCHOOL;
    expect(
      await refusal(
        h.controller.respond(OFFER, h.body('i-1', 'accept'), h.asLearner(2)),
      ),
    ).toBe('TERTIARY.WAITLIST.OFFER_NOT_FOUND');
  });

  it('FR-015 decline closes the offer and re-offers the seat to the next eligible position without losing the others', async () => {
    const h = await setup();
    const result = await h.controller.respond(
      OFFER,
      h.body('intent-decline', 'decline'),
      h.asLearner(2),
    );
    expect(result).toMatchObject({
      status: 'declined',
      seat_reoffered: true,
      enrolled: false,
      reserved: false,
    });
    expect(JSON.stringify(result)).not.toContain(learner(3));
    expect(offerRow(h.tables)?.status).toBe('declined');
    expect(positionOf(h.tables, 2)?.status).toBe('declined');
    const current = currentOffers(h.tables);
    expect(current).toHaveLength(1);
    expect(current[0]).toMatchObject({
      student_id: learner(3),
      release_id: RELEASE,
      status: 'offered',
    });
    expect(h.notify).toHaveBeenCalledTimes(1);
    expect(positionOf(h.tables, 3)?.status).toBe('offered');
    expect(positionOf(h.tables, 4)).toMatchObject({
      status: 'waiting',
      rank: 3,
    });
    expect(h.tables.tertiary_waitlist_positions).toHaveLength(3);
    expect(h.tables.tertiary_course_reservations).toHaveLength(0);
  });

  it('FR-015 an expired offer refuses with a typed code, returns its position to waiting at its rank and frees the seat for the next eligible position', async () => {
    const h = await setup({ expiresAt: new Date(Date.now() - HOUR) });
    const code = await refusal(
      h.controller.respond(
        OFFER,
        h.body('intent-late', 'accept'),
        h.asLearner(2),
      ),
    );
    expect(code).toBe('TERTIARY.WAITLIST.OFFER_EXPIRED');
    expect(offerRow(h.tables)).toMatchObject({
      status: 'expired',
      response_intent_id: 'intent-late',
    });
    expect(positionOf(h.tables, 2)).toMatchObject({
      status: 'waiting',
      rank: 1,
    });
    // The expired learner is not re-offered the same release; learner 3 is.
    const current = currentOffers(h.tables);
    expect(current).toHaveLength(1);
    expect(current[0].student_id).toBe(learner(3));
    expect(positionOf(h.tables, 4)?.status).toBe('waiting');
    expect(h.tables.tertiary_waitlist_positions).toHaveLength(3);
    expect(h.tables.tertiary_course_reservations).toHaveLength(0);

    const offersBefore = h.tables.tertiary_waitlist_offers.length;
    const auditBefore = h.tables.audit_logs.length;
    expect(
      await refusal(
        h.controller.respond(
          OFFER,
          h.body('intent-late', 'accept'),
          h.asLearner(2),
        ),
      ),
    ).toBe('TERTIARY.WAITLIST.OFFER_EXPIRED');
    expect(h.tables.tertiary_waitlist_offers).toHaveLength(offersBefore);
    expect(h.tables.audit_logs).toHaveLength(auditBefore);
  });

  it('FR-015 changed eligibility at response time refuses acceptance with no write', async () => {
    const h = await setup();
    h.tables.student_program_enrollments[0].status = 'withdrawn';
    expect(
      await refusal(
        h.controller.respond(
          OFFER,
          h.body('intent-ineligible', 'accept'),
          h.asLearner(2),
        ),
      ),
    ).toBe('TERTIARY.WAITLIST.ELIGIBILITY_CHANGED');
    expect(offerRow(h.tables)).toMatchObject({
      status: 'offered',
      response_intent_id: null,
    });
    expect(positionOf(h.tables, 2)?.status).toBe('offered');
    expect(h.tables.audit_logs).toHaveLength(0);
  });

  it('FR-015 a disabled waitlist (no policy) refuses the response', async () => {
    const h = await setup();
    h.tables.tertiary_waitlist_policies.length = 0;
    expect(
      await refusal(
        h.controller.respond(OFFER, h.body('i-1', 'accept'), h.asLearner(2)),
      ),
    ).toBe('WAITLIST_DISABLED');
    expect(offerRow(h.tables)?.status).toBe('offered');
  });

  it('FR-015 appeal is not an accepted decision (no approved appeal policy) and the route is throttled at 10 per 60 s', () => {
    const errors = validateSync(
      plainToInstance(RespondWaitlistOfferDto, {
        intent_id: 'i-1',
        organization_id: SCHOOL,
        decision: 'appeal',
      }),
    );
    expect(errors.map((e) => e.property)).toContain('decision');
    const handler = TertiaryWaitlistResponseController.prototype.respond;
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(10);
    expect(Reflect.getMetadata('THROTTLER:TTLlong', handler)).toBe(60_000);
  });

  it('FR-015 pure plan: open offers answer, closed offers refuse, past expiry expires', () => {
    const base = {
      id: OFFER,
      offering_id: OFFERING,
      student_id: learner(2),
      release_id: RELEASE,
      status: 'offered',
      expires_at: new Date('2026-11-12T12:00:00Z'),
      responded_at: null,
      response_intent_id: null,
    };
    const before = new Date('2026-11-12T11:59:59Z');
    const at = new Date('2026-11-12T12:00:00Z');
    expect(planOfferResponse(base, 'i', 'accept', before)).toEqual({
      kind: 'respond',
      status: 'accepted',
    });
    expect(planOfferResponse(base, 'i', 'decline', at)).toEqual({
      kind: 'expire',
    });
    expect(
      planOfferResponse(
        { ...base, status: 'declined', response_intent_id: 'other' },
        'i',
        'accept',
        before,
      ),
    ).toMatchObject({ kind: 'refuse' });
  });

  it('US-88.7 a failed notification on re-offer keeps at most one time-bound offer, preserves the remaining positions and enrols nobody', async () => {
    const h = await setup({ delivered: false });
    await h.controller.respond(
      OFFER,
      h.body('intent-decline', 'decline'),
      h.asLearner(2),
    );
    const current = currentOffers(h.tables);
    expect(current).toHaveLength(1);
    expect(current[0]).toMatchObject({
      student_id: learner(3),
      status: 'notification_pending',
    });
    expect((current[0].expires_at as Date).getTime()).toBeGreaterThan(
      Date.now(),
    );
    expect(positionOf(h.tables, 4)).toMatchObject({
      status: 'waiting',
      rank: 3,
    });
    expect(h.tables.tertiary_waitlist_positions).toHaveLength(3);
    expect(h.tables.tertiary_course_reservations).toHaveLength(0);
    expect(h.tables.tertiary_registration_aggregates).toHaveLength(0);
  });

  it('US-88.7 a second worker answering the same offer with a new intent cannot create a second offer for the seat', async () => {
    const h = await setup({ grants: grantsOf('TERTIARY_WAITLIST_MANAGE') });
    await h.controller.respond(
      OFFER,
      h.body('worker-1', 'decline'),
      h.asRegistrar(),
    );
    const second = await refusal(
      h.controller.respond(
        OFFER,
        h.body('worker-2', 'decline'),
        h.asRegistrar(),
      ),
    );
    expect(second).toBe('TERTIARY.WAITLIST.OFFER_ALREADY_RESPONDED');
    expect(currentOffers(h.tables)).toHaveLength(1);
    expect(h.tables.tertiary_waitlist_positions).toHaveLength(3);
    expect(h.tables.tertiary_course_reservations).toHaveLength(0);
  });
});
