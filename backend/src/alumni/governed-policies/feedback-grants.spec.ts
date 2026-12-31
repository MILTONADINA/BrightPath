import { AlumniFeedbackGrantsService } from './feedback-grants.service';
import { ACTOR, CHOICE, NOW, fixture } from './governed-policy.spec-helper';
const refused = (p: Promise<unknown>, code: string) =>
  expect(p).rejects.toMatchObject({ response: { code } });

it('J176 audits missing grant only after the transaction releases its connection', async () => {
  const f = fixture(),
    service = new AlumniFeedbackGrantsService(f.deps);
  const events: string[] = [];
  const run = f.db.$transaction.getMockImplementation()!;
  f.db.$transaction.mockImplementationOnce(async (work) => {
    try {
      return await run(work);
    } finally {
      events.push('released');
    }
  });
  f.audit.logAwait.mockImplementation(async () => {
    events.push('audited');
  });
  await refused(
    service.withCurrentGrant(ACTOR, CHOICE, async () => true, NOW),
    'ALUMNI_FEEDBACK_GRANT_MISSING',
  );
  expect(events).toEqual(['released', 'audited']);
  expect(f.audit.logAwait).toHaveBeenCalledWith(
    expect.objectContaining({
      changes: { code: 'ALUMNI_FEEDBACK_GRANT_MISSING' },
    }),
    { failClosed: true },
  );
});

it('J176 creates an exact subject grant and immutable withdrawal, preserving the original and refusing queued submissions', async () => {
  const f = fixture(),
    service = new AlumniFeedbackGrantsService(f.deps);
  const grant = await service.choose(ACTOR, CHOICE, NOW);
  expect(grant.receipt).toMatchObject({
    operation: 'FEEDBACK_GRANT',
    actor_id: ACTOR.userId,
    subject_id: ACTOR.userId,
  });
  expect(f.grants[0]).toMatchObject({
    event_id: CHOICE.eventId,
    participant_id: CHOICE.participantId,
    purpose: 'EVENT_FEEDBACK',
    audience: CHOICE.audience,
    withdrawn_at: null,
  });
  expect(await service.choose(ACTOR, CHOICE, NOW)).toMatchObject({
    replayed: true,
  });
  const callback = jest.fn(async () => 'response-receipt');
  expect(await service.withCurrentGrant(ACTOR, CHOICE, callback, NOW)).toBe(
    'response-receipt',
  );
  expect(callback).toHaveBeenCalledWith(f.db, f.grants[0]);
  const before = { ...f.grants[0] };
  const withdrawal = {
    ...CHOICE,
    intentId: 'idem-0002',
    granted: false,
    expectedVersion: 1,
  };
  const withdrawn = await service.choose(ACTOR, withdrawal, NOW);
  expect(withdrawn.receipt.supersedes_id).toBe(grant.receipt.id);
  expect(withdrawn.receipt.operation).toBe('FEEDBACK_WITHDRAW');
  expect(f.grants[0]).toEqual(before);
  await refused(
    service.withCurrentGrant(ACTOR, CHOICE, callback, NOW),
    'ALUMNI_FEEDBACK_GRANT_MISSING',
  );
  expect(callback).toHaveBeenCalledTimes(1);
  expect(await service.choose(ACTOR, withdrawal, NOW)).toMatchObject({
    replayed: true,
  });
  await refused(
    service.choose(
      ACTOR,
      { ...CHOICE, intentId: 'idem-0003', expectedVersion: 2 },
      NOW,
    ),
    'ALUMNI_FEEDBACK_REGRANT_NOT_AVAILABLE',
  );
});

it('J176 no registration, staff role, other subject or scope can manufacture subject permission', async () => {
  const f = fixture(),
    service = new AlumniFeedbackGrantsService(f.deps);
  f.db.alumni_identity_bindings.findFirst.mockResolvedValueOnce(null);
  await refused(service.choose(ACTOR, CHOICE, NOW), 'RESOURCE.NOT_FOUND');
  f.db.alumni_event_registrations.findFirst.mockResolvedValueOnce(null);
  await refused(service.choose(ACTOR, CHOICE, NOW), 'RESOURCE.NOT_FOUND');
  const where =
    f.db.alumni_event_registrations.findFirst.mock.calls[0][0].where;
  expect(where).toMatchObject({
    tenant_id: ACTOR.tenantId,
    event_id: CHOICE.eventId,
    id: CHOICE.participantId,
    alumni_events: {
      is: { tenant_id: ACTOR.tenantId, organization_id: ACTOR.organizationId },
    },
    alumni: {
      is: {
        tenant_id: ACTOR.tenantId,
        organization_id: ACTOR.organizationId,
        student_id: 'student-1',
        students: {
          is: {
            tenant_id: ACTOR.tenantId,
            organization_id: ACTOR.organizationId,
          },
        },
      },
    },
  });
  f.ports.admitted.mockResolvedValueOnce(false);
  await refused(
    service.choose(ACTOR, CHOICE, NOW),
    'RELEASE.OPERATION.DISABLED',
  );
  expect(f.grants).toHaveLength(0);
});

