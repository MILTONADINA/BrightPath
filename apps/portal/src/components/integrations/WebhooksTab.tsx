import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import SettingsIcon from "@mui/icons-material/Settings";
import Webhook from "@mui/icons-material/Webhook";
import Box from "@mui/material/Box";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWebhooks } from "@/hooks/useWebhooks";
import { formatDistanceToNow } from "date-fns";

export function WebhooksTab() {
  const { webhooks, isLoading } = useWebhooks();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <CardTitle>Webhook Endpoints</CardTitle>
              <CardDescription>
                Configure webhooks to receive real-time notifications
              </CardDescription>
            </Box>
            <Button>
              <AddIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
              Add Webhook
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box>Loading webhooks...</Box>
          ) : webhooks && webhooks.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {webhooks.map((webhook) => (
                <Box key={webhook.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ display: 'flex', gap: 1.5, flex: 1 }}>
                    <Webhook sx={{ height: '1.25rem', width: '1.25rem', color: 'text.secondary', mt: 0.5 }} />
                    <Box sx={{ flex: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Box component="p" sx={{ fontWeight: 500 }}>{webhook.name}</Box>
                        {webhook.is_active ? (
                          <Badge variant="secondary">Active</Badge>
                        ) : (
                          <Badge variant="outline">Inactive</Badge>
                        )}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                        {webhook.url}
                      </Box>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {webhook.events.map((event) => (
                          <Badge key={event} variant="outline" sx={{ fontSize: '0.75rem' }}>
                            {event}
                          </Badge>
                        ))}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                        Created {formatDistanceToNow(new Date(webhook.created_at), { addSuffix: true })}
                      </Box>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button size="sm" variant="outline">
                      <SettingsIcon sx={{ height: '1rem', width: '1rem' }} />
                    </Button>
                    <Button size="sm" variant="destructive">
                      <DeleteIcon sx={{ height: '1rem', width: '1rem' }} />
                    </Button>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <Webhook sx={{ height: '3rem', width: '3rem', mx: 'auto', mb: 1, opacity: 0.5 }} />
              <p>No webhooks configured</p>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>Add a webhook endpoint to receive notifications</Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
