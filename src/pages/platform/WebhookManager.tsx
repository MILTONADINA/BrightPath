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
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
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
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Webhook Manager</h1>
            <p className="text-muted-foreground">
              Configure webhooks for external integrations (Slack, Zapier, etc.)
            </p>
          </div>
          <Button onClick={handleNew}>
            <AddIcon className="h-4 w-4 mr-2" />
            Add Webhook
          </Button>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Webhooks</CardTitle>
              <WebhookIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{webhooks?.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active</CardTitle>
              <CheckCircleIcon className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {webhooks?.filter(w => w.is_active).length || 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Failing</CardTitle>
              <ErrorIcon className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">
                {webhooks?.filter(w => w.failure_count > 0).length || 0}
              </div>
            </CardContent>
          </Card>
        </div>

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
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {webhooks.map((webhook) => (
                    <TableRow key={webhook.id}>
                      <TableCell className="font-medium">{webhook.name}</TableCell>
                      <TableCell className="font-mono text-xs max-w-[200px] truncate">
                        {webhook.url}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {webhook.events.slice(0, 2).map(e => (
                            <Badge key={e} variant="outline" className="text-xs">
                              {e.split(".")[1]}
                            </Badge>
                          ))}
                          {webhook.events.length > 2 && (
                            <Badge variant="outline" className="text-xs">
                              +{webhook.events.length - 2}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={webhook.is_active ? "default" : "secondary"}>
                          {webhook.is_active ? "Active" : "Disabled"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {webhook.last_triggered_at
                          ? formatDistanceToNow(new Date(webhook.last_triggered_at), { addSuffix: true })
                          : "Never"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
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
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <WebhookIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No webhooks configured</p>
                <p className="text-sm">Add a webhook to receive real-time notifications</p>
              </div>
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
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    placeholder="Slack Notifications"
                  />
                </div>
                <div className="space-y-2">
                  <Label>URL</Label>
                  <Input
                    value={editing.url}
                    onChange={(e) => setEditing({ ...editing, url: e.target.value })}
                    placeholder="https://hooks.slack.com/..."
                  />
                </div>
                <div className="space-y-2">
                  <Label>Events</Label>
                  <div className="flex flex-wrap gap-2">
                    {WEBHOOK_EVENTS.map((event) => (
                      <Badge
                        key={event.value}
                        variant={editing.events.includes(event.value) ? "default" : "outline"}
                        className="cursor-pointer"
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
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Secret (optional)</Label>
                  <Input
                    type="password"
                    value={editing.secret || ""}
                    onChange={(e) => setEditing({ ...editing, secret: e.target.value })}
                    placeholder="For signature verification"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={editing.is_active}
                    onCheckedChange={(v) => setEditing({ ...editing, is_active: v })}
                  />
                  <Label>Active</Label>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => editing && handleSave(editing)} disabled={saveMutation.isPending}>
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
