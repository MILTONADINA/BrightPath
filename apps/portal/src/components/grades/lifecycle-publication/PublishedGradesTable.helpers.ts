export const publishedGradesKey = (assessmentId: string) =>
  ['academic-publication', 'published', assessmentId] as const;

/** The only columns this table may render (allowlist; FR-001). */
export const PUBLISHED_COLUMNS = ['Learner', 'Version', 'Value', 'History'] as const;
