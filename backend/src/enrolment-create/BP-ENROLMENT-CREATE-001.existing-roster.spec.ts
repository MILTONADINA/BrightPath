// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('../enrolment-read/section-link-authority.helper', () => ({
  ...jest.requireActual('../enrolment-read/section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
}));
import { NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { EnrolmentCreateService } from './enrolment-create.service';
import { EnrolmentPrerequisiteService } from './enrolment-prerequisite.service';
import { enrolmentShapeTx } from './enrolment-shape.spec-helper';
import { openPeriodSeed } from './enrolment-period.spec-helper';
import type { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import type { CreateEnrolmentPrerequisiteDto } from './dto/create-enrolment-prerequisite.dto';

// BP-ENROLMENT-CREATE-001 existing-roster route, driven end to end at the service
// boundary (BP-BLUEPRINT-0470-R04-AC-001 keeps both routes). The prerequisite is
// authorized by the real EnrolmentPrerequisiteService and the membership written by
// the real EnrolmentCreateService, over the in-memory transaction in
// enrolment-shape.spec-helper.ts. Only the grant lookup is stubbed, as in the
// sibling specs; the learner, policy, cohort and prerequisite predicates are real.

jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: jest
    .fn()
    .mockResolvedValue([
      { organizationId: '22222222-2222-4222-8222-222222222222' },
    ]),
}));

type Row = Record<string, unknown>;

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '23232323-2323-4232-8232-232323232323';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-555555555555';
const LEARNER_TWO = '56565656-5656-4565-8565-565656565656';
const OTHER_LEARNER = '57575757-5757-4575-8575-575757575757';
const COHORT = '66666666-6666-4666-8666-666666666666';
const CALENDAR = '77777777-7777-4777-8777-777777777777';
const POLICY = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const RECORD = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const INTENT_MEMBERSHIP = '99999999-9999-4999-8999-999999999999';
const INTENT_MEMBERSHIP_TWO = '98989898-9898-4898-8898-989898989898';
const INTENT_PREREQUISITE = '97979797-9797-4797-8797-979797979797';
const INTENT_PREREQUISITE_TWO = '96969696-9696-4696-8696-969696969696';

const POLICY_KINDS = ['ACCEPTED_OFFER', 'EXISTING_ROSTER'];

function learner(id: string, organizationId: string, status: string): Row {
  return {
    id,
    tenant_id: TENANT,
    organization_id: organizationId,
    deleted_at: null,
    current_status: status,
  };
}

function record(id: string, learnerId: string, kind: string): Row {
  return {
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    learner_id: learnerId,
    prerequisite_kind: kind,
    consumed_at: null,
  };
}

function publishedPolicy(status = 'published'): Row {
  return {
    id: POLICY,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    status,
    configuration: { prerequisite_kinds: POLICY_KINDS },
  };
}

/** Seed the school, the published cohort and the given learners, policy and records. */
function seeded(
  overrides: { learners?: Row[]; policy?: Row[]; records?: Row[] } = {},
) {
  return enrolmentShapeTx({
    ...openPeriodSeed(TENANT, SCHOOL, CALENDAR),
    students: overrides.learners ?? [learner(LEARNER, SCHOOL, 'active')],
    enrolment_prerequisite_policy_versions: overrides.policy ?? [
      publishedPolicy(),
    ],
    academic_cohort_versions: [
      {
        id: COHORT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'published',
        calendar_version_id: CALENDAR,
      },
    ],
    enrolment_prerequisite_records: overrides.records ?? [],
  });
}

function services(tx: ReturnType<typeof seeded>['tx']) {
  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    {
      $transaction: (fn: (client: unknown) => unknown) => fn(tx),
      // A refused create re-reads its intent outside the transaction (FR-023).
      enrolment_memberships: tx.enrolment_memberships,
    },
  );
  const audit: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    { logAwait: jest.fn().mockResolvedValue(undefined) },
  );
  return {
    create: new EnrolmentCreateService(prisma),
    prerequisite: new EnrolmentPrerequisiteService(prisma, audit),
  };
}

function prerequisiteDto(
  learnerId: string,
  kind: string,
  intentId: string,
): CreateEnrolmentPrerequisiteDto {
  const dto: CreateEnrolmentPrerequisiteDto = {
    organization_id: SCHOOL,
    learner_id: learnerId,
    prerequisite_kind: kind,
    intent_id: intentId,
  };
  return dto;
}

function membershipDto(
  learnerId: string,
  prerequisiteRecordId: string,
  intentId: string,
): CreateEnrolmentMembershipDto {
  return {
    organization_id: SCHOOL,
    learner_id: learnerId,
    cohort_version_id: COHORT,
    effective_from: '2026-01-02',
    prerequisite_record_id: prerequisiteRecordId,
    intent_id: intentId,
  };
}

