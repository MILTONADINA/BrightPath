/**
 * Feature 83 FR-008 / FR-017, US-83.5 / US-83.10: dependent jobs and provider
 * dispatch stop at the effective privacy boundary.
 *
 * US-83.10 independent test: apply a restriction and run a dependent job; it
 * halts at the boundary, exceptions are named, lifting restores processing.
 * US-83.5 independent test: grant for one purpose, then change purpose,
 * authority or withdraw before queued processing; only the original valid
 * scope runs and lawful exceptions stay explicit.
 */
import {
  DependentConsentDeclaration,
  DependentProcessingGate,
  evaluateRestrictions,
  parseRestrictionExceptions,
} from './dependent-processing-gate.helper';
import type { ConsentPurposeEntry } from '../consents/consent-purpose-registry';
import type { ConsentQueuedRecheckService } from '../consents/consent-queued-recheck.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { QueuedVerdict } from './consent-scope.helper';
import type { RestrictionView } from './rights-fulfilment.helper';
import { gateSmsRecipient } from '../communication/sms/sms-privacy-gate.helper';
import { SmsSenderService } from '../communication/sms/sms-sender.service';
import { SmsProviderGate } from '../communication/sms/sms-provider-decision-gate.helper';
import { CommunicationProviderAdmissionService } from '../communication/communication-provider-admission.service';
import type { EntitlementsService } from '../entitlements/entitlements.service';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.AFRICASTALKING_SENDER_ID = 'School';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SUBJECT = '33333333-3333-4333-8333-333333333333';
const OTHER = '44444444-4444-4444-8444-444444444444';
const T0 = new Date('2026-11-01T08:00:00Z');
const BEFORE = new Date('2026-10-31T08:00:00Z');
const LIFT = new Date('2026-11-05T08:00:00Z');
const AFTER_LIFT = new Date('2026-11-06T08:00:00Z');

const PROCESSING = {
  operation: 'notifications.fee_reminder.sms',
  purpose: 'fee_reminders',
  dataClasses: ['contact.phone'],
};

type Row = {
  id: string;
  purpose: string;
  data_classes: string[];
  effective_from: Date;
  lifted_at: Date | null;
  exceptions: unknown;
  subject_ref?: string;
};

function row(over: Partial<Row> = {}): Row {
  return {
    id: 'r-1',
    purpose: 'fee_reminders',
    data_classes: ['contact.phone'],
    effective_from: T0,
    lifted_at: null,
    exceptions: [],
    subject_ref: SUBJECT,
    ...over,
  };
}

/** A fake ledger that applies the same interval/subject filter as the query. */
function prismaWith(rows: Row[] | Error) {
  const findMany = jest.fn(
    (args: {
      where: { subject_ref: string; effective_from: { lte: Date } };
    }) => {
      if (rows instanceof Error) return Promise.reject(rows);
      const at = args.where.effective_from.lte;
      return Promise.resolve(
        rows.filter(
          (r) =>
            r.subject_ref === args.where.subject_ref &&
            r.effective_from.getTime() <= at.getTime() &&
            (r.lifted_at === null || r.lifted_at.getTime() > at.getTime()),
        ),
      );
    },
  );
  return {
    prisma: {
      processing_restrictions: { findMany },
    } as unknown as PrismaService,
    findMany,
  };
}

function recheckWith(verdict: QueuedVerdict | Error) {
  const recheck = jest.fn(() =>
    verdict instanceof Error
      ? Promise.reject(verdict)
      : Promise.resolve(verdict),
  );
  return {
    service: { recheck } as unknown as ConsentQueuedRecheckService,
    recheck,
  };
}

const ENTRY: ConsentPurposeEntry = {
  operation: 'notifications.fee_reminder.sms',
  purpose: 'fee_reminders',
  fields: ['contact.phone'],
  audience: 'guardian',
  noticeVersion: 'v1',
};

const CONSENT: DependentConsentDeclaration = {
  operation: 'notifications.fee_reminder.sms',
  subjectKind: 'USER',
  subjectRef: SUBJECT,
  purpose: 'fee_reminders',
  fields: ['contact.phone'],
  audience: 'guardian',
  noticeVersionAtEnqueue: 'v1',
  grantorRefAtEnqueue: SUBJECT,
  lawfulExceptionRef: null,
};

