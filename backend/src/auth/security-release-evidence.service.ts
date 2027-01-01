import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { summariseEvidence } from './security-keys-supply-chain.helper';
import {
  RELEASE_EVIDENCE_READ_DUTY,
  ReleaseEvidenceDuty,
} from '../security/release-evidence/release-evidence-duty';
import { newestArtifactInForce } from '../security/release-evidence/release-evidence-in-force.helper';
import type { AuthenticatedRequest } from './authenticated-request.interface';
import type {
  SecurityKeysReleaseEvidenceDto,
  SecurityKeysReleaseEvidenceQueryDto,
} from './dto/security-keys-supply-chain.dto';

/** Rows read per request: the newest artifact's evidence fits well inside it. */
const EVIDENCE_READ_LIMIT = 100;

/**
 * Feature 80 GET /security/release-evidence: latest scanner, provenance, SBOM
 * and deployment-verification evidence for a surface's newest artifact.
 * release_evidence is PLATFORM_CONTROL_PLANE data owned by the release
 * authority; tenants cannot read it. Missing evidence answers
 * EVIDENCE_MISSING (503), never a pass.
 *
 * FR-014 / US-80.4: the verified artifact digest exists only once the
 * post-activation check against the BuildProvenanceRecord has been recorded
 * as a DEPLOYMENT row for that exact artifact, through the producer in
 * security/release-evidence (FR-023). No script records it today:
 * scripts/verify-vercel-deployment.mjs only verifies. With no DEPLOYMENT row for the newest artifact the running
 * artifact is unproven, so the answer is EVIDENCE_MISSING; a failing
 * DEPLOYMENT row is reported with a null digest so operators see the
 * rejection.
 */
@Injectable()
export class SecurityReleaseEvidenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly duty: ReleaseEvidenceDuty,
  ) {}

  async latest(
    req: AuthenticatedRequest,
    query: SecurityKeysReleaseEvidenceQueryDto,
  ): Promise<SecurityKeysReleaseEvidenceDto> {
    // FR-023.b: the roster duty, the live grant and this session's factor.
    if (!(await this.duty.holder(req, RELEASE_EVIDENCE_READ_DUTY)))
      throw new DomainException(
        ErrorCode.SECURITY_CAPABILITY_DENIED,
        'Not permitted',
      );
    const rows = await this.prisma.release_evidence.findMany({
      where: { surface: query.surface },
      orderBy: [{ captured_at: 'desc' }, { id: 'desc' }],
      take: EVIDENCE_READ_LIMIT,
      select: {
        id: true,
        supersedes_id: true,
        artifact_digest: true,
        tree_hash: true,
        catalogue_digest: true,
        kind: true,
        result: true,
        population_count: true,
        captured_at: true,
      },
    });
    // FR-025: only evidence in force; a superseded record is never reported.
    const current = newestArtifactInForce(rows);
    const summary = summariseEvidence(query.surface, current);
    const deployment = current.find((r) => r.kind === 'DEPLOYMENT');
    if (!deployment)
      throw new DomainException(
        ErrorCode.SECURITY_EVIDENCE_MISSING,
        'No post-activation deployment verification recorded for this artifact',
      );
    // The digest is reported only from a passing DEPLOYMENT row of the same
    // artifact; any other state is a null digest, never a pass.
    const verified =
      deployment.result === 'PASS' &&
      summary.verified_artifact_digest === deployment.artifact_digest;
    return {
      ...summary,
      verified_artifact_digest: verified ? deployment.artifact_digest : null,
    };
  }
}
