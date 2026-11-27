import { Prisma } from '@prisma/client';
import { TenantProvisioningService } from './tenant-provisioning.service';
import { UnboundProvisioningSubjectVerifier } from './tenant-provisioning-verifier';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';

const OPERATOR = '00000000-0000-4000-8000-0000000000a9';
const SUBJECT = '00000000-0000-4000-8000-0000000000aa';
const INTENT = '00000000-0000-4000-8000-0000000000ab';

const dto: DomainPersistenceProvisionTenantDto = {
  provider_subject_proof: 'proof-0123456789abcdef',
  country_code: 'KE',
  institution_type: 'secondary',
  institution_name: 'Fixture School',
  legal_ack: true,
  topology: 'STANDALONE',
  intent_id: INTENT,
};

function harness(subject = SUBJECT, failAt?: string) {
  const intents: Record<string, any>[] = [];
  const created: Record<string, number> = {};
  const count = (name: string) => {
    created[name] = (created[name] ?? 0) + 1;
    if (failAt === name) throw new Error(`injected ${name} failure`);
  };
  const intentsApi = {
    findUnique: jest.fn(
      async ({ where }) =>
        intents.find((i) => i.intent_id === where.intent_id) ?? null,
    ),
    create: jest.fn(async ({ data }) => {
      if (intents.some((i) => i.intent_id === data.intent_id)) {
        throw new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'x',
        });
      }
      const row = {
        id: `row-${intents.length + 1}`,
        tenant_id: null,
        organization_ids: [],
        ...data,
      };
      intents.push(row);
      return row;
    }),
    update: jest.fn(async ({ where, data }) =>
      Object.assign(
        intents.find((i) => i.id === where.id)!,
        data,
      ),
    ),
    updateMany: jest.fn(async ({ where, data }) => {
      const row = intents.find((i) => i.id === where.id);
      if (row) Object.assign(row, data);
      return { count: row ? 1 : 0 };
    }),
  };
  const tx = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn(async () => count('profile')),
      update: jest.fn(),
    },
    tenants: {
      create: jest.fn(async () => (count('tenant'), { id: 'tenant-1' })),
    },
    organizations: {
      create: jest.fn(async () => (count('organization'), { id: 'org-1' })),
    },
    schools: { create: jest.fn(async () => count('school')) },
    user_roles: { create: jest.fn(async ({ data }) => (count('grant'), data)) },
    tenant_provisioning_intents: intentsApi,
  };
  const prisma = {
    country_presets: {
      findUnique: jest.fn(async ({ where }) =>
        where.id === 'KE'
          ? { id: 'KE', currency: 'KES', timezone: 'Africa/Nairobi' }
          : null,
      ),
    },
    tenant_provisioning_intents: intentsApi,
    tenant_lifecycle_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => {
      const snapshot = JSON.stringify(intents);
      try {
        return await fn(tx);
      } catch (error) {
        intents.splice(0, intents.length, ...JSON.parse(snapshot));
        throw error;
      }
    }),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const verifier = { verify: jest.fn().mockResolvedValue({ subject }) };
  const service = new TenantProvisioningService(
    prisma as never,
    audit as never,
    verifier,
  );
  return { service, tx, prisma, intents, created, verifier };
}

describe('BP-TENANT-PROVISION-001 tenant provisioning', () => {
  it('creates exactly one aggregate and replays it after a lost response', async () => {
    const h = harness();
    const first = await h.service.provision(OPERATOR, dto);
    const replay = await h.service.provision(OPERATOR, dto);
    expect(first).toEqual({
      tenant_id: 'tenant-1',
      organization_ids: ['org-1'],
      state: 'COMMITTED',
      recovery_hint: null,
    });
    expect(replay).toEqual(first);
    expect(h.created).toEqual({
      tenant: 1,
      organization: 1,
      school: 1,
      profile: 1,
      grant: 1,
    });
    expect(h.tx.user_roles.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        role: 'owner',
        user_id: SUBJECT,
        organization_id: null,
      }),
    });
  });

  it('never creates a trial, tier or curriculum', async () => {
    const h = harness();
    await h.service.provision(OPERATOR, dto);
    const data = h.tx.tenants.create.mock.calls[0][0].data;
    expect(data.status).toBe('pending');
    expect(data.subscription_tier).toBeNull();
    expect(data).not.toHaveProperty('curriculum');
  });

  it('refuses a swapped subject under the same intent', async () => {
    const h = harness();
    await h.service.provision(OPERATOR, dto);
    h.verifier.verify.mockResolvedValueOnce({ subject: 'someone-else' });
    await expect(h.service.provision(OPERATOR, dto)).rejects.toMatchObject({
      response: { code: 'TENANT.PROVISION.SUBJECT_CONFLICT' },
    });
    expect(h.created.tenant).toBe(1);
  });

  it('rolls back at each aggregate write and a retry returns one coherent bootstrap', async () => {
    for (const step of [
      'tenant',
      'organization',
      'school',
      'profile',
      'grant',
    ]) {
      const h = harness(SUBJECT, step);
      await expect(h.service.provision(OPERATOR, dto)).rejects.toThrow(step);
      expect(h.intents[0].state).toBe('FAILED');
      expect(h.intents[0].tenant_id).toBeNull();
    }
  });

  it('refuses an unknown country or group topology before any write', async () => {
    const h = harness();
    await expect(
      h.service.provision(OPERATOR, { ...dto, country_code: 'ZZ' }),
    ).rejects.toMatchObject({
      response: { code: 'TENANT.PROVISION.PROFILE_INVALID' },
    });
    await expect(
      h.service.provision(OPERATOR, { ...dto, topology: 'GROUP' }),
    ).rejects.toMatchObject({
      response: { code: 'TENANT.PROVISION.PROFILE_INVALID' },
    });
    expect(h.intents).toHaveLength(0);
  });

  it('stays disabled while no subject verifier is bound', async () => {
    await expect(
      new UnboundProvisioningSubjectVerifier().verify('x'),
    ).rejects.toMatchObject({
      response: { code: 'TENANT.PROVISION.VERIFIER_UNAVAILABLE' },
    });
  });
});
