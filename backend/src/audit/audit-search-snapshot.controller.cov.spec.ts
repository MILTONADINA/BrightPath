import { UnauthorizedException } from '@nestjs/common';
import { AuditSearchSnapshotController } from './audit-search-snapshot.controller';

function build() {
  const service = {
    page: jest.fn().mockResolvedValue({ items: [] }),
    createSnapshot: jest.fn().mockResolvedValue({ id: 'snap' }),
  };
  return {
    controller: new AuditSearchSnapshotController(service as never),
    service,
  };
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
        authorizedRoleRows: [
          { role: 'school_admin', organization_id: 'org-1' },
        ],
        organizationScope: { organizationIds: ['org-1'] },
      }),
    );
    expect(service.page).toHaveBeenCalledWith(
      {
        principalId: 'u1',
        tenantId: 't1',
        operator: false,
        organizationIds: ['org-1'],
      },
      query,
    );
  });

  it('OWNER-GRANT-001 binds the operator lane only from the guard (live PLATFORM grant), never from a role row', async () => {
    const { controller, service } = build();
    const body = { filters: {} } as never;
    await expect(
      controller.createSnapshot(
        body,
        reqOf({ user: { sub: 'op' }, auditSearchOperator: true }),
      ),
    ).resolves.toEqual({ id: 'snap' });
    expect(service.createSnapshot).toHaveBeenCalledWith(
      {
        principalId: 'op',
        tenantId: null,
        operator: true,
        organizationIds: [],
      },
      body,
    );
  });

  it('OWNER-GRANT-001 a platform_admin role row alone is never the operator; the school lane carries the granted schools', async () => {
    const { controller, service } = build();
    await controller.search(
      {} as never,
      reqOf({
        user: { sub: 'op' },
        authorizedRoleRows: [{ role: 'platform_admin', organization_id: null }],
      }),
    );
    expect(service.page.mock.calls[0][0].operator).toBe(false);
    await controller.search(
      {} as never,
      reqOf({
        user: { sub: 'a1', tenant_id: 't9' },
        auditSearchOperator: false,
        organizationScope: { organizationIds: ['s1'] },
      }),
    );
    expect(service.page.mock.calls[1][0]).toEqual({
      principalId: 'a1',
      tenantId: 't9',
      operator: false,
      organizationIds: ['s1'],
    });
  });

  it('rejects a request with no authenticated actor before reaching the service', () => {
    const { controller, service } = build();
    expect(() => controller.search({} as never, reqOf({}))).toThrow(
      UnauthorizedException,
    );
    expect(service.page).not.toHaveBeenCalled();
  });
});
