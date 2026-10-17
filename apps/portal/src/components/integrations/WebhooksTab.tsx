import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import Webhook from "@mui/icons-material/Webhook";
import Box from "@mui/material/Box";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { WebhookCreateDialog } from "@/components/integrations/WebhookCreateDialog";
import { useWebhooks } from "@/hooks/useWebhooks";
import { formatDistanceToNow } from "date-fns";
import { ErrorState } from "@/components/shared/ErrorState";

export function WebhooksTab() {
  const { webhooks, isLoading, error, refetch, createWebhook, deleteWebhook } = useWebhooks();
  const [createOpen, setCreateOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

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
            <Button onClick={() => setCreateOpen(true)}>
              <AddIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
              Add Webhook
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box>Loading webhooks...</Box>
          // INV-TRUTH-001: a rejected endpoint read is not an empty webhook collection.
          ) : error ? (
            <ErrorState error={error} retry={() => { void refetch(); }} />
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
                    <Button
                      size="sm"
                      variant="destructive"
                      aria-label={`Delete webhook ${webhook.name}`}
                      onClick={() => setPendingDeleteId(webhook.id)}
                    >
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

      <WebhookCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={(values) => createWebhook(values)}
      />

      <ConfirmationDialog
        open={pendingDeleteId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
        title="Delete webhook?"
        description="This webhook endpoint will stop receiving event notifications. This action cannot be undone."
        confirmText="Delete"
        variant="destructive"
        onConfirm={() => {
          if (pendingDeleteId) deleteWebhook(pendingDeleteId);
          setPendingDeleteId(null);
        }}
      />
    </Box>
  );
}
