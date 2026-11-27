import { useState } from "react";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import type { MarkedAttendanceStatus } from "./attendance-marking-guard";

type Props = {
  approved: boolean;
  unmarkedCount: number;
  undoAvailable: boolean;
  reviewPending: boolean;
  onConfirm: (status: MarkedAttendanceStatus) => void;
  onUndo: () => void;
  onConfirmReview: () => void;
};

const STATUSES: MarkedAttendanceStatus[] = ["present", "absent"];

/**
 * Bulk marking for the unmarked learners of one register (BP-ATTENDANCE-BULK-001,
 * FR-003). Rendered only when the school approved it; otherwise absent. When
 * enabled it announces its scope, always confirms, is undoable before save and
 * holds the save until the bulk-marked learners are reviewed.
 * Feature 40 FR-017: every control is a visible 48 x 48 CSS px target.
 */
export function MarkAttendanceBulkControl({
  approved,
  unmarkedCount,
  undoAvailable,
  reviewPending,
  onConfirm,
  onUndo,
  onConfirmReview,
}: Props) {
  const [pending, setPending] = useState<MarkedAttendanceStatus | null>(null);

  if (!approved) return null;

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        {STATUSES.map((status) => (
          <Button
            key={status}
            variant="outline"
            size="sm"
            disabled={unmarkedCount === 0}
            onClick={() => setPending(status)}
            sx={{ minHeight: "48px", minWidth: "48px" }}
          >
            {`Mark the ${unmarkedCount} unmarked learners ${status}`}
          </Button>
        ))}
        {undoAvailable && (
          <Button variant="outline" size="sm" onClick={onUndo} sx={{ minHeight: "48px", minWidth: "48px" }}>
            Undo bulk mark
          </Button>
        )}
      </Box>
      {reviewPending && (
        <Alert>
          <AlertDescription>
            Bulk-marked learners need review before you save. Check them, then confirm the review.
          </AlertDescription>
          <Button size="sm" onClick={onConfirmReview} sx={{ minHeight: "48px", minWidth: "48px" }}>
            Confirm review
          </Button>
        </Alert>
      )}
      <ConfirmationDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title="Confirm bulk marking"
        description={
          pending
            ? `Mark the ${unmarkedCount} unmarked learners ${pending}? Learners already marked are not changed. You can undo until you save, and the register must be reviewed before saving.`
            : undefined
        }
        confirmText="Confirm bulk mark"
        onConfirm={() => {
          if (pending) onConfirm(pending);
        }}
      />
    </Box>
  );
}
