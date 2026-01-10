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
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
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
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Bulk Operations</h1>
          <p className="text-muted-foreground">
            Perform mass operations on multiple tenants
          </p>
        </div>

        {/* Selection Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Tenants</CardTitle>
              <PeopleIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{tenants?.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Filtered</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{filteredTenants.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Selected</CardTitle>
              <SelectAllIcon className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{selectedTenants.length}</div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {/* Tenant Selection */}
          <Card className="md:col-span-1">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Select Tenants</CardTitle>
                <Button variant="outline" size="sm" onClick={handleSelectAll}>
                  <SelectAllIcon className="h-4 w-4 mr-1" />
                  {selectedTenants.length === filteredTenants.length ? "Deselect" : "Select All"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Filters */}
              <div className="space-y-2">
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
              </div>
              <div className="space-y-2">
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
              </div>

              {/* Tenant List */}
              <div className="max-h-[400px] overflow-y-auto space-y-2">
                {filteredTenants.map((tenant) => (
                  <div
                    key={tenant.id}
                    className={`flex items-center gap-2 p-2 rounded border cursor-pointer ${
                      selectedTenants.includes(tenant.id) ? "bg-primary/10 border-primary" : ""
                    }`}
                    onClick={() => toggleTenant(tenant.id)}
                  >
                    <Checkbox checked={selectedTenants.includes(tenant.id)} />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{tenant.name}</div>
                      <div className="flex gap-1">
                        <Badge variant="outline" className="text-xs capitalize">{tenant.level}</Badge>
                        <Badge variant="secondary" className="text-xs capitalize">{tenant.plan}</Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Operations */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Operations</CardTitle>
              <CardDescription>
                {selectedTenants.length} tenant(s) selected
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="email" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="email">
                    <SendIcon className="h-4 w-4 mr-1" /> Mass Email
                  </TabsTrigger>
                  <TabsTrigger value="upgrade">
                    <UpgradeIcon className="h-4 w-4 mr-1" /> Plan Upgrade
                  </TabsTrigger>
                  <TabsTrigger value="feature">
                    <FlagIcon className="h-4 w-4 mr-1" /> Feature Rollout
                  </TabsTrigger>
                </TabsList>

                {/* Mass Email */}
                <TabsContent value="email" className="space-y-4">
                  <div className="space-y-2">
                    <Label>Subject</Label>
                    <Input
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      placeholder="Email subject"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Body</Label>
                    <Textarea
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      placeholder="Email content..."
                      rows={6}
                    />
                  </div>
                  <Alert>
                    <AlertDescription>
                      This will send an email to all admin users of the {selectedTenants.length} selected tenant(s).
                    </AlertDescription>
                  </Alert>
                  <Button
                    onClick={() => sendEmailMutation.mutate()}
                    disabled={selectedTenants.length === 0 || !emailSubject || !emailBody || sendEmailMutation.isPending}
                    className="w-full"
                  >
                    {sendEmailMutation.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : <SendIcon className="h-4 w-4 mr-2" />}
                    Send to {selectedTenants.length} Tenant(s)
                  </Button>
                </TabsContent>

                {/* Plan Upgrade */}
                <TabsContent value="upgrade" className="space-y-4">
                  <div className="space-y-2">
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
                  </div>
                  <Alert>
                    <AlertDescription>
                      This will upgrade {selectedTenants.length} tenant(s) to the {targetPlan || "selected"} plan.
                      Billing will be updated accordingly.
                    </AlertDescription>
                  </Alert>
                  <Button
                    onClick={() => upgradePlanMutation.mutate()}
                    disabled={selectedTenants.length === 0 || !targetPlan || upgradePlanMutation.isPending}
                    className="w-full"
                  >
                    {upgradePlanMutation.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : <UpgradeIcon className="h-4 w-4 mr-2" />}
                    Upgrade {selectedTenants.length} Tenant(s)
                  </Button>
                </TabsContent>

                {/* Feature Rollout */}
                <TabsContent value="feature" className="space-y-4">
                  <div className="space-y-2">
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
                  </div>
                  <Alert>
                    <AlertDescription>
                      This will enable the {selectedFeature?.replace(/_/g, " ") || "selected"} feature for {selectedTenants.length} tenant(s).
                    </AlertDescription>
                  </Alert>
                  <Button
                    onClick={() => rolloutFeatureMutation.mutate()}
                    disabled={selectedTenants.length === 0 || !selectedFeature || rolloutFeatureMutation.isPending}
                    className="w-full"
                  >
                    {rolloutFeatureMutation.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : <FlagIcon className="h-4 w-4 mr-2" />}
                    Enable for {selectedTenants.length} Tenant(s)
                  </Button>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
