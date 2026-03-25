/**
 * Bulk Tenant Operations
 * Platform Admin - Mass email, plan upgrades, feature rollouts
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SendIcon from "@mui/icons-material/Send";
import UpgradeIcon from "@mui/icons-material/Upgrade";
import FlagIcon from "@mui/icons-material/Flag";
import SelectAllIcon from "@mui/icons-material/SelectAll";
import PeopleIcon from "@mui/icons-material/People";
import { useMutation } from "@tanstack/react-query";
import { useBulkTenants } from "@/hooks/usePlatform";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";
export default function BulkTenantOperations() {
  const { t } = useTranslation('pages');
  const { toast } = useToast();
  const [selectedTenants, setSelectedTenants] = useState<string[]>([]);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [targetPlan, setTargetPlan] = useState("");
  const [selectedFeature, setSelectedFeature] = useState("");
  const [filterLevel, setFilterLevel] = useState<string>("all");
  const [filterPlan, setFilterPlan] = useState<string>("all");

  // Use existing hook instead of inline queries
  const { data: tenants, isLoading, error: tenantsError } = useBulkTenants();

  // Bulk email mutation
  const sendEmailMutation = useMutation({
    mutationFn: async () => {
      // Simulate sending emails
      await new Promise(resolve => setTimeout(resolve, 2000));
      return { sent: selectedTenants.length };
    },
    onSuccess: (data) => {
      toast({ title: `Emails sent to ${data.sent} tenants` });
      setEmailSubject("");
      setEmailBody("");
    },
  });

  // Bulk plan upgrade mutation
  const upgradePlanMutation = useMutation({
    mutationFn: async () => {
      // Simulate plan upgrades
      await new Promise(resolve => setTimeout(resolve, 2000));
      return { upgraded: selectedTenants.length };
    },
    onSuccess: (data) => {
      toast({ title: `Upgraded ${data.upgraded} tenants to ${targetPlan}` });
      setTargetPlan("");
    },
  });

  // Feature rollout mutation
  const rolloutFeatureMutation = useMutation({
    mutationFn: async () => {
      // Simulate feature rollout
      await new Promise(resolve => setTimeout(resolve, 2000));
      return { affected: selectedTenants.length };
    },
    onSuccess: (data) => {
      toast({ title: `Feature enabled for ${data.affected} tenants` });
      setSelectedFeature("");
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

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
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
                <Select value={filterLevel} onValueChange={setFilterLevel}>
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
                <Select value={filterPlan} onValueChange={setFilterPlan}>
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
                    onClick={() => toggleTenant(tenant.id)}
                  >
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
                      onChange={(e) => setEmailSubject(e.target.value)}
                      placeholder="Email subject"
                    />
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Body</Label>
                    <Textarea
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      placeholder="Email content..."
                      rows={6}
                    />
                  </Box>
                  <Alert>
                    <AlertDescription>
                      This will send an email to all admin users of the {selectedTenants.length} selected tenant(s).
                    </AlertDescription>
                  </Alert>
                  <Button
                    onClick={() => sendEmailMutation.mutate()}
                    disabled={selectedTenants.length === 0 || !emailSubject || !emailBody || sendEmailMutation.isPending}
                    sx={{ width: '100%' }}
                  >
                    {sendEmailMutation.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />}
                    Send to {selectedTenants.length} Tenant(s)
                  </Button>
                </TabsContent>

                {/* Plan Upgrade */}
                <TabsContent value="upgrade" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Target Plan</Label>
                    <Select value={targetPlan} onValueChange={setTargetPlan}>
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
                      This will upgrade {selectedTenants.length} tenant(s) to the {targetPlan || "selected"} plan.
                      Billing will be updated accordingly.
                    </AlertDescription>
                  </Alert>
                  <Button
                    onClick={() => upgradePlanMutation.mutate()}
                    disabled={selectedTenants.length === 0 || !targetPlan || upgradePlanMutation.isPending}
                    sx={{ width: '100%' }}
                  >
                    {upgradePlanMutation.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <UpgradeIcon sx={{ height: 16, width: 16, mr: 1 }} />}
                    Upgrade {selectedTenants.length} Tenant(s)
                  </Button>
                </TabsContent>

                {/* Feature Rollout */}
                <TabsContent value="feature" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Feature to Enable</Label>
                    <Select value={selectedFeature} onValueChange={setSelectedFeature}>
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
                      This will enable the {selectedFeature?.replace(/_/g, " ") || "selected"} feature for {selectedTenants.length} tenant(s).
                    </AlertDescription>
                  </Alert>
                  <Button
                    onClick={() => rolloutFeatureMutation.mutate()}
                    disabled={selectedTenants.length === 0 || !selectedFeature || rolloutFeatureMutation.isPending}
                    sx={{ width: '100%' }}
                  >
                    {rolloutFeatureMutation.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <FlagIcon sx={{ height: 16, width: 16, mr: 1 }} />}
                    Enable for {selectedTenants.length} Tenant(s)
                  </Button>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </Box>
      </Box>
    </DashboardLayout>
  );
}
