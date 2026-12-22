import { Test } from '@nestjs/testing';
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
      .useValue({})
      .compile();
    expect(moduleRef.get(CommQuietHoursPolicyController)).toBeDefined();
    const approvers = moduleRef.get<CommSchoolApprovers>(COMM_SCHOOL_APPROVERS);
    await expect(
      approvers.isNamedApprover(
        'school',
        'communication.quiet_hours',
        'person',
      ),
    ).resolves.toBe(false);
    await moduleRef.close();
  });
});
