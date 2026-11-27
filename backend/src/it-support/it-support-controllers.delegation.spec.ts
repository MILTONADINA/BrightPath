import { ItSupportController } from './it-support.controller';
import { IctDevicesController } from './devices/ict-devices.controller';
import { IctIntegrationChangesController } from './integration-changes/ict-integration-changes.controller';
import { IctServicesController } from './services/ict-services.controller';

/**
 * ICT routes derive tenant and actor only from the verified session, refuse
 * impersonated or tenant-less principals, require an idempotency key on every
 * mutation and refuse admin routes without a guard-attached school scope.
 */
const ID = '33333333-3333-3333-3333-333333333333';
const KEY = 'idem-key-0001';
const user = { sub: 'actor-1', tenant_id: 'tenant-1' };
const actor = { tenantId: 'tenant-1', actorId: 'actor-1' };
const scope = {
  tenantId: 'tenant-1',
  actorId: 'actor-1',
  organizationIds: ['org-1'],
};
const dto = { a: 1 } as never;

function svc(): Record<string, jest.Mock> {
  return new Proxy({} as Record<string, jest.Mock>, {
    get(t, k: string) {
      t[k] ??= jest.fn().mockResolvedValue({ via: k });
      return t[k];
    },
  });
}

describe('ItSupportController', () => {
  const s = svc();
  const ctrl = new ItSupportController(s as never);
  const req = { user } as never;
  it.each([
    ['getCapabilities', () => ctrl.getCapabilities(req), [actor]],
    ['getStats', () => ctrl.getStats(req), [actor]],
    [
      'listTickets',
      () => ctrl.listTickets(req, { limit: 5 } as never),
      [actor, { limit: 5 }],
    ],
    ['getTicket', () => ctrl.getTicket(req, ID), [actor, ID]],
    ['createTicket', () => ctrl.createTicket(req, dto), [actor, dto]],
    ['assignTicket', () => ctrl.assignTicket(req, ID, dto), [actor, ID, dto]],
    [
      'changeTicketStatus',
      () => ctrl.changeTicketStatus(req, ID, dto),
      [actor, ID, dto],
    ],
  ])('%s forwards the session actor', async (method, call, args) => {
    await expect(call()).resolves.toEqual({ via: method });
    expect(s[method]).toHaveBeenLastCalledWith(...args);
  });

  it('refuses an impersonated session before reaching the service', () => {
    const fresh = svc();
    const c = new ItSupportController(fresh as never);
    expect(() =>
      c.getStats({ user: { ...user, impersonationSessionId: 'imp' } } as never),
    ).toThrow();
    expect(() =>
      c.assignTicket({ user: { sub: 'x' } } as never, ID, dto),
    ).toThrow();
    expect(() =>
      c.changeTicketStatus(
        { user: { ...user, actorSub: 'other' } } as never,
        ID,
        dto,
      ),
    ).toThrow();
    expect(fresh.getStats).not.toHaveBeenCalled();
  });
});

describe('IctDevicesController', () => {
  const req = { user } as never;
  it('lists and reads custody events with the session actor', async () => {
    const s = svc();
    const c = new IctDevicesController(s as never);
    await expect(c.listDevices(req, { limit: 1 } as never)).resolves.toEqual({
      via: 'listDevices',
    });
    expect(s.listDevices).toHaveBeenCalledWith(actor, { limit: 1 });
    await c.listCustodyEvents(req, ID, {} as never);
    expect(s.listCustodyEvents).toHaveBeenCalledWith(actor, ID, {});
  });

  it('mutations accept the standard or legacy idempotency header', async () => {
    const s = svc();
    const c = new IctDevicesController(s as never);
    await c.registerDevice(req, dto, KEY);
    expect(s.registerDevice).toHaveBeenCalledWith(actor, dto);
    await c.correctCustody(req, ID, dto, undefined, KEY);
    expect(s.correctCustody).toHaveBeenCalledWith(actor, ID, dto);
  });

  it('mutations without an idempotency key are refused', () => {
    const s = svc();
    const c = new IctDevicesController(s as never);
    expect(() => c.registerDevice(req, dto)).toThrow();
    expect(() => c.correctCustody(req, ID, dto, '   ')).toThrow();
    expect(s.registerDevice).not.toHaveBeenCalled();
    expect(s.correctCustody).not.toHaveBeenCalled();
  });

  it('a session without tenant is refused', () => {
    const c = new IctDevicesController(svc() as never);
    expect(() =>
      c.listDevices({ user: { sub: 'a' } } as never, {} as never),
    ).toThrow();
  });
});

describe('IctIntegrationChangesController', () => {
  const req = { ictAdminScope: scope } as never;
  it('routes list/propose/review to changes and apply to the applier', async () => {
    const changes = svc();
    const applier = svc();
    const c = new IctIntegrationChangesController(
      changes as never,
      applier as never,
    );
    await c.list(req, { limit: 2 } as never);
    expect(changes.list).toHaveBeenCalledWith(scope, { limit: 2 });
    await c.propose(req, KEY, undefined, dto);
    expect(changes.propose).toHaveBeenCalledWith(scope, dto);
    await c.review(req, ID, undefined, KEY, dto);
    expect(changes.review).toHaveBeenCalledWith(scope, ID, dto);
    await expect(c.apply(req, ID, KEY, undefined, dto)).resolves.toEqual({
      via: 'apply',
    });
    expect(applier.apply).toHaveBeenCalledWith(scope, ID, dto);
  });

  it('refuses missing keys and missing scope', () => {
    const changes = svc();
    const c = new IctIntegrationChangesController(
      changes as never,
      svc() as never,
    );
    expect(() => c.propose(req, undefined, undefined, dto)).toThrow(
      'Idempotency-Key',
    );
    expect(() => c.review(req, ID, 'short', undefined, dto)).toThrow(
      'Idempotency-Key',
    );
    expect(() => c.apply(req, ID, undefined, undefined, dto)).toThrow(
      'Idempotency-Key',
    );
    expect(() =>
      c.list(
        { ictAdminScope: { ...scope, organizationIds: [] } } as never,
        {} as never,
      ),
    ).toThrow();
    expect(changes.propose).not.toHaveBeenCalled();
  });
});

describe('IctServicesController', () => {
  const req = { ictAdminScope: scope } as never;
  it('routes list/create/update with the guard scope', async () => {
    const s = svc();
    const c = new IctServicesController(s as never);
    await expect(c.list(req, {} as never)).resolves.toEqual({ via: 'list' });
    expect(s.list).toHaveBeenCalledWith(scope, {});
    await c.create(req, KEY, undefined, dto);
    expect(s.create).toHaveBeenCalledWith(scope, dto);
    await c.update(req, ID, undefined, KEY, dto);
    expect(s.update).toHaveBeenCalledWith(scope, ID, dto);
  });

  it('refuses mutations without a key and requests without scope', async () => {
    const s = svc();
    const c = new IctServicesController(s as never);
    await expect(c.create(req, undefined, undefined, dto)).rejects.toThrow(
      'Idempotency-Key',
    );
    await expect(c.update(req, ID, undefined, undefined, dto)).rejects.toThrow(
      'Idempotency-Key',
    );
    await expect(c.list({} as never, {} as never)).rejects.toThrow();
    expect(s.create).not.toHaveBeenCalled();
  });
});
