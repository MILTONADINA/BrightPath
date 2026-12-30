import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import {
  containsPublicationClaim,
  evaluatePublicationRecord,
  PUBLICATION_PROVENANCE,
  type PublicationProvenance,
} from './research-result-publication.helper';
import { assertAssignedSupervisor } from './university-research-drafts.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { currentDataGrantWhere } from './research-data-grant-lifetime.helper';
import type { CreatePublicationDto } from './dto/university-research-publication.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchPublicationService - FR-017 / US-77.10. The assigned
 * supervisor records an external publication. The record is kept apart from
 * academic status (no project or result is changed). Provenance is UNVERIFIED
 * unless a configured verification source confirmed it; no such source is wired
 * in this release, so every record carries the UNVERIFIED label. Public
 * disclosure needs its own current public_disclosure grant (FR-024).
 */
@Injectable()
export class UniversityResearchPublicationService {
  constructor(private readonly prisma: PrismaService) {}

  async createPublication(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: CreatePublicationDto,
  ) {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const digest = publicationDigest(project.id, dto);
    const committed = await this.prisma.research_publication_records.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw publicationIntentConflict();
      return publicationView(committed);
    }
    const recorderId = await assertAssignedSupervisor(
      this.prisma,
      tenantId,
      userId,
      project,
    );
    // Copy guard: no text may claim BrightPath published or validated the work.
    const claimed = [dto.venue, ...dto.contributor_roles].some(
      containsPublicationClaim,
    );
    if (claimed)
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Text may not claim that BrightPath published or validated this work',
      );
    const disclosure = await this.prisma.research_data_grants.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        purpose: 'public_disclosure',
        ...currentDataGrantWhere(new Date()),
      },
      select: { id: true },
    });
    const verdict = evaluatePublicationRecord({
      identifier: {
        kind: dto.identifier_kind,
        value: dto.identifier_value.trim(),
      },
      contributorRoles: dto.contributor_roles,
      venue: dto.venue,
      verifiedSource: null,
      disclosureGrant: disclosure
        ? { purpose: 'public_disclosure', active: true }
        : null,
    });
    if (!verdict.ok)
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'The identifier is not a valid DOI',
      );

    try {
      const row = await this.prisma.$transaction(async (tx: Db) => {
        const created = await tx.research_publication_records.create({
          data: {
            tenant_id: tenantId,
            organization_id: project.organizationId,
            project_id: project.id,
            identifier_kind: dto.identifier_kind,
            identifier_value: dto.identifier_value.trim(),
            contributor_roles: [...dto.contributor_roles],
            venue: dto.venue,
            provenance_status: verdict.provenance,
            verified_source: null,
            public_disclosure: verdict.publicDisclosureAllowed,
            recorded_by: recorderId,
            intent_id: dto.intent_id,
            intent_digest: digest,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.publication.recorded',
            resource_type: 'research_publication_record',
            resource_id: created.id,
            school_id: project.organizationId,
            changes: { provenance_status: verdict.provenance },
            status: 'success',
          },
        });
        return created;
      });
      return publicationView(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw publicationIntentConflict();
      throw error;
    }
  }
}

function publicationIntentConflict(): DomainException {
  return new DomainException(
    ErrorCode.RESEARCH_INTENT_CONFLICT,
    'This intent was already used for a different publication record',
  );
}

function publicationDigest(
  projectId: string,
  dto: CreatePublicationDto,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        projectId,
        dto.identifier_kind,
        dto.identifier_value.trim(),
        dto.contributor_roles,
        dto.venue,
      ]),
    )
    .digest('hex');
}

/**
 * A stored provenance outside the closed vocabulary is read as UNVERIFIED: the
 * label may only ever claim verification for an exact, known verified value.
 */
function provenanceOf(stored: string): PublicationProvenance {
  return (
    PUBLICATION_PROVENANCE.find((value) => value === stored) ?? 'UNVERIFIED'
  );
}

function publicationView(row: {
  id: string;
  project_id: string;
  identifier_kind: string;
  identifier_value: string;
  contributor_roles: string[];
  venue: string;
  provenance_status: string;
  public_disclosure: boolean;
}) {
  // The label is derived from the stored provenance on every read, so a replay
  // and a first write present the same disclaimer.
  const provenance = provenanceOf(row.provenance_status);
  const verified = provenance === 'VERIFIED_BY_CONFIGURED_SOURCE';
  return {
    id: row.id,
    label: verified
      ? 'Verified by a configured source'
      : 'Author-asserted; not verified by BrightPath',
    project_id: row.project_id,
    identifier_kind: row.identifier_kind,
    identifier_value: row.identifier_value,
    contributor_roles: [...row.contributor_roles],
    venue: row.venue,
    provenance_status: provenance,
    public_disclosure: row.public_disclosure,
  };
}
