import { governanceResourceEnded } from './panels/research-governance-read.helper';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { CreateResearchReviewDto } from './dto/university-research-review.dto';

/** The review as a reader may see it: internal notes are never part of any view. */
export interface ResearchReviewView {
  id: string;
  project_id: string;
  examined_version: number;
  decision: string;
  appeal_state: string;
  feedback_audiences: string[];
  created_at: Date;
}

export function reviewView(row: {
  id: string;
  project_id: string;
  examined_version: number;
  decision: string;
  appeal_state: string;
  feedback_audiences: string[];
  created_at: Date;
}): ResearchReviewView {
  return {
    id: row.id,
    project_id: row.project_id,
    examined_version: row.examined_version,
    decision: row.decision,
    appeal_state: row.appeal_state,
    feedback_audiences: [...row.feedback_audiences],
    created_at: row.created_at,
  };
}

/** Digest of the request as the intent first carried it; a replay must match it. */
export function reviewDigest(
  projectId: string,
  dto: CreateResearchReviewDto,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        projectId,
        dto.examined_version,
        dto.decision,
        dto.reasons ?? [],
        [...(dto.feedback_audiences ?? [])].sort(),
        dto.internal_notes ?? null,
        [...(dto.declared_conflict_person_ids ?? [])].sort(),
      ]),
    )
    .digest('hex');
}

/** Maps the pure verdict code to its registered domain error. */
export function reviewDenial(
  code: string,
  currentVersion: number,
): DomainException {
  switch (code) {
    case 'AUTHORITY_MISSING':
      return new DomainException(
        ErrorCode.RESEARCH_AUTHORITY_MISSING,
        'A live panel authority for this project is required',
        { pendingDecision: 'panel review authority' },
      );
    case 'VERSION_CONFLICT':
      return new DomainException(
        ErrorCode.RESEARCH_VERSION_CONFLICT,
        'The examined version is not the current proposal version',
        { currentVersion },
      );
    case 'CONFLICT_OF_INTEREST':
      return new DomainException(
        ErrorCode.RESEARCH_CONFLICT_OF_INTEREST,
        'The panel member has a declared or detected conflict',
      );
    default:
      return new DomainException(
        ErrorCode.RESEARCH_REASON_REQUIRED,
        'A reason is required for this decision',
      );
  }
}

/**
 * The panel authority row in force for this staff member on this project at
 * the current instant, or null. Only rows inside the caller's school match.
 */
export async function findLivePanelRow(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  projectId: string,
  staffId: string,
) {
  const now = new Date();
  let after: string | undefined;
  for (let count = 0; count < 100; count++) {
    const row = await prisma.research_panel_members.findFirst({
      where: {
        ...(after ? { id: { gt: after } } : {}),
        tenant_id: tenantId,
        organization_id: organizationId,
        project_id: projectId,
        staff_id: staffId,
        valid_from: { lte: now },
        OR: [{ valid_to: null }, { valid_to: { gt: now } }],
      },
      orderBy: { id: 'asc' },
      select: { id: true },
    });
    if (!row) return null;
    // FR-031: a recorded ending is terminal for the seat it names.
    const ended = await governanceResourceEnded(
      prisma,
      tenantId,
      organizationId,
      row.id,
      now,
    );
    if (!ended) return row;
    after = row.id;
  }
  // An incomplete authority scan is unavailable, never an inferred grant.
  return null;
}

export function intentConflict(): DomainException {
  return new DomainException(
    ErrorCode.RESEARCH_INTENT_CONFLICT,
    'This intent was already used for a different panel decision',
  );
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
