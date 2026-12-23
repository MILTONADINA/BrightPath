import { AlumniQuietHoursService } from './quiet-hours.service';
import { appendReceipt } from './governed-policy-helper';
import { REFUSED_ALUMNI_POLICY_PORTS } from './governed-policy.ports';
import {
  ACTOR,
  APPROVER,
  EVIDENCE,
  NOW,
  VALUES,
  fixture,
  raceError,
} from './governed-policy.spec-helper';

const refused = (promise: Promise<unknown>, code: string) =>
  expect(promise).rejects.toMatchObject({ response: { code } });

it('J173 publishes school-supplied versions, replays receipts, selects at dispatch and preserves earlier bindings', async () => {
  const f = fixture(),
    service = new AlumniQuietHoursService(f.deps);
  const draft = await service.propose(ACTOR, { ...EVIDENCE, ...VALUES });
  expect(draft.receipt.actor_id).toBe(ACTOR.userId);
  const input = {
    ...EVIDENCE,
    intentId: 'idem-0002',
    proposalId: draft.receipt.id,
    expectedVersion: 0,
  };
  const published = await service.publish(APPROVER, input, NOW);
  expect(published.receipt.subject_id).toBe(ACTOR.userId);
  expect(f.quiet[0]).toMatchObject({
    timezone: VALUES.timezone,
    start_minute: 1320,
    approved_by_user_id: APPROVER.userId,
  });
  expect(
    await service.publish(APPROVER, input, new Date('2027-01-01')),
  ).toMatchObject({ replayed: true, receipt: { id: published.receipt.id } });
  expect(f.quiet).toHaveLength(1);
  const evaluated = await service.current(ACTOR, NOW);
  expect(evaluated).toMatchObject({
    version: 1,
    receiptId: published.receipt.id,
  });
  const d2 = await service.propose(ACTOR, {
    ...EVIDENCE,
    intentId: 'idem-0003',
    ...VALUES,
    effectiveFrom: '2026-12-23T10:00:00.000Z',
    effectiveUntil: '2026-12-24T10:00:00.000Z',
    endMinute: 420,
  });
  const p2 = await service.publish(
    APPROVER,
    {
      ...EVIDENCE,
      intentId: 'idem-0004',
      proposalId: d2.receipt.id,
      expectedVersion: 1,
    },
    NOW,
  );
  expect(p2.receipt.supersedes_id).toBe(published.receipt.id);
  expect(await service.current(ACTOR, NOW)).toEqual(evaluated);
  expect(
    await service.current(ACTOR, new Date('2026-12-23T12:00:00Z')),
  ).toMatchObject({ version: 2, endMinute: 420 });
  await refused(
    service.current(ACTOR, new Date('2026-12-24T10:00:00Z')),
    'ALUMNI_QUIET_HOURS_EXPIRED',
  );
  expect(evaluated.version).toBe(1);
  expect(f.audit.logAwait).toHaveBeenCalledWith(
    expect.objectContaining({ resourceType: 'alumni.policy.receipt' }),
    { tx: f.db },
  );
});

it('J173 denies absent policy, missing named approver and self approval without leaking other schools', async () => {
  const f = fixture(),
    service = new AlumniQuietHoursService(f.deps);
  await refused(service.current(ACTOR), 'ALUMNI_QUIET_HOURS_NOT_PUBLISHED');
  const draft = await service.propose(ACTOR, { ...EVIDENCE, ...VALUES });
  const input = {
    ...EVIDENCE,
    intentId: 'idem-0002',
    proposalId: draft.receipt.id,
    expectedVersion: 0,
  };
  await refused(
    service.publish(ACTOR, input, NOW),
    'ALUMNI_POLICY_SELF_APPROVAL',
  );
  f.ports.isNamedApprover.mockResolvedValue(false);
  await refused(
    service.publish(APPROVER, input, NOW),
    'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED',
  );
  await refused(
    service.publish(
      { ...APPROVER, organizationId: 'other-school' },
      input,
      NOW,
    ),
    'RESOURCE.NOT_FOUND',
  );
  await refused(
    service.publish({ ...APPROVER, tenantId: 'other-tenant' }, input, NOW),
    'RESOURCE.NOT_FOUND',
  );
  expect(f.quiet).toHaveLength(0);
  expect(f.audit.logAwait).toHaveBeenCalledWith(
    expect.objectContaining({
      changes: { code: 'ALUMNI_POLICY_SELF_APPROVAL' },
    }),
    { failClosed: true },
  );
});

