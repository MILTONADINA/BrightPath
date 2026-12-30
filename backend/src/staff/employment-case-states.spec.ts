import { EmploymentComplaintService } from './employment-complaint.service';
import { EmploymentSafeguardingService } from './employment-safeguarding.service';
import { EmploymentComplaintCaseService } from './employment-complaint-case.service';
import { EmploymentInvestigationService } from './employment-investigation.service';
import { EmploymentFindingService } from './employment-finding.service';
import { EmploymentAppealService } from './employment-appeal.service';
import {
  assertCaseTransition,
  EMPLOYMENT_CASE_EVENT_KINDS,
} from './employment-complaint-case.rules';
import { isDeciderConflicted } from './employment-decision.rules';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const CASE = '88888888-8888-4888-8888-888888888888';
const APPEAL = '99999999-9999-4999-8999-999999999999';
const SCOPE: ActorOrganizationScope = { tenantWide: true, organizationIds: [] };
const INTENT = '77777777-7777-4777-8777-777777777777';

// Distinct people: one per protected state.
const COMPLAINANT_USER = 'a1000000-0000-4000-8000-000000000001';
const REPORTER_USER = 'a1000000-0000-4000-8000-000000000002';
const ROUTER_USER = 'a1000000-0000-4000-8000-000000000003';
const OPENER_USER = 'a1000000-0000-4000-8000-000000000004';
const OFFICER_USER = 'a1000000-0000-4000-8000-000000000005';
const DECIDER_USER = 'a1000000-0000-4000-8000-000000000006';
const REVIEWER_USER = 'a1000000-0000-4000-8000-000000000007';
const RESTORER_USER = 'a1000000-0000-4000-8000-000000000008';
const SUBJECT_USER = 'a1000000-0000-4000-8000-000000000009';
const STAFF_OF: Record<string, string> = {
  [COMPLAINANT_USER]: 'b1000000-0000-4000-8000-000000000001',
  [REPORTER_USER]: 'b1000000-0000-4000-8000-000000000002',
  [OPENER_USER]: 'b1000000-0000-4000-8000-000000000004',
  [OFFICER_USER]: 'b1000000-0000-4000-8000-000000000005',
};
const SUBJECT_STAFF = 'b1000000-0000-4000-8000-000000000009';
const INVESTIGATOR_STAFF = 'b1000000-0000-4000-8000-00000000000a';

/** Every persisted protected state and the table (or case-event kind) that holds it. */
const STATE_OF_MODEL: Record<string, string> = {
  employment_complaints: 'complaint',
  employment_safeguarding_reports: 'safeguarding_report',
  employment_investigations: 'investigation',
  employment_findings: 'finding',
  employment_decisions: 'decision',
  employment_appeals: 'appeal',
  employment_restorations: 'restoration',
  // feature-16 FR-014: the pending remedy work items belong to the restoration.
  employment_restoration_remedies: 'restoration',
};
const STATE_OF_EVENT: Record<string, string> = {
  routed: 'routing',
  investigation_opened: 'investigation',
  decision_recorded: 'decision',
  appeal_opened: 'appeal',
};
const WRITE_OPS = new Set([
  'create',
  'createMany',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
]);

type Write = { model: string; op: string; data: Record<string, unknown> };
type Reads = Record<string, (args: { where?: Record<string, any> }) => unknown>;

/** A transaction that records every write and answers reads from `reads` (default empty). */
function recordingPrisma(reads: Reads) {
  const writes: Write[] = [];
  const tx: any = new Proxy(
    {},
    {
      get: (_target, model: string) =>
        new Proxy(
          {},
          {
            get: (_t, op: string) =>
              jest.fn(
                async (
                  args: {
                    where?: Record<string, any>;
                    data?: Record<string, unknown>;
                  } = {},
                ) => {
                  if (WRITE_OPS.has(op)) {
                    writes.push({ model, op, data: args.data ?? {} });
                    if (op === 'updateMany') return { count: 1 };
                    return {
                      id: `${model}-new`,
                      created_at: new Date(),
                      ...args.data,
                    };
                  }
                  const read = reads[`${model}.${op}`];
                  if (read) return read(args);
                  return op === 'findMany' ? [] : op === 'count' ? 0 : null;
                },
              ),
          },
        ),
    },
  );
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { prisma, writes };
}

/** The protected states one request persisted (audit and appeal history excluded). */
function statesAdvanced(writes: Write[]): string[] {
  const states = new Set<string>();
  for (const write of writes) {
    if (write.model === 'employment_complaint_events') {
      states.add(STATE_OF_EVENT[write.data.event_kind as string] ?? 'unknown');
    } else if (STATE_OF_MODEL[write.model]) {
      states.add(STATE_OF_MODEL[write.model]);
    } else if (
      !['audit_logs', 'employment_appeal_events'].includes(write.model)
    ) {
      states.add(`unexpected:${write.model}`);
    }
  }
  return [...states];
}