it('J176 rejects missing, future, withdrawn, wrong-event and wrong-audience grants, and refuses legacy reconciliation', async () => {
  const f = fixture(),
    service = new AlumniFeedbackGrantsService(f.deps),
    callback = jest.fn(async () => true);
  await refused(
    service.withCurrentGrant(ACTOR, CHOICE, callback, NOW),
    'ALUMNI_FEEDBACK_GRANT_MISSING',
  );
  await refused(
    service.choose(ACTOR, { ...CHOICE, granted: false }, NOW),
    'ALUMNI_FEEDBACK_GRANT_MISSING',
  );
  await refused(
    service.choose(ACTOR, { ...CHOICE, audience: '' }, NOW),
    'ALUMNI_FEEDBACK_AUDIENCE_REQUIRED',
  );
  await service.choose(ACTOR, CHOICE, NOW);
  // Pass the participant gate so the grant query's own predicates are what refuse.
  f.db.alumni_identity_bindings.findFirst.mockResolvedValue({
    student_id: 'student-1',
  });
  f.db.alumni_event_registrations.findFirst.mockResolvedValue({
    id: CHOICE.participantId,
  });
  for (const change of [
    { audience: 'other' },
    { eventId: 'other' },
    { participantId: 'other' },
  ])
    await refused(
      service.withCurrentGrant(ACTOR, { ...CHOICE, ...change }, callback, NOW),
      'ALUMNI_FEEDBACK_GRANT_MISSING',
    );
  await refused(
    service.withCurrentGrant(
      { ...ACTOR, tenantId: 'other' },
      CHOICE,
      callback,
      NOW,
    ),
    'ALUMNI_FEEDBACK_GRANT_MISSING',
  );
  await refused(
    service.withCurrentGrant(
      { ...ACTOR, organizationId: 'other' },
      CHOICE,
      callback,
      NOW,
    ),
    'ALUMNI_FEEDBACK_GRANT_MISSING',
  );
  await refused(
    service.withCurrentGrant(ACTOR, CHOICE, callback, new Date('2020-01-01')),
    'ALUMNI_FEEDBACK_GRANT_MISSING',
  );
  await refused(
    service.choose(
      ACTOR,
      {
        ...CHOICE,
        granted: false,
        expectedVersion: 1,
        audience: 'other',
        intentId: 'idem-0002',
      },
      NOW,
    ),
    'ALUMNI_FEEDBACK_GRANT_MISSING',
  );
  f.grants[0].withdrawn_at = NOW;
  await refused(
    service.withCurrentGrant(ACTOR, CHOICE, callback, NOW),
    'ALUMNI_FEEDBACK_GRANT_MISSING',
  );
  f.receipts.splice(0);
  await refused(
    service.choose(ACTOR, CHOICE, NOW),
    'ALUMNI_FEEDBACK_LEGACY_RECONCILIATION_REQUIRED',
  );
  expect(callback).not.toHaveBeenCalled();
});

it('J176 withdrawal requires a currently granted stream; callback and writer failures never become success', async () => {
  const f = fixture(),
    service = new AlumniFeedbackGrantsService(f.deps);
  await service.choose(ACTOR, CHOICE, NOW);
  await expect(
    service.withCurrentGrant(
      ACTOR,
      CHOICE,
      async () => {
        throw new Error('response failed');
      },
      NOW,
    ),
  ).rejects.toThrow('response failed');
  f.grants[0].granted_at = new Date('2027-01-01');
  await refused(
    service.withCurrentGrant(ACTOR, CHOICE, async () => true, NOW),
    'ALUMNI_FEEDBACK_GRANT_MISSING',
  );
  f.grants[0].granted_at = NOW;
  await service.choose(
    ACTOR,
    { ...CHOICE, granted: false, expectedVersion: 1, intentId: 'idem-0002' },
    NOW,
  );
  await refused(
    service.choose(
      ACTOR,
      { ...CHOICE, granted: false, expectedVersion: 2, intentId: 'idem-0003' },
      NOW,
    ),
    'ALUMNI_FEEDBACK_GRANT_MISSING',
  );
});
