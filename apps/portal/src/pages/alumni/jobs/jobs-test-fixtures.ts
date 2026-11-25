// Shared fixtures for the row-named Alumni Jobs tests (FR-001, FR-003, FR-004,
// US-47.1, US-47.2). Shapes mirror the backend helper projections.
import type {
  AlumniJobHandoffNotice,
  AlumniJobListing,
  AlumniJobQueueItem,
  AlumniJobReportItem,
  AlumniJobStaffRow,
  KeysetPage,
} from '@/lib/api/alumni-jobs';

export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const POSTING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const POSTING_ID_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

export const LISTING: AlumniJobListing = {
  id: POSTING_ID,
  title: 'Junior data analyst',
  company: 'Acme Analytics',
  description: 'Work with the analytics team on reporting for regional clients.',
  expires_at: '2099-01-31T12:00:00.000Z',
  disclaimer: 'Posted by a verified graduate. BrightPath has not checked this employer.',
  abuse_report_route: `/alumni/jobs/${POSTING_ID}/reports`,
};

export const LISTING_2: AlumniJobListing = {
  ...LISTING,
  id: POSTING_ID_2,
  title: 'Field engineer',
  company: 'Bright Works',
  abuse_report_route: `/alumni/jobs/${POSTING_ID_2}/reports`,
};

export const STAFF_ROW: AlumniJobStaffRow = {
  id: POSTING_ID,
  organization_id: SCHOOL,
  title: 'Junior data analyst',
  company: 'Acme Analytics',
  moderation_state: 'PENDING',
  destination_result: 'VALID',
  expires_at: '2099-01-31T12:00:00.000Z',
  version: 1,
};

/** Server-loaded staff queue item (GET /alumni/jobs/moderation-queue). */
export const QUEUE_ITEM: AlumniJobQueueItem = {
  id: POSTING_ID,
  organization_id: SCHOOL,
  title: 'Junior data analyst',
  company: 'Acme Analytics',
  description: 'Work with the analytics team on reporting for regional clients.',
  poster_verified: true,
  is_own_posting: false,
  destination: {
    result: 'VALID',
    host: 'careers.acme.example',
    scheme: 'https',
    reason: null,
    validated_at: '2026-11-01T09:00:00.000Z',
  },
  audience: { graduation_years: [2018], programme_count: 1 },
  expires_at: '2099-01-31T12:00:00.000Z',
  moderation_state: 'PENDING',
  version: 1,
  latest_decision: null,
  report_count: 1,
};

export const REPORT_ITEM: AlumniJobReportItem = {
  id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  posting_id: POSTING_ID,
  reporter_ref: 'a1b2c3d4e5f6',
  reason: 'The employer link asks for a bank login',
  reported_at: '2026-11-05T08:30:00.000Z',
};

/**
 * Pages keyed to their own endpoint's DTO. A discovery page (AlumniJobListing)
 * is not a moderation-queue page: the queue item's `destination` is required by
 * backend/src/alumni/dto/alumni-job-moderation-queue.dto.ts, so serving a
 * listing to GET /alumni/jobs/moderation-queue is a wrong fixture, not a
 * missing field.
 */
export const QUEUE_PAGE: KeysetPage<AlumniJobQueueItem> = { items: [QUEUE_ITEM], next_cursor: null };

export const REPORTS_PAGE: KeysetPage<AlumniJobReportItem> = { items: [REPORT_ITEM], next_cursor: null };

export const NOTICE: AlumniJobHandoffNotice = {
  posting_id: POSTING_ID,
  company: 'Acme Analytics',
  destination_host: 'careers.acme.example',
  notice: {
    version: '2026-10-09.1',
    text:
      "You are leaving BrightPath. The employer's site has its own privacy rules. " +
      'BrightPath does not collect your CV or track your application.',
    external_identity_boundary:
      'The destination site is run by the employer, not by BrightPath or the school.',
    data_boundary: 'BrightPath sends no CV, profile or application data to the destination.',
    employer_access_boundary:
      'The employer receives nothing from BrightPath about you; anything you share is on their site.',
  },
  collects_cv: false,
  tracks_application: false,
};

/** Axios-like rejection carrying the canonical { error: { code } } envelope. */
export function apiError(code: string, details?: Record<string, unknown>) {
  return Object.assign(new Error(code), {
    response: { data: { success: false, data: null, error: { code, message: code, ...(details ? { details } : {}) } } },
  });
}

/** Words that would assert qualification, safety or a hiring outcome (FR-002). */
export const CLAIM_WORDS = /\b(qualified|qualifies|eligible to be hired|guaranteed|hired|safe employer|verified employer|application status)\b/i;

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
