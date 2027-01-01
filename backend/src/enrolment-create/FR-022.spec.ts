// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('../enrolment-read/section-link-authority.helper', () => ({
  ...jest.requireActual('../enrolment-read/section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
}));
import { UnprocessableEntityException } from '@nestjs/common';
import { UserRole } from '../auth/roles.decorator';
import { EnrolmentCreateService } from './enrolment-create.service';
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: jest
    .fn()
    .mockResolvedValue([
      { organizationId: '22222222-2222-4222-8222-222222222222' },
    ]),
}));
import { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import {
  ENROLMENT_FORBIDDEN_EFFECTS,
  ENROLMENT_WRITE_SURFACE,
  isUndecidedApplicationKind,
} from './enrolment-side-effect.guard';

// FR-022 (BP-ENROLMENT-CREATE-001; BP-BLUEPRINT-0205-R01-AC-001,
// BP-BLUEPRINT-0470-R04-AC-001): a successful enrolment emits no guardian or payer
// grant, invoice, placement, school email or marketing consent; a retry does not
// repeat the conversion; a submitted/scored application is refused.

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-555555555555';
const COHORT = '66666666-6666-4666-8666-666666666666';
const CALENDAR = '77777777-7777-4777-8777-777777777777';
const PREREQ = '88888888-8888-4888-8888-888888888888';
const INTENT = '99999999-9999-4999-8999-999999999999';

const WRITE_METHODS = new Set([
  'create',
  'createMany',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
]);

function dto(): CreateEnrolmentMembershipDto {
  return {
    organization_id: SCHOOL,
    learner_id: LEARNER,
    cohort_version_id: COHORT,
    effective_from: '2026-01-19',
    prerequisite_record_id: PREREQ,
    intent_id: INTENT,
  };
}

/**
 * A transaction that answers every delegate and records every write, so a write
 * to ANY table (not only the ones the test thought of) is observed.
 */
function recordingTx(kind = 'ACCEPTED_OFFER') {
  const writes: Array<[string, string]> = [];
  let stored: Record<string, unknown> | null = null;
  const reads: Record<string, Record<string, unknown>> = {
    academic_calendar_versions: { academic_year_id: CALENDAR },
    academic_years: { status: 'active', end_date: new Date('2099-12-31') },
    organizations: { id: SCHOOL },
    tenants: { timezone: 'Africa/Nairobi' },
    enrolment_prerequisite_policy_versions: {
      id: 'p',
      configuration: { prerequisite_kinds: [kind] },
    },
    students: { id: LEARNER, current_status: 'active' },
    academic_cohort_versions: {
      status: 'published',
      calendar_version_id: CALENDAR,
    },
    enrolment_prerequisite_records: { prerequisite_kind: kind },
  };
  const tx = new Proxy(
    {},
    {
      get(_target, delegate: string) {
        if (delegate === '$executeRaw') return jest.fn().mockResolvedValue(0);
        if (delegate === 'then') return undefined;
        return new Proxy(
          {},
          {
            get(_t, method: string) {
              return async (args: { data?: Record<string, unknown> }) => {
                if (WRITE_METHODS.has(method)) {
                  writes.push([delegate, method]);
                  if (delegate === 'enrolment_memberships') {
                    stored = {
                      id: 'm',
                      ...args.data,
                      created_at: new Date('2026-11-10T00:00:00Z'),
                    };
                    return stored;
                  }
                  return { count: 1 };
                }
                if (method === 'findMany') return [];
                if (method === 'count') return 0;
                if (delegate === 'enrolment_memberships') {
                  return stored;
                }
                return reads[delegate] ?? null;
              };
            },
          },
        );
      },
    },
  );
  return { tx, writes };
}

function service(tx: unknown) {
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: UserRole.ADMIN, organization_id: SCHOOL }]),
    },
    $transaction: jest.fn((fn: (client: unknown) => unknown) => fn(tx)),
  };
  return new EnrolmentCreateService(prisma as never);
}

describe('FR-022 enrolment emits no side effect and refuses undecided applications', () => {
  it('writes only the declared enrolment surface on success', async () => {
    const { tx, writes } = recordingTx();
    await service(tx).create(TENANT, ACTOR, dto());
    const surface = ENROLMENT_WRITE_SURFACE.map(([d, m]) => `${d}.${m}`);
    expect(writes.map(([d, m]) => `${d}.${m}`).sort()).toEqual(
      [...surface].sort(),
    );
  });

  it('touches no delegate of any forbidden effect class', async () => {
    const { tx, writes } = recordingTx();
    await service(tx).create(TENANT, ACTOR, dto());
    const forbidden = new Set(
      Object.values(ENROLMENT_FORBIDDEN_EFFECTS).flat(),
    );
    expect(Array.from(writes).length).toBeGreaterThan(0);
    for (const [delegate] of writes) {
      expect(forbidden.has(delegate)).toBe(false);
    }
  });

  it('never lists a forbidden delegate in the write surface', () => {
    const forbidden = new Set(
      Object.values(ENROLMENT_FORBIDDEN_EFFECTS).flat(),
    );
    expect(Array.from(ENROLMENT_WRITE_SURFACE).length).toBeGreaterThan(0);
    for (const [delegate] of ENROLMENT_WRITE_SURFACE) {
      expect(forbidden.has(delegate)).toBe(false);
    }
  });

  it('a lost-response retry with the same intent repeats no conversion', async () => {
    const { tx, writes } = recordingTx();
    const svc = service(tx);
    const first = await svc.create(TENANT, ACTOR, dto());
    const second = await svc.create(TENANT, ACTOR, dto());
    expect(second.id).toBe(first.id);
    expect(writes.filter(([d]) => d === 'enrolment_memberships')).toHaveLength(
      1,
    );
  });

  it.each([
    'SUBMITTED_APPLICATION',
    'APPLICATION_SCORE',
    'ADMISSION_SCORE_PASS',
    'PENDING_REVIEW',
    'WAITLISTED',
  ])(
    'refuses a %s prerequisite with ENROLMENT_APPLICATION_DECISION_REQUIRED and no write',
    async (kind) => {
      const { tx, writes } = recordingTx(kind);
      const error = await service(tx)
        .create(TENANT, ACTOR, dto())
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(UnprocessableEntityException);
      expect((error as UnprocessableEntityException).getResponse()).toEqual(
        expect.objectContaining({
          code: 'ENROLMENT_APPLICATION_DECISION_REQUIRED',
        }),
      );
      expect(writes).toHaveLength(0);
    },
  );

  it('keeps a deliberate decision kind such as ACCEPTED_OFFER admissible', () => {
    expect(isUndecidedApplicationKind('ACCEPTED_OFFER')).toBe(false);
    expect(isUndecidedApplicationKind('EXISTING_ROSTER')).toBe(false);
  });
});
