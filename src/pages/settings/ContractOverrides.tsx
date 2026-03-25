import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/useToast";
import Box from "@mui/material/Box";
import {
  useTenantsList,
  useContractOverridesByTenant,
  useCreateContractOverride,
} from "@/hooks/useContractOverrides";

export default function ContractOverrides() {
  const { toast } = useToast();
  const [selectedTenant, setSelectedTenant] = useState("");
  const [formData, setFormData] = useState({
    featureKey: "",
    isEnabled: true,
    overrideValue: "",
    reason: "",
    expiresAt: "",
  });

  // Use hooks instead of direct Supabase calls
  const { data: tenants } = useTenantsList();
  const { data: overrides } = useContractOverridesByTenant(selectedTenant);
  const createOverrideMutation = useCreateContractOverride();

  const handleCreateOverride = () => {
    if (!selectedTenant) {
      toast({
        title: "Please select a tenant",
        variant: "destructive",
      });
      return;
    }

    if (!formData.featureKey?.trim()) {
      toast({
        title: "Feature key is required",
        variant: "destructive",
      });
      return;
    }

    const overrideValue = formData.overrideValue?.trim()
      ? parseInt(formData.overrideValue.trim(), 10)
      : null;

    if (formData.overrideValue?.trim() && (isNaN(overrideValue!) || overrideValue! < 0)) {
      toast({
        title: "Override value must be a positive number",
        variant: "destructive",
      });
      return;
    }

    createOverrideMutation.mutate({
      tenant_id: selectedTenant,
      feature_key: formData.featureKey.trim(),
      is_enabled: formData.isEnabled,
      override_value: overrideValue,
      reason: formData.reason?.trim() || null,
      expires_at: formData.expiresAt || null,
    });

    // Reset form on success
    setFormData({
      featureKey: "",
      isEnabled: true,
      overrideValue: "",
      reason: "",
      expiresAt: "",
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Contract Overrides</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Configure custom feature overrides for specific tenants
        </Box>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Select Tenant</CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={selectedTenant} onValueChange={setSelectedTenant}>
            <SelectTrigger>
              <SelectValue placeholder="Select a tenant" />
            </SelectTrigger>
            <SelectContent>
              {tenants?.map((tenant) => (
                <SelectItem key={tenant.id} value={tenant.id}>
                  {tenant.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {selectedTenant && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Create Override</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div>
                <Label htmlFor="featureKey">Feature Key</Label>
                <Input
                  id="featureKey"
                  value={formData.featureKey}
                  onChange={(e) =>
                    setFormData({ ...formData, featureKey: e.target.value })
                  }
                  placeholder="e.g., max_students"
                />
              </div>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Switch
                  id="isEnabled"
                  checked={formData.isEnabled}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, isEnabled: checked })
                  }
                />
                <Label htmlFor="isEnabled">Enabled</Label>
              </Box>

              <div>
                <Label htmlFor="overrideValue">Override Value (Optional)</Label>
                <Input
                  id="overrideValue"
                  type="number"
                  value={formData.overrideValue}
                  onChange={(e) =>
                    setFormData({ ...formData, overrideValue: e.target.value })
                  }
                  placeholder="e.g., 1000"
                />
              </div>

              <div>
                <Label htmlFor="reason">Reason</Label>
                <Textarea
                  id="reason"
                  value={formData.reason}
                  onChange={(e) =>
                    setFormData({ ...formData, reason: e.target.value })
                  }
                  placeholder="Explain why this override is needed"
                />
              </div>

              <div>
                <Label htmlFor="expiresAt">Expires At (Optional)</Label>
                <Input
                  id="expiresAt"
                  type="date"
                  value={formData.expiresAt}
                  onChange={(e) =>
                    setFormData({ ...formData, expiresAt: e.target.value })
                  }
                />
              </div>

              <Button
                onClick={handleCreateOverride}
                disabled={createOverrideMutation.isPending || !formData.featureKey}
              >
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Create Override
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Active Overrides</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {overrides?.map((override) => (
                  <Box
                    key={override.id} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Box component="span" sx={{ fontWeight: 500 }}>{override.feature_key}</Box>
                      <Switch checked={override.is_enabled || false} disabled />
                    </Box>
                    {override.override_value && (
                      <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        Value: {override.override_value}
                      </Box>
                    )}
                    {override.reason && (
                      <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        Reason: {override.reason}
                      </Box>
                    )}
                  </Box>
                ))}
                {overrides?.length === 0 && (
                  <Box component="p" sx={{ color: 'text.secondary', textAlign: 'center', py: 4 }}>
                    No overrides configured
                  </Box>
                )}
              </Box>
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}
