import { Logger } from '@nestjs/common';
import {
  admitSignal,
  type ApprovedSignalInventory,
} from './ops-signal-redaction.helper';
import { OpsSignalEmitterService } from './ops-signal-emitter.service';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/**
 * Feature 08 FR-008 (INV-SEC-005, LB-26): seeded canaries never survive in
 * operational signals. Scope: logs, audit facts and error reports are outside
 * this proof except the emitter catch-path logger asserted below.
 */
const SHA = 'a1b2c3d4e5f6';
const inventory: ApprovedSignalInventory = {
  outcome_values: ['failed'],
  fields: [
    { name: 'tenant_ref', transform: 'OPAQUE_ID' },
    { name: 'reason', transform: 'CATEGORY', allowed_values: ['timeout'] },
  ],
  labels: [{ name: 'channel', allowed_values: ['web'] }],
};
const b64url = (text: string): string =>
  Buffer.from(text, 'utf8').toString('base64url');
// A synthetic JWT-shaped canary, assembled at runtime so no token-shaped literal is committed.
const CANARY_TOKEN = ['{"alg":"HS256"}', '{"sub":"canary"}', 'sig']
  .map(b64url)
  .join('.');
const CANARIES: Record<string, string> = {
  email: 'canary.person@example.org',
  phone: '+254700000001',
  ip: '196.201.214.1',
  user_agent: 'Mozilla/5.0 canary',
  token: CANARY_TOKEN,
  payment: 'card 4111111111111111',
  learner: 'Learner Name Canary',
};

describe('feature 08 signal redaction proof', () => {
  const withSha = async (fn: () => Promise<void>) => {
    const previous = process.env.BRIGHTPATH_RELEASE_SHA;
    process.env.BRIGHTPATH_RELEASE_SHA = SHA;
    try {
      await fn();
    } finally {
      if (previous === undefined) delete process.env.BRIGHTPATH_RELEASE_SHA;
      else process.env.BRIGHTPATH_RELEASE_SHA = previous;
    }
  };

  it('INV-SEC-005 FR-008: the emitter store-failure logger warn carries no canary and the store error text', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.signal_inventories.findFirst.mockRejectedValue(
      new Error(CANARIES.email),
    );
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    await withSha(async () => {
      const out = await new OpsSignalEmitterService(prisma as never).emit(
        'login',
        'login_outcome',
        {
          outcome: 'failed',
          fields: { email: CANARIES.email },
          artifact_sha: SHA,
        },
      );
      expect(out).toEqual({ accepted: false, reason: 'STORE_UNAVAILABLE' });
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('example.org');
    warn.mockRestore();
  });

  it('INV-SEC-005 FR-008: positive control, an approved clean emission is accepted and carries only approved values', () => {
    const tenant = '3f2b8c1e-9d4a-4e6b-8a1c-0b7d5e9f1a23';
    const out = admitSignal(
      inventory,
      {
        outcome: 'failed',
        fields: { tenant_ref: tenant, reason: 'timeout' },
        labels: { channel: 'web' },
        artifact_sha: SHA,
      },
      SHA,
    );
    expect(out.accepted).toBe(true);
    expect(out).toMatchObject({
      outcome: 'failed',
      labels: { channel: 'web' },
    });
    const text = JSON.stringify(out);
    for (const raw of Object.values(CANARIES)) expect(text).not.toContain(raw);
    expect(text).toContain(tenant);
    expect(text).toContain('timeout');
  });

  it.each(Object.entries(CANARIES))(
    'INV-SEC-005 FR-008: a seeded raw %s is dropped in every field, label and unapproved-name position without echoing it',
    (name, raw) => {
      const attempts = [
        { outcome: 'failed', fields: { [name]: raw }, artifact_sha: SHA },
        {
          outcome: 'failed',
          fields: { tenant_ref: raw, reason: raw },
          artifact_sha: SHA,
        },
        { outcome: 'failed', labels: { channel: raw }, artifact_sha: SHA },
      ];
      for (const attempt of attempts) {
        const out = admitSignal(inventory, attempt, SHA);
        expect(out.accepted).toBe(false);
        expect(JSON.stringify(out)).not.toContain(raw);
      }
    },
  );

  it('INV-SEC-005 FR-008: the emitter stores no event for a canary and its drop record carries the reason only', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.signal_inventories.findFirst.mockResolvedValue({
      id: 'inv',
      ...inventory,
    });
    const previous = process.env.BRIGHTPATH_RELEASE_SHA;
    process.env.BRIGHTPATH_RELEASE_SHA = SHA;
    try {
      const out = await new OpsSignalEmitterService(prisma as never).emit(
        'login',
        'login_outcome',
        {
          outcome: 'failed',
          fields: { email: CANARIES.email, ip: CANARIES.ip },
          artifact_sha: SHA,
        },
      );
      expect(out).toEqual({ accepted: false, reason: 'FIELD_UNAPPROVED' });
    } finally {
      if (previous === undefined) delete process.env.BRIGHTPATH_RELEASE_SHA;
      else process.env.BRIGHTPATH_RELEASE_SHA = previous;
    }
    expect(prisma.operational_signal_events.create).not.toHaveBeenCalled();
    expect(prisma.operational_signal_drops.create).toHaveBeenCalledTimes(1);
    expect(
      prisma.operational_signal_drops.create.mock.calls[0][0].data,
    ).toEqual({
      journey: 'login',
      signal_name: 'login_outcome',
      reason: 'FIELD_UNAPPROVED',
    });
    const dropped = JSON.stringify(
      prisma.operational_signal_drops.create.mock.calls,
    );
    expect(dropped).not.toContain('example.org');
    expect(dropped).not.toContain('196.201');
  });
});
