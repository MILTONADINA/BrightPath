import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { NotFoundException } from '@nestjs/common';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductOutcomeObligationService } from './conduct-outcome-obligation.service';
import { assertExecutionAllowed } from './conduct-outcome-execution.policy';
import { ConductGateError } from './conduct-errors';
import {
  ENABLED_OBLIGATION_KINDS,
  assertObligationKindEnabled,
} from './conduct-outcome-obligation.policy';

/**
 * US-60.5 (BP-BLUEPRINT-0740-AC-001): counseling and money obligations stay
 * separate from the sanction. A support link is its own record with its own
 * approver and never rewrites the sanction; counseling is never an executable
 * sanction; money has no path until a finance operation is specified.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const ACTOR = '00000000-0000-4000-8000-000000000002';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';
const OUTCOME = '00000000-0000-4000-8000-0000000000b1';
const STUDENT = '00000000-0000-4000-8000-0000000000d1';
const COUNSELING = '00000000-0000-4000-8000-0000000000e1';
const NOW = new Date('2026-11-12T08:00:00Z');

function build(grants: string[], sanction: unknown = undefined) {
  const tx = {
    conduct_outcome_obligations: {
      create: jest.fn().mockResolvedValue({
        id: '00000000-0000-4000-8000-0000000000aa',
        sanction_id: OUTCOME,
        obligation_kind: 'support',
        linked_record_id: COUNSELING,
        approved_by: ACTOR,
        request_digest: 'x',
        created_at: NOW,
      }),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { role: UserRole.PRINCIPAL, organization_id: SCHOOL },
        ]),
    },
    disciplinary_sanctions: {
      findFirst: jest.fn().mockResolvedValue(
        sanction === undefined
          ? {
              id: OUTCOME,
              incident_id: '00000000-0000-4000-8000-0000000000c1',
              student_id: STUDENT,
              approved_by: '00000000-0000-4000-8000-000000000003',
              students: { organization_id: SCHOOL },
            }
          : sanction,
      ),
      update: jest.fn(),
    },
    conduct_purpose_grants: {
      findMany: jest.fn().mockResolvedValue(
        grants.map((partition) => ({
          partition,
          principal_id: ACTOR,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          expires_at: null,
        })),
      ),
    },
    conduct_outcome_obligations: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    counseling_sessions: {
      findFirst: jest.fn().mockResolvedValue({ student_id: STUDENT }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return {
    prisma,
    tx,
    service: new ConductOutcomeObligationService(
      prisma as unknown as PrismaService,
    ),
  };
}

const DTO = {
  intent_id: '00000000-0000-4000-8000-0000000000f1',
  obligation_kind: 'support' as const,
  linked_record_id: COUNSELING,
  reason: 'Support plan',
};

describe('US-60.5 proportionate outcomes executed separately from the finding', () => {
  it('a support link is a distinct record and never rewrites the sanction', async () => {
    const { prisma, tx, service } = build(['outcome']);
    await service.linkObligation(TENANT, ACTOR, OUTCOME, DTO, NOW);
    expect(tx.conduct_outcome_obligations.create).toHaveBeenCalledTimes(1);
    expect(prisma.disciplinary_sanctions.update).not.toHaveBeenCalled();
  });

  it('the support link needs the exact outcome purpose grant', async () => {
    const { prisma, service } = build(['allegation', 'appeal']);
    await expect(
      service.linkObligation(TENANT, ACTOR, OUTCOME, DTO, NOW),
    ).rejects.toMatchObject({
      response: {
        code: 'PURPOSE_NOT_GRANTED',
        capability: 'conduct_purpose_outcome',
      },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('an outcome of another tenant or school is a 404', async () => {
    const { prisma, service } = build(['outcome'], null);
    await expect(
      service.linkObligation(TENANT, ACTOR, OUTCOME, DTO, NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.disciplinary_sanctions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: OUTCOME,
      tenant_id: TENANT,
      students: { tenant_id: TENANT, organization_id: { in: [SCHOOL] } },
    });
  });

  it('counseling is never an executable sanction', () => {
    let refusal: unknown;
    try {
      assertExecutionAllowed({
        finding: { id: 'h', status: 'substantiated' },
        outcome: {
          id: OUTCOME,
          findingId: 'h',
          approverId: 'approver',
          executorId: ACTOR,
          outcomeType: 'counseling',
          reason: 'r',
          localInterval: '2026-11-13/2026-11-14',
          conditions: null,
        },
        policy: { allowedOutcomeTypes: ['counseling'] },
        executorHasPermission: true,
        stayActive: false,
        protectedRightsConflict: false,
      });
    } catch (error) {
      refusal = error;
    }
    expect(refusal).toBeInstanceOf(ConductGateError);
    expect((refusal as ConductGateError).code).toBe('OUTCOME_NOT_PERMITTED');
  });

  it('only the support kind is enabled; money has no path yet', () => {
    expect(ENABLED_OBLIGATION_KINDS).toEqual(['support']);
    expect(() => assertObligationKindEnabled('financial')).toThrow(
      'A financial obligation is a separate finance operation and is not enabled',
    );
    expect(() => assertObligationKindEnabled('support')).not.toThrow();
  });
});
