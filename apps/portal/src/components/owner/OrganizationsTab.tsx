import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BusinessIcon from "@mui/icons-material/Business";
import EditIcon from "@mui/icons-material/Edit";
import SchoolIcon from "@mui/icons-material/School";
import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { Box } from "@mui/material";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { getConfig } from "@/lib/config";

interface CustomerOrganization {
  id: string;
  name: string;
  billing_contact_email: string | null;
  billing_contact_phone: string | null;
  currency: string;
  is_active: boolean;
  created_at: string;
}

export function OrganizationsTab() {
  const { toast } = useToast();
  const config = getConfig();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgEmail, setNewOrgEmail] = useState("");
  const [newOrgPhone, setNewOrgPhone] = useState("");
  const [newOrgCurrency, setNewOrgCurrency] = useState("KES");

  const { data: organizations, isLoading, refetch } = useQuery<CustomerOrganization[]>({
    queryKey: ["owner-customer-organizations"],
    queryFn: async () => {
      // Read the SAME table the create writes to (owner_customer_organizations),
      // or freshly created orgs never appear in this list.
      const response = await backendApi.get("/owner/customer-organizations");
      return response.data;
    },
  });

  const handleCreateOrg = async () => {
    const name = newOrgName.trim();
    if (!name) {
      toast({
        title: "Organization name required",
        description: "Please enter an organization name",
        variant: "destructive",
      });
      return;
    }

    try {
      // Build body conditionally: class-validator's @IsOptional() only skips
      // undefined/null, so sending "" to the @IsEmail() / @MaxLength(3) fields
      // would 400. Omit blank optional fields and clamp currency to 3 chars.
      const body: Record<string, unknown> = { name };
      if (newOrgEmail.trim()) body.billing_contact_email = newOrgEmail.trim();
      if (newOrgPhone.trim()) body.billing_contact_phone = newOrgPhone.trim();
      if (newOrgCurrency.trim()) {
        body.currency = newOrgCurrency.trim().toUpperCase().slice(0, 3);
      }

      await backendApi.post("/organizations", body);

      toast({
        title: "Organization created",
        description: "New organization has been added successfully",
      });

      setIsCreateOpen(false);
      setNewOrgName("");
      setNewOrgEmail("");
      setNewOrgPhone("");
      setNewOrgCurrency("KES");
      refetch();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create organization",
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
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Create Organization
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Organization</DialogTitle>
                <DialogDescription>
                  Add a new customer organization to the platform
                </DialogDescription>
              </DialogHeader>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="org-name">Organization Name</Label>
                  <Input
                    id="org-name"
                    placeholder="Green Valley School Group"
                    value={newOrgName}
                    onChange={(e) => setNewOrgName(e.target.value)}
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="org-email">Billing Contact Email</Label>
                  <Input
                    id="org-email"
                    type="email"
                    placeholder="billing@organization.com"
                    value={newOrgEmail}
                    onChange={(e) => setNewOrgEmail(e.target.value)}
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="org-phone">Billing Contact Phone</Label>
                  <Input
                    id="org-phone"
                    type="tel"
                    placeholder={config.locale.phonePlaceholder}
                    value={newOrgPhone}
                    onChange={(e) => setNewOrgPhone(e.target.value)}
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="org-currency">Currency</Label>
                  <Input
                    id="org-currency"
                    placeholder="KES"
                    maxLength={3}
                    value={newOrgCurrency}
                    onChange={(e) =>
                      setNewOrgCurrency(e.target.value.toUpperCase().slice(0, 3))
                    }
                  />
                </Box>

                <Button onClick={handleCreateOrg} sx={{ width: '100%' }}>
                  Create Organization
                </Button>
              </Box>
            </DialogContent>
          </Dialog>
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
                  <Button variant="ghost" size="sm" aria-label={`Edit organization ${org.name}`}>
                    <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