function gate(
  rows: Row[] | Error,
  verdict: QueuedVerdict | Error = { run: true, basis: 'CONSENT' },
  registry: readonly ConsentPurposeEntry[] = [ENTRY],
) {
  const p = prismaWith(rows);
  const c = recheckWith(verdict);
  return {
    gate: new DependentProcessingGate(p.prisma, c.service, registry),
    ...p,
    ...c,
  };
}

const item = (
  over: Partial<{
    processing: typeof PROCESSING | null;
    consent: DependentConsentDeclaration | null;
    organizationId: string | null;
  }> = {},
) => ({
  tenantId: TENANT,
  channel: 'sms' as const,
  subject: {
    subjectRef: SUBJECT,
    organizationId: SCHOOL,
    processing: PROCESSING,
    consent: null,
    ...over,
  },
});

describe('FR-017 / US-83.10 a restriction stops dependent dispatch at the effective boundary', () => {
  it('admits before the effective boundary, halts after it, restores after the lift', async () => {
    const g = gate([row({ lifted_at: LIFT })]);
    expect((await g.gate.check(item(), BEFORE)).run).toBe(true);
    expect(await g.gate.check(item(), T0)).toEqual({
      run: false,
      code: 'PRIVACY.RESTRICTION.ACTIVE',
      exceptions: [],
    });
    expect(await g.gate.check(item(), AFTER_LIFT)).toEqual({
      run: true,
      code: 'PRIVACY.DISPATCH.ADMITTED',
      exceptions: [],
    });
  });

  it('a lift restores only the lifted purpose; another restriction still applies', async () => {
    const g = gate([
      row({ id: 'r-1', lifted_at: LIFT }),
      row({
        id: 'r-2',
        purpose: 'fee_reminders',
        data_classes: ['contact.phone'],
      }),
    ]);
    expect((await g.gate.check(item(), AFTER_LIFT)).run).toBe(false);
    const other = gate([row({ purpose: 'marketing' })]);
    expect((await other.gate.check(item(), AFTER_LIFT)).run).toBe(true);
  });

  it('predicates tenant and school (tenant-wide restrictions included) and bounds the read', async () => {
    const g = gate([]);
    await g.gate.check(item(), T0);
    const where = g.findMany.mock.calls[0][0].where as Record<string, unknown>;
    expect(where.tenant_id).toBe(TENANT);
    expect(where.subject_ref).toBe(SUBJECT);
    expect(JSON.stringify(where.AND)).toContain(
      JSON.stringify({
        OR: [{ organization_id: SCHOOL }, { organization_id: null }],
      }),
    );
    expect(g.findMany.mock.calls[0][0]).toMatchObject({ take: 101 });
  });

  it('names the exception kind and reference and admits only the excepted operation', async () => {
    const exceptions = [
      { kind: 'SAFETY', ref: 'auth-safety-1', operation: PROCESSING.operation },
    ];
    const g = gate([row({ exceptions })]);
    expect(await g.gate.check(item(), T0)).toEqual({
      run: true,
      code: 'PRIVACY.DISPATCH.ADMITTED',
      exceptions: [
        { source: 'RESTRICTION', kind: 'SAFETY', ref: 'auth-safety-1' },
      ],
    });
    const otherOp = await g.gate.check(
      item({ processing: { ...PROCESSING, operation: 'notifications.other' } }),
      T0,
    );
    expect(otherOp.run).toBe(false);
  });

  it('is least-privilege: an exception on one restriction never excuses another', async () => {
    const g = gate([
      row({
        id: 'r-1',
        exceptions: [
          {
            kind: 'LEGAL_HOLD',
            ref: 'hold-1',
            operation: PROCESSING.operation,
          },
        ],
      }),
      row({ id: 'r-2', exceptions: [] }),
    ]);
    expect(await g.gate.check(item(), T0)).toMatchObject({
      run: false,
      code: 'PRIVACY.RESTRICTION.ACTIVE',
    });
  });

  it('drops malformed exception records instead of admitting on them', () => {
    expect(
      parseRestrictionExceptions([
        { kind: 'WHATEVER', ref: 'x', operation: 'op' },
        { kind: 'RECONCILIATION', ref: '', operation: 'op' },
        { kind: 'RECONCILIATION', ref: 'rec-1', operation: 'op' },
        null,
      ]),
    ).toEqual([{ kind: 'RECONCILIATION', ref: 'rec-1', operation: 'op' }]);
    expect(parseRestrictionExceptions('not-an-array')).toEqual([]);
  });

  it('denies by default when the dispatch purpose or data class is undeclared', async () => {
    const g = gate([row({ purpose: 'anything' })]);
    expect(await g.gate.check(item({ processing: null }), T0)).toMatchObject({
      run: false,
      code: 'PRIVACY.PURPOSE.UNDECLARED',
    });
    const free = gate([]);
    expect((await free.gate.check(item({ processing: null }), T0)).run).toBe(
      true,
    );
  });

  it('pure evaluation admits with no active restriction', () => {
    const views: RestrictionView[] = [];
    expect(evaluateRestrictions(views, PROCESSING, T0)).toEqual({
      run: true,
      code: 'PRIVACY.DISPATCH.ADMITTED',
      exceptions: [],
    });
  });
});

