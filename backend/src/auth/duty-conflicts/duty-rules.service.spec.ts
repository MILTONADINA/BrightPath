import { randomUUID } from 'node:crypto';
import { RefusingDutyRuleAuthority } from './duty-rule-authority.port';
import {
  APPROVER,
  DRAFTER,
  PLATFORM_SCOPE,
  PUBLISHER,
  SCHOOL,
  SCHOOL_SCOPE,
  STRANGER,
  dutyRulesServiceOver,
  ruleActor,
  serviceHarness,
} from './duty-rules.spec-helper';

const DENIED = { code: 'ACCESS.AUTHORITY.DENIED' };
const STALE = { code: 'STALE_VERSION' };
const REUSED = { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' };
const SCOPES = [
  ['platform', PLATFORM_SCOPE],
  ['school', SCHOOL_SCOPE],
] as const;

const intent = () => ({ intent_id: randomUUID() });

describe('J168 AC2 duty-rule lifecycle', () => {
  it.each(SCOPES)(
    'J168 AC2 drafts, approves and publishes version 1 (%s scope)',
    async (_name, scope) => {
      const { service, draft, repo } = await serviceHarness();
      const d = await draft(scope);
      await service.approve(ruleActor(APPROVER), scope, d.id, intent());
      const p = await service.publish(
        ruleActor(PUBLISHER),
        scope,
        d.id,
        intent(),
      );
      expect(p).toMatchObject({ version_no: 1, published_by: PUBLISHER });
      expect(repo.approvals[0]).toMatchObject({ approved_by: APPROVER });
    },
  );

  it.each(SCOPES)(
    'J168 AC2 the drafter cannot approve their own draft (%s scope)',
    async (_name, scope) => {
      const { service, draft, repo } = await serviceHarness();
      const d = await draft(scope);
      await expect(
        service.approve(ruleActor(DRAFTER), scope, d.id, intent()),
      ).rejects.toMatchObject({ ...DENIED, details: { reason: 'OWN_DRAFT' } });
      expect(repo.approvals).toHaveLength(0);
    },
  );

  it('J168 AC2 a school drafter never publishes their own draft', async () => {
    const { service, draft, repo } = await serviceHarness();
    const d = await draft();
    await service.approve(ruleActor(APPROVER), SCHOOL_SCOPE, d.id, intent());
    await expect(
      service.publish(ruleActor(DRAFTER), SCHOOL_SCOPE, d.id, intent()),
    ).rejects.toMatchObject({ ...DENIED, details: { reason: 'OWN_DRAFT' } });
    expect(repo.publications).toHaveLength(0);
  });

  it.each(SCOPES)(
    'J168 AC2 an unnamed person is refused before any draft is read (%s scope)',
    async (_name, scope) => {
      const { service, draft, repo } = await serviceHarness();
      const d = await draft(scope);
      const read = jest.spyOn(repo, 'findDraft');
      await expect(draft(scope, STRANGER)).rejects.toMatchObject(DENIED);
      await expect(
        service.approve(ruleActor(STRANGER), scope, d.id, intent()),
      ).rejects.toMatchObject(DENIED);
      await expect(
        service.publish(ruleActor(STRANGER), scope, d.id, intent()),
      ).rejects.toMatchObject(DENIED);
      await expect(
        service.list(ruleActor(STRANGER), scope, {}),
      ).rejects.toMatchObject(DENIED);
      expect(read).not.toHaveBeenCalled();
      expect(repo.drafts).toHaveLength(1);
    },
  );

  it('J168 AC2 a platform write needs a step-up of the acting session only', async () => {
    const { service, draft, repo, authority } = await serviceHarness();
    const d = await draft(PLATFORM_SCOPE);
    authority.steppedUp.delete(`${APPROVER}/session-${APPROVER}`);
    await expect(
      service.approve(ruleActor(APPROVER), PLATFORM_SCOPE, d.id, intent()),
    ).rejects.toMatchObject({ details: { reason: 'STEP_UP_REQUIRED' } });
    await expect(
      service.list(ruleActor(APPROVER), PLATFORM_SCOPE, {}),
    ).resolves.toBeDefined();
    expect(repo.approvals).toHaveLength(0);
    authority.steppedUp.add(`${APPROVER}/session-${APPROVER}`);
    await service.approve(ruleActor(APPROVER), PLATFORM_SCOPE, d.id, intent());
    // The approver's standing is re-checked, not the publisher's session.
    await expect(
      service.publish(ruleActor(DRAFTER), PLATFORM_SCOPE, d.id, intent()),
    ).resolves.toMatchObject({ version_no: 1 });
  });

  it('J168 AC2 a platform approver never publishes what they approved', async () => {
    const { service, draft, repo } = await serviceHarness();
    const d = await draft(PLATFORM_SCOPE);
    await service.approve(ruleActor(APPROVER), PLATFORM_SCOPE, d.id, intent());
    await expect(
      service.publish(ruleActor(APPROVER), PLATFORM_SCOPE, d.id, intent()),
    ).rejects.toMatchObject({ details: { reason: 'OWN_APPROVAL' } });
    expect(repo.publications).toHaveLength(0);
  });

  it('J168 AC2 the default authority refuses every person, so nothing is written', async () => {
    const { repo, tx } = await serviceHarness();
    const service = await dutyRulesServiceOver(
      { $transaction: (run: (client: object) => Promise<unknown>) => run(tx) },
      new RefusingDutyRuleAuthority(),
    );
    jest.spyOn(service, 'repository').mockReturnValue(repo);
    for (const [, scope] of SCOPES) {
      await expect(
        service.draft(ruleActor(DRAFTER), scope, {
          ...intent(),
          base_version: 0,
          reason: 'x',
          pairs: [],
        }),
      ).rejects.toMatchObject(DENIED);
      await expect(
        service.approve(ruleActor(APPROVER), scope, randomUUID(), intent()),
      ).rejects.toMatchObject(DENIED);
    }
    expect(repo.drafts).toHaveLength(0);
  });

  it('J168 AC2 asks the school-named approver for the duty-conflict family of that school', async () => {
    const { service, draft, authority, tx } = await serviceHarness();
    const d = await draft();
    await service.approve(ruleActor(APPROVER), SCHOOL_SCOPE, d.id, intent());
    expect(authority.isNamedApprover).toHaveBeenCalledWith(
      SCHOOL,
      'access.duty_conflicts',
      APPROVER,
      tx,
    );
    expect(authority.mayDraftSchoolRules).toHaveBeenCalledWith(
      SCHOOL,
      DRAFTER,
      tx,
    );
    expect(authority.isPlatformOperator).not.toHaveBeenCalled();
  });

  it('AC3 the approver answers and the written rows share one transaction', async () => {
    const { service, draft, authority, tx } = await serviceHarness();
    const d = await draft();
    const repository = jest.mocked(service.repository);
    repository.mockClear();
    await service.approve(ruleActor(APPROVER), SCHOOL_SCOPE, d.id, intent());
    await service.publish(ruleActor(PUBLISHER), SCHOOL_SCOPE, d.id, intent());
    expect(repository.mock.calls).toEqual([
      [SCHOOL_SCOPE, tx],
      [SCHOOL_SCOPE, tx],
    ]);
    // The approver, the publisher, then the approver's standing again.
    expect(
      authority.isNamedApprover.mock.calls.map((call: unknown[]) => call[3]),
    ).toEqual([tx, tx, tx]);
  });

  it('J168 AC2 standing alone, asked before the step-up, refuses and admits like a write', async () => {
    const { service, authority } = await serviceHarness();
    const standing = (actor: ReturnType<typeof ruleActor>) =>
      service.assertStanding(actor, SCHOOL_SCOPE, 'decide');
    await expect(standing(ruleActor(STRANGER))).rejects.toMatchObject({
      ...DENIED,
      details: { reason: 'NOT_NAMED' },
    });
    await expect(
      standing(ruleActor(APPROVER, { impersonated: true })),
    ).rejects.toMatchObject({ details: { reason: 'IMPERSONATED' } });
    await expect(standing(ruleActor(APPROVER))).resolves.toBeUndefined();
    expect(authority.isNamedApprover).toHaveBeenCalledTimes(2);
  });

  it('J168 AC2 a school of another tenant is refused before the authority is asked', async () => {
    const { repo, draft, authority } = await serviceHarness();
    repo.schoolKnown = false;
    await expect(draft()).rejects.toMatchObject(DENIED);
    expect(authority.mayDraftSchoolRules).not.toHaveBeenCalled();
  });

  it('J168 AC2 an impersonated session never writes', async () => {
    const { service, repo } = await serviceHarness();
    await expect(
      service.draft(
        ruleActor(DRAFTER, { impersonated: true }),
        PLATFORM_SCOPE,
        { ...intent(), base_version: 0, reason: 'x', pairs: [] },
      ),
    ).rejects.toMatchObject(DENIED);
    expect(repo.drafts).toHaveLength(0);
  });

  it('J168 AC2 an unapproved draft is not published', async () => {
    const { service, draft, repo } = await serviceHarness();
    const d = await draft();
    await expect(
      service.publish(ruleActor(PUBLISHER), SCHOOL_SCOPE, d.id, intent()),
    ).rejects.toMatchObject({ ...STALE, details: { reason: 'NOT_APPROVED' } });
    expect(repo.publications).toHaveLength(0);
  });

  it('J168 AC2 an approval by someone whose authority has ended is not published', async () => {
    const { service, draft, repo, authority } = await serviceHarness();
    const d = await draft();
    await service.approve(ruleActor(APPROVER), SCHOOL_SCOPE, d.id, intent());
    authority.approvers.delete(APPROVER);
    await expect(
      service.publish(ruleActor(PUBLISHER), SCHOOL_SCOPE, d.id, intent()),
    ).rejects.toMatchObject({
      ...DENIED,
      details: { reason: 'APPROVER_AUTHORITY_ENDED' },
    });
    expect(repo.publications).toHaveLength(0);
  });

  it('J168 AC2 a revoked platform approver is not published either', async () => {
    const { service, draft, authority } = await serviceHarness();
    const d = await draft(PLATFORM_SCOPE);
    await service.approve(ruleActor(APPROVER), PLATFORM_SCOPE, d.id, intent());
    authority.operators.delete(APPROVER);
    await expect(
      service.publish(ruleActor(PUBLISHER), PLATFORM_SCOPE, d.id, intent()),
    ).rejects.toMatchObject({
      details: { reason: 'APPROVER_AUTHORITY_ENDED' },
    });
  });

  it('AC-D only a pre-insert refusal proves no effect', async () => {
    const { draft, repo } = await serviceHarness();
    await expect(draft(SCHOOL_SCOPE, STRANGER)).rejects.toMatchObject({
      provenNoEffect: true,
    });
    jest.spyOn(repo, 'insertDraft').mockRejectedValueOnce(new Error('lost'));
    await expect(draft()).rejects.not.toHaveProperty('provenNoEffect');
  });

  it('J168 AC2 a stale base version is refused at draft and at publication', async () => {
    const { service, draft, repo } = await serviceHarness();
    const second = await draft();
    await service.approve(
      ruleActor(APPROVER),
      SCHOOL_SCOPE,
      second.id,
      intent(),
    );
    const first = await draft(SCHOOL_SCOPE, DRAFTER, { reason: 'Replacement' });
    await service.approve(
      ruleActor(APPROVER),
      SCHOOL_SCOPE,
      first.id,
      intent(),
    );
    await service.publish(
      ruleActor(PUBLISHER),
      SCHOOL_SCOPE,
      first.id,
      intent(),
    );
    await expect(
      service.publish(ruleActor(PUBLISHER), SCHOOL_SCOPE, second.id, intent()),
    ).rejects.toMatchObject(STALE);
    await expect(
      draft(SCHOOL_SCOPE, DRAFTER, { reason: 'New draft' }),
    ).rejects.toMatchObject(STALE);
    expect(repo.publications).toHaveLength(1);
    await expect(
      draft(SCHOOL_SCOPE, DRAFTER, { base_version: 1 }),
    ).resolves.toMatchObject({ base_version: 1 });
  });

  it('J168 AC2 a retried intent returns the first result and changed content is refused', async () => {
    const { service, draft, repo } = await serviceHarness();
    const draftIntent = intent();
    const d = await draft(SCHOOL_SCOPE, DRAFTER, draftIntent);
    const again = await draft(SCHOOL_SCOPE, DRAFTER, draftIntent);
    expect(again).toMatchObject({ id: d.id, replayed: true });
    await expect(
      draft(SCHOOL_SCOPE, DRAFTER, { ...draftIntent, reason: 'other' }),
    ).rejects.toMatchObject(REUSED);

    const approval = intent();
    const approve = () =>
      service.approve(ruleActor(APPROVER), SCHOOL_SCOPE, d.id, approval);
    await approve();
    await expect(approve()).resolves.toMatchObject({ replayed: true });
    await expect(
      service.approve(ruleActor(PUBLISHER), SCHOOL_SCOPE, d.id, approval),
    ).rejects.toMatchObject(REUSED);
    await expect(
      service.approve(ruleActor(PUBLISHER), SCHOOL_SCOPE, d.id, intent()),
    ).rejects.toMatchObject({ details: { reason: 'ALREADY_APPROVED' } });

    const publication = intent();
    const publish = (who = PUBLISHER) =>
      service.publish(ruleActor(who), SCHOOL_SCOPE, d.id, publication);
    await publish();
    await expect(publish()).resolves.toMatchObject({
      version_no: 1,
      replayed: true,
    });
    await expect(publish(APPROVER)).rejects.toMatchObject(REUSED);
    expect([repo.drafts.length, repo.approvals.length]).toEqual([1, 1]);
    expect(repo.publications).toHaveLength(1);
  });

  it('J168 AC2 a write lost to a concurrent writer replays it or reports the conflict', async () => {
    const { service, draft, repo } = await serviceHarness();
    const d = await draft();
    jest.spyOn(repo, 'insertDraft').mockResolvedValueOnce(null);
    await expect(
      draft(SCHOOL_SCOPE, DRAFTER, { reason: 'Concurrent' }),
    ).rejects.toMatchObject(STALE);
    jest.spyOn(repo, 'insertApproval').mockResolvedValueOnce(null);
    await expect(
      service.approve(ruleActor(APPROVER), SCHOOL_SCOPE, d.id, intent()),
    ).rejects.toMatchObject(STALE);
    await service.approve(ruleActor(APPROVER), SCHOOL_SCOPE, d.id, intent());
    jest.spyOn(repo, 'insertPublication').mockResolvedValueOnce(null);
    await expect(
      service.publish(ruleActor(PUBLISHER), SCHOOL_SCOPE, d.id, intent()),
    ).rejects.toMatchObject(STALE);

    const won = intent();
    jest.spyOn(repo, 'insertPublication').mockImplementationOnce((input) => {
      repo.publications.push({
        ...input,
        published_at: new Date(),
        effective_from: new Date(),
      });
      return Promise.resolve(null);
    });
    await expect(
      service.publish(ruleActor(PUBLISHER), SCHOOL_SCOPE, d.id, won),
    ).resolves.toMatchObject({ replayed: true, version_no: 1 });
  });

  it('J168 AC2 stores each unordered pair once and refuses a duty paired with itself', async () => {
    const { draft, repo } = await serviceHarness();
    await draft(SCHOOL_SCOPE, DRAFTER, {
      pairs: [
        { operation_a: 'b', operation_b: 'a' },
        { operation_a: 'a', operation_b: 'b' },
      ],
    });
    expect(repo.drafts[0].pairs).toEqual([
      { operation_a: 'a', operation_b: 'b' },
    ]);
    await expect(
      draft(SCHOOL_SCOPE, DRAFTER, {
        pairs: [{ operation_a: 'a', operation_b: 'a' }],
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION.FAILED' });
  });

  it('J168 AC2 an unknown draft is not found', async () => {
    const { service } = await serviceHarness();
    await expect(
      service.approve(
        ruleActor(APPROVER),
        SCHOOL_SCOPE,
        randomUUID(),
        intent(),
      ),
    ).rejects.toMatchObject({ code: 'RESOURCE.NOT_FOUND' });
  });

  it('J168 AC2 lists drafts with their approval and publication, at most 100 per page', async () => {
    const { service, draft, repo } = await serviceHarness();
    const d = await draft();
    await service.approve(ruleActor(APPROVER), SCHOOL_SCOPE, d.id, intent());
    const list = jest.spyOn(repo, 'listDrafts');
    const page = await service.list(ruleActor(APPROVER), SCHOOL_SCOPE, {
      take: 500,
    });
    expect(list).toHaveBeenCalledWith({ take: 101, cursor: undefined });
    expect(page).toMatchObject({
      current_version: 0,
      next_cursor: null,
      items: [
        { id: d.id, approval: { approved_by: APPROVER }, publication: null },
      ],
    });
    await draft(SCHOOL_SCOPE, DRAFTER, { reason: 'Another page' });
    const first = await service.list(ruleActor(DRAFTER), SCHOOL_SCOPE, {
      take: 1,
    });
    expect(first.items).toHaveLength(1);
    expect(first.next_cursor).toBe(first.items[0].id);
  });

  it('J168 AC2 a platform operator list asks only the platform authority', async () => {
    const { service, authority } = await serviceHarness();
    await service.list(ruleActor(APPROVER), PLATFORM_SCOPE, {});
    expect(authority.isNamedApprover).not.toHaveBeenCalled();
  });
});
