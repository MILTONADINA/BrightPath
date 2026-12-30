import 'reflect-metadata';
import { TertiaryAttendanceExceptionsController } from './tertiary-attendance-exceptions.controller';
import * as helper from './tertiary-attendance-decisions.helper';

jest.mock('./tertiary-attendance-decisions.helper', () => ({
  ...jest.requireActual('./tertiary-attendance-decisions.helper'),
  resolveTertiaryActor: jest.fn(),
}));

const prisma = { tag: 'prisma' };
const actor = { tenantId: 't-1', userId: 'u-1', organizationId: 'o-1' };

function buildServices() {
  const calls: Array<{ prop: string; args: unknown[] }> = [];
  const proxy = new Proxy(
    {},
    {
      get: (_t, prop: string) =>
        prop === 'then'
          ? undefined
          : jest.fn(async (...args: unknown[]) => {
              calls.push({ prop, args });
              return { served: prop };
            }),
    },
  );
  return { proxy, calls };
}

describe('TertiaryAttendanceExceptionsController (delegation)', () => {
  const methods = Object.getOwnPropertyNames(
    TertiaryAttendanceExceptionsController.prototype,
  ).filter((m) => m !== 'constructor');

  beforeEach(() => {
    (helper.resolveTertiaryActor as jest.Mock)
      .mockReset()
      .mockResolvedValue(actor);
  });

  it('declares route methods', () => {
    expect(methods.length).toBeGreaterThan(0);
  });

  it.each(methods)(
    '%s resolves the session actor and delegates with it first',
    async (method) => {
      const { proxy, calls } = buildServices();
      const arity = (
        Reflect.getMetadata(
          'design:paramtypes',
          TertiaryAttendanceExceptionsController,
        ) as unknown[]
      ).length;
      const ctrl = new (TertiaryAttendanceExceptionsController as any)(
        prisma,
        ...Array(arity - 1).fill(proxy),
      );
      const req = { user: { sub: 'u-1', tenant_id: 't-1' } };
      const dto = { dto: true };
      const result = await (ctrl as any)[method](req, 'id-1', dto);
      expect(helper.resolveTertiaryActor).toHaveBeenCalledWith(prisma, req);
      expect(calls).toHaveLength(1);
      expect(calls[0].args[0]).toBe(actor);
      expect(result).toEqual({ served: calls[0].prop });
    },
  );

  it.each(methods)(
    '%s propagates actor-resolution denial without calling the service',
    async (method) => {
      const { proxy, calls } = buildServices();
      const arity = (
        Reflect.getMetadata(
          'design:paramtypes',
          TertiaryAttendanceExceptionsController,
        ) as unknown[]
      ).length;
      const ctrl = new (TertiaryAttendanceExceptionsController as any)(
        prisma,
        ...Array(arity - 1).fill(proxy),
      );
      (helper.resolveTertiaryActor as jest.Mock).mockRejectedValue(
        new Error('no scope'),
      );
      await expect((ctrl as any)[method]({}, 'id-1', {})).rejects.toThrow(
        'no scope',
      );
      expect(calls).toHaveLength(0);
    },
  );
});
