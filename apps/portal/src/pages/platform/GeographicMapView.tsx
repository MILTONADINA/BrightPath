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

import Box from "@mui/material/Box";

const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#a855f7", "#06b6d4", "#f97316", "#84cc16"];
const UNKNOWN_COUNTRY_CODE = "__unknown__";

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
  // Use existing hook instead of inline query
  const { data: tenants, isLoading, error, } = useTenants();

  // Process tenant data into geographic distribution
  const data = useMemo(() => {
    if (!tenants) return null;

    const activeTenants = tenants.filter((t: { status?: string }) => t.status === "active");

    // Count by country
    const countryDistribution = activeTenants.reduce((acc: Record<string, number>, t) => {
      const code = t.country_code?.trim().toUpperCase() || UNKNOWN_COUNTRY_CODE;
      acc[code] = (acc[code] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Count by region
    const regionDistribution = Object.entries(countryDistribution).reduce((acc: Record<string, number>, [code, count]) => {
      const region = code === UNKNOWN_COUNTRY_CODE
        ? "Unknown"
        : (COUNTRY_DATA[code]?.region || "Other");
      acc[region] = (acc[region] || 0) + count;
      return acc;
    }, {} as Record<string, number>);

    // Count by level
    const levelDistribution = activeTenants.reduce((acc: Record<string, number>, t) => {
      const level = t.type?.trim() || t.institution_level?.trim() || "unknown";
      acc[level] = (acc[level] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Format for charts
    const countryData = Object.entries(countryDistribution)
      .map(([code, count]) => ({
        code,
        name: code === UNKNOWN_COUNTRY_CODE ? "Unknown" : (COUNTRY_DATA[code]?.name || code),
        flag: COUNTRY_DATA[code]?.flag || "🌍",
        count,
        region: code === UNKNOWN_COUNTRY_CODE ? "Unknown" : (COUNTRY_DATA[code]?.region || "Other"),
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
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Geographic Distribution</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Tenant distribution across countries and regions
          </Box>
        </div>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Tenants</CardTitle>
              <PlaceIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data?.totalTenants}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Countries</CardTitle>
              <PublicIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data?.totalCountries}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Top Country</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {data?.countryData[0]?.flag} {data?.countryData[0]?.name}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{data?.countryData[0]?.count} tenants</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Regions</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data?.regionData.length}</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Charts */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
          {/* Distribution by Country */}
          <Card>
            <CardHeader>
              <CardTitle>Distribution by Country</CardTitle>
              <CardDescription>Tenants per country</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ height: '300px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.countryData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="name" width={100} />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>

          {/* Distribution by Region */}
          <Card>
            <CardHeader>
              <CardTitle>Distribution by Region</CardTitle>
              <CardDescription>Tenants per region</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ height: '300px' }}>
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
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Distribution by Level */}
        <Card>
          <CardHeader>
            <CardTitle>Distribution by Institution Level</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ height: '200px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.levelData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="level" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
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
                  <TableHead sx={{ textAlign: 'right' }}>Tenants</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>% of Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.countryData.map((country) => (
                  <TableRow key={country.code}>
                    <TableCell>
                      <Box component="span" sx={{ mr: 1, fontSize: '1.25rem' }}>{country.flag}</Box>
                      <Box component="span" sx={{ fontWeight: 500 }}>{country.name}</Box>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{country.region}</Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 500 }}>{country.count}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      {((country.count / (data?.totalTenants || 1)) * 100).toFixed(1)}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
