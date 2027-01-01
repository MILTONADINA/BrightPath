/** INV-TENANCY-099: the department means rows (feature 01 FR-026). The decider
 * is the live headship at the server-resolved leaf school; no role or grant.
 */
import { randomUUID } from 'node:crypto';
import { HttpException } from '@nestjs/common';
import type { Request } from 'express';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { DepartmentMeansService } from '../../hod/means/department-means.service';
import { headActor } from '../../hod/means/head-actor.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

const tenant = randomUUID();
const school = randomUUID();
const head = randomUUID();
const staffId = randomUUID();
const department = randomUUID();

interface Caller {
  sub?: string;
  tenant?: string;
  school?: string;
  impersonated?: boolean;
  ended?: boolean;
}

function prismaOf(ended: boolean) {
  const is = (where: Record<string, unknown>, row: Record<string, unknown>) =>
    Object.entries(row).every(([key, value]) => where[key] === value);
  const headed = (where: Record<string, unknown>) =>
    !ended &&
    is(where, {
      tenant_id: tenant,
      organization_id: school,
      head_of_department_id: staffId,
    });
  return {
    staff: {
      findFirst: ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          is(where, {
            tenant_id: tenant,
            organization_id: school,
            user_id: head,
          })
            ? { id: staffId }
            : null,
        ),
    },
    departments: {
      findFirst: ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(headed(where) ? { id: department } : null),
      findMany: ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          headed(where) ? [{ id: department, name: 'Sciences' }] : [],
        ),
    },
    $queryRaw: () => Promise.resolve([]),
  } as unknown as PrismaService;
}

async function call(method: string, caller: Caller): Promise<string> {
  const request = {
    user: {
      sub: caller.sub ?? head,
      tenant_id: caller.tenant ?? tenant,
      ...(caller.impersonated ? { actorSub: randomUUID() } : {}),
    },
  };
  attachSnapshot(request, {
    kind: 'request',
    subjectId: request.user.sub,
    principalTenantId: request.user.tenant_id,
    leafSchoolId: caller.school ?? school,
  } as never);
  const service = new DepartmentMeansService(prismaOf(!!caller.ended));
  try {
    const actor = headActor(request as unknown as Request);
    if (method === 'means') await service.means(actor, department);
    else if (!(await service.departments(actor)).items.length) return 'EMPTY';
    return 'ADMIT';
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    return String(error.getStatus());
  }
}

export const proveDepartmentMeans: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const callers: Record<string, Caller> = {
    positive: {},
    unnamed: { sub: randomUUID() },
    siblingSchool: { school: randomUUID() },
    foreignTenant: { tenant: randomUUID() },
    impersonated: { impersonated: true },
    afterRevocation: { ended: true },
  };
  const actual: Record<string, string> = {};
  for (const [name, caller] of Object.entries(callers))
    actual[name] = await call(route.handler.name, caller);
  const none = route.handler.name === 'means' ? '404' : 'EMPTY';
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      unnamed: none,
      siblingSchool: none,
      foreignTenant: none,
      impersonated: '403',
      afterRevocation: none,
    },
  };
};
