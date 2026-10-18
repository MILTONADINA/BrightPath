import { useState, useEffect } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { useValidationRules, useUpdateValidationRules } from '@/hooks/useValidation';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { Box } from '@mui/material';
import { ErrorState } from '@/components/shared/ErrorState';

export function ValidationSettings() {
  const { data: rules, isLoading, error, refetch } = useValidationRules();
  const updateRules = useUpdateValidationRules();
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState(rules || {});
  const rulesLoaded = rules !== undefined;

  // useValidationRules() returns undefined on first render (async query), and a
  // useState initializer only runs once — without this sync formData stays at
  // the hardcoded defaults, so an unedited Save would clobber the tenant's
  // persisted policy. `rules` only changes on load/refetch, so this does not
  // stomp mid-edit changes.
  useEffect(() => {
    if (rules) setFormData(rules);
  }, [rules]);

  const handleSave = async () => {
    if (!rulesLoaded) {
      toast.error('Validation rules must load successfully before they can be saved');
      return;
    }
    setIsSaving(true);
    try {
      await updateRules({ ...rules, ...formData });
      await queryClient.invalidateQueries({ queryKey: ['validation-rules'] });
      toast.success('Validation settings updated successfully');
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to update validation settings';
      toast.error(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: 4 }}>
        <CircularProgress size={24} />
      </Box>
    );
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Validation rules unavailable"
        retry={() => {
          void refetch();
        }}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <CardTitle>Password Requirements</CardTitle>
          <CardDescription>
            Customize password validation rules for your organization
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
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
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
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
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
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
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ID Formats</CardTitle>
          <CardDescription>Configure ID number formats and constraints</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
            </Box>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Email Domain Validation</CardTitle>
          <CardDescription>Restrict staff email addresses to specific domains</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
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
          </Box>
          {formData.email_domain_validation?.enabled && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Allowed Domains (comma-separated)</Label>
              <Input
                value={formData.email_domain_validation?.domains?.join(', ') || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    email_domain_validation: {
                      enabled: formData.email_domain_validation?.enabled ?? false,
                      domains: e.target.value.split(',').map((d) => d.trim()),
                      label: formData.email_domain_validation?.label || 'Email Domain',
                    },
                  })
                }
                placeholder="e.g., .edu, @school.org"
              />
            </Box>
          )}
        </CardContent>
      </Card>

      <Button onClick={() => { void handleSave(); }} disabled={isSaving || !rulesLoaded}>
        {isSaving ? (
          <>
            <CircularProgress size={16} sx={{ mr: 1 }} />
            Saving...
          </>
        ) : (
          'Save Settings'
        )}
      </Button>
    </Box>
  );
}
