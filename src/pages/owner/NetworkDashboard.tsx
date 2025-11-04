import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, Users, TrendingUp, DollarSign } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function NetworkDashboard() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ["owner-stats"],
    queryFn: async () => {
      const { data: orgs } = await supabase
        .from("org_users")
        .select("organization_id")
        .eq("user_id", (await supabase.auth.getUser()).data.user?.id);

      if (!orgs?.[0]) return null;

      const { data: tenants } = await supabase
        .from("tenants")
        .select("id, name")
        .eq("organization_id", orgs[0].organization_id);

      const { count: totalStudents } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true });

      const { data: revenues } = await supabase
        .from("invoices")
        .select("paid_amount")
        .eq("status", "paid");

      const totalRevenue = revenues?.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0) || 0;

      return {
        totalInstitutions: tenants?.length || 0,
        totalStudents: totalStudents || 0,
        totalRevenue,
        institutions: tenants || [],
      };
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Owner Console</h1>
        <p className="text-muted-foreground">
          Manage your network of institutions
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Institutions</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalInstitutions}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalStudents}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${stats?.totalRevenue.toLocaleString()}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Growth Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">+12.5%</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Institutions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {stats?.institutions.map((inst) => (
              <div
                key={inst.id}
                className="flex items-center justify-between p-3 border rounded-lg"
              >
                <span className="font-medium">{inst.name}</span>
                <Building2 className="h-4 w-4 text-muted-foreground" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
