import type { Prisma, university_qualification_facts } from '@prisma/client';
import type { QualificationFactDto } from '../dto/university-qualification.dto';
import {
  conflict,
  refuse,
  type QualificationFamily,
  type QualificationScope,
} from './qualification-contract';
import { publishedSources } from './qualification-evidence.helper';
import { publishedRule } from './qualification-rule.helper';
import { requireProgramme } from './qualification-scope.helper';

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
    if (!source_kind || !source_id || passed === undefined || !grade_state)
      refuse('QUALIFICATION_ACHIEVEMENT_PROVENANCE_REQUIRED');
    if (dto.state === 'accepted' && (grade_state !== 'published' || corrected))
      refuse('QUALIFICATION_ACHIEVEMENT_NOT_CURRENT');
    if (source_kind !== 'published_result')
      refuse('QUALIFICATION_ACHIEVEMENT_PROVENANCE_REQUIRED');
    const source = (await publishedSources(tx, scope, dto.subject_id)).find(
      (item) => item.id === source_id,
    );
    if (
      !source ||
      (source_version != null && source.version !== source_version)
    )
      refuse('QUALIFICATION_ACHIEVEMENT_NOT_CURRENT');
    return {
      source_kind,
      source_id,
      source_version: source.version,
      passed,
      transfer_corrected: corrected,
      grade_state,
    };
  }
  if (family === 'prerequisite_waiver') {
    const { evidence_id } = dto;
    if (!evidence_id) refuse('QUALIFICATION_WAIVER_EVIDENCE_REQUIRED');
    const now = new Date();
    const evidence = await tx.university_qualification_facts.findFirst({
      where: {
        ...scope,
        id: evidence_id,
        family: 'achievement',
        programme_id: dto.programme_id,
        subject_id: dto.subject_id,
        state: 'accepted',
        effective_from: { lte: now },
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
    const rule = await publishedRule(tx, scope, dto);
    return {
      rule_version: rule.version,
      rule_course_key: rule.course_key,
      evidence_id,
    };
  }
  return {};
}

/**
 * A withdrawal rests on the record it ends, so a closed programme, a departed
 * subject or a lapsed policy cannot keep an accepted record current.
 */
export const carriedFrom = (prior: university_qualification_facts) => ({
  policy_id: prior.policy_id,
  subject_person_id: prior.subject_person_id,
  source_kind: prior.source_kind,
  source_id: prior.source_id,
  source_version: prior.source_version,
  passed: prior.passed,
  transfer_corrected: prior.transfer_corrected,
  grade_state: prior.grade_state,
  rule_version: prior.rule_version,
  rule_course_key: prior.rule_course_key,
  evidence_id: prior.evidence_id,
});

/**
 * The course whose rule a waiver answers; '' in every other family. Records of
 * one course are one history, so a waiver of one never replaces another's.
 */
export async function ruleCourse(
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  family: QualificationFamily,
  dto: QualificationFactDto,
): Promise<string> {
  if (family !== 'prerequisite_waiver') return '';
  // A withdrawal names the record it ends; its rule may no longer be published.
  if (dto.state === 'revoked' && dto.supersedes_id) {
    const ended = await tx.university_qualification_facts.findFirst({
      where: {
        ...scope,
        family,
        id: dto.supersedes_id,
        programme_id: dto.programme_id,
        subject_id: dto.subject_id,
        criterion: dto.criterion,
      },
      select: { rule_course_key: true },
    });
    return ended?.rule_course_key ?? conflict();
  }
  return (await publishedRule(tx, scope, dto)).course_key;
}

/** What an acceptance or rejection needs: current programme, person and policy. */
export async function admissionBasis(
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  family: QualificationFamily,
  dto: QualificationFactDto,
  now: Date,
  actorId: string,
) {
  await requireProgramme(tx, scope, dto.programme_id);
  const subject_person_id = await subjectPerson(
    tx,
    scope,
    family,
    dto.subject_id,
  );
  if (subject_person_id === actorId)
    refuse('QUALIFICATION_SELF_APPROVAL_REFUSED');
  const policy = await tx.university_qualification_policies.findFirst({
    where: {
      ...scope,
      family,
      programme_id: dto.programme_id,
      effective_from: { lte: now },
    },
    orderBy: { version: 'desc' },
  });
  if (!policy || policy.effective_to <= now)
    refuse('QUALIFICATION_POLICY_NOT_PUBLISHED');
  if (!policy.codes.includes(dto.criterion))
    refuse('QUALIFICATION_CODE_NOT_PUBLISHED');
  if (dto.effective_to > policy.effective_to)
    refuse('QUALIFICATION_WINDOW_INVALID');
  return {
    ...(await familyColumns(tx, scope, family, dto)),
    policy_id: policy.id,
    subject_person_id,
  };
}
