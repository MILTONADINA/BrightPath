import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";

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
        <Button variant="outline" onClick={onBack}>
          <ArrowBackIcon sx={{ mr: 1, height: 16, width: 16 }} />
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
          <Button onClick={onRetry} sx={{ minHeight: "44px" }}>
            {attendance ? "Retry loading attendance" : "Retry loading roster"}
          </Button>
        </Box>
      </Box>
    </DashboardLayout>
  );
}
