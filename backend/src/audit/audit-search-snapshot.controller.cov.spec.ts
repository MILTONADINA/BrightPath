import { UnauthorizedException } from '@nestjs/common';
import { AuditSearchSnapshotController } from './audit-search-snapshot.controller';

function build() {
  const service = {
    page: jest.fn().mockResolvedValue({ items: [] }),
    createSnapshot: jest.fn().mockResolvedValue({ id: 'snap' }),
  };
  return { controller: new AuditSearchSnapshotController(service as never), service };
}
const reqOf = (over: Record<string, unknown>) => over as never;

describe('AuditSearchSnapshotController caller binding', () => {
  it('binds a school administrator to own tenant and school scope, not as operator', async () => {
    const { controller, service } = build();
    const query = { limit: 10 } as never;
    await controller.search(
      query,
      reqOf({
        user: { sub: 'u1', tenant_id: 't1' },
        authorizedRoleRows: [{ role: 'school_admin', organization_id: 'org-1' }],
        organizationScope: { organizationIds: ['org-1'] },
      }),
    );
    expect(service.page).toHaveBeenCalledWith(
      { principalId: 'u1', tenantId: 't1', operator: false, organizationIds: ['org-1'] },
      query,
    );
  });

  it('treats a tenantless platform_admin with an unscoped role row as the global operator', async () => {
    const { controller, service } = build();
    const body = { filters: {} } as never;
    await expect(
      controller.createSnapshot(
        body,
        reqOf({
          user: { sub: 'op' },
          authorizedRoleRows: [{ role: 'platform_admin', organization_id: null }],
        }),
      ),
    ).resolves.toEqual({ id: 'snap' });
    expect(service.createSnapshot).toHaveBeenCalledWith(
      { principalId: 'op', tenantId: null, operator: true, organizationIds: [] },
      body,
    );
  });

  it('is never the operator when the JWT names a tenant or the platform row is school scoped', async () => {
    const { controller, service } = build();
    await controller.search(
      {} as never,
      reqOf({
        user: { sub: 'op', tenant_id: 't9' },
        authorizedRoleRows: [{ role: 'platform_admin', organization_id: null }],
      }),
    );
    expect(service.page.mock.calls[0][0]).toMatchObject({ operator: false, tenantId: 't9' });
    await controller.search(
      {} as never,
      reqOf({ user: { sub: 'op' }, authorizedRoleRows: [{ role: 'platform_admin', organization_id: 'org-1' }] }),
    );
    expect(service.page.mock.calls[1][0].operator).toBe(false);
    await controller.search({} as never, reqOf({ user: { sub: 'op' } }));
    expect(service.page.mock.calls[2][0].operator).toBe(false);
  });

  it('rejects a request with no authenticated actor before reaching the service', () => {
    const { controller, service } = build();
    expect(() => controller.search({} as never, reqOf({}))).toThrow(UnauthorizedException);
    expect(service.page).not.toHaveBeenCalled();
  });
});
