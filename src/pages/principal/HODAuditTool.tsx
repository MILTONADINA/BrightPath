/**
 * HOD Audit & Migration Tool
 * Fix orphaned HOD roles (HODs without department assignments)
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useState } from "react";
import { toast } from "sonner";

interface OrphanedHOD {
  user_id: string;
  full_name: string;
  email: string;
  employee_number?: string;
}

export default function HODAuditTool() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [assignments, setAssignments] = useState<Record<string, string>>({});

  // Find HODs without department assignments
  const { data: orphanedHODs, isLoading } = useQuery({
    queryKey: ["orphaned-hods", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      // Get all HOD roles
      const { data: hodRoles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("tenant_id", profile.tenant_id)
        .eq("role", "hod")
        .is("department_id", null);

      if (rolesError) throw rolesError;

      if (!hodRoles || hodRoles.length === 0) return [];

      // Get profile details for these HODs
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", hodRoles.map(r => r.user_id));

      if (profilesError) throw profilesError;

      // Get staff records
      const { data: staff, error: staffError } = await supabase
        .from("staff")
        .select("user_id, employee_number")
        .in("user_id", hodRoles.map(r => r.user_id));

      if (staffError) throw staffError;

      const staffMap = new Map(staff?.map(s => [s.user_id, s.employee_number]));

      return profiles?.map(p => ({
        user_id: p.id,
        full_name: p.full_name,
        email: p.email,
        employee_number: staffMap.get(p.id),
      })) || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Get available departments
  const { data: departments } = useQuery({
    queryKey: ["departments", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("departments")
        .select("id, name, code")
        .eq("tenant_id", profile.tenant_id)
        .order("name");

      if (error) throw error;
      // Return department data
      return (data || []) as Array<{
        id: string;
        name: string;
        code: string | null;
      }>;
    },
    enabled: !!profile?.tenant_id,
  });

  // Bulk assign mutation
  const assignMutation = useMutation({
    mutationFn: async (hodAssignments: Array<{ hodId: string; departmentId: string }>) => {
      const results = [];

      for (const { hodId, departmentId } of hodAssignments) {
        const { data, error } = await (supabase as Record<string, unknown>).rpc("assign_hod", {
          p_department_id: departmentId,
          p_new_hod_id: hodId,
          p_reason: "HOD Audit & Migration Tool"
        });

        results.push({ hodId, departmentId, success: !error, error });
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

  const hasOrphans = orphanedHODs && orphanedHODs.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="HOD Audit & Migration"
        description="Fix HOD roles without department assignments"
      />

      {!hasOrphans ? (
        <Alert>
          <CheckCircleIcon className="h-4 w-4 text-success" />
          <AlertDescription>
            All HODs have been properly assigned to departments. No action needed.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Alert>
            <ErrorIcon className="h-4 w-4 text-warning" />
            <AlertDescription>
              Found {orphanedHODs.length} HOD(s) without department assignments.
              Assign them below to enable their HOD dashboard access.
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader>
              <CardTitle>Orphaned HODs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {orphanedHODs.map((hod: OrphanedHOD) => (
                <div key={hod.user_id} className="flex items-center gap-4 p-4 border rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-medium">{hod.full_name}</p>
                      <Badge variant="secondary">
                        <HowToRegIcon className="h-3 w-3 mr-1" />
                        HOD
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{hod.email}</p>
                    {hod.employee_number && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Employee: {hod.employee_number}
                      </p>
                    )}
                  </div>

                  <div className="w-64">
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
                        {departments?.map((dept: unknown) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name} ({dept.code}) - {dept.type || 'Academic'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ))}

              <div className="flex justify-end pt-4 border-t">
                <Button
                  onClick={handleBulkAssign}
                  disabled={Object.keys(assignments).length === 0 || assignMutation.isPending}
                >
                  {assignMutation.isPending ? "Assigning..." : `Assign ${Object.keys(assignments).length} HOD(s)`}
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
