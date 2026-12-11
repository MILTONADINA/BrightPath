/**
 * Feature 16 whole-row proof for FR-016 (BP-EMPLOYMENT-SAFEGUARDING-REPORT-001,
 * scenario BP-EMPLOYMENT-SAFEGUARDING-REPORT-AC-001).
 *
 * Runs the production EmploymentSafeguardingService over one stateful store.
 * Any model outside staff, user_roles, the two safeguarding tables and
 * audit_logs throws, so a complaint, notification, outbox or provider write
 * from a report or an escalation fails the test.
 */
import { EmploymentSafeguardingService } from './employment-safeguarding.service';
import { ErrorCode } from '../common/errors/error-codes';

type Row = Record<string, unknown>;

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const E1 = '00000000-0000-4000-8000-0000000000c1';
const LEAD = '00000000-0000-4000-8000-0000000000c2';
const OTHER = '00000000-0000-4000-8000-0000000000c3';
const SCOPE = { tenantWide: true, organizationIds: [] } as never;

let n = 0;
const intent = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

function world() {
  const t: Record<string, Row[]> = {
    employment_safeguarding_reports: [],
    employment_safeguarding_escalations: [],
    audit_logs: [],
  };
  const roles: Record<string, Row[]> = {
    [LEAD]: [{ role: 'admin', organization_id: SCHOOL }],
  };
  const writes: string[] = [];
  let seq = 0;
  let actor = '';
  const eq = (row: Row, where: Row) =>
    Object.entries(where).every(
      ([k, v]) => v === undefined || typeof v === 'object' || row[k] === v,
    );
  const db: Record<string, unknown> = {
    staff: {
      findFirst: async ({ where }: { where: Row }) =>
        where.user_id === E1
          ? { id: 'staff-e1', organization_id: SCHOOL }
          : null,
    },
    user_roles: {
      findMany: async ({ where }: { where: Row }) => {
        actor = String(where.user_id ?? actor);
        return (roles[actor] ?? []).map((r) => ({ ...r }));
      },
    },
  };
  for (const name of Object.keys(t)) {
    db[name] = {
      findFirst: async ({ where }: { where: Row }) =>
        t[name].find((r) => eq(r, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        writes.push(`${name}.create`);
        const row = { id: `${name}-${++seq}`, ...data };
        t[name].push(row);
        return row;
      },
    };
  }
  const proxy: unknown = new Proxy(db, {
    get(target, prop) {
      if (typeof prop === 'symbol' || prop in target)
        return target[prop as string];
      if (prop === '$transaction')
        return async (fn: (tx: unknown) => Promise<unknown>) => fn(proxy);
      throw new Error(
        `safeguarding touched an unexpected model: ${String(prop)}`,
      );
    },
  });
  return { prisma: proxy, t, writes };
}

const NO_CONTACT = {
  externalAuthorityContacted: false,
  providerCalled: false,
  complaintCreated: false,
};

describe('feature 16 safeguarding report row (US-16.1)', () => {
  it('feature 16 BP-EMPLOYMENT-SAFEGUARDING-REPORT-001 FR-016: a safeguarding report is recorded apart from any HR complaint and contacts no external authority, and urgent escalation and evidence custody are explicit acts by a separately authorized human', async () => {
    const w = world();
    const svc = new EmploymentSafeguardingService(w.prisma as never);

    const submitted = (await svc.submit(
      TENANT,
      {
        intent_id: intent(),
        summary_short: 'Concern about a colleague and a pupil',
        urgency: 'urgent',
      } as never,
      E1,
    )) as { report: Row; effect: Row };
    expect(submitted.report).toEqual({
      id: 'employment_safeguarding_reports-1',
      status: 'received',
    });
    expect(submitted.effect).toEqual(NO_CONTACT);
    // Urgent intake wrote the report and one value-free audit row; no
    // complaint, notification or escalation was created by it.
    expect(w.writes).toEqual([
      'employment_safeguarding_reports.create',
      'audit_logs.create',
    ]);
    expect(JSON.stringify(w.t.audit_logs)).not.toContain('pupil');

    const reportId = submitted.report.id as string;
    const escalation = (extra: Row = {}) =>
      ({
        intent_id: intent(),
        route_ref: 'route/designated-lead',
        reason_ref: 'reason/urgent-risk',
        ...extra,
      }) as never;

    // The reporter cannot escalate their own report.
    await expect(
      svc.escalate(reportId, TENANT, SCOPE, escalation(), E1),
    ).rejects.toMatchObject({ code: ErrorCode.EMPLOYMENT_ACTOR_CONFLICTED });
    // Someone with no current authority in the school cannot escalate.
    await expect(
      svc.escalate(reportId, TENANT, SCOPE, escalation(), OTHER),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    // Evidence custody is a reference and a custodian together, or nothing.
    expect(() =>
      svc.escalate(
        reportId,
        TENANT,
        SCOPE,
        escalation({ evidence_custody_ref: 'custody/box-4' }),
        LEAD,
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.VALIDATION_FIELD_INVALID }),
    );
    expect(w.t.employment_safeguarding_escalations).toEqual([]);

    const done = (await svc.escalate(
      reportId,
      TENANT,
      SCOPE,
      escalation({
        evidence_custody_ref: 'custody/box-4',
        evidence_custodian_user_id: LEAD,
      }),
      LEAD,
    )) as { escalation: Row; effect: Row };
    expect(done.effect).toEqual(NO_CONTACT);
    expect(done.escalation).toMatchObject({
      report_id: reportId,
      escalated_by: LEAD,
      route_ref: 'route/designated-lead',
      evidence_custody_ref: 'custody/box-4',
      evidence_custodian_user_id: LEAD,
    });
    expect(w.writes).toEqual([
      'employment_safeguarding_reports.create',
      'audit_logs.create',
      'employment_safeguarding_escalations.create',
      'audit_logs.create',
    ]);
  });
});
