/**
 * Bulk Operations Tabs
 * Mass email, plan upgrade, and feature rollout operation panels
 */

import CircularProgress from "@mui/material/CircularProgress";
import SendIcon from "@mui/icons-material/Send";
import UpgradeIcon from "@mui/icons-material/Upgrade";
import FlagIcon from "@mui/icons-material/Flag";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Box from "@mui/material/Box";

interface BulkOperationsTabsProps {
  selectedCount: number;
  emailSubject: string;
  emailBody: string;
  targetPlan: string;
  selectedFeature: string;
  onEmailSubjectChange: (v: string) => void;
  onEmailBodyChange: (v: string) => void;
  onTargetPlanChange: (v: string) => void;
  onSelectedFeatureChange: (v: string) => void;
  onSendEmail: () => void;
  onUpgradePlan: () => void;
  onRolloutFeature: () => void;
  isSendingEmail: boolean;
  isUpgrading: boolean;
  isRollingOut: boolean;
}

export function BulkOperationsTabs({
  selectedCount,
  emailSubject,
  emailBody,
  targetPlan,
  selectedFeature,
  onEmailSubjectChange,
  onEmailBodyChange,
  onTargetPlanChange,
  onSelectedFeatureChange,
  onSendEmail,
  onUpgradePlan,
  onRolloutFeature,
  isSendingEmail,
  isUpgrading,
  isRollingOut,
}: BulkOperationsTabsProps) {
  return (
    <Tabs defaultValue="email" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TabsList>
        <TabsTrigger value="email">
          <SendIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Mass Email
        </TabsTrigger>
        <TabsTrigger value="upgrade">
          <UpgradeIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Plan Upgrade
        </TabsTrigger>
        <TabsTrigger value="feature">
          <FlagIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Feature Rollout
        </TabsTrigger>
      </TabsList>

      {/* Mass Email */}
      <TabsContent value="email" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Subject</Label>
          <Input
            value={emailSubject}
            onChange={(e) => onEmailSubjectChange(e.target.value)}
            placeholder="Email subject"
          />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Body</Label>
          <Textarea
            value={emailBody}
            onChange={(e) => onEmailBodyChange(e.target.value)}
            placeholder="Email content..."
            rows={6}
          />
        </Box>
        <Alert>
          <AlertDescription>
            This will send an email to all admin users of the {selectedCount} selected tenant(s).
          </AlertDescription>
        </Alert>
        <Button
          onClick={onSendEmail}
          disabled={selectedCount === 0 || !emailSubject || !emailBody || isSendingEmail}
          sx={{ width: '100%' }}
        >
          {isSendingEmail ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />}
          Send to {selectedCount} Tenant(s)
        </Button>
      </TabsContent>

      {/* Plan Upgrade */}
      <TabsContent value="upgrade" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Target Plan</Label>
          <Select value={targetPlan} onValueChange={onTargetPlanChange}>
            <SelectTrigger>
              <SelectValue placeholder="Select plan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="basic">Basic</SelectItem>
              <SelectItem value="professional">Professional</SelectItem>
              <SelectItem value="enterprise">Enterprise</SelectItem>
            </SelectContent>
          </Select>
        </Box>
        <Alert>
          <AlertDescription>
            This will upgrade {selectedCount} tenant(s) to the {targetPlan || "selected"} plan.
            Billing will be updated accordingly.
          </AlertDescription>
        </Alert>
        <Button
          onClick={onUpgradePlan}
          disabled={selectedCount === 0 || !targetPlan || isUpgrading}
          sx={{ width: '100%' }}
        >
          {isUpgrading ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <UpgradeIcon sx={{ height: 16, width: 16, mr: 1 }} />}
          Upgrade {selectedCount} Tenant(s)
        </Button>
      </TabsContent>

      {/* Feature Rollout */}
      <TabsContent value="feature" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Feature to Enable</Label>
          <Select value={selectedFeature} onValueChange={onSelectedFeatureChange}>
            <SelectTrigger>
              <SelectValue placeholder="Select feature" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="advanced_analytics">Advanced Analytics</SelectItem>
              <SelectItem value="custom_reports">Custom Reports</SelectItem>
              <SelectItem value="api_access">API Access</SelectItem>
              <SelectItem value="sms_notifications">SMS Notifications</SelectItem>
              <SelectItem value="bulk_import">Bulk Import</SelectItem>
            </SelectContent>
          </Select>
        </Box>
        <Alert>
          <AlertDescription>
            This will enable the {selectedFeature?.replace(/_/g, " ") || "selected"} feature for {selectedCount} tenant(s).
          </AlertDescription>
        </Alert>
        <Button
          onClick={onRolloutFeature}
          disabled={selectedCount === 0 || !selectedFeature || isRollingOut}
          sx={{ width: '100%' }}
        >
          {isRollingOut ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <FlagIcon sx={{ height: 16, width: 16, mr: 1 }} />}
          Enable for {selectedCount} Tenant(s)
        </Button>
      </TabsContent>
    </Tabs>
  );
}
