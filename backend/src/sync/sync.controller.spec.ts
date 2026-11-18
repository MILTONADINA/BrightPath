import { Test, TestingModule } from '@nestjs/testing';
import { SyncController } from './sync.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  OFFLINE_RECOVERY_OPERATION_KEY,
  OfflineRecoveryAdmissionGuard,
} from '../offline/offline-recovery.helper';

/**
 * POST /sync/:table (feature 57 FR-008, FR-019): the generic table envelope
 * answers the single registered disabled-operation response
 * (RELEASE.OPERATION.DISABLED, O-53-4) and never writes.
 */
describe('SyncController generic table envelope refusal (FR-008, FR-019)', () => {
  let controller: SyncController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SyncController],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(OfflineRecoveryAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SyncController>(SyncController);
  });

  const refusalCode = (): unknown => {
    try {
      controller.refuseTableEnvelope();
    } catch (error) {
      expect(error).toBeInstanceOf(DomainException);
      return (error as DomainException).code;
    }
    return undefined;
  };

  it('FR-008: refuses with RELEASE.OPERATION.DISABLED even when the profile gate admits', () => {
    expect(refusalCode()).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  });

  it('FR-019: a replayed generic envelope is refused the same way every time', () => {
    expect(refusalCode()).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(refusalCode()).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  });

  it('feature 28 FR-003: the route carries the sync.replay profile gate', () => {
    expect(
      Reflect.getMetadata(
        OFFLINE_RECOVERY_OPERATION_KEY,
        SyncController.prototype.refuseTableEnvelope,
      ),
    ).toBe('sync.replay');
  });
});
