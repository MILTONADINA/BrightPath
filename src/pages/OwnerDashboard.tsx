/**
 * Owner Console Dashboard
 * For network/group owners to manage multiple institutions
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Building2,
  Users,
  TrendingUp,
  DollarSign,
  Calendar,
  Settings,
  FileText,
  BarChart3,
  Plus,
} from "lucide-react";
import { Loader2 } from "lucide-react";
import { useNetworkAnalytics, useOrganizations, useOrganizationTenants } from "@/hooks/useNetworkAnalytics";
import { formatCurrency } from "@/lib/utils";

export default function OwnerDashboard() {
  const navigate = useNavigate();
  const { data: organizations, isLoading: orgsLoading } = useOrganizations();
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");

  // Use first organization by default
  const defaultOrg = organizations?.[0]?.organizations;
  const currentOrgId = selectedOrgId || defaultOrg?.id;

  const { data: analytics, isLoading: analyticsLoading } = useNetworkAnalytics(currentOrgId);
  const { data: tenants, isLoading: tenantsLoading } = useOrganizationTenants(currentOrgId);

  if (orgsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!organizations || organizations.length === 0) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle>No Organizations Found</CardTitle>
            <CardDescription>
              You don't have access to any organizations yet.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const currentOrg = organizations.find((o) => o.organization_id === currentOrgId)?.organizations;

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Owner Console</h1>
          <p className="text-muted-foreground">
            Manage your network of educational institutions
          </p>
        </div>
        
        {organizations.length > 1 && (
          <Select value={currentOrgId} onValueChange={setSelectedOrgId}>
            <SelectTrigger className="w-[280px]">
              <SelectValue placeholder="Select organization" />
            </SelectTrigger>
            <SelectContent>
              {organizations.map((org) => (
                <SelectItem key={org.organization_id} value={org.organization_id}>
                  {org.organizations?.name || "Unnamed Organization"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-4">
        <Button
          variant="outline"
          className="h-auto flex-col gap-2 p-4"
          onClick={() => navigate("/owner/institutions/new")}
        >
          <Plus className="h-6 w-6" />
          <span>Add Institution</span>
        </Button>
        <Button
          variant="outline"
          className="h-auto flex-col gap-2 p-4"
          onClick={() => navigate("/owner/plans")}
        >
          <Settings className="h-6 w-6" />
          <span>Manage Plans</span>
        </Button>
        <Button
          variant="outline"
          className="h-auto flex-col gap-2 p-4"
          onClick={() => navigate("/owner/policies")}
        >
          <FileText className="h-6 w-6" />
          <span>Policy Templates</span>
        </Button>
        <Button
          variant="outline"
          className="h-auto flex-col gap-2 p-4"
          onClick={() => navigate("/owner/analytics")}
        >
          <BarChart3 className="h-6 w-6" />
          <span>Full Analytics</span>
        </Button>
      </div>

      {/* KPI Cards */}
      {analyticsLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : analytics ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Institutions</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{analytics.total_institutions}</div>
              <p className="text-xs text-muted-foreground">Across your network</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {analytics.total_students.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">Enrolled students</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Revenue (This Month)</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatCurrency(analytics.total_revenue_month, currentOrg?.currency || "KES")}
              </div>
              <p className="text-xs text-muted-foreground">
                {analytics.total_active_invoices} pending invoices
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg. Attendance</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {analytics.avg_attendance_rate.toFixed(1)}%
              </div>
              <p className="text-xs text-muted-foreground">Across all schools</p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Institutions List */}
      <Card>
        <CardHeader>
          <CardTitle>Your Institutions</CardTitle>
          <CardDescription>
            Manage plans, view analytics, and configure settings for each school
          </CardDescription>
        </CardHeader>
        <CardContent>
          {tenantsLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : tenants && tenants.length > 0 ? (
            <div className="space-y-4">
              {tenants.map((tenant) => {
                const activePlan = tenant.plan_instances?.find((p) => p.status === "active");
                return (
                  <div
                    key={tenant.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex-1">
                      <h3 className="font-semibold">{tenant.name}</h3>
                      <p className="text-sm text-muted-foreground">
                        {tenant.institution_level} • {tenant.country_code}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      {activePlan && (
                        <div className="text-right">
                          <p className="text-sm font-medium">
                            {formatCurrency(
                              activePlan.monthly_price || 0,
                              tenant.currency
                            )}
                            /mo
                          </p>
                          <p className="text-xs text-muted-foreground">Active plan</p>
                        </div>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/owner/institutions/${tenant.id}`)}
                      >
                        Manage
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Building2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No institutions found</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => navigate("/owner/institutions/new")}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Your First Institution
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Network Activity</CardTitle>
          <CardDescription>Recent events across your institutions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {analytics?.institutions?.slice(0, 5).map((inst) => (
              <div key={inst.tenant_id} className="flex items-center gap-4 text-sm">
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
                <div className="flex-1">
                  <p className="font-medium">{inst.name}</p>
                  <p className="text-muted-foreground">
                    {inst.student_count} students enrolled
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
