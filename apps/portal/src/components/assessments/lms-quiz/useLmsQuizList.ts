import { useInfiniteQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { fetchLmsQuizPage, LMS_QUIZ_DEFAULT_LIMIT, LmsQuizApiError } from './lmsQuizApi';
import type { LmsQuizPage } from './lmsQuizTypes';

/**
 * Feature 70 US-70.1: the staff quiz list is also the availability probe. The section, its tab
 * and any navigation render only after the server affirmatively returns a page (deny by default).
 */
export function lmsQuizListKey(organizationId: string | null) {
  return ['lms-quiz-journey', 'quizzes', organizationId] as const;
}

export function useLmsQuizList() {
  const auth = useAuth();
  // No school in context means no scope: the section stays hidden (deny by default).
  const organizationId =
    typeof auth.getCurrentOrganizationId === 'function' ? auth.getCurrentOrganizationId() ?? null : null;
  const query = useInfiniteQuery<LmsQuizPage, LmsQuizApiError>({
    queryKey: lmsQuizListKey(organizationId),
    enabled: organizationId !== null,
    retry: false,
    refetchOnWindowFocus: false,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      fetchLmsQuizPage(organizationId as string, pageParam as string | null, LMS_QUIZ_DEFAULT_LIMIT),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
  const firstPageReceived = (query.data?.pages.length ?? 0) > 0;
  const denied = query.error?.kind === 'denied';
  return {
    organizationId,
    query,
    /** True only after an affirmative first page and no later denial. */
    available: organizationId !== null && firstPageReceived && !denied,
    items: query.data?.pages.flatMap((p) => p.items) ?? [],
  };
}

/** The school's IANA zone. Null when unset: never fall back to the browser's zone. */
export function useLmsSchoolTimezone(): string | null {
  const { locale } = useTenantConfig();
  const tz = locale?.timezone;
  return typeof tz === 'string' && tz.trim() !== '' ? tz : null;
}

/** Formats a server instant in the school zone; an unset zone yields a neutral label. */
export function formatSchoolInstant(iso: string, timezone: string | null): string {
  if (!timezone) return 'School time zone not set';
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return 'Unknown time';
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone,
    }).format(instant);
  } catch {
    return 'School time zone not recognised';
  }
}

/** Formats a school-local wall time (YYYY-MM-DDTHH:mm) without reinterpreting its zone. */
export function formatSchoolWallTime(local: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return local;
  const asUtc = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(asUtc);
}
