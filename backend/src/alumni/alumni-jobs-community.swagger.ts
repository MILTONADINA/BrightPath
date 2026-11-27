import type { ApiOperationOptions } from '@nestjs/swagger';

/** Swagger argument objects of the controller routes, kept out of the capped file. */

export const CREATE_OPERATION: ApiOperationOptions = {
  summary: 'Draft a job posting for moderation (alumni.job.post)',
};

export const MODERATE_OPERATION: ApiOperationOptions = {
  summary: 'Record a moderation decision (alumni.job.moderate; not the poster)',
};

export const LIST_OPERATION: ApiOperationOptions = {
  summary:
    'Keyset-paged discovery of moderated postings in the viewer audience',
};

export const NOTICE_OPERATION: ApiOperationOptions = {
  summary: 'Read the reviewed external hand-off notice (no side effect)',
};

export const HANDOFF_OPERATION: ApiOperationOptions = {
  summary: 'Issue a single-use external hand-off token after re-validation',
};

export const REPORT_OPERATION: ApiOperationOptions = {
  summary: 'Report an abusive or unsafe posting',
};
