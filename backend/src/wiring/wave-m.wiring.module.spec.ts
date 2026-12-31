/**
 * The aggregate module compiles with its real providers; only the database
 * client is a double. The request-scoped approver is resolved through the
 * container with a request context, as a request would resolve it.
 */
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { AuditModule } from '../audit/audit.module';
import { CacheModule } from '../cache/cache.module';
import { ConductPurposeGrantService } from '../disciplinary/conduct/conduct-purpose-grant.service';
import { ConductSafetyAssignmentService } from '../disciplinary/conduct/conduct-safety-assignment.service';
import {
  ACTOR,
  SCHOOL,
  TENANT,
  world,
} from '../disciplinary/conduct/conduct-authority-db.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { WaveMWiringModule } from './wave-m.wiring.module';

// The application's own @Global modules the wave relies on, not stand-ins.
async function compiled() {
  return Test.createTestingModule({
    imports: [AuditModule, CacheModule, WaveMWiringModule],
  })
    .overrideProvider(PrismaService)
    .useValue(world().db.client())
    .compile();
}

async function approverFor(user: Record<string, unknown>) {
  const module = await compiled();
  const contextId = ContextIdFactory.create();
  module.registerRequestByContextId({ user }, contextId);
  return module.resolve(NamedApproverService, contextId, { strict: false });
}

it('compiles with its real providers and resolves both ceremony services', async () => {
  const module = await compiled();
  const contextId = ContextIdFactory.create();
  module.registerRequestByContextId({ user: { tenant_id: TENANT } }, contextId);
  for (const service of [
    ConductPurposeGrantService,
    ConductSafetyAssignmentService,
  ])
    await expect(
      module.resolve(service, contextId, { strict: false }),
    ).resolves.toBeInstanceOf(service);
});

it('the approver answers from the request: named, and never without a tenant or under impersonation', async () => {
  const answer = async (user: Record<string, unknown>) =>
    (await approverFor(user)).decision(SCHOOL, 'conduct.purpose_grants', ACTOR);
  await expect(answer({ tenant_id: TENANT })).resolves.toBe('NAMED_APPROVER');
  await expect(answer({})).resolves.toBe('APPROVER_NOT_NAMED');
  await expect(answer({ tenant_id: TENANT, actorSub: ACTOR })).resolves.toBe(
    'APPROVER_NOT_NAMED',
  );
});
