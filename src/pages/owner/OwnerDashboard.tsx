/**
 * Owner/Network Dashboard
 * Comprehensive dashboard for school network administrators
 * Matches specification: Organization overview, school list with stats, network-wide metrics, quick actions
 */

import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/utils";
import {
  Building2,
  Users,
  GraduationCap,
  DollarSign,
  TrendingUp,
  Plus,
  UserPlus,
  FileText,
  Settings,
  ArrowRight,
  Search,
  AlertCircle,
  CheckCircle,
  Ban,
} from "lucide-react";
import { SuspendSchoolDialog } from "@/components/owner/SuspendSchoolDialog";
import { Input } from "@/components/ui/input";
import { useState } from "react";

interface SchoolWithStats {
  id: string;
  name: string;
  location: string | null;
  school_type: string | null;
  principal_name: string | null;
  student_count: number;
  staff_count: number;
  status: string;
  created_at: string;
}

export default function OwnerDashboard() {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState<SchoolWithStats | null>(
    null
  );

  // Get organization ID for owner
  const { data: organizationData } = useQuery({
    queryKey: ["owner-organization", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;

      const { data: orgUser } = await supabase
        .from("org_users")
        .select("organization_id, organizations(name)")
        .eq("user_id", user.id)
        .eq("role", "owner")
        .maybeSingle();

      return orgUser;
    },
    enabled: !!user?.id,
  });

  const organizationId = organizationData?.organization_id;

  // Get organization overview stats
  const { data: networkStats, isLoading: statsLoading } = useQuery({
    queryKey: ["network-stats", organizationId],
    queryFn: async () => {
      if (!organizationId) return null;

      // Get schools in this organization
      const { data: schools } = await supabase
        .from("schools")
        .select("id")
        .eq("organization_id", organizationId);

      if (!schools) return { totalSchools: 0, totalStudents: 0, totalStaff: 0 };

      const schoolIds = schools.map((s) => s.id);

      // Get total students across all schools
      const { count: totalStudents } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .in("school_id", schoolIds)
        .eq("status", "active");

      // Get total staff across all schools
      const { count: totalStaff } = await supabase
        .from("staff")
        .select("*", { count: "exact", head: true })
        .in("school_id", schoolIds)
        .eq("status", "active");

      return {
        totalSchools: schools.length,
        totalStudents: totalStudents || 0,
        totalStaff: totalStaff || 0,
      };
    },
    enabled: !!organizationId,
  });

  // Get subscription status
  const { data: subscription } = useQuery({
    queryKey: ["network-subscription", organizationId],
    queryFn: async () => {
      if (!organizationId) return null;

      // Get tenant for this organization
      const { data: tenant } = await supabase
        .from("tenants")
        .select(
          `
          id,
          tenant_subscription(
            status,
            current_period_end,
            plan_catalog(display_name)
          )
        `
        )
        .eq("organization_id", organizationId)
        .maybeSingle();

      return tenant;
    },
    enabled: !!organizationId,
  });

  // Get schools list with stats
  const { data: schoolsList, isLoading: schoolsLoading } = useQuery({
    queryKey: ["owner-schools", organizationId, searchQuery],
    queryFn: async (): Promise<SchoolWithStats[]> => {
      if (!organizationId) return [];

      let query = supabase
        .from("schools")
        .select(
          `
          id,
          name,
          location,
          school_type,
          status,
          created_at
        `
        )
        .eq("organization_id", organizationId);

      if (searchQuery) {
        query = query.ilike("name", `%${searchQuery}%`);
      }

      const { data: schools } = await query.order("created_at", {
        ascending: false,
      });

      if (!schools) return [];

      // Get stats for each school
      const schoolsWithStats = await Promise.all(
        schools.map(async (school) => {
          // Get student count
          const { count: studentCount } = await supabase
            .from("students")
            .select("*", { count: "exact", head: true })
            .eq("school_id", school.id)
            .eq("status", "active");

          // Get staff count
          const { count: staffCount } = await supabase
            .from("staff")
            .select("*", { count: "exact", head: true })
            .eq("school_id", school.id)
            .eq("status", "active");

          // Get principal
          const { data: principal } = await supabase
            .from("user_roles")
            .select("user_id, profiles!inner(full_name)")
            .eq("role", "principal")
            .eq("school_id", school.id)
            .maybeSingle();

          return {
            id: school.id,
            name: school.name,
            location: school.location,
            school_type: school.school_type,
            principal_name: principal?.profiles?.full_name || null,
            student_count: studentCount || 0,
            staff_count: staffCount || 0,
            status: school.status || "active",
            created_at: school.created_at,
          };
        })
      );

      return schoolsWithStats;
    },
    enabled: !!organizationId,
  });

  // Get network-wide metrics (if plan allows)
  const { data: networkMetrics } = useQuery({
    queryKey: ["network-metrics", organizationId],
    queryFn: async () => {
      if (!organizationId) return null;

      // Get enrollment trends (last 3 months)
      const threeMonthsAgo = new Date();
      threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

      const { data: recentEnrollments } = await supabase
        .from("students")
        .select("admission_date, school_id")
        .gte("admission_date", threeMonthsAgo.toISOString());

      // Get fee collection rates by school
      const { data: schools } = await supabase
        .from("schools")
        .select("id, name")
        .eq("organization_id", organizationId);

      if (!schools) return null;

      const collectionRates = await Promise.all(
        schools.map(async (school) => {
          const { data: invoices } = await supabase
            .from("invoices")
            .select("total_amount, paid_amount")
            .eq("school_id", school.id)
            .in("status", ["paid", "pending", "overdue"]);

          const total =
            invoices?.reduce(
              (sum, inv) => sum + (Number(inv.total_amount) || 0),
              0
            ) || 0;
          const paid =
            invoices?.reduce(
              (sum, inv) => sum + (Number(inv.paid_amount) || 0),
              0
            ) || 0;
          const rate = total > 0 ? (paid / total) * 100 : 0;

          return {
            schoolId: school.id,
            schoolName: school.name,
            rate: Math.round(rate),
          };
        })
      );

      return {
        recentEnrollments: recentEnrollments?.length || 0,
        collectionRates,
      };
    },
    enabled: !!organizationId,
  });

  const isLoading = statsLoading || schoolsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  // Define school table columns
  const schoolColumns = [
    {
      accessorKey: "name",
      header: "School Name",
      cell: ({ row }: { row: { original: SchoolWithStats } }) => (
        <div>
          <p className="font-medium">{row.original.name}</p>
          <p className="text-xs text-muted-foreground">
            {row.original.location || "No location"}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "school_type",
      header: "Type",
    },
    {
      accessorKey: "principal_name",
      header: "Principal",
      cell: ({ row }: { row: { original: SchoolWithStats } }) =>
        row.original.principal_name || (
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={() => {
              try {
                navigate(`/owner/assign-principals?school=${row.original.id}`);
              } catch (error) {
                import("@/lib/production-logger")
                  .then(({ prodConsole }) => {
                    prodConsole.error(
                      "[OwnerDashboard] Navigation error:",
                      error
                    );
                  })
                  .catch(() =>
                    console.error(
                      "[OwnerDashboard] Logger import failed, navigation error:",
                      error
                    )
                  );
              }
            }}
          >
            Assign Principal
          </Button>
        ),
    },
    {
      accessorKey: "student_count",
      header: "Students",
      cell: ({ row }: { row: { original: SchoolWithStats } }) => (
        <span className="font-medium">{row.original.student_count}</span>
      ),
    },
    {
      accessorKey: "staff_count",
      header: "Staff",
      cell: ({ row }: { row: { original: SchoolWithStats } }) => (
        <span className="font-medium">{row.original.staff_count}</span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: { row: { original: SchoolWithStats } }) => {
        const status = row.original.status;
        return (
          <Badge
            variant={
              status === "active"
                ? "default"
                : status === "suspended"
                ? "destructive"
                : "secondary"
            }
          >
            {status === "active" ? (
              <>
                <CheckCircle className="h-3 w-3 mr-1" />
                Active
              </>
            ) : status === "suspended" ? (
              <>
                <AlertCircle className="h-3 w-3 mr-1" />
                Suspended
              </>
            ) : (
              status
            )}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }: { row: { original: SchoolWithStats } }) => (
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              try {
                navigate(`/owner/schools/${row.original.id}`);
              } catch (error) {
                import("@/lib/production-logger")
                  .then(({ prodConsole }) => {
                    prodConsole.error(
                      "[OwnerDashboard] Navigation error:",
                      error
                    );
                  })
                  .catch(() =>
                    console.error(
                      "[OwnerDashboard] Logger import failed, navigation error:",
                      error
                    )
                  );
              }
            }}
          >
            View Details
          </Button>
          {row.original.status === "active" ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedSchool(row.original);
                setSuspendDialogOpen(true);
              }}
              className="text-destructive hover:text-destructive"
            >
              <Ban className="h-4 w-4 mr-1" />
              Suspend
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedSchool(row.original);
                setSuspendDialogOpen(true);
              }}
              className="text-success hover:text-success"
            >
              <CheckCircle className="h-4 w-4 mr-1" />
              Reactivate
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Network Dashboard"
        description={`Managing ${
          networkStats?.totalSchools || 0
        } schools across your network`}
      />

      {/* Organization Overview Card */}
      <Card>
        <CardHeader>
          <CardTitle>Organization Overview</CardTitle>
          <CardDescription>
            {organizationData?.organizations?.name || "Your organization"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div>
              <p className="text-sm text-muted-foreground">Total Schools</p>
              <p className="text-2xl font-bold">
                {networkStats?.totalSchools || 0}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Students</p>
              <p className="text-2xl font-bold">
                {networkStats?.totalStudents || 0}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Staff</p>
              <p className="text-2xl font-bold">
                {networkStats?.totalStaff || 0}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Subscription</p>
              <Badge variant="outline" className="mt-1">
                {subscription?.tenant_subscription?.plan_catalog
                  ?.display_name || "Not configured"}
              </Badge>
              {subscription?.tenant_subscription?.current_period_end && (
                <p className="text-xs text-muted-foreground mt-1">
                  Renews:{" "}
                  {new Date(
                    subscription.tenant_subscription.current_period_end
                  ).toLocaleDateString()}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Network-Wide Metrics (if plan allows) */}
      {networkMetrics && (
        <Card>
          <CardHeader>
            <CardTitle>Network-Wide Metrics</CardTitle>
            <CardDescription>
              Aggregated analytics across all schools
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm text-muted-foreground mb-2">
                  Recent Enrollments (Last 3 Months)
                </p>
                <p className="text-2xl font-bold">
                  {networkMetrics.recentEnrollments}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-2">
                  Fee Collection Rates
                </p>
                <div className="space-y-2">
                  {networkMetrics.collectionRates.slice(0, 3).map((rate) => (
                    <div
                      key={rate.schoolId}
                      className="flex items-center justify-between"
                    >
                      <span className="text-sm">{rate.schoolName}</span>
                      <Badge variant="outline">{rate.rate}%</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <Button
              variant="outline"
              className="w-full mt-4"
              onClick={() => {
                try {
                  navigate("/owner/analytics");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error(
                        "[OwnerDashboard] Navigation error:",
                        error
                      );
                    })
                    .catch(() =>
                      console.error(
                        "[OwnerDashboard] Logger import failed, navigation error:",
                        error
                      )
                    );
                }
              }}
            >
              View Network Analytics <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* School List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Schools</CardTitle>
              <CardDescription>Manage schools in your network</CardDescription>
            </div>
            <Button
              onClick={() => {
                try {
                  navigate("/owner/schools?action=add");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error(
                        "[OwnerDashboard] Navigation error:",
                        error
                      );
                    })
                    .catch(() =>
                      console.error(
                        "[OwnerDashboard] Logger import failed, navigation error:",
                        error
                      )
                    );
                }
              }}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add New School
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search schools..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {schoolsList && schoolsList.length > 0 ? (
            <DataTable
              columns={schoolColumns}
              data={schoolsList}
              searchKey="name"
            />
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Building2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No schools in your network yet</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => {
                  try {
                    navigate("/owner/schools?action=add");
                  } catch (error) {
                    import("@/lib/production-logger")
                      .then(({ prodConsole }) => {
                        prodConsole.error(
                          "[OwnerDashboard] Navigation error:",
                          error
                        );
                      })
                      .catch(() =>
                        console.error(
                          "[OwnerDashboard] Logger import failed, navigation error:",
                          error
                        )
                      );
                  }
                }}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Your First School
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common network management tasks</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => {
                try {
                  navigate("/owner/schools?action=add");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error(
                        "[OwnerDashboard] Navigation error:",
                        error
                      );
                    })
                    .catch(() =>
                      console.error(
                        "[OwnerDashboard] Logger import failed, navigation error:",
                        error
                      )
                    );
                }
              }}
            >
              <Plus className="h-5 w-5" />
              <span>Add New School</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => {
                try {
                  navigate("/owner/assign-principals");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error(
                        "[OwnerDashboard] Navigation error:",
                        error
                      );
                    })
                    .catch(() =>
                      console.error(
                        "[OwnerDashboard] Logger import failed, navigation error:",
                        error
                      )
                    );
                }
              }}
            >
              <UserPlus className="h-5 w-5" />
              <span>Invite Principal</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => {
                try {
                  navigate("/owner/analytics");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error(
                        "[OwnerDashboard] Navigation error:",
                        error
                      );
                    })
                    .catch(() =>
                      console.error(
                        "[OwnerDashboard] Logger import failed, navigation error:",
                        error
                      )
                    );
                }
              }}
            >
              <TrendingUp className="h-5 w-5" />
              <span>Network Analytics</span>
            </Button>
            <Button
              variant="outline"
              className="h-20 flex flex-col gap-2"
              onClick={() => {
                try {
                  navigate("/owner/billing");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error(
                        "[OwnerDashboard] Navigation error:",
                        error
                      );
                    })
                    .catch(() =>
                      console.error(
                        "[OwnerDashboard] Logger import failed, navigation error:",
                        error
                      )
                    );
                }
              }}
            >
              <DollarSign className="h-5 w-5" />
              <span>Manage Billing</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {selectedSchool && (
        <SuspendSchoolDialog
          open={suspendDialogOpen}
          onClose={() => {
            setSuspendDialogOpen(false);
            setSelectedSchool(null);
          }}
          schoolId={selectedSchool.id}
          schoolName={selectedSchool.name}
          isSuspended={selectedSchool.status === "suspended"}
        />
      )}
    </div>
  );
}
