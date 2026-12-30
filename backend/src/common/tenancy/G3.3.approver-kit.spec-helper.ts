/**
 * INV-TENANCY-099: what the rows decided by a school-named approver share. The
 * module under proof is compiled by Nest, so the deciding class and its binding
 * are the shipped ones; the grant double applies the where the backend sends.
 */
import { HttpException, type Type } from '@nestjs/common';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  FOREIGN,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { RolesGuard } from '../../auth/roles.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../errors/domain.exception';
import {
  routeContext,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  liveSnapshotPrisma,
  SESSION_ID,
} from './G3.3.row-kit.spec-helper';

/** 'ADMIT...' from `run`, else the refusal as '<status> <code>'. */
export async function answer(run: () => Promise<string>): Promise<string> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof DomainException)
      return `${error.getStatus()} ${error.code}`;
    if (!(error instanceof HttpException)) throw error;
    const body = error.getResponse();
    const code =
      typeof body === 'object' && 'code' in body ? ` ${String(body.code)}` : '';
    return `${error.getStatus()}${code}`;
  }
}

/** The authenticated request of one person; impersonation adds the actor. */
export function personRequest(
  route: CompiledRoute,
  sub: string,
  impersonated = false,
) {
  return {
    method: route.binding.split(' ')[0],
    user: {
      sub,
      tenant_id: TENANT,
      sessionId: SESSION_ID,
      ...(impersonated && {
        actorSub: 'support-admin',
        impersonationSessionId: 'imp-1',
      }),
    },
    headers: {},
    params: {},
    query: {},
    body: {},
  };
}

/** Live role rows for the real RolesGuard. */
export function roleWorld(rows: Record<string, unknown>[]) {
  return liveSnapshotPrisma(TENANT, {
    user_roles: table(rows, []),
    organizations: table(
      [SCHOOL, SIBLING].map((id) => ({
        id,
        tenant_id: TENANT,
        type: 'school',
        is_active: true,
        archived_at: null,
      })),
      [],
    ),
    schools: table([], []),
  });
}

/** Runs the real RolesGuard, which puts the school scope on the request. */
export async function passRoles(
  route: CompiledRoute,
  rows: Record<string, unknown>[],
  req: Record<string, unknown>,
): Promise<void> {
  const guard = await fromModule(RolesGuard, roleWorld(rows));
  await guard.canActivate(routeContext(route, req));
}

/** The operational-school question, answered for the tenant's two schools. */
export function schoolDirectory() {
  return {
    findFirst: (args: { where: { tenant_id?: unknown; id?: unknown } }) =>
      Promise.resolve(
        args.where.tenant_id === TENANT &&
          [SCHOOL, SIBLING].includes(String(args.where.id))
          ? { id: args.where.id }
          : null,
      ),
  };
}

export type Nomination = 'here' | 'none' | 'elsewhere' | 'foreign' | 'revoked';

/** The grant double with one nomination of the person in the named state. */
export function approverWorld(family: string, state: Nomination) {
  const w = world();
  if (state === 'none') return w;
  const grant = w.nominated({
    operations: [approverOperation(family)],
    ...(state === 'elsewhere' && { organization_id: SIBLING }),
    ...(state === 'foreign' && { tenant_id: FOREIGN }),
  });
  if (state === 'revoked')
    w.db.access_grant_revocations.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: grant.id,
    });
  return w;
}

/**
 * The compiled module over `prisma`; everything outside `inside` is a stub.
 * The returned resolver builds request-scoped providers for one request.
 */
export async function inModule(
  imported: Type<unknown>,
  inside: RegExp,
  prisma: object,
  request: object,
  stubbed: Type<unknown>[] = [],
) {
  let builder = Test.createTestingModule({ imports: [imported] })
    .useMocker((token) =>
      inside.test(typeof token === 'function' ? token.name : String(token))
        ? undefined
        : {},
    )
    .overrideProvider(PrismaService)
    .useValue(prisma);
  for (const provider of stubbed)
    builder = builder.overrideProvider(provider).useValue({});
  const module = await builder.compile();
  const context = ContextIdFactory.create();
  module.registerRequestByContextId(request, context);
  return {
    resolve: <T>(token: Type<T> | symbol) =>
      module.resolve<T>(token, context, { strict: false }),
    close: () => module.close(),
  };
}
