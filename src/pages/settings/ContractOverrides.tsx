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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Contract Overrides</h1>
        <p className="text-muted-foreground">
          Configure custom feature overrides for specific tenants
        </p>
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
            <CardContent className="space-y-4">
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

              <div className="flex items-center space-x-2">
                <Switch
                  id="isEnabled"
                  checked={formData.isEnabled}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, isEnabled: checked })
                  }
                />
                <Label htmlFor="isEnabled">Enabled</Label>
              </div>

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
                <AddIcon className="mr-2 h-4 w-4" />
                Create Override
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Active Overrides</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {overrides?.map((override) => (
                  <div
                    key={override.id}
                    className="p-4 border rounded-lg space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{override.feature_key}</span>
                      <Switch checked={override.is_enabled || false} disabled />
                    </div>
                    {override.override_value && (
                      <div className="text-sm text-muted-foreground">
                        Value: {override.override_value}
                      </div>
                    )}
                    {override.reason && (
                      <div className="text-sm text-muted-foreground">
                        Reason: {override.reason}
                      </div>
                    )}
                  </div>
                ))}
                {overrides?.length === 0 && (
                  <p className="text-muted-foreground text-center py-8">
                    No overrides configured
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
