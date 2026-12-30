import {
  OFFLINE_RECOVERY_ISSUANCE,
  OfflineRecoveryIssuancePolicy,
} from './offline-recovery-issuance.helper';
import { OfflineModule } from './offline.module';

describe('OfflineModule issuance factory', () => {
  it('builds the recovery issuance policy from Prisma', () => {
    const providers = Reflect.getMetadata('providers', OfflineModule) as Array<{
      provide?: unknown;
      useFactory?: (prisma: unknown) => unknown;
    }>;
    const factory = providers.find(
      (provider) => provider.provide === OFFLINE_RECOVERY_ISSUANCE,
    );
    expect(factory?.useFactory).toEqual(expect.any(Function));
    expect(factory?.useFactory?.({})).toBeInstanceOf(
      OfflineRecoveryIssuancePolicy,
    );
  });
});
