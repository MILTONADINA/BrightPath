/** Swagger decorator arguments for RecordBoundaryStatementReceiptController, one constant per decorator use. */
const CONFLICTS =
  'STATEMENT.RECEIPT.SETTLEMENT_NOT_AUTHENTICATED, STATEMENT.RECEIPT.NOT_CURRENT or STATEMENT.RECEIPT.NO_CHANGE';

export const CLASS_FORBIDDEN = {
  description:
    'STATEMENT.RECEIPT.NOT_APPROVED, STATEMENT.RECEIPT.RECIPIENT_NOT_AUTHORIZED or no grant',
};

export const CLASS_NOT_FOUND = {
  description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)',
};

export const ISSUE_OPERATION = {
  summary:
    'Issue the content-addressed receipt of one authenticated settlement',
};

export const ISSUE_CONFLICT = { description: CONFLICTS };

export const CORRECT_OPERATION = {
  summary: 'Issue a linked corrected version of the latest receipt',
};

export const CORRECT_CONFLICT = { description: CONFLICTS };

export const DELIVER_OPERATION = {
  summary: 'Queue one recipient delivery; never changes settlement state',
};

export const DELIVERED_OPERATION = {
  summary:
    "A recipient's delivered receipt; the recipient's authority is re-proved",
};
