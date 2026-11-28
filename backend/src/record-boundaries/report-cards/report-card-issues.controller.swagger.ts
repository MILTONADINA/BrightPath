import { RecordBoundariesReportCardIssueDto } from './dto/report-card-issue.dto';

/** Swagger decorator arguments for RecordBoundariesReportCardIssuesController, one constant per decorator use. */
export const CLASS_FORBIDDEN = {
  description: 'Forbidden or REPORT_CARD.ISSUE.NOT_APPROVED',
};

export const CLASS_NOT_FOUND = {
  description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)',
};

export const ISSUE_OPERATION = {
  summary:
    'Issue one content-addressed report card from exact published sources',
};

export const ISSUE_CREATED = {
  type: RecordBoundariesReportCardIssueDto,
  description: 'Issued (or the same document on replay)',
};

export const ISSUE_CONFLICT = {
  description:
    'REPORT_CARD.ISSUE.SOURCE_NOT_PUBLISHED, REPORT_CARD.ISSUE.SOURCE_CHANGED or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
};

export const ISSUE_UNPROCESSABLE = {
  description:
    'REPORT_CARD.ISSUE.RENDER_INCOMPLETE or REPORT_CARD.ISSUE.FIELD_NOT_APPROVED',
};

export const REISSUE_OPERATION = {
  summary:
    'Reissue the current report card as a linked version; both are retained',
};

export const REISSUE_CREATED = {
  type: RecordBoundariesReportCardIssueDto,
  description: 'Linked reissue',
};

export const REISSUE_CONFLICT = {
  description:
    'REPORT_CARD.REISSUE.NOT_CURRENT, REPORT_CARD.REISSUE.NO_CHANGE, REPORT_CARD.ISSUE.SOURCE_CHANGED or REPORT_CARD.ISSUE.SOURCE_NOT_PUBLISHED',
};

export const REISSUE_UNPROCESSABLE = {
  description:
    'REPORT_CARD.ISSUE.RENDER_INCOMPLETE or REPORT_CARD.ISSUE.FIELD_NOT_APPROVED',
};

export const LIST_OPERATION = {
  summary:
    "List a learner's report-card issues with lineage (paginated, at most 100)",
};

export const GET_OPERATION = {
  summary: 'Read one report-card issue after re-checking current authority',
};
