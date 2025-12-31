import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useValidationRules, useUpdateValidationRules } from "@/hooks/useValidation";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

export function ValidationSettings() {
  const { data: rules, isLoading } = useValidationRules();
  const updateRules = useUpdateValidationRules();
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState(rules || {});

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateRules(formData);
      await queryClient.invalidateQueries({ queryKey: ["validation-rules"] });
      toast.success("Validation settings updated successfully");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to update validation settings";
      toast.error(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <CircularProgress className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Password Requirements</CardTitle>
          <CardDescription>Customize password validation rules for your organization</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Minimum Length</Label>
            <Input
              type="number"
              value={formData.password_rules?.min_length || 8}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  password_rules: {
                    min_length: parseInt(e.target.value),
                    require_uppercase: formData.password_rules?.require_uppercase ?? true,
                    require_number: formData.password_rules?.require_number ?? true,
                    require_symbol: formData.password_rules?.require_symbol ?? true,
                    label: formData.password_rules?.label || 'Password',
                  },
                })
              }
              min={6}
              max={32}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label>Require Uppercase Letter</Label>
            <Switch
              checked={formData.password_rules?.require_uppercase ?? true}
              onCheckedChange={(checked) =>
                setFormData({
                  ...formData,
                  password_rules: { 
                    min_length: formData.password_rules?.min_length || 8,
                    require_uppercase: checked,
                    require_number: formData.password_rules?.require_number ?? true,
                    require_symbol: formData.password_rules?.require_symbol ?? true,
                    label: formData.password_rules?.label || 'Password',
                  },
                })
              }
            />
          </div>
          <div className="flex items-center justify-between">
            <Label>Require Number</Label>
            <Switch
              checked={formData.password_rules?.require_number ?? true}
              onCheckedChange={(checked) =>
                setFormData({
                  ...formData,
                  password_rules: { 
                    min_length: formData.password_rules?.min_length || 8,
                    require_uppercase: formData.password_rules?.require_uppercase ?? true,
                    require_number: checked,
                    require_symbol: formData.password_rules?.require_symbol ?? true,
                    label: formData.password_rules?.label || 'Password',
                  },
                })
              }
            />
          </div>
          <div className="flex items-center justify-between">
            <Label>Require Special Character</Label>
            <Switch
              checked={formData.password_rules?.require_symbol ?? true}
              onCheckedChange={(checked) =>
                setFormData({
                  ...formData,
                  password_rules: { 
                    min_length: formData.password_rules?.min_length || 8,
                    require_uppercase: formData.password_rules?.require_uppercase ?? true,
                    require_number: formData.password_rules?.require_number ?? true,
                    require_symbol: checked,
                    label: formData.password_rules?.label || 'Password',
                  },
                })
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ID Formats</CardTitle>
          <CardDescription>Configure ID number formats and constraints</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Student ID Length (Digits)</Label>
            <Input
              type="number"
              value={formData.student_id_format?.length || 4}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  student_id_format: {
                    type: formData.student_id_format?.type || 'numeric',
                    length: parseInt(e.target.value),
                    label: formData.student_id_format?.label || 'Student ID',
                  },
                })
              }
              min={3}
              max={10}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Employee Number Min Length</Label>
              <Input
                type="number"
                value={formData.employee_number_format?.min_length || 4}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    employee_number_format: {
                      type: formData.employee_number_format?.type || 'numeric',
                      min_length: parseInt(e.target.value),
                      max_length: formData.employee_number_format?.max_length || 10,
                      label: formData.employee_number_format?.label || 'Employee Number',
                    },
                  })
                }
                min={3}
                max={20}
              />
            </div>
            <div className="space-y-2">
              <Label>Employee Number Max Length</Label>
              <Input
                type="number"
                value={formData.employee_number_format?.max_length || 10}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    employee_number_format: {
                      type: formData.employee_number_format?.type || 'numeric',
                      min_length: formData.employee_number_format?.min_length || 4,
                      max_length: parseInt(e.target.value),
                      label: formData.employee_number_format?.label || 'Employee Number',
                    },
                  })
                }
                min={3}
                max={20}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Email Domain Validation</CardTitle>
          <CardDescription>Restrict staff email addresses to specific domains</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label>Enable Domain Validation</Label>
            <Switch
              checked={formData.email_domain_validation?.enabled ?? false}
              onCheckedChange={(checked) =>
                setFormData({
                  ...formData,
                  email_domain_validation: {
                    enabled: checked,
                    domains: formData.email_domain_validation?.domains || [],
                    label: formData.email_domain_validation?.label || 'Email Domain',
                  },
                })
              }
            />
          </div>
          {formData.email_domain_validation?.enabled && (
            <div className="space-y-2">
              <Label>Allowed Domains (comma-separated)</Label>
              <Input
                value={formData.email_domain_validation?.domains?.join(", ") || ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    email_domain_validation: {
                      enabled: formData.email_domain_validation?.enabled ?? false,
                      domains: e.target.value.split(",").map((d) => d.trim()),
                      label: formData.email_domain_validation?.label || 'Email Domain',
                    },
                  })
                }
                placeholder="e.g., .edu, @school.org"
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={isSaving}>
        {isSaving ? (
          <>
            <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
            Saving...
          </>
        ) : (
          "Save Settings"
        )}
      </Button>
    </div>
  );
}
