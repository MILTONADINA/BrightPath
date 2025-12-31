/**
 * Platform Admin Rate Limit Configuration
 * Configure rate limits for different endpoints and operations
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import SaveIcon from "@mui/icons-material/Save";
import TimelineIcon from "@mui/icons-material/Timeline";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface RateLimitConfig {
  id: string;
  endpoint_key: string;
  max_requests: number;
  window_seconds: number;
  scope: "ip" | "tenant" | "user";
  description?: string;
  created_at: string;
  updated_at: string;
}

export default function RateLimitConfiguration() {
  const queryClient = useQueryClient();
  const [editingConfig, setEditingConfig] = useState<RateLimitConfig | null>(null);
  const [formData, setFormData] = useState({
    max_requests: 0,
    window_seconds: 0,
    scope: "ip" as "ip" | "tenant" | "user",
  });

  const { data: configs, isLoading } = useQuery({
    queryKey: ["rate-limit-configs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rate_limit_configs")
        .select("*")
        .order("endpoint_key");

      if (error) throw error;
      return (data || []) as RateLimitConfig[];
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<RateLimitConfig> & { id: string }) => {
      const { error } = await supabase
        .from("rate_limit_configs")
        .update(updates)
        .eq("id", id);

      if (error) throw error;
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Rate Limit Configuration</h1>
        <p className="text-muted-foreground">
          Configure rate limits for API endpoints and operations to prevent abuse
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TimelineIcon className="h-5 w-5" />
            Current Rate Limits
          </CardTitle>
          <CardDescription>
            Manage rate limits for different endpoints. Changes take effect immediately.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <CircularProgress className="h-8 w-8 animate-spin" />
            </div>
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
                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                      No rate limit configurations found
                    </TableCell>
                  </TableRow>
                ) : (
                  configs?.map((config) => (
                    <TableRow key={config.id}>
                      <TableCell className="font-mono text-sm">{config.endpoint_key}</TableCell>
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
          <CardTitle className="flex items-center gap-2">
            <ErrorIcon className="h-5 w-5" />
            About Rate Limits
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            <strong>Scope:</strong> Determines how rate limits are applied:
          </p>
          <ul className="list-disc list-inside space-y-1 ml-4">
            <li><strong>IP:</strong> Limits apply per IP address</li>
            <li><strong>Tenant:</strong> Limits apply per tenant/organization</li>
            <li><strong>User:</strong> Limits apply per authenticated user</li>
          </ul>
          <p className="pt-2">
            <strong>Note:</strong> Rate limits are enforced at the edge function level. Changes take effect immediately but may take a few seconds to propagate.
          </p>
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
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Max Requests</Label>
              <Input
                type="number"
                min="1"
                value={formData.max_requests}
                onChange={(e) => setFormData({ ...formData, max_requests: parseInt(e.target.value) || 0 })}
              />
              <p className="text-xs text-muted-foreground">
                Maximum number of requests allowed in the time window
              </p>
            </div>

            <div className="space-y-2">
              <Label>Window (seconds)</Label>
              <Input
                type="number"
                min="1"
                value={formData.window_seconds}
                onChange={(e) => setFormData({ ...formData, window_seconds: parseInt(e.target.value) || 0 })}
              />
              <p className="text-xs text-muted-foreground">
                Time window in seconds (e.g., 60 for 1 minute, 3600 for 1 hour)
              </p>
            </div>

            <div className="space-y-2">
              <Label>Scope</Label>
              <select
                className="w-full px-3 py-2 border rounded-md"
                value={formData.scope}
                onChange={(e) => setFormData({ ...formData, scope: e.target.value as "ip" | "tenant" | "user" })}
              >
                <option value="ip">IP Address</option>
                <option value="tenant">Tenant</option>
                <option value="user">User</option>
              </select>
            </div>

            {formData.max_requests > 0 && formData.window_seconds > 0 && (
              <div className="p-3 bg-muted rounded-md">
                <p className="text-sm">
                  <strong>Effective Rate:</strong> ~{getRequestsPerMinute(formData.max_requests, formData.window_seconds)} requests per minute
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingConfig(null)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? (
                <>
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <SaveIcon className="mr-2 h-4 w-4" />
                  Save
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

