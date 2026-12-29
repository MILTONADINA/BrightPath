import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { PrismaService } from '../prisma/prisma.service';
import {
  InstitutionModelCapability,
  InstitutionModelCapabilityGuard,
  type InstitutionModelCapabilityId,
} from './institution-model-capability.guard';
import { TENANT, USER } from './institution-model.spec-fixture';

/**
 * Runs the real guard and reader for a person whose membership and named grant
 * are both stored at `grantSchool`, asking to act at `askedSchool`.
 */
export function guardFor(
  capability: InstitutionModelCapabilityId,
  grantSchool: string,
  askedSchool: string,
): Promise<boolean> {
  const at = (organizationId: unknown, row: object) =>
    Promise.resolve(organizationId === grantSchool ? [row] : []);
  const prisma = Object.assign(
    Object.create(PrismaService.prototype) as PrismaService,
    {
      organizations: { findFirst: () => Promise.resolve({ id: askedSchool }) },
      profiles: {
        findFirst: () =>
          Promise.resolve({ status: 'active', archived_at: null }),
      },
      access_grants: {
        findMany: ({ where }: { where: { organization_id: string } }) =>
          at(where.organization_id, {
            id: 'grant-1',
            principal_id: USER,
            mfa_condition: 'NONE',
          }),
      },
      access_grant_revocations: { findMany: () => Promise.resolve([]) },
    },
  );
  const handler = () => undefined;
  InstitutionModelCapability(capability)(handler);
  const request = {
    method: 'POST',
    body: { organization_id: askedSchool },
    user: { sub: USER, tenant_id: TENANT },
  };
  const context = new ExecutionContextHost([request], undefined, handler);
  return new InstitutionModelCapabilityGuard(
    new Reflector(),
    prisma,
  ).canActivate(context);
}
