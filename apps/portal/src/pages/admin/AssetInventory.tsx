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
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { formatStoredFeeMoney } from "@/lib/fee-currency";

import Box from "@mui/material/Box";

interface Asset { id: string; asset_name: string; serial_number?: string; status: string; condition: string; location?: string; purchase_date?: string; purchase_price?: number | string; asset_categories?: { category_name: string }; }
interface Category { id: string; category_name: string; }

export default function AssetInventory() {
  const { data: assetsResponse, isLoading, error, refetch: refetchAssets } = useAssets();
  const { data: categories, error: categoriesError, refetch: refetchCategories } = useAssetCategories();
  // INV-MONEY-001/INV-VERIFY-013: purchase_price has no row currency; every
  // inventory value is in the tenant's stored unit, never a literal dollar.
  const { currency } = useTenantConfig();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // INV-TRUTH-001: a category outage is not a real zero-category inventory,
  // just as an asset outage is not a real zero-value asset register.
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
  const assets = ((assetsResponse as { data?: Asset[] })?.data || []) as Asset[];
  const typedCategories = (categories || []) as Category[];

  const available = assets.filter(a => a.status === "available");
  const assigned = assets.filter(a => a.status === "assigned");
  const maintenance = assets.filter(a => a.status === "maintenance");
  // purchase_price is @db.Decimal(12,2) → serialized as a JSON STRING. Coerce
  // with Number() before summing, else `0 + "1500.00"` concatenates into a
  // garbage string that toLocaleString() then renders verbatim.
  const totalValue = assets.reduce((sum, a) => sum + Number(a.purchase_price || 0), 0);

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { available: "success", assigned: "secondary", maintenance: "warning", retired: "outline" };
  const conditionColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { excellent: "success", good: "secondary", fair: "warning", poor: "destructive" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Asset Inventory" description="Manage school assets and equipment" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Assets</CardTitle>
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
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{maintenance.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Value</CardTitle>
            <CategoryIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{formatStoredFeeMoney(totalValue, currency.code)}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Badge variant="outline">{typedCategories.length} Categories</Badge>
        {typedCategories.slice(0, 5).map(cat => <Badge key={cat.id} variant="secondary">{cat.category_name}</Badge>)}
      </Box>

      <Card>
        <CardHeader><CardTitle>Assets</CardTitle><CardDescription>{assets.length} items</CardDescription></CardHeader>
        <CardContent>
          {assets.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Serial #</TableHead><TableHead>Category</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Condition</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'right' }}>Value</TableHead></TableRow></TableHeader>
              <TableBody>
                {assets.slice(0, 50).map((asset) => (
                  <TableRow key={asset.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{asset.asset_name}</TableCell>
                    <TableCell>{asset.serial_number || "-"}</TableCell>
                    <TableCell>{asset.asset_categories?.category_name || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[asset.status]}>{asset.status}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={conditionColors[asset.condition]}>{asset.condition}</Badge></TableCell>
                    <TableCell>{asset.location || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>{asset.purchase_price ? formatStoredFeeMoney(asset.purchase_price, currency.code) : "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><InventoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No assets</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
