import { AttendanceMarkService } from './attendance-mark.service';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from '../identity/learner-relationship-live-set.helper';

/**
 * Feature 21 FR-012 ("notifications") and feature 09 FR-015 (purpose,
 * interval and revocation rechecked before delayed recipient dispatch): the
 * guardian absence fan-out resolves recipients from student_guardians. Flag
 * identity.relationships ON: a guardian user is notified for an absent
 * learner only with a LIVE learner_summary-projecting relationship for that
 * learner inside the tenant and the class's own school. Flag OFF: every
 * linked guardian account is notified exactly as before.
 */

const T = '00000000-0000-4000-8000-0000000000a1';
const OTHER_T = '00000000-0000-4000-8000-0000000000ff';
const ORG_A = '11111111-1111-4111-8111-11111111111a';
const ORG_B = '11111111-1111-4111-8111-11111111111b';
const PARENT = '33333333-3333-4333-8333-333333333333';
const GUARDIAN = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-55555555555a';
const PAST = new Date(Date.now() - 86_400_000);

interface Rel {
  id: string;
  tenant_id: string;
  organization_id: string;
  learner_id: string;
  party_type: string;
  party_id: string;
  purpose: string;
  state: string;
  effective_from: Date;
  effective_to: Date | null;
}

function rel(over: Partial<Rel> = {}): Rel {
  return {
    id: 'rel-1',
    tenant_id: T,
    organization_id: ORG_A,
    learner_id: LEARNER,
    party_type: 'guardian',
    party_id: GUARDIAN,
    purpose: 'guardian',
    state: 'active',
    effective_from: PAST,
    effective_to: null,
    ...over,
  };
}

function world(relationships: Rel[]) {
  return {
    student_guardians: {
      findMany: jest.fn(async () => [
        {
          student_id: LEARNER,
          guardians: { user_id: PARENT },
          students: { first_name: 'Ama', last_name: 'B' },
        },
      ]),
    },
    guardians: { findMany: jest.fn(async () => [{ id: GUARDIAN }]) },
    organizations: {
      findMany: jest.fn(async () => [{ id: ORG_A }, { id: ORG_B }]),
    },
    // Ignores `where`: the narrowing must re-check every predicate itself.
    learner_relationships: { findMany: jest.fn(async () => relationships) },
  };
}

async function notified(p: ReturnType<typeof world>): Promise<boolean> {
  const notifyAbsence = jest.fn(async () => undefined);
  const service = new AttendanceMarkService(
    p as never,
    { notifyAbsence } as never,
    {} as never,
  );
  await (
    service as unknown as {
      notifyGuardiansOfAbsence: (
        ids: string[],
        t: string,
        d: Date,
        o: string,
      ) => Promise<void>;
    }
  ).notifyGuardiansOfAbsence([LEARNER], T, new Date(), ORG_A);
  return notifyAbsence.mock.calls.length > 0;
}

describe('FR-012 attendance absence fan-out reads the live relationship', () => {
  const saved = process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
  afterEach(() => {
    if (saved === undefined)
      delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
    else process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = saved;
  });

  describe('flag ON', () => {
    beforeEach(() => {
      process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
    });

    it('notifies a guardian with a live guardian relationship', async () => {
      expect(await notified(world([rel()]))).toBe(true);
    });

    it.each([
      ['revoked', rel({ state: 'revoked' })],
      ['expired', rel({ effective_from: new Date(0), effective_to: PAST })],
      ['cross-tenant', rel({ tenant_id: OTHER_T })],
      ['cross-school (sibling leaf)', rel({ organization_id: ORG_B })],
      ['no-purpose: payer', rel({ purpose: 'payer' })],
      ['no-purpose: emergency contact', rel({ purpose: 'emergency_contact' })],
    ])(
      'a %s relationship sends the legacy-linked guardian nothing',
      async (_l, r) => {
        expect(await notified(world([r]))).toBe(false);
      },
    );

    it('reads the relationship inside the tenant and the class school only', async () => {
      const p = world([rel()]);
      await notified(p);
      const [args] = p.learner_relationships.findMany.mock
        .calls[0] as unknown as [
        { where: { tenant_id: string; organization_id: { in: string[] } } },
      ];
      expect(args.where.tenant_id).toBe(T);
      expect(args.where.organization_id).toEqual({ in: [ORG_A] });
    });
  });

  describe('flag OFF (default)', () => {
    beforeEach(() => {
      delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
    });

    it('is unchanged: the legacy link alone notifies and no relationship is read', async () => {
      const p = world([rel({ state: 'revoked' })]);
      expect(await notified(p)).toBe(true);
      expect(p.learner_relationships.findMany).not.toHaveBeenCalled();
    });
  });
});
