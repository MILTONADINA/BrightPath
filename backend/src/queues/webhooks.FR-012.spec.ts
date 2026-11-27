import { ProviderSandboxRecorderService } from './provider-sandbox-recorder.service';
import { PROVIDER_SANDBOX_CASES } from './provider-sandbox-case.helper';
import {
  ACTOR,
  TENANT,
  makeWebhookPrisma,
} from '../integrations/testing/webhook-prisma.fixture';

describe('FR-012 sandbox cases are recorded independently with no real effect', () => {
  it('FR-012 BP-BLUEPRINT-0462-001: records one row per case with expected and observed outcomes under one run', async () => {
    const prisma = makeWebhookPrisma();
    const out = await new ProviderSandboxRecorderService(
      prisma as never,
    ).runAndRecord(TENANT, ACTOR, 'sandbox');
    const rows = prisma.provider_sandbox_case_records.createMany.mock
      .calls[0][0].data as Array<Record<string, unknown>>;
    expect(rows).toHaveLength(PROVIDER_SANDBOX_CASES.length);
    expect(new Set(rows.map((r) => r.run_id)).size).toBe(1);
    expect(
      rows.every(
        (r) =>
          r.real_effect === false &&
          r.tenant_id === TENANT &&
          r.environment === 'sandbox',
      ),
    ).toBe(true);
    expect(out.mismatches).toEqual([]);
  });

  it.each(['live', 'production', 'staging'])(
    'FR-012 BP-BLUEPRINT-0462-001: refuses the %s environment before any case runs',
    async (env) => {
      const prisma = makeWebhookPrisma();
      const run = jest.fn(() => ({ outcome: 'DENIED' as const, reason: 'x' }));
      await expect(
        new ProviderSandboxRecorderService(prisma as never).runAndRecord(
          TENANT,
          ACTOR,
          env,
          [{ id: 'c', expected: 'DENIED', run }],
        ),
      ).rejects.toMatchObject({ code: 'WEBHOOK.OPERATION.NOT_ADMITTED' });
      expect(run).not.toHaveBeenCalled();
      expect(
        prisma.provider_sandbox_case_records.createMany,
      ).not.toHaveBeenCalled();
    },
  );

  it('FR-012 BP-BLUEPRINT-0462-001: a case whose observed outcome differs is recorded as a mismatch, not hidden', async () => {
    const prisma = makeWebhookPrisma();
    const out = await new ProviderSandboxRecorderService(
      prisma as never,
    ).runAndRecord(TENANT, ACTOR, 'sandbox', [
      {
        id: 'drifted',
        expected: 'DENIED',
        run: () => ({ outcome: 'RECONCILED', reason: 'accepted' }),
      },
    ]);
    expect(out.mismatches).toEqual(['drifted']);
  });

  it('FR-012 BP-BLUEPRINT-0462-001: lists recorded results tenant-scoped and bounded', async () => {
    const prisma = makeWebhookPrisma();
    await new ProviderSandboxRecorderService(prisma as never).list(
      TENANT,
      1000,
    );
    const args = prisma.provider_sandbox_case_records.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ tenant_id: TENANT });
    expect(args.take).toBe(101);
  });
});
