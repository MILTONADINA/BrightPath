/**
 * Asset Inventory
 * Manage school assets and equipment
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
import { useAssets, useAssetCategories } from "@/hooks/useAssets";
import { useTranslation } from "react-i18next";

interface Asset { id: string; asset_name: string; serial_number?: string; status: string; condition: string; location?: string; purchase_date?: string; purchase_price?: number; asset_categories?: { category_name: string }; }
interface Category { id: string; category_name: string; }

export default function AssetInventory() {
  const { t } = useTranslation('pages');
  const { data: assetsResponse, isLoading, error: assetsResponseError } = useAssets();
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
  const assets = ((assetsResponse as { data?: Asset[] })?.data || []) as Asset[];
  const typedCategories = (categories || []) as Category[];

  const available = assets.filter(a => a.status === "available");
  const assigned = assets.filter(a => a.status === "assigned");
  const maintenance = assets.filter(a => a.status === "maintenance");
  const totalValue = assets.reduce((sum, a) => sum + (a.purchase_price || 0), 0);

  const statusColors: Record<string, string> = { available: "bg-green-100 text-green-800", assigned: "bg-blue-100 text-blue-800", maintenance: "bg-yellow-100 text-yellow-800", retired: "bg-gray-100 text-gray-800" };
  const conditionColors: Record<string, string> = { excellent: "bg-green-100 text-green-800", good: "bg-blue-100 text-blue-800", fair: "bg-yellow-100 text-yellow-800", poor: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Asset Inventory" description="Manage school assets and equipment" />

      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Assets</CardTitle>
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
            <BuildIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{maintenance.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Value</CardTitle>
            <CategoryIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">${totalValue.toLocaleString()}</div></CardContent>
        </Card>
      </div>

      <div className="flex gap-2 flex-wrap">
        <Badge variant="outline">{typedCategories.length} Categories</Badge>
        {typedCategories.slice(0, 5).map(cat => <Badge key={cat.id} variant="secondary">{cat.category_name}</Badge>)}
      </div>

      <Card>
        <CardHeader><CardTitle>Assets</CardTitle><CardDescription>{assets.length} items</CardDescription></CardHeader>
        <CardContent>
          {assets.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Serial #</TableHead><TableHead>Category</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Condition</TableHead><TableHead>Location</TableHead><TableHead className="text-right">Value</TableHead></TableRow></TableHeader>
              <TableBody>
                {assets.slice(0, 50).map((asset) => (
                  <TableRow key={asset.id}>
                    <TableCell className="font-medium">{asset.asset_name}</TableCell>
                    <TableCell>{asset.serial_number || "-"}</TableCell>
                    <TableCell>{asset.asset_categories?.category_name || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[asset.status] || ""}>{asset.status}</Badge></TableCell>
                    <TableCell className="text-center"><Badge className={conditionColors[asset.condition] || ""}>{asset.condition}</Badge></TableCell>
                    <TableCell>{asset.location || "-"}</TableCell>
                    <TableCell className="text-right">{asset.purchase_price ? `$${asset.purchase_price.toLocaleString()}` : "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><InventoryIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No assets</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
