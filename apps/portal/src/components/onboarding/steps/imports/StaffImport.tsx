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

export type {
  ValidationError,
  ParsedStaff,
  ImportResult,
} from "./hooks/useStaffImportLogic";

/**
 * Staff bulk import (Coming soon).
 *
 * The wizard's submit flow depends on a dedicated `/imports/staff/*` controller
 * (context lookup, email/employee-number duplicate checks, auth-profile
 * creation, and class-teacher / HOD assignment) that does not exist on the
 * backend — every one of those calls 404s. Rather than ship dead controls that
 * fail mid-import (leaving partially-created staff), the entry is GUARDED until
 * the multi-step import controller is built (needs a migration + new endpoints).
 *
 * Single-staff creation remains fully available via the Add Staff dialog
 * (POST /staff). Props are preserved so the wizard host (DataImportStep /
 * DataTools) renders without changes.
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
              members individually using the <strong>Add Staff</strong> dialog on
              the Staff page — each new member is created immediately.
            </AlertDescription>
          </Box>
        </Alert>
      </CardContent>
    </Card>
  );
}
