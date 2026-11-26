/**
 * Non-component helpers of the feature 31 academic structure screens: the
 * online flag, the draft-error wording and the term-line parser.
 */
import { useEffect, useState } from 'react';
import type { CalendarDraftError, CalendarTerm } from '@/lib/api/academic-versions';

export const ACADEMIC_OFFLINE_NOTICE =
  'You are offline. Nothing is saved or queued on this device. Reconnect to continue.';

/** Online flag that follows the browser's online/offline events. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

const DRAFT_ERROR_TEXT: Record<CalendarDraftError['code'], string> = {
  NO_TERMS: 'Add at least one term.',
  TERM_NO_DUPLICATE: 'Two terms share the same number.',
  TERM_DATES_REVERSED: 'The term ends before it starts.',
  TERM_OUTSIDE_YEAR: 'The term falls outside the academic year.',
  TERMS_OVERLAP: 'Two terms overlap.',
};

export function describeDraftError(error: CalendarDraftError): string {
  const where =
    error.term_no === null
      ? ''
      : error.other_term_no
        ? `Terms ${error.term_no} and ${error.other_term_no}: `
        : `Term ${error.term_no}: `;
  return `${where}${DRAFT_ERROR_TEXT[error.code] ?? error.code}`;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** One term per line: Label, YYYY-MM-DD, YYYY-MM-DD. Line order is the term number. */
export function parseTerms(text: string): CalendarTerm[] | null {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const terms = lines.map((line, i) => {
    const parts = line.split(',').map((p) => p.trim());
    const [ends, starts] = [parts.pop() ?? '', parts.pop() ?? ''];
    return { term_no: i + 1, label: parts.join(', '), starts_on: starts, ends_on: ends };
  });
  const ok = terms.length > 0 && terms.every((t) => t.label && DAY.test(t.starts_on) && DAY.test(t.ends_on));
  return ok ? terms : null;
}
