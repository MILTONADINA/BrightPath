import type { Prisma } from '@prisma/client';
import {
  refuse,
  type FactInput,
  type QualificationScope,
} from './qualification-contract';

type Db = Prisma.TransactionClient;

export async function assertFactDetails(
  tx: Db,
  scope: QualificationScope,
  input: FactInput,
  now: Date,
): Promise<void> {
  const d = input.details;
  if (input.family === 'supervisor_conflict') {
    if (
      !input.related_person_id ||
      !['supervision', 'examination'].includes(input.purpose) ||
      !['declared', 'clear', 'conflict', 'revoked'].includes(input.state)
    )
      refuse('QUALIFICATION_CONFLICT_SCOPE_REQUIRED');
    const person = await tx.students.findFirst({
      where: { ...scope, id: input.related_person_id, deleted_at: null },
      select: { id: true },
    });
    if (!person) refuse('QUALIFICATION_RESOURCE_NOT_AVAILABLE');
    if (input.state === 'declared') {
      if (
        input.declaration_id !== null ||
        typeof d.disclosure !== 'string' ||
        !['clear', 'conflict'].includes(d.disclosure)
      )
        refuse('QUALIFICATION_DECLARATION_REQUIRED');
    } else if (input.state !== 'revoked') {
      const declaration = await tx.university_qualification_facts.findFirst({
        where: {
          ...scope,
          id: input.declaration_id ?? '',
          family: input.family,
          programme_id: input.programme_id,
          subject_id: input.subject_id,
          criterion: input.criterion,
          purpose: input.purpose,
          related_person_id: input.related_person_id,
          state: 'declared',
          effective_from: { lte: now },
          effective_to: { gt: now },
        },
      });
      if (
        !declaration ||
        input.supersedes_id !== declaration.id ||
        input.effective_from < declaration.effective_from ||
        input.effective_to > declaration.effective_to
      )
        refuse('QUALIFICATION_DECLARATION_REQUIRED');
      const details = declaration.details;
      if (
        input.state === 'clear' &&
        (typeof details !== 'object' ||
          details === null ||
          Array.isArray(details) ||
          details.disclosure !== 'clear' ||
          (input.purpose === 'examination' &&
            details.acceptance !== 'accepted'))
      )
        refuse('QUALIFICATION_CONFLICT_NOT_CLEARED');
    }
    return;
  }
  if (
    input.purpose !== 'academic' ||
    input.related_person_id !== null ||
    input.declaration_id !== null ||
    !['accepted', 'rejected', 'revoked'].includes(input.state)
  )
    refuse('QUALIFICATION_FACT_STATE_INVALID');
  if (input.family === 'achievement') {
    if (
      typeof d.source_kind !== 'string' ||
      !['published_result', 'transfer', 'equivalency'].includes(
        d.source_kind,
      ) ||
      typeof d.source_id !== 'string' ||
      !d.source_id.trim() ||
      !Number.isInteger(d.source_version) ||
      Number(d.source_version) < 1 ||
      typeof d.passed !== 'boolean' ||
      typeof d.transfer_corrected !== 'boolean' ||
      typeof d.grade_state !== 'string' ||
      !['published', 'unpublished'].includes(d.grade_state)
    )
      refuse('QUALIFICATION_ACHIEVEMENT_PROVENANCE_REQUIRED');
    if (
      input.state === 'accepted' &&
      (d.grade_state !== 'published' || d.transfer_corrected)
    )
      refuse('QUALIFICATION_ACHIEVEMENT_NOT_CURRENT');
  }
  if (input.family === 'prerequisite_waiver') {
    if (
      !Number.isInteger(d.rule_version) ||
      Number(d.rule_version) < 1 ||
      typeof d.evidence_id !== 'string'
    )
      refuse('QUALIFICATION_WAIVER_EVIDENCE_REQUIRED');
    const evidence = await tx.university_qualification_facts.findFirst({
      where: {
        ...scope,
        id: d.evidence_id,
        family: 'achievement',
        programme_id: input.programme_id,
        subject_id: input.subject_id,
        state: 'accepted',
        effective_from: { lte: now },
        effective_to: { gt: now },
      },
    });
    if (!evidence) refuse('QUALIFICATION_WAIVER_EVIDENCE_REQUIRED');
    const newer = await tx.university_qualification_facts.findFirst({
      where: {
        ...scope,
        family: evidence.family,
        programme_id: evidence.programme_id,
        subject_id: evidence.subject_id,
        criterion: evidence.criterion,
        purpose: evidence.purpose,
        version: { gt: evidence.version },
        effective_from: { lte: now },
      },
      select: { id: true },
    });
    if (newer) refuse('QUALIFICATION_WAIVER_EVIDENCE_STALE');
  }
}
