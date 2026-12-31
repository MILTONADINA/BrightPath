/** The three reads of the screen and its one write at a time. */
import { useRef } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { listCourses, listDepartments, listDrafts, type Page } from '@/lib/api/university/course-catalogue';

const KEY = ['university', 'course-catalogue'];
const next = (last: Page<unknown>) => last.next_cursor ?? undefined;

export function useCourseCatalogueReads() {
  const courses = useInfiniteQuery({
    queryKey: [...KEY, 'courses'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => listCourses(pageParam),
    getNextPageParam: next,
  });
  const drafts = useInfiniteQuery({
    queryKey: [...KEY, 'drafts'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => listDrafts(pageParam),
    getNextPageParam: next,
  });
  const departments = useInfiniteQuery({
    queryKey: [...KEY, 'departments'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => listDepartments(pageParam),
    getNextPageParam: next,
  });
  return { courses, drafts, departments };
}

export function useCourseCatalogueWrite(onDone: () => void) {
  const queryClient = useQueryClient();
  const intent = useRef<{ key: string; id: string } | null>(null);
  const write = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onSuccess: () => {
      intent.current = null;
      onDone();
    },
    // After a refusal too: the row may have moved on.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: KEY });
    },
  });
  /** A repeat of the same request keeps its intent, so it cannot write twice. */
  const intentFor = (payload: unknown) => {
    const key = JSON.stringify(payload);
    const id = intent.current?.key === key ? intent.current.id : crypto.randomUUID();
    intent.current = { key, id };
    return id;
  };
  return { write, intentFor };
}
