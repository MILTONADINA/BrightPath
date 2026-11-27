import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  boundaryAllowsField,
  cachedProjectionUsable,
  withdrawalPropagationLagMs,
  type BoundaryKind,
  type DirectoryField,
  type DirectoryPurpose,
} from '../common/graph-alumni-directory-mentorship-policy-helper';
import {
  ALUMNI_FIELD_GRANTS,
  type AlumniFieldGrantPort,
} from './alumni-field-grants.port';
import type { AlumniDmScope } from './alumni-dm-scope.service';

export interface AlumniBoundaryCheck {
  alumniId: string;
  field: DirectoryField;
  purpose: DirectoryPurpose;
  /** False when the relationship the purpose depends on was removed. */
  relationshipActive: boolean;
  /** When the queued item / cached projection was produced. */
  producedAt: Date;
}

/**
 * FR-003 / US-45.2 for the boundaries outside the directory reads: a queued
 * communication is re-evaluated at dequeue time and a cached projection is
 * usable only while younger than the last restriction and the 60 s bound.
 * Grants are re-read on every call (no cache of grants).
 */
@Injectable()
export class AlumniWithdrawalBoundaryService {
  private readonly logger = new Logger('AlumniWithdrawalBoundary');

  constructor(
    @Inject(ALUMNI_FIELD_GRANTS) private readonly grants: AlumniFieldGrantPort,
  ) {}

  /** Dequeue gate for a queued alumni communication; a denial is recorded. */
  dequeueAllowed(
    scope: AlumniDmScope,
    check: AlumniBoundaryCheck,
  ): Promise<boolean> {
    return this.evaluate('QUEUED_COMMUNICATION', scope, check);
  }

  /** Cached-projection gate (only the bounded cache exposure may remain). */
  async cacheUsable(
    scope: AlumniDmScope,
    check: AlumniBoundaryCheck,
    lastRestrictionAt: Date | null,
  ): Promise<boolean> {
    const at = new Date();
    if (!cachedProjectionUsable(check.producedAt, lastRestrictionAt, at)) {
      this.lag(lastRestrictionAt, at, 'CACHE');
      return false;
    }
    return this.evaluate('CACHE', scope, check);
  }

  private async evaluate(
    boundary: BoundaryKind,
    scope: AlumniDmScope,
    check: AlumniBoundaryCheck,
  ): Promise<boolean> {
    const at = new Date();
    const records = await this.grants.discoveryRecords(
      scope.tenantId,
      scope.organizationId,
      [check.alumniId],
      at,
    );
    const rec = records.get(check.alumniId);
    const allowed =
      !!rec &&
      boundaryAllowsField(
        boundary,
        {
          grants: rec.grants,
          discoverySuspended: rec.discoverySuspended,
          relationshipActive: check.relationshipActive,
        },
        check.field,
        'STAFF',
        check.purpose,
        at,
      );
    if (!allowed) this.lag(check.producedAt, at, boundary);
    return allowed;
  }

  /** withdrawal_propagation_lag: opaque gauge, boundary label only. */
  private lag(from: Date | null, at: Date, boundary: BoundaryKind): void {
    this.logger.log({
      signal: 'withdrawal_propagation_lag',
      boundary,
      lag_ms: from ? withdrawalPropagationLagMs(from, at) : null,
    });
  }
}
