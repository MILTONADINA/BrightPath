/**
 * Feature 52 FR-023 (J067/J068): the closed catalogue. A report is a dataset
 * and field keys from here; each field names the grant that may read it. No
 * caller text reaches a query.
 */
export const DATASETS = ['transcript_requests', 'departments'] as const;
export type Dataset = (typeof DATASETS)[number];

export const STATUS_FILTERS = [
  'pending',
  'processing',
  'ready',
  'delivered',
  'rejected',
] as const;

export interface ReportField {
  key: string;
  dataset: Dataset;
  label: string;
  capability: string;
}

const field = (
  dataset: Dataset,
  name: string,
  label: string,
  capability: string,
): ReportField => ({
  key: `${dataset}.${name}`,
  dataset,
  label,
  capability,
});

const REQUESTS = 'transcript.request.read';

export const REPORT_FIELDS: readonly ReportField[] = [
  field('transcript_requests', 'learner', 'Learner', REQUESTS),
  field('transcript_requests', 'type', 'Request type', REQUESTS),
  field('transcript_requests', 'purpose', 'Purpose', REQUESTS),
  field('transcript_requests', 'status', 'Status', REQUESTS),
  field('transcript_requests', 'requested_on', 'Requested on', REQUESTS),
  field(
    'transcript_requests',
    'processed_on',
    'Last moved on',
    'transcript.prepare',
  ),
  field('departments', 'name', 'Department', 'department.read'),
  field('departments', 'code', 'Code', 'department.read'),
];
