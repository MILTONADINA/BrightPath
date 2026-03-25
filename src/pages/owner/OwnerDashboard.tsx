/**
 * Owner/Network Dashboard
 * Comprehensive dashboard for school network administrators
 * Matches specification: Organization overview, school list with stats, network-wide metrics, quick actions
 */

import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BlockIcon from "@mui/icons-material/Block";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SchoolIcon from "@mui/icons-material/School";
import SearchIcon from "@mui/icons-material/Search";
import SettingsIcon from "@mui/icons-material/Settings";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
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
import { formatCurrency } from "@/lib/utils";
import { SuspendSchoolDialog } from "@/components/owner/SuspendSchoolDialog";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { toast } from "sonner";
import {
  fetchOwnerContext,
  fetchNetworkStats,
  fetchNetworkSubscription,
  fetchDashboardSchools,
  fetchDashboardMetrics,
  type DashboardSchoolItem,
} from "@/lib/api/owner";
import { prodConsole } from "@/lib/production-logger";

export default function OwnerDashboard() {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState<DashboardSchoolItem | null>(
    null
  );

  // Get organization context for owner
  const { data: ownerContext } = useQuery({
    queryKey: ["owner-organization", user?.id],
    queryFn: async () => {
      try {
        return await fetchOwnerContext();
      } catch (error) {
        toast.error("Failed to load organization context");
        return null;
      }
    },
    enabled: !!user?.id,
  });

  // Get organization overview stats
  const { data: networkStats, isLoading: statsLoading } = useQuery({
    queryKey: ["network-stats", ownerContext?.organization_id],
    queryFn: async () => {
      try {
        return await fetchNetworkStats();
      } catch (error) {
        toast.error("Failed to load network stats");
        return { totalSchools: 0, totalStudents: 0, totalStaff: 0 };
      }
    },
    enabled: !!ownerContext?.organization_id,
  });

  // Get subscription status
  const { data: subscription } = useQuery({
    queryKey: ["network-subscription", ownerContext?.organization_id],
    queryFn: async () => {
      try {
        return await fetchNetworkSubscription();
      } catch (error) {
        prodConsole.warn("[OwnerDashboard] Subscription fetch failed:", error);
        return null;
      }
    },
    enabled: !!ownerContext?.organization_id,
  });

  // Get schools list with stats
  const { data: schoolsList, isLoading: schoolsLoading } = useQuery({
    queryKey: ["owner-schools", ownerContext?.organization_id, searchQuery],
    queryFn: async (): Promise<DashboardSchoolItem[]> => {
      try {
        return await fetchDashboardSchools(searchQuery || undefined);
      } catch (error) {
        toast.error("Failed to load schools list");
        return [];
      }
    },
    enabled: !!ownerContext?.organization_id,
  });

  // Get network-wide metrics (if plan allows)
  const { data: networkMetrics } = useQuery({
    queryKey: ["network-metrics", ownerContext?.organization_id],
    queryFn: async () => {
      try {
        return await fetchDashboardMetrics();
      } catch (error) {
        prodConsole.warn("[OwnerDashboard] Metrics fetch failed:", error);
        return null;
      }
    },
    enabled: !!ownerContext?.organization_id,
  });

  const isLoading = statsLoading || schoolsLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  // Define school table columns
  const schoolColumns = [
    {
      accessorKey: "name",
      header: "School Name",
      cell: ({ row }: { row: { original: DashboardSchoolItem } }) => (
        <Box>
          <Box component="p" sx={{ fontWeight: 500 }}>{row.original.name}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            {row.original.location || "No location"}
          </Box>
        </Box>
      ),
    },
    {
      accessorKey: "school_type",
      header: "Type",
    },
    {
      accessorKey: "principal_name",
      header: "Principal",
      cell: ({ row }: { row: { original: DashboardSchoolItem } }) =>
        row.original.principal_name || (
          <Button
            variant="link"
            size="sm"
            sx={{ height: 'auto', p: 0 }}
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
                  .catch(() => {});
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
      cell: ({ row }: { row: { original: DashboardSchoolItem } }) => (
        <Box component="span" sx={{ fontWeight: 500 }}>{row.original.student_count}</Box>
      ),
    },
    {
      accessorKey: "staff_count",
      header: "Staff",
      cell: ({ row }: { row: { original: DashboardSchoolItem } }) => (
        <Box component="span" sx={{ fontWeight: 500 }}>{row.original.staff_count}</Box>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: { row: { original: DashboardSchoolItem } }) => {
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
                <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                Active
              </>
            ) : status === "suspended" ? (
              <>
                <ErrorIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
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
      cell: ({ row }: { row: { original: DashboardSchoolItem } }) => (
        <Box sx={{ display: 'flex', gap: 1 }}>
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
                  .catch(() => {});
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
              sx={{ color: 'error.main', '&:hover': { color: 'error.dark' } }}
            >
              <BlockIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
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
              sx={{ color: 'success.main', '&:hover': { color: 'success.dark' } }}
            >
              <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
              Reactivate
            </Button>
          )}
        </Box>
      ),
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Network Dashboard"
        description={`Managing ${networkStats?.totalSchools || 0
          } schools across your network`}
      />

      {/* Organization Overview Card */}
      <Card>
        <CardHeader>
          <CardTitle>Organization Overview</CardTitle>
          <CardDescription>
            {ownerContext?.organization_name || "Your organization"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
            <Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Schools</Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {networkStats?.totalSchools || 0}
              </Box>
            </Box>
            <Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Students</Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {networkStats?.totalStudents || 0}
              </Box>
            </Box>
            <Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Staff</Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {networkStats?.totalStaff || 0}
              </Box>
            </Box>
            <Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Subscription</Box>
              <Badge variant="outline" sx={{ mt: 0.5 }}>
                {subscription?.plan_catalog
                  ?.display_name || "Free Tier"}
              </Badge>
              {subscription?.current_period_end && (
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                  Renews:{" "}
                  {new Date(
                    subscription.current_period_end
                  ).toLocaleDateString()}
                </Box>
              )}
            </Box>
          </Box>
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
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                  Recent Enrollments (Last 3 Months)
                </Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  {networkMetrics.recentEnrollments}
                </Box>
              </Box>
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                  Fee Collection Rates
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {networkMetrics.collectionRates.slice(0, 3).map((rate) => (
                    <Box
                      key={rate.schoolId}
                      sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                    >
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>{rate.schoolName}</Box>
                      <Badge variant="outline">{rate.rate}%</Badge>
                    </Box>
                  ))}
                </Box>
              </Box>
            </Box>
            <Button
              variant="outline"
              sx={{ width: '100%', mt: 2 }}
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
                    .catch(() => {});
                }
              }}
            >
              View Network Analytics <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* School List */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <CardTitle>Schools</CardTitle>
              <CardDescription>Manage schools in your network</CardDescription>
            </Box>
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
                    .catch(() => {});
                }
              }}
            >
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add New School
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ mb: 2 }}>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search schools..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: 5 }}
              />
            </Box>
          </Box>

          {schoolsList && schoolsList.length > 0 ? (
            <DataTable
              columns={schoolColumns}
              data={schoolsList}
              searchKey="name"
            />
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>No schools in your network yet</p>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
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
                      .catch(() => {});
                  }
                }}
              >
                <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Add Your First School
              </Button>
            </Box>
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
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
            <Button
              variant="outline"
              sx={{ height: '5rem', display: 'flex', flexDirection: 'column', gap: 1 }}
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
                    .catch(() => {});
                }
              }}
            >
              <AddIcon sx={{ height: 20, width: 20 }} />
              <span>Add New School</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: '5rem', display: 'flex', flexDirection: 'column', gap: 1 }}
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
                    .catch(() => {});
                }
              }}
            >
              <PersonAddIcon sx={{ height: 20, width: 20 }} />
              <span>Invite Principal</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: '5rem', display: 'flex', flexDirection: 'column', gap: 1 }}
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
                    .catch(() => {});
                }
              }}
            >
              <TrendingUpIcon sx={{ height: 20, width: 20 }} />
              <span>Network Analytics</span>
            </Button>
            <Button
              variant="outline"
              sx={{ height: '5rem', display: 'flex', flexDirection: 'column', gap: 1 }}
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
                    .catch(() => {});
                }
              }}
            >
              <AttachMoneyIcon sx={{ height: 20, width: 20 }} />
              <span>Manage Billing</span>
            </Button>
          </Box>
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
    </Box>
  );
}
