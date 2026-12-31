import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SyncRetainedReportController } from './sync-retained-report.controller';
import { TypedOperationIntakeController } from './typed-operation-intake.controller';
import { NativeOfflineJourneysController } from './native-offline-journeys.controller';
import { TypedOfflineOperationIntakeDto } from './dto/typed-operation.dto';

const T = '00000000-0000-4000-8000-0000000000a1';
const U = '00000000-0000-4000-8000-0000000000a2';
const O = '00000000-0000-4000-8000-0000000000a3';
const I = '00000000-0000-4000-8000-0000000000a4';

describe('SyncRetainedReportController', () => {
  const service = { read: jest.fn().mockResolvedValue({ r: 1 }) };
  const ctrl = new SyncRetainedReportController(
    {} as never,
    service as never,
  );
  const scope = { tenantWide: false, organizationIds: [O] };
  it('reads with tenant and principal from the JWT and a server clock', async () => {
    await expect(
      ctrl.read(
        {
          user: { sub: U, tenant_id: T },
          tenantId: T,
          organizationScope: scope,
        },
        { reportId: 'rep' },
      ),
    ).resolves.toEqual({ r: 1 });
    expect(service.read).toHaveBeenCalledWith(
      'rep',
      { tenantId: T, userId: U, scope },
      expect.any(Date),
    );
  });
  it('refuses a token without tenant', () => {
    service.read.mockClear();
    expect(() => ctrl.read({ user: { sub: U } }, { reportId: 'r' })).toThrow(
      'Tenant context required',
    );
    expect(service.read).not.toHaveBeenCalled();
  });
});

describe('TypedOperationIntakeController', () => {
  const svc = { intake: jest.fn().mockResolvedValue({ outcome: 'APPLIED' }) };
  const ctrl = new TypedOperationIntakeController(svc as never);
  const dto: any = { intent_id: I };
  const req = (headers: any, extra: object = {}): any => ({
    user: { sub: U, tenant_id: T },
    headers,
    ...extra,
  });
  beforeEach(() => svc.intake.mockClear());

  it('passes identity, roles and the role scope, with the standard header', async () => {
    const scope = { tenantWide: false, organizationIds: [O] };
    await ctrl.submit(
      req(
        { 'idempotency-key': 'k1' },
        { authorizedRoles: ['admin'], organizationScope: scope },
      ),
      dto,
    );
    expect(svc.intake).toHaveBeenCalledWith(dto, {
      tenant_id: T,
      actor_user_id: U,
      roles: ['admin'],
      role_scope: scope,
      idempotency_header: 'k1',
    });
  });
  it('falls back to the legacy header, array headers, and empty defaults', async () => {
    await ctrl.submit(req({ 'x-idempotency-key': 'legacy' }), dto);
    expect(svc.intake.mock.calls[0][1]).toMatchObject({
      idempotency_header: 'legacy',
      roles: [],
      role_scope: { tenantWide: false, organizationIds: [] },
    });
    await ctrl.submit(req({ 'idempotency-key': ['first', 'second'] }), dto);
    expect(svc.intake.mock.calls[1][1].idempotency_header).toBe('first');
    await ctrl.submit(req(undefined), dto);
    expect(svc.intake.mock.calls[2][1].idempotency_header).toBeUndefined();
  });
});

describe('NativeOfflineJourneysController', () => {
  const helper = {
    registerIntent: jest.fn().mockResolvedValue({ s: 'reg' }),
    readStatus: jest.fn().mockResolvedValue({ s: 'status' }),
  };
  const ctrl = new NativeOfflineJourneysController(helper as never);
  const req: any = { user: { sub: U, tenant_id: T } };

  it('registers an intent in the caller tenant and chosen school', async () => {
    const dto: any = { organization_id: O };
    await expect(ctrl.register(req, dto)).resolves.toEqual({ s: 'reg' });
    expect(helper.registerIntent).toHaveBeenCalledWith(
      { tenantId: T, organizationId: O, userId: U },
      dto,
    );
  });
  it('reads intent status scoped by tenant, school and user', async () => {
    await expect(
      ctrl.status(req, I, { organization_id: O } as any),
    ).resolves.toEqual({ s: 'status' });
    expect(helper.readStatus).toHaveBeenCalledWith(
      { tenantId: T, organizationId: O, userId: U },
      I,
    );
  });
  it('refuses a request without tenant', () => {
    expect(() =>
      ctrl.status({ user: { sub: U } } as any, I, {
        organization_id: O,
      } as any),
    ).toThrow();
    expect(helper.readStatus).toHaveBeenCalledTimes(1);
  });
  it('serves a bounded, sorted, cursor-paged error registry', () => {
    const first = ctrl.registry({ limit: 2 } as any);
    expect(first.items).toHaveLength(2);
    expect(first.items[0].code < first.items[1].code).toBe(true);
    expect(first.next_cursor).toBe(first.items[1].code);
    const next = ctrl.registry({ limit: 2, cursor: first.next_cursor! } as any);
    expect(next.items[0].code > first.items[1].code).toBe(true);
  });
});

describe('TypedOfflineOperationIntakeDto', () => {
  const good = {
    intent_id: I,
    catalogue_operation_id: 'attendance.mark.daily',
    idempotency_key: `attendance.mark.daily:${I}`,
    school_id: O,
    authored_version: 'v1',
    base_version: null,
    dependency_versions: { a: '1' },
    payload: { x: 1 },
    state: 'PENDING',
    recovery: 'RECONCILE',
  };
  const bad = async (patch: object) =>
    (
      await validate(
        plainToInstance(TypedOfflineOperationIntakeDto, { ...good, ...patch }),
      )
    ).map((e) => e.property);
  it('accepts a valid record with null or string base_version', async () => {
    expect(await bad({})).not.toContain('catalogue_operation_id');
    expect(
      await bad({ base_version: 'v0', reconcile_effect_id: I }),
    ).not.toContain('base_version');
  });
  it.each([
    ['catalogue_operation_id', { catalogue_operation_id: 'Table' }],
    ['intent_id', { intent_id: 'x' }],
    ['school_id', { school_id: 'x' }],
    ['authored_version', { authored_version: 'bad version!' }],
    ['base_version', { base_version: '' }],
    ['dependency_versions', { dependency_versions: 'x' }],
    ['payload', { payload: 3 }],
    ['state', { state: 'WHATEVER' }],
    ['recovery', { recovery: 'DELETE_ALL' }],
    ['reconcile_effect_id', { reconcile_effect_id: 'x' }],
  ])('rejects invalid %s', async (prop, patch) => {
    expect(await bad(patch)).toContain(prop);
  });
});
