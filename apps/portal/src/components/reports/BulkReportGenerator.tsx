import Alert from "@mui/material/Alert";
import DescriptionIcon from "@mui/icons-material/Description";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { FeatureGate } from "@/components/ui/FeatureGate";

/** Feature 52 FR-020: the bulk export scope is not approved, so no export is offered. */
export function BulkReportGenerator() {
  return (
    <FeatureGate featureKey="custom_reports">
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.125rem' } }}>
            <DescriptionIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
            Bulk Report Card Generator
          </CardTitle>
          <CardDescription sx={{ fontSize: { md: '0.875rem' }, mt: { md: 0.5 } }}>
            Report cards for an entire class
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ p: { md: 3 } }}>
          <Alert severity="info">
            Bulk report card export is not available here. It waits for approval of what may be issued and exported.
          </Alert>
        </CardContent>
      </Card>
    </FeatureGate>
  );
}