describe('BP-ENROLMENT-CREATE-001 existing-roster route (BP-BLUEPRINT-0470-R04-AC-001)', () => {
  it.each(['active', 'admitted', 'enrolled'])(
    'BP-ENROLMENT-CREATE-001 existing-roster: a same-school learner with status %s and published policy v1 gets exactly one membership from an authorized EXISTING_ROSTER prerequisite',
    async (status) => {
      const { tables, tx } = seeded({
        learners: [learner(LEARNER, SCHOOL, status)],
      });
      const { create, prerequisite } = services(tx);

      const authorized = await prerequisite.authorize(
        TENANT,
        ACTOR,
        prerequisiteDto(LEARNER, 'EXISTING_ROSTER', INTENT_PREREQUISITE),
      );
      const membership = await create.create(
        TENANT,
        ACTOR,
        membershipDto(LEARNER, authorized.id, INTENT_MEMBERSHIP),
      );

      expect(membership).toMatchObject({
        learner_id: LEARNER,
        organization_id: SCHOOL,
        cohort_version_id: COHORT,
        status: 'active',
        prerequisite_record_id: authorized.id,
      });
      expect(tables.enrolment_memberships).toHaveLength(1);
      expect(tables.enrolment_prerequisite_records[0]).toMatchObject({
        id: authorized.id,
        prerequisite_kind: 'EXISTING_ROSTER',
        consumed_by_membership_id: membership.id,
      });
      expect(
        tables.enrolment_prerequisite_records[0].consumed_at,
      ).not.toBeNull();
    },
  );

  it('BP-ENROLMENT-CREATE-001 existing-roster replay: the same intent returns the same membership and writes nothing', async () => {
    const { tables, tx } = seeded({
      records: [record(RECORD, LEARNER, 'EXISTING_ROSTER')],
    });
    const { create } = services(tx);
    const dto = membershipDto(LEARNER, RECORD, INTENT_MEMBERSHIP);

    const first = await create.create(TENANT, ACTOR, dto);
    const before = structuredClone(tables);
    const replay = await create.create(TENANT, ACTOR, dto);

    expect(replay).toEqual(first);
    expect(tables.enrolment_memberships).toHaveLength(1);
    expect(tables).toEqual(before);
  });

  it.each([
    {
      name: 'a learner of another school',
      learners: [learner(OTHER_LEARNER, OTHER_SCHOOL, 'active')],
      learnerId: OTHER_LEARNER,
      policy: undefined,
      expected: { error: NotFoundException },
    },
    {
      name: 'a non-permitted status (withdrawn)',
      learners: [learner(LEARNER, SCHOOL, 'withdrawn')],
      learnerId: LEARNER,
      policy: undefined,
      expected: { code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED' },
    },
    {
      name: 'an unpublished policy (draft only)',
      learners: [learner(LEARNER, SCHOOL, 'active')],
      learnerId: LEARNER,
      policy: [publishedPolicy('draft')],
      expected: { code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED' },
    },
  ])(
    'BP-ENROLMENT-CREATE-001 existing-roster refusal: $name is refused with its typed code and writes no membership',
    async ({ learners, learnerId, policy, expected }) => {
      const seed = {
        learners,
        policy,
        records: [record(RECORD, learnerId, 'EXISTING_ROSTER')],
      };
      const { tables, tx } = seeded(seed);
      const { create } = services(tx);
      const before = structuredClone(tables);

      const refusal = create.create(
        TENANT,
        ACTOR,
        membershipDto(learnerId, RECORD, INTENT_MEMBERSHIP),
      );
      if ('error' in expected) {
        await expect(refusal).rejects.toBeInstanceOf(expected.error);
      } else {
        await expect(refusal).rejects.toMatchObject({
          response: { code: expected.code },
        });
      }

      expect(tables.enrolment_memberships ?? []).toHaveLength(0);
      expect(tables).toEqual(before);
    },
  );

  it('BP-ENROLMENT-CREATE-001 existing-roster and ACCEPTED_OFFER coexist: both routes produce a membership under BP-BLUEPRINT-0470-R04-AC-001', async () => {
    const { tables, tx } = seeded({
      learners: [
        learner(LEARNER, SCHOOL, 'active'),
        learner(LEARNER_TWO, SCHOOL, 'enrolled'),
      ],
    });
    const { create, prerequisite } = services(tx);

    const offer = await prerequisite.authorize(
      TENANT,
      ACTOR,
      prerequisiteDto(LEARNER, 'ACCEPTED_OFFER', INTENT_PREREQUISITE),
    );
    const roster = await prerequisite.authorize(
      TENANT,
      ACTOR,
      prerequisiteDto(LEARNER_TWO, 'EXISTING_ROSTER', INTENT_PREREQUISITE_TWO),
    );
    const offerMembership = await create.create(
      TENANT,
      ACTOR,
      membershipDto(LEARNER, offer.id, INTENT_MEMBERSHIP),
    );
    const rosterMembership = await create.create(
      TENANT,
      ACTOR,
      membershipDto(LEARNER_TWO, roster.id, INTENT_MEMBERSHIP_TWO),
    );

    expect(tables.enrolment_memberships).toHaveLength(2);
    expect(offerMembership.prerequisite_record_id).toBe(offer.id);
    expect(rosterMembership.prerequisite_record_id).toBe(roster.id);
    expect(
      tables.enrolment_prerequisite_records.map((r) => [
        r.prerequisite_kind,
        r.consumed_by_membership_id,
      ]),
    ).toEqual([
      ['ACCEPTED_OFFER', offerMembership.id],
      ['EXISTING_ROSTER', rosterMembership.id],
    ]);
  });

  it('BP-ENROLMENT-CREATE-001 existing-roster: a consumed record cannot back a second membership', async () => {
    const { tables, tx } = seeded({
      records: [record(RECORD, LEARNER, 'EXISTING_ROSTER')],
    });
    const { create } = services(tx);
    await create.create(
      TENANT,
      ACTOR,
      membershipDto(LEARNER, RECORD, INTENT_MEMBERSHIP),
    );
    const before = structuredClone(tables);

    await expect(
      create.create(
        TENANT,
        ACTOR,
        membershipDto(LEARNER, RECORD, INTENT_MEMBERSHIP_TWO),
      ),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED' },
    });
    expect(tables).toEqual(before);
  });
});

/**
 * Ended/archived period refusal and replay are exercised through this same
 * EXISTING_ROSTER route in BP-ENROLMENT-CREATE-001.period-state.spec.ts.
 */
