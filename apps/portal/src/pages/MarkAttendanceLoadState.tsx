import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";

type Props = {
  kind: "attendance" | "roster";
  onBack: () => void;
  onRetry: () => void;
};

export function MarkAttendanceReadFailure({ kind, onBack, onRetry }: Props) {
  const attendance = kind === "attendance";
  return (
    <DashboardLayout>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Button variant="outline" onClick={onBack} sx={{ minHeight: "48px", alignSelf: "flex-start" }}>
          <ArrowBackIcon sx={{ mr: 1, height: 16, width: 16 }} aria-hidden="true" />
          Back
        </Button>
        <Alert variant="destructive">
          <AlertDescription>
            {attendance
              ? "Today's attendance could not be loaded, so existing marks are unknown. Do not mark or save this register until the read succeeds."
              : "The class roster could not be loaded, so this register would be incomplete. Do not mark attendance from it — retry, and if it keeps failing report the class to your administrator."}
          </AlertDescription>
        </Alert>
        <Box>
          <Button onClick={onRetry} sx={{ minHeight: "48px", minWidth: "48px" }}>
            {attendance ? "Retry loading attendance" : "Retry loading roster"}
          </Button>
        </Box>
      </Box>
    </DashboardLayout>
  );
}

/** Feature 40 Screen Requirements: loading is a skeleton with an accessible busy state. */
export function MarkAttendanceLoading() {
  return (
    <DashboardLayout>
      <Box role="status" aria-busy="true" aria-label="Loading the register" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Skeleton variant="rectangular" height={32} sx={{ width: "33%" }} />
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} variant="rectangular" height={64} />
          ))}
        </Box>
      </Box>
    </DashboardLayout>
  );
}

/** Empty state: says what to do next. */
export function MarkAttendanceEmptyRoster({ onBack }: { onBack: () => void }) {
  return (
    <DashboardLayout>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Box component="h1" sx={{ fontSize: "1.875rem", fontWeight: 700 }}>Mark Attendance</Box>
        <Button variant="outline" onClick={onBack} sx={{ minHeight: "48px", alignSelf: "flex-start" }}>
          <ArrowBackIcon sx={{ mr: 1, height: 16, width: 16 }} aria-hidden="true" />
          Back
        </Button>
        <Alert>
          <AlertDescription>
            No students are enrolled in this class. Check the class roster, or ask your administrator to enrol learners.
          </AlertDescription>
        </Alert>
      </Box>
    </DashboardLayout>
  );
}
