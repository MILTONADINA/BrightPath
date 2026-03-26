import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteIcon from "@mui/icons-material/Delete";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAPIKeys } from "@/hooks/useAPIKeys";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/useToast";

export function APIKeysTab() {
  const { apiKeys, isLoading, createAPIKey, revokeAPIKey } = useAPIKeys();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");

  const handleCreateKey = () => {
    if (!newKeyName.trim()) return;

    createAPIKey({
      name: newKeyName,
      permissions: ["read", "write"],
      rate_limit: 1000,
    });

    setNewKeyName("");
    setIsDialogOpen(false);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard",
      description: "API key has been copied",
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <CardTitle>API Keys</CardTitle>
              <CardDescription>
                Manage API keys for external integrations
              </CardDescription>
            </Box>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <AddIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
                  Create API Key
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New API Key</DialogTitle>
                  <DialogDescription>
                    Give your API key a descriptive name
                  </DialogDescription>
                </DialogHeader>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="key-name">Key Name</Label>
                    <Input
                      id="key-name"
                      placeholder="e.g., Production API"
                      value={newKeyName}
                      onChange={(e) => setNewKeyName(e.target.value)}
                    />
                  </Box>
                  <Button onClick={handleCreateKey} sx={{ width: '100%' }}>
                    Create Key
                  </Button>
                </Box>
              </DialogContent>
            </Dialog>
          </Box>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box>Loading API keys...</Box>
          ) : apiKeys && apiKeys.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {apiKeys.map((key) => (
                <Box key={key.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <VpnKeyIcon sx={{ height: '1.25rem', width: '1.25rem', color: 'text.secondary' }} />
                    <Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box component="p" sx={{ fontWeight: 500 }}>{key.name}</Box>
                        {key.is_active ? (
                          <Badge variant="secondary">Active</Badge>
                        ) : (
                          <Badge variant="outline">Revoked</Badge>
                        )}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {key.key_prefix}••••••••
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Created {formatDistanceToNow(new Date(key.created_at), { addSuffix: true })}
                        {key.last_used_at && ` • Last used ${formatDistanceToNow(new Date(key.last_used_at), { addSuffix: true })}`}
                      </Box>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => copyToClipboard(key.key_prefix)}
                    >
                      <ContentCopyIcon sx={{ height: '1rem', width: '1rem' }} />
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => revokeAPIKey(key.id)}
                      disabled={!key.is_active}
                    >
                      <DeleteIcon sx={{ height: '1rem', width: '1rem' }} />
                    </Button>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <VpnKeyIcon sx={{ height: '3rem', width: '3rem', mx: 'auto', mb: 1, opacity: 0.5 }} />
              <p>No API keys created yet</p>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>Create your first API key to get started</Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
