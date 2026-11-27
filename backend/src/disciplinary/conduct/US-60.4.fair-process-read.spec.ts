import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductFairProcessReadService } from './conduct-fair-process-read.service';

/**
 * US-60.4 (BP-BLUEPRINT-0739-AC-001, 0743-AC-001, 0743-FINDING-AC-001): the
 * hearing scheduler keeps Finalize off, with the reason, for a missing
 * accommodation, an absent learner whose absence is not recorded, late notice
 * or an undecided allegation. Absence is never inferred as waiver.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const PRINCIPAL = '00000000-0000-4000-8000-000000000002';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';
const HEARING = '00000000-0000-4000-8000-0000000000e1';
const INCIDENT = '00000000-0000-4000-8000-0000000000c1';
const ALLEGATION_1 = '00000000-0000-4000-8000-0000000000a1';
const ALLEGATION_2 = '00000000-0000-4000-8000-0000000000a2';
const NOW = new Date('2026-11-12T08:00:00Z');

type Receipt = [kind: string, role: string | null, deliveredOn?: string];

function build(
  receipts: Receipt[],
  allegations: string[] = [],
  decided: string[] = [],
) {
  const rows = receipts.map(([kind, role, on], i) => ({
    id: `00000000-0000-4000-8000-0000000002${String(i).padStart(2, '0')}`,
    receipt_kind: kind,
    party_role: role,
    accessible: true,
    delivered_on: on ? new Date(`${on}T00:00:00Z`) : null,
    created_at: new Date(Date.UTC(2026, 10, 1, 8, i)),
  }));
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: UserRole.ADMIN, organization_id: SCHOOL }]),
    },
    disciplinary_hearings: {
      findFirst: jest.fn().mockResolvedValue({
        id: HEARING,
        incident_id: INCIDENT,
        hearing_date: new Date('2026-11-10T00:00:00Z'),
        is_final: false,
        behavior_incidents: { students: { organization_id: SCHOOL } },
      }),
    },
    conduct_purpose_grants: {
      findMany: jest.fn().mockResolvedValue([
        {
          partition: 'allegation',
          principal_id: PRINCIPAL,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          expires_at: null,
        },
      ]),
    },
    conduct_hearing_receipts: {
      findMany: jest.fn().mockResolvedValue(rows),
      findFirst: jest
        .fn()
        .mockImplementation(({ where }) =>
          Promise.resolve(
            rows.find(
              (r) =>
                r.receipt_kind === where.receipt_kind &&
                r.party_role === where.party_role,
            ) ?? null,
          ),
        ),
    },
    conduct_allegations: {
      count: jest.fn().mockResolvedValue(allegations.length),
      findMany: jest.fn().mockResolvedValue(allegations.map((id) => ({ id }))),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    conduct_hearing_allegation_decisions: {
      count: jest.fn().mockResolvedValue(decided.length),
      findMany: jest
        .fn()
        .mockResolvedValue(decided.map((allegation_id) => ({ allegation_id }))),
    },
    behavior_incidents: {
      findFirst: jest.fn().mockResolvedValue({ student_id: 'stu' }),
    },
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL }),
    },
    conduct_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({ jurisdiction: 'KE' }),
    },
    conduct_protective_measures: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };
  return new ConductFairProcessReadService(prisma as unknown as PrismaService);
}

const NOTICE: Receipt = ['notice_delivered', null, '2026-11-05'];
const ADVOCATE: Receipt = ['participant_present', 'advocate'];
const LEARNER: Receipt = ['participant_present', 'learner'];

describe('US-60.4 fair hearing and reasoned findings', () => {
  it('an absent learner whose absence is not recorded is not a waiver', async () => {
    const status = await build([NOTICE, ADVOCATE]).readFairProcess(
      TENANT,
      PRINCIPAL,
      HEARING,
      NOW,
    );
    expect(status.finalize_allowed).toBe(false);
    expect(status.finalize_refusal_code).toBe('NOTICE_MISSING');
  });

  it('a recorded absence after accessible notice is a fact, not a waiver of the advocate', async () => {
    const absent: Receipt = ['absence_recorded', 'learner'];
    const status = await build([NOTICE, absent, ADVOCATE]).readFairProcess(
      TENANT,
      PRINCIPAL,
      HEARING,
      NOW,
    );
    expect(status.finalize_allowed).toBe(true);
    const noAdvocate = await build([NOTICE, absent]).readFairProcess(
      TENANT,
      PRINCIPAL,
      HEARING,
      NOW,
    );
    expect(noAdvocate.finalize_refusal_code).toBe('ADVOCATE_UNAVAILABLE');
  });

  it('notice delivered after the hearing day does not count', async () => {
    const late: Receipt = ['notice_delivered', null, '2026-11-11'];
    const status = await build([late, LEARNER, ADVOCATE]).readFairProcess(
      TENANT,
      PRINCIPAL,
      HEARING,
      NOW,
    );
    expect(status.finalize_refusal_code).toBe('NOTICE_MISSING');
  });

  it('a missing accommodation keeps Finalize off', async () => {
    const required: Receipt = ['accommodation_required', null];
    const status = await build([
      NOTICE,
      LEARNER,
      ADVOCATE,
      required,
    ]).readFairProcess(TENANT, PRINCIPAL, HEARING, NOW);
    expect(status.finalize_refusal_code).toBe('ACCOMMODATION_MISSING');
    const provided: Receipt = ['accommodation_provided', null];
    const ok = await build([
      NOTICE,
      LEARNER,
      ADVOCATE,
      required,
      provided,
    ]).readFairProcess(TENANT, PRINCIPAL, HEARING, NOW);
    expect(ok.finalize_allowed).toBe(true);
  });

  it('every allegation needs its own decision before finalize', async () => {
    const partial = await build(
      [NOTICE, LEARNER, ADVOCATE],
      [ALLEGATION_1, ALLEGATION_2],
      [ALLEGATION_1],
    ).readFairProcess(TENANT, PRINCIPAL, HEARING, NOW);
    expect(partial).toMatchObject({
      allegations_total: 2,
      allegations_decided: 1,
      finalize_allowed: false,
      finalize_refusal_code: 'REASONS_MISSING',
    });
    const complete = await build(
      [NOTICE, LEARNER, ADVOCATE],
      [ALLEGATION_1, ALLEGATION_2],
      [ALLEGATION_1, ALLEGATION_2],
    ).readFairProcess(TENANT, PRINCIPAL, HEARING, NOW);
    expect(complete.finalize_allowed).toBe(true);
  });
});
