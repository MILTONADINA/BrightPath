/**
 * Utility functions for GradeRelease page
 */

export function computeReleaseStats(assessments: Array<{ is_published: boolean }> | undefined) {
  const publishedCount = assessments?.filter(a => a.is_published).length || 0;
  const unpublishedCount = assessments?.filter(a => !a.is_published).length || 0;
  const totalCount = assessments?.length || 0;
  const progressPercent = totalCount > 0 ? (publishedCount / totalCount) * 100 : 0;
  return { publishedCount, unpublishedCount, totalCount, progressPercent };
}
