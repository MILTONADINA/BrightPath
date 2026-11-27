import 'reflect-metadata';
import {
  type ExecutionContext,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ReleaseOperationAdmissionGuard } from './release-operation-admission.guard';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import { RELEASE_OPERATION_KEY } from '../decorators/release-operation.decorator';
import { resolveAuthenticatedTenantId } from './subscription-tenant-resolver';

jest.mock('./subscription-tenant-resolver', () => ({
  resolveAuthenticatedTenantId: jest.fn(),
}));

const resolveTenant = resolveAuthenticatedTenantId as jest.Mock;
const handler = () => undefined;
class Cls {}

function ctx(
  type = 'http',
  request: object = { headers: { 'x-tenant-id': 'attacker' } },
) {
  return {
    getType: () => type,
    getHandler: () => handler,
    getClass: () => Cls,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function build(meta: Record<string, unknown>, decide = jest.fn()) {
  const reflector = {
    getAllAndOverride: jest.fn((key: string) => meta[key]),
  };
  const admission = { decideForTenant: decide };
  const prisma = {};
  const guard = new ReleaseOperationAdmissionGuard(
    reflector as never,
    admission as never,
    prisma as never,
  );
  const warn = jest
    .spyOn((guard as never as { logger: { warn: () => void } }).logger, 'warn')
    .mockImplementation();
  return { guard, decide, warn, prisma };
}

describe('ReleaseOperationAdmissionGuard', () => {
  const env = { ...process.env };
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    resolveTenant.mockReset();
  });
  afterEach(() => {
    process.env = { ...env };
  });

  it('changes nothing outside a release-restricted runtime', async () => {
    process.env.NODE_ENV = 'test';
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    const { guard, decide } = build({});
    await expect(guard.canActivate(ctx())).resolves.toBe(true);
    expect(decide).not.toHaveBeenCalled();
  });

  it('lets a marked tenant-data-free probe through without admission', async () => {
    const { guard, decide } = build({ [RELEASE_AUTHORITY_PROBE_KEY]: true });
    await expect(guard.canActivate(ctx())).resolves.toBe(true);
    expect(resolveTenant).not.toHaveBeenCalled();
    expect(decide).not.toHaveBeenCalled();
  });

  it('admits a marked operation for the verified principal tenant, never a header tenant', async () => {
    resolveTenant.mockResolvedValue('tenant-verified');
    const decide = jest.fn().mockResolvedValue({ admitted: true });
    const { guard, prisma } = build(
      { [RELEASE_OPERATION_KEY]: 'fees.invoice.read' },
      decide,
    );
    const request = { headers: { 'x-tenant-id': 'attacker' } };
    await expect(guard.canActivate(ctx('http', request))).resolves.toBe(true);
    expect(resolveTenant).toHaveBeenCalledWith(prisma, request);
    expect(decide).toHaveBeenCalledWith('tenant-verified', 'fees.invoice.read');
  });

  async function refused(
    meta: Record<string, unknown>,
    opts: { type?: string; decide?: jest.Mock } = {},
  ) {
    const { guard, decide, warn } = build(meta, opts.decide);
    const err = await guard
      .canActivate(ctx(opts.type))
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ServiceUnavailableException);
    expect((err as ServiceUnavailableException).getResponse()).toMatchObject({
      statusCode: 503,
      code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    });
    return { decide, warnMsg: warn.mock.calls[0]?.[0] as string };
  }

  it('refuses a non-http context before any lookup', async () => {
    const { warnMsg } = await refused(
      { [RELEASE_OPERATION_KEY]: 'a.b' },
      { type: 'rpc' },
    );
    expect(warnMsg).toBe('Release admission refused (NON_HTTP_CONTEXT).');
    expect(resolveTenant).not.toHaveBeenCalled();
  });

  it.each([undefined, '', 'Bad Id', 42, 'X'.repeat(3)])(
    'refuses an unmarked or malformed operation id %p',
    async (id) => {
      const { warnMsg, decide } = await refused({
        [RELEASE_OPERATION_KEY]: id,
      });
      expect(warnMsg).toBe('Release admission refused (OPERATION_UNMARKED).');
      expect(resolveTenant).not.toHaveBeenCalled();
      expect(decide).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, '', null, 7])(
    'refuses an unverified tenant %p',
    async (tenant) => {
      resolveTenant.mockResolvedValue(tenant);
      const { warnMsg, decide } = await refused({
        [RELEASE_OPERATION_KEY]: 'a.b',
      });
      expect(warnMsg).toBe('Release admission refused (TENANT_UNVERIFIED).');
      expect(decide).not.toHaveBeenCalled();
    },
  );

  it('distinguishes unavailable authority from a non-admitted operation', async () => {
    resolveTenant.mockResolvedValue('t1');
    const unavailable = await refused(
      { [RELEASE_OPERATION_KEY]: 'a.b' },
      {
        decide: jest.fn().mockResolvedValue({
          admitted: false,
          code: 'RELEASE.AUTHORITY.UNAVAILABLE',
        }),
      },
    );
    expect(unavailable.warnMsg).toBe(
      'Release admission refused (AUTHORITY_UNAVAILABLE).',
    );
    const notAdmitted = await refused(
      { [RELEASE_OPERATION_KEY]: 'a.b' },
      {
        decide: jest.fn().mockResolvedValue({ admitted: false, code: 'OTHER' }),
      },
    );
    expect(notAdmitted.warnMsg).toBe(
      'Release admission refused (OPERATION_NOT_ADMITTED).',
    );
  });

  it('only literal admitted === true admits', async () => {
    resolveTenant.mockResolvedValue('t1');
    const r = await refused(
      { [RELEASE_OPERATION_KEY]: 'a.b' },
      { decide: jest.fn().mockResolvedValue({ admitted: 'yes' }) },
    );
    expect(r.warnMsg).toContain('OPERATION_NOT_ADMITTED');
  });

  it('fails closed, without logging error text, when the resolver or decision throws', async () => {
    resolveTenant.mockRejectedValue(new Error('jwks down for user-123'));
    const first = await refused({ [RELEASE_OPERATION_KEY]: 'a.b' });
    expect(first.warnMsg).toBe('Release admission refused (ADMISSION_ERROR).');
    expect(first.warnMsg).not.toContain('user-123');
    resolveTenant.mockResolvedValue('t1');
    const second = await refused(
      { [RELEASE_OPERATION_KEY]: 'a.b' },
      { decide: jest.fn().mockRejectedValue(new Error('boom')) },
    );
    expect(second.warnMsg).toContain('ADMISSION_ERROR');
  });
});
