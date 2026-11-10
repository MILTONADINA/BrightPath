import { Test, TestingModule } from '@nestjs/testing';
import { SyncController } from './sync.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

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
      .compile();

    controller = module.get<SyncController>(SyncController);
  });

  it('FR-008: refuses a generic table envelope with a typed SYNC.ENVELOPE.REFUSED', () => {
    let caught: unknown;
    try {
      controller.refuseTableEnvelope();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DomainException);
    expect((caught as DomainException).code).toBe(
      ErrorCode.SYNC_ENVELOPE_REFUSED,
    );
  });

  it('FR-019: a replayed generic envelope is refused the same way every time', () => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      let caught: unknown;
      try {
        controller.refuseTableEnvelope();
      } catch (error) {
        caught = error;
      }
      expect((caught as DomainException).code).toBe(
        ErrorCode.SYNC_ENVELOPE_REFUSED,
      );
    }
  });
});
