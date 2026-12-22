import 'reflect-metadata';
import { ReleaseEvidenceModule } from './release-evidence.module';
import {
  RELEASE_EVIDENCE_PRODUCER_AUTHORITY,
  RefusingReleaseEvidenceProducerAuthority,
} from './release-evidence-producer.port';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { ReleaseEvidenceController } from './release-evidence.controller';

describe('release evidence module (FR-023)', () => {
  it('wave d: compiles with its real providers and resolves its controller', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ReleaseEvidenceModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    expect(moduleRef.get(ReleaseEvidenceController)).toBeInstanceOf(
      ReleaseEvidenceController,
    );
    await moduleRef.close();
  });

  it('AC2 binds the producer authority that refuses everyone', async () => {
    const providers = Reflect.getMetadata(
      'providers',
      ReleaseEvidenceModule,
    ) as unknown[];
    expect(providers).toContainEqual({
      provide: RELEASE_EVIDENCE_PRODUCER_AUTHORITY,
      useClass: RefusingReleaseEvidenceProducerAuthority,
    });
    await expect(
      new RefusingReleaseEvidenceProducerAuthority().authorise(),
    ).resolves.toBeNull();
  });
});
