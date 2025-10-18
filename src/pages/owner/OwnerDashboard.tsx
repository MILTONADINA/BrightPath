/**
 * Owner Dashboard
 * Multi-school management for network owners
 */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RequestPrincipalTransfer } from "@/components/owner/RequestPrincipalTransfer";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import {
  Building2,
  Users,
  DollarSign,
  TrendingUp,
  GraduationCap,
} from "lucide-react";

interface School {
  id: string;
  name: string;
  type: string;
  created_at: string;
  principal?: {
    full_name: string;
    email: string;
  };
  _count?: {
    students: number;
    staff: number;
  };
}

export default function OwnerDashboard() {
  const { profile } = useAuth();

  const { data: schools, isLoading } = useQuery({
    queryKey: ["owner-schools", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("schools")
        .select(
          `
          id,
          name,
          type,
          created_at,
          principal:user_roles!inner (
            user:profiles (
              full_name,
              email
            )
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .order("name");

      if (error) throw error;

      // Return schools with basic info (counts will be fetched separately if needed)
      return (data || []).map((school: any) => ({
        ...school,
        principal: school.principal?.[0]?.user || null,
        _count: {
          students: 0,
          staff: 0,
        },
      })) as School[];
    },
    enabled: !!profile?.tenant_id,
  });

  const { data: orgStats } = useQuery({
    queryKey: ["org-stats", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      // Use RPC or simpler count queries
      const { count: totalSchools } = await supabase
        .from("schools")
        .select("*", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id);

      return {
        totalStudents: 0, // TODO: Implement proper counts
        totalStaff: 0,
        totalSchools: totalSchools || 0,
      };
    },
    enabled: !!profile?.tenant_id,
  });

  if (isLoading) {
    return (
      <DashboardLayout>
        <LoadingSpinner />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Network Overview</h1>
          <p className="text-muted-foreground">
            Manage your school network and view consolidated analytics
          </p>
        </div>

        {/* Organization Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Schools</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{orgStats?.totalSchools || 0}</div>
              <p className="text-xs text-muted-foreground">
                Active institutions in network
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <GraduationCap className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{orgStats?.totalStudents || 0}</div>
              <p className="text-xs text-muted-foreground">
                Across all schools
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Staff</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{orgStats?.totalStaff || 0}</div>
              <p className="text-xs text-muted-foreground">
                Teaching and administrative staff
              </p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="schools" className="space-y-4">
          <TabsList>
            <TabsTrigger value="schools">Schools</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="billing">Billing</TabsTrigger>
          </TabsList>

          <TabsContent value="schools" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>School Management</CardTitle>
                <CardDescription>
                  Manage schools, principals, and view school-level metrics
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!schools || schools.length === 0 ? (
                  <div className="text-center py-8">
                    <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No schools in network</p>
                    <Button className="mt-4">Add School</Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {schools.map((school) => (
                      <Card key={school.id}>
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between">
                            <div className="space-y-2 flex-1">
                              <div className="flex items-center gap-2">
                                <h3 className="text-lg font-semibold">{school.name}</h3>
                                <Badge variant="outline">{school.type}</Badge>
                              </div>

                              <div className="grid grid-cols-3 gap-4 text-sm">
                                <div>
                                  <p className="text-muted-foreground">Principal</p>
                                  <p className="font-medium">
                                    {school.principal?.full_name || "Not assigned"}
                                  </p>
                                  {school.principal?.email && (
                                    <p className="text-xs text-muted-foreground">
                                      {school.principal.email}
                                    </p>
                                  )}
                                </div>

                                <div>
                                  <p className="text-muted-foreground">Students</p>
                                  <p className="font-medium">
                                    {school._count?.students || 0}
                                  </p>
                                </div>

                                <div>
                                  <p className="text-muted-foreground">Staff</p>
                                  <p className="font-medium">
                                    {school._count?.staff || 0}
                                  </p>
                                </div>
                              </div>

                              <p className="text-xs text-muted-foreground">
                                Created {new Date(school.created_at).toLocaleDateString()}
                              </p>
                            </div>

                            <div className="flex gap-2">
                              <RequestPrincipalTransfer
                                schoolId={school.id}
                                currentPrincipalId={school.principal?.full_name}
                              />
                              <Button variant="outline" size="sm">
                                View Details
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics">
            <Card>
              <CardHeader>
                <CardTitle>Network Analytics</CardTitle>
                <CardDescription>
                  Consolidated performance metrics across all schools
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  Coming soon: Network-wide analytics dashboard
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="billing">
            <Card>
              <CardHeader>
                <CardTitle>Billing & Subscriptions</CardTitle>
                <CardDescription>
                  Manage organization-wide billing and plan details
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  Coming soon: Billing management interface
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