describe('FR-008 / US-83.5 queued consent is re-checked at the declared boundary', () => {
  it('runs the original valid scope on an unchanged grant', async () => {
    const g = gate([], { run: true, basis: 'CONSENT' });
    expect(await g.gate.check(item({ consent: CONSENT }), T0)).toEqual({
      run: true,
      code: 'PRIVACY.DISPATCH.ADMITTED',
      exceptions: [],
    });
    expect(g.recheck).toHaveBeenCalledWith(
      { tenantId: TENANT, organizationId: SCHOOL },
      CONSENT,
      T0,
    );
  });

  it.each([
    ['purpose changed', 'CONSENT.PURPOSE.MISMATCH'],
    ['authority changed', 'CONSENT.QUEUE.SCOPE_CHANGED'],
    ['withdrawn', 'CONSENT.GRANT.WITHDRAWN'],
  ] as const)(
    'stops when the grant was %s before the queue ran',
    async (_c, code) => {
      const g = gate([], { run: false, code });
      expect(await g.gate.check(item({ consent: CONSENT }), T0)).toEqual({
        run: false,
        code,
        exceptions: [],
      });
    },
  );

  it('keeps an independently authorised lawful exception explicit', async () => {
    const g = gate([], {
      run: true,
      basis: 'LAWFUL_EXCEPTION',
      exceptionRef: 'law-7',
    });
    expect(await g.gate.check(item({ consent: CONSENT }), T0)).toEqual({
      run: true,
      code: 'PRIVACY.DISPATCH.ADMITTED',
      exceptions: [
        { source: 'CONSENT', kind: 'LAWFUL_EXCEPTION', ref: 'law-7' },
      ],
    });
    const unnamed = gate([], { run: true, basis: 'LAWFUL_EXCEPTION' });
    expect((await unnamed.gate.check(item({ consent: CONSENT }), T0)).run).toBe(
      false,
    );
  });

  it('denies a consent purpose that is not in the reviewed registry (empty by default)', async () => {
    const g = gate([], { run: true, basis: 'CONSENT' }, []);
    expect(await g.gate.check(item({ consent: CONSENT }), T0)).toMatchObject({
      run: false,
      code: 'CONSENT.PURPOSE.UNREGISTERED',
    });
    expect(g.recheck).not.toHaveBeenCalled();
    const widened = gate([]);
    expect(
      (
        await widened.gate.check(
          item({ consent: { ...CONSENT, purpose: 'other' } }),
          T0,
        )
      ).code,
    ).toBe('CONSENT.PURPOSE.UNREGISTERED');
  });

  it('cannot re-check consent without the school captured at enqueue', async () => {
    const g = gate([]);
    expect(
      await g.gate.check(item({ consent: CONSENT, organizationId: null }), T0),
    ).toMatchObject({ run: false, code: 'PRIVACY.SCOPE.UNRESOLVED' });
  });

  it('a restriction stop wins before the consent ledger is read', async () => {
    const g = gate([row()]);
    expect((await g.gate.check(item({ consent: CONSENT }), T0)).run).toBe(
      false,
    );
    expect(g.recheck).not.toHaveBeenCalled();
  });
});

