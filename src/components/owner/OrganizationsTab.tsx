import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { OrganizationWithDetails } from "@/types/database";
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
import { Plus, Building2, Edit, School } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getConfig } from "@/lib/config";

export function OrganizationsTab() {
  const { toast } = useToast();
  const config = getConfig();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgEmail, setNewOrgEmail] = useState("");
  const [newOrgPhone, setNewOrgPhone] = useState("");
  const [newOrgCurrency, setNewOrgCurrency] = useState("KES");

  const { data: organizations, isLoading, refetch } = useQuery({
    queryKey: ["owner-organizations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("organizations")
        .select(`
          *,
          tenants:tenants(count)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
  });

  const handleCreateOrg = async () => {
    try {
      const { error } = await supabase.from("organizations").insert({
        name: newOrgName,
        billing_contact_email: newOrgEmail,
        billing_contact_phone: newOrgPhone,
        currency: newOrgCurrency,
      });

      if (error) throw error;

      toast({
        title: "Organization created",
        description: "New organization has been added successfully",
      });

      setIsCreateOpen(false);
      setNewOrgName("");
      setNewOrgEmail("");
      setNewOrgPhone("");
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
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Organizations</CardTitle>
            <CardDescription>Manage customer organizations and their schools</CardDescription>
          </div>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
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

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="org-name">Organization Name</Label>
                  <Input
                    id="org-name"
                    placeholder="Green Valley School Group"
                    value={newOrgName}
                    onChange={(e) => setNewOrgName(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-email">Billing Contact Email</Label>
                  <Input
                    id="org-email"
                    type="email"
                    placeholder="billing@organization.com"
                    value={newOrgEmail}
                    onChange={(e) => setNewOrgEmail(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-phone">Billing Contact Phone</Label>
                  <Input
                    id="org-phone"
                    type="tel"
                    placeholder={config.locale.phonePlaceholder}
                    value={newOrgPhone}
                    onChange={(e) => setNewOrgPhone(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-currency">Currency</Label>
                  <Input
                    id="org-currency"
                    placeholder="KES"
                    value={newOrgCurrency}
                    onChange={(e) => setNewOrgCurrency(e.target.value)}
                  />
                </div>

                <Button onClick={handleCreateOrg} className="w-full">
                  Create Organization
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>

      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Organization</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Currency</TableHead>
              <TableHead>Schools</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {organizations?.map((org: any) => (
              <TableRow key={org.id}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{org.name}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="text-sm">
                    <div>{org.billing_contact_email}</div>
                    <div className="text-muted-foreground">{org.billing_contact_phone}</div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{org.currency}</Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <School className="h-4 w-4 text-muted-foreground" />
                    <span>{org.tenants?.length || org.tenants?.[0]?.count || 0}</span>
                  </div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {new Date(org.created_at).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="sm" aria-label={`Edit organization ${org.name}`}>
                    <Edit className="h-4 w-4" aria-hidden="true" />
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
