import { Prisma } from '@prisma/client';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  JoinWaitlistDto,
  OfferReleasedSeatDto,
} from './dto/tertiary-waitlist.dto';
import { UniversityTertiaryWaitlistController } from './tertiary-waitlist.controller';
import { UniversityWaitlistJoinService } from './university-waitlist-join.service';
import { UniversityWaitlistOfferService } from './university-waitlist-offer.service';
import {
  TertiaryWaitlistNotifier,
  UndeliveredTertiaryWaitlistNotifier,
} from './university-waitlist-notifier';
import {
  DenyAllTertiaryCapabilityGrants,
  TertiaryCapabilityGrants,
} from './university-capability-grants';
import {
  buildTertiaryPrisma,
  type Tables,
} from './university-tertiary-prisma.spec-helper';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-015 / US-88.7 / BP-BLUEPRINT-0509-001: bounded waitlist offers through the
 * real controller route and services. No notification provider is bound; the
 * notifier is an adapter double.
 */

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '99999999-9999-4999-8999-999999999999';
const OFFERING = '11111111-1111-4111-8111-111111111111';
const RELEASE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ADD_TRANSITION = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const learner = (n: number) => `0000000${n}-0000-4000-8000-000000000000`;
const joinIntent = (n: number) => `intent-waitlist-join-${n}`;

const grantsOf = (...caps: string[]) => ({
  has: (_c: unknown, capability: string) =>
    Promise.resolve(caps.includes(capability)),
});
const MANAGE = ['TERTIARY_WAITLIST_MANAGE'];

const position = (
  n: number,
  rank: number,
  over: Record<string, unknown> = {},
) => ({
  id: `pos-${n}`,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  offering_id: OFFERING,
  student_id: learner(n),
  rank,
  status: 'waiting',
  intent_id: joinIntent(n),
  ...over,
});

