import { Test } from '@nestjs/testing';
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
      .useValue({})
      .compile();
    expect(moduleRef.get(CommAudienceController)).toBeDefined();
    const approvers = moduleRef.get<CommSchoolApprovers>(COMM_SCHOOL_APPROVERS);
    await expect(
      approvers.isNamedApprover('school', 'communication.audience', 'person'),
    ).resolves.toBe(false);
    await moduleRef.close();
  });
});
