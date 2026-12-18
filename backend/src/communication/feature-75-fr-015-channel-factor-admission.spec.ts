import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import {
  MESSAGING_CHANNELS,
  type MessagingChannel,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { CommunicationProviderAdmissionService } from './communication-provider-admission.service';
import { AuthFactorAdmissionService } from '../auth/auth-factor-admission.service';
import {
  PROVIDER_BACKED_FACTORS,
  type ProviderBackedFactor,
} from '../auth/auth-factor-admission.helper';

/**
 * Feature 75 FR-015 (BP-INT-PROVIDER-001). What IS true, on the real
 * admission services with only Prisma doubled: one approved messaging channel
 * admits that channel only, one approved identity factor admits that factor
 * only, and a messaging decision never admits an identity factor. What keeps
 * the row unproven: messaging email dispatch (communication/email) never asks
 * the channel admission; only SMS dispatch and auth factor code delivery do.
 * Gating email per operation would stop school email until an owner records
 * provider decisions, which is an owner decision, not a backend fix.
 */
const NOW = new Date('2026-11-10T12:00:00Z');
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const identity = {
  provider: 'fixture-provider',
  accountRef: 'acct-1',
  environment: 'LIVE' as const,
};

type Row = Record<string, unknown>;

function decision(family: string, operation: string): Row {
  return {
    id: `dec-${family}-${operation}`,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    family,
    operation,
    provider: identity.provider,
    account_ref: identity.accountRef,
    environment: identity.environment,
    country: 'KE',
    currency: null,
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: new Date('2027-01-01T00:00:00Z'),
    revoked_at: null,
  };
}

function fakePrisma(decisions: Row[]) {
  return {
    organizations: {
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        where.id === SCHOOL && where.tenant_id === TENANT
          ? { tenants: { country_code: 'KE' } }
          : null,
      ),
    },
    provider_operation_decisions: {
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        decisions.filter((d) =>
          Object.entries(where).every(([k, v]) => d[k] === v),
        ),
      ),
    },
    audit_logs: { create: jest.fn(async ({ data }: { data: Row }) => data) },
  };
}

async function channelsAdmitted(approved: MessagingChannel) {
  const service = new CommunicationProviderAdmissionService(
    fakePrisma([decision('MESSAGING', approved)]) as never,
  );
  const admitted: string[] = [];
  for (const channel of MESSAGING_CHANNELS) {
    const outcome = await service.admit(
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        channel,
        actorId: ACTOR,
        ...identity,
      },
      NOW,
    );
    if (outcome.admitted) admitted.push(channel);
  }
  return admitted;
}

async function factorsAdmitted(decisions: Row[]) {
  const service = new AuthFactorAdmissionService(
    fakePrisma(decisions) as never,
  );
  const admitted: string[] = [];
  for (const factor of Object.keys(
    PROVIDER_BACKED_FACTORS,
  ) as ProviderBackedFactor[]) {
    const outcome = await service.admitFactorEffect(
      {
        factor,
        tenantId: TENANT,
        organizationId: SCHOOL,
        actorId: ACTOR,
        ...identity,
      },
      NOW,
    );
    if (outcome.admitted) admitted.push(factor);
  }
  return admitted;
}

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? filesUnder(join(dir, e.name))
      : e.name.endsWith('.ts') && !e.name.endsWith('.spec.ts')
        ? [join(dir, e.name)]
        : [],
  );
}

describe('feature 75 FR-015 NOT_PROVEN (messaging email dispatch never asks the channel admission) channel and factor admission (unproven row, see the test title)', () => {
  it('feature 75 BP-INT-PROVIDER-001 FR-015 NOT_PROVEN (messaging email dispatch in communication/email never asks the exact-operation channel admission; gating it would stop school email until an owner records provider decisions): one approved channel or factor admits only itself and a messaging decision never admits a factor', async () => {
    for (const channel of MESSAGING_CHANNELS)
      expect(await channelsAdmitted(channel)).toEqual([channel]);
    for (const factor of Object.keys(PROVIDER_BACKED_FACTORS))
      expect(await factorsAdmitted([decision('IDENTITY', factor)])).toEqual([
        factor,
      ]);
    expect(await factorsAdmitted([decision('MESSAGING', 'SMS')])).toEqual([]);

    // The gap, measured: SMS dispatch asks the channel admission, email does not.
    const asks = (dir: string) =>
      filesUnder(join(__dirname, dir)).some((f) =>
        readFileSync(f, 'utf8').includes(
          'CommunicationProviderAdmissionService',
        ),
      );
    expect(asks('sms')).toBe(true);
    expect(asks('email')).toBe(false);
  });
});
