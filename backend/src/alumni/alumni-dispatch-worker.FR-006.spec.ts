import {
  APPROVER,
  T,
  activeConsent,
  newsletterRow,
  setup,
} from './alumni-dispatch-worker-fixture.spec-helper';

/**
 * FR-006 (BP-BLUEPRINT-0722-001): a purpose or recipient permission withdrawn
 * before the queued dispatch denies the stale message at send time, with an
 * audit, and leaves independently authorized event and alumni history alone.
 */
describe('FR-006 withdrawal before queued dispatch denies the stale message', () => {
  it('drops the queued newsletter as consent_withdrawn with an audit by the approving actor', async () => {
    const { run, models, audit, deliver } = setup([newsletterRow()]);
    models.alumni_purpose_consents.findFirst.mockResolvedValue(
      activeConsent({ withdrawn_at: new Date('2026-11-10T11:00:00Z') }),
    );
    const summary = await run();
    expect(summary).toMatchObject({ dropped: 1, sent: 0, indeterminate: 0 });
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'd1', status: 'QUEUED' }),
        data: expect.objectContaining({
          status: 'DROPPED',
          dropped_reason: 'consent_withdrawn',
        }),
      }),
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: T,
        userId: APPROVER,
        resourceType: 'alumni.dispatch.dropped',
        resourceId: 'd1',
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
    expect(deliver).not.toHaveBeenCalled();
  });

  it('drops a row whose recipient consent no longer exists (recipient permission withdrawn)', async () => {
    const { run, models, deliver } = setup([newsletterRow()]);
    models.alumni_purpose_consents.findFirst.mockResolvedValue(null);
    const summary = await run();
    expect(summary).toMatchObject({ dropped: 1, sent: 0 });
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ dropped_reason: 'consent_missing' }),
      }),
    );
    expect(deliver).not.toHaveBeenCalled();
  });

  it('never writes event registration, alumni or consent history while dropping', async () => {
    const { run, models } = setup([newsletterRow()]);
    models.alumni_purpose_consents.findFirst.mockResolvedValue(
      activeConsent({ withdrawn_at: new Date('2026-11-10T11:00:00Z') }),
    );
    await run();
    expect(models.alumni_event_registrations.updateMany).not.toHaveBeenCalled();
    expect(models.alumni_event_registrations.createMany).not.toHaveBeenCalled();
    expect(models.alumni.updateMany).not.toHaveBeenCalled();
    expect(models.alumni_purpose_consents.updateMany).not.toHaveBeenCalled();
  });

  it('a row already decided by another holder is skipped, not re-audited', async () => {
    const { run, models, audit } = setup([newsletterRow()]);
    models.alumni_purpose_consents.findFirst.mockResolvedValue(
      activeConsent({ withdrawn_at: new Date('2026-11-10T11:00:00Z') }),
    );
    models.alumni_newsletter_dispatches.updateMany.mockResolvedValue({
      count: 0,
    });
    const summary = await run();
    expect(summary).toMatchObject({ dropped: 0, skipped: 1 });
    expect(audit.logAwait).not.toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'alumni.dispatch.dropped' }),
      expect.anything(),
    );
  });
});
