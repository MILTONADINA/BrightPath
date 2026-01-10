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
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Asset { id: string; asset_name: string; serial_number?: string; status?: string; condition?: string; location?: string; purchase_date?: string; asset_categories?: { category_name?: string } }
interface AssetCategory { id: string; category_name: string; description?: string }

export default function AssetsDashboard() {
  const { t } = useTranslation('pages');
  const { data: assetsResp, isLoading, error: assetsRespError } = useAssets();
  const { data: categories, error: categoriesError } = useAssetCategories();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
  const assets = ((assetsResp as { data?: Asset[] })?.data || []) as Asset[];
  const typedCategories = (categories || []) as AssetCategory[];
  const available = assets.filter(a => a.status === "available");
  const assigned = assets.filter(a => a.status === "assigned");
  const maintenance = assets.filter(a => a.status === "maintenance");

  const statusColors: Record<string, string> = { available: "bg-green-100 text-green-800", assigned: "bg-blue-100 text-blue-800", maintenance: "bg-yellow-100 text-yellow-800", retired: "bg-gray-100 text-gray-800" };
  const conditionColors: Record<string, string> = { excellent: "bg-green-100 text-green-800", good: "bg-blue-100 text-blue-800", fair: "bg-yellow-100 text-yellow-800", poor: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Assets" description="Manage school assets" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <InventoryIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{assets.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{available.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Assigned</CardTitle>
            <InventoryIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{assigned.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Maintenance</CardTitle>
            <BuildIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{maintenance.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="assets" className="space-y-4">
        <TabsList><TabsTrigger value="assets">Assets</TabsTrigger><TabsTrigger value="categories">Categories</TabsTrigger></TabsList>

        <TabsContent value="assets">
          <Card>
            <CardHeader><CardTitle>Assets</CardTitle><CardDescription>{assets.length} assets</CardDescription></CardHeader>
            <CardContent>
              {assets.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Serial</TableHead><TableHead>Category</TableHead><TableHead>Location</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Condition</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {assets.slice(0, 15).map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-medium">{a.asset_name}</TableCell>
                        <TableCell>{a.serial_number || "-"}</TableCell>
                        <TableCell>{a.asset_categories?.category_name || "-"}</TableCell>
                        <TableCell>{a.location || "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[a.status || ""] || ""}>{a.status || "-"}</Badge></TableCell>
                        <TableCell className="text-center"><Badge className={conditionColors[a.condition || ""] || ""}>{a.condition || "-"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><InventoryIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No assets</p></div>)}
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
                        <TableCell className="font-medium">{c.category_name}</TableCell>
                        <TableCell>{c.description || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><CategoryIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No categories</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
