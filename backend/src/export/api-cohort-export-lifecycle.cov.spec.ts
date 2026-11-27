import { ForbiddenException } from '@nestjs/common';
import { ApiCohortExportLifecycleController } from './api-cohort-export-lifecycle.controller';
import { isTerminalState, revokeDecision } from './api-cohort-export.helper';

const req = {
  user: { tenant_id: 't1', sub: 'u1' },
  authorizedRoles: ['admin'],
  organizationScope: { tenantWide: false, organizationIds: ['o1'] },
} as never;
const actor = {
  tenantId: 't1',
  actorId: 'u1',
  roles: ['admin'],
  scope: { tenantWide: false, organizationIds: ['o1'] },
};

function build() {
  const lifecycle = {
    cancel: jest.fn().mockResolvedValue('c'),
    revoke: jest.fn().mockResolvedValue('r'),
  };
  const retrievals = { readChunk: jest.fn() };
  return {
    lifecycle,
    retrievals,
    controller: new ApiCohortExportLifecycleController(
      lifecycle as never,
      retrievals as never,
    ),
  };
}

describe('ApiCohortExportLifecycleController', () => {
  it('cancel and revoke act for the derived actor on the named export', async () => {
    const { controller, lifecycle } = build();
    await expect(controller.cancel(req, 'e1', {} as never)).resolves.toBe('c');
    await expect(controller.revoke(req, 'e1', {} as never)).resolves.toBe('r');
    expect(lifecycle.cancel).toHaveBeenCalledWith(actor, 'e1');
    expect(lifecycle.revoke).toHaveBeenCalledWith(actor, 'e1');
  });

  it('refuses callers without an organization scope', () => {
    const { controller, lifecycle } = build();
    const unscoped = { user: { tenant_id: 't1', sub: 'u1' } } as never;
    expect(() => controller.cancel(unscoped, 'e1', {} as never)).toThrow(
      ForbiddenException,
    );
    expect(lifecycle.cancel).not.toHaveBeenCalled();
  });

  it('physical issue is refused by default (deny-by-default purpose)', () => {
    const { controller } = build();
    expect(() => controller.physicalIssue(req, 'e1', {} as never)).toThrow();
  });

  it('streams one chunk with no-store headers and the last-chunk flag', async () => {
    const { controller, retrievals } = build();
    const res = { setHeader: jest.fn(), send: jest.fn() };
    retrievals.readChunk.mockResolvedValueOnce({
      bytes: Buffer.from('ab'),
      last: true,
    });
    await controller.content(
      req,
      'e1',
      { retrieval_id: 'rv1', chunk: 3 } as never,
      res as never,
    );
    expect(retrievals.readChunk).toHaveBeenCalledWith(actor, 'e1', 'rv1', 3);
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(res.setHeader).toHaveBeenCalledWith('X-Export-Last-Chunk', 'true');
    expect(res.send).toHaveBeenCalledWith(Buffer.from('ab'));
    retrievals.readChunk.mockResolvedValueOnce({
      bytes: Buffer.from('c'),
      last: false,
    });
    await controller.content(
      req,
      'e1',
      { retrieval_id: 'rv1' } as never,
      res as never,
    );
    expect(retrievals.readChunk).toHaveBeenLastCalledWith(
      actor,
      'e1',
      'rv1',
      0,
    );
    expect(res.setHeader).toHaveBeenCalledWith('X-Export-Last-Chunk', 'false');
  });
});

describe('cohort export state helpers', () => {
  it('classifies terminal states and revoke decisions', () => {
    expect(isTerminalState('PURGED')).toBe(true);
    expect(isTerminalState('READY')).toBe(false);
    expect(revokeDecision('READY')).toBe('REVOKE');
    expect(revokeDecision('PARTIAL')).toBe('REVOKE');
    expect(revokeDecision('REVOKED_FOR_FUTURE_ACCESS')).toBe('ALREADY_REVOKED');
    expect(revokeDecision('GENERATING')).toBe('NOT_REVOCABLE');
  });
});
