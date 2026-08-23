/**
 * Platform-wide template administration is intentionally unavailable until a
 * backend contract exists. Storing message-shaped data in platform settings
 * created a disconnected copy that no delivery service ever read.
 */

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import { DashboardLayout } from "@/components/DashboardLayout";

export default function EmailTemplatesManager() {
  return (
    <DashboardLayout>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: "1.875rem", fontWeight: 700 }}>
            Email Templates
          </Box>
          <Box component="p" sx={{ color: "text.secondary" }}>
            Platform notification template administration
          </Box>
        </div>

        <Alert severity="info" data-testid="template-backend-unavailable">
          Platform-wide template editing is not available yet. No template is
          saved here because notification delivery does not read platform
          settings. Finance message templates remain managed from their
          dedicated finance workflow.
        </Alert>
      </Box>
    </DashboardLayout>
  );
}
