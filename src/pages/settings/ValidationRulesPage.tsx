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

export default function ValidationRulesPage() {
  const { t } = useTranslation('pages');
  const { data: rules, isLoading, error: rulesError } = useValidationRules();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Validation Rules" description="System validation settings" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Rules</CardTitle>
            <SettingsIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{ruleCount}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Password</CardTitle>
            <SecurityIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-green-600">{rules?.password_rules ? "Configured" : "Default"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">ID Formats</CardTitle>
            <BadgeIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-purple-600">{rules?.student_id_format ? "Custom" : "Default"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Validation Rules</CardTitle><CardDescription>Current settings</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          {rules?.student_id_format && (
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">{rules.student_id_format.label}</span>
              <span className="font-medium">{rules.student_id_format.type} ({rules.student_id_format.length} chars)</span>
            </div>
          )}
          {rules?.employee_number_format && (
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">{rules.employee_number_format.label}</span>
              <span className="font-medium">{rules.employee_number_format.min_length}-{rules.employee_number_format.max_length} chars</span>
            </div>
          )}
          {rules?.admission_number_format && (
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">{rules.admission_number_format.label}</span>
              <span className="font-medium">{rules.admission_number_format.min_length}-{rules.admission_number_format.max_length} chars</span>
            </div>
          )}
          {rules?.password_rules && (
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">{rules.password_rules.label}</span>
              <div className="flex gap-1">
                <Badge className="bg-blue-100 text-blue-800">Min {rules.password_rules.min_length}</Badge>
                {rules.password_rules.require_uppercase && <Badge className="bg-green-100 text-green-800">Uppercase</Badge>}
                {rules.password_rules.require_number && <Badge className="bg-purple-100 text-purple-800">Number</Badge>}
                {rules.password_rules.require_symbol && <Badge className="bg-orange-100 text-orange-800">Symbol</Badge>}
              </div>
            </div>
          )}
          {rules?.phone_format && (
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">{rules.phone_format.label}</span>
              <span className="font-mono">{rules.phone_format.format}</span>
            </div>
          )}
          {rules?.email_domain_validation?.enabled && (
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">{rules.email_domain_validation.label}</span>
              <span className="font-medium">{rules.email_domain_validation.domains.join(", ")}</span>
            </div>
          )}
          {ruleCount === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <SettingsIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No custom validation rules configured</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
