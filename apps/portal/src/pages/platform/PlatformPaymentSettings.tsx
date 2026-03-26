import { PlatformPaymentSettings } from '@/components/platform/PlatformPaymentSettings';
import Box from "@mui/material/Box";

export default function PlatformPaymentSettingsPage() {
  return (
    <Box sx={{ maxWidth: '64rem', mx: 'auto', px: 2, py: 3 }}>
      <PlatformPaymentSettings />
    </Box>
  );
}
