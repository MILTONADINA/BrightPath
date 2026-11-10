import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';

/**
 * Policy helpers for BP-ACADEMIC-SUBJECT-001 (feature-24 FR-013).
 *
 * Subjects are definitions scoped to one ADR-006 leaf school. Codes are unique
 * per leaf among non-archived versions after normalisation. Supersede and
 * archive never delete a row, so grades and other references keep resolving.
 */

export type SubjectVersionStatus = 'active' | 'superseded' | 'archived';

export interface SubjectVersionRef {
  id: string;
  organization_id: string;
  code: string;
  name: string;
  curriculum_version: string | null;
  status: SubjectVersionStatus;
  version: number;
}

/** Trim, NFC-normalise, collapse internal whitespace and fold case. */
export function normalizeSubjectCode(code: string): string {
  return code.normalize('NFC').trim().replace(/\s+/g, ' ').toUpperCase();
}

/**
 * Refuses a code already used by an ACTIVE subject of the same leaf. Superseded
 * and archived rows are history and no longer hold a code, so the superseding
 * version can keep the code. Rows from a sibling leaf are ignored: the same code
 * is independent per school (BP-ACADEMIC-SUBJECT-AC-001).
 */
export function assertSubjectCodeAvailable(
  existing: readonly SubjectVersionRef[],
  input: { organization_id: string; code: string },
): void {
  const wanted = normalizeSubjectCode(input.code);
  const clash = existing.some(
    (subject) =>
      subject.organization_id === input.organization_id &&
      subject.status === 'active' &&
      normalizeSubjectCode(subject.code) === wanted,
  );
  if (clash) {
    throw new ConflictException(
      'Subject code is already in use in this school',
    );
  }
}

export interface SubjectSupersessionPlan {
  next_version: number;
  prior_version_id: string;
  prior_status: 'superseded';
  /** The prior row is kept; history is never overwritten or deleted. */
  prior_row_deleted: false;
}

/**
 * Plans a curriculum-version change. The current active row becomes
 * `superseded` and stays readable; the new version links back to it.
 */
export function planSubjectSupersession(
  current: SubjectVersionRef,
  next: { name: string; curriculum_version: string },
): SubjectSupersessionPlan {
  if (current.status !== 'active') {
    throw new ConflictException('Only an active subject can be superseded');
  }
  if (!next.name.trim() || !next.curriculum_version.trim()) {
    throw new UnprocessableEntityException(
      'Subject name and curriculum version are required',
    );
  }
  return {
    next_version: current.version + 1,
    prior_version_id: current.id,
    prior_status: 'superseded',
    prior_row_deleted: false,
  };
}

/**
 * Archiving is a status change. An archived subject stops being selectable for
 * new work, but its references (grades and similar) still resolve to it.
 */
export function planSubjectArchive(current: SubjectVersionRef): {
  status: 'archived';
  row_deleted: false;
} {
  if (current.status === 'archived') {
    throw new ConflictException('Subject is already archived');
  }
  return { status: 'archived', row_deleted: false };
}

/** Only active subjects may be chosen for new work. */
export function isSelectableForNewWork(subject: SubjectVersionRef): boolean {
  return subject.status === 'active';
}
