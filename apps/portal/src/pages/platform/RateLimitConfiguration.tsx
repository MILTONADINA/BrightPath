/**
 * Platform Admin Rate Limit Configuration
 * Configure rate limits for different endpoints and operations
 */

import { useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import SaveIcon from "@mui/icons-material/Save";
import TimelineIcon from "@mui/icons-material/Timeline";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  fetchRateLimitConfigsList,
  updateRateLimitConfigById,
  type RateLimitConfig,
} from "@/lib/api/platform";
import { ErrorState } from "@/components/shared/ErrorState";

export default function RateLimitConfiguration() {
  const queryClient = useQueryClient();
  const [editingConfig, setEditingConfig] = useState<RateLimitConfig | null>(null);
  const [formData, setFormData] = useState({
    max_requests: 0,
    window_seconds: 0,
    scope: "ip" as "ip" | "tenant" | "user",
  });

  const { data: configs, isLoading, error, refetch } = useQuery({
    queryKey: ["rate-limit-configs"],
    queryFn: () => fetchRateLimitConfigsList(),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<RateLimitConfig> & { id: string }) => {
      await updateRateLimitConfigById(id, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rate-limit-configs"] });
      toast.success("Rate limit configuration updated");
      setEditingConfig(null);
    },
    onError: (error: Error) => {
      toast.error(`Failed to update: ${error.message}`);
    },
  });

  const handleEdit = (config: RateLimitConfig) => {
    setEditingConfig(config);
    setFormData({
      max_requests: config.max_requests,
      window_seconds: config.window_seconds,
      scope: config.scope,
    });
  };

  const handleSave = () => {
    if (!editingConfig) return;

    updateMutation.mutate({
      id: editingConfig.id,
      max_requests: formData.max_requests,
      window_seconds: formData.window_seconds,
      scope: formData.scope,
    });
  };

  const formatWindow = (seconds: number): string => {
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
    return `${Math.floor(seconds / 3600)}h`;
  };

  const getRequestsPerMinute = (maxRequests: number, windowSeconds: number): number => {
    return Math.round((maxRequests / windowSeconds) * 60);
  };

  // INV-TRUTH-001: a rejected configuration read is not an empty rate-limit
  // registry; keep the outage distinct from "No configurations found".
  if (error) return <ErrorState error={error} title="Failed to load rate limits"
    retry={() => void refetch()} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Rate Limit Configuration</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Configure rate limits for API endpoints and operations to prevent abuse
        </Box>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TimelineIcon sx={{ height: 20, width: 20 }} />
            Current Rate Limits
          </CardTitle>
          <CardDescription>
            Manage rate limits for different endpoints. Changes take effect immediately.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
              <CircularProgress sx={{ height: 32, width: 32 }} />
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Endpoint</TableHead>
                  <TableHead>Max Requests</TableHead>
                  <TableHead>Window</TableHead>
                  <TableHead>Rate</TableHead>
                  <TableHead>Scope</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {configs?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                      No rate limit configurations found
                    </TableCell>
                  </TableRow>
                ) : (
                  configs?.map((config) => (
                    <TableRow key={config.id}>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{config.endpoint_key}</TableCell>
                      <TableCell>{config.max_requests}</TableCell>
                      <TableCell>{formatWindow(config.window_seconds)}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          ~{getRequestsPerMinute(config.max_requests, config.window_seconds)}/min
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge>{config.scope}</Badge>
                      </TableCell>
                      <TableCell>
                        <Button variant="outline" size="sm" onClick={() => handleEdit(config)}>
                          Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ErrorIcon sx={{ height: 20, width: 20 }} />
            About Rate Limits
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ fontSize: '0.875rem', color: 'text.secondary', '& > * + *': { mt: 1 } }}>
          <Box component="p">
            <strong>Scope:</strong> Determines how rate limits are applied:
          </Box>
          <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', display: 'flex', flexDirection: 'column', gap: 0.5, ml: 2 }}>
            <li><strong>IP:</strong> Limits apply per IP address</li>
            <li><strong>Tenant:</strong> Limits apply per tenant/organization</li>
            <li><strong>User:</strong> Limits apply per authenticated user</li>
          </Box>
          <Box component="p" sx={{ pt: 1 }}>
            <strong>Note:</strong> Rate limits are enforced at the edge function level. Changes take effect immediately but may take a few seconds to propagate.
          </Box>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={!!editingConfig} onOpenChange={() => setEditingConfig(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Rate Limit</DialogTitle>
            <DialogDescription>
              Update rate limit configuration for {editingConfig?.endpoint_key}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Max Requests</Label>
              <Input
                type="number"
                min="1"
                value={formData.max_requests}
                onChange={(e) => setFormData({ ...formData, max_requests: parseInt(e.target.value) || 0 })}
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Maximum number of requests allowed in the time window
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Window (seconds)</Label>
              <Input
                type="number"
                min="1"
                value={formData.window_seconds}
                onChange={(e) => setFormData({ ...formData, window_seconds: parseInt(e.target.value) || 0 })}
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Time window in seconds (e.g., 60 for 1 minute, 3600 for 1 hour)
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Scope</Label>
              <Box
                component="select"
                sx={{ width: '100%', px: 1.5, py: 1, borderRadius: 1.5, border: 1, borderColor: 'divider' }}
                value={formData.scope}
                onChange={(e) => setFormData({ ...formData, scope: e.target.value as "ip" | "tenant" | "user" })}
              >
                <option value="ip">IP Address</option>
                <option value="tenant">Tenant</option>
                <option value="user">User</option>
              </Box>
            </Box>

            {formData.max_requests > 0 && formData.window_seconds > 0 && (
              <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1 }}>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>
                  <strong>Effective Rate:</strong> ~{getRequestsPerMinute(formData.max_requests, formData.window_seconds)} requests per minute
                </Box>
              </Box>
            )}
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingConfig(null)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? (
                <>
                  <CircularProgress sx={{ mr: 1, height: 16, width: 16 }} />
                  Saving...
                </>
              ) : (
                <>
                  <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Save
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
