import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { DisciplinaryActionsController } from './disciplinary-actions.controller';
import { DisciplinaryCounselingController } from './disciplinary-counseling.controller';
import { DisciplinaryHearingsController } from './disciplinary-hearings.controller';
import { DisciplinarySanctionsController } from './disciplinary-sanctions.controller';
import { DisciplinaryController } from './disciplinary.controller';
import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DisciplinaryHearingsService as F60DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { ConductCaseListService as F60ConductCaseListService } from './conduct/conduct-case-list.service';
import { ConductEvidenceDisclosureService as F60ConductEvidenceDisclosureService } from './conduct/conduct-evidence-disclosure.service';
import { ConductWitnessStatementService as F60ConductWitnessStatementService } from './conduct/conduct-witness-statement.service';

describe('canonical discipline authorization profile', () => {
  const coreHandlers = [
    DisciplinaryController.prototype.createIncident,
    DisciplinaryController.prototype.findAllIncidents,
    DisciplinaryController.prototype.findIncident,
    DisciplinaryController.prototype.updateIncident,
    DisciplinaryActionsController.prototype.createAction,
    DisciplinaryActionsController.prototype.updateAction,
    DisciplinaryActionsController.prototype.completeAction,
    DisciplinaryHearingsController.prototype.scheduleHearing,
    DisciplinaryHearingsController.prototype.findHearings,
    DisciplinaryHearingsController.prototype.updateHearing,
    DisciplinaryHearingsController.prototype.recordHearingOutcome,
    DisciplinarySanctionsController.prototype.createSanction,
    DisciplinarySanctionsController.prototype.findSanctions,
    DisciplinarySanctionsController.prototype.updateSanction,
    DisciplinarySanctionsController.prototype.completeSanction,
    DisciplinaryCounselingController.prototype.getStats,
  ];

  it.each([
    UserRole.SENIOR_MASTER,
    UserRole.DISCIPLINE_MASTER,
    UserRole.DEPUTY_PRINCIPAL,
  ])(
    'grants %s the core discipline workflow without granting lab staff',
    (role) => {
      expect(coreHandlers).not.toHaveLength(0);
      for (const handler of coreHandlers) {
        const roles: string[] = Reflect.getMetadata(ROLES_KEY, handler) ?? [];
        expect(roles).not.toHaveLength(0);
        expect(roles).toContain(role);
        expect(roles).toContain(UserRole.ADMIN);
        expect(roles).not.toContain(UserRole.LAB_TECHNICIAN);
      }
    },
  );
});

/**
 * Feature 60 D3 (server primitives) for US-60.3 and US-60.7: partitioned
 * conduct access and rights that local custom cannot bypass. Real services and
 * gates; only Prisma is an in-memory fake.
 */
const F60_TENANT = '00000000-0000-4000-8000-00000000603a';
const F60_SCHOOL = '00000000-0000-4000-8000-00000000603b';
const F60_PRINCIPAL = '00000000-0000-4000-8000-00000000603c';
const F60_NOW = new Date('2026-11-12T08:00:00Z');

const f60Grant = (partition: string) => ({
  partition,
  principal_id: F60_PRINCIPAL,
  tenant_id: F60_TENANT,
  organization_id: F60_SCHOOL,
  expires_at: null,
});

