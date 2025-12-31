import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BusinessIcon from "@mui/icons-material/Business";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";

export default function NetworkInstitutions() {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    type: "",
    countryCode: "",
  });
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: institutions } = useQuery({
    queryKey: ["owner-institutions"],
    queryFn: async () => {
      const { data: orgs } = await supabase
        .from("org_users")
        .select("organization_id")
        .eq("user_id", (await supabase.auth.getUser()).data.user?.id);

      if (!orgs?.[0]) return [];

      const { data } = await supabase
        .from("tenants")
        .select("*, schools(*)")
        .eq("organization_id", orgs[0].organization_id);

      return data || [];
    },
  });

  const createInstitution = useMutation({
    mutationFn: async (data: typeof formData) => {
      // Simplified: Just create school for demo purposes
      // In production, this would properly handle tenant/organization linking
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        throw new Error("Authentication required");
      }

      const { data: userTenantData, error: profileError } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (profileError || !userTenantData) {
        throw new Error("User profile not found");
      }

      if (!userTenantData.tenant_id) {
        throw new Error("Tenant information missing");
      }

      const { error: schoolError } = await supabase.from("schools").insert({
        tenant_id: userTenantData.tenant_id,
        name: data.name.trim(),
        type: data.type,
      });

      if (schoolError) {
        // Provide user-friendly error messages
        if (schoolError.code === "23505") {
          throw new Error("An institution with this name already exists");
        }
        throw schoolError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["owner-institutions"] });
      toast({ title: "Institution created successfully" });
      setOpen(false);
      setFormData({ name: "", type: "", countryCode: "" });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create institution",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Button
            variant="ghost"
            onClick={() => navigate(-1)}
            className="mb-4"
          >
            <ArrowBackIcon className="mr-2 h-4 w-4" />
            Back
          </Button>
          <h1 className="text-3xl font-bold">Institutions</h1>
          <p className="text-muted-foreground">Manage your network institutions</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <AddIcon className="mr-2 h-4 w-4" />
              Add Institution
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Institution</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="name">Institution Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="type">Type</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData({ ...formData, type: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="primary">Primary School</SelectItem>
                    <SelectItem value="secondary">Secondary School</SelectItem>
                    <SelectItem value="university">University</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="country">Country Code</Label>
                <Input
                  id="country"
                  placeholder="KE"
                  value={formData.countryCode}
                  onChange={(e) => setFormData({ ...formData, countryCode: e.target.value })}
                />
              </div>
              <Button
                onClick={() => createInstitution.mutate(formData)}
                disabled={createInstitution.isPending}
              >
                Create Institution
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {institutions?.map((institution) => (
          <Card key={institution.id}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BusinessIcon className="h-5 w-5" />
                {institution.name}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Type:</span>{" "}
                  <span className="font-medium">{institution.institution_level}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Country:</span>{" "}
                  <span className="font-medium">{institution.country_code}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Schools:</span>{" "}
                  <span className="font-medium">{institution.schools?.length || 0}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
