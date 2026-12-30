import type { ConcernKind } from '../employmentApi';

export const KIND_HELP: Record<ConcernKind, { title: string; body: string }> = {
  complaint: {
    title: 'Workplace complaint',
    body: 'A concern about how you have been treated at work, or about workplace conduct.',
  },
  safeguarding: {
    title: 'Safeguarding report',
    body: 'A concern that a child or another person may be at risk of harm. This is kept separate from workplace complaints.',
  },
};
