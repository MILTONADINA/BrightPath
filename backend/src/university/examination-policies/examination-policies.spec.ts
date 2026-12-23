import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { POLICY_FAMILIES } from './policy-values.helper';
import { canonicalCommand } from './policy-command.helper';
import { RefusingPolicyApprover } from './policy-approver.port';
import { ExaminationPoliciesModule } from './examination-policies.module';
import { command, context, ids, row, setup } from './policy-test.spec-helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({}),
}));

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date('2030-01-01T00:00:00Z'));
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

describe.each(POLICY_FAMILIES)('%s publication lifecycle', (family) => {
  it('appends a reasoned evidence-backed draft and its audit in one transaction', async () => {
    const { service, events, tx, approvers } = await setup();
    const input = command(family);
    events.findFirst.mockResolvedValue(null);
    events.create.mockResolvedValue(row(family));
    expect(await service.transition(context, input)).toEqual(row(family));
    expect(events.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: ids.tenant,
        organization_id: ids.school,
        programme_id: ids.programme,
        family,
        actor_id: ids.approver,
        revision: 1,
        transition: 'draft',
        reason: input.reason,
        evidence: input.evidence,
        valid_from: input.validFrom,
        valid_to: input.validTo,
        request: canonicalCommand(input),
        payload: expect.objectContaining({ family }),
      }),
    });
    expect(approvers.isNamedApprover).not.toHaveBeenCalled();
    expect(tx.$queryRaw.mock.calls[0].slice(1)).toEqual([
      ids.tenant,
      ids.school,
      ids.programme,
    ]);
    expect(writeAuditWithFact).toHaveBeenCalledWith(tx, {
      data: expect.objectContaining({
        tenant_id: ids.tenant,
        school_id: ids.school,
        user_id: ids.author,
        action: 'research.policy.draft',
        resource_id: ids.draft,
      }),
    });
    expect(tx[family].create).not.toHaveBeenCalled();
  });

  it('publishes the exact independently reviewed draft and appends the family projection', async () => {
    const { service, events, tx, approvers } = await setup();
    const input = {
      ...command(family),
      transition: 'publish' as const,
      draftId: ids.draft,
    };
    events.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row(family))
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row(family));
    const publication = row(family, {
      id: ids.published,
      actor_id: ids.approver,
      revision: 2,
      transition: 'publish',
      draft_id: ids.draft,
    });
    events.create.mockResolvedValue(publication);
    expect(await service.transition(context, input)).toEqual(publication);
    expect(approvers.isNamedApprover).toHaveBeenCalledWith(
      ids.school,
      family,
      ids.approver,
      ids.tenant,
      tx,
    );
    expect(tx[family].create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        id: ids.published,
        tenant_id: ids.tenant,
        organization_id: ids.school,
        programme_id: ids.programme,
        version: family === 'decision_vocabularies' ? ids.published : 1,
      }),
    });
  });

  it('refuses every role when the named-approver grant is absent (mutation target)', async () => {
    const { service, events, approvers } = await setup();
    approvers.isNamedApprover.mockResolvedValue(false);
    events.findFirst.mockResolvedValue(null);
    events.create.mockResolvedValue(row(family));
    await expect(
      service.transition(context, {
        ...command(family),
        transition: 'publish',
        draftId: ids.draft,
      }),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH.POLICY.APPROVER_REQUIRED' },
    });
    expect(events.create).not.toHaveBeenCalled();
  });

  it('refuses self approval, stale heads and mismatched draft windows', async () => {
    const { service, events } = await setup();
    const input = {
      ...command(family),
      transition: 'publish' as const,
      draftId: ids.draft,
    };
    events.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row(family, { actor_id: ids.approver }));
    await expect(service.transition(context, input)).rejects.toMatchObject({
      response: { code: 'RESEARCH.POLICY.SELF_APPROVAL' },
    });
    events.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row(family, { id: ids.published }));
    await expect(service.transition(context, input)).rejects.toMatchObject({
      response: { code: 'RESEARCH.POLICY.VERSION_CONFLICT' },
    });
    events.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row(family, { valid_to: null }));
    await expect(service.transition(context, input)).rejects.toMatchObject({
      response: { code: 'RESEARCH.POLICY.WINDOW_CONFLICT' },
    });
    expect(events.create).not.toHaveBeenCalled();
  });

  it('returns one receipt for an exact retry, but refuses changed intent or actor', async () => {
    const { service, events } = await setup();
    const input = command(family);
    const committed = row(family, {
      actor_id: ids.approver,
      request: canonicalCommand(input),
    });
    events.findFirst.mockResolvedValue(committed);
    expect(await service.transition(context, input)).toEqual(committed);
    await expect(
      service.transition(context, { ...input, reason: 'different' }),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH.POLICY.INTENT_CONFLICT' },
    });
    events.findFirst.mockResolvedValue({ ...committed, actor_id: ids.author });
    await expect(service.transition(context, input)).rejects.toMatchObject({
      response: { code: 'RESEARCH.POLICY.INTENT_CONFLICT' },
    });
    expect(events.create).not.toHaveBeenCalled();
  });

  it('appends withdrawal and replacement lineage without updating original rows', async () => {
    const { service, events, tx } = await setup();
    const published = row(family, { id: ids.published, transition: 'publish' });
    const input = {
      ...command(family),
      transition: 'withdraw' as const,
      expectedHeadId: ids.published,
    };
    events.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(published)
      .mockResolvedValueOnce(published);
    events.create.mockResolvedValue(
      row(family, { transition: 'withdraw', previous_id: ids.published }),
    );
    await service.transition(context, input);
    expect(events.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        previous_id: ids.published,
        transition: 'withdraw',
      }),
    });
    expect(tx[family].create).not.toHaveBeenCalled();
    events.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(published)
      .mockResolvedValueOnce(published);
    await service.transition(context, {
      ...command(family),
      expectedHeadId: ids.published,
    });
    expect(events.create).toHaveBeenLastCalledWith({
      data: expect.objectContaining({
        previous_id: ids.published,
        transition: 'draft',
      }),
    });
  });

  it('refuses missing/withdrawn/expired policy and keeps exact in-flight version readable', async () => {
    const { service, events } = await setup();
    for (const unavailable of [
      null,
      row(family, { transition: 'withdraw' }),
      row(family, { transition: 'publish', valid_to: new Date('2029-01-01') }),
    ]) {
      events.findFirst.mockResolvedValue(unavailable);
      await expect(
        service.current(context, ids.school, ids.programme, family),
      ).rejects.toMatchObject({
        response: { code: 'RESEARCH.POLICY.NOT_AVAILABLE' },
      });
    }
    const publication = row(family, {
      transition: 'publish',
      id: ids.published,
      valid_to: null,
    });
    events.findFirst.mockResolvedValue(publication);
    expect(
      await service.current(context, ids.school, ids.programme, family),
    ).toMatchObject({ id: ids.published });
    expect(
      await service.bound(
        context,
        ids.school,
        ids.programme,
        family,
        ids.published,
      ),
    ).toMatchObject({ id: ids.published });
    expect(events.findFirst).toHaveBeenLastCalledWith({
      where: {
        tenant_id: ids.tenant,
        organization_id: ids.school,
        programme_id: ids.programme,
        family,
        id: ids.published,
        transition: 'publish',
      },
    });
    events.findFirst.mockResolvedValue(null);
    await expect(
      service.bound(context, ids.school, ids.programme, family, ids.published),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH.POLICY.NOT_FOUND' },
    });
  });
});

