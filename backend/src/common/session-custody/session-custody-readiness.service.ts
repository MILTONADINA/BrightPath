import { Injectable, Logger } from '@nestjs/common';
import { readEffectiveSecurityParameters } from './security-profile.helper';
import {
  compareWithApprovedProfile,
  summariseComparison,
  type ProviderFeatureEvidence,
} from './security-profile-comparison.helper';
import { SecurityProfileVersionService } from './security-profile-version.service';
import { CustodyEvidenceReceiptService } from './custody-evidence-receipt.service';
import {
  observeCustodyReceipt,
  setSecurityParameterUnbound,
} from './session-custody-metrics.helper';

/** Claim name under which parameter-comparison receipts are recorded. */
export const PARAMETER_COMPARISON_CLAIM = 'SECURITY_PARAMETER_COMPARISON';

export interface CustodyReadinessBlock {
  /** Native custody is never accepted until INV-SEC-022 + ADR exist. */
  readonly accepted: false;
  /** False = "custody evidence not evaluated" (store or binding unavailable). */
  readonly evaluated: boolean;
  readonly profileVersion: number | null;
  readonly unboundConstants: number;
  readonly outOfSet: number;
  readonly unconfigured: number;
  readonly unsupportedFeatures: number;
  readonly activationAllowed: boolean;
}

export const CUSTODY_NOT_EVALUATED: CustodyReadinessBlock = {
  accepted: false,
  evaluated: false,
  profileVersion: null,
  unboundConstants: 0,
  outOfSet: 0,
  unconfigured: 0,
  unsupportedFeatures: 0,
  activationAllowed: false,
};

/**
 * BPA-SESSION-CUSTODY - the operator-only `custody` block of
 * GET /platform/system/health (API Requirements). Counts and the matched
 * profile version only, never a value. Re-compares the effective environment
 * at every readiness read, so runtime drift fails readiness, not the request
 * (Edge Cases). Fails closed: any error reports "not evaluated" and refuses
 * activation without taking the API down.
 */
@Injectable()
export class SessionCustodyReadinessService {
  private readonly logger = new Logger(SessionCustodyReadinessService.name);

  constructor(
    private readonly profiles: SecurityProfileVersionService,
    private readonly receipts: CustodyEvidenceReceiptService,
  ) {}

  async getCustodyBlock(
    env: Record<string, string | undefined> = process.env,
    now: Date = new Date(),
    providerEvidence: readonly ProviderFeatureEvidence[] = [],
  ): Promise<CustodyReadinessBlock> {
    const binding = SecurityProfileVersionService.bindingFromEnv(env);
    if (!binding) return CUSTODY_NOT_EVALUATED;
    try {
      const profile = await this.profiles.loadBound(binding);
      const latest = await this.receipts.latest(PARAMETER_COMPARISON_CLAIM);
      const verdict = compareWithApprovedProfile({
        effective: readEffectiveSecurityParameters(env),
        profile,
        providerEvidence,
        evidenceCreatedAt: latest?.created_at ?? null,
        now,
      });
      const block: CustodyReadinessBlock = {
        accepted: false,
        evaluated: profile !== null,
        ...summariseComparison(verdict),
      };
      // Observability: unbound count and receipt age; labels carry no
      // tenant, school or principal identifier.
      if (block.evaluated) setSecurityParameterUnbound(block.unboundConstants);
      observeCustodyReceipt(latest?.created_at ?? null);
      return block;
    } catch (error) {
      this.logger.error(
        'custody readiness evaluation failed',
        (error as Error)?.name ?? 'Error',
      );
      return CUSTODY_NOT_EVALUATED;
    }
  }
}
