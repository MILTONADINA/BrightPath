/**
 * Assets Dashboard
 * Manage school assets and inventory
 */

import InventoryIcon from "@mui/icons-material/Inventory";
import { ErrorState } from "@/components/shared/ErrorState";
import CategoryIcon from "@mui/icons-material/Category";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import BuildIcon from "@mui/icons-material/Build";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAssets, useAssetCategories } from "@/hooks/useAssets";

import Box from "@mui/material/Box";

interface Asset { id: string; asset_name: string; serial_number?: string; status?: string; condition?: string; location?: string; purchase_date?: string; asset_categories?: { category_name?: string } }
interface AssetCategory { id: string; category_name: string; description?: string }

export default function AssetsDashboard() {
  const { data: assetsResp, isLoading, error, refetch: refetchAssets } = useAssets();
  const { data: categories, error: categoriesError, refetch: refetchCategories } = useAssetCategories();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // INV-TRUTH-001: failed asset or category reads must not become zero KPIs or
  // genuine-looking empty tabs.
  const readError = error ?? categoriesError;
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchAssets(), refetchCategories()]); }}
      />
    );
  }
  const assets = ((assetsResp as { data?: Asset[] })?.data || []) as Asset[];
  const typedCategories = (categories || []) as AssetCategory[];
  const available = assets.filter(a => a.status === "available");
  const assigned = assets.filter(a => a.status === "assigned");
  const maintenance = assets.filter(a => a.status === "maintenance");

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { available: "success", assigned: "secondary", maintenance: "warning", retired: "outline" };
  const conditionColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { excellent: "success", good: "secondary", fair: "warning", poor: "destructive" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Assets" description="Manage school assets" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total</CardTitle>
            <InventoryIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{assets.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Available</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{available.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Assigned</CardTitle>
            <InventoryIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{assigned.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Maintenance</CardTitle>
            <BuildIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{maintenance.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="assets" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="assets">Assets</TabsTrigger><TabsTrigger value="categories">Categories</TabsTrigger></TabsList>

        <TabsContent value="assets">
          <Card>
            <CardHeader><CardTitle>Assets</CardTitle><CardDescription>{assets.length} assets</CardDescription></CardHeader>
            <CardContent>
              {assets.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Serial</TableHead><TableHead>Category</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Condition</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {assets.slice(0, 15).map((a) => (
                      <TableRow key={a.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{a.asset_name}</TableCell>
                        <TableCell>{a.serial_number || "-"}</TableCell>
                        <TableCell>{a.asset_categories?.category_name || "-"}</TableCell>
                        <TableCell>{a.location || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[a.status || ""]}>{a.status || "-"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={conditionColors[a.condition || ""]}>{a.condition || "-"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><InventoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No assets</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories">
          <Card>
            <CardHeader><CardTitle>Categories</CardTitle><CardDescription>{typedCategories.length} categories</CardDescription></CardHeader>
            <CardContent>
              {typedCategories.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedCategories.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{c.category_name}</TableCell>
                        <TableCell>{c.description || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><CategoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No categories</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
