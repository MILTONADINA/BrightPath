import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DomainException } from '../common/errors/domain.exception';
import { AdmissionsLeadSubmitDto } from '../admissions/dto/admissions-lead-submit.dto';
import {
  LEAD_POLICY,
  LEAD_PURPOSE,
  LEAD_SCHOOL,
  LEAD_TENANT,
  leadHarness,
} from '../admissions/testing/admissions-lead.spec-helper';
import {
  NoProductAnalyticsApproval,
  NoProductAnalyticsSink,
  ProductAnalyticsApproval,
  ProductAnalyticsApprovalSource,
  ProductAnalyticsGate,
  ProductAnalyticsSubject,
} from './product-analytics-gate';

// US-04.9 (features/feature-04-admissions.md), implemented by FR-016. The real
// ProductAnalyticsGate runs with recording sinks, and is wired into the real
// public lead-intake service through the shared lead harness. Optional analytics
// emit nothing while disabled, withdrawn, minor, sensitive or down, and never
// change a lead or admission outcome.

const EVENT = 'admissions.lead_received';
const ADMISSIONS_DIR = join(__dirname, '..', 'admissions');

function approval(
  over: Partial<ProductAnalyticsApproval> = {},
): ProductAnalyticsApproval {
  const ref = 'ref-us049';
  return {
    version: 'inventory-us049',
    killSwitchEngaged: false,
    events: [
      {
        id: EVENT,
        purpose: 'Count accepted leads',
        lawfulBasisRef: ref,
        withdrawalRef: ref,
        minorSensitiveAssessmentRef: ref,
        pseudonymizationRef: ref,
        providerTransferRef: ref,
        samplingRef: ref,
        retentionRef: ref,
      },
    ],
    ...over,
  };
}

function source(
  current: ProductAnalyticsApproval | null,
): ProductAnalyticsApprovalSource {
  return { current: () => Promise.resolve(current) };
}

function recordingSink(fails = false) {
  return {
    record: jest
      .fn()
      .mockImplementation(() =>
        fails
          ? Promise.reject(new Error('provider down'))
          : Promise.resolve(undefined),
      ),
  };
}

function submission(over: Partial<AdmissionsLeadSubmitDto> = {}) {
  return Object.assign(new AdmissionsLeadSubmitDto(), {
    purpose: LEAD_PURPOSE,
    channel: 'EMAIL',
    contact_name: 'Amina Visitor',
    contact_value: 'amina@example.test',
    notice_version: 'notice-1',
    declares_adult_submitter: true,
    ...over,
  });
}

async function intakeWith(gate: ProductAnalyticsGate) {
  return leadHarness({ analyticsGate: gate });
}

