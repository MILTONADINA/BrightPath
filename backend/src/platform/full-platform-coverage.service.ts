import { createHash } from 'crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  ACTIVE_RELEASE_PROFILE,
  ActiveReleaseProfile,
  enabledProfileRowsOf,
} from '../common/active-release-profile';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CoverageFamilyRow,
  CoverageVerdict,
  DEFAULT_COVERAGE_CATALOGUE,
  evaluateFullPlatformCoverage,
  familyUnmappedOutcomes,
} from '../common/graph-full-platform-coverage-policy-helper';
import { FULL_PLATFORM_REGISTER_FAMILIES } from '../common/full-platform-coverage-register.fixture';
import { scanCoverageResponseClaims } from '../common/full-platform-coverage-claims.scan';
import type {
  FullPlatformCoverageCensusQueryDto,
  FullPlatformCoverageCensusResponseDto,
  FullPlatformCoverageFamilyResponseDto,
} from './dto/full-platform-coverage.dto';

export const FULL_PLATFORM_COVERAGE_REGISTER = Symbol(
  'FULL_PLATFORM_COVERAGE_REGISTER',
);
const DEFAULT_PAGE = 25;
const MAX_PAGE = 100;

/**
 * Feature 61 FR-007: platform-operator, tenant-data-free coverage reads.
 * Everything is derived server-side from the register snapshot, the census
 * catalogue and the active profile; no request input selects any of them.
 * Logs carry operation id, result and counts only.
 */
@Injectable()
export class FullPlatformCoverageService {
  private readonly logger = new Logger('FullPlatformCoverage');
  private readonly verdict: CoverageVerdict;
  private readonly registerDigest: string;
  private readonly families: ReadonlyMap<string, CoverageFamilyRow>;

  constructor(
    @Inject(ACTIVE_RELEASE_PROFILE)
    private readonly profile: ActiveReleaseProfile,
    @Inject(FULL_PLATFORM_COVERAGE_REGISTER)
    register: readonly CoverageFamilyRow[],
  ) {
    this.families = new Map(register.map((r) => [r.familyId, r] as const));
    this.registerDigest = createHash('sha256')
      .update(JSON.stringify(register))
      .digest('hex');
    this.verdict = evaluateFullPlatformCoverage({
      register,
      profileRows: enabledProfileRowsOf(profile),
      census: {
        countries: DEFAULT_COVERAGE_CATALOGUE.countries,
        institutionTypes: DEFAULT_COVERAGE_CATALOGUE.institutionTypes,
        familyIds: register.map((r) => r.familyId),
      },
      evidence: [],
    });
    this.logger.log(
      JSON.stringify({
        event: 'coverage.gate.evaluated',
        operationId: 'platform.coverage.gate.evaluate',
        result: this.verdict.gate,
        counts: this.verdict.counts,
      }),
    );
  }

  census(
    query: FullPlatformCoverageCensusQueryDto,
  ): FullPlatformCoverageCensusResponseDto {
    const limit = Math.min(Math.max(query.limit ?? DEFAULT_PAGE, 1), MAX_PAGE);
    const offset = query.cursor === undefined ? 0 : Number(query.cursor);
    const reasons = this.verdict.openReasons;
    const end = Math.min(offset + limit, reasons.length);
    this.logger.log(
      JSON.stringify({
        event: 'coverage.census.read',
        operationId: 'platform.coverage.census.read',
        actorRole: 'PLATFORM_ADMIN',
        resultGate: this.verdict.gate,
        pageSize: limit,
      }),
    );
    return this.claimFree('platform.coverage.census.read', {
      gate: this.verdict.gate,
      counts: { ...this.verdict.counts },
      openReasons: reasons.slice(offset, end),
      page: { next: end < reasons.length ? String(end) : null },
      evaluatedAt: new Date().toISOString(),
      registerDigest: this.registerDigest,
    });
  }

  family(familyId: string): FullPlatformCoverageFamilyResponseDto {
    const row = this.families.get(familyId);
    if (!row) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Unknown capability family.',
      );
    }
    return this.claimFree('platform.coverage.family.read', {
      familyId: row.familyId,
      state: row.state,
      outstandingOutcome: familyUnmappedOutcomes(row),
      evidenceRefs: row.evidenceRefs.slice(0, MAX_PAGE),
    });
  }

  /**
   * FR-004 / SC-004: a response that would state availability for a term the
   * active profile does not enable is withheld (fail closed). The log carries
   * the operation id and finding count only, never the offending strings.
   */
  private claimFree<T>(operationId: string, response: T): T {
    const findings = scanCoverageResponseClaims(this.profile, response);
    if (findings.length === 0) return response;
    this.logger.error(
      JSON.stringify({
        event: 'coverage.claim.withheld',
        operationId,
        findings: findings.length,
      }),
    );
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      'Coverage response withheld.',
    );
  }
}

export const FULL_PLATFORM_COVERAGE_REGISTER_PROVIDER = {
  provide: FULL_PLATFORM_COVERAGE_REGISTER,
  useValue: FULL_PLATFORM_REGISTER_FAMILIES,
};
