import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
/**
 * Network-Wide Analytics for Owner/Group Tenants
 * Inter-school comparison, aggregated reporting, and shared resources
 */

import BarChartIcon from "@mui/icons-material/BarChart";
import ShareIcon from "@mui/icons-material/Share";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useNetworkAnalyticsPage } from "@/hooks/useNetworkAnalyticsPage";
import { exportNetworkData } from "@/components/owner/ExcelExportButton";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { ComparisonTab, AggregatedTab, ResourcesTab } from "./NetworkAnalyticsTabs";
import { prodConsole } from "@/lib/production-logger";

export default function NetworkAnalytics() {
  const {
    dateRange,
    setDateRange,
    schools,
    schoolComparison,
    aggregatedReport,
    sharedResources,
    isLoading,
    resourcesLoading,
    comparisonError,
    reportError,
    resourcesError,
    refetchComparison,
    refetchReport,
    refetchResources,
  } = useNetworkAnalyticsPage();

  const handleExport = async (type: "comparison" | "report") => {
    if (!CLIENT_ROW_EXPORT_ADMITTED) return;
    try {
      // INV-TRUTH-001: never write a workbook from data that failed to load —
      // the toast is gone long before the operator opens the file.
      const failed = type === "comparison" ? comparisonError : reportError;
      if (failed) {
        toast.error("Cannot export: this data failed to load. Retry the load first.");
        return;
      }
      await exportNetworkData({ type, schoolComparison, aggregatedReport });
    } catch (error: unknown) {
      prodConsole.error("[NetworkAnalytics] Export failed:", error);
      toast.error("Failed to export network data. Please try again.");
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Network Analytics</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Inter-school comparison, aggregated reporting, and shared resources
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Input
              type="date"
              value={dateRange.start}
              onChange={(e) =>
                setDateRange({ ...dateRange, start: e.target.value })
              }
              sx={{ width: 160 }}
            />
            <Input
              type="date"
              value={dateRange.end}
              onChange={(e) =>
                setDateRange({ ...dateRange, end: e.target.value })
              }
              sx={{ width: 160 }}
            />
          </Box>
        </Box>
      </Box>

      <Tabs defaultValue="comparison" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="comparison">
            <BarChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Inter-School Comparison
          </TabsTrigger>
          <TabsTrigger value="aggregated">
            <TrendingUpIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Aggregated Report
          </TabsTrigger>
          <TabsTrigger value="resources">
            <ShareIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Shared Resources
          </TabsTrigger>
        </TabsList>

        <ComparisonTab
          isLoading={isLoading}
          schoolComparison={schoolComparison}
          onExport={() => { void handleExport("comparison"); }}
          error={comparisonError}
          onRetry={() => void refetchComparison()}
        />

        <AggregatedTab
          isLoading={isLoading}
          aggregatedReport={aggregatedReport}
          dateRange={dateRange}
          onExport={() => { void handleExport("report"); }}
          error={reportError}
          onRetry={() => void refetchReport()}
        />

        <ResourcesTab
          resourcesLoading={resourcesLoading}
          sharedResources={sharedResources}
          schools={schools}
          error={resourcesError}
          onRetry={() => void refetchResources()}
        />
      </Tabs>
    </Box>
  );
}
