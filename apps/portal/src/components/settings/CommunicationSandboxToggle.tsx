import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import { Box } from "@mui/material";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

/**
 * Sandbox delivery has no server-side enforcement yet. Keep the deployment's
 * real state visible, but never offer a control that only changes portal state
 * while emails and SMS continue to use production recipients.
 */
export function CommunicationSandboxToggle() {
  return (
    <Card sx={{ border: 2 }}>
      <CardHeader>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <CardTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <CheckCircleIcon sx={{ height: 20, width: 20, color: "success.main" }} />
              Live Communication Mode
            </CardTitle>
            <CardDescription>Messages are sent to real recipients</CardDescription>
          </div>
          <Badge variant="default">Production</Badge>
        </Box>
      </CardHeader>

      <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
            <Box component="p" sx={{ fontSize: "0.875rem", fontWeight: 500 }}>
              Sandbox mode is unavailable
            </Box>
            <Box component="p" sx={{ fontSize: "0.875rem", color: "text.secondary" }}>
              Test-recipient substitution is not enforced by the delivery service.
            </Box>
          </Box>
          <Switch
            checked={false}
            disabled
            aria-label="Sandbox mode unavailable"
          />
        </Box>

        <Box
          sx={{
            p: 1.5,
            border: 1,
            borderColor: "warning.main",
            borderRadius: 2,
            bgcolor: "warning.light",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
            <WarningIcon sx={{ height: 20, width: 20, color: "warning.dark", mt: 0.25 }} />
            <Box sx={{ fontSize: "0.875rem", color: "warning.contrastText" }}>
              Outbound email, SMS, and WhatsApp can reach real parents, students, and staff.
              Use a dedicated test tenant and test recipient data for delivery checks.
            </Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
