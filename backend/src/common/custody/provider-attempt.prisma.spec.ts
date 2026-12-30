import type { PrismaClient } from '@prisma/client';
import {
  prismaCapabilityEffectHalt,
  prismaProviderAttemptStore,
  reconcileAttempt,
  type ProviderAttemptRequest,
} from './provider-attempt.policy';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ATTEMPT = '55555555-5555-4555-8555-555555555555';

const request: ProviderAttemptRequest = {
  scope: { tenantId: TENANT, schoolId: SCHOOL },
  capability: 'payment.initiate',
  intentId: 'intent-1',
  effectId: 'effect-1',
  actorId: '33333333-3333-4333-8333-333333333333',
};

function fakePrisma(updateCount: number, auditFails = false) {
  const committed = {
    updates: [] as Record<string, unknown>[],
    audit: [] as Record<string, unknown>[],
  };
  const prisma = {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const staged = {
        updates: [] as Record<string, unknown>[],
        audit: [] as Record<string, unknown>[],
      };
      const tx = {
        custody_provider_attempts: {
          updateMany: async (args: Record<string, unknown>) => {
            staged.updates.push(args);
            return { count: updateCount };
          },
        },
        audit_logs: {
          create: async ({ data }: { data: Record<string, unknown> }) => {
            if (auditFails) throw new Error('audit down');
            staged.audit.push(data);
            return { id: 'audit-1' };
          },
        },
      };
      const result = await fn(tx);
      committed.updates.push(...staged.updates);
      committed.audit.push(...staged.audit);
      return result;
    },
  };
  return {
    prisma: prisma as unknown as Pick<PrismaClient, '$transaction'>,
    committed,
  };
}

describe('prismaProviderAttemptStore.recordOutcome (winning CAS)', () => {
  const attempt = { attemptId: ATTEMPT, generation: 2 };

  it('advances the generation, stores the provider reference and audits the transition', async () => {
    const db = fakePrisma(1);
    const store = prismaProviderAttemptStore(db.prisma);
    await expect(
      store.recordOutcome(request, attempt, 'RESERVED', 'ACCEPTED', 'prov-ref'),
    ).resolves.toBe(true);
    expect(db.committed.updates[0]).toMatchObject({
      where: {
        id: ATTEMPT,
        tenant_id: TENANT,
        school_id: SCHOOL,
        generation: 2,
        status: 'RESERVED',
      },
      data: {
        status: 'ACCEPTED',
        provider_reference: 'prov-ref',
        generation: 3,
      },
    });
    expect(db.committed.audit[0]).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
      resource_id: ATTEMPT,
    });
  });

  it('omits provider_reference when none was observed', async () => {
    const db = fakePrisma(1);
    await prismaProviderAttemptStore(db.prisma).recordOutcome(
      request,
      attempt,
      'RESERVED',
      'REJECTED',
      null,
    );
    const data = (db.committed.updates[0] as { data: Record<string, unknown> })
      .data;
    expect(data).toEqual({ status: 'REJECTED', generation: 3 });
  });

  it('propagates non-CAS failures instead of reporting a lost race', async () => {
    const db = fakePrisma(1, true);
    await expect(
      prismaProviderAttemptStore(db.prisma).recordOutcome(
        request,
        attempt,
        'RESERVED',
        'ACCEPTED',
        'r',
      ),
    ).rejects.toBeDefined();
    expect(db.committed.audit).toEqual([]);
  });
});

describe('reconcileAttempt', () => {
  it('records an observed terminal outcome through the store CAS', async () => {
    const recordOutcome = jest.fn().mockResolvedValue(true);
    const out = await reconcileAttempt(
      { recordOutcome },
      request,
      { attemptId: ATTEMPT, generation: 0 },
      'INDETERMINATE',
      'ACCEPTED',
    );
    if (out.action === 'RECORD') {
      expect(recordOutcome).toHaveBeenCalledWith(
        request,
        { attemptId: ATTEMPT, generation: 0 },
        'INDETERMINATE',
        out.next,
        null,
      );
      expect(out.recorded).toBe(true);
    } else {
      throw new Error(`expected RECORD, got ${out.action}`);
    }
  });
});

describe('prismaCapabilityEffectHalt', () => {
  function haltPrisma(found: { tenant_id: string } | null) {
    const halts = {
      findFirst: jest.fn().mockResolvedValue(found),
      upsert: jest.fn().mockResolvedValue({}),
    };
    return {
      halts,
      prisma: {
        custody_capability_effect_halts: halts,
      } as unknown as PrismaClient,
    };
  }

  it('reports halted only when a tenant+capability halt row exists', async () => {
    const yes = haltPrisma({ tenant_id: TENANT });
    await expect(
      prismaCapabilityEffectHalt(yes.prisma).isHalted(
        TENANT,
        'payment.initiate',
      ),
    ).resolves.toBe(true);
    expect(yes.halts.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, capability: 'payment.initiate' },
      select: { tenant_id: true },
    });
    const no = haltPrisma(null);
    await expect(
      prismaCapabilityEffectHalt(no.prisma).isHalted(
        TENANT,
        'payment.initiate',
      ),
    ).resolves.toBe(false);
  });

  it('upserts a tenant-scoped halt with its reason', async () => {
    const h = haltPrisma(null);
    await prismaCapabilityEffectHalt(h.prisma).halt(
      TENANT,
      'payment.initiate',
      'AUDIT_AFTER_INITIATION_FAILED',
    );
    expect(h.halts.upsert).toHaveBeenCalledWith({
      where: {
        tenant_id_capability: {
          tenant_id: TENANT,
          capability: 'payment.initiate',
        },
      },
      create: {
        tenant_id: TENANT,
        capability: 'payment.initiate',
        reason: 'AUDIT_AFTER_INITIATION_FAILED',
      },
      update: { reason: 'AUDIT_AFTER_INITIATION_FAILED' },
    });
  });
});