function f60AccessWorld(role: string, grants: string[]) {
  const p: Record<string, any> = {
    user_roles: {
      findMany: jest.fn(async () => [{ role, organization_id: F60_SCHOOL }]),
    },
    conduct_purpose_grants: {
      findMany: jest.fn(async () => grants.map(f60Grant)),
    },
    behavior_incidents: {
      findMany: jest.fn(async () => [
        {
          id: 'case-1',
          created_at: new Date('2026-11-01T08:00:00Z'),
          students: { organization_id: F60_SCHOOL },
          conduct_allegations: [
            {
              id: 'allegation-1',
              learner_status: 'allegation',
              reported_at_instant: new Date('2026-11-01T07:00:00Z'),
            },
          ],
        },
      ]),
      findFirst: jest.fn(async () => ({
        id: 'case-1',
        witnesses: 'Witness note',
        students: { organization_id: F60_SCHOOL },
      })),
    },
    disciplinary_hearings: { findMany: jest.fn(async () => []) },
    conduct_evidence_items: {
      findFirst: jest.fn(async () => ({
        id: 'ev-1',
        organization_id: F60_SCHOOL,
      })),
    },
    conduct_custody_events: { findMany: jest.fn(async () => []) },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  const prisma = p as unknown as PrismaService;
  return {
    p,
    cases: new F60ConductCaseListService(prisma),
    witnesses: new F60ConductWitnessStatementService(prisma),
    evidence: new F60ConductEvidenceDisclosureService(prisma),
  };
}

describe('BP-BLUEPRINT-0741-001', () => {
  it('BP-BLUEPRINT-0741-AC-001: School-admin and guardian roles do not see every partition', async () => {
    // Given a school administrator without purpose grants: no case and no
    // protected partition is read.
    const admin = f60AccessWorld(UserRole.ADMIN, []);
    await expect(
      admin.cases.listCases(F60_TENANT, F60_PRINCIPAL, {}, F60_NOW),
    ).resolves.toEqual({ items: [], next_cursor: null });
    expect(admin.p.behavior_incidents.findMany).not.toHaveBeenCalled();
    await expect(
      admin.witnesses.listWitnessStatements(
        F60_TENANT,
        F60_PRINCIPAL,
        'case-1',
        {},
        F60_NOW,
      ),
    ).rejects.toMatchObject({ response: { code: 'PURPOSE_NOT_GRANTED' } });
    await expect(
      admin.evidence.disclose(
        F60_TENANT,
        F60_PRINCIPAL,
        'ev-1',
        'sha256:a',
        F60_NOW,
      ),
    ).rejects.toMatchObject({ response: { code: 'PURPOSE_NOT_GRANTED' } });
    expect(admin.p.conduct_custody_events.findMany).not.toHaveBeenCalled();

    // And a guardian holds no discipline role: even with a stray grant row the
    // conduct partitions are refused.
    const guardian = f60AccessWorld(UserRole.PARENT, [
      'allegation',
      'witness',
      'safeguarding',
      'appeal',
    ]);
    await expect(
      guardian.cases.listCases(F60_TENANT, F60_PRINCIPAL, {}, F60_NOW),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      guardian.witnesses.listWitnessStatements(
        F60_TENANT,
        F60_PRINCIPAL,
        'case-1',
        {},
        F60_NOW,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(guardian.p.behavior_incidents.findMany).not.toHaveBeenCalled();

    // Then protected allegations, witnesses, safeguarding and appeals require
    // their exact current purpose grants, and only granted partitions return.
    const partial = f60AccessWorld(UserRole.ADMIN, ['allegation']);
    const page = await partial.cases.listCases(
      F60_TENANT,
      F60_PRINCIPAL,
      {},
      F60_NOW,
    );
    expect(page.items).toHaveLength(1);
    expect(page.items[0].granted_partitions).toEqual(['allegation']);
    for (const withheld of ['witness', 'safeguarding', 'appeal']) {
      expect(page.items[0].withheld_partitions).toContain(withheld);
      expect(page.items[0].granted_partitions).not.toContain(withheld);
    }
    expect(JSON.stringify(page.items[0])).not.toContain('Witness note');
    expect(
      partial.p.behavior_incidents.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: F60_TENANT,
      students: { organization_id: { in: [F60_SCHOOL] } },
    });
    await expect(
      partial.witnesses.listWitnessStatements(
        F60_TENANT,
        F60_PRINCIPAL,
        'case-1',
        {},
        F60_NOW,
      ),
    ).rejects.toMatchObject({ response: { code: 'PURPOSE_NOT_GRANTED' } });
    expect(partial.p.disciplinary_hearings.findMany).not.toHaveBeenCalled();
  });
});

function f60RightsWorld(
  over: {
    receipts?: { receipt_kind: string; party_role: string | null }[];
    jurisdiction?: string | null;
    escalated?: boolean;
    measure?: boolean;
  } = {},
) {
  const receipts = (over.receipts ?? []).map((r) => ({
    ...r,
    accessible: true,
    delivered_on:
      r.receipt_kind === 'notice_delivered'
        ? new Date('2026-11-05T00:00:00Z')
        : null,
  }));
  const p: Record<string, any> = {
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'admin', organization_id: F60_SCHOOL },
      ]),
    },
    profiles: { findFirst: jest.fn(async () => ({ id: 'approver-1' })) },
    behavior_incidents: {
      findFirst: jest.fn(async () => ({
        id: 'inc-1',
        student_id: 'student-1',
      })),
    },
    students: {
      findFirst: jest.fn(async () => ({
        id: 'student-1',
        organization_id: F60_SCHOOL,
      })),
    },
    disciplinary_hearings: {
      findFirst: jest.fn(async () => ({
        id: 'h1',
        incident_id: 'inc-1',
        hearing_date: new Date('2026-11-12T00:00:00Z'),
        is_final: true,
        decision: 'substantiated',
      })),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    conduct_hearing_receipts: { findMany: jest.fn(async () => receipts) },
    conduct_allegations: {
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async () =>
        over.escalated ? { id: 'allegation-1' } : null,
      ),
    },
    conduct_protective_measures: {
      findFirst: jest.fn(async () => (over.measure ? { id: 'm1' } : null)),
    },
    conduct_policy_versions: {
      findFirst: jest.fn(async () => ({
        id: 'policy-1',
        jurisdiction:
          over.jurisdiction === undefined ? 'KE' : over.jurisdiction,
        allowed_outcome_types: ['suspension', 'restorative_circle'],
      })),
    },
    conduct_appeals: { findMany: jest.fn(async () => []) },
    conduct_appeal_decisions: { findMany: jest.fn(async () => []) },
    conduct_conflict_checks: {
      findFirst: jest.fn(async () => ({ conflict_declared: false })),
    },
    conduct_hearing_allegation_decisions: {
      findFirst: jest.fn(async () => null),
      findMany: jest.fn(async () => []),
    },
    disciplinary_sanctions: {
      create: jest.fn(async () => ({ id: 'sanction-1' })),
    },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  p.$transaction = jest.fn(async (fn: (c: unknown) => unknown) => fn(p));
  return { p, hearings: new F60DisciplinaryHearingsService(p as never) };
}