function fixture(): Tables {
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
    tertiary_registration_transitions: [
      {
        id: RELEASE,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFFERING,
        kind: 'drop',
      },
      {
        id: ADD_TRANSITION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFFERING,
        kind: 'add',
      },
    ],
    students: [1, 2, 3, 4].map((n) => ({
      id: learner(n),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: n === 1 ? 'suspended' : 'active',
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
    student_program_enrollments: [1, 2, 3, 4].map((n) => ({
      id: `enr-${n}`,
      tenant_id: TENANT,
      student_id: learner(n),
      program_id: 'prog-1',
      status: 'active',
    })),
    tertiary_waitlist_positions: [
      position(1, 1),
      position(2, 2),
      position(3, 3),
    ],
    tertiary_waitlist_offers: [],
    tertiary_course_reservations: [],
    audit_logs: [],
  };
}

async function setup(grants: unknown = grantsOf(...MANAGE), delivered = true) {
  const tables = fixture();
  const prisma = buildTertiaryPrisma(tables);
  const notify = jest.fn().mockResolvedValue(delivered);
  const moduleRef = await Test.createTestingModule({
    controllers: [UniversityTertiaryWaitlistController],
    providers: [
      UniversityWaitlistJoinService,
      UniversityWaitlistOfferService,
      { provide: PrismaService, useValue: prisma },
      { provide: TertiaryCapabilityGrants, useValue: grants },
      { provide: TertiaryWaitlistNotifier, useValue: { notify } },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(UniversityTertiaryWaitlistController);
  const asRegistrar = (school: string | null = SCHOOL) =>
    universityTestRequest(TENANT, 'registrar-1', 'registrar', school);
  const offer = (over: Record<string, unknown> = {}) =>
    ({
      organization_id: SCHOOL,
      offering_id: OFFERING,
      release_id: RELEASE,
      ...over,
    }) as OfferReleasedSeatDto;
  const join = (n: number, rank: number, over: Record<string, unknown> = {}) =>
    ({
      intent_id: joinIntent(n),
      organization_id: SCHOOL,
      offering_id: OFFERING,
      student_id: learner(n),
      rank,
      ...over,
    }) as JoinWaitlistDto;
  return { tables, prisma, notify, controller, asRegistrar, offer, join };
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

describe('FR-015 bounded waitlist offers (BP-BLUEPRINT-0509-001)', () => {
  it('FR-015 one released seat yields one time-bound offer to the first eligible position and enrols nobody', async () => {
    const { tables, notify, controller, asRegistrar, offer } = await setup();
    const result = await controller.offer(offer(), asRegistrar());
    expect(result).toMatchObject({
      status: 'offered',
      student_id: learner(2),
      remaining_positions: 2,
      enrolled: false,
    });
    expect(tables.tertiary_waitlist_offers).toHaveLength(1);
    expect(tables.tertiary_waitlist_offers[0]).toMatchObject({
      student_id: learner(2),
      release_id: RELEASE,
      status: 'offered',
    });
    const hours =
      ((tables.tertiary_waitlist_offers[0].expires_at as Date).getTime() -
        Date.now()) /
      3_600_000;
    expect(hours).toBeGreaterThan(47.9);
    expect(hours).toBeLessThanOrEqual(48);
    expect(tables.tertiary_course_reservations).toHaveLength(0);
    expect(
      tables.tertiary_waitlist_positions.map((p) => [p.student_id, p.status]),
    ).toEqual([
      [learner(1), 'waiting'],
      [learner(2), 'offered'],
      [learner(3), 'waiting'],
    ]);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(tables.audit_logs).toEqual([
      expect.objectContaining({ action: 'tertiary.waitlist.offer_created' }),
    ]);
  });

  it('FR-015 two workers observing one release create at most one offer and notify once', async () => {
    const { tables, notify, controller, asRegistrar, offer } = await setup();
    const first = await controller.offer(offer(), asRegistrar());
    const second = await controller.offer(offer(), asRegistrar());
    expect(second).toMatchObject({
      status: 'replayed',
      student_id: first.student_id,
    });
    expect(tables.tertiary_waitlist_offers).toHaveLength(1);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('FR-015 a database-level duplicate (concurrent worker) is a conflict that sends no notification', async () => {
    const { tables, prisma, notify, controller, asRegistrar, offer } =
      await setup();
    prisma.tertiary_waitlist_offers.create = () => {
      throw new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: 'test',
      });
    };
    expect(await refusal(controller.offer(offer(), asRegistrar()))).toBe(
      'WAITLIST_OFFER_CHANGED_CONCURRENTLY',
    );
    expect(notify).not.toHaveBeenCalled();
    expect(tables.tertiary_waitlist_offers).toHaveLength(0);
    expect(
      tables.tertiary_waitlist_positions.every((p) => p.status === 'waiting'),
    ).toBe(true);
  });

  it('FR-015 a notification failure keeps the offer pending and loses no position', async () => {
    const { tables, controller, asRegistrar, offer } = await setup(
      grantsOf(...MANAGE),
      false,
    );
    const result = await controller.offer(offer(), asRegistrar());
    expect(result).toMatchObject({
      status: 'notification_pending',
      remaining_positions: 2,
      enrolled: false,
    });
    expect(tables.tertiary_waitlist_offers[0].status).toBe(
      'notification_pending',
    );
    expect(tables.tertiary_waitlist_positions).toHaveLength(3);
    expect(tables.tertiary_course_reservations).toHaveLength(0);
  });

  it('FR-015 the unbound default notifier leaves the offer pending rather than claiming delivery', async () => {
    await expect(
      new UndeliveredTertiaryWaitlistNotifier().notify(),
    ).resolves.toBe(false);
  });

  it('FR-015 changed eligibility skips a learner who now holds a seat or is no longer in the programme', async () => {
    const { tables, controller, asRegistrar, offer } = await setup();
    tables.tertiary_course_reservations.push({
      tenant_id: TENANT,
      offering_id: OFFERING,
      student_id: learner(2),
      outcome: 'reserved',
    });
    expect(await controller.offer(offer(), asRegistrar())).toMatchObject({
      student_id: learner(3),
    });
    const gone = await setup();
    gone.tables.student_program_enrollments[1].status = 'withdrawn';
    gone.tables.student_program_enrollments[2].status = 'withdrawn';
    const none = await gone.controller.offer(gone.offer(), gone.asRegistrar());
    expect(none).toMatchObject({ status: 'none', enrolled: false });
    expect(gone.tables.tertiary_waitlist_offers).toHaveLength(0);
    expect(gone.notify).not.toHaveBeenCalled();
  });

  it('FR-015 refuses a release that is not a seat-freeing transition, an unpublished offering, a disabled waitlist, another school and the deny-all capability source', async () => {
    const { tables, controller, asRegistrar, offer } = await setup();
    expect(
      await refusal(
        controller.offer(offer({ release_id: ADD_TRANSITION }), asRegistrar()),
      ),
    ).toBe('WAITLIST_RELEASE_NOT_FOUND');
    expect(
      await refusal(
        controller.offer(
          offer({ organization_id: OTHER_SCHOOL }),
          asRegistrar(),
        ),
      ),
    ).toBe('WAITLIST_SCHOOL_SCOPE_REFUSED');
    tables.tertiary_waitlist_policies.length = 0;
    expect(await refusal(controller.offer(offer(), asRegistrar()))).toBe(
      'WAITLIST_DISABLED',
    );
    tables.tertiary_offering_publications.length = 0;
    expect(await refusal(controller.offer(offer(), asRegistrar()))).toBe(
      'WAITLIST_OFFERING_NOT_PUBLISHED',
    );
    const denied = await setup(new DenyAllTertiaryCapabilityGrants());
    expect(
      await refusal(
        denied.controller.offer(denied.offer(), denied.asRegistrar()),
      ),
    ).toBe('WAITLIST_MANAGE_AUTHORITY_REFUSED');
    expect(denied.tables.tertiary_waitlist_offers).toHaveLength(0);
  });

  it('FR-015 joins at an explicit unique rank, replays a retry and refuses a taken rank, a duplicate learner, a reused intent and a disabled waitlist', async () => {
    const { tables, controller, asRegistrar, join } = await setup();
    expect(await controller.join(join(4, 4), asRegistrar())).toMatchObject({
      status: 'joined',
      rank: 4,
      student_id: learner(4),
    });
    expect(await controller.join(join(4, 4), asRegistrar())).toMatchObject({
      status: 'replayed',
    });
    expect(tables.tertiary_waitlist_positions).toHaveLength(4);
    expect(
      await refusal(
        controller.join(
          join(5, 4, { student_id: learner(3), intent_id: 'intent-other' }),
          asRegistrar(),
        ),
      ),
    ).toBe('WAITLIST_POSITION_CONFLICT');
    expect(
      await refusal(
        controller.join(
          join(6, 9, { student_id: learner(2), intent_id: 'intent-dup' }),
          asRegistrar(),
        ),
      ),
    ).toBe('WAITLIST_POSITION_CONFLICT');
    expect(
      await refusal(
        controller.join(join(4, 4, { student_id: learner(2) }), asRegistrar()),
      ),
    ).toBe('INTENT_ID_REUSED');
    expect(
      await refusal(
        controller.join(
          join(7, 7, {
            student_id: '77777777-7777-4777-8777-777777777777',
            intent_id: 'intent-unknown',
          }),
          asRegistrar(),
        ),
      ),
    ).toBe('WAITLIST_STUDENT_NOT_FOUND');
    tables.tertiary_waitlist_policies.length = 0;
    expect(
      await refusal(
        controller.join(
          join(8, 8, { intent_id: 'intent-disabled' }),
          asRegistrar(),
        ),
      ),
    ).toBe('WAITLIST_DISABLED');
  });

  it('FR-015 DTO validation rejects a non-positive rank and a malformed release', () => {
    const props = (cls: new () => object, raw: object) =>
      validateSync(plainToInstance(cls, raw)).map((e) => e.property);
    expect(
      props(JoinWaitlistDto, { intent_id: '', rank: 0, student_id: 'x' }),
    ).toEqual(
      expect.arrayContaining([
        'intent_id',
        'organization_id',
        'offering_id',
        'student_id',
        'rank',
      ]),
    );
    expect(props(OfferReleasedSeatDto, { release_id: 'nope' })).toEqual(
      expect.arrayContaining(['organization_id', 'offering_id', 'release_id']),
    );
  });
});
