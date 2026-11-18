/**
 * Reviewer notes with reviewer provenance (FR-007, FR-008): every recorded
 * moderation/approval decision is shown with its kind, outcome, reviewer,
 * time, conflict declaration and the version it decided. Staff only.
 *
 * The legacy HOD / exam-officer / release comment props are kept only so
 * older callers still render; the review panel passes `reviews`.
 */
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";
import type { GradeReviewRecord } from "@/lib/api/academic-publication/grade-reviews";
import { outcomeLabel } from "@/components/grades/lifecycle-review/review-eligibility";

interface AssessmentWorkflowCommentsProps {
  reviews?: GradeReviewRecord[];
  /** @deprecated legacy workflow comment; not written by the new decision route */
  hodComments?: string | null;
  /** @deprecated legacy workflow comment; not written by the new decision route */
  examComments?: string | null;
  /** @deprecated legacy workflow comment; not written by the new decision route */
  releaseComments?: string | null;
}

const KIND_LABEL: Record<GradeReviewRecord["kind"], string> = {
  MODERATION: "Moderation",
  APPROVAL: "Approval",
};

function LegacyComment({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>{label}</Box>
      <Box component="p" sx={{ mt: 0.5 }}>{text}</Box>
    </div>
  );
}

export function AssessmentWorkflowComments({
  reviews,
  hodComments,
  examComments,
  releaseComments,
}: AssessmentWorkflowCommentsProps) {
  const records = reviews ?? [];
  if (records.length === 0 && !hodComments && !examComments && !releaseComments) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reviewer notes</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {records.map((review) => (
          <Box key={review.id} data-testid={`reviewer-note-${review.id}`}>
            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', m: 0 }}>
              {KIND_LABEL[review.kind]}: {outcomeLabel(review.outcome)} · by{" "}
              <span data-testid="reviewer-provenance">{review.reviewer_name ?? review.reviewer_id}</span>
              {" "}· {new Date(review.decided_at).toLocaleString()} · decided version {review.base_version}
              {review.conflict_declared ? " · conflict declared" : ""}
            </Box>
            <Box component="p" sx={{ mt: 0.5, mb: 0, overflowWrap: 'anywhere' }}>
              {review.note ?? "No note recorded."}
            </Box>
          </Box>
        ))}
        {hodComments && <LegacyComment label="HOD Comments" text={hodComments} />}
        {examComments && <LegacyComment label="Exam Officer Comments" text={examComments} />}
        {releaseComments && <LegacyComment label="Release Comments" text={releaseComments} />}
      </CardContent>
    </Card>
  );
}
