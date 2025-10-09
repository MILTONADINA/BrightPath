/**
 * Policy Templates Management
 * Network owners can create and distribute templates to institutions
 */

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, FileText, Send } from "lucide-react";
import { useOrganizations, useOrganizationTenants } from "@/hooks/useNetworkAnalytics";

type TemplateType = "grading_scale" | "attendance_rules" | "fee_structure";

export default function OwnerPolicies() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: organizations } = useOrganizations();
  const selectedOrgId = organizations?.[0]?.organization_id;

  const [createOpen, setCreateOpen] = useState(false);
  const [distributeOpen, setDistributeOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");

  const [formData, setFormData] = useState({
    template_type: "grading_scale" as TemplateType,
    name: "",
    description: "",
    template_data: "{}",
  });

  const { data: tenants } = useOrganizationTenants(selectedOrgId);

  // Fetch policy templates
  const { data: templates, isLoading } = useQuery({
    queryKey: ["policy-templates", selectedOrgId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("policy_templates" as any)
        .select("*")
        .eq("organization_id", selectedOrgId!)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as any[];
    },
    enabled: !!selectedOrgId,
  });

  // Create template mutation
  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { error } = await supabase.from("policy_templates" as any).insert({
        organization_id: selectedOrgId!,
        template_type: data.template_type,
        name: data.name,
        description: data.description,
        template_data: JSON.parse(data.template_data),
        created_by: user!.id,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["policy-templates"] });
      toast({ title: "Template created successfully" });
      setCreateOpen(false);
      setFormData({
        template_type: "grading_scale",
        name: "",
        description: "",
        template_data: "{}",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to create template",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Distribute template mutation
  const distributeMutation = useMutation({
    mutationFn: async ({
      templateId,
      tenantIds,
    }: {
      templateId: string;
      tenantIds: string[];
    }) => {
      const distributions = tenantIds.map((tenantId) => ({
        template_id: templateId,
        tenant_id: tenantId,
        distributed_by: user!.id,
      }));

      const { error } = await supabase
        .from("policy_template_distributions" as any)
        .insert(distributions);

      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Template distributed to selected institutions" });
      setDistributeOpen(false);
      setSelectedTemplate("");
    },
    onError: (error: any) => {
      toast({
        title: "Failed to distribute template",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleCreate = () => {
    try {
      JSON.parse(formData.template_data);
      createMutation.mutate(formData);
    } catch (e) {
      toast({
        title: "Invalid JSON",
        description: "Template data must be valid JSON",
        variant: "destructive",
      });
    }
  };

  const handleDistribute = (tenantIds: string[]) => {
    if (!selectedTemplate || tenantIds.length === 0) {
      toast({
        title: "Selection Required",
        description: "Please select a template and at least one institution",
        variant: "destructive",
      });
      return;
    }
    distributeMutation.mutate({ templateId: selectedTemplate, tenantIds });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Policy Templates</h1>
          <p className="text-muted-foreground">
            Create and distribute policies to your institutions
          </p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create Template
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create Policy Template</DialogTitle>
              <DialogDescription>
                Define a reusable policy that can be distributed to multiple schools
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="type">Template Type</Label>
                <Select
                  value={formData.template_type}
                  onValueChange={(value: TemplateType) =>
                    setFormData({ ...formData, template_type: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="grading_scale">Grading Scale</SelectItem>
                    <SelectItem value="attendance_rules">Attendance Rules</SelectItem>
                    <SelectItem value="fee_structure">Fee Structure</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="name">Template Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Standard Grading Scale"
                />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Describe this policy template..."
                  rows={3}
                />
              </div>
              <div>
                <Label htmlFor="data">Template Data (JSON)</Label>
                <Textarea
                  id="data"
                  value={formData.template_data}
                  onChange={(e) =>
                    setFormData({ ...formData, template_data: e.target.value })
                  }
                  placeholder='{"rules": [], "settings": {}}'
                  rows={8}
                  className="font-mono text-sm"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreate}
                disabled={createMutation.isPending}
              >
                {createMutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create Template
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {templates && templates.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {templates.map((template) => (
            <Card key={template.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <FileText className="h-8 w-8 text-primary" />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedTemplate(template.id);
                      setDistributeOpen(true);
                    }}
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
                <CardTitle>{template.name}</CardTitle>
                <CardDescription>
                  {template.template_type.replace("_", " ")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {template.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground mb-4">No policy templates yet</p>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Your First Template
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Distribute Dialog */}
      <Dialog open={distributeOpen} onOpenChange={setDistributeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Distribute Template</DialogTitle>
            <DialogDescription>
              Select institutions to receive this policy template
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm mb-4">
              Selected institutions will receive a copy of this template that they can apply.
            </p>
            {tenants && tenants.length > 0 && (
              <div className="space-y-2">
                {tenants.map((tenant) => (
                  <label
                    key={tenant.id}
                    className="flex items-center space-x-2 p-2 rounded hover:bg-muted cursor-pointer"
                  >
                    <input type="checkbox" value={tenant.id} />
                    <span>{tenant.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDistributeOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const checkedBoxes = document.querySelectorAll(
                  'input[type="checkbox"]:checked'
                ) as NodeListOf<HTMLInputElement>;
                const tenantIds = Array.from(checkedBoxes).map((cb) => cb.value);
                handleDistribute(tenantIds);
              }}
              disabled={distributeMutation.isPending}
            >
              {distributeMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Distribute
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
