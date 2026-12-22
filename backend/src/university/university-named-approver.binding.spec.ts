import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { asTx } from '../common/testing/prisma-double.spec-helper';
import { UniversityLifecyclesModule } from './university-lifecycles.module';
import { PolicyApproverPort } from './examination-policies/policy-approver.port';
import {
  ids,
  lifecycleDatabase,
} from './university-lifecycles-http.spec-helper';
import { universityTestRequest } from './university-test-context.spec-helper';

const family = 'examiner_rules';

async function boundPort(db: ReturnType<typeof lifecycleDatabase>) {
  const module = await Test.createTestingModule({
    imports: [UniversityLifecyclesModule],
  })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .compile();
  const context = ContextIdFactory.create();
  module.registerRequestByContextId(
    universityTestRequest(ids.tenant, ids.publisher, 'admin', ids.school),
    context,
  );
  const port = await module.resolve(PolicyApproverPort, context);
  return { module, port };
}

describe('research policy approver is bound to the school-named approver adapter (FR-022, FR-026)', () => {
  it('admits the named person and refuses the drafter', async () => {
    const db = lifecycleDatabase();
    db.nominate(family);
    const { module, port } = await boundPort(db);
    const tx = asTx(db.prisma);
    await expect(
      port.isNamedApprover(ids.school, family, ids.publisher, ids.tenant, tx),
    ).resolves.toBe(true);
    await expect(
      port.isNamedApprover(ids.school, family, ids.author, ids.tenant, tx),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_NOT_NAMED' } });
    await module.close();
  });

  it('refuses a named person who is no longer a member of the school', async () => {
    const db = lifecycleDatabase();
    db.nominate(family);
    db.tables.user_roles = [];
    const { module, port } = await boundPort(db);
    await expect(
      port.isNamedApprover(
        ids.school,
        family,
        ids.publisher,
        ids.tenant,
        asTx(db.prisma),
      ),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_NOT_NAMED' } });
    await module.close();
  });

  it('refuses another tenant and a call without the caller transaction', async () => {
    const db = lifecycleDatabase();
    db.nominate(family);
    const { module, port } = await boundPort(db);
    await expect(
      port.isNamedApprover(
        ids.school,
        family,
        ids.publisher,
        ids.foreign,
        asTx(db.prisma),
      ),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_NOT_NAMED' } });
    await expect(
      port.isNamedApprover(ids.school, family, ids.publisher, ids.tenant),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_NOT_NAMED' } });
    await module.close();
  });
});
