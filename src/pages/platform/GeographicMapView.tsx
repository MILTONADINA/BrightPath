/**
 * Geographic Map View
 * Platform Admin - Visualize tenant distribution on a map
 */

import { useMemo } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import PlaceIcon from "@mui/icons-material/Place";
import PublicIcon from "@mui/icons-material/Public";
import { useTenants } from "@/hooks/usePlatform";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DashboardLayout } from "@/components/DashboardLayout";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { useTranslation } from "react-i18next";

const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#a855f7", "#06b6d4", "#f97316", "#84cc16"];

// Country coordinates for visual representation
const COUNTRY_DATA: Record<string, { name: string; flag: string; region: string }> = {
  KE: { name: "Kenya", flag: "🇰🇪", region: "East Africa" },
  UG: { name: "Uganda", flag: "🇺🇬", region: "East Africa" },
  TZ: { name: "Tanzania", flag: "🇹🇿", region: "East Africa" },
  RW: { name: "Rwanda", flag: "🇷🇼", region: "East Africa" },
  ET: { name: "Ethiopia", flag: "🇪🇹", region: "East Africa" },
  NG: { name: "Nigeria", flag: "🇳🇬", region: "West Africa" },
  GH: { name: "Ghana", flag: "🇬🇭", region: "West Africa" },
  SN: { name: "Senegal", flag: "🇸🇳", region: "West Africa" },
  ZA: { name: "South Africa", flag: "🇿🇦", region: "Southern Africa" },
  ZM: { name: "Zambia", flag: "🇿🇲", region: "Southern Africa" },
  ZW: { name: "Zimbabwe", flag: "🇿🇼", region: "Southern Africa" },
  MW: { name: "Malawi", flag: "🇲🇼", region: "Southern Africa" },
};

export default function GeographicMapView() {
  const { t } = useTranslation('pages');
  // Use existing hook instead of inline query
  const { data: tenants, isLoading, error: tenantsError } = useTenants();

  // Process tenant data into geographic distribution
  const data = useMemo(() => {
    if (!tenants) return null;

    const activeTenants = tenants.filter((t: { status?: string }) => t.status === "active");

    // Count by country
    const countryDistribution = activeTenants.reduce((acc: Record<string, number>, t: { country_code?: string }) => {
      const code = t.country_code || "KE";
      acc[code] = (acc[code] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Count by region
    const regionDistribution = Object.entries(countryDistribution).reduce((acc: Record<string, number>, [code, count]) => {
      const region = COUNTRY_DATA[code]?.region || "Other";
      acc[region] = (acc[region] || 0) + count;
      return acc;
    }, {} as Record<string, number>);

    // Count by level
    const levelDistribution = activeTenants.reduce((acc: Record<string, number>, t: { institution_level?: string }) => {
      const level = t.institution_level || "primary";
      acc[level] = (acc[level] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Format for charts
    const countryData = Object.entries(countryDistribution)
      .map(([code, count]) => ({
        code,
        name: COUNTRY_DATA[code]?.name || code,
        flag: COUNTRY_DATA[code]?.flag || "🌍",
        count,
        region: COUNTRY_DATA[code]?.region || "Other",
      }))
      .sort((a, b) => b.count - a.count);

    const regionData = Object.entries(regionDistribution)
      .map(([region, count]) => ({ region, count }))
      .sort((a, b) => b.count - a.count);

    const levelData = Object.entries(levelDistribution)
      .map(([level, count]) => ({ level: level.charAt(0).toUpperCase() + level.slice(1), count }));

    return {
      totalTenants: activeTenants.length,
      totalCountries: Object.keys(countryDistribution).length,
      countryData,
      regionData,
      levelData,
    };
  }, [tenants]);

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
          <h1 className="text-3xl font-bold">Geographic Distribution</h1>
          <p className="text-muted-foreground">
            Tenant distribution across countries and regions
          </p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Tenants</CardTitle>
              <PlaceIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data?.totalTenants}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Countries</CardTitle>
              <PublicIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data?.totalCountries}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Top Country</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {data?.countryData[0]?.flag} {data?.countryData[0]?.name}
              </div>
              <p className="text-xs text-muted-foreground">{data?.countryData[0]?.count} tenants</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Regions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data?.regionData.length}</div>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Distribution by Country */}
          <Card>
            <CardHeader>
              <CardTitle>Distribution by Country</CardTitle>
              <CardDescription>Tenants per country</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.countryData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="name" width={100} />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Distribution by Region */}
          <Card>
            <CardHeader>
              <CardTitle>Distribution by Region</CardTitle>
              <CardDescription>Tenants per region</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data?.regionData}
                      dataKey="count"
                      nameKey="region"
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      label={({ region, count }) => `${region}: ${count}`}
                    >
                      {data?.regionData.map((entry, index) => (
                        <Cell key={entry.region} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Distribution by Level */}
        <Card>
          <CardHeader>
            <CardTitle>Distribution by Institution Level</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.levelData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="level" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Country Table */}
        <Card>
          <CardHeader>
            <CardTitle>Countries</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Country</TableHead>
                  <TableHead>Region</TableHead>
                  <TableHead className="text-right">Tenants</TableHead>
                  <TableHead className="text-right">% of Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.countryData.map((country) => (
                  <TableRow key={country.code}>
                    <TableCell>
                      <span className="mr-2 text-xl">{country.flag}</span>
                      <span className="font-medium">{country.name}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{country.region}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium">{country.count}</TableCell>
                    <TableCell className="text-right">
                      {((country.count / (data?.totalTenants || 1)) * 100).toFixed(1)}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
