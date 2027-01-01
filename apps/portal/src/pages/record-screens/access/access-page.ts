import { useInfiniteQuery } from '@tanstack/react-query';
import { callOperation } from '../recordApi';

export type Family = 'guardian_access' | 'accommodations';
export type Target = 'guardian' | 'accommodation' | 'policy';
export type Picker = 'students' | 'guardians' | 'policies' | 'materials';
export interface Row {
  id: string;
  label: string;
  version: number;
  profile?: string;
  target: Target;
  state: 'approved' | 'revoked';
  published: boolean;
  reviewable: boolean;
  current: boolean;
  content: string;
  reason: string;
  evidence: string;
  provenance: string;
  from: string;
  until: string;
  studentId?: string;
  guardianUserId?: string;
  materialId?: string;
  policyId?: string;
  publicationVersion?: number;
  releaseProfileVersion?: string;
  projection?: 'summary' | 'content';
}
export interface Scope {
  school: string;
  family: Family;
}
interface Page {
  data: Row[];
  nextCursor: string | null;
}
export function useAccessPage(scope: Scope, view: Picker | 'history', studentId?: string) {
  return useInfiniteQuery({
    queryKey: ['learning-access', scope.school, scope.family, view, studentId],
    initialPageParam: undefined as string | undefined,
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
    enabled: view !== 'guardians' || !!studentId,
    queryFn: ({ pageParam }) =>
      callOperation<Page>('LmsAccessController_list', {
        path: { family: scope.family },
        params: { view, studentId, after: pageParam, limit: 30 },
      }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}
