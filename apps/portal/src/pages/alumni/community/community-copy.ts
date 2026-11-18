/**
 * Plain-language copy and code-to-message maps for the alumni newsletter and
 * community screens (feature 47). Errors are discriminated by `code`, never by
 * HTTP status (features/README.md cross-spec convention 4).
 */

import type {
  CommunityLinkMissingReason,
  CommunitySpace,
  NewsletterContentKind,
} from '@/lib/api/alumni-community';

export type NoticeTone = 'info' | 'success' | 'warning' | 'error';

export interface CodedMessage {
  tone: NoticeTone;
  text: string;
}

export const CONTENT_KIND_LABELS: Record<NewsletterContentKind, string> = {
  INSTITUTION_UPDATE: 'Institution update',
  EVENT: 'Event',
  ACHIEVEMENT: 'Achievement',
};

export const SPACE_LABELS: Record<CommunitySpace, string> = {
  news: 'News',
  forum: 'Forum',
  gallery: 'Gallery',
};

export const MISSING_LABELS: Record<CommunityLinkMissingReason, string> = {
  owner: 'Add the responsible owner of this community.',
  privacy_notice: 'Add a privacy notice.',
  moderation_notice: 'Add a moderation notice.',
  exit_path: 'Add an exit path that tells members how to leave.',
  url_not_https: 'The community link must start with https://',
};

/** Shared release/authority/idempotency codes common to every operation here. */
const SHARED: Record<string, CodedMessage> = {
  'RELEASE.OPERATION.DISABLED': {
    tone: 'warning',
    text: 'This feature is not switched on for your school yet.',
  },
  'RELEASE.AUTHORITY.UNAVAILABLE': {
    tone: 'warning',
    text: 'This feature is temporarily unavailable. Try again later.',
  },
  RELEASE_AUTHORITY_UNAVAILABLE: {
    tone: 'warning',
    text: 'This feature is temporarily unavailable. Try again later.',
  },
  'ALUMNI.CAPABILITY.DENIED': {
    tone: 'error',
    text: 'You do not have permission to do this for this school.',
  },
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: {
    tone: 'error',
    text: 'This request changed after it was sent. Review it and submit again.',
  },
  'VALIDATION.FAILED': {
    tone: 'error',
    text: 'Some fields are not valid. Check the form and try again.',
  },
};

export const NEWSLETTER_MESSAGES: Record<string, CodedMessage> = {
  ...SHARED,
  'ALUMNI.NEWSLETTER.CONTENT_EMPTY': {
    tone: 'error',
    text: 'A newsletter needs at least one approved content block.',
  },
  'ALUMNI.NEWSLETTER.NOT_FOUND': {
    tone: 'error',
    text: 'That newsletter was not found for your school.',
  },
  'ALUMNI.NEWSLETTER.VERSION_CONFLICT': {
    tone: 'warning',
    text: 'This newsletter changed or was already approved. Reload it before approving.',
  },
};

export const COMMUNITY_MESSAGES: Record<string, CodedMessage> = {
  ...SHARED,
  'ALUMNI.COMMUNITY.LINK_INCOMPLETE': {
    tone: 'error',
    text: 'Publication refused. A community link needs an owner, a privacy notice, a moderation notice and an exit path.',
  },
  'ALUMNI.COMMUNITY.LINK_NOT_FOUND': {
    tone: 'error',
    text: 'That community link was not found for your school.',
  },
  'ALUMNI.COMMUNITY.SPACE_UNAVAILABLE': {
    tone: 'info',
    text: 'Unavailable. This space opens only when a moderated service is in place.',
  },
};

export const OFFLINE_MESSAGE: CodedMessage = {
  tone: 'warning',
  text: 'You appear to be offline. This action needs a connection.',
};

export const UNKNOWN_MESSAGE: CodedMessage = {
  tone: 'error',
  text: 'Something went wrong. Try again.',
};

export function messageForCode(
  code: string | null,
  table: Record<string, CodedMessage>,
): CodedMessage {
  if (code && Object.prototype.hasOwnProperty.call(table, code)) return table[code];
  if (!code && typeof navigator !== 'undefined' && navigator.onLine === false) return OFFLINE_MESSAGE;
  return UNKNOWN_MESSAGE;
}

/** Frequency indicator (FR-005): the platform states its rule, not a number it cannot read. */
export const NEWSLETTER_FREQUENCY_TEXT =
  'Sent only to alumni who subscribed to the newsletter, and never more often than each one chose. Items over a person’s limit wait for their next period; withdrawn subscriptions stop queued copies.';

/** Product copy for FR-009: BrightPath never vouches for a provider. */
export const NO_ENDORSEMENT_TEXT =
  'Run by its owner, not by BrightPath. BrightPath does not vouch for the provider.';
