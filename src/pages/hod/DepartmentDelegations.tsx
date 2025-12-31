import { useState } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SecurityIcon from "@mui/icons-material/Security";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { AddDelegationDialog } from "@/components/hod/AddDelegationDialog";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

type Delegation = {
  id: string;
  delegate_id: string;
  permission: string;
  granted_at: string;
  expires_at: string | null;
  notes: string | null;
  profiles: {
    full_name: string;
    email: string;
  };
};

const DepartmentDelegations = () => {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  // Get HOD's department via staff_departments
  const { data: hodDepartment } = useQuery({
    queryKey: ["hod-department", user?.id],
    queryFn: async () => {
      if (!user?.id || !profile?.id) return null;
      
      // First get staff record
      const { data: staffData, error: staffError } = await supabase
        .from("staff")
        .select("id")
        .eq("profile_id", profile.id)
        .single();

      if (staffError || !staffData) return null;

      // Then get department where they're HOD
      const { data, error } = await supabase
        .from("staff_departments")
        .select("department_id")
        .eq("staff_id", staffData.id)
        .eq("is_primary", true)
        .single();

      if (error) throw error;
      return data?.department_id;
    },
    enabled: !!user?.id && !!profile?.id,
  });

  // Fetch delegations
  const { data: delegations, isLoading } = useQuery({
    queryKey: ["department-delegations", hodDepartment],
    queryFn: async () => {
      if (!hodDepartment) return [];

      const { data, error } = await supabase
        .from("department_delegations")
        .select("id, delegate_id, permission, granted_at, expires_at, notes")
        .eq("department_id", hodDepartment)
        .is("revoked_at", null)
        .order("granted_at", { ascending: false });

      if (error) throw error;

      // Fetch profile info separately
      const delegateIds = data?.map((d) => d.delegate_id) || [];
      if (delegateIds.length === 0) return [];

      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", delegateIds);

      if (profilesError) throw profilesError;

      // Merge data
      return data?.map((d) => ({
        ...d,
        profiles: profilesData?.find((p) => p.id === d.delegate_id) || {
          full_name: "Unknown",
          email: "Unknown",
        },
      })) as Delegation[];
    },
    enabled: !!hodDepartment,
  });

  // Revoke delegation mutation
  const revokeMutation = useMutation({
    mutationFn: async (delegationId: string) => {
      const { error } = await supabase
        .from("department_delegations")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", delegationId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["department-delegations"] });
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

  const getPermissionLabel = (permission: string) => {
    const labels: Record<string, string> = {
      verify_grades: "Verify Grades",
      approve_courses: "Approve Courses",
      send_communications: "Send Communications",
      view_reports: "View Reports",
      manage_staff: "Manage Staff",
    };
    return labels[permission] || permission;
  };

  const isExpired = (expiresAt: string | null) => {
    if (!expiresAt) return false;
    return new Date(expiresAt) < new Date();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Department Delegations</h1>
          <p className="text-muted-foreground">
            Grant and manage permissions for department staff
          </p>
        </div>
        <Button onClick={() => setIsAddDialogOpen(true)}>
          <PersonAddIcon className="mr-2 h-4 w-4" />
          Add Delegation
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SecurityIcon className="h-5 w-5" />
            Active Delegations
          </CardTitle>
          <CardDescription>
            Manage permissions delegated to other staff members
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : !delegations || delegations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No active delegations. Click "Add Delegation" to grant permissions to staff.
            </p>
          ) : (
            <div className="space-y-4">
              {delegations.map((delegation) => (
                <div
                  key={delegation.id}
                  className="flex items-center justify-between border rounded-lg p-4"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <div>
                        <p className="font-medium">{delegation.profiles.full_name}</p>
                        <p className="text-sm text-muted-foreground">
                          {delegation.profiles.email}
                        </p>
                      </div>
                      <Badge variant="secondary">
                        {getPermissionLabel(delegation.permission)}
                      </Badge>
                      {delegation.expires_at && (
                        <Badge variant={isExpired(delegation.expires_at) ? "destructive" : "outline"}>
                          {isExpired(delegation.expires_at)
                            ? "Expired"
                            : `Expires ${format(new Date(delegation.expires_at), "MMM d, yyyy")}`}
                        </Badge>
                      )}
                    </div>
                    {delegation.notes && (
                      <p className="text-sm text-muted-foreground mt-2">
                        {delegation.notes}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      Granted {format(new Date(delegation.granted_at), "MMM d, yyyy")}
                    </p>
                  </div>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => revokeMutation.mutate(delegation.id)}
                    disabled={revokeMutation.isPending}
                  >
                    <CancelIcon className="mr-2 h-4 w-4" />
                    Revoke
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <AddDelegationDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        departmentId={hodDepartment || ""}
      />
    </div>
  );
};

export default DepartmentDelegations;