const f60Body = async (pr: Promise<unknown>) => {
  const e = (await pr.then(
    () => undefined,
    (x: unknown) => x,
  )) as { getResponse?: () => unknown } | undefined;
  return JSON.stringify(e?.getResponse?.() ?? null);
};
const f60Actor = { tenantId: F60_TENANT, actorId: 'executor-1' };
const f60Sanction = (type: string) => ({
  incident_id: 'inc-1',
  student_id: 'student-1',
  hearing_id: 'h1',
  sanction_type: type,
  start_date: '2026-11-16',
});
const f60Approval = { approvalReference: 'APR-1', approverId: 'approver-1' };
const f60FairReceipts = [
  { receipt_kind: 'notice_delivered', party_role: null },
  { receipt_kind: 'participant_present', party_role: 'learner' },
  { receipt_kind: 'participant_present', party_role: 'advocate' },
  { receipt_kind: 'accommodation_required', party_role: null },
  { receipt_kind: 'accommodation_provided', party_role: null },
];

describe('BP-BLUEPRINT-0746-001', () => {
  it('BP-BLUEPRINT-0746-AC-001: Local custom cannot bypass rights or force restorative practice', async () => {
    // Given a request invoking local custom (no competent policy with a named
    // jurisdiction) to decide a case where disability accommodation and safe
    // advocacy are in play: the bypass is refused before any write.
    const custom = f60RightsWorld({
      receipts: f60FairReceipts,
      jurisdiction: null,
    });
    expect(
      await f60Body(
        custom.hearings.recordHearingOutcome('h1', f60Actor, {
          decision: 'substantiated',
          notes: 'Decided by local custom.',
        }),
      ),
    ).toContain('LOCAL_CUSTOM_BYPASS');
    expect(custom.p.disciplinary_hearings.updateMany).not.toHaveBeenCalled();

    // And a safeguarding escalation that was skipped cannot be bypassed by a
    // sanction.
    const skipped = f60RightsWorld({ escalated: true, measure: false });
    expect(
      await f60Body(
        skipped.hearings.createSanction(
          f60Actor,
          f60Sanction('suspension'),
          f60Approval,
        ),
      ),
    ).toContain('LOCAL_CUSTOM_BYPASS');
    expect(skipped.p.disciplinary_sanctions.create).not.toHaveBeenCalled();

    // Then current competent policy governs: the same case under a competent
    // policy with every right honoured proceeds.
    const governed = f60RightsWorld({ receipts: f60FairReceipts });
    await expect(
      governed.hearings.recordHearingOutcome('h1', f60Actor, {
        decision: 'substantiated',
        notes: 'Reasoned.',
      }),
    ).resolves.toBeDefined();
    expect(governed.p.disciplinary_hearings.updateMany).toHaveBeenCalledTimes(
      1,
    );

    // When a learner is asked to join a restorative process as the outcome,
    // the recommended sanction or an imposed sanction, it is refused as
    // coerced: restorative participation is never imposed, so no decline can
    // be retaliated against.
    for (const outcome of [
      { decision: 'restorative_conference', notes: 'Imposed.' },
      {
        decision: 'substantiated',
        notes: 'Reasoned.',
        sanctionRecommended: 'Restorative circle with the peer',
      },
    ]) {
      const w = f60RightsWorld({ receipts: f60FairReceipts });
      expect(
        await f60Body(w.hearings.recordHearingOutcome('h1', f60Actor, outcome)),
      ).toContain('RESTORATIVE_COERCED');
      expect(w.p.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
    }
    const imposed = f60RightsWorld();
    expect(
      await f60Body(
        imposed.hearings.createSanction(
          f60Actor,
          f60Sanction('restorative_circle'),
          f60Approval,
        ),
      ),
    ).toContain('RESTORATIVE_COERCED');
    expect(imposed.p.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });
});
