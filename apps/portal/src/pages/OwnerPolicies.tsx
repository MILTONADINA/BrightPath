/**
 * Policy Templates Management
 * Network owners can create and distribute templates to institutions
 */

import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import SendIcon from "@mui/icons-material/Send";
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
import { useToast } from "@/hooks/useToast";
import { useOrganizations, useOrganizationTenants } from "@/hooks/useNetworkAnalytics";
import { useOwnerPolicies } from "@/hooks/useOwnerPolicies";
import Box from "@mui/material/Box";

type TemplateType = "grading_scale" | "attendance_rules" | "fee_structure";

export default function OwnerPolicies() {
  const { toast } = useToast();
  useAuth();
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

  // Use the hook instead of direct Supabase calls
  const {
    templates,
    isLoading,
    createTemplate,
    isCreating,
    distributeTemplate,
    isDistributing,
  } = useOwnerPolicies({ organizationId: selectedOrgId });

  const handleCreate = () => {
    try {
      JSON.parse(formData.template_data);
      createTemplate({
        organization_id: selectedOrgId!,
        template_type: formData.template_type,
        name: formData.name,
        description: formData.description,
        template_data: JSON.parse(formData.template_data),
      });
      setCreateOpen(false);
      setFormData({
        template_type: "grading_scale",
        name: "",
        description: "",
        template_data: "{}",
      });
    } catch {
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
    distributeTemplate({ templateId: selectedTemplate, tenantIds });
    setDistributeOpen(false);
    setSelectedTemplate("");
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }

  return (
    <Box sx={{ px: { sm: 2 }, py: { sm: 4 }, display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } ,  maxWidth: 'lg', mx: 'auto', px: 3, py: 5, display: 'flex', flexDirection: 'column', gap: 4 }}>
      <Box sx={{ flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: { sm: 2 } ,  display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Policy Templates</Box>
          <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>
            Create and distribute policies to your institutions
          </Box>
        </Box>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button sx={{ minHeight: { sm: '44px' }, width: { sm: 'auto' }, flexShrink: 0 }}>
              <AddIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
              Create Template
            </Button>
          </DialogTrigger>
          <DialogContent sx={{ maxWidth: { sm: '2xl' } }}>
            <DialogHeader>
              <DialogTitle sx={{ fontSize: { sm: '1.125rem' } }}>Create Policy Template</DialogTitle>
              <DialogDescription sx={{ fontSize: { sm: '1rem' } }}>
                Define a reusable policy that can be distributed to multiple schools
              </DialogDescription>
            </DialogHeader>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 }, py: { sm: 2 } ,  display: 'flex', flexDirection: 'column', gap: 3, py: 3 }}>
              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Label htmlFor="type" sx={{ fontSize: { sm: '0.875rem' } }}>Template Type</Label>
                <Select
                  value={formData.template_type}
                  onValueChange={(value: TemplateType) =>
                    setFormData({ ...formData, template_type: value })
                  }
                >
                  <SelectTrigger sx={{ minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="grading_scale" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>Grading Scale</SelectItem>
                    <SelectItem value="attendance_rules" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>Attendance Rules</SelectItem>
                    <SelectItem value="fee_structure" sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}>Fee Structure</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Label htmlFor="name" sx={{ fontSize: { sm: '0.875rem' } }}>Template Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Standard Grading Scale"
                  sx={{ minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }}
                />
              </Box>
              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Label htmlFor="description" sx={{ fontSize: { sm: '0.875rem' } }}>Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Describe this policy template..."
                  rows={3}
                  sx={{ fontSize: { sm: '1rem' } }}
                />
              </Box>
              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Label htmlFor="data" sx={{ fontSize: { sm: '0.875rem' } }}>Template Data (JSON)</Label>
                <Textarea
                  id="data"
                  value={formData.template_data}
                  onChange={(e) =>
                    setFormData({ ...formData, template_data: e.target.value })
                  }
                  placeholder='{"rules": [], "settings": {}}'
                  rows={8}
                  sx={{ fontFamily: 'monospace', fontSize: { sm: '0.875rem' } }}
                />
              </Box>
            </Box>
            <DialogFooter sx={{ gap: { sm: 1 } }}>
              <Button
                variant="outline"
                onClick={() => setCreateOpen(false)}
                sx={{ minHeight: { sm: '44px' }, flex: 1 }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreate}
                disabled={isCreating}
                sx={{ minHeight: { sm: '44px' }, flex: 1 }}
              >
                {isCreating && (
                  <CircularProgress sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 }, animation: 'spin 1s linear infinite' }} />
                )}
                Create Template
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>

      {templates && templates.length > 0 ? (
        <Box sx={{ gap: { sm: 2 }, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
          {templates.map((template) => (
            <Card key={template.id}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <DescriptionIcon sx={{ height: { sm: 32 }, width: { sm: 32 }, color: 'primary.main' }} />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedTemplate(template.id);
                      setDistributeOpen(true);
                    }}
                    sx={{ minHeight: { sm: '36px' }, minWidth: { sm: '36px' } }}
                  >
                    <SendIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                  </Button>
                </Box>
                <CardTitle sx={{ fontSize: { sm: '1.125rem' } }}>{template.name || template.policy_key}</CardTitle>
                <CardDescription sx={{ fontSize: { sm: '0.875rem' } }}>
                  {(template.template_type || template.policy_type || '').replace("_", " ")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                  {template.description}
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      ) : (
        <Card>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { sm: 6 } }}>
            <DescriptionIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
            <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mb: { sm: 2 } }}>No policy templates yet</Box>
            <Button
              onClick={() => setCreateOpen(true)}
              sx={{ minHeight: { sm: '44px' } }}
            >
              <AddIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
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
          <Box sx={{ py: 2 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', mb: 2 }}>
              Selected institutions will receive a copy of this template that they can apply.
            </Box>
            {tenants && tenants.length > 0 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {tenants.map((tenant) => (
                  <label
                    key={tenant.id}
                    sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1, p: 1, borderRadius: 1, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                  >
                    <input
                      type="checkbox"
                      value={tenant.id}
                      aria-label={`Select tenant ${tenant.name}`}
                    />
                    <span>{tenant.name}</span>
                  </label>
                ))}
              </Box>
            )}
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDistributeOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                // DOM query for checked state — needs React state refactor (SG-21 tracked)
                const checkedBoxes = document.querySelectorAll(
                  'input[type="checkbox"]:checked'
                ) as NodeListOf<HTMLInputElement>;
                const tenantIds = Array.from(checkedBoxes).map((cb) => cb.value);
                handleDistribute(tenantIds);
              }}
              disabled={isDistributing}
            >
              {isDistributing && (
                <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
              )}
              Distribute
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
