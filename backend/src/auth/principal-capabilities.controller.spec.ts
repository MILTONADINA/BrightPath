import { ForbiddenException } from '@nestjs/common';
import { PrincipalCapabilitiesController } from './principal-capabilities.controller';

const actor = { tenantId: 't-1', principalId: 'p-1' };
const req = { principalActor: actor } as never;

describe('PrincipalCapabilitiesController', () => {
  const grants = {
    delegableSet: jest.fn().mockResolvedValue('set'),
    issue: jest.fn().mockResolvedValue('grant'),
  };
  const transitions = {
    revoke: jest.fn().mockResolvedValue('revoked'),
    reinstate: jest.fn().mockResolvedValue('reinstated'),
    narrow: jest.fn().mockResolvedValue('narrowed'),
  };
  const admin = {
    list: jest.fn().mockResolvedValue('page'),
    deliveries: jest.fn().mockResolvedValue('deliv'),
  };
  const ctl = new PrincipalCapabilitiesController(
    grants as never,
    transitions as never,
    admin as never,
  );

  it('passes the scope and school to the delegable set, defaulting school to null', async () => {
    await expect(
      ctl.delegable(req, {
        scope_kind: 'school',
        organization_id: 'o',
      } as never),
    ).resolves.toBe('set');
    expect(grants.delegableSet).toHaveBeenLastCalledWith(actor, 'school', 'o');
    await ctl.delegable(req, { scope_kind: 'tenant' } as never);
    expect(grants.delegableSet).toHaveBeenLastCalledWith(actor, 'tenant', null);
  });

  it('delegates grant writes and reads with the guard-resolved actor', async () => {
    const dto = { reason: 'r' } as never;
    await expect(ctl.issue(req, dto)).resolves.toBe('grant');
    await expect(
      ctl.list(req, { organization_id: 'o' } as never),
    ).resolves.toBe('page');
    await expect(ctl.revoke(req, 'g', dto)).resolves.toBe('revoked');
    await expect(ctl.reinstate(req, 'g', dto)).resolves.toBe('reinstated');
    await expect(ctl.narrow(req, 'g', dto)).resolves.toBe('narrowed');
    await expect(ctl.deliveries(req, 'g')).resolves.toBe('deliv');
    expect(grants.issue).toHaveBeenCalledWith(actor, dto);
    expect(admin.list).toHaveBeenCalledWith(actor, { organization_id: 'o' });
    expect(transitions.revoke).toHaveBeenCalledWith(actor, 'g', dto);
    expect(transitions.reinstate).toHaveBeenCalledWith(actor, 'g', dto);
    expect(transitions.narrow).toHaveBeenCalledWith(actor, 'g', dto);
    expect(admin.deliveries).toHaveBeenCalledWith(actor, 'g');
  });

  it('refuses every route when no actor was resolved', () => {
    expect(() => ctl.issue({} as never, {} as never)).toThrow(
      ForbiddenException,
    );
    expect(() => ctl.revoke({} as never, 'g', {} as never)).toThrow(
      ForbiddenException,
    );
    expect(grants.issue).toHaveBeenCalledTimes(1);
  });
});