it('J173 defaults deny release/preparation and requires all evidence and valid school values', async () => {
  const f = fixture(),
    service = new AlumniQuietHoursService(f.deps);
  expect(await REFUSED_ALUMNI_POLICY_PORTS.admitted(ACTOR, 'op')).toBe(false);
  expect(await REFUSED_ALUMNI_POLICY_PORTS.canPreparePolicy(ACTOR)).toBe(false);
  expect(
    await REFUSED_ALUMNI_POLICY_PORTS.isNamedApprover(
      ACTOR.organizationId,
      'alumni.quiet_hours',
      ACTOR.userId,
    ),
  ).toBe(false);
  f.ports.admitted.mockResolvedValue(false);
  await refused(
    service.propose(ACTOR, { ...EVIDENCE, ...VALUES }),
    'RELEASE.OPERATION.DISABLED',
  );
  f.ports.admitted.mockResolvedValue(true);
  f.ports.canPreparePolicy.mockResolvedValue(false);
  await refused(
    service.propose(ACTOR, { ...EVIDENCE, ...VALUES }),
    'ALUMNI_POLICY_PREPARER_REQUIRED',
  );
  f.ports.canPreparePolicy.mockResolvedValue(true);
  for (const change of [{ timezone: 'not-a-zone' }, { timezone: '' }])
    await refused(
      service.propose(ACTOR, { ...EVIDENCE, ...VALUES, ...change }),
      'ALUMNI_POLICY_TIMEZONE_INVALID',
    );
  for (const change of [
    { startMinute: -1 },
    { endMinute: 1440 },
    { startMinute: 1.5 },
    { endMinute: 1320 },
  ])
    await refused(
      service.propose(ACTOR, { ...EVIDENCE, ...VALUES, ...change }),
      'ALUMNI_POLICY_VALUES_INVALID',
    );
  for (const change of [
    { effectiveFrom: 'bad' },
    { effectiveUntil: 'bad' },
    { effectiveUntil: '2020-01-01' },
  ])
    await refused(
      service.propose(ACTOR, { ...EVIDENCE, ...VALUES, ...change }),
      'ALUMNI_POLICY_WINDOW_INVALID',
    );
  await refused(
    service.propose(ACTOR, { ...EVIDENCE, ...VALUES, reason: '' }),
    'ALUMNI_POLICY_EVIDENCE_REQUIRED',
  );
});

it('J173 refuses stale publication/version, intent reuse and malformed retained policy', async () => {
  const f = fixture(),
    service = new AlumniQuietHoursService(f.deps);
  const d = await service.propose(ACTOR, { ...EVIDENCE, ...VALUES });
  const input = {
    ...EVIDENCE,
    intentId: 'idem-0002',
    proposalId: d.receipt.id,
    expectedVersion: 0,
  };
  await refused(
    service.publish(APPROVER, { ...input, expectedVersion: -1 }, NOW),
    'ALUMNI_POLICY_VERSION_INVALID',
  );
  await refused(
    service.publish(APPROVER, { ...input, expectedVersion: 1 }, NOW),
    'ALUMNI_POLICY_VERSION_CONFLICT',
  );
  await refused(
    service.publish(APPROVER, input, new Date('2027-01-01')),
    'ALUMNI_POLICY_WINDOW_STALE',
  );
  await service.publish(APPROVER, input, NOW);
  await refused(
    service.publish(APPROVER, { ...input, reason: 'changed' }, NOW),
    'ALUMNI.INTENT.REUSED',
  );
  await refused(
    service.publish(
      APPROVER,
      { ...input, intentId: 'idem-0003', expectedVersion: 1 },
      NOW,
    ),
    'ALUMNI_POLICY_WINDOW_STALE',
  );
  f.receipts[0].timezone = null;
  await refused(
    service.publish(APPROVER, input, NOW),
    'ALUMNI_POLICY_VALUES_INVALID',
  );
});

it('J173 audit failure rolls back publication and retries a known transaction race only', async () => {
  const f = fixture(),
    service = new AlumniQuietHoursService(f.deps);
  const d = await service.propose(ACTOR, { ...EVIDENCE, ...VALUES });
  const input = {
    ...EVIDENCE,
    intentId: 'idem-0002',
    proposalId: d.receipt.id,
    expectedVersion: 0,
  };
  f.audit.logAwait.mockRejectedValueOnce(new Error('audit unavailable'));
  await expect(service.publish(APPROVER, input, NOW)).rejects.toThrow(
    'audit unavailable',
  );
  expect(f.quiet).toHaveLength(0);
  expect(f.receipts).toHaveLength(1);
  f.db.$transaction.mockRejectedValueOnce(raceError('P2034'));
  expect(await service.publish(APPROVER, input, NOW)).toMatchObject({
    replayed: false,
  });
  f.db.$transaction.mockRejectedValueOnce(raceError('P2002'));
  expect(await service.publish(APPROVER, input, NOW)).toMatchObject({
    replayed: true,
  });
  f.db.$transaction.mockRejectedValueOnce(raceError('P9999'));
  await expect(service.publish(APPROVER, input, NOW)).rejects.toThrow(
    'concurrent writer',
  );
  await expect(
    appendReceipt(
      f.deps,
      ACTOR,
      {
        ...EVIDENCE,
        stream: 'x',
        intentId: 'idem-0009',
        operation: 'x',
        expectedVersion: 0,
        subjectId: ACTOR.userId,
        payload: {},
      },
      () => Promise.reject(new Error('write indeterminate')),
    ),
  ).rejects.toThrow('write indeterminate');
});