describe('FR-008 / FR-017 lookups fail closed', () => {
  it('stops when the restriction read fails', async () => {
    const g = gate(new Error('db down'));
    expect(await g.gate.check(item(), T0)).toEqual({
      run: false,
      code: 'PRIVACY.GATE.LOOKUP_FAILED',
      exceptions: [],
    });
  });

  it('stops when the consent ledger read fails', async () => {
    const g = gate([], new Error('ledger down'));
    expect((await g.gate.check(item({ consent: CONSENT }), T0)).code).toBe(
      'PRIVACY.GATE.LOOKUP_FAILED',
    );
  });

  it('stops when the read exceeds its bound', async () => {
    const many = Array.from({ length: 101 }, (_, i) =>
      row({ id: `r-${i}`, purpose: 'other' }),
    );
    expect((await gate(many).gate.check(item(), T0)).code).toBe(
      'PRIVACY.GATE.LOOKUP_FAILED',
    );
  });

  it('stops a subject-bound item with no tenant scope', async () => {
    const g = gate([]);
    expect(
      (await g.gate.check({ ...item(), tenantId: undefined }, T0)).code,
    ).toBe('PRIVACY.SCOPE.UNRESOLVED');
  });
});

describe('FR-017 provider path: a stopped SMS recipient is skipped without touching others', () => {
  it('gateSmsRecipient records the closed code as skipped', async () => {
    const g = gate([row()]);
    await expect(
      gateSmsRecipient(g.gate, TENANT, {
        phone: '+254700000001',
        privacy: {
          subjectRef: SUBJECT,
          organizationId: SCHOOL,
          processing: PROCESSING,
        },
      }),
    ).resolves.toEqual({
      success: false,
      skipped: true,
      error: 'PRIVACY.RESTRICTION.ACTIVE',
    });
    await expect(
      gateSmsRecipient(g.gate, TENANT, { phone: '+254700000002' }),
    ).resolves.toBeNull();
  });

  it('SmsSenderService never sends to the restricted recipient and still sends to the other', async () => {
    const g = gate([row()]);
    const send = jest.fn(({ to }: { to: string[] }) =>
      Promise.resolve({
        SMSMessageData: {
          Message: 'ok',
          Recipients: [{ number: to[0], status: 'Success', messageId: 'm-1' }],
        },
      }),
    );
    // Every upstream gate admits (feature 09 FR-023 budget lock, feature 73
    // provider decision, feature 75 FR-015 channel admission), so the only
    // stop left is the FR-008/FR-017 privacy boundary under test.
    const budget = {
      version: 1,
      max_bytes_per_message: 1120,
      max_segments_per_message: 10,
      period_segment_allowance: 1000,
      period_start: new Date('2000-01-01T00:00:00.000Z'),
      period_end: new Date('2100-01-01T00:00:00.000Z'),
    };
    const store: Record<string, unknown> = {
      $queryRaw: jest.fn().mockResolvedValue([budget]),
      communication_sms_budget_policies: {
        findFirst: jest.fn().mockResolvedValue(budget),
      },
      comm_outbox: {
        aggregate: jest
          .fn()
          .mockResolvedValue({ _sum: { reserved_segments: 0 } }),
      },
      communication_provider_acceptances: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { segments: 0 } }),
        create: jest.fn().mockResolvedValue({}),
      },
      broadcast_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    store.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(store));
    const prisma = store as unknown as PrismaService;
    const entitlements = {
      incrementUsage: jest.fn(),
    } as unknown as EntitlementsService;
    const providerGate = {
      admit: jest.fn().mockResolvedValue(null),
    } as unknown as SmsProviderGate;
    const admission = {
      admit: jest.fn().mockResolvedValue({ admitted: true }),
    } as unknown as CommunicationProviderAdmissionService;
    const sender = new SmsSenderService(
      prisma,
      entitlements,
      g.gate,
      providerGate,
      admission,
    );
    sender.africastalking = { SMS: { send } };

    const results = await sender.sendSms(
      [
        {
          phone: '+254700000001',
          privacy: {
            subjectRef: SUBJECT,
            organizationId: SCHOOL,
            processing: PROCESSING,
          },
        },
        {
          phone: '+254700000002',
          privacy: {
            subjectRef: OTHER,
            organizationId: SCHOOL,
            processing: PROCESSING,
          },
        },
      ],
      'Fee reminder',
      undefined,
      TENANT,
    );

    expect(results[0]).toEqual({
      success: false,
      skipped: true,
      error: 'PRIVACY.RESTRICTION.ACTIVE',
    });
    expect(results[1]).toMatchObject({ success: true, messageId: 'm-1' });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].to).toEqual(['+254700000002']);
  });
});
