import { boundedDispatchPorts } from './alumni-dispatch-worker-claim.helper';
import { UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS } from './alumni-jobs-community.ports';
import {
  APPROVER,
  T,
  activeConsent,
  newsletterRow,
  setup,
} from './alumni-dispatch-worker-fixture.spec-helper';

/**
 * FR-007 (BP-BLUEPRINT-0723-001): reminder, emergency and fundraising messages
 * keep separate consent, provider, quiet-hours and cost-owner checks; ordinary
 * outreach cannot be urgent; emergency authority is distinct. Provider calls go
 * only through deny-by-default ports and a timeout is INDETERMINATE, never SENT.
 */
const emergencyRow = (overrides: Record<string, unknown> = {}) =>
  newsletterRow({
    newsletter_id: null,
    purpose: 'EMERGENCY',
    channel: 'SMS',
    urgent: true,
    emergency_authorized_by: APPROVER,
    ...overrides,
  });

describe('FR-007 separate approvals and bounded provider calls', () => {
  it('an emergency SMS without a current cost-owner approval is dropped and no paid call is made', async () => {
    const { run, models, deliver } = setup([emergencyRow()]);
    models.alumni_purpose_consents.findFirst.mockResolvedValue(
      activeConsent({
        purpose: 'EMERGENCY',
        channel: 'SMS',
        max_per_period: 5,
      }),
    );
    models.alumni_cost_owner_approvals.findFirst.mockResolvedValue(null);
    const summary = await run();
    expect(summary).toMatchObject({ dropped: 1, sent: 0 });
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          dropped_reason: 'cost_approval_missing',
        }),
      }),
    );
    expect(deliver).not.toHaveBeenCalled();
  });

  it('an ordinary newsletter marked urgent is refused at send time', async () => {
    const { run, models, deliver } = setup([newsletterRow({ urgent: true })]);
    const summary = await run();
    expect(summary).toMatchObject({ dropped: 1, sent: 0 });
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          dropped_reason: 'urgent_without_emergency',
        }),
      }),
    );
    expect(deliver).not.toHaveBeenCalled();
  });

  it('a provider that throws leaves the dispatch INDETERMINATE, never SENT', async () => {
    const { run, models, audit } = setup([newsletterRow()], {
      deliver: async () => {
        throw new Error('provider timeout');
      },
    });
    const summary = await run();
    expect(summary).toMatchObject({ sent: 0, indeterminate: 1, failed: 0 });
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'd1', status: 'SENDING' }),
        data: expect.objectContaining({ status: 'INDETERMINATE' }),
      }),
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: T,
        resourceType: 'alumni.dispatch.indeterminate',
      }),
      expect.anything(),
    );
    expect(
      models.alumni_newsletter_dispatches.updateMany,
    ).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'SENT' }),
      }),
    );
  });

  it('a provider answer slower than the bound is INDETERMINATE and a late SENT is ignored', async () => {
    jest.useFakeTimers();
    try {
      let resolveLate: (v: 'SENT') => void = () => undefined;
      const slow = {
        ...UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
        deliver: () =>
          new Promise<'SENT'>((resolve) => (resolveLate = resolve)),
      };
      const answer = boundedDispatchPorts(slow, 50).deliver(T, 'd1', 'EMAIL');
      jest.advanceTimersByTime(60);
      await expect(answer).resolves.toBe('INDETERMINATE');
      resolveLate('SENT');
    } finally {
      jest.useRealTimers();
    }
  });

  it('unconfigured ports refuse: no provider approval, delivery never SENT', async () => {
    const bounded = boundedDispatchPorts(
      UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
    );
    await expect(bounded.providerApproved(T, 'SMS')).resolves.toBe(false);
    await expect(bounded.deliver(T, 'd1', 'SMS')).resolves.toBe(
      'INDETERMINATE',
    );
    const erroring = boundedDispatchPorts({
      ...UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
      providerApproved: async () => {
        throw new Error('adapter down');
      },
    });
    await expect(erroring.providerApproved(T, 'EMAIL')).resolves.toBe(false);
  });

  it('with the UNCONFIGURED provider answer every queued row is dropped as provider_not_approved', async () => {
    const { run, models, deliver } = setup([newsletterRow()], {
      providerApproved: async () => false,
    });
    const summary = await run();
    expect(summary).toMatchObject({ dropped: 1, sent: 0 });
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          dropped_reason: 'provider_not_approved',
        }),
      }),
    );
    expect(deliver).not.toHaveBeenCalled();
  });
});
