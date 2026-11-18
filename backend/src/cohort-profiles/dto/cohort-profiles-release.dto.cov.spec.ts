import { plainToInstance } from 'class-transformer';
import {
  CohortProfilesAdmitManifestDto,
  CohortProfilesControlPageQueryDto,
  CohortProfilesTransitionDto,
} from './cohort-profiles-release.dto';

const signature = {
  key_id: 'key-1',
  algorithm: 'ed25519',
  signature: 'A'.repeat(86) + '==',
};

describe('cohort profile release dto types', () => {
  it('builds nested signatures and a numeric page limit', () => {
    const admit = plainToInstance(CohortProfilesAdmitManifestDto, {
      manifest: '{}',
      signatures: [signature],
    });
    expect(admit.signatures[0].key_id).toBe('key-1');
    const transition = plainToInstance(CohortProfilesTransitionDto, {
      target_state: 'ACTIVE',
      expected_state: 'ADMITTED',
      signatures: [signature],
    });
    expect(transition.signatures).toHaveLength(1);
    expect(
      plainToInstance(CohortProfilesControlPageQueryDto, { limit: '25' }).limit,
    ).toBe(25);
  });
});
