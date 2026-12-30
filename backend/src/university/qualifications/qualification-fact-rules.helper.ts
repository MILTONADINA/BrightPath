import type { Prisma } from '@prisma/client';
import type { QualificationFactDto } from '../dto/university-qualification.dto';
import {
  refuse,
  type QualificationFamily,
  type QualificationScope,
} from './qualification-contract';

/** The person behind a subject id, so an id cannot conceal self-approval. */
export async function subjectPerson(
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  family: QualificationFamily,
  id: string,
): Promise<string> {
  if (family === 'achievement' || family === 'prerequisite_waiver') {
    const student = await tx.students.findFirst({
      where: { ...scope, id, deleted_at: null, current_status: 'active' },
      select: { profile_id: true },
    });
    if (student?.profile_id) return student.profile_id;
  } else if (family === 'delivery_provider') {
    const person = await tx.profiles.findFirst({
      where: { ...scope, id, archived_at: null, status: 'active' },
      select: { id: true },
    });
    if (person) return person.id;
  } else {
    const staff = await tx.staff.findFirst({
      where: { ...scope, id, deleted_at: null, employment_status: 'active' },
      select: { user_id: true },
    });
    if (staff?.user_id) return staff.user_id;
  }
  return refuse('QUALIFICATION_SUBJECT_NOT_AVAILABLE');
}

/** The typed columns of one family, checked; other families' columns stay null. */
export async function familyColumns(
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  family: QualificationFamily,
  dto: QualificationFactDto,
) {
  if (family === 'achievement') {
    const { source_kind, source_id, source_version, passed, grade_state } = dto;
    const corrected = dto.transfer_corrected ?? false;
    if (
      !source_kind ||
      !source_id ||
      !source_version ||
      passed === undefined ||
      !grade_state
    )
      refuse('QUALIFICATION_ACHIEVEMENT_PROVENANCE_REQUIRED');
    if (dto.state === 'accepted' && (grade_state !== 'published' || corrected))
      refuse('QUALIFICATION_ACHIEVEMENT_NOT_CURRENT');
    return {
      source_kind,
      source_id,
      source_version,
      passed,
      transfer_corrected: corrected,
      grade_state,
    };
  }
  if (family === 'prerequisite_waiver') {
    const { rule_version, evidence_id } = dto;
    if (!rule_version || !evidence_id)
      refuse('QUALIFICATION_WAIVER_EVIDENCE_REQUIRED');
    const now = new Date();
    const evidence = await tx.university_qualification_facts.findFirst({
      where: {
        ...scope,
        id: evidence_id,
        family: 'achievement',
        programme_id: dto.programme_id,
        subject_id: dto.subject_id,
        state: 'accepted',
        effective_to: { gt: now },
      },
    });
    if (!evidence) refuse('QUALIFICATION_WAIVER_EVIDENCE_REQUIRED');
    const newer = await tx.university_qualification_facts.findFirst({
      where: {
        ...scope,
        family: 'achievement',
        programme_id: dto.programme_id,
        subject_id: dto.subject_id,
        criterion: evidence.criterion,
        version: { gt: evidence.version },
      },
      select: { id: true },
    });
    if (newer) refuse('QUALIFICATION_WAIVER_EVIDENCE_STALE');
    return { rule_version, evidence_id };
  }
  return {};
}
