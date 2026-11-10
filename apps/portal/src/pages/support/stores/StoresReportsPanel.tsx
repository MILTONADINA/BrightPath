import { CLIENT_ROW_EXPORT_ADMITTED } from '@/lib/release/clientRowExport';
import BarChartIcon from '@mui/icons-material/BarChart';
import SwapVertIcon from '@mui/icons-material/SwapVert';
import WarningIcon from '@mui/icons-material/Warning';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { toast } from 'sonner';
import type { StoreItem } from '@/hooks/useStores';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TabsContent } from '@/components/ui/tabs';
import { normalizeCurrencyCode } from '@/lib/fee-currency';
import { exportReorderReport, exportStockValuationReport } from './storesReports';

interface StoresReportsPanelProps {
  inventory: StoreItem[] | undefined;
  isLoading: boolean;
  error: unknown;
}

export function StoresReportsPanel({ inventory, isLoading, error }: StoresReportsPanelProps) {
  const tenantConfig = useTenantConfig();
  const complete = !!inventory && !isLoading && !error;
  const hasInventory = complete && inventory.length > 0;
  const currency = tenantConfig.availability === 'ready'
    ? normalizeCurrencyCode(tenantConfig.currency.code)
    : null;
  const hasValuationCurrency = currency !== null && currency !== 'XXX';
  const exportValuation = () => {
    if (!hasInventory || !hasValuationCurrency) return;
    try {
      exportStockValuationReport(inventory, currency);
      toast.success('Stock valuation report exported');
    } catch (exportError) {
      toast.error(
        exportError instanceof Error
          ? exportError.message
          : 'Stock valuation report is unavailable',
      );
    }
  };
  const exportReorder = () => {
    if (!hasInventory) return;
    exportReorderReport(inventory);
    toast.success('Reorder report exported');
  };

  return (
    <TabsContent value="reports">
      <Card>
        <CardHeader>
          <CardTitle>Inventory Reports</CardTitle>
          <CardDescription>Exports unlock only after the complete filtered inventory is loaded</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading && <Alert severity="info" sx={{ mb: 2 }}>Loading the complete inventory…</Alert>}
          {!!error && <Alert severity="error" sx={{ mb: 2 }}>Complete inventory unavailable. Refresh before exporting.</Alert>}
          {tenantConfig.availability === 'pending' && (
            <Alert severity="info" sx={{ mb: 2 }}>Loading the tenant currency…</Alert>
          )}
          {tenantConfig.availability !== 'pending' && !hasValuationCurrency && (
            <Alert severity="error" sx={{ mb: 2 }}>
              Tenant currency unavailable. Stock valuation cannot be exported.
            </Alert>
          )}
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
            {CLIENT_ROW_EXPORT_ADMITTED && (
            <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }} disabled={!hasInventory || !hasValuationCurrency} onClick={exportValuation}>
              <BarChartIcon sx={{ height: 24, width: 24, mb: 1 }} />Stock Valuation
            </Button>
            )}
            <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }} disabled title="Complete movement export is not available yet">
              <SwapVertIcon sx={{ height: 24, width: 24, mb: 1 }} />Movement Report
            </Button>
            {CLIENT_ROW_EXPORT_ADMITTED && (
            <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }} disabled={!hasInventory} onClick={exportReorder}>
              <WarningIcon sx={{ height: 24, width: 24, mb: 1 }} />Reorder Report
            </Button>
            )}
          </Box>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
