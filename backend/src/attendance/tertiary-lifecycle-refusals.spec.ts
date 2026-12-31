import {
  actor,
  asPrisma,
  INTENT,
  RULE,
} from './tertiary-attendance-fixture.spec-helper';
import {
  APPROVER,
  DB_NOW,
  FakeApprovers,
  lifecycleMock,
  OTHER,
  type LifecycleMock,
} from './tertiary-lifecycle-fake.spec-helper';
import { TertiaryGrantLifecycleService } from './tertiary-grant-lifecycle.service';
import { TertiaryRuleLifecycleService } from './tertiary-rule-lifecycle.service';
import { modelInterpretation } from './tertiary-rule-shape.helper';

const GRANT = '99999999-9999-4999-8999-999999999999';
const conflict = { code: 'TERTIARY_ATTENDANCE.STATE.CONFLICT' };
const notFound = { code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND' };
const grantRow = {
  id: GRANT,
  user_id: OTHER,
  capability: 'tertiary.attendance.appeal.file',
  granted_by: APPROVER,
  granted_at: DB_NOW,
  expires_at: DB_NOW,
  revoked_at: DB_NOW,
  revoked_by: APPROVER,
  revocation_reason: 'left',
};
const draft = {
  id: RULE,
  kind: 'EXCUSE',
  scope_ref: null,
  version_no: 2,
  status: 'DRAFT',
  rule: {
    reason_categories: [],
    denominator_effects: [],
    minimum_evidence_required: false,
  },
  drafted_by: OTHER,
  approved_by: null,
  effective_from: null,
  effective_to: null,
};

describe('SL-GRANT and SL-RULE refusals under concurrency and replay', () => {
  let prisma: LifecycleMock;
  let grants: TertiaryGrantLifecycleService;
  let rules: TertiaryRuleLifecycleService;
  const approvers = new FakeApprovers(new Set([APPROVER]));

  beforeEach(() => {
    prisma = lifecycleMock();
    grants = new TertiaryGrantLifecycleService(asPrisma(prisma), approvers);
    rules = new TertiaryRuleLifecycleService(asPrisma(prisma), approvers);
  });

  it('J147 a second current grant of the same capability is refused', async () => {
    prisma.tertiary_attendance_capability_grants.count.mockResolvedValue(1);
    await expect(
      grants.grant(actor(APPROVER), {
        intent_id: INTENT,
        user_id: OTHER,
        capability: 'tertiary.attendance.appeal.file',
        expires_at: '2027-04-01T00:00:00Z',
        reason: 'r',
      }),
    ).rejects.toMatchObject(conflict);
    expect(
      prisma.tertiary_attendance_capability_grants.create,
    ).not.toHaveBeenCalled();
  });

  it('J147 a revocation intent is replayed only for the same request', async () => {
    const table = prisma.tertiary_attendance_capability_grants;
    table.findFirst.mockResolvedValue(grantRow);
    const revoke = (reason: string) =>
      grants.revoke(actor(APPROVER), GRANT, { intent_id: INTENT, reason });
    await expect(revoke('left')).resolves.toMatchObject({ id: GRANT });
    await expect(revoke('other')).rejects.toMatchObject(conflict);
    expect(table.updateMany).not.toHaveBeenCalled();
  });

  it('J147 a grant revoked meanwhile, or unreadable afterwards, is not reported as done', async () => {
    const table = prisma.tertiary_attendance_capability_grants;
    const revoke = () =>
      grants.revoke(actor(APPROVER), GRANT, {
        intent_id: INTENT,
        reason: 'left',
      });
    table.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(grantRow);
    table.updateMany.mockResolvedValue({ count: 0 });
    await expect(revoke()).rejects.toMatchObject(conflict);
    table.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(grantRow);
    table.updateMany.mockResolvedValue({ count: 1 });
    await expect(revoke()).rejects.toMatchObject(notFound);
  });

  const publish = () =>
    rules.publish(actor(APPROVER), RULE, { intent_id: INTENT, reason: 'r' });
  const found = (...rows: unknown[]) => {
    const find = prisma.tertiary_attendance_policy_rules.findFirst;
    for (const row of rows) find.mockResolvedValueOnce(row);
  };

  it('J148 a publication intent used for another rule is refused', async () => {
    found({ ...draft, id: 'another' });
    await expect(publish()).rejects.toMatchObject(conflict);
  });

  it.each([
    ['is no longer a draft', { status: 'APPROVED' }],
    ['names no known kind', { kind: 'BAR' }],
  ])('J148 a rule that %s is not published', async (_name, change) => {
    found(null, { ...draft, ...change });
    await expect(publish()).rejects.toMatchObject(conflict);
    expect(
      prisma.tertiary_attendance_policy_rules.updateMany,
    ).not.toHaveBeenCalled();
  });

  const current = {
    id: 'old',
    version_no: 1,
    effective_from: new Date('2027-01-01'),
    effective_to: null,
  };

  it.each([
    ['the version in force changed', current],
    ['the draft was already published', null],
  ])('J148 publication is refused when %s meanwhile', async (_name, before) => {
    found(null, draft, before);
    prisma.tertiary_attendance_policy_rules.updateMany.mockResolvedValue({
      count: 0,
    });
    await expect(publish()).rejects.toMatchObject(conflict);
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('J148 a publication that cannot be read back is not reported as done', async () => {
    found(null, draft, null, null);
    await expect(publish()).rejects.toMatchObject(notFound);
  });

  it('J148 a school that is not this tenant has no rules to write', async () => {
    prisma.raw = prisma.raw.filter(([f]) => f !== 'FROM public.schools');
    await expect(publish()).rejects.toMatchObject(notFound);
  });

  it('J148 only an object carries interpretation text', () => {
    expect(modelInterpretation(['x'])).toBeNull();
    expect(modelInterpretation({ interpretation: 'text' })).toBe('text');
  });
});
