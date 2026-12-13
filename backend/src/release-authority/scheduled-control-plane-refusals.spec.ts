/** SEC-109 / INV-AUTHZ-156: missing private attestations and forged contracts
 * refuse before scheduler claims or business effects. */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { PaymentCleanupCronController } from '../finance/payment-cleanup-cron.controller';
import { asPrisma, asTx } from '../common/testing/prisma-double.spec-helper';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { ScheduledControlPlaneService } from './scheduled-control-plane.service';
import {
  admitScheduledIngress,
  assertScheduledAdmission,
  attestScheduledCredential,
  scheduledJobForContext,
  scheduledRequestAdmitted,
} from './scheduled-control-plane-admission.helper';
import { SCHEDULED_CONTROL_PLANE_JOBS } from './scheduled-control-plane.catalogue';
import { scheduledBoot } from './testing/scheduled-admission.spec-helper';

const job = SCHEDULED_CONTROL_PLANE_JOBS[1];
const contextFor = (request: object) =>
  new ExecutionContextHost(
    [request],
    PaymentCleanupCronController,
    PaymentCleanupCronController.prototype.run,
  );
const disabled = { code: 'RELEASE.OPERATION.DISABLED' };

it.each([
  'neither',
  'ingress only',
  'credential on another request',
  'forged properties',
])('completion refuses %s without both private attestations', async (state) => {
  const saved = { ...process.env };
  process.env.NODE_ENV = 'production';
  const boot = scheduledBoot();
  const query = jest.fn();
  const prisma = asPrisma({ $queryRaw: query });
  const gate = new ReleaseAuthorityGate(
    new ReleaseAuthorityStore(prisma),
    boot,
  );
  const context = contextFor(
    state === 'forged properties'
      ? {
          scheduledCredential: job.operation,
          scheduledIngress: job.operation,
          headers: { authorization: 'Bearer test-token-1' },
        }
      : {},
  );
  try {
    if (state === 'ingress only')
      expect(admitScheduledIngress(boot, context)).toBe(true);
    if (state === 'credential on another request')
      attestScheduledCredential(contextFor({}));
    await expect(gate.completeAdmission(context)).rejects.toMatchObject(
      disabled,
    );
    expect(scheduledRequestAdmitted(context)).toBe(false);
    expect(query).not.toHaveBeenCalled();
  } finally {
    process.env = saved;
  }
});

it('completion accepts matching private ingress and credential attestations', async () => {
  const saved = { ...process.env };
  process.env.NODE_ENV = 'production';
  const boot = scheduledBoot();
  const query = jest.fn();
  const gate = new ReleaseAuthorityGate(
    new ReleaseAuthorityStore(asPrisma({ $queryRaw: query })),
    boot,
  );
  const context = contextFor({});
  try {
    expect(admitScheduledIngress(boot, context)).toBe(true);
    attestScheduledCredential(context);
    await expect(gate.completeAdmission(context)).resolves.toBeUndefined();
    expect(scheduledRequestAdmitted(context)).toBe(true);
    expect(query).not.toHaveBeenCalled();
  } finally {
    process.env = saved;
  }
});

it.each(['rpc', 'missing getType'])(
  'refuses to identify a scheduled job from %s context',
  (kind) => {
    const context = contextFor({});
    if (kind === 'rpc') context.setType('rpc');
    else Object.defineProperty(context, 'getType', { value: undefined });
    expect(scheduledJobForContext(context)).toBeUndefined();
    expect(scheduledRequestAdmitted(context)).toBe(false);
    expect(admitScheduledIngress(scheduledBoot(), context)).toBe(false);
  },
);

it('does not attest or admit an HTTP handler with no scheduled binding', () => {
  class OtherController {
    read() {}
  }
  const context = new ExecutionContextHost(
    [{}],
    OtherController,
    OtherController.prototype.read,
  );
  attestScheduledCredential(context);
  expect(scheduledJobForContext(context)).toBeUndefined();
  expect(scheduledRequestAdmitted(context)).toBe(false);
  expect(admitScheduledIngress(scheduledBoot(), context)).toBe(false);
});

it.each([
  ['item idempotency', 'idempotency', 'unapproved'],
  ['effect bound', 'bound', job.bound + 1],
  ['period', 'periodSeconds', job.periodSeconds + 1],
  ['missing catalogue job', 'path', '/api/v1/internal/cron/not-catalogued'],
])('rejects a forged %s contract', (_kind, field, value) => {
  const forged = { ...job };
  // Corrupt a valid closed-union contract at runtime, without a type cast.
  expect(Reflect.set(forged, field, value)).toBe(true);
  expect(() => assertScheduledAdmission(scheduledBoot(), forged)).toThrow(
    expect.objectContaining(disabled),
  );
});

it.each([undefined, '', '   '])(
  'refuses missing or blank CLI scheduler credentials (%j) before any database claim',
  async (value) => {
    const saved = { ...process.env };
    if (value === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = value;
    const transaction = jest.fn();
    const prisma = asPrisma({ $transaction: transaction });
    const service = new ScheduledControlPlaneService(
      prisma,
      scheduledBoot(),
      new ReleaseDisableStateService(prisma),
    );
    const work = jest.fn();
    try {
      await expect(service.run(job, work)).rejects.toMatchObject(disabled);
      expect(transaction).not.toHaveBeenCalled();
      expect(work).not.toHaveBeenCalled();
    } finally {
      process.env = saved;
    }
  },
);

it.each([
  ['absent clock row', []],
  ['null clock', [{ now: null }]],
  ['non-Date clock', [{ now: '2026-01-01T00:00:00.000Z' }]],
])('refuses %s before a durable claim or effect', async (_kind, rows) => {
  const saved = { ...process.env };
  process.env.CRON_SECRET = 'test-token-1';
  const query = jest.fn().mockResolvedValue(rows);
  const lock = jest.fn();
  const claim = jest.fn();
  const tx = asTx({
    $queryRaw: query,
    $executeRaw: lock,
    control_plane_audit_facts: { create: claim },
  });
  const prisma = asPrisma({
    release_control_state: {
      findUnique: async () => ({ emergency_disabled: false }),
    },
    $transaction: async <T>(run: (client: typeof tx) => Promise<T>) => run(tx),
  });
  const service = new ScheduledControlPlaneService(
    prisma,
    scheduledBoot(),
    new ReleaseDisableStateService(prisma),
  );
  const work = jest.fn();
  try {
    await expect(service.run(job, work)).rejects.toThrow(
      'SCHEDULER_CLOCK_UNAVAILABLE',
    );
    expect(query).toHaveBeenCalledTimes(1);
    expect(lock).not.toHaveBeenCalled();
    expect(claim).not.toHaveBeenCalled();
    expect(work).not.toHaveBeenCalled();
  } finally {
    process.env = saved;
  }
});
