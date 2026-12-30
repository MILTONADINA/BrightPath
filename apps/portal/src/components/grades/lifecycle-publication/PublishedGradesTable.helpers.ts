export const publishedGradesKey = (assessmentId: string) =>
  ['academic-publication', 'published', assessmentId] as const;

/** The only columns this table may render (allowlist; FR-001). */
export const PUBLISHED_COLUMNS = ['Learner', 'Class', 'Version', 'Value', 'History'] as const;

/** FR-024: a learner is shown by name, never by id. */
export const learnerDisplay = (name: string | null | undefined) => name ?? 'Name not available';
export const classDisplay = (name: string | null | undefined) => name ?? 'Name not available';
