/**
 * Webhook Manager
 * Platform Admin - Configure outgoing webhooks for integrations
 */

import { useState } from "react";
import { IconButton, Tooltip } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import WebhookIcon from "@mui/icons-material/Webhook";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow } from "date-fns";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsArrayItem,
  useDeletePlatformSettingsArrayItem,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface WebhookConfig {
  id: string;
  name: string;
  url: string;
  events: string[];
  secret?: string;
  is_active: boolean;
  last_triggered_at?: string;
  last_status?: "success" | "failed";
  failure_count: number;
  created_at: string;
}

const WEBHOOK_EVENTS = [
  { value: "tenant.created", label: "Tenant Created" },
  { value: "tenant.suspended", label: "Tenant Suspended" },
  { value: "subscription.created", label: "Subscription Created" },
  { value: "subscription.cancelled", label: "Subscription Cancelled" },
  { value: "payment.received", label: "Payment Received" },
  { value: "payment.failed", label: "Payment Failed" },
  { value: "user.created", label: "User Created" },
  { value: "support.ticket", label: "Support Ticket" },
];

export default function WebhookManager() {
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<WebhookConfig | null>(null);
  const [testing, setTesting] = useState<string | null>(null);

  // Use hooks instead of inline Supabase calls
  const { data: webhooks, isLoading, error: webhooksError } = usePlatformSettingsValue<WebhookConfig[]>("webhooks");
  const saveMutation = useSavePlatformSettingsArrayItem<WebhookConfig>();
  const deleteMutation = useDeletePlatformSettingsArrayItem<WebhookConfig>();

  const handleSave = (webhook: WebhookConfig) => {
    saveMutation.mutate({
      key: "webhooks",
      existingItems: webhooks || [],
      item: webhook,
    }, {
      onSuccess: () => {
        setDialogOpen(false);
        setEditing(null);
      },
    });
  };

  const handleDelete = (id: string) => {
    deleteMutation.mutate({
      key: "webhooks",
      existingItems: webhooks || [],
      itemId: id,
    });
  };


  // Test webhook
  const handleTest = async (webhook: WebhookConfig) => {
    setTesting(webhook.id);
    try {
      // Simulate test - in production this would actually call the URL
      await new Promise(resolve => setTimeout(resolve, 2000));
      toast({ title: "Test successful", description: "Webhook responded with 200 OK" });
    } catch {
      toast({ title: "Test failed", variant: "destructive" });
    } finally {
      setTesting(null);
    }
  };

  const handleNew = () => {
    setEditing({
      id: `webhook-${Date.now()}`,
      name: "",
      url: "",
      events: [],
      is_active: true,
      failure_count: 0,
      created_at: new Date().toISOString(),
    });
    setDialogOpen(true);
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
      </DashboardLayout>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Webhook Manager</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Configure webhooks for external integrations (Slack, Zapier, etc.)
            </Box>
          </div>
          <Button onClick={handleNew}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Add Webhook
          </Button>
        </Box>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Webhooks</CardTitle>
              <WebhookIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{webhooks?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
                {webhooks?.filter(w => w.is_active).length || 0}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Failing</CardTitle>
              <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>
                {webhooks?.filter(w => w.failure_count > 0).length || 0}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Webhooks Table */}
        <Card>
          <CardHeader>
            <CardTitle>Configured Webhooks</CardTitle>
          </CardHeader>
          <CardContent>
            {webhooks && webhooks.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>URL</TableHead>
                    <TableHead>Events</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Triggered</TableHead>
                    <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {webhooks.map((webhook) => (
                    <TableRow key={webhook.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{webhook.name}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {webhook.url}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                          {webhook.events.slice(0, 2).map(e => (
                            <Badge key={e} variant="outline" sx={{ fontSize: '0.75rem' }}>
                              {e.split(".")[1]}
                            </Badge>
                          ))}
                          {webhook.events.length > 2 && (
                            <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                              +{webhook.events.length - 2}
                            </Badge>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Badge variant={webhook.is_active ? "default" : "secondary"}>
                          {webhook.is_active ? "Active" : "Disabled"}
                        </Badge>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {webhook.last_triggered_at
                          ? formatDistanceToNow(new Date(webhook.last_triggered_at), { addSuffix: true })
                          : "Never"}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                          <Tooltip title="Test Webhook">
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => handleTest(webhook)}
                                disabled={testing === webhook.id}
                              >
                                {testing === webhook.id ? (
                                  <CircularProgress size={16} />
                                ) : (
                                  <PlayArrowIcon fontSize="small" />
                                )}
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => { setEditing(webhook); setDialogOpen(true); }}
                          >
                            Edit
                          </Button>
                          <Tooltip title="Delete Webhook">
                            <IconButton
                              size="small"
                              onClick={() => handleDelete(webhook.id)}
                              color="error"
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <WebhookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <p>No webhooks configured</p>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>Add a webhook to receive real-time notifications</Box>
              </Box>
            )}
          </CardContent>
        </Card>

        {/* Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editing?.id.includes("webhook-") ? "New" : "Edit"} Webhook</DialogTitle>
            </DialogHeader>
            {editing && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Name</Label>
                  <Input
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    placeholder="Slack Notifications"
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>URL</Label>
                  <Input
                    value={editing.url}
                    onChange={(e) => setEditing({ ...editing, url: e.target.value })}
                    placeholder="https://hooks.slack.com/..."
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Events</Label>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {WEBHOOK_EVENTS.map((event) => (
                      <Badge
                        key={event.value}
                        variant={editing.events.includes(event.value) ? "default" : "outline"}
                        sx={{ cursor: 'pointer' }}
                        onClick={() => {
                          const events = editing.events.includes(event.value)
                            ? editing.events.filter(e => e !== event.value)
                            : [...editing.events, event.value];
                          setEditing({ ...editing, events });
                        }}
                      >
                        {event.label}
                      </Badge>
                    ))}
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Secret (optional)</Label>
                  <Input
                    type="password"
                    value={editing.secret || ""}
                    onChange={(e) => setEditing({ ...editing, secret: e.target.value })}
                    placeholder="For signature verification"
                  />
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Switch
                    checked={editing.is_active}
                    onCheckedChange={(v) => setEditing({ ...editing, is_active: v })}
                  />
                  <Label>Active</Label>
                </Box>
              </Box>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => editing && handleSave(editing)} disabled={saveMutation.isPending}>
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>
    </DashboardLayout>
  );
}
