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
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            You must be part of an organization to manage institutions.
          </AlertDescription>
        </Alert>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Institution Management</h1>
          <p className="text-muted-foreground">
            Manage institutions assigned to your organization
          </p>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Your Institutions</CardTitle>
              <CardDescription>
                View and manage all institutions under your organization
              </CardDescription>
            </div>
            <Button onClick={() => setAssignDialogOpen(true)}>
              <AddIcon className="mr-2 h-4 w-4" />
              Assign Institution
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p>Loading institutions...</p>
            ) : institutions && institutions.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {institutions.map((institution: unknown) => (
                  <Card key={institution.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <CardTitle className="text-lg flex items-center gap-2">
                            <BusinessIcon className="h-5 w-5 text-primary" />
                            {institution.tenant?.name}
                          </CardTitle>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <PlaceIcon className="h-3 w-3" />
                            {institution.tenant?.country_code}
                          </div>
                        </div>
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
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {institution.notes && (
                        <p className="text-sm text-muted-foreground">{institution.notes}</p>
                      )}
                      <div className="text-xs text-muted-foreground">
                        Assigned: {new Date(institution.assigned_at).toLocaleDateString()}
                        {institution.assigned_by_user && (
                          <> by {institution.assigned_by_user.full_name}</>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Select
                          value={institution.status}
                          onValueChange={(value) =>
                            handleStatusChange(institution.id, value)
                          }
                        >
                          <SelectTrigger className="h-8 text-xs">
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
                          <DeleteIcon className="h-3 w-3 text-destructive" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <BusinessIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Institutions Yet</h3>
                <p className="text-muted-foreground mb-4">
                  Start by assigning your first institution to this organization
                </p>
                <Button onClick={() => setAssignDialogOpen(true)}>
                  <AddIcon className="mr-2 h-4 w-4" />
                  Assign Institution
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Assign Institution Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Institution</DialogTitle>
            <DialogDescription>
              Select an institution to add to your organization
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="tenant">Institution</Label>
              <Select value={selectedTenant} onValueChange={setSelectedTenant}>
                <SelectTrigger id="tenant">
                  <SelectValue placeholder="Select an institution" />
                </SelectTrigger>
                <SelectContent>
                  {availableTenants && availableTenants.length > 0 ? (
                    availableTenants.map((tenant: unknown) => (
                      <SelectItem key={tenant.id} value={tenant.id}>
                        <div className="flex items-center gap-2">
                          <BusinessIcon className="h-4 w-4" />
                          {tenant.name} ({tenant.country_code})
                        </div>
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="none" disabled>
                      No available institutions
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any relevant notes about this assignment"
                rows={3}
              />
            </div>
          </div>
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
