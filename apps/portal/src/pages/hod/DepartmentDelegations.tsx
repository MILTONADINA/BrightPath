import { useState } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SecurityIcon from "@mui/icons-material/Security";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchHodDepartmentId,
  fetchDelegationsWithProfiles,
  revokeDelegation,
} from "@/lib/api/hod";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { AddDelegationDialog } from "@/components/hod/AddDelegationDialog";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";

// GET /hod/department/:id/delegations/active returns RAW department_delegations
// rows: no `profiles` relation is included, the permission is stored in the
// `permission_scope` Json (e.g. { permission: "verify_grades" }), and the notes
// live in `reason`. The prior code read delegation.profiles.full_name (crashed
// every row on the un-included relation) and delegation.permission/.notes
// (both undefined). This shape matches what the backend actually sends.
type ActiveDelegation = {
  id: string;
  delegate_id: string;
  permission_scope: { permission?: string } | null;
  start_date: string | null;
  end_date: string | null;
  reason: string | null;
  profiles?: { full_name?: string; email?: string } | null;
};

const DepartmentDelegations = () => {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  // Get HOD's department via API
  const { data: hodDepartment, isLoading: departmentLoading, error: departmentError, refetch: refetchDepartment } = useQuery({
    queryKey: ["hod-department", user?.id],
    queryFn: () => fetchHodDepartmentId(),
    enabled: !!user?.id && !!profile?.id,
  });

  // Fetch delegations
  const { data: delegations, isLoading, error: delegationsError, refetch: refetchDelegations } = useQuery({
    queryKey: ["department-delegations", hodDepartment],
    queryFn: () => {
      if (!hodDepartment) return [];
      return fetchDelegationsWithProfiles(hodDepartment);
    },
    enabled: !!hodDepartment,
  });

  // Revoke delegation mutation
  const revokeMutation = useMutation({
    mutationFn: (delegationId: string) => revokeDelegation(delegationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["department-delegations"] });
      toast({
        title: "Delegation revoked",
        description: "Permission has been removed successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getPermissionKey = (scope: ActiveDelegation["permission_scope"]): string =>
    scope && typeof scope === "object" && typeof scope.permission === "string"
      ? scope.permission
      : "";

  const getPermissionLabel = (permission: string) => {
    const labels: Record<string, string> = {
      verify_grades: "Verify Grades",
      approve_courses: "Approve Courses",
      send_communications: "Send Communications",
      view_reports: "View Reports",
      manage_staff: "Manage Staff",
    };
    return labels[permission] || permission || "Delegated permission";
  };

  const isExpired = (expiresAt: string | null) => {
    if (!expiresAt) return false;
    return new Date(expiresAt) < new Date();
  };

  if (departmentLoading || isLoading) return <Box sx={{ py: 6, textAlign: "center" }}>Loading...</Box>;
  // INV-TRUTH-001: a failed department/delegations read must not enable an
  // empty-department form or claim that there are no active delegations.
  const readError = departmentError ?? delegationsError;
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchDepartment(), refetchDelegations()]); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Department Delegations</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Grant and manage permissions for department staff
          </Box>
        </div>
        <Button onClick={() => setIsAddDialogOpen(true)}>
          <PersonAddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Add Delegation
        </Button>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <SecurityIcon sx={{ height: 20, width: 20 }} />
            Active Delegations
          </CardTitle>
          <CardDescription>
            Manage permissions delegated to other staff members
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!delegations || delegations.length === 0 ? (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              No active delegations. Click "Add Delegation" to grant permissions to staff.
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {(delegations as unknown as ActiveDelegation[]).map((delegation) => (
                <Box
                  key={delegation.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                  <Box sx={{ flex: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{delegation.profiles?.full_name ?? "Staff member"}</Box>
                        {delegation.profiles?.email && (
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {delegation.profiles.email}
                          </Box>
                        )}
                      </div>
                      <Badge variant="secondary">
                        {getPermissionLabel(getPermissionKey(delegation.permission_scope))}
                      </Badge>
                      {delegation.end_date && (
                        <Badge variant={isExpired(delegation.end_date) ? "destructive" : "outline"}>
                          {isExpired(delegation.end_date)
                            ? "Expired"
                            : `Expires ${format(new Date(delegation.end_date), "MMM d, yyyy")}`}
                        </Badge>
                      )}
                    </Box>
                    {delegation.reason && (
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                        {delegation.reason}
                      </Box>
                    )}
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                      {delegation.start_date ? `Granted ${format(new Date(delegation.start_date), "MMM d, yyyy")}` : "Granted —"}
                    </Box>
                  </Box>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => revokeMutation.mutate(delegation.id)}
                    disabled={revokeMutation.isPending}
                  >
                    <CancelIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Revoke
                  </Button>
                </Box>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>

      <AddDelegationDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        departmentId={hodDepartment || ""}
      />
    </Box>
  );
};

export default DepartmentDelegations;
