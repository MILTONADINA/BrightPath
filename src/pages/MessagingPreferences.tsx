/**
 * Messaging Preferences Page
 * User-facing page for managing notification preferences
 */

import { MessageOptInSettings } from "@/components/messaging/MessageOptInSettings";
import Box from "@mui/material/Box";

export default function MessagingPreferences() {
  return (
    <Box sx={{ px: { sm: 2 }, py: { sm: 4 } ,  maxWidth: '56rem', mx: 'auto', px: 3, py: 5 }}>
      <Box sx={{ mb: { sm: 3 } ,  mb: 4 }}>
        <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Notification Preferences</Box>
        <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>
          Control how you receive messages and notifications
        </Box>
      </Box>

      <MessageOptInSettings />
    </Box>
  );
}
