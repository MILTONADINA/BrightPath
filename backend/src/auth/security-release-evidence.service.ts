import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  operatorPrincipal,
  requireCapability,
  summariseEvidence,
} from './security-keys-supply-chain.helper';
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
 */
@Injectable()
export class SecurityReleaseEvidenceService {
  constructor(private readonly prisma: PrismaService) {}

  async latest(
    req: AuthenticatedRequest,
    query: SecurityKeysReleaseEvidenceQueryDto,
  ): Promise<SecurityKeysReleaseEvidenceDto> {
    requireCapability(operatorPrincipal(req), 'security.release_evidence.read');
    const rows = await this.prisma.release_evidence.findMany({
      where: { surface: query.surface },
      orderBy: [{ captured_at: 'desc' }, { id: 'desc' }],
      take: EVIDENCE_READ_LIMIT,
      select: {
        artifact_digest: true,
        tree_hash: true,
        catalogue_digest: true,
        kind: true,
        result: true,
        population_count: true,
        captured_at: true,
      },
    });
    return summariseEvidence(query.surface, rows);
  }
}
