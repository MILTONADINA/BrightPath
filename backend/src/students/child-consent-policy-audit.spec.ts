import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import { ChildConsentPolicyController } from './child-consent-policy.controller';
import { DEFAULT_CHILD_CONSENT_POLICY } from './child-consent-policy.types';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';

/**
 * students-20: a change to the child-consent policy is a privileged
 * configuration change; its audit row commits in the same transaction
 * (INV-TRUTH-036 by extension; INV-SEC-010: no producer without a delivery
 * path). NEW-CLAUSE: a change to a tenant setting that decides which personal
 * data of minors the tenant may hold MUST write its audit row in the same
 * transaction, naming the actor, the tenant and the changed keys.
 */
function buildDb(opts: { existingId?: string; auditFails?: boolean } = {}) {
  const committed: string[] = [];
  const makeClient = (writes: string[]) => ({
    tenant_settings: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.existingId ? { id: opts.existingId } : null),
      create: jest.fn(async () => {
        writes.push('settings.create');
        return { id: 'setting-new' };
      }),
    },
    audit_logs: {
      create: jest.fn(async (a: { data: Record<string, unknown> }) => {
        if (opts.auditFails) throw new Error('audit insert failed');
        writes.push(`audit:${JSON.stringify(a.data)}`);
        return {};
      }),
    },
    $executeRaw: jest.fn(async () => {
      writes.push('settings.merge');
      return 1;
    }),
  });
  const root = makeClient(committed);
  const db = {
    ...root,
    // A write made through the transaction client commits only if the callback resolves.
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const pending: string[] = [];
      const result = await fn(makeClient(pending));
      committed.push(...pending);
      return result;
    },
  };
  return { db, committed };
}

describe('students-20: updatePolicy is an audited privileged change', () => {
  it('writes the audit row with the settings change, naming actor, tenant and keys', async () => {
    const { db, committed } = buildDb({ existingId: 'row-1' });
    await new ChildConsentPolicyService(asPrisma(db)).updatePolicy(
      'tenant-1',
      { enabled: true, minor_age_threshold: 16 },
      'admin-1',
    );
    const audit = committed.find((w) => w.startsWith('audit:'));
    expect(audit).toBeDefined();
    const row = JSON.parse((audit ?? '').slice('audit:'.length));
    expect(row).toMatchObject({
      tenant_id: 'tenant-1',
      user_id: 'admin-1',
      action: 'UPDATE',
      resource_type: 'ChildConsentPolicy',
      resource_id: 'row-1',
      status: 'success',
      changes: {
        fields: ['enabled', 'minor_age_threshold'],
        values: { enabled: true, minor_age_threshold: 16 },
      },
    });
    expect(committed).toContain('settings.merge');
  });

  it('audits the first save (row creation) too', async () => {
    const { db, committed } = buildDb();
    await new ChildConsentPolicyService(asPrisma(db)).updatePolicy(
      'tenant-1',
      { enabled: true },
      'admin-1',
    );
    expect(committed).toContain('settings.create');
    expect(
      committed.some((w) => w.includes('"resource_id":"setting-new"')),
    ).toBe(true);
  });

  it('commits nothing when the audit insert fails', async () => {
    const { db, committed } = buildDb({
      existingId: 'row-1',
      auditFails: true,
    });
    await expect(
      new ChildConsentPolicyService(asPrisma(db)).updatePolicy(
        'tenant-1',
        { enabled: false },
        'admin-1',
      ),
    ).rejects.toThrow('audit insert failed');
    expect(committed).toEqual([]);
  });

  it('the controller passes the authenticated actor and refuses a request without one', async () => {
    const service = new ChildConsentPolicyService(asPrisma({}));
    const updatePolicy = jest
      .spyOn(service, 'updatePolicy')
      .mockResolvedValue(DEFAULT_CHILD_CONSENT_POLICY);
    const controller = new ChildConsentPolicyController(service);
    // The policy is one row for the whole tenant, so only a tenant-wide caller
    // may change it (SEC-089 sweep of the shared settings table).
    const tenantWide = { tenantWide: true, organizationIds: [] };
    await controller.updatePolicy(
      {
        user: { sub: 'admin-1', tenant_id: 'tenant-1' },
        organizationScope: tenantWide,
      },
      { enabled: true },
    );
    expect(updatePolicy).toHaveBeenCalledWith(
      'tenant-1',
      { enabled: true },
      'admin-1',
    );
    await expect(
      controller.updatePolicy(
        { user: { tenant_id: 'tenant-1' }, organizationScope: tenantWide },
        { enabled: true },
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(updatePolicy).toHaveBeenCalledTimes(1);
  });

  it('a school-scoped administrator cannot change the tenant-wide policy', async () => {
    const service = new ChildConsentPolicyService(asPrisma({}));
    const updatePolicy = jest.spyOn(service, 'updatePolicy');
    const controller = new ChildConsentPolicyController(service);
    for (const organizationScope of [
      { tenantWide: false, organizationIds: ['school-a'] },
      undefined,
    ]) {
      await expect(
        controller.updatePolicy(
          {
            user: { sub: 'admin-1', tenant_id: 'tenant-1' },
            organizationScope,
          },
          { enabled: false },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    }
    expect(updatePolicy).not.toHaveBeenCalled();
  });
});