it('ships a refusing A2 default and an unregistered module, not a role-based grant', async () => {
  expect(ExaminationPoliciesModule).toBeDefined();
  await expect(
    new RefusingPolicyApprover().isNamedApprover(
      ids.school,
      'capstone_rules',
      ids.approver,
    ),
  ).resolves.toBe(false);
});

it('refuses cross-school scope, absent programme, invalid context, missing draft and retroactive policy', async () => {
  const { service, tx, events } = await setup();
  await expect(
    service.transition(
      {
        ...context,
        organizationScope: { tenantWide: false, organizationIds: [] },
      },
      command(),
    ),
  ).rejects.toThrow();
  await expect(
    service.transition({ ...context, tenantId: '' }, command()),
  ).rejects.toMatchObject({ response: { code: 'RESEARCH.POLICY.INVALID' } });
  tx.$queryRaw.mockResolvedValueOnce([]);
  await expect(service.transition(context, command())).rejects.toMatchObject({
    response: { code: 'RESEARCH.POLICY.NOT_FOUND' },
  });
  events.findFirst.mockResolvedValue(null);
  await expect(
    service.transition(context, {
      ...command(),
      validFrom: new Date('2029-01-01'),
    }),
  ).rejects.toMatchObject({
    response: { code: 'RESEARCH.POLICY.WINDOW_CONFLICT' },
  });
  await expect(
    service.transition(context, {
      ...command(),
      transition: 'publish',
      draftId: ids.draft,
    }),
  ).rejects.toMatchObject({
    response: { code: 'RESEARCH.POLICY.DRAFT_REQUIRED' },
  });
  await expect(
    service.transition(context, { ...command(), transition: 'withdraw' }),
  ).rejects.toMatchObject({
    response: { code: 'RESEARCH.POLICY.NOT_AVAILABLE' },
  });
});

it('propagates audit failure rather than returning a success', async () => {
  const { service, events } = await setup();
  events.findFirst.mockResolvedValue(null);
  events.create.mockResolvedValue(row());
  jest
    .mocked(writeAuditWithFact)
    .mockRejectedValueOnce(new Error('audit refused'));
  await expect(service.transition(context, command())).rejects.toThrow(
    'audit refused',
  );
});
