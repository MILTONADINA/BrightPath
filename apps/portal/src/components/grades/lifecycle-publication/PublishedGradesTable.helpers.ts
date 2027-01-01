import { useContext } from 'react';
import { AuthContext } from '@/lib/auth/auth-context-object';

/** Never reuse a review or publication result across schools or sessions. */
export function useGradeScope() {
  const auth = useContext(AuthContext);
  return JSON.stringify([auth?.profile?.tenant_id, auth?.getCurrentOrganizationId?.(), auth?.user?.id]);
}

export const gradeScopeKey = (scope: string) => ['academic-publication', scope] as const;
export const publishedGradesKey = (scope: string, assessmentId: string) =>
  [...gradeScopeKey(scope), 'published', assessmentId] as const;

/** The only columns this table may render (allowlist; FR-001). */
export const PUBLISHED_COLUMNS = ['Learner', 'Version', 'Value', 'History'] as const;
