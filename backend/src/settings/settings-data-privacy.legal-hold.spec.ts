import { randomUUID } from 'node:crypto';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { memoryDb } from '../locale-policy/locale-policy-memory-db.spec-helper';
import { SettingsDataPrivacyService } from './settings-data-privacy.service';

/**
 * J128 (LC-005): the tenant-wide deletion request consults the legal holds and
 * is refused while any hold of the tenant is in force.
 */
describe('J128 deletion request under a legal hold', () => {
  const setup = (hold: Record<string, unknown>) => {
    const memory = memoryDb();
    memory.rowsOf('privacy_legal_holds').push({
      id: randomUUID(),
      tenant_id: 't-1',
      released_at: null,
      expires_at: null,
      ...hold,
    });
    const upsert = jest.fn().mockResolvedValue({ id: 'ss-1' });
    const tx = {
      privacy_legal_holds: (memory.db as { privacy_legal_holds: unknown })
        .privacy_legal_holds,
      system_settings: { upsert },
      audit_logs: { create: jest.fn() },
    };
    const service = new SettingsDataPrivacyService(
      asPrisma({
        $transaction: (work: (client: typeof tx) => unknown) => work(tx),
      }),
    );
    return { service, upsert };
  };

  it('[AC3] a hold in force refuses the request and records nothing', async () => {
    const { service, upsert } = setup({});
    await expect(
      service.requestDataDeletion('t-1', 'u-1', {}),
    ).rejects.toMatchObject({ code: 'LOCALE.HOLD.ACTIVE', status: 409 });
    expect(upsert).not.toHaveBeenCalled();
  });

  it.each([
    ['a lifted hold', { released_at: new Date() }],
    ['an expired hold', { expires_at: new Date('2020-01-01') }],
    ["another tenant's hold", { tenant_id: 't-2' }],
  ])('[AC3][AC4] %s does not refuse the request', async (_name, hold) => {
    const { service, upsert } = setup(hold);
    await expect(
      service.requestDataDeletion('t-1', 'u-1', {}),
    ).resolves.toMatchObject({ status: 'pending' });
    expect(upsert).toHaveBeenCalledTimes(1);
  });
});
