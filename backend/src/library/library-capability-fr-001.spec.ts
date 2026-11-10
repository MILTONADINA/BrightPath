import 'reflect-metadata';
import { ExecutionContext, Logger } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import {
  LIBRARY_CAPABILITIES,
  type LibraryCapability,
} from '../common/capabilities/library.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LIBRARY_CAPABILITY_KEY,
  LibraryCapabilityGuard,
  RequireLibraryCapability,
  type LibraryCapabilityGrantSource,
} from './library-capability.guard';
import { LibraryModule } from './library.module';
import { LibraryResourcesController } from './library-resources.controller';

/**
 * FR-001 / FR-007: a library operation is authorised by a granted capability,
 * never by a role label. Grants are deny-by-default (OWNER-GRANT-001): with no
 * grant source bound every capability-gated operation refuses.
 */
class Probe {
  @RequireLibraryCapability('library.loan.commit')
  gated() {
    return undefined;
  }

  ungated() {
    return undefined;
  }
}

const TENANT = 'tenant-cap-guard';
const ACTOR = 'actor-cap-guard';

function context(
  handler: () => unknown,
  user: Record<string, unknown> | null = {
    sub: ACTOR,
    tenant_id: TENANT,
    roles: ['admin', 'librarian'],
  },
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => Probe,
    switchToHttp: () => ({ getRequest: () => ({ user: user ?? undefined }) }),
  } as unknown as ExecutionContext;
}

function source(granted: LibraryCapability[]): LibraryCapabilityGrantSource {
  return { grantedCapabilities: jest.fn().mockResolvedValue(granted) };
}

describe('FR-001 library capability guard', () => {
  const reflector = new Reflector();
  const probe = new Probe();

  it('FR-001 lets a route with no declared capability through (reads rely on role scope)', async () => {
    const guard = new LibraryCapabilityGuard(reflector, source([]));
    await expect(guard.canActivate(context(probe.ungated))).resolves.toBe(true);
  });

  it('FR-001 admits a principal holding the declared capability and asks the grant source for that tenant and actor', async () => {
    const grants = source(['library.loan.commit']);
    const guard = new LibraryCapabilityGuard(reflector, grants);
    await expect(guard.canActivate(context(probe.gated))).resolves.toBe(true);
    expect(grants.grantedCapabilities).toHaveBeenCalledWith(TENANT, ACTOR);
  });

  it('FR-001 an admin and librarian role never satisfies the capability: no grant means refusal', async () => {
    const guard = new LibraryCapabilityGuard(reflector, source([]));
    const failure = await guard
      .canActivate(context(probe.gated))
      .catch((err: unknown) => err);
    expect(failure).toBeInstanceOf(DomainException);
    expect(failure).toMatchObject({
      code: ErrorCode.LIBRARY_CAPABILITY_REQUIRED,
    });
    expect((failure as DomainException).getStatus()).toBe(403);
  });

  it('FR-001 with no grant source bound the guard fails closed and never consults a role', async () => {
    const guard = new LibraryCapabilityGuard(reflector);
    await expect(guard.canActivate(context(probe.gated))).rejects.toMatchObject(
      { code: ErrorCode.LIBRARY_CAPABILITY_REQUIRED },
    );
  });

  it('FR-001 a principal without tenant or subject is refused without consulting the grant source', async () => {
    const grants = source(['library.loan.commit']);
    const guard = new LibraryCapabilityGuard(reflector, grants);
    await expect(
      guard.canActivate(context(probe.gated, { sub: ACTOR })),
    ).rejects.toMatchObject({ code: ErrorCode.LIBRARY_CAPABILITY_REQUIRED });
    await expect(
      guard.canActivate(context(probe.gated, null)),
    ).rejects.toMatchObject({ code: ErrorCode.LIBRARY_CAPABILITY_REQUIRED });
    expect(grants.grantedCapabilities).not.toHaveBeenCalled();
  });

  it('FR-001 a denial is logged by capability name only, never by tenant or actor id', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const guard = new LibraryCapabilityGuard(reflector, source([]));
    await guard.canActivate(context(probe.gated)).catch(() => undefined);
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain('library.loan.commit');
    expect(logged).not.toContain(TENANT);
    expect(logged).not.toContain(ACTOR);
    warn.mockRestore();
  });
});

describe('FR-001 FR-007 every library mutation declares exactly one vocabulary capability', () => {
  const HTTP_READ = 0;
  const controllers = Reflect.getMetadata(
    'controllers',
    LibraryModule,
  ) as Array<new (...args: never[]) => object>;

  function mutationHandlers() {
    return controllers
      .filter((ctor) => ctor !== LibraryResourcesController)
      .flatMap((ctor) =>
        Object.getOwnPropertyNames(ctor.prototype)
          .filter((name) => name !== 'constructor')
          .map((name) => ({
            controller: ctor.name,
            name,
            handler: (ctor.prototype as Record<string, object>)[name],
          }))
          .filter(({ handler }) =>
            Reflect.hasMetadata(METHOD_METADATA, handler),
          )
          .filter(
            ({ handler }) =>
              (Reflect.getMetadata(METHOD_METADATA, handler) as number) !==
              HTTP_READ,
          ),
      );
  }

  // The legacy fine pay and waive routes are denied outright (FR-021), so they
  // have no capability that could ever open them.
  const DENIED_LEGACY = new Set([
    'LibraryFinesController.payFine',
    'LibraryFinesController.waiveFine',
  ]);

  it('FR-001 every non-read handler declares a capability from the vocabulary', () => {
    const handlers = mutationHandlers().filter(
      ({ controller, name }) => !DENIED_LEGACY.has(`${controller}.${name}`),
    );
    expect(handlers.length).toBeGreaterThan(20);
    for (const { controller, name, handler } of handlers) {
      const capability = Reflect.getMetadata(
        LIBRARY_CAPABILITY_KEY,
        handler,
      ) as LibraryCapability | undefined;
      expect({ handler: `${controller}.${name}`, capability }).toEqual({
        handler: `${controller}.${name}`,
        capability: expect.stringMatching(/^library\./),
      });
      expect(LIBRARY_CAPABILITIES).toContain(capability);
    }
  });

  it('FR-007 every capability in the vocabulary guards at least one operation, including library.loss.correct', () => {
    const used = new Set(
      mutationHandlers().map(({ handler }) =>
        Reflect.getMetadata(LIBRARY_CAPABILITY_KEY, handler),
      ),
    );
    for (const capability of LIBRARY_CAPABILITIES) {
      expect(used).toContain(capability);
    }
  });
});
