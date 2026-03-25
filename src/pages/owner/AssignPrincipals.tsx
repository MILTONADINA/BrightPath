import { useState } from "react";
import Box from "@mui/material/Box";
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
import {
  fetchOwnerContext,
  fetchSchoolsWithPrincipals,
  fetchAvailablePrincipals,
  assignPrincipal,
  invitePrincipal,
  type SchoolWithPrincipal,
  type AvailablePrincipal,
} from "@/lib/api/owner";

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

  // Get organization context for owner
  const { data: ownerContext } = useQuery({
    queryKey: ["owner-organization", user?.id],
    queryFn: async () => {
      try {
        return await fetchOwnerContext();
      } catch (error) {
        toast.error("Failed to load organization context");
        return null;
      }
    },
    enabled: !!user?.id,
  });

  const organizationId = ownerContext?.organization_id;
  const schoolIdFromQuery = searchParams.get("school");

  // Get schools with principal info
  const { data: schoolsList, isLoading: schoolsLoading } = useQuery({
    queryKey: ["owner-schools-for-principals", organizationId],
    queryFn: async (): Promise<SchoolWithPrincipal[]> => {
      try {
        return await fetchSchoolsWithPrincipals();
      } catch (error) {
        toast.error("Failed to load schools");
        return [];
      }
    },
    enabled: !!organizationId,
  });

  // Get available users (staff who could be principals)
  const { data: availableUsers, isLoading: usersLoading } = useQuery({
    queryKey: ["available-principals", organizationId],
    queryFn: async (): Promise<AvailablePrincipal[]> => {
      if (!organizationId) return [];
      try {
        return await fetchAvailablePrincipals(organizationId);
      } catch (error) {
        toast.error("Failed to load available staff");
        return [];
      }
    },
    enabled: !!organizationId,
  });

  // Assign principal mutation
  const assignPrincipalMutation = useMutation({
    mutationFn: async ({ schoolId, userId }: { schoolId: string; userId: string }) => {
      await assignPrincipal(schoolId, userId);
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
      await invitePrincipal(schoolId, email, name);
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
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SchoolIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          <Box component="span" sx={{ fontWeight: 500 }}>{row.original.name}</Box>
        </Box>
      ),
    },
    {
      accessorKey: "principal_name",
      header: "Principal",
      cell: ({ row }: { row: { original: SchoolWithPrincipal } }) =>
        row.original.principal_name ? (
          <Box>
            <Box component="p" sx={{ fontWeight: 500 }}>{row.original.principal_name}</Box>
            {row.original.principal_email && (
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{row.original.principal_email}</Box>
            )}
          </Box>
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

  if (schoolsLoading || usersLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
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
              searchKey="name"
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
      <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
        <DialogContent sx={{ maxWidth: '48rem' }}>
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

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Current Principal Info */}
            {selectedSchool?.principal_id && (
              <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 1 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>Current Principal:</Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>{selectedSchool.principal_name}</Box>
                {selectedSchool.principal_email && (
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{selectedSchool.principal_email}</Box>
                )}
              </Box>
            )}

            {/* Assign Existing User */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box>
                <Label>Select Existing Staff Member</Label>
                <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a staff member..." />
                  </SelectTrigger>
                  <SelectContent>
                    {availableUsers?.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                          <Box component="span">{user.full_name}</Box>
                          <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{user.email}</Box>
                        </Box>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>

              {selectedUserId && (
                <Button
                  onClick={handleAssignPrincipal}
                  disabled={assignPrincipalMutation.isPending}
                  sx={{ width: '100%' }}
                >
                  {assignPrincipalMutation.isPending ? "Assigning..." : "Assign Principal"}
                </Button>
              )}
            </Box>

            <Box sx={{ position: 'relative' }}>
              <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center' }}>
                <Box component="span" sx={{ width: '100%', borderTop: 1, borderColor: 'divider' }} />
              </Box>
              <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                <Box component="span" sx={{ bgcolor: 'background.paper', px: 1, color: 'text.secondary' }}>Or</Box>
              </Box>
            </Box>

            {/* Invite New Principal */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box>
                <Label>Invite New Principal</Label>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mb: 2 }}>
                  Send an invitation to a new user to become principal
                </Box>
              </Box>
              <Box>
                <Label htmlFor="invite-name">Full Name *</Label>
                <Input
                  id="invite-name"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="John Doe"
                />
              </Box>
              <Box>
                <Label htmlFor="invite-email">Email Address *</Label>
                <Input
                  id="invite-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="principal@school.edu"
                />
              </Box>
              <Button
                variant="outline"
                onClick={handleInvitePrincipal}
                disabled={!inviteEmail || !inviteName || invitePrincipalMutation.isPending}
                sx={{ width: '100%' }}
              >
                {invitePrincipalMutation.isPending ? "Sending..." : "Send Invitation"}
              </Button>
            </Box>
          </Box>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAssignDialogOpen(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default AssignPrincipals;
