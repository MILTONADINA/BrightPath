export const FAMILY_LABEL = {
  METRIC_VALUES: 'Recorded employment',
  GEOGRAPHY: 'Country of residence',
};

export const STATUS_LABEL = {
  ENTERED: 'Waiting for verification',
  VERIFIED: 'Verified',
  SUBMITTED: 'Submitted, waiting for publication',
  PUBLISHED: 'Published',
};

export const receiptsKey = (school: string) => ['alumni-evidence-receipts', school] as const;
