import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BusinessIcon from "@mui/icons-material/Business";
import EditIcon from "@mui/icons-material/Edit";
import SchoolIcon from "@mui/icons-material/School";
import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { Box } from "@mui/material";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/useToast";
import {
  OrganizationFormDialog,
  type OrganizationFormValues,
} from "./OrganizationFormDialog";

interface CustomerOrganization {
  id: string;
  name: string;
  billing_contact_email: string | null;
  billing_contact_phone: string | null;
  currency: string;
  is_active: boolean;
  created_at: string;
}

const EMPTY_VALUES: OrganizationFormValues = {
  name: "",
  billing_contact_email: "",
  billing_contact_phone: "",
  currency: "KES",
};

// Build the request body: class-validator's @IsOptional() only skips
// undefined/null, so blank optional fields are omitted (sending "" to
// @IsEmail()/@MaxLength(3) would 400). Currency is clamped to 3 chars.
function buildBody(values: OrganizationFormValues): Record<string, unknown> {
  const body: Record<string, unknown> = { name: values.name.trim() };
  if (values.billing_contact_email.trim()) {
    body.billing_contact_email = values.billing_contact_email.trim();
  }
  if (values.billing_contact_phone.trim()) {
    body.billing_contact_phone = values.billing_contact_phone.trim();
  }
  if (values.currency.trim()) {
    body.currency = values.currency.trim().toUpperCase().slice(0, 3);
  }
  return body;
}

export function OrganizationsTab() {
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<CustomerOrganization | null>(null);

  const { data: organizations, isLoading, refetch } = useQuery<CustomerOrganization[]>({
    queryKey: ["owner-customer-organizations"],
    queryFn: async () => {
      // Read the SAME table the create writes to (owner_customer_organizations),
      // or freshly created orgs never appear in this list.
      const response = await backendApi.get("/owner/customer-organizations");
      return response.data;
    },
  });

  const requireName = (values: OrganizationFormValues): boolean => {
    if (values.name.trim()) return true;
    toast({
      title: "Organization name required",
      description: "Please enter an organization name",
      variant: "destructive",
    });
    return false;
  };

  const handleCreateOrg = async (values: OrganizationFormValues) => {
    if (!requireName(values)) return;
    try {
      await backendApi.post("/organizations", buildBody(values));
      toast({
        title: "Organization created",
        description: "New organization has been added successfully",
      });
      setIsCreateOpen(false);
      await refetch();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create organization",
        variant: "destructive",
      });
    }
  };

  const handleUpdateOrg = async (values: OrganizationFormValues) => {
    if (!editingOrg || !requireName(values)) return;
    try {
      // PATCH the same backing table the list reads (owner_customer_organizations).
      await backendApi.patch(`/organizations/${editingOrg.id}`, buildBody(values));
      toast({
        title: "Organization updated",
        description: "Organization details have been saved",
      });
      setEditingOrg(null);
      await refetch();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update organization",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return <div>Loading organizations...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <CardTitle>Organizations</CardTitle>
            <CardDescription>Manage customer organizations and their schools</CardDescription>
          </Box>
          <OrganizationFormDialog
            open={isCreateOpen}
            onOpenChange={setIsCreateOpen}
            title="Create New Organization"
            description="Add a new customer organization to the platform"
            submitLabel="Create Organization"
            idPrefix="org"
            initialValues={EMPTY_VALUES}
            trigger={
              <Button>
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Create Organization
              </Button>
            }
            onSubmit={handleCreateOrg}
          />
        </Box>
      </CardHeader>

      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Organization</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Currency</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {organizations?.map((org) => (
              <TableRow key={org.id}>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="span" sx={{ fontWeight: 500 }}>{org.name}</Box>
                  </Box>
                </TableCell>
                <TableCell>
                  <Box sx={{ fontSize: '0.875rem' }}>
                    <Box>{org.billing_contact_email}</Box>
                    <Box sx={{ color: 'text.secondary' }}>{org.billing_contact_phone}</Box>
                  </Box>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{org.currency}</Badge>
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <SchoolIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <span>{org.is_active ? "Active" : "Inactive"}</span>
                  </Box>
                </TableCell>
                <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {new Date(org.created_at).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Edit organization ${org.name}`}
                    onClick={() => setEditingOrg(org)}
                  >
                    <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>

      {editingOrg && (
        <OrganizationFormDialog
          key={editingOrg.id}
          open
          onOpenChange={(open) => {
            if (!open) setEditingOrg(null);
          }}
          title="Edit Organization"
          description="Update this customer organization's details"
          submitLabel="Save Changes"
          idPrefix="edit-org"
          initialValues={{
            name: editingOrg.name,
            billing_contact_email: editingOrg.billing_contact_email ?? "",
            billing_contact_phone: editingOrg.billing_contact_phone ?? "",
            currency: editingOrg.currency,
          }}
          onSubmit={handleUpdateOrg}
        />
      )}
    </Card>
  );
}
