import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BusinessIcon from "@mui/icons-material/Business";
import DeleteIcon from "@mui/icons-material/Delete";
import ErrorIcon from "@mui/icons-material/Error";
import PlaceIcon from "@mui/icons-material/Place";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useOrganizationInstitutions, useAssignInstitutionToOrg, useRemoveInstitutionFromOrg, useUpdateInstitutionStatus, useAvailableTenants, useUserOrganization } from "@/hooks/useSubscriptionManagement";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import Box from "@mui/material/Box";

const InstitutionManagement = () => {
  const { profile } = useAuth();
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  const [institutionToRemove, setInstitutionToRemove] = useState<string | null>(null);
  const [selectedTenant, setSelectedTenant] = useState("");
  const [notes, setNotes] = useState("");

  // Get organization from profile
  // Get organization from hook
  const { data: organizationId } = useUserOrganization();

  const { data: institutions, isLoading } = useOrganizationInstitutions(organizationId);
  const { data: availableTenants } = useAvailableTenants(organizationId);
  const assignInstitution = useAssignInstitutionToOrg();
  const removeInstitution = useRemoveInstitutionFromOrg();
  const updateStatus = useUpdateInstitutionStatus();

  const handleAssignInstitution = () => {
    if (!selectedTenant || !organizationId) return;

    assignInstitution.mutate(
      {
        organizationId,
        tenantId: selectedTenant,
        notes,
      },
      {
        onSuccess: () => {
          setAssignDialogOpen(false);
          setSelectedTenant("");
          setNotes("");
        },
      }
    );
  };

  const handleRemoveInstitution = () => {
    if (institutionToRemove) {
      removeInstitution.mutate(institutionToRemove, {
        onSuccess: () => {
          setRemoveConfirmOpen(false);
          setInstitutionToRemove(null);
        },
      });
    }
  };

  const handleStatusChange = (assignmentId: string, status: string) => {
    updateStatus.mutate({ assignmentId, status });
  };

  if (!organizationId) {
    return (
      <DashboardLayout>
        <Alert variant="destructive">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            You must be part of an organization to manage institutions.
          </AlertDescription>
        </Alert>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Institution Management</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage institutions assigned to your organization
          </Box>
        </div>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>Your Institutions</CardTitle>
              <CardDescription>
                View and manage all institutions under your organization
              </CardDescription>
            </div>
            <Button onClick={() => setAssignDialogOpen(true)}>
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Assign Institution
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p>Loading institutions...</p>
            ) : institutions && institutions.length > 0 ? (
              <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                {institutions.map((institution: unknown) => (
                  <Card key={institution.id}>
                    <CardHeader>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                          <CardTitle sx={{ fontSize: '1.125rem', display: 'flex', alignItems: 'center', gap: 1 }}>
                            <BusinessIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                            {institution.tenant?.name}
                          </CardTitle>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                            <PlaceIcon sx={{ height: 12, width: 12 }} />
                            {institution.tenant?.country_code}
                          </Box>
                        </Box>
                        <Badge
                          variant={
                            institution.status === "active"
                              ? "default"
                              : institution.status === "suspended"
                              ? "destructive"
                              : "secondary"
                          }
                        >
                          {institution.status}
                        </Badge>
                      </Box>
                    </CardHeader>
                    <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {institution.notes && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{institution.notes}</Box>
                      )}
                      <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Assigned: {new Date(institution.assigned_at).toLocaleDateString()}
                        {institution.assigned_by_user && (
                          <> by {institution.assigned_by_user.full_name}</>
                        )}
                      </Box>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Select
                          value={institution.status}
                          onValueChange={(value) =>
                            handleStatusChange(institution.id, value)
                          }
                        >
                          <SelectTrigger sx={{ height: 32, fontSize: '0.75rem' }}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="suspended">Suspended</SelectItem>
                            <SelectItem value="inactive">Inactive</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setInstitutionToRemove(institution.id);
                            setRemoveConfirmOpen(true);
                          }}
                        >
                          <DeleteIcon sx={{ height: 12, width: 12, color: 'error.main' }} />
                        </Button>
                      </Box>
                    </CardContent>
                  </Card>
                ))}
              </Box>
            ) : (
              <Box sx={{ textAlign: 'center', py: 6 }}>
                <BusinessIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
                <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No Institutions Yet</Box>
                <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
                  Start by assigning your first institution to this organization
                </Box>
                <Button onClick={() => setAssignDialogOpen(true)}>
                  <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Assign Institution
                </Button>
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>

      {/* Assign Institution Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Institution</DialogTitle>
            <DialogDescription>
              Select an institution to add to your organization
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="tenant">Institution</Label>
              <Select value={selectedTenant} onValueChange={setSelectedTenant}>
                <SelectTrigger id="tenant">
                  <SelectValue placeholder="Select an institution" />
                </SelectTrigger>
                <SelectContent>
                  {availableTenants && availableTenants.length > 0 ? (
                    availableTenants.map((tenant: unknown) => (
                      <SelectItem key={tenant.id} value={tenant.id}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <BusinessIcon sx={{ height: 16, width: 16 }} />
                          {tenant.name} ({tenant.country_code})
                        </Box>
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="none" disabled>
                      No available institutions
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any relevant notes about this assignment"
                rows={3}
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setAssignDialogOpen(false);
                setSelectedTenant("");
                setNotes("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAssignInstitution}
              disabled={!selectedTenant || assignInstitution.isPending}
            >
              Assign Institution
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Confirmation Dialog */}
      <ConfirmDialog
        open={removeConfirmOpen}
        onOpenChange={setRemoveConfirmOpen}
        title="Remove Institution"
        description="Are you sure you want to remove this institution from your organization? This action cannot be undone."
        confirmText="Remove"
        cancelText="Cancel"
        onConfirm={handleRemoveInstitution}
        variant="destructive"
      />
    </DashboardLayout>
  );
};

export default InstitutionManagement;
