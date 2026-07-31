import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";

/**
 * Staff bulk import (Coming soon).
 *
 * BrightPath currently exposes one supported bulk-staff workflow on the Staff
 * page. Keep this second onboarding entry guarded instead of maintaining two
 * divergent import implementations with different validation and retry rules.
 * Props are preserved so the wizard host renders without special cases.
 */
export function StaffImport({
  onComplete: _onComplete,
  correlationId: _correlationId,
}: {
  onComplete: () => void;
  correlationId: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Staff</CardTitle>
        <CardDescription>
          Bulk staff import from CSV/Excel is coming soon
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Alert>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
            <InfoOutlinedIcon sx={{ height: 20, width: 20, mt: '2px' }} />
            <AlertDescription>
              Bulk staff import is not available yet. In the meantime, add staff
              members individually or use <strong>Import Staff Members</strong> on
              the Staff page. Both routes provision accounts through the same
              backend staff transaction.
            </AlertDescription>
          </Box>
        </Alert>
      </CardContent>
    </Card>
  );
}
