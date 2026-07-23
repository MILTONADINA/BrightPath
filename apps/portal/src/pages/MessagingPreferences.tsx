/**
 * Messaging Preferences Page
 * User-facing page for managing notification preferences
 */

import { MessageOptInSettings } from "@/components/messaging/MessageOptInSettings";
import Box from "@mui/material/Box";

export default function MessagingPreferences() {
  return (
    // duplicate-key fix (TS1117): last-wins px:3/py:5 was what rendered — dead sm variants dropped
    <Box sx={{ maxWidth: '56rem', mx: 'auto', px: 3, py: 5 }}>
      <Box sx={{ mb: { xs: 4, sm: 3 } }}>
        <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Notification Preferences</Box>
        <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>
          Control how you receive messages and notifications
        </Box>
      </Box>

      <MessageOptInSettings />
    </Box>
  );
}
