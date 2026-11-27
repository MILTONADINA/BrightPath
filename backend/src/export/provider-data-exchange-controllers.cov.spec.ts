import { ProviderDataExchangeController } from './provider-data-exchange.controller';
import { ProviderDataExchangeListController } from './provider-data-exchange-list.controller';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const ACTOR = '00000000-0000-4000-8000-0000000000a2';
const ID = '00000000-0000-4000-8000-0000000000a3';
const mk = (...names: string[]) =>
  Object.fromEntries(
    names.map((n) => [n, jest.fn().mockResolvedValue({ from: n })]),
  ) as Record<string, jest.Mock>;
const req = (extra: object = {}): any => ({
  user: { sub: ACTOR, tenant_id: TENANT },
  ...extra,
});

describe('ProviderDataExchangeController', () => {
  const recipients = mk('register');
  const submissions = mk('submit', 'get');
  const receipts = mk('record');
  const exports_ = mk('createSnapshot');
  const ctrl = new ProviderDataExchangeController(
    recipients as never,
    submissions as never,
    receipts as never,
    exports_ as never,
  );
  const dto: any = { intent_id: 'x' };

  it('uses authorizedRoles when present, passing actor and tenant first', async () => {
    const r = req({ authorizedRoles: ['admin'], userRoles: ['teacher'] });
    await expect(ctrl.registerRecipient(r, dto)).resolves.toEqual({
      from: 'register',
    });
    expect(recipients.register).toHaveBeenCalledWith(
      ACTOR,
      TENANT,
      ['admin'],
      dto,
    );
    await expect(ctrl.submit(r, dto)).resolves.toEqual({ from: 'submit' });
    expect(submissions.submit).toHaveBeenCalledWith(
      ACTOR,
      TENANT,
      ['admin'],
      dto,
    );
    await expect(ctrl.getSubmission(r, ID)).resolves.toEqual({ from: 'get' });
    expect(submissions.get).toHaveBeenCalledWith(ACTOR, TENANT, ['admin'], ID);
    await expect(ctrl.recordReceipt(r, ID, dto)).resolves.toEqual({
      from: 'record',
    });
    expect(receipts.record).toHaveBeenCalledWith(
      ACTOR,
      TENANT,
      ['admin'],
      ID,
      dto,
    );
    await expect(ctrl.createExportSnapshot(r, dto)).resolves.toEqual({
      from: 'createSnapshot',
    });
    expect(exports_.createSnapshot).toHaveBeenCalledWith(
      ACTOR,
      TENANT,
      ['admin'],
      dto,
    );
  });

  it('falls back to userRoles, then to no roles', async () => {
    await ctrl.submit(req({ userRoles: ['principal'] }), dto);
    expect(submissions.submit).toHaveBeenLastCalledWith(
      ACTOR,
      TENANT,
      ['principal'],
      dto,
    );
    await ctrl.submit(req(), dto);
    expect(submissions.submit).toHaveBeenLastCalledWith(ACTOR, TENANT, [], dto);
  });

  it('refuses a request with no tenant before reaching a service', () => {
    expect(() => ctrl.submit({ user: { sub: ACTOR } } as any, dto)).toThrow();
  });
});

describe('ProviderDataExchangeListController', () => {
  const lists = mk('recipients', 'submissions', 'exportSnapshots');
  const ctrl = new ProviderDataExchangeListController(lists as never);
  const q: any = { limit: 5 };

  it('delegates each list read with scoped identity and roles', async () => {
    const r = req({ authorizedRoles: ['admin'] });
    await expect(ctrl.recipients(r, q)).resolves.toEqual({
      from: 'recipients',
    });
    await expect(ctrl.submissions(r, q)).resolves.toEqual({
      from: 'submissions',
    });
    await expect(ctrl.exportSnapshots(r, q)).resolves.toEqual({
      from: 'exportSnapshots',
    });
    for (const n of ['recipients', 'submissions', 'exportSnapshots']) {
      expect(lists[n]).toHaveBeenCalledWith(ACTOR, TENANT, ['admin'], q);
    }
  });

  it('role fallbacks', async () => {
    await ctrl.recipients(req({ userRoles: ['principal'] }), q);
    expect(lists.recipients).toHaveBeenLastCalledWith(
      ACTOR,
      TENANT,
      ['principal'],
      q,
    );
    await ctrl.recipients(req(), q);
    expect(lists.recipients).toHaveBeenLastCalledWith(ACTOR, TENANT, [], q);
  });
});
