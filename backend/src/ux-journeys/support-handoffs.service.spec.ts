import {
  CREATE_BODY,
  HANDOFF,
  ORG_A,
  ORG_A2,
  STAFF,
  TENANT_A,
  handoffService,
} from './testing/ux-journeys.fixtures';

const actor = { tenantId: TENANT_A, userId: STAFF };

describe('SupportHandoffsService', () => {
  it('BP-MANUAL-SUPPORT-HANDOFF-001 FR-013 creates a handoff citing tenant, leaf, verified actor and minimum data, with event and audit in one transaction', async () => {
    const { service, rows, events, audits, prisma } = handoffService(ORG_A);
    const created = await service.create(actor, CREATE_BODY);
    expect(created).toMatchObject({
      organization_id: ORG_A,
      opened_by: STAFF,
      state: 'OPEN',
      version: 1,
      minimum_data_ref: CREATE_BODY.minimum_data_ref,
    });
    expect(rows[0].tenant_id).toBe(TENANT_A);
    expect(events).toEqual([
      expect.objectContaining({
        from_state: null,
        to_state: 'OPEN',
        tenant_id: TENANT_A,
      }),
    ]);
    expect(audits).toEqual([
      expect.objectContaining({
        action: 'support.handoff.created',
        status: 'success',
      }),
    ]);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('BP-MANUAL-SUPPORT-HANDOFF-001 FR-013 replays the same intent without a second effect and refuses a different body', async () => {
    const { service, rows } = handoffService(ORG_A);
    await service.create(actor, CREATE_BODY);
    await expect(service.create(actor, CREATE_BODY)).resolves.toMatchObject({
      id: HANDOFF,
    });
    expect(rows).toHaveLength(1);
    await expect(
      service.create(actor, { ...CREATE_BODY, subject_ref: 'other-ref' }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('BP-MANUAL-SUPPORT-HANDOFF-001 FR-013 refuses an unverified actor and audits without echoing identifiers', async () => {
    const { service, rows, audits } = handoffService(null);
    await expect(service.create(actor, CREATE_BODY)).rejects.toMatchObject({
      status: 403,
    });
    expect(rows).toHaveLength(0);
    expect(audits).toEqual([
      expect.objectContaining({
        action: 'support.handoff.refused',
        resource_id: null,
        changes: { operation: 'create', reason: 'actor_not_verified' },
      }),
    ]);
    expect(JSON.stringify(audits)).not.toContain(CREATE_BODY.subject_ref);
  });

  it('BP-MANUAL-SUPPORT-HANDOFF-001 FR-013 answers a sibling-leaf or other-tenant request with a non-disclosing 404', async () => {
    const sibling = handoffService(ORG_A2);
    await expect(
      sibling.service.create(actor, CREATE_BODY),
    ).rejects.toMatchObject({
      status: 404,
    });
    const otherTenant = handoffService(ORG_A);
    await expect(
      otherTenant.service.create(
        { tenantId: '99999999-9999-4999-8999-999999999999', userId: STAFF },
        CREATE_BODY,
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(otherTenant.rows).toHaveLength(0);
  });

  it('BP-MANUAL-SUPPORT-HANDOFF-001 FR-013 reconciles exactly once with compare-and-set on version', async () => {
    const { service, events, audits } = handoffService(ORG_A);
    await service.create(actor, CREATE_BODY);
    const done = await service.reconcile(actor, HANDOFF, {
      expected_version: 1,
      reconciliation_ref: 'ledger-entry-ref-1',
    });
    expect(done).toMatchObject({
      state: 'RECONCILED',
      version: 2,
      unreconciled_age_seconds: 0,
    });
    await expect(
      service.reconcile(actor, HANDOFF, {
        expected_version: 2,
        reconciliation_ref: 'ledger-entry-ref-1',
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(events.filter((e) => e.to_state === 'RECONCILED')).toHaveLength(1);
    expect(
      audits.filter((a) => a.action === 'support.handoff.reconciled'),
    ).toHaveLength(1);
  });

  it('BP-MANUAL-SUPPORT-HANDOFF-001 FR-013 refuses a stale version and a handoff outside the granted leaf', async () => {
    const { service } = handoffService(ORG_A);
    await service.create(actor, CREATE_BODY);
    await expect(
      service.reconcile(actor, HANDOFF, {
        expected_version: 7,
        reconciliation_ref: 'r-1',
      }),
    ).rejects.toMatchObject({ status: 409 });
    const sibling = handoffService(ORG_A2);
    await expect(
      sibling.service.reconcile(actor, HANDOFF, {
        expected_version: 1,
        reconciliation_ref: 'r-1',
      }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('US-41.7 lists only the granted leaf, bounded and with completeness metadata', async () => {
    const { service } = handoffService(ORG_A);
    await service.create(actor, CREATE_BODY);
    const page = await service.list(actor, {
      organization_id: ORG_A,
      limit: 100,
    });
    expect(page.data).toHaveLength(1);
    expect(page.meta).toEqual({
      limit: 100,
      has_more: false,
      next_cursor: null,
      complete: true,
    });
    await expect(
      service.list(actor, { organization_id: ORG_A2 }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
