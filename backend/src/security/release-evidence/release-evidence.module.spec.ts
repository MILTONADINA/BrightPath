import 'reflect-metadata';
import { ReleaseEvidenceModule } from './release-evidence.module';
import {
  RELEASE_EVIDENCE_PRODUCER_AUTHORITY,
  RefusingReleaseEvidenceProducerAuthority,
} from './release-evidence-producer.port';

describe('release evidence module (FR-023)', () => {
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
