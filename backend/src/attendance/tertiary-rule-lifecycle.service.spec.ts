import {
  actor,
  asPrisma,
  INTENT,
  RULE,
  SCHOOL,
  TENANT,
} from './tertiary-attendance-fixture.spec-helper';
import {
  APPROVER,
  DB_NOW,
  FakeApprovers,
  lifecycleMock,
  OTHER,
  type LifecycleMock,
} from './tertiary-lifecycle-fake.spec-helper';
import { tertiaryRequestDigest } from './tertiary-attendance-decisions.helper';
import { TertiaryRuleLifecycleService } from './tertiary-rule-lifecycle.service';

const excuse = {
  reason_categories: ['medical'],
  denominator_effects: ['excluded'],
  minimum_evidence_required: false,
};
const draftDto = {
  intent_id: INTENT,
  kind: 'EXCUSE' as const,
  rule: excuse,
};
const model = {
  purpose: 'learner-support',
  minimum_cohort: 5,
  purpose_withdrawn: false,
  bias_evidence_valid: true,
  interpretation: 'Recorded attendance; prompts a conversation.',
};
const draft = {
  id: RULE,
  kind: 'EXCUSE',
  scope_ref: null,
  version_no: 2,
  status: 'DRAFT',
  rule: excuse,
  drafted_by: OTHER,
  approved_by: null,
  approved_at: null,
  effective_from: null,
  effective_to: null,
  publish_intent_id: null,
};
const publishDto = {
  intent_id: '12121212-1212-4121-8121-121212121212',
  reason: 'Senate minute',
};

describe('SL-RULE tertiary attendance policy rules', () => {
  let prisma: LifecycleMock;
  let service: TertiaryRuleLifecycleService;
  const rules = () => prisma.tertiary_attendance_policy_rules;

  beforeEach(() => {
    prisma = lifecycleMock();
    service = new TertiaryRuleLifecycleService(
      asPrisma(prisma),
      new FakeApprovers(new Set([APPROVER, OTHER])),
    );
    rules().create.mockResolvedValue(draft);
  });

  const publishable = (stored: object, current: object | null = null) =>
    rules()
      .findFirst.mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored)
      .mockResolvedValueOnce(current)
      .mockResolvedValueOnce({ ...stored, status: 'APPROVED' });

  it('J148 a named drafter records the next numbered draft', async () => {
    rules()
      .findFirst.mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 1 });
    await service.draft(actor(OTHER), draftDto);
    expect(rules().create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          kind: 'EXCUSE',
          version_no: 2,
          status: 'DRAFT',
          drafted_by: OTHER,
          draft_intent_id: INTENT,
        }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('J148 a rule that cannot be read for its kind is refused', async () => {
    await expect(
      service.draft(actor(OTHER), {
        ...draftDto,
        rule: { reason_categories: ['x'] },
      }),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.STATE.CONFLICT' });
    expect(rules().create).not.toHaveBeenCalled();
  });

  it.each([
    ['below the floor of five', { ...model, minimum_cohort: 4 }],
    ['without interpretation text', { ...model, interpretation: ' ' }],
  ])('J148 an engagement model %s is refused', async (_name, rule) => {
    await expect(
      service.draft(actor(OTHER), {
        intent_id: INTENT,
        kind: 'ENGAGEMENT_MODEL',
        rule,
      }),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.STATE.CONFLICT' });
    expect(rules().create).not.toHaveBeenCalled();
  });

  it('J148 an unnamed person neither drafts nor publishes', async () => {
    const stranger = actor('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
    await expect(service.draft(stranger, draftDto)).rejects.toMatchObject({
      code: 'TERTIARY.POLICY.MISSING',
    });
    await expect(
      service.publish(stranger, RULE, publishDto),
    ).rejects.toMatchObject({ code: 'TERTIARY.POLICY.MISSING' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('J148 the drafter does not publish their own rule', async () => {
    publishable(draft);
    await expect(
      service.publish(actor(OTHER), RULE, publishDto),
    ).rejects.toMatchObject({ code: 'TERTIARY.POLICY.MISSING' });
    expect(rules().updateMany).not.toHaveBeenCalled();
  });

  it('J148 publication closes the version in force where the successor starts', async () => {
    publishable(draft, {
      id: 'old',
      version_no: 1,
      effective_from: new Date('2027-01-01T00:00:00.000Z'),
      effective_to: null,
    });
    await service.publish(actor(APPROVER), RULE, publishDto);
    expect(rules().updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        id: 'old',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'APPROVED',
      },
      data: { effective_to: DB_NOW },
    });
    expect(rules().updateMany).toHaveBeenNthCalledWith(2, {
      where: {
        id: RULE,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'DRAFT',
      },
      data: expect.objectContaining({
        status: 'APPROVED',
        approved_by: APPROVER,
        approved_at: DB_NOW,
        effective_from: DB_NOW,
        publish_reason: 'Senate minute',
      }),
    });
  });

  it.each([
    ['in the past', { effective_from: '2027-02-01T00:00:00Z' }, null],
    [
      'before the version it follows',
      { effective_from: '2027-03-02T00:00:00Z' },
      { id: 'old', version_no: 1, effective_from: new Date('2027-05-01') },
    ],
    [
      'out of version order',
      {},
      { id: 'old', version_no: 3, effective_from: new Date('2027-01-01') },
    ],
  ])('J148 a successor %s is refused', async (_name, extra, current) => {
    publishable(draft, current);
    await expect(
      service.publish(actor(APPROVER), RULE, { ...publishDto, ...extra }),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.STATE.CONFLICT' });
    expect(rules().updateMany).not.toHaveBeenCalled();
  });

  it('J148 a rule of another school or tenant is not found', async () => {
    await expect(
      service.publish(actor(APPROVER), RULE, publishDto),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
    expect(rules().findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: SCHOOL, id: RULE },
      }),
    );
  });

  it('J148 replays write once; a changed draft under the same intent is refused', async () => {
    rules().findFirst.mockResolvedValue({
      ...draft,
      draft_digest: tertiaryRequestDigest(draftDto),
    });
    await service.draft(actor(OTHER), draftDto);
    await expect(
      service.draft(actor(OTHER), {
        ...draftDto,
        rule: { ...excuse, minimum_evidence_required: true },
      }),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    rules().findFirst.mockResolvedValue({
      ...draft,
      status: 'APPROVED',
      approved_by: APPROVER,
      publish_reason: publishDto.reason,
    });
    await service.publish(actor(APPROVER), RULE, publishDto);
    expect(rules().create).not.toHaveBeenCalled();
    expect(rules().updateMany).not.toHaveBeenCalled();
  });

  it('J148 the list is scoped, filtered by kind, paged and for named people only', async () => {
    await service.list(actor(APPROVER), { kind: 'EXCUSE', limit: 100 });
    expect(rules().findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          kind: 'EXCUSE',
        },
        take: 101,
      }),
    );
    await expect(
      service.list(actor('cccccccc-cccc-4ccc-8ccc-cccccccccccc'), {}),
    ).rejects.toMatchObject({ code: 'TERTIARY.POLICY.MISSING' });
  });
});
