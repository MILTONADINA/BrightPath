import { PrismaService } from '../../prisma/prisma.service';
import {
  type JourneyAssignmentScope,
  journeyNotFound,
} from '../lms-assignment-journey.helper';

/** The exact published version a learner may read (FR-004). */
export interface LearnerPublishedVersion {
  assignmentId: string;
  publicationId: string;
  versionId: string;
  versionNo: number;
  title: string;
  instructions: string | null;
  maxScore: string;
  dueAt: string | null;
  resourceRefs: unknown;
  publishedAt: string;
}

/**
 * FR-004: the learner reads only the latest publication of an assignment whose
 * server-derived audience snapshot contains them, inside tenant and school leaf, and only
 * while currently enrolled (the caller has already resolved the enrolled student). Every
 * other case answers the same 404.
 */
export async function resolveLearnerPublishedVersion(
  prisma: PrismaService,
  scope: JourneyAssignmentScope,
  studentId: string,
): Promise<LearnerPublishedVersion> {
  const publication = await prisma.assignment_publications.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      assignment_id: scope.assignmentId,
    },
    orderBy: { published_at: 'desc' },
    select: { id: true, version_id: true, published_at: true },
  });
  if (!publication) throw journeyNotFound();
  const member = await prisma.assignment_audience_members.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      publication_id: publication.id,
      student_id: studentId,
    },
    select: { id: true },
  });
  if (!member) throw journeyNotFound();
  const version = await prisma.assignment_versions.findFirst({
    where: {
      id: publication.version_id,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      assignment_id: scope.assignmentId,
    },
  });
  if (!version) throw journeyNotFound();
  return {
    assignmentId: scope.assignmentId,
    publicationId: publication.id,
    versionId: version.id,
    versionNo: version.version_no,
    title: version.title,
    instructions: version.instructions,
    maxScore: version.max_score.toString(),
    dueAt: version.due_at ? version.due_at.toISOString() : null,
    resourceRefs: version.resource_refs,
    publishedAt: publication.published_at.toISOString(),
  };
}
