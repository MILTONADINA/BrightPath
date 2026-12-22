import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import {
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { COMM_SCHOOL_APPROVERS } from './comm-approver.port';
import type { CommSchoolApprovers } from './comm-approver.port';
import { CommAudienceController } from './comm-audience.controller';
import { CommAudienceModule } from './comm-audience.module';

describe('AC6 audience module', () => {
  it('resolves as it will be registered, with the approver port refusing', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CommAudienceModule],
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
      moduleRef.resolve(CommAudienceController, contextId, { strict: false }),
    ).resolves.toBeInstanceOf(CommAudienceController);
    const approvers = await moduleRef.resolve<CommSchoolApprovers>(
      COMM_SCHOOL_APPROVERS,
      contextId,
      { strict: false },
    );
    // The family is not in the approver-grants closed list: the adapter refuses.
    await expect(
      approvers.isNamedApprover(SCHOOL, 'communication.audience', PERSON),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_FAMILY_UNKNOWN' } });
    await moduleRef.close();
  });
});
