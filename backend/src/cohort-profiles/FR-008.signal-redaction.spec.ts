import {
  admitSignal,
  runtimeArtifactSha,
  type ApprovedSignalInventory,
} from './ops-signal-redaction.helper';
import { OpsSignalEmitterService } from './ops-signal-emitter.service';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/** Feature 08 FR-008 (INV-SEC-005, LB-26, BP-BLUEPRINT-0157-R01-AC-001): seeded-canary redaction. */
const SHA = 'a1b2c3d4e5f6';
const inventory: ApprovedSignalInventory = {
  outcome_values: ['succeeded', 'failed'],
  fields: [
    { name: 'tenant_ref', transform: 'OPAQUE_ID' },
    {
      name: 'reason',
      transform: 'CATEGORY',
      allowed_values: ['timeout', 'denied'],
    },
    { name: 'attempts', transform: 'NUMBER' },
  ],
  labels: [{ name: 'channel', allowed_values: ['web'] }],
};

const CANARIES: Record<string, unknown> = {
  email: 'canary.person@example.org',
  phone: '+254700000001',
  ip: '196.201.214.1',
  user_agent: 'Mozilla/5.0 canary',
  token: [
    'eyJhbGci',
    'OiJIUzI1',
    'NiJ9.eyJ',
    'zdWIiOiJ',
    'jYW5hcnk',
    'ifQ.c2ln',
  ].join(''),
  exception: 'Error: duplicate key for canary.person@example.org',
};

describe('FR-008 only approved transformed fields survive', () => {
  it('admits approved fields through their transforms', () => {
    const out = admitSignal(
      inventory,
      {
        outcome: 'failed',
        value: 120,
        labels: { channel: 'web' },
        fields: {
          tenant_ref: '6F1E2C3A-1B2C-4D5E-8F90-123456789ABC',
          reason: 'timeout',
          attempts: 2,
        },
        artifact_sha: SHA,
      },
      SHA,
    );
    expect(out).toEqual({
      accepted: true,
      outcome: 'failed',
      value: 120,
      labels: { channel: 'web' },
      fields: {
        tenant_ref: '6f1e2c3a-1b2c-4d5e-8f90-123456789abc',
        reason: 'timeout',
        attempts: 2,
      },
    });
  });

  it.each(Object.entries(CANARIES))(
    'drops an event carrying a seeded raw %s',
    (name, raw) => {
      const asUnapprovedField = admitSignal(
        inventory,
        { outcome: 'failed', fields: { [name]: raw }, artifact_sha: SHA },
        SHA,
      );
      const inApprovedField = admitSignal(
        inventory,
        {
          outcome: 'failed',
          fields: { tenant_ref: raw, reason: raw },
          artifact_sha: SHA,
        },
        SHA,
      );
      const asLabel = admitSignal(
        inventory,
        { outcome: 'failed', labels: { channel: raw }, artifact_sha: SHA },
        SHA,
      );
      for (const out of [asUnapprovedField, inApprovedField, asLabel]) {
        expect(out.accepted).toBe(false);
        expect(JSON.stringify(out)).not.toContain(String(raw));
      }
    },
  );

  it('drops a wrong artifact identity or an unapproved outcome', () => {
    expect(
      admitSignal(
        inventory,
        { outcome: 'failed', artifact_sha: 'ffffff1' },
        SHA,
      ),
    ).toEqual({
      accepted: false,
      reason: 'ARTIFACT_MISMATCH',
    });
    expect(
      admitSignal(inventory, { outcome: 'failed', artifact_sha: SHA }, null),
    ).toEqual({
      accepted: false,
      reason: 'ARTIFACT_MISMATCH',
    });
    expect(
      admitSignal(inventory, { outcome: 'ok', artifact_sha: SHA }, SHA),
    ).toEqual({
      accepted: false,
      reason: 'OUTCOME_UNAPPROVED',
    });
  });

  it('reads the artifact identity from the build environment only', () => {
    expect(
      runtimeArtifactSha({ BRIGHTPATH_RELEASE_SHA: SHA } as NodeJS.ProcessEnv),
    ).toBe(SHA);
    expect(runtimeArtifactSha({} as NodeJS.ProcessEnv)).toBeNull();
  });

  it('stores a redacted drop counter (reason only) and never the canary payload', async () => {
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
          fields: { email: CANARIES.email },
          artifact_sha: SHA,
        },
      );
      expect(out).toEqual({ accepted: false, reason: 'FIELD_UNAPPROVED' });
    } finally {
      if (previous === undefined) delete process.env.BRIGHTPATH_RELEASE_SHA;
      else process.env.BRIGHTPATH_RELEASE_SHA = previous;
    }
    expect(prisma.operational_signal_events.create).not.toHaveBeenCalled();
    expect(
      JSON.stringify(prisma.operational_signal_drops.create.mock.calls),
    ).not.toContain('example.org');
  });
});