describe('BPA-ADMISSIONS US-04.9 optional product analytics disabled and non-blocking', () => {
  it('BP-ANALYTICS-EVENT-AC-001: Product analytics control: disabled or withdrawn analytics emits nothing and never changes an outcome', async () => {
    // Disabled by default: the bound defaults hold no approval and no provider.
    const disabled = new ProductAnalyticsGate(
      new NoProductAnalyticsApproval(),
      new NoProductAnalyticsSink(),
    );
    await expect(disabled.emit(EVENT)).resolves.toBe(false);

    // Withdrawn, minor and sensitive subjects emit nothing even when approved.
    const sink = recordingSink();
    const approved = new ProductAnalyticsGate(source(approval()), sink);
    const subjects: ProductAnalyticsSubject[] = [
      { withdrawn: true },
      { minor: true },
      { sensitive: true },
      { withdrawn: true, minor: true, sensitive: true },
    ];
    for (const subject of subjects) {
      await expect(approved.emit(EVENT, subject)).resolves.toBe(false);
    }
    // A kill switch (the deletion/withdrawal-at-scale control) emits nothing.
    const killed = new ProductAnalyticsGate(
      source(approval({ killSwitchEngaged: true })),
      sink,
    );
    await expect(killed.emit(EVENT)).resolves.toBe(false);
    expect(sink.record).not.toHaveBeenCalled();

    // Provider outage: emit swallows the failure, hands the envelope over once
    // and never queues a retry (no offline replay of analytics).
    const down = recordingSink(true);
    const outage = new ProductAnalyticsGate(source(approval()), down);
    await expect(outage.emit(EVENT)).resolves.toBe(false);
    expect(down.record).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(down.record).toHaveBeenCalledTimes(1);
    // What reaches a sink carries no identifier: event id and version only.
    expect(down.record.mock.calls[0][0]).toEqual({
      eventId: EVENT,
      approvalVersion: 'inventory-us049',
    });

    // The user outcome is identical with analytics disabled and with the
    // provider down: the lead is accepted and stored once either way.
    const off = await intakeWith(disabled);
    const broken = await intakeWith(outage);
    await expect(off.intake.submit(submission())).resolves.toEqual({
      accepted: true,
    });
    await expect(broken.intake.submit(submission())).resolves.toEqual({
      accepted: true,
    });
    expect(off.tables.admission_leads).toHaveLength(1);
    expect(broken.tables.admission_leads).toHaveLength(1);
    expect(off.outbox.all()).toHaveLength(1);
    expect(broken.outbox.all()).toHaveLength(1);

    // A minor submitter is refused generically and no event is emitted.
    const minorSink = recordingSink();
    const minor = await intakeWith(
      new ProductAnalyticsGate(source(approval()), minorSink),
    );
    await expect(
      minor.intake.submit(submission({ declares_adult_submitter: false })),
    ).rejects.toBeInstanceOf(DomainException);
    expect(minorSink.record).not.toHaveBeenCalled();
    expect(minor.tables.admission_leads).toHaveLength(0);

    // No admission decision, review, offer or capacity path depends on analytics:
    // only lead intake (and the module that wires it) imports the gate, and
    // intake emits after its commit.
    const dependants = readdirSync(ADMISSIONS_DIR)
      .filter((name) => name.endsWith('.ts') && !name.endsWith('.spec.ts'))
      .filter((name) =>
        readFileSync(join(ADMISSIONS_DIR, name), 'utf8').includes(
          'product-analytics-gate',
        ),
      )
      .sort();
    expect(dependants).toEqual([
      'admissions-lead-intake.service.ts',
      'admissions-lead.module.ts',
    ]);
  });

  // OPEN (unproven, tracked in workers/open-questions/backend-it-todo-2026-11-18.md): BP-ANALYTICS-EVENT-AC-001: GAP deletion of a subject removes previously emitted analytics (no provider-side deletion contract exists; analytics stay disabled)

  it('BP-BLUEPRINT-0191-R03-AC-001: Product analytics control: Lead capture has existing separate candidates without implied analytics', async () => {
    // No approval: the lead is accepted under the published policy version only,
    // and no optional event is emitted.
    const silent = recordingSink();
    const off = await intakeWith(
      new ProductAnalyticsGate(source(null), silent),
    );
    await expect(off.intake.submit(submission())).resolves.toEqual({
      accepted: true,
    });
    expect(silent.record).not.toHaveBeenCalled();
    expect(off.tables.admission_leads[0]).toMatchObject({
      tenant_id: LEAD_TENANT,
      organization_id: LEAD_SCHOOL,
      policy_id: LEAD_POLICY,
      policy_version: 1,
      purpose: LEAD_PURPOSE,
      lead_state: 'PENDING_FOLLOW_UP',
    });
    // Minimum data: no applicant, guardian, student or account field is kept.
    for (const key of [
      'date_of_birth',
      'student_name',
      'guardian_id',
      'account_id',
      'application_id',
    ]) {
      expect(off.tables.admission_leads[0]).not.toHaveProperty(key);
    }
    expect(off.tables.admission_applications).toHaveLength(0);

    // Without a published policy (no approved purpose/basis) nothing is accepted.
    const noPolicy = await leadHarness({
      policies: [],
      analyticsGate: new ProductAnalyticsGate(source(approval()), silent),
    });
    await expect(noPolicy.intake.submit(submission())).rejects.toBeInstanceOf(
      DomainException,
    );
    expect(noPolicy.tables.admission_leads).toHaveLength(0);
    expect(silent.record).not.toHaveBeenCalled();

    // Provider failure retains the lead, and the outbox fact carries no contact.
    const down = recordingSink(true);
    const outage = await intakeWith(
      new ProductAnalyticsGate(source(approval()), down),
    );
    await expect(outage.intake.submit(submission())).resolves.toEqual({
      accepted: true,
    });
    expect(down.record).toHaveBeenCalledTimes(1);
    expect(outage.tables.admission_leads).toHaveLength(1);
    expect(JSON.stringify(outage.outbox.all())).not.toContain(
      'amina@example.test',
    );

    // Only a separately admitted event is emitted, and only its inventoried id.
    const admitted = recordingSink();
    const on = await intakeWith(
      new ProductAnalyticsGate(source(approval()), admitted),
    );
    await on.intake.submit(submission());
    expect(admitted.record).toHaveBeenCalledTimes(1);
    expect(admitted.record).toHaveBeenCalledWith({
      eventId: EVENT,
      approvalVersion: 'inventory-us049',
    });
    // A crash or replay event is never inventoried, so it is never emitted.
    const gate = new ProductAnalyticsGate(source(approval()), admitted);
    await expect(gate.emit('admissions.crash_report')).resolves.toBe(false);
    await expect(gate.emit('admissions.session_replay')).resolves.toBe(false);
    expect(admitted.record).toHaveBeenCalledTimes(1);
  });
});
