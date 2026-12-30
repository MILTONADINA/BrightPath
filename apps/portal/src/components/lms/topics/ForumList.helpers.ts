import { useMemo } from 'react';
import { useLmsForums } from '@/hooks/queries/useLmsTopics';
import type { LmsForumView } from '@/lib/api/lms/topics';

/** Distinct courses of the loaded forums, for the course-scoped Module access section. */
export function coursesOf(forums: readonly LmsForumView[]): { id: string; label: string }[] {
  const seen = new Map<string, string>();
  for (const f of forums) {
    if (f.course_id && !seen.has(f.course_id)) {
      seen.set(f.course_id, f.course_title || `Course ${f.course_id.slice(0, 8)}`);
    }
  }
  return [...seen].map(([id, label]) => ({ id, label }));
}

export function useLoadedForums() {
  const query = useLmsForums();
  const forums = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  return { query, forums };
}
