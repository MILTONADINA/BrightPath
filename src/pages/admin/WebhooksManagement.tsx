/**
 * Webhooks Management
 * Configure and manage webhook endpoints for integrations
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import AddIcon from "@mui/icons-material/Add";
import WebhookIcon from "@mui/icons-material/Webhook";
import DeleteIcon from "@mui/icons-material/Delete";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useWebhooks } from "@/hooks/useWebhooks";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const availableEvents = [
  { id: "student.created", label: "Student Created" },
  { id: "student.updated", label: "Student Updated" },
  { id: "enrollment.created", label: "Enrollment Created" },
  { id: "payment.received", label: "Payment Received" },
  { id: "grade.published", label: "Grade Published" },
  { id: "attendance.marked", label: "Attendance Marked" },
];

export default function WebhooksManagement() {
  const { t } = useTranslation('pages');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [deleteWebhookId, setDeleteWebhookId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    url: "",
    secret: "",
    events: [] as string[],
  });

  const { webhooks, isLoading, createWebhook, updateWebhook, deleteWebhook, error } = useWebhooks();

  const handleCreate = () => {
    if (!formData.name || !formData.url || formData.events.length === 0) {
      return;
    }

    createWebhook({
      name: formData.name,
      url: formData.url,
      secret: formData.secret,
      events: formData.events,
    });

    setIsCreateDialogOpen(false);
    resetForm();
  };

  const handleToggle = (id: string, currentState: boolean) => {
    updateWebhook({ id, is_active: !currentState });
  };

  const handleDelete = () => {
    if (deleteWebhookId) {
      deleteWebhook(deleteWebhookId);
      setDeleteWebhookId(null);
    }
  };

  const toggleEvent = (eventId: string) => {
    setFormData((prev) => ({
      ...prev,
      events: prev.events.includes(eventId)
        ? prev.events.filter((e) => e !== eventId)
        : [...prev.events, eventId],
    }));
  };

  const resetForm = () => {
    setFormData({
      name: "",
      url: "",
      secret: "",
      events: [],
    });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Webhooks"
        description="Configure webhook endpoints for external integrations"
      />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Webhooks</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{webhooks?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Active</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {webhooks?.filter((w) => w.is_active).length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Inactive</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>
              {webhooks?.filter((w) => !w.is_active).length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Actions */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Add Webhook
        </Button>
      </Box>

      {/* Webhooks Table */}
      <Card>
        <CardHeader>
          <CardTitle>Webhook Endpoints</CardTitle>
          <CardDescription>Manage your webhook configurations</CardDescription>
        </CardHeader>
        <CardContent>
          {webhooks && webhooks.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead>Events</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {webhooks.map((webhook) => (
                  <TableRow key={webhook.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{webhook.name}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'text.secondary' }}>
                      {webhook.url}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {webhook.events.slice(0, 2).map((event) => (
                          <Badge key={event} variant="outline" sx={{ fontSize: '0.75rem' }}>
                            {event}
                          </Badge>
                        ))}
                        {webhook.events.length > 2 && (
                          <Badge variant="secondary" sx={{ fontSize: '0.75rem' }}>
                            +{webhook.events.length - 2}
                          </Badge>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Switch
                        checked={webhook.is_active}
                        onCheckedChange={() => handleToggle(webhook.id, webhook.is_active)}
                      />
                    </TableCell>
                    <TableCell>
                      {format(new Date(webhook.created_at), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Button
                        variant="ghost"
                        size="icon"
                        sx={{ height: 32, width: 32, color: 'error.main' }}
                        onClick={() => setDeleteWebhookId(webhook.id)}
                      >
                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <WebhookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No webhook endpoints configured</p>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
                onClick={() => setIsCreateDialogOpen(true)}
              >
                Add your first webhook
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
          <DialogHeader>
            <DialogTitle>Add Webhook Endpoint</DialogTitle>
            <DialogDescription>
              Configure a new webhook to receive event notifications
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Endpoint Name *</Label>
              <Input
                id="name"
                placeholder="e.g., SIS Integration"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="url">Webhook URL *</Label>
              <Input
                id="url"
                type="url"
                placeholder="https://your-server.com/webhook"
                value={formData.url}
                onChange={(e) => setFormData({ ...formData, url: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="secret">Signing Secret</Label>
              <Input
                id="secret"
                type="password"
                placeholder="Optional secret for signature verification"
                value={formData.secret}
                onChange={(e) => setFormData({ ...formData, secret: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Events *</Label>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1, mt: 1 }}>
                {availableEvents.map((event) => (
                  <Box key={event.id} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Checkbox
                      id={event.id}
                      checked={formData.events.includes(event.id)}
                      onCheckedChange={() => toggleEvent(event.id)}
                    />
                    <Box
                      component="label"
                      htmlFor={event.id}
                      sx={{ lineHeight: 1, fontSize: '0.875rem', fontWeight: 500, '&:disabled': { cursor: 'not-allowed', opacity: 0.7 } }}
                    >
                      {event.label}
                    </Box>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate}>Add Webhook</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteWebhookId} onOpenChange={() => setDeleteWebhookId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Webhook?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the
              webhook endpoint and its delivery history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
