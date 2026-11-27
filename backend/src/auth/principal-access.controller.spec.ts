jest.mock('./principal-exit-read.helper', () => ({
  listExitFences: jest.fn().mockResolvedValue({ items: [] }),
  readExitFence: jest.fn().mockResolvedValue({ id: 'f' }),
}));

import { ForbiddenException } from '@nestjs/common';
import { PrincipalAccessController } from './principal-access.controller';
import { listExitFences, readExitFence } from './principal-exit-read.helper';

const actor = { tenantId: 't-1', principalId: 'p-1' };
const req = { principalActor: actor } as never;

describe('PrincipalAccessController', () => {
  const admin = {
    check: jest.fn().mockResolvedValue('check'),
    composerOptions: jest.fn().mockResolvedValue('opts'),
    compose: jest.fn().mockResolvedValue('role'),
    scheduleExit: jest.fn().mockResolvedValue('fence'),
  };
  const prisma = {};
  const ctl = new PrincipalAccessController(admin as never, prisma as never);

  it('delegates each admin operation with the guard-resolved actor', async () => {
    await expect(ctl.check(req, { operation_id: 'x' } as never)).resolves.toBe(
      'check',
    );
    await expect(
      ctl.composerOptions(req, { organization_id: 'o' } as never),
    ).resolves.toBe('opts');
    await expect(ctl.compose(req, {} as never)).resolves.toBe('role');
    await expect(ctl.scheduleExit(req, {} as never)).resolves.toBe('fence');
    expect(admin.check).toHaveBeenCalledWith(actor, { operation_id: 'x' });
    expect(admin.composerOptions).toHaveBeenCalledWith(actor, 'o');
  });

  it('scopes exit reads to the actor tenant and requested school', async () => {
    await ctl.listExits(req, { organization_id: 'o' } as never);
    expect(listExitFences).toHaveBeenCalledWith(
      prisma,
      { tenantId: 't-1', organizationId: 'o' },
      { organization_id: 'o' },
    );
    await expect(
      ctl.readExit(req, 'f', { organization_id: 'o' } as never),
    ).resolves.toEqual({ id: 'f' });
    expect(readExitFence).toHaveBeenCalledWith(
      prisma,
      { tenantId: 't-1', organizationId: 'o' },
      'f',
    );
  });

  it('refuses when no actor was resolved', () => {
    expect(() => ctl.check({} as never, {} as never)).toThrow(
      ForbiddenException,
    );
  });
});
