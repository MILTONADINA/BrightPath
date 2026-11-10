import { normalizeSubjectCode } from './academic-subject-version.helper';
import { academicRequestDigest } from './academic-version-intent.helper';
import type {
  CreateSubjectDefinitionDto,
  SupersedeSubjectDefinitionDto,
} from './dto/subject-definition.dto';

/**
 * Semantic digests for subject intents (FR-003). The acting principal is part of
 * the digest, so an intent replayed by another principal is a conflict, not a
 * replay of someone else's effect.
 */
export function subjectCreateDigest(
  actorUserId: string,
  dto: CreateSubjectDefinitionDto,
  code: string,
): string {
  return academicRequestDigest({
    kind: 'academic.subject',
    actor_user_id: actorUserId,
    operation: 'create',
    organization_id: dto.organization_id,
    code_normalized: normalizeSubjectCode(code),
    name: dto.name.trim(),
    description: dto.description ?? null,
    category: dto.category ?? null,
    curriculum_version: dto.curriculum_version ?? null,
  });
}

export function subjectSupersedeDigest(
  actorUserId: string,
  subjectId: string,
  dto: SupersedeSubjectDefinitionDto,
): string {
  return academicRequestDigest({
    kind: 'academic.subject',
    actor_user_id: actorUserId,
    operation: 'supersede',
    subject_id: subjectId,
    name: dto.name.trim(),
    curriculum_version: dto.curriculum_version.trim(),
    description: dto.description ?? null,
    category: dto.category ?? null,
  });
}

/**
 * Archive intent digest (FR-003). The archive binds the acting principal and the
 * exact subject; a replay of the same intent for another subject is a conflict.
 */
export function subjectArchiveDigest(
  actorUserId: string,
  subjectId: string,
): string {
  return academicRequestDigest({
    kind: 'academic.subject',
    actor_user_id: actorUserId,
    operation: 'archive',
    subject_id: subjectId,
  });
}
