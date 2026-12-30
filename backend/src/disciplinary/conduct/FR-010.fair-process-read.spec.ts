import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductFairProcessReadService } from './conduct-fair-process-read.service';

/**
 * FR-010 (BP-BLUEPRINT-0743-001): the hearing fair-process read reports whether
 * finalizing would be refused, using the enforcing finalize gates themselves,
 * until accessible notice, a response opportunity and an authorized advocate
 * are evidenced. A foreign tenant or school hearing is a 404.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const PRINCIPAL = '00000000-0000-4000-8000-000000000002';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';
const HEARING = '00000000-0000-4000-8000-0000000000e1';
const INCIDENT = '00000000-0000-4000-8000-0000000000c1';
const NOW = new Date('2026-11-12T08:00:00Z');

type Receipt = {
  kind: string;
  role?: string | null;
  accessible?: boolean;
  on?: string | null;
};

function receiptRows(receipts: Receipt[]) {
  return receipts.map((r, i) => ({
    id: `00000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`,
    receipt_kind: r.kind,
    party_role: r.role ?? null,
    accessible: r.accessible ?? true,
    delivered_on: r.on ? new Date(`${r.on}T00:00:00Z`) : null,
    created_at: new Date(Date.UTC(2026, 10, 1, 8, i)),
  }));
}

const FULL_FAIR_PROCESS: Receipt[] = [
  { kind: 'notice_delivered', on: '2026-11-05' },
  { kind: 'participant_present', role: 'learner' },
  { kind: 'participant_present', role: 'advocate' },
];

function build(opts: {
  hearing?: unknown;
  grants?: string[];
  receipts?: Receipt[];
  allegations?: string[];
  decided?: string[];
}) {
  const rows = receiptRows(opts.receipts ?? FULL_FAIR_PROCESS);
  const allegations = (opts.allegations ?? []).map((id) => ({ id }));
  const decided = (opts.decided ?? []).map((allegation_id) => ({
    allegation_id,
  }));
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: UserRole.ADMIN, organization_id: SCHOOL }]),
    },
    disciplinary_hearings: {
      findFirst: jest.fn().mockResolvedValue(
        opts.hearing === undefined
          ? {
              id: HEARING,
              incident_id: INCIDENT,
              hearing_date: new Date('2026-11-10T00:00:00Z'),
              is_final: false,
              behavior_incidents: { students: { organization_id: SCHOOL } },
            }
          : opts.hearing,
      ),
    },
    conduct_purpose_grants: {
      findMany: jest.fn().mockResolvedValue(
        (opts.grants ?? ['allegation']).map((partition) => ({
          partition,
          principal_id: PRINCIPAL,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          expires_at: null,
        })),
      ),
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
      findMany: jest.fn().mockResolvedValue(allegations),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    conduct_hearing_allegation_decisions: {
      count: jest.fn().mockResolvedValue(decided.length),
      findMany: jest.fn().mockResolvedValue(decided),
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
  const service = new ConductFairProcessReadService(
    prisma as unknown as PrismaService,
  );
  return { prisma, service };
}

describe('FR-010 hearing fair-process read', () => {
  it('answers 404 for a hearing of another tenant or school', async () => {
    const { prisma, service } = build({ hearing: null });
    await expect(
      service.readFairProcess(TENANT, PRINCIPAL, HEARING, NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.disciplinary_hearings.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: HEARING,
      tenant_id: TENANT,
      behavior_incidents: {
        tenant_id: TENANT,
        students: { tenant_id: TENANT, organization_id: { in: [SCHOOL] } },
      },
    });
  });

  it('refuses a reader without the allegation purpose grant (403)', async () => {
    const { prisma, service } = build({ grants: ['witness'] });
    await expect(
      service.readFairProcess(TENANT, PRINCIPAL, HEARING, NOW),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.conduct_hearing_receipts.findMany).not.toHaveBeenCalled();
  });

  it('reports finalize refused with NOTICE_MISSING when no accessible notice is recorded', async () => {
    const { service } = build({
      receipts: [
        { kind: 'notice_delivered', on: '2026-11-05', accessible: false },
        { kind: 'participant_present', role: 'learner' },
        { kind: 'participant_present', role: 'advocate' },
      ],
    });
    const status = await service.readFairProcess(
      TENANT,
      PRINCIPAL,
      HEARING,
      NOW,
    );
    expect(status.finalize_allowed).toBe(false);
    expect(status.finalize_refusal_code).toBe('NOTICE_MISSING');
    expect(status.finalize_refusal_reason).toEqual(expect.any(String));
  });

  it('reports finalize refused with ADVOCATE_UNAVAILABLE without an advocate', async () => {
    const { service } = build({
      receipts: [
        { kind: 'notice_delivered', on: '2026-11-05' },
        { kind: 'participant_present', role: 'learner' },
      ],
    });
    const status = await service.readFairProcess(
      TENANT,
      PRINCIPAL,
      HEARING,
      NOW,
    );
    expect(status.advocate_present).toBe(false);
    expect(status.finalize_refusal_code).toBe('ADVOCATE_UNAVAILABLE');
  });

  it('admits finalize when notice, response opportunity and advocate are evidenced', async () => {
    const { service } = build({});
    const status = await service.readFairProcess(
      TENANT,
      PRINCIPAL,
      HEARING,
      NOW,
    );
    expect(status).toMatchObject({
      hearing_id: HEARING,
      hearing_date: '2026-11-10',
      is_final: false,
      advocate_present: true,
      approved_exception_id: null,
      allegations_total: 0,
      allegations_decided: 0,
      finalize_allowed: true,
      finalize_refusal_code: null,
      receipts_truncated: false,
    });
    expect(status.receipts[0]).toEqual(
      expect.objectContaining({
        receipt_kind: 'notice_delivered',
        delivered_on: '2026-11-05',
      }),
    );
  });

  it('a finalized hearing is never offered for finalize again', async () => {
    const { service } = build({
      hearing: {
        id: HEARING,
        incident_id: INCIDENT,
        hearing_date: new Date('2026-11-10T00:00:00Z'),
        is_final: true,
        behavior_incidents: { students: { organization_id: SCHOOL } },
      },
    });
    const status = await service.readFairProcess(
      TENANT,
      PRINCIPAL,
      HEARING,
      NOW,
    );
    expect(status.finalize_allowed).toBe(false);
    expect(status.finalize_refusal_code).toBe('ALREADY_FINALIZED');
  });
});
