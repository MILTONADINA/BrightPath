import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloseIcon from "@mui/icons-material/Close";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import PhoneIcon from "@mui/icons-material/Phone";
import SchoolIcon from "@mui/icons-material/School";
import SearchIcon from "@mui/icons-material/Search";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { DataTable } from "@/components/shared/DataTable";

interface SchoolWithPrincipal {
  id: string;
  name: string;
  principal_id: string | null;
  principal_name: string | null;
  principal_email: string | null;
}

interface UserOption {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
}

const AssignPrincipals = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState<SchoolWithPrincipal | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");

  // Get organization ID for owner
  const { data: organizationData } = useQuery({
    queryKey: ["owner-organization", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data: orgUser } = await supabase
        .from("org_users")
        .select("organization_id, organizations(name)")
        .eq("user_id", user.id)
        .eq("role", "owner")
        .maybeSingle();
      return orgUser;
    },
    enabled: !!user?.id,
  });

  const organizationId = organizationData?.organization_id;
  const schoolIdFromQuery = searchParams.get("school");

  // Get schools in organization
  const { data: schoolsList, isLoading: schoolsLoading } = useQuery({
    queryKey: ["owner-schools-for-principals", organizationId],
    queryFn: async (): Promise<SchoolWithPrincipal[]> => {
      if (!organizationId) return [];

      const { data: schools } = await supabase
        .from("schools")
        .select(`
          id,
          name
        `)
        .eq("organization_id", organizationId)
        .order("name");

      if (!schools) return [];

      // Get principal info for each school
      const schoolsWithPrincipals = await Promise.all(
        schools.map(async (school) => {
          const { data: principal } = await supabase
            .from("user_roles")
            .select("user_id, profiles!inner(full_name, email)")
            .eq("role", "principal")
            .eq("school_id", school.id)
            .maybeSingle();

          return {
            id: school.id,
            name: school.name,
            principal_id: principal?.user_id || null,
            principal_name: principal?.profiles?.full_name || null,
            principal_email: principal?.profiles?.email || null,
          };
        })
      );

      return schoolsWithPrincipals;
    },
    enabled: !!organizationId,
  });

  // Get available users (staff who could be principals)
  const { data: availableUsers, isLoading: usersLoading } = useQuery({
    queryKey: ["available-principals", organizationId],
    queryFn: async (): Promise<UserOption[]> => {
      if (!organizationId) return [];

      // Get all staff in organization schools
      const { data: schools } = await supabase
        .from("schools")
        .select("id")
        .eq("organization_id", organizationId);

      if (!schools || schools.length === 0) return [];

      const schoolIds = schools.map(s => s.id);

      // Get staff profiles
      const { data: staff } = await supabase
        .from("staff")
        .select(`
          profile_id,
          profiles!inner(id, full_name, email, phone)
        `)
        .in("school_id", schoolIds)
        .eq("status", "active");

      if (!staff) return [];

      return staff.map(s => ({
        id: s.profiles.id,
        full_name: s.profiles.full_name,
        email: s.profiles.email,
        phone: s.profiles.phone,
      }));
    },
    enabled: !!organizationId,
  });

  // Assign principal mutation
  const assignPrincipalMutation = useMutation({
    mutationFn: async ({ schoolId, userId }: { schoolId: string; userId: string }) => {
      // Get tenant_id and school_id for the school
      const { data: school } = await supabase
        .from("schools")
        .select("tenant_id")
        .eq("id", schoolId)
        .single();

      if (!school) throw new Error("School not found");

      // Remove existing principal role for this school
      await supabase
        .from("user_roles")
        .delete()
        .eq("school_id", schoolId)
        .eq("role", "principal");

      // Add new principal role
      const { error } = await supabase
        .from("user_roles")
        .insert({
          user_id: userId,
          role: "principal",
          tenant_id: school.tenant_id,
          school_id: schoolId,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["owner-schools-for-principals"] });
      queryClient.invalidateQueries({ queryKey: ["owner-schools"] });
      toast.success("Principal assigned successfully");
      setIsAssignDialogOpen(false);
      setSelectedSchool(null);
      setSelectedUserId("");
    },
    onError: (error: Error) => {
      toast.error(`Failed to assign principal: ${error.message}`);
    },
  });

  // Invite principal mutation
  const invitePrincipalMutation = useMutation({
    mutationFn: async ({ schoolId, email, name }: { schoolId: string; email: string; name: string }) => {
      // Get tenant_id for the school
      const { data: school } = await supabase
        .from("schools")
        .select("tenant_id")
        .eq("id", schoolId)
        .single();

      if (!school) throw new Error("School not found");

      // Create invitation
      const { error } = await supabase
        .from("user_invitations")
        .insert({
          email: email.toLowerCase().trim(),
          full_name: name,
          role: "principal",
          tenant_id: school.tenant_id,
          school_id: schoolId,
          invited_by: user?.id || null,
        });

      if (error) throw error;

      // Send invitation email via edge function
      try {
        await supabase.functions.invoke("send-invitation-email", {
          body: {
            email: email.toLowerCase().trim(),
            role: "principal",
            schoolId,
          },
        });
      } catch (emailError) {
        // Log but don't fail - invitation is created
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.error("Failed to send invitation email:", emailError);
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-invitations"] });
      toast.success("Invitation sent successfully");
      setIsAssignDialogOpen(false);
      setSelectedSchool(null);
      setInviteEmail("");
      setInviteName("");
    },
    onError: (error: Error) => {
      toast.error(`Failed to send invitation: ${error.message}`);
    },
  });

  const handleAssignPrincipal = () => {
    if (!selectedSchool || !selectedUserId) return;
    assignPrincipalMutation.mutate({ schoolId: selectedSchool.id, userId: selectedUserId });
  };

  const handleInvitePrincipal = () => {
    if (!selectedSchool || !inviteEmail || !inviteName) return;
    invitePrincipalMutation.mutate({
      schoolId: selectedSchool.id,
      email: inviteEmail,
      name: inviteName,
    });
  };

  const openAssignDialog = (school: SchoolWithPrincipal) => {
    setSelectedSchool(school);
    setSelectedUserId(school.principal_id || "");
    setIsAssignDialogOpen(true);
  };

  // Auto-open dialog if school ID is in query params
  useState(() => {
    if (schoolIdFromQuery && schoolsList) {
      const school = schoolsList.find(s => s.id === schoolIdFromQuery);
      if (school) {
        openAssignDialog(school);
      }
    }
  });

  // Define table columns
  const schoolColumns = [
    {
      accessorKey: "name",
      header: "School Name",
      cell: ({ row }: { row: { original: SchoolWithPrincipal } }) => (
        <div className="flex items-center gap-2">
          <SchoolIcon className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium">{row.original.name}</span>
        </div>
      ),
    },
    {
      accessorKey: "principal_name",
      header: "Principal",
      cell: ({ row }: { row: { original: SchoolWithPrincipal } }) =>
        row.original.principal_name ? (
          <div>
            <p className="font-medium">{row.original.principal_name}</p>
            {row.original.principal_email && (
              <p className="text-xs text-muted-foreground">{row.original.principal_email}</p>
            )}
          </div>
        ) : (
          <Badge variant="outline">No Principal Assigned</Badge>
        ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }: { row: { original: SchoolWithPrincipal } }) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => openAssignDialog(row.original)}
        >
          {row.original.principal_id ? (
            <>
              <PersonAddIcon className="h-4 w-4 mr-2" />
              Change Principal
            </>
          ) : (
            <>
              <PersonAddIcon className="h-4 w-4 mr-2" />
              Assign Principal
            </>
          )}
        </Button>
      ),
    },
  ];

  if (schoolsLoading || usersLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Assign Principals</h1>
          <p className="text-muted-foreground">
            Assign or replace principals for schools in your network
          </p>
        </div>
      </div>

      {/* Schools Table */}
      {schoolsList && schoolsList.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PeopleIcon className="h-5 w-5" />
              School Leadership
            </CardTitle>
            <CardDescription>Manage principal assignments across your network</CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={schoolColumns}
              data={schoolsList}
              searchKey="name"
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <SchoolIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No schools in your network</p>
          </CardContent>
        </Card>
      )}

      {/* Assign Principal Dialog */}
      <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {selectedSchool?.principal_id ? "Change Principal" : "Assign Principal"}
            </DialogTitle>
            <DialogDescription>
              {selectedSchool?.principal_id
                ? `Replace the current principal for ${selectedSchool.name}`
                : `Assign a principal to ${selectedSchool?.name}`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* Current Principal Info */}
            {selectedSchool?.principal_id && (
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm font-medium mb-2">Current Principal:</p>
                <p className="text-sm">{selectedSchool.principal_name}</p>
                {selectedSchool.principal_email && (
                  <p className="text-xs text-muted-foreground">{selectedSchool.principal_email}</p>
                )}
              </div>
            )}

            {/* Assign Existing User */}
            <div className="space-y-4">
              <div>
                <Label>Select Existing Staff Member</Label>
                <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a staff member..." />
                  </SelectTrigger>
                  <SelectContent>
                    {availableUsers?.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        <div className="flex flex-col">
                          <span>{user.full_name}</span>
                          <span className="text-xs text-muted-foreground">{user.email}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedUserId && (
                <Button
                  onClick={handleAssignPrincipal}
                  disabled={assignPrincipalMutation.isPending}
                  className="w-full"
                >
                  {assignPrincipalMutation.isPending ? "Assigning..." : "Assign Principal"}
                </Button>
              )}
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">Or</span>
              </div>
            </div>

            {/* Invite New Principal */}
            <div className="space-y-4">
              <div>
                <Label>Invite New Principal</Label>
                <p className="text-xs text-muted-foreground mb-4">
                  Send an invitation to a new user to become principal
                </p>
              </div>
              <div>
                <Label htmlFor="invite-name">Full Name *</Label>
                <Input
                  id="invite-name"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="John Doe"
                />
              </div>
              <div>
                <Label htmlFor="invite-email">Email Address *</Label>
                <Input
                  id="invite-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="principal@school.edu"
                />
              </div>
              <Button
                variant="outline"
                onClick={handleInvitePrincipal}
                disabled={!inviteEmail || !inviteName || invitePrincipalMutation.isPending}
                className="w-full"
              >
                {invitePrincipalMutation.isPending ? "Sending..." : "Send Invitation"}
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAssignDialogOpen(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AssignPrincipals;
