/**
 * Bulk Tenant Operations
 * Platform Admin - Mass email, plan upgrades, feature rollouts
 */

import { useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
import CircularProgress from "@mui/material/CircularProgress";
import SelectAllIcon from "@mui/icons-material/SelectAll";
import PeopleIcon from "@mui/icons-material/People";
import { useMutation } from "@tanstack/react-query";
import { useBulkTenants } from "@/hooks/usePlatform";
import {
  bulkEmailTenants,
  bulkUpgradeTenantPlan,
  bulkRolloutFeature,
} from "@/lib/api/platform";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { BulkOperationsTabs } from "./BulkOperationsTabs";

import { ErrorState } from "@/components/shared/ErrorState";

import Box from "@mui/material/Box";
export default function BulkTenantOperations() {
  const { toast } = useToast();
  const [selectedTenants, setSelectedTenants] = useState<string[]>([]);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [targetPlan, setTargetPlan] = useState("");
  const [selectedFeature, setSelectedFeature] = useState("");
  const [filterLevel, setFilterLevel] = useState<string>("all");
  const [filterPlan, setFilterPlan] = useState<string>("all");

  // Use existing hook instead of inline queries
  const { data: tenants, isLoading, error, } = useBulkTenants();

  // Bulk email mutation — enqueues a real send-bulk-email job per tenant
  const sendEmailMutation = useMutation({
    mutationFn: () => bulkEmailTenants(selectedTenants, emailSubject, emailBody),
    onSuccess: (data) => {
      toast({
        title:
          data.recipients > 0
            ? `Queued email to ${data.recipients} admin(s) across ${data.queued} tenant(s)`
            : "No tenant admins found for the selected tenants",
      });
      setEmailSubject("");
      setEmailBody("");
    },
    onError: () => {
      toast({ title: "Failed to send bulk email", variant: "destructive" });
    },
  });

  // Bulk plan upgrade mutation — updates subscription tier server-side
  const upgradePlanMutation = useMutation({
    mutationFn: () => bulkUpgradeTenantPlan(selectedTenants, targetPlan),
    onSuccess: (data) => {
      toast({ title: `Upgraded ${data.upgraded} tenant(s) to ${targetPlan}` });
      setTargetPlan("");
    },
    onError: () => {
      toast({ title: "Failed to upgrade plan", variant: "destructive" });
    },
  });

  // Feature rollout mutation — merges the flag into each tenant's features JSON
  const rolloutFeatureMutation = useMutation({
    mutationFn: () => bulkRolloutFeature(selectedTenants, selectedFeature, true),
    onSuccess: (data) => {
      toast({ title: `Feature enabled for ${data.affected} tenant(s)` });
      setSelectedFeature("");
    },
    onError: () => {
      toast({ title: "Failed to roll out feature", variant: "destructive" });
    },
  });

  // Filter tenants
  const filteredTenants = tenants?.filter(t => {
    if (filterLevel !== "all" && t.level !== filterLevel) return false;
    if (filterPlan !== "all" && t.plan !== filterPlan) return false;
    return true;
  }) || [];

  const handleSelectAll = () => {
    if (selectedTenants.length === filteredTenants.length) {
      setSelectedTenants([]);
    } else {
      setSelectedTenants(filteredTenants.map(t => t.id));
    }
  };

  const toggleTenant = (id: string) => {
    if (selectedTenants.includes(id)) {
      setSelectedTenants(selectedTenants.filter(t => t !== id));
    } else {
      setSelectedTenants([...selectedTenants, id]);
    }
  };

  const handleLevelFilterChange = (value: string) => {
    setFilterLevel(value);
    setSelectedTenants([]);
  };

  const handlePlanFilterChange = (value: string) => {
    setFilterPlan(value);
    setSelectedTenants([]);
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
      </DashboardLayout>
    );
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
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Bulk Operations</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Perform mass operations on multiple tenants
          </Box>
        </div>

        {/* Selection Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Tenants</CardTitle>
              <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{tenants?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Filtered</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{filteredTenants.length}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Selected</CardTitle>
              <SelectAllIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>{selectedTenants.length}</Box>
            </CardContent>
          </Card>
        </Box>

        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
          {/* Tenant Selection */}
          <Card sx={{ gridColumn: { md: 'span 1' } }}>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle>Select Tenants</CardTitle>
                <Button variant="outline" size="sm" onClick={handleSelectAll}>
                  <SelectAllIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                  {selectedTenants.length === filteredTenants.length ? "Deselect" : "Select All"}
                </Button>
              </Box>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {/* Filters */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Filter by Level</Label>
                <Select value={filterLevel} onValueChange={handleLevelFilterChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Levels</SelectItem>
                    <SelectItem value="primary">Primary</SelectItem>
                    <SelectItem value="secondary">Secondary</SelectItem>
                    <SelectItem value="tertiary">Tertiary</SelectItem>
                    <SelectItem value="tvet">TVET</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Filter by Plan</Label>
                <Select value={filterPlan} onValueChange={handlePlanFilterChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Plans</SelectItem>
                    <SelectItem value="starter">Starter</SelectItem>
                    <SelectItem value="basic">Basic</SelectItem>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="enterprise">Enterprise</SelectItem>
                  </SelectContent>
                </Select>
              </Box>

              {/* Tenant List */}
              <Box sx={{ maxHeight: '400px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1 }}>
                {filteredTenants.map((tenant) => (
                  <div
                    key={tenant.id}
                    className={`flex items-center gap-2 p-2 rounded border cursor-pointer ${
                      selectedTenants.includes(tenant.id) ? "bg-primary/10 border-primary" : ""
                    }`}
                    onClick={() => toggleTenant(tenant.id)} role="button" tabIndex={0} onKeyDown={onActivate(() => { toggleTenant(tenant.id) })}>
                    <Checkbox checked={selectedTenants.includes(tenant.id)} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tenant.name}</Box>
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        <Badge variant="outline" sx={{ fontSize: '0.75rem', textTransform: 'capitalize' }}>{tenant.level}</Badge>
                        <Badge variant="secondary" sx={{ fontSize: '0.75rem', textTransform: 'capitalize' }}>{tenant.plan}</Badge>
                      </Box>
                    </Box>
                  </div>
                ))}
              </Box>
            </CardContent>
          </Card>

          {/* Operations */}
          <Card sx={{ gridColumn: { md: 'span 2' } }}>
            <CardHeader>
              <CardTitle>Operations</CardTitle>
              <CardDescription>
                {selectedTenants.length} tenant(s) selected
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BulkOperationsTabs
                selectedCount={selectedTenants.length}
                emailSubject={emailSubject}
                emailBody={emailBody}
                targetPlan={targetPlan}
                selectedFeature={selectedFeature}
                onEmailSubjectChange={setEmailSubject}
                onEmailBodyChange={setEmailBody}
                onTargetPlanChange={setTargetPlan}
                onSelectedFeatureChange={setSelectedFeature}
                onSendEmail={() => sendEmailMutation.mutate()}
                onUpgradePlan={() => upgradePlanMutation.mutate()}
                onRolloutFeature={() => rolloutFeatureMutation.mutate()}
                isSendingEmail={sendEmailMutation.isPending}
                isUpgrading={upgradePlanMutation.isPending}
                isRollingOut={rolloutFeatureMutation.isPending}
              />
            </CardContent>
          </Card>
        </Box>
      </Box>
    </DashboardLayout>
  );
}
