// INV-VERIFY-024-TOPOLOGY: Verifies the alumni communications controller route table registers no dispatch route.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PATH_METADATA } from '@nestjs/common/constants';
import { AlumniDispatchWorker } from './alumni-dispatch-worker.helper';
import { AlumniCommunicationsController } from './alumni-communications.controller';
import {
  APPROVER,
  activeConsent,
  newsletterRow,
  setup,
} from './alumni-dispatch-worker-fixture.spec-helper';

/**
 * US-47.4 (AC BP-BLUEPRINT-0723-AC-001) Reminder opt-in cannot be reused for
 * fundraising or urgency: the durable worker never sends a fundraising SMS
 * under a reminder opt-in, never makes a paid-channel call without cost
 * approval, keeps urgency behind emergency authority, and is not routable.
 */
describe('US-47.4 reminders, emergency notices and fundraising stay separate', () => {
  it('Scenario: a fundraising SMS queued under a reminder opt-in makes no provider or paid-channel call', async () => {
    // Fundraising rows carry no recorded approving actor, so the worker cannot
    // build a job principal and does not run them (deny by default).
    const fundraising = newsletterRow({
      newsletter_id: null,
      purpose: 'FUNDRAISING',
      channel: 'SMS',
    });
    const { run, models, deliver, providerApproved } = setup([fundraising]);
    models.alumni_purpose_consents.findFirst.mockResolvedValue(
      activeConsent({ purpose: 'EVENT_REMINDER', channel: 'SMS' }),
    );
    const summary = await run();
    expect(summary).toMatchObject({ unattributable: 1, batches: 0, sent: 0 });
    expect(deliver).not.toHaveBeenCalled();
    expect(providerApproved).not.toHaveBeenCalled();
    expect(
      models.alumni_newsletter_dispatches.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('an attributable emergency SMS under a reminder-only consent is dropped for purpose, not sent', async () => {
    const row = newsletterRow({
      newsletter_id: null,
      purpose: 'EMERGENCY',
      channel: 'SMS',
      urgent: true,
      emergency_authorized_by: APPROVER,
    });
    const { run, models, deliver } = setup([row]);
    models.alumni_purpose_consents.findFirst.mockResolvedValue(
      activeConsent({ purpose: 'EVENT_REMINDER', channel: 'SMS' }),
    );
    models.alumni_governed_policy_receipts.findFirst.mockResolvedValue({
      operation: 'COST_APPROVE',
      target_id: 'cost-1',
    });
    models.alumni_cost_owner_approvals.findFirst.mockResolvedValue({
      id: 'cost-1',
    });
    const summary = await run();
    expect(summary).toMatchObject({ dropped: 1, sent: 0 });
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ dropped_reason: 'purpose_mismatch' }),
      }),
    );
    expect(deliver).not.toHaveBeenCalled();
  });

  it('an emergency row with no recorded emergency authority is never run', async () => {
    const row = newsletterRow({
      newsletter_id: null,
      purpose: 'EMERGENCY',
      channel: 'SMS',
      urgent: true,
    });
    const { run, deliver } = setup([row]);
    const summary = await run();
    expect(summary).toMatchObject({ unattributable: 1, sent: 0 });
    expect(deliver).not.toHaveBeenCalled();
  });

  it('quiet hours stay a distinct check for non-emergency purposes', async () => {
    const { run, models, deliver } = setup([newsletterRow()]);
    models.alumni_governed_policy_receipts.findFirst.mockResolvedValue(null);
    const summary = await run();
    expect(summary).toMatchObject({ dropped: 1, sent: 0 });
    expect(models.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          dropped_reason: 'quiet_hours_not_configured',
        }),
      }),
    );
    expect(deliver).not.toHaveBeenCalled();
  });

  it('route probe: the worker is not a controller and no dispatch route exists', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, AlumniDispatchWorker),
    ).toBeUndefined();
    const controller = readFileSync(
      join(__dirname, 'alumni-communications.controller.ts'),
      'utf8',
    );
    expect(controller).not.toMatch(
      /@(Post|Put|Patch|Get|Delete)\(['"][^'"]*dispatch/,
    );
    const openapi = readFileSync(
      join(__dirname, '..', '..', 'openapi.json'),
      'utf8',
    );
    expect(openapi).not.toContain('/alumni/communications/dispatch');
  });

  it('route probe: the registered controller route table has routes and none of them dispatches', () => {
    const proto: object = AlumniCommunicationsController.prototype;
    const handlers = Object.getOwnPropertyNames(proto)
      .filter((name) => name !== 'constructor')
      .map(
        (name): unknown => Object.getOwnPropertyDescriptor(proto, name)?.value,
      )
      .filter((value): value is object => typeof value === 'function');
    const routes = handlers
      .map(
        (handler) =>
          Reflect.getMetadata(PATH_METADATA, handler) as string | undefined,
      )
      .filter((route): route is string => typeof route === 'string');
    expect(routes.length).toBeGreaterThan(0);
    expect(routes.length).toBe(handlers.length);
    expect(routes.filter((route) => /dispatch/i.test(route))).toEqual([]);
    expect(
      Reflect.getMetadata(PATH_METADATA, AlumniCommunicationsController),
    ).not.toMatch(
      /dispatch/i, // the controller-level route prefix registers no dispatch path either
    );
  });
});
