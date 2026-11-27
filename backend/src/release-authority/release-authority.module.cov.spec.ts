import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_AUTHORITY_BOOT } from './release-authority-gate.helper';
import { ReleaseAuthorityModule } from './release-authority.module';

describe('ReleaseAuthorityModule', () => {
  it('installs an uninstalled boot source', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ReleaseAuthorityModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    const boot = moduleRef.get(RELEASE_AUTHORITY_BOOT);
    expect(boot).toMatchObject({ policy_bytes: null, anchor_digest: null });
    await moduleRef.close();
  });
});
