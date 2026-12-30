import {
  activeConsent,
  newsletterRow,
  setup,
} from './alumni-dispatch-worker-fixture.spec-helper';

/**
 * US-47.3 (AC BP-BLUEPRINT-0722-AC-001) Newsletter dispatch rejects stale or
 * out-of-purpose messages: given a monthly-capped NEWSLETTER subscription,
 * general membership and event history, the durable worker sends only the
 * consented, approved message, denies the stale queued one at send time and
 * preserves event and alumni history.
 */
describe('US-47.3 newsletters respect purpose and frequency', () => {
  it('Scenario: queue a newsletter, withdraw consent, dispatch rejects the stale message; history untouched', async () => {
    const { run, models, deliver } = setup([newsletterRow()]);
    models.alumni_purpose_consents.findFirst.mockResolvedValue(
      activeConsent({
        max_per_period: 1,
        period: 'MONTH',
        withdrawn_at: new Date('2026-11-10T10:00:00Z'),
      }),
    );
    const summary = await run();
    expect(summary).toMatchObject({ sent: 0, dropped: 1 });
    expect(deliver).not.toHaveBeenCalled();
    expect(models.alumni_event_registrations.updateMany).not.toHaveBeenCalled();
    expect(models.alumni.updateMany).not.toHaveBeenCalled();
  });

  it('general alumni membership alone (no purpose consent on the row) never sends', async () => {
    const { run, models, deliver } = setup([
      newsletterRow({ consent_id: null }),
    ]);
    const summary = await run();
    expect(summary).toMatchObject({ sent: 0, dropped: 1 });
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ dropped_reason: 'consent_missing' }),
      }),
    );
    expect(deliver).not.toHaveBeenCalled();
  });

  it('a consent for another purpose cannot carry the newsletter', async () => {
    const { run, models, deliver } = setup([newsletterRow()]);
    models.alumni_purpose_consents.findFirst.mockResolvedValue(
      activeConsent({ purpose: 'EVENT_REMINDER' }),
    );
    const summary = await run();
    expect(summary).toMatchObject({ sent: 0, dropped: 1 });
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ dropped_reason: 'purpose_mismatch' }),
      }),
    );
    expect(deliver).not.toHaveBeenCalled();
  });

  it('at the consented frequency the approved newsletter is sent once', async () => {
    const { run, models, deliver } = setup([newsletterRow()]);
    models.alumni_newsletter_dispatches.count.mockResolvedValue(0);
    const summary = await run();
    expect(summary).toMatchObject({ sent: 1, dropped: 0 });
    expect(deliver).toHaveBeenCalledTimes(1);
  });

  it('with alumni.comms.enabled off the scope is not touched at all (off means absent)', async () => {
    const { run, models, deliver } = setup([newsletterRow()], {
      flagEnabled: async () => false,
    });
    const summary = await run();
    expect(summary).toMatchObject({
      scopes: 1,
      disabled: 1,
      batches: 0,
      sent: 0,
    });
    expect(
      models.alumni_dispatch_scope_leases.createMany,
    ).not.toHaveBeenCalled();
    expect(models.alumni_newsletter_dispatches.findMany).not.toHaveBeenCalled();
    expect(
      models.alumni_newsletter_dispatches.updateMany,
    ).not.toHaveBeenCalled();
    expect(deliver).not.toHaveBeenCalled();
  });
});
