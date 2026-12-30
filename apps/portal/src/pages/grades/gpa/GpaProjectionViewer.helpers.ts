import { type GpaProjection } from '@/lib/api/transcript-gpa-config';

export function projectionOutcome(before: GpaProjection | undefined, after: GpaProjection): string {
  if (before && before.id === after.id) return `Unchanged: the same frozen results and rule give the same content address (version ${after.version_no}).`;
  if (after.supersedes) return `Version ${after.version_no} published; it supersedes the previous version, which is retained.`;
  return `Version ${after.version_no} published.`;
}
