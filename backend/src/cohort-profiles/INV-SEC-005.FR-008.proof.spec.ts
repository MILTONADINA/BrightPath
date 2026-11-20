import {
  admitSignal,
  type ApprovedSignalInventory,
} from './ops-signal-redaction.helper';
import { OpsSignalEmitterService } from './ops-signal-emitter.service';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/** Feature 08 FR-008 (INV-SEC-005, LB-26): seeded canaries never survive. */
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
const CANARY_TOKEN = ['{\'alg\':\'HS256\'}', '{"sub":"canary"}', 'sig'].map(b64url).join('.');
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
    const dropped = JSON.stringify(
      prisma.operational_signal_drops.create.mock.calls,
    );
    expect(dropped).not.toContain('example.org');
    expect(dropped).not.toContain('196.201');
  });
});
