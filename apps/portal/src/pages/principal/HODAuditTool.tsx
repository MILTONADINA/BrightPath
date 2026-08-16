/**
 * HOD Audit & Migration Tool
 * Fix orphaned HOD roles (HODs without department assignments)
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import { backendApi } from "@/lib/api/backendApi";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useState } from "react";
import { toast } from "sonner";
import Box from "@mui/material/Box";

interface OrphanedHOD {
  user_id: string;
  full_name: string;
  email: string;
  employee_number?: string;
}

interface OrphanedHODPage {
  items: OrphanedHOD[];
  total: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export default function HODAuditTool() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [assignments, setAssignments] = useState<Record<string, string>>({});

  // Find HODs without department assignments
  const { data: orphanedPage, isLoading, error } = useQuery({
    queryKey: ["orphaned-hods", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) {
        return { items: [], total: 0, hasMore: false, nextCursor: null };
      }
      const items: OrphanedHOD[] = [];
      let cursor: string | undefined;
      let total = 0;
      for (;;) {
        const { data } = await backendApi.get<OrphanedHODPage>("/principal/orphaned-hods", {
          params: { tenant_id: profile.tenant_id, limit: 100, ...(cursor ? { cursor } : {}) },
        });
        items.push(...data.items);
        total = data.total;
        if (!data.hasMore) {
          return { items, total, hasMore: false, nextCursor: null };
        }
        if (!data.nextCursor || data.nextCursor === cursor) {
          throw new Error("Invalid orphaned-HOD pagination cursor");
        }
        cursor = data.nextCursor;
      }
    },
    enabled: !!profile?.tenant_id,
  });

  // Get available departments
  const { data: departments } = useQuery({
    queryKey: ["departments", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data } = await backendApi.get<Array<{ id: string; name: string; code: string | null }>>("/departments", {
        params: { tenant_id: profile.tenant_id },
      });
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Bulk assign mutation
  const assignMutation = useMutation({
    mutationFn: async (hodAssignments: Array<{ hodId: string; departmentId: string }>) => {
      const results = [];

      for (const { hodId, departmentId } of hodAssignments) {
        try {
          await backendApi.post("/principal/assign-hod", {
            department_id: departmentId,
            hod_id: hodId,
            reason: "HOD Audit & Migration Tool",
          });
          results.push({ hodId, departmentId, success: true, error: null });
        } catch (err) {
          results.push({ hodId, departmentId, success: false, error: err });
        }
      }

      return results;
    },
    onSuccess: (results) => {
      const successCount = results.filter(r => r.success).length;
      const failCount = results.length - successCount;

      if (successCount > 0) {
        toast.success(`${successCount} HOD(s) assigned successfully`);
      }
      if (failCount > 0) {
        toast.error(`${failCount} assignment(s) failed`);
      }

      queryClient.invalidateQueries({ queryKey: ["orphaned-hods"] });
      queryClient.invalidateQueries({ queryKey: ["departments"] });
      setAssignments({});
    },
    onError: (error: Error) => {
      toast.error("Bulk assignment failed", { description: error.message });
    },
  });

  const handleBulkAssign = () => {
    const hodAssignments = Object.entries(assignments)
      .filter(([_, deptId]) => deptId)
      .map(([hodId, departmentId]) => ({ hodId, departmentId }));

    if (hodAssignments.length === 0) {
      toast.error("No assignments selected");
      return;
    }

    assignMutation.mutate(hodAssignments);
  };

  if (isLoading) {
    return <LoadingSpinner size="lg" text="Checking for orphaned HODs..." />;
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="HOD audit unavailable"
        message="The completeness check could not be verified. Please retry."
      />
    );
  }

  const orphanedHODs = orphanedPage?.items ?? [];
  const hasOrphans = (orphanedPage?.total ?? 0) > 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="HOD Audit & Migration"
        description="Fix HOD roles without department assignments"
      />

      {!hasOrphans ? (
        <Alert>
          <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          <AlertDescription>
            All HODs have been properly assigned to departments. No action needed.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Alert>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            <AlertDescription>
              Found {orphanedPage?.total ?? orphanedHODs.length} HOD(s) without department assignments.
              Assign them below to enable their HOD dashboard access.
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader>
              <CardTitle>Orphaned HODs</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {orphanedHODs.map((hod: OrphanedHOD) => (
                <Box key={hod.user_id} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                      <Box component="p" sx={{ fontWeight: 500 }}>{hod.full_name}</Box>
                      <Badge variant="secondary">
                        <HowToRegIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                        HOD
                      </Badge>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{hod.email}</Box>
                    {hod.employee_number && (
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                        Employee: {hod.employee_number}
                      </Box>
                    )}
                  </Box>

                  <Box sx={{ width: '256px' }}>
                    <Select
                      value={assignments[hod.user_id] || ""}
                      onValueChange={(value) =>
                        setAssignments(prev => ({ ...prev, [hod.user_id]: value }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select department" />
                      </SelectTrigger>
                      <SelectContent>
                        {departments?.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}{dept.code ? ` (${dept.code})` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Box>
                </Box>
              ))}

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 2, borderTop: 1, borderColor: 'divider' }}>
                <Button
                  onClick={handleBulkAssign}
                  disabled={Object.keys(assignments).length === 0 || assignMutation.isPending}
                >
                  {assignMutation.isPending ? "Assigning..." : `Assign ${Object.keys(assignments).length} HOD(s)`}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}
