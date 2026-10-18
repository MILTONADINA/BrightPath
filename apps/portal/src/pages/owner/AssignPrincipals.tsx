import { useState, useEffect } from "react";
import Box from "@mui/material/Box";

import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";

import SchoolIcon from "@mui/icons-material/School";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { DataTable } from "@/components/shared/DataTable";
import {
  fetchOwnerContext,
  fetchSchoolsWithPrincipals,
  fetchAvailablePrincipals,
  assignPrincipal,
  invitePrincipal,
  type SchoolWithPrincipal,
  type AvailablePrincipal,
} from "@/lib/api/owner";
import { AssignPrincipalDialog } from "./AssignPrincipalDialog";

const AssignPrincipals = () => {
  const _navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  useState("");
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState<SchoolWithPrincipal | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");

  // Get organization context for owner
  const { data: ownerContext, error: contextError, refetch: refetchContext } = useQuery({
    queryKey: ["owner-organization", user?.id],
    queryFn: fetchOwnerContext,
    enabled: !!user?.id,
  });

  const organizationId = ownerContext?.organization_id;
  const schoolIdFromQuery = searchParams.get("school");

  // Get schools with principal info
  const { data: schoolsList, isLoading: schoolsLoading, error: schoolsError, refetch: refetchSchools } = useQuery({
    queryKey: ["owner-schools-for-principals", organizationId],
    queryFn: fetchSchoolsWithPrincipals,
    enabled: !!organizationId,
  });

  // Candidate eligibility is school-scoped. The group root is an
  // administrative container and must never supply a network-wide picker.
  const selectedSchoolOrganizationId = selectedSchool?.organization_id;
  const { data: availableUsers, isLoading: usersLoading, error: usersError, refetch: refetchUsers } = useQuery({
    queryKey: ["available-principals", selectedSchoolOrganizationId],
    queryFn: async (): Promise<AvailablePrincipal[]> => {
      if (!selectedSchoolOrganizationId) return [];
      return fetchAvailablePrincipals(selectedSchoolOrganizationId);
    },
    enabled: isAssignDialogOpen && !!selectedSchoolOrganizationId,
  });

  // Assign principal mutation
  const assignPrincipalMutation = useMutation({
    mutationFn: async ({ schoolId, userId }: { schoolId: string; userId: string }) => {
      await assignPrincipal(schoolId, userId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["owner-schools-for-principals"] });
      await queryClient.invalidateQueries({ queryKey: ["owner-schools"] });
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
      await invitePrincipal(schoolId, email, name);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["user-invitations"] });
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
  useEffect(() => {
    if (schoolIdFromQuery && schoolsList) {
      const school = schoolsList.find(s => s.id === schoolIdFromQuery);
      if (school) {
        openAssignDialog(school);
      }
    }
  }, [schoolIdFromQuery, schoolsList]);

  // Define table columns
  const schoolColumns = [
    {
      key: "name",
      header: "School Name",
      render: (school: SchoolWithPrincipal) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SchoolIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          <Box component="span" sx={{ fontWeight: 500 }}>{school.name}</Box>
        </Box>
      ),
    },
    {
      key: "principal_name",
      header: "Principal",
      render: (school: SchoolWithPrincipal) =>
        school.principal_name ? (
          <Box>
            <Box component="p" sx={{ fontWeight: 500 }}>{school.principal_name}</Box>
            {school.principal_email && (
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{school.principal_email}</Box>
            )}
          </Box>
        ) : (
          <Badge variant="outline">No Principal Assigned</Badge>
        ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (school: SchoolWithPrincipal) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => openAssignDialog(school)}
        >
          {school.principal_id ? (
            <>
              <PersonAddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Change Principal
            </>
          ) : (
            <>
              <PersonAddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Assign Principal
            </>
          )}
        </Button>
      ),
    },
  ];

  if (schoolsLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  // A failed directory read is not an organization with no schools or staff;
  // keep outages distinct from genuine empty tables (INV-TRUTH-001).
  if (contextError || schoolsError) {
    return <ErrorState error={contextError || schoolsError} retry={() => {
      void refetchContext();
      void refetchSchools();
    }} />;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Assign Principals</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Assign or replace principals for schools in your network
          </Box>
        </Box>
      </Box>

      {/* Schools Table */}
      {schoolsList && schoolsList.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PeopleIcon sx={{ height: 20, width: 20 }} />
              School Leadership
            </CardTitle>
            <CardDescription>Manage principal assignments across your network</CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={schoolColumns}
              data={schoolsList}
              searchable
              searchFields={["name", "principal_name", "principal_email"]}
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
            <SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <p>No schools in your network</p>
          </CardContent>
        </Card>
      )}

      {/* Assign Principal Dialog */}
      <AssignPrincipalDialog
        isOpen={isAssignDialogOpen}
        onOpenChange={setIsAssignDialogOpen}
        selectedSchool={selectedSchool}
        availableUsers={availableUsers}
        selectedUserId={selectedUserId}
        setSelectedUserId={setSelectedUserId}
        inviteEmail={inviteEmail}
        setInviteEmail={setInviteEmail}
        inviteName={inviteName}
        setInviteName={setInviteName}
        onAssignPrincipal={handleAssignPrincipal}
        onInvitePrincipal={handleInvitePrincipal}
        assignPending={assignPrincipalMutation.isPending}
        invitePending={invitePrincipalMutation.isPending}
        candidatesLoading={usersLoading}
        candidatesError={usersError}
        onRetryCandidates={() => void refetchUsers()}
      />
    </Box>
  );
};

export default AssignPrincipals;
