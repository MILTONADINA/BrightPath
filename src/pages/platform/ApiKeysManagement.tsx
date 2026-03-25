/**
 * API Keys Management
 * Platform Admin - Manage API keys for third-party integrations
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import KeyIcon from "@mui/icons-material/Key";
import AddIcon from "@mui/icons-material/Add";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteIcon from "@mui/icons-material/Delete";
import RefreshIcon from "@mui/icons-material/Refresh";
import { IconButton, Tooltip } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow } from "date-fns";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  useApiKeys,
  useCreateApiKey,
  useDeleteApiKey,
  useToggleApiKey,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function ApiKeysManagement() {
  const { t } = useTranslation('pages');
  const { toast } = useToast();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyPermissions, setNewKeyPermissions] = useState<string[]>(["read"]);
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);

  const { data: apiKeys, isLoading, error: apiKeysError } = useApiKeys();
  const createKeyMutation = useCreateApiKey();
  const deleteKeyMutation = useDeleteApiKey();
  const toggleKeyMutation = useToggleApiKey();

  const handleCreateKey = () => {
    if (!newKeyName.trim()) {
      toast({ title: "Enter a name for this key", variant: "destructive" });
      return;
    }
    createKeyMutation.mutate(
      { name: newKeyName, permissions: newKeyPermissions },
      {
        onSuccess: (newKey) => {
          setGeneratedKey(newKey);
        },
      }
    );
  };

  const handleCopyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    toast({ title: "Copied to clipboard" });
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
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>API Keys</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Manage API keys for external integrations
            </Box>
          </div>
          <Button onClick={() => setCreateDialogOpen(true)}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Create API Key
          </Button>
        </Box>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Keys</CardTitle>
              <KeyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{apiKeys?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Keys</CardTitle>
              <KeyIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
                {apiKeys?.filter((k) => k.is_active).length || 0}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Usage</CardTitle>
              <RefreshIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {apiKeys?.reduce((sum, k) => sum + k.usage_count, 0) || 0}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Keys Table */}
        <Card>
          <CardHeader>
            <CardTitle>API Keys</CardTitle>
            <CardDescription>Keys for accessing the platform API</CardDescription>
          </CardHeader>
          <CardContent>
            {apiKeys && apiKeys.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Key</TableHead>
                    <TableHead>Permissions</TableHead>
                    <TableHead>Usage</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {apiKeys.map((key) => (
                    <TableRow key={key.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{key.name}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                        {key.key_prefix}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                          {key.permissions.map((p) => (
                            <Badge key={p} variant="outline" sx={{ fontSize: '0.75rem' }}>
                              {p}
                            </Badge>
                          ))}
                        </Box>
                      </TableCell>
                      <TableCell>{key.usage_count} requests</TableCell>
                      <TableCell>
                        <Badge variant={key.is_active ? "default" : "secondary"}>
                          {key.is_active ? "Active" : "Disabled"}
                        </Badge>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {formatDistanceToNow(new Date(key.created_at), { addSuffix: true })}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => toggleKeyMutation.mutate(key.id)}
                          >
                            {key.is_active ? "Disable" : "Enable"}
                          </Button>
                            <Tooltip title="Delete Key">
                              <IconButton
                                size="small"
                                onClick={() => deleteKeyMutation.mutate(key.id)}
                              >
                                <DeleteIcon fontSize="small" sx={{ color: 'error.main' }} />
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
                <KeyIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <p>No API keys created yet</p>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>Create your first API key to enable integrations</Box>
              </Box>
            )}
          </CardContent>
        </Card>

        {/* Create Dialog */}
        <Dialog open={createDialogOpen} onOpenChange={(open) => {
          setCreateDialogOpen(open);
          if (!open) {
            setNewKeyName("");
            setNewKeyPermissions(["read"]);
            setGeneratedKey(null);
          }
        }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create API Key</DialogTitle>
              <DialogDescription>
                Generate a new API key for external integrations
              </DialogDescription>
            </DialogHeader>

            {generatedKey ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Alert>
                  <AlertDescription>
                    <strong>Save this key now!</strong> It won't be shown again.
                  </AlertDescription>
                </Alert>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Input value={generatedKey} readOnly sx={{ fontFamily: 'monospace' }} />
                  <Tooltip title="Copy Key">
                    <IconButton onClick={() => handleCopyKey(generatedKey)}>
                      <ContentCopyIcon />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Key Name</Label>
                  <Input
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="e.g., Mobile App"
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Permissions</Label>
                  <Select
                    value={newKeyPermissions.join(",")}
                    onValueChange={(v) => setNewKeyPermissions(v.split(","))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="read">Read Only</SelectItem>
                      <SelectItem value="read,write">Read & Write</SelectItem>
                      <SelectItem value="read,write,admin">Full Access</SelectItem>
                    </SelectContent>
                  </Select>
                </Box>
              </Box>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
                {generatedKey ? "Done" : "Cancel"}
              </Button>
              {!generatedKey && (
                <Button onClick={handleCreateKey} disabled={createKeyMutation.isPending}>
                  {createKeyMutation.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
                  Create Key
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>
    </DashboardLayout>
  );
}