const staffByUser = ({ where = {} }: { where?: Record<string, any> }) => {
  if (where.user_id) {
    const id = STAFF_OF[where.user_id as string];
    return id ? { id, organization_id: ORG } : null;
  }
  return where.id ? { id: where.id, organization_id: ORG } : null;
};
const complaintRow = () => ({
  id: CASE,
  organization_id: ORG,
  complainant_staff_id: STAFF_OF[COMPLAINANT_USER],
});
const appealRow = (outcome: string | null) => () => ({
  id: APPEAL,
  tenant_id: TENANT,
  organization_id: ORG,
  staff_id: SUBJECT_STAFF,
  decided_by: DECIDER_USER,
  opened_by: SUBJECT_USER,
  outcome,
});

describe('FR-021 protected employment states are distinct, persisted separately, by distinct actors, one per request', () => {
  it('complaint intake persists a complaint only, attributed to the complainant', async () => {
    const { prisma, writes } = recordingPrisma({
      'staff.findFirst': staffByUser,
    });
    await new EmploymentComplaintService(prisma).submit(
      TENANT,
      {
        intent_id: INTENT,
        category: 'workplace_grievance',
        allegation_ref: 'ref-1',
      } as never,
      COMPLAINANT_USER,
    );
    expect(statesAdvanced(writes)).toEqual(['complaint']);
    expect(writes[0].data.complainant_staff_id).toBe(
      STAFF_OF[COMPLAINANT_USER],
    );
  });

  it('a safeguarding report is its own state and never creates a complaint', async () => {
    const { prisma, writes } = recordingPrisma({
      'staff.findFirst': staffByUser,
    });
    await new EmploymentSafeguardingService(prisma).submit(
      TENANT,
      {
        intent_id: INTENT,
        summary_short: 'concern',
        urgency: 'routine',
      } as never,
      REPORTER_USER,
    );
    expect(statesAdvanced(writes)).toEqual(['safeguarding_report']);
    expect(writes[0].data.reporter_user_id).toBe(REPORTER_USER);
  });

  it('routing records one case-state event and nothing else', async () => {
    const { prisma, writes } = recordingPrisma({
      'employment_complaints.findFirst': complaintRow,
      'staff.findFirst': () => ({ id: INVESTIGATOR_STAFF }),
    });
    await new EmploymentComplaintCaseService(prisma).route(
      CASE,
      TENANT,
      SCOPE,
      { intent_id: INTENT, reviewer_staff_id: INVESTIGATOR_STAFF } as never,
      ROUTER_USER,
    );
    expect(statesAdvanced(writes)).toEqual(['routing']);
  });

  it('opening an investigation advances exactly the investigation state, by its own opener', async () => {
    const { prisma, writes } = recordingPrisma({
      'employment_complaints.findFirst': complaintRow,
      'staff.findFirst': staffByUser,
      'employment_complaint_events.findMany': () => [{ event_kind: 'routed' }],
      'employment_case_roles.findFirst': () => ({
        id: 'role-1',
        complaint_id: CASE,
        principal_id: OPENER_USER,
        role: 'investigator',
        created_at: new Date(),
        revoked_at: null,
      }),
    });
    await new EmploymentInvestigationService(prisma).open(
      CASE,
      TENANT,
      SCOPE,
      {
        intent_id: INTENT,
        subject_staff_id: SUBJECT_STAFF,
        investigator_staff_id: INVESTIGATOR_STAFF,
      } as never,
      OPENER_USER,
    );
    expect(statesAdvanced(writes)).toEqual(['investigation']);
    const events = writes.filter(
      (w) => w.model === 'employment_complaint_events',
    );
    expect(events).toHaveLength(1);
    expect(
      writes.find((w) => w.model === 'employment_investigations')?.data
        .opened_by,
    ).toBe(OPENER_USER);
  });

  it('no request skips a state: an investigation on an un-routed complaint persists nothing', async () => {
    const { prisma, writes } = recordingPrisma({
      'employment_complaints.findFirst': complaintRow,
      'staff.findFirst': staffByUser,
      'employment_complaint_events.findMany': () => [],
    });
    await expect(
      new EmploymentInvestigationService(prisma).open(
        CASE,
        TENANT,
        SCOPE,
        {
          intent_id: INTENT,
          subject_staff_id: SUBJECT_STAFF,
          investigator_staff_id: INVESTIGATOR_STAFF,
        } as never,
        OPENER_USER,
      ),
    ).rejects.toMatchObject({ response: { code: 'CASE_STATE_INVALID' } });
    expect(writes).toHaveLength(0);
  });

  it('a finding is its own state: it creates no decision, sanction or case event', async () => {
    const { prisma, writes } = recordingPrisma({
      'staff.findFirst': staffByUser,
      'employment_complaints.findFirst': () => ({
        id: CASE,
        complainant_staff_id: STAFF_OF[COMPLAINANT_USER],
      }),
      'employment_case_roles.findFirst': () => ({
        id: 'role-1',
        complaint_id: CASE,
        principal_id: OFFICER_USER,
        role: 'finding_officer',
        created_at: new Date(),
        revoked_at: null,
      }),
    });
    await new EmploymentFindingService(prisma).record(
      SUBJECT_STAFF,
      TENANT,
      SCOPE,
      {
        intent_id: INTENT,
        outcome: 'upheld',
        evidence_version_ref: 'v1',
        notice_ref: 'n1',
        complaint_id: CASE,
      } as never,
      OFFICER_USER,
    );
    expect(statesAdvanced(writes)).toEqual(['finding']);
    expect(writes[0].data.finding_officer_id).toBe(OFFICER_USER);
  });

  it('an appeal outcome is its own state and is never recorded by the decider', async () => {
    const reads: Reads = {
      'employment_appeals.findFirst': appealRow(null),
      'staff.findFirst': staffByUser,
    };
    const ok = recordingPrisma(reads);
    await new EmploymentAppealService(ok.prisma).resolve(
      APPEAL,
      TENANT,
      SCOPE,
      { intent_id: INTENT, outcome: 'upheld' } as never,
      REVIEWER_USER,
    );
    expect(statesAdvanced(ok.writes)).toEqual(['appeal']);
    const refused = recordingPrisma(reads);
    await expect(
      new EmploymentAppealService(refused.prisma).resolve(
        APPEAL,
        TENANT,
        SCOPE,
        { intent_id: INTENT, outcome: 'upheld' } as never,
        DECIDER_USER,
      ),
    ).rejects.toMatchObject({ response: { code: 'APPEAL_REVIEWER_CONFLICT' } });
    expect(refused.writes).toHaveLength(0);
  });

  it('a restoration is its own state, linked to the upheld appeal, by someone other than the decider', async () => {
    const reads: Reads = {
      'employment_appeals.findFirst': appealRow('upheld'),
      'staff.findFirst': staffByUser,
    };
    const ok = recordingPrisma(reads);
    // feature-16 FR-014: a restoration names at least one remedy.
    const restoreDto = {
      intent_id: INTENT,
      remedies: ['employment', 'access'],
    } as never;
    await new EmploymentAppealService(ok.prisma).restore(
      APPEAL,
      TENANT,
      SCOPE,
      restoreDto,
      RESTORER_USER,
    );
    expect(statesAdvanced(ok.writes)).toEqual(['restoration']);
    expect(ok.writes[0].data).toMatchObject({
      appeal_id: APPEAL,
      restored_by: RESTORER_USER,
    });
    const refused = recordingPrisma(reads);
    await expect(
      new EmploymentAppealService(refused.prisma).restore(
        APPEAL,
        TENANT,
        SCOPE,
        restoreDto,
        DECIDER_USER,
      ),
    ).rejects.toMatchObject({
      response: { code: 'RESTORATION_DECIDING_ACTOR' },
    });
    expect(refused.writes).toHaveLength(0);
  });

  it('a decision follows only an opened investigation and its decider is distinct from the subject, complainant, investigator and finding officer', () => {
    expect(() => assertCaseTransition('routed', 'decision_recorded')).toThrow();
    expect(() =>
      assertCaseTransition('investigation_opened', 'decision_recorded'),
    ).not.toThrow();
    const base = {
      actorUserId: DECIDER_USER,
      actorStaffId: null,
      subjectStaffId: SUBJECT_STAFF,
      complainantStaffId: STAFF_OF[COMPLAINANT_USER],
      investigatorStaffId: INVESTIGATOR_STAFF,
      findingOfficerUserId: OFFICER_USER,
      proposerUserId: null,
    };
    expect(isDeciderConflicted(base)).toBe(false);
    expect(isDeciderConflicted({ ...base, actorUserId: OFFICER_USER })).toBe(
      true,
    );
    expect(isDeciderConflicted({ ...base, actorStaffId: SUBJECT_STAFF })).toBe(
      true,
    );
    expect(
      isDeciderConflicted({ ...base, actorStaffId: INVESTIGATOR_STAFF }),
    ).toBe(true);
  });

  it('the case-state vocabulary is ordered and each event moves exactly one step', () => {
    let previous: string = 'received';
    for (const kind of EMPLOYMENT_CASE_EVENT_KINDS) {
      expect(() => assertCaseTransition(previous as never, kind)).not.toThrow();
      previous = kind;
    }
    expect(() =>
      assertCaseTransition('received', 'investigation_opened'),
    ).toThrow();
    expect(() => assertCaseTransition('received', 'appeal_opened')).toThrow();
  });
});
