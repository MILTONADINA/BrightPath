import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Box } from "@mui/material";

// R57: bound to the REAL shape returned by GET /finance/plan-instances
// (finance-subscriptions.service.listPlanInstances): it maps the plan_instances
// columns to { id, tenant_id, plan_id, plan_name, start_date, end_date, status }.
// The prior card read effective_date / monthly_price / annual_price / cadence /
// template_snapshot.{name,features,parameters} — NONE of which that endpoint
// returns — so it crashed (template_snapshot.features on undefined, then
// format(new Date(effective_date)) on undefined) whenever a plan instance
// existed. (Pricing/feature detail is not exposed by the list endpoint.)
type PlanInstance = {
  id: string;
  plan_name?: string | null;
  status?: string | null;
  start_date?: string | null;
  end_date?: string | null;
};

function fmtDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : format(d, "MMM dd, yyyy");
}

export function SubscriptionPlanCard({ plan }: { plan: PlanInstance }) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "default";
      case "trial":
        return "secondary";
      case "suspended":
        return "destructive";
      case "cancelled":
        return "outline";
      default:
        return "outline";
    }
  };

  const status = plan.status ?? "active";

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>{plan.plan_name || "Subscription Plan"}</CardTitle>
            <CardDescription>Current subscription plan</CardDescription>
          </div>
          <Badge variant={getStatusColor(status)}>{status}</Badge>
        </Box>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Billing dates */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            <Box component="span" sx={{ color: 'text.secondary' }}>Started:</Box>
            <Box component="span" sx={{ fontWeight: 500 }}>{fmtDate(plan.start_date)}</Box>
          </Box>
          {plan.end_date && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
              <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              <Box component="span" sx={{ color: 'text.secondary' }}>Ends:</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{fmtDate(plan.end_date)}</Box>
            </Box>
          )}
        </Box>

        {/* Actions */}
        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Button variant="outline" sx={{ width: '100%' }}>
            View Plan Details
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
