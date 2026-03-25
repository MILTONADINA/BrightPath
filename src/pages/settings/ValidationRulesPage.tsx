/**
 * Validation Rules Page
 * View and configure validation rules for the system
 */

import SettingsIcon from "@mui/icons-material/Settings";
import { ErrorState } from "@/components/shared/ErrorState";
import SecurityIcon from "@mui/icons-material/Security";
import BadgeIcon from "@mui/icons-material/Badge";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useValidationRules } from "@/hooks/useValidation";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function ValidationRulesPage() {
  const { t } = useTranslation('pages');
  const { data: rules, isLoading, error: rulesError } = useValidationRules();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const ruleCount = Object.keys(rules || {}).filter(k => (rules as Record<string, unknown>)?.[k]).length;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Validation Rules" description="System validation settings" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Rules</CardTitle>
            <SettingsIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{ruleCount}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Password</CardTitle>
            <SecurityIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'green.600' }}>{rules?.password_rules ? "Configured" : "Default"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>ID Formats</CardTitle>
            <BadgeIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'purple.600' }}>{rules?.student_id_format ? "Custom" : "Default"}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Validation Rules</CardTitle><CardDescription>Current settings</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {rules?.student_id_format && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>{rules.student_id_format.label}</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{rules.student_id_format.type} ({rules.student_id_format.length} chars)</Box>
            </Box>
          )}
          {rules?.employee_number_format && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>{rules.employee_number_format.label}</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{rules.employee_number_format.min_length}-{rules.employee_number_format.max_length} chars</Box>
            </Box>
          )}
          {rules?.admission_number_format && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>{rules.admission_number_format.label}</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{rules.admission_number_format.min_length}-{rules.admission_number_format.max_length} chars</Box>
            </Box>
          )}
          {rules?.password_rules && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>{rules.password_rules.label}</Box>
              <Box sx={{ display: 'flex', gap: 0.5 }}>
                <Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>Min {rules.password_rules.min_length}</Badge>
                {rules.password_rules.require_uppercase && <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Uppercase</Badge>}
                {rules.password_rules.require_number && <Badge sx={{ bgcolor: 'secondary.main', color: 'secondary.main' }}>Number</Badge>}
                {rules.password_rules.require_symbol && <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Symbol</Badge>}
              </Box>
            </Box>
          )}
          {rules?.phone_format && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>{rules.phone_format.label}</Box>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>{rules.phone_format.format}</Box>
            </Box>
          )}
          {rules?.email_domain_validation?.enabled && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>{rules.email_domain_validation.label}</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{rules.email_domain_validation.domains.join(", ")}</Box>
            </Box>
          )}
          {ruleCount === 0 && (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <SettingsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No custom validation rules configured</p>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
