export const publishedGradesKey = (assessmentId: string) =>
  ['academic-publication', 'published', assessmentId] as const;

export const awaitingPublicationKey = (assessmentId: string) =>
  ['academic-publication', 'awaiting-publication', assessmentId] as const;

/** The only columns this table may render (allowlist; FR-001). */
export const PUBLISHED_COLUMNS = ['Learner', 'Version', 'Value', 'History'] as const;
