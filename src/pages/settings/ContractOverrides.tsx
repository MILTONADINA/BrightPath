import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

export default function ContractOverrides() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedTenant, setSelectedTenant] = useState("");
  const [formData, setFormData] = useState({
    featureKey: "",
    isEnabled: true,
    overrideValue: "",
    reason: "",
    expiresAt: "",
  });

  const { data: tenants } = useQuery({
    queryKey: ["all-tenants"],
    queryFn: async () => {
      const { data } = await supabase.from("tenants").select("id, name");
      return data || [];
    },
  });

  const { data: overrides } = useQuery({
    queryKey: ["contract-overrides", selectedTenant],
    queryFn: async () => {
      if (!selectedTenant) return [];
      const { data } = await supabase
        .from("contract_overrides")
        .select("id, tenant_id, feature_key, override_value, is_enabled, reason, created_by, expires_at, created_at, updated_at")
        .eq("tenant_id", selectedTenant);
      return data || [];
    },
    enabled: !!selectedTenant,
  });

  const createOverride = useMutation({
    mutationFn: async () => {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        throw new Error("Authentication required");
      }

      if (!selectedTenant) {
        throw new Error("Please select a tenant");
      }

      if (!formData.featureKey?.trim()) {
        throw new Error("Feature key is required");
      }

      const overrideValue = formData.overrideValue?.trim()
        ? parseInt(formData.overrideValue.trim(), 10)
        : null;

      if (formData.overrideValue?.trim() && (isNaN(overrideValue!) || overrideValue! < 0)) {
        throw new Error("Override value must be a positive number");
      }

      const { error, data } = await supabase.from("contract_overrides").insert({
        tenant_id: selectedTenant,
        feature_key: formData.featureKey.trim(),
        is_enabled: formData.isEnabled,
        override_value: overrideValue,
        reason: formData.reason?.trim() || null,
        expires_at: formData.expiresAt || null,
        created_by: user.id,
      }).select();

      if (error) {
        if (error.code === "23505") {
          throw new Error("An override for this feature already exists for this tenant");
        }
        throw error;
      }

      if (!data || data.length === 0) {
        throw new Error("Failed to create override - no data returned");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contract-overrides"] });
      toast({ title: "Override created successfully" });
      setFormData({
        featureKey: "",
        isEnabled: true,
        overrideValue: "",
        reason: "",
        expiresAt: "",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create override",
        description: error.message,
        variant: "destructive",
      });
    },
  });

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
                onClick={() => createOverride.mutate()}
                disabled={createOverride.isPending || !formData.featureKey}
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
