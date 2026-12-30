/**
 * Feature 01 FR-023 (J066): department mean scores are the published mean score
 * report (GET /reports/assessment-mean-scores), whose rows name each
 * department and its mean. The server decides who reads it.
 */
import ReportProjectionView from '@/pages/principal/ReportProjectionView';

export default function MeanScoresDashboard() {
  return <ReportProjectionView named="assessment-mean-scores" />;
}
