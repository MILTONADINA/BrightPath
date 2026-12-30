import { ALUMNI_DISPATCH_BATCH_MAX } from './alumni-consent-dispatch.helper';
import {
  APPROVER,
  T,
  activeConsent,
  expectScoped,
  newsletterRow,
  setup,
} from './alumni-dispatch-worker-fixture.spec-helper';

/**
 * FR-005 (BP-BLUEPRINT-0722-001): the durable worker re-checks subscription,
 * purpose, frequency and approved content at send time, under a job principal
 * carrying the tenant, leaf and approving actor; batches stay bounded.
 */
describe('FR-005 durable newsletter dispatch re-checks at send time', () => {
  it('sends a current, in-purpose, approved newsletter once under the approving actor', async () => {
    const { run, models, audit, deliver } = setup([newsletterRow()]);
    const summary = await run();
    expect(summary).toMatchObject({
      scopes: 1,
      batches: 1,
      sent: 1,
      dropped: 0,
      indeterminate: 0,
    });
    expect(deliver).toHaveBeenCalledTimes(1);
    expect(deliver).toHaveBeenCalledWith(T, 'd1', 'EMAIL');
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'SENDING' } }),
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: T,
        userId: APPROVER,
        resourceType: 'alumni.dispatch.sent',
        resourceId: 'd1',
      }),
      expect.anything(),
    );
    expectScoped(models.alumni_newsletter_dispatches.findMany);
    expectScoped(models.alumni_newsletter_dispatches.updateMany);
    expectScoped(models.alumni_newsletters.findMany);
    expectScoped(models.alumni_dispatch_scope_leases.updateMany);
    for (const [arg] of models.alumni_newsletter_dispatches.findMany.mock
      .calls as Array<[{ take?: number }]>) {
      expect(arg.take).toBeLessThanOrEqual(ALUMNI_DISPATCH_BATCH_MAX);
    }
    expect(models.alumni_newsletter_dispatches.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'QUEUED' },
        by: ['tenant_id', 'organization_id'],
      }),
    );
  });

  it('drops a message over the consented frequency without a provider call', async () => {
    const { run, models, deliver } = setup([newsletterRow()]);
    models.alumni_purpose_consents.findFirst.mockResolvedValue(
      activeConsent({ max_per_period: 1 }),
    );
    models.alumni_newsletter_dispatches.count.mockResolvedValue(1);
    const summary = await run();
    expect(summary).toMatchObject({ dropped: 1, sent: 0 });
    expect(deliver).not.toHaveBeenCalled();
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'DROPPED',
          dropped_reason: 'frequency_cap',
        }),
      }),
    );
  });

  it('drops a newsletter whose content is no longer approved', async () => {
    const { run, models, deliver } = setup([newsletterRow()]);
    models.alumni_newsletters.findFirst.mockResolvedValue({ status: 'DRAFT' });
    const summary = await run();
    expect(summary).toMatchObject({ dropped: 1, sent: 0 });
    expect(deliver).not.toHaveBeenCalled();
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          dropped_reason: 'content_not_approved',
        }),
      }),
    );
  });

  it('a duplicate trigger holding no lease reads and sends nothing', async () => {
    const { run, models, deliver } = setup([newsletterRow()]);
    models.alumni_dispatch_scope_leases.updateMany.mockResolvedValue({
      count: 0,
    });
    const summary = await run();
    expect(summary).toMatchObject({ lease_busy: 1, batches: 0, sent: 0 });
    expect(models.alumni_newsletter_dispatches.findMany).not.toHaveBeenCalled();
    expect(deliver).not.toHaveBeenCalled();
  });

  it('admits only the leading run of one approver into a batch', async () => {
    const other = '00000000-0000-4000-8000-0000000000b9';
    const rows = [
      newsletterRow({ id: 'd1' }),
      newsletterRow({
        id: 'd2',
        newsletter_id: null,
        purpose: 'EMERGENCY',
        urgent: true,
        emergency_authorized_by: other,
      }),
    ];
    const { run, models } = setup(rows);
    await run();
    const batchRead = models.alumni_newsletter_dispatches.findMany.mock
      .calls[1][0] as { take: number };
    expect(batchRead.take).toBe(1);
  });
});
