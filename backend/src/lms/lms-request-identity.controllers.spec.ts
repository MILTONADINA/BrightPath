import 'reflect-metadata';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { LmsMaterialsWriteController } from './lms-materials-write.controller';
import { LmsMaterialsController } from './lms-materials.controller';
import { MaterialProgressController } from './material-progress.controller';
import { LmsContentConfigController } from './lms-content-config.controller';
import { LmsMaterialContentController } from './lms-material-content.controller';
import { LmsMaterialPublicationController } from './lms-material-publication.controller';

/**
 * Fail-closed request identity for the lms controllers: a request without a
 * tenant must be refused with 403, and one without an actor with 401, before
 * any service (Prisma runs as service_role and bypasses RLS) is touched.
 */
type Ctor = new (...deps: unknown[]) => object;
type Case = [ctrl: Ctor, handler: string];

/** Every property access yields another stub; any call fails the test. */
function strictStub(): unknown {
  const fail = (): never => {
    throw new Error('service must not be called without request identity');
  };
  return new Proxy(fail, { get: () => strictStub(), apply: fail });
}

function build(ctrl: Ctor): object {
  const deps = (Reflect.getMetadata('design:paramtypes', ctrl) ??
    []) as unknown[];
  return new ctrl(...deps.map(() => strictStub()));
}

/** Arguments with `request` ONLY in the @Req()/@Request() slot. */
function argsWith(ctrl: Ctor, handler: string, request: object): unknown[] {
  const meta = Reflect.getMetadata(ROUTE_ARGS_METADATA, ctrl, handler) as
    Record<string, { index: number }> | undefined;
  const key = Object.keys(meta ?? {}).find((k) =>
    k.startsWith(`${RouteParamtypes.REQUEST}:`),
  );
  if (!meta || !key) throw new Error(`${handler} has no @Req() slot`);
  const size = Math.max(...Object.values(meta).map((m) => m.index)) + 1;
  const args: unknown[] = Array.from({ length: size }, () => undefined);
  for (const [k, { index }] of Object.entries(meta)) {
    if (k.startsWith(`${RouteParamtypes.BODY}:`)) args[index] = {};
  }
  args[meta[key].index] = request;
  return args;
}

function invoke(ctrl: Ctor, handler: string, request: object) {
  const fn = (ctrl.prototype as Record<string, unknown>)[handler] as (
    ...a: unknown[]
  ) => unknown;
  return Promise.resolve().then(() =>
    Reflect.apply(fn, build(ctrl), argsWith(ctrl, handler, request)),
  );
}

const label = ([ctrl, handler]: Case) => `${ctrl.name}.${handler}`;

/** Handlers that read the tenant: refuse with 403 when absent. */
const TENANT_CASES: Case[] = [
  [LmsMaterialPublicationController, 'review'],
  [LmsMaterialPublicationController, 'publish'],
  [LmsMaterialPublicationController, 'withdraw'],
  [LmsMaterialContentController, 'read'],
  [LmsMaterialContentController, 'versions'],
  [LmsContentConfigController, 'capabilities'],
  [LmsContentConfigController, 'validateExternalResource'],
  [LmsMaterialsWriteController, 'editDraft'],
  [LmsMaterialsController, 'deleteMaterial'],
];

/** Handlers that read the actor: refuse with 401 when absent. */
const ACTOR_CASES: Case[] = [
  [LmsMaterialPublicationController, 'review'],
  [LmsMaterialPublicationController, 'publish'],
  [LmsMaterialPublicationController, 'withdraw'],
  [LmsMaterialContentController, 'read'],
  [LmsMaterialContentController, 'versions'],
  [LmsMaterialsWriteController, 'editDraft'],
  [LmsMaterialsController, 'deleteMaterial'],
  [MaterialProgressController, 'track'],
];

/**
 * Feature 66 FR-008 / FR-009 / US-66.5: material files are off in release 1.
 * These handlers answer the single registered disabled-operation response
 * (404 RELEASE.OPERATION.DISABLED) whatever identity the request carries, and
 * never reach a service (so no signed URL or storage delete can happen).
 */
const FILES_OFF_CASES: Case[] = [
  [LmsMaterialsWriteController, 'getDownloadUrl'],
  [LmsMaterialsController, 'deleteMaterialFile'],
];

const IDENTITIES = [
  [
    'no tenant',
    { organizationScope: { tenantWide: true }, user: { sub: 'actor-1' } },
  ],
  [
    'no actor',
    {
      organizationScope: { tenantWide: true },
      user: { tenant_id: 'tenant-1' },
    },
  ],
  [
    'a full identity',
    {
      organizationScope: { tenantWide: true },
      user: { sub: 'actor-1', tenant_id: 'tenant-1' },
    },
  ],
] as const;

describe('lms request identity (controllers)', () => {
  it.each(
    FILES_OFF_CASES.flatMap((c) =>
      IDENTITIES.map(([who, req]) => [label(c), who, c[0], c[1], req] as const),
    ),
  )(
    '%s answers 404 RELEASE.OPERATION.DISABLED with %s (files off)',
    async (_name, _who, ctrl, handler, req) => {
      const fn = (ctrl.prototype as Record<string, unknown>)[handler] as object;
      expect(Reflect.getMetadata(PATH_METADATA, fn)).toBeDefined();
      await expect(invoke(ctrl, handler, req)).rejects.toMatchObject({
        status: 404,
        code: 'RELEASE.OPERATION.DISABLED',
      });
    },
  );

  it.each([...TENANT_CASES, ...ACTOR_CASES])(
    '%s is a routed handler',
    (...c) => {
      const fn = (c[0].prototype as Record<string, unknown>)[c[1]] as object;
      expect(Reflect.getMetadata(PATH_METADATA, fn)).toBeDefined();
      expect(Reflect.getMetadata(METHOD_METADATA, fn)).toBeDefined();
    },
  );

  it.each(TENANT_CASES.map((c) => [label(c), ...c] as const))(
    '%s refuses a request without a tenant with 403',
    async (_name, ctrl, handler) => {
      await expect(
        invoke(ctrl, handler, {
          organizationScope: { tenantWide: true },
          user: { sub: 'actor-1' },
        }),
      ).rejects.toMatchObject({
        status: 403,
        message: 'Tenant context required',
      });
    },
  );

  it.each(ACTOR_CASES.map((c) => [label(c), ...c] as const))(
    '%s refuses a request without an actor with 401',
    async (_name, ctrl, handler) => {
      await expect(
        invoke(ctrl, handler, {
          organizationScope: { tenantWide: true },
          user: { tenant_id: 'tenant-1' },
        }),
      ).rejects.toMatchObject({
        status: 401,
        message: 'Authenticated actor required',
      });
    },
  );
});
