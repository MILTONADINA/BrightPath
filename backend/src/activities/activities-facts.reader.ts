import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type {
  ActivityFactsPort,
  ConsentFact,
  ConsentPurpose,
  CustodyFact,
  LeafScope,
} from './activities-facts.port';
import type { ScanState } from '../common/graph-activities-policy-helper';
import { CustodyRights } from '../guardians/dto/link-guardian.dto';

/** The only custody values that count as resolved (FR-002, fail closed). */
const RECOGNISED_RESOLVED_CUSTODY: ReadonlySet<string> = new Set(
  Object.values(CustodyRights),
);

function isRecognisedResolvedCustody(value: string | null): boolean {
  return value !== null && RECOGNISED_RESOLVED_CUSTODY.has(value);
}

/**
 * Prisma adapter for ActivityFactsPort. Every read carries the tenant and, for
 * school-owned rows, the leaf organization_id (service_role bypasses RLS).
 * Facts with no owner-provided source fail closed: no media scan source exists
 * in V1 (OWNER-FILE-001), and no corrector is configured (LB-07).
 */
@Injectable()
export class ActivityFactsReader implements ActivityFactsPort {
  constructor(private readonly prisma: PrismaService) {}

  async learnerExistsInLeaf(
    scope: LeafScope,
    learnerId: string,
  ): Promise<boolean> {
    const row = await this.prisma.students.findFirst({
      where: {
        id: learnerId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      select: { id: true },
    });
    return row !== null;
  }

  async learnerEligibleInLeaf(
    scope: LeafScope,
    learnerId: string,
  ): Promise<boolean> {
    const row = await this.prisma.students.findFirst({
      where: {
        id: learnerId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        deleted_at: null,
        current_status: 'active',
      },
      select: { id: true },
    });
    return row !== null;
  }

  async readConsent(
    scope: LeafScope,
    learnerId: string,
    purpose: ConsentPurpose,
  ): Promise<ConsentFact> {
    const checkedAt = new Date();
    const latest = await this.prisma.parental_consents.findFirst({
      where: {
        tenant_id: scope.tenantId,
        student_id: learnerId,
        consent_type: purpose,
      },
      orderBy: { created_at: 'desc' },
      select: { id: true, granted: true },
    });
    if (!latest) {
      return {
        state: 'MISSING',
        consentRef: null,
        checkedAt,
        grantedAudience: null,
      };
    }
    return {
      state: latest.granted ? 'GRANTED' : 'REVOKED',
      consentRef: latest.id,
      checkedAt,
      grantedAudience: null,
    };
  }

  async readCustody(scope: LeafScope, learnerId: string): Promise<CustodyFact> {
    const checkedAt = new Date();
    // Fail closed (FR-002): every guardian link must carry an explicit,
    // recognised custody value. Null, disputed, unknown and unrecognised values
    // block; absence of a disputed marker never counts as resolved.
    const rows = await this.prisma.student_guardians.findMany({
      where: { tenant_id: scope.tenantId, student_id: learnerId },
      select: { id: true, custody_rights: true },
      take: 100,
    });
    const resolved =
      rows.length > 0 &&
      rows.every((row) => isRecognisedResolvedCustody(row.custody_rights));
    const anchor = rows[0];
    return resolved && anchor
      ? { state: 'RESOLVED', custodyRef: anchor.id, checkedAt }
      : { state: 'UNRESOLVED', custodyRef: null, checkedAt };
  }

  readMediaScan(): Promise<ScanState> {
    return Promise.resolve('UNKNOWN');
  }

  readConfiguredCorrector(): Promise<string | null> {
    return Promise.resolve(null);
  }
}
