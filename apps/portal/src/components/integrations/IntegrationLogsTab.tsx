import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import TimelineIcon from "@mui/icons-material/Timeline";
import Box from "@mui/material/Box";

export function IntegrationLogsTab() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card>
        <CardHeader>
          <CardTitle>Integration Logs</CardTitle>
          <CardDescription>
            View API calls and integration activity
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <TimelineIcon sx={{ height: '3rem', width: '3rem', mx: 'auto', mb: 1, opacity: 0.5 }} />
            <p>No integration logs</p>
            <Box component="p" sx={{ fontSize: '0.875rem' }}>Logs will appear here when integrations are active</Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
