/** INV-TENANCY-099: a requester's own transcript requests (feature 90 FR-030). */
import { randomUUID } from 'node:crypto';
import { HttpException } from '@nestjs/common';
import type { Request } from 'express';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { queueActor } from '../../grades/request-queue/actor';
import { TranscriptRequestQueueService } from '../../grades/request-queue/queue.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { SchoolDutyFactorGuard } from '../guards/school-duty-factor.guard';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import { proveSchoolGrantDoor } from './G3.3.grant-door-rows.spec-helper';
import { outcome, requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

const tenant = randomUUID();
const school = randomUUID();
const requester = randomUUID();

interface Caller {
  sub?: string;
  tenant?: string;
  school?: string;
  impersonated?: boolean;
}

const prisma = {
  transcript_requests: {
    findMany: ({ where }: { where: Record<string, unknown> }) =>
      Promise.resolve(
        where.tenant_id === tenant &&
          where.organization_id === school &&
          where.requested_by === requester
          ? [{ id: randomUUID(), student_id: randomUUID(), status: 'pending' }]
          : [],
      ),
  },
  students: { findMany: () => Promise.resolve([]) },
} as unknown as PrismaService;

async function call(caller: Caller): Promise<string> {
  const request = {
    user: {
      sub: caller.sub ?? requester,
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
  const service = new TranscriptRequestQueueService(prisma);
  try {
    const actor = queueActor(request as unknown as Request);
    return (await service.mine(actor)).items.length ? 'ADMIT' : 'EMPTY';
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    return String(error.getStatus());
  }
}

export const proveOwnTranscriptRequests: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const callers: Record<string, Caller> = {
    positive: {},
    unnamed: { sub: randomUUID() },
    siblingSchool: { school: randomUUID() },
    foreignTenant: { tenant: randomUUID() },
    impersonated: { impersonated: true },
  };
  const actual: Record<string, string> = {};
  for (const [name, caller] of Object.entries(callers))
    actual[name] = await call(caller);
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      unnamed: 'EMPTY',
      siblingSchool: 'EMPTY',
      foreignTenant: 'EMPTY',
      impersonated: '403',
    },
  };
};

/**
 * The queue's capabilities need no factor at the door, so the route's own
 * factor guard is the one that answers a session without a proof.
 */
export const proveTranscriptQueue: Prover = async (route) => {
  requireGuard(route, SchoolDutyFactorGuard);
  const door = await proveSchoolGrantDoor(route);
  const context = routeContext(route, { user: { sub: requester } });
  const noSecondFactor = await outcome(
    () => new SchoolDutyFactorGuard().canActivate(context),
    () => 'ADMIT',
  );
  return {
    actual: { ...door.actual, noSecondFactor },
    expected: door.expected,
  };
};
