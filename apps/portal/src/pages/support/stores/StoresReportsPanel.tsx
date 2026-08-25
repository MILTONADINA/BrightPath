import BarChartIcon from '@mui/icons-material/BarChart';
import SwapVertIcon from '@mui/icons-material/SwapVert';
import WarningIcon from '@mui/icons-material/Warning';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { toast } from 'sonner';
import type { StoreItem } from '@/hooks/useStores';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TabsContent } from '@/components/ui/tabs';
import { exportReorderReport, exportStockValuationReport } from './storesReports';

interface StoresReportsPanelProps {
  inventory: StoreItem[] | undefined;
  isLoading: boolean;
  error: unknown;
}

export function StoresReportsPanel({ inventory, isLoading, error }: StoresReportsPanelProps) {
  const complete = !!inventory && !isLoading && !error;
  const hasInventory = complete && inventory.length > 0;
  const exportValuation = () => {
    if (!hasInventory) return;
    exportStockValuationReport(inventory);
    toast.success('Stock valuation report exported');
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
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
            <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }} disabled={!hasInventory} onClick={exportValuation}>
              <BarChartIcon sx={{ height: 24, width: 24, mb: 1 }} />Stock Valuation
            </Button>
            <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }} disabled title="Complete movement export is not available yet">
              <SwapVertIcon sx={{ height: 24, width: 24, mb: 1 }} />Movement Report
            </Button>
            <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }} disabled={!hasInventory} onClick={exportReorder}>
              <WarningIcon sx={{ height: 24, width: 24, mb: 1 }} />Reorder Report
            </Button>
          </Box>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
