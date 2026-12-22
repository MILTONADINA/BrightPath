import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import {
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { COMM_SCHOOL_APPROVERS } from '../audiences/comm-approver.port';
import type { CommSchoolApprovers } from '../audiences/comm-approver.port';
import { CommQuietHoursPolicyController } from './comm-quiet-hours-policy.controller';
import { CommQuietHoursPolicyModule } from './comm-quiet-hours-policy.module';

describe('AC6 quiet-hours module', () => {
  it('resolves as it will be registered, with the approver port refusing', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CommQuietHoursPolicyModule],
    })
      .overrideProvider(PrismaService)
      .useValue(world().prisma)
      .compile();
    const contextId = ContextIdFactory.create();
    moduleRef.registerRequestByContextId(
      { user: { tenant_id: TENANT } },
      contextId,
    );
    await expect(
      moduleRef.resolve(CommQuietHoursPolicyController, contextId, {
        strict: false,
      }),
    ).resolves.toBeInstanceOf(CommQuietHoursPolicyController);
    const approvers = await moduleRef.resolve<CommSchoolApprovers>(
      COMM_SCHOOL_APPROVERS,
      contextId,
      { strict: false },
    );
    // The family is not in the approver-grants closed list: the adapter refuses.
    await expect(
      approvers.isNamedApprover(SCHOOL, 'communication.quiet_hours', PERSON),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_FAMILY_UNKNOWN' } });
    await moduleRef.close();
  });
});
