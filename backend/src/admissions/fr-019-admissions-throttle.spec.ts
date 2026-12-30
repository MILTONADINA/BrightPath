import { Reflector } from '@nestjs/core';
import { ThrottlerModuleOptions, ThrottlerStorage } from '@nestjs/throttler';
import { AppThrottlerGuard } from '../common/guards/app-throttler.guard';
import { resolveAuthenticatedUserId } from '../common/guards/subscription-tenant-resolver';
import { AdmissionsCapacityController } from './admissions-capacity.controller';
import { AdmissionsCorrectionController } from './admissions-correction.controller';
import { AdmissionsDecisionController } from './admissions-decision.controller';
import { AdmissionsEvidenceController } from './admissions-evidence.controller';
import { AdmissionsLeadController } from './admissions-lead.controller';
import { AdmissionsOfferController } from './admissions-offer.controller';
import { AdmissionsOfferResponseController } from './admissions-offer-response.controller';
import { AdmissionsReviewController } from './admissions-review.controller';
import { AdmissionsWithdrawalController } from './admissions-withdrawal.controller';

// FR-019 throttle clause (features/feature-04-admissions.md, API Requirements): the
// authenticated admissions mutations carry a 30-per-minute named budget per
// principal. The global AppThrottlerGuard meters the verified JWT subject, so two
// principals behind one shared-NAT address never share a bucket.

jest.mock('../common/guards/subscription-tenant-resolver', () => ({
  resolveAuthenticatedUserId: jest.fn(),
}));

class TrackerProbe extends AppThrottlerGuard {
  track(req: Record<string, unknown>): Promise<string> {
    return this.getTracker(req);
  }
}

const SHARED_NAT_ADDRESS = '198.51.100.7';
const LONG_LIMIT = 'THROTTLER:LIMITlong';
const LONG_TTL = 'THROTTLER:TTLlong';

function probe(): TrackerProbe {
  return new TrackerProbe(
    {} as ThrottlerModuleOptions,
    {} as ThrottlerStorage,
    new Reflector(),
  );
}

describe('BP-ADMISSION-THROTTLE (FR-019 API throttle clause)', () => {
  const resolveUser = resolveAuthenticatedUserId as jest.MockedFunction<
    typeof resolveAuthenticatedUserId
  >;

  beforeEach(() => {
    resolveUser.mockReset();
  });

  it('keys two principals behind one shared-NAT address into separate buckets', async () => {
    resolveUser
      .mockResolvedValueOnce('principal-registrar-a')
      .mockResolvedValueOnce('principal-registrar-b');
    const guard = probe();
    const request = { ip: SHARED_NAT_ADDRESS };

    const first = await guard.track(request);
    const second = await guard.track(request);

    expect(first).toBe('principal-registrar-a');
    expect(second).toBe('principal-registrar-b');
    expect(first).not.toBe(second);
    expect(first).not.toBe(SHARED_NAT_ADDRESS);
  });

  it('falls back to the address only for a caller with no verified principal', async () => {
    resolveUser.mockResolvedValueOnce(undefined);

    await expect(probe().track({ ip: SHARED_NAT_ADDRESS })).resolves.toBe(
      SHARED_NAT_ADDRESS,
    );
  });

  it.each<[string, object]>([
    ['correction', AdmissionsCorrectionController.prototype.correctApplication],
    ['decision', AdmissionsDecisionController.prototype.recordDecision],
    [
      'evidence request',
      AdmissionsEvidenceController.prototype.requestEvidence,
    ],
    ['offer', AdmissionsOfferController.prototype.issueOffer],
    ['review', AdmissionsReviewController.prototype.recordReview],
    ['lead follow-up', AdmissionsLeadController.prototype.recordFollowUp],
    ['lead conversion', AdmissionsLeadController.prototype.convert],
    ['offer response', AdmissionsOfferResponseController.prototype.respond],
    [
      'application withdrawal',
      AdmissionsWithdrawalController.prototype.withdraw,
    ],
  ])(
    'gives the %s mutation the 30 per minute long budget',
    (_name, handler) => {
      expect(Reflect.getMetadata(LONG_LIMIT, handler)).toBe(30);
      expect(Reflect.getMetadata(LONG_TTL, handler)).toBe(60000);
    },
  );

  it('gives the capacity reservation the 10 per minute long budget', () => {
    const handler = AdmissionsCapacityController.prototype.reserve;

    expect(Reflect.getMetadata(LONG_LIMIT, handler)).toBe(10);
    expect(Reflect.getMetadata(LONG_TTL, handler)).toBe(60000);
  });
});
