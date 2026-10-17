import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Badge } from "@/components/ui/badge";
import { format, addMonths } from "date-fns";
import { PlanInstance } from "@/types/common";
import { Box } from "@mui/material";
import { formatFeeAggregate, resolveNamedFeeCurrency } from "@/lib/fee-currency";
import { multiplyExactMoneyByInteger } from "@/lib/exact-money";

type CurrencyPlanInstance = PlanInstance & { currency?: string | null };

interface PaymentScheduleCardProps {
  subscription?: CurrencyPlanInstance;
}

export function PaymentScheduleCard({ subscription }: PaymentScheduleCardProps) {
  const planCurrency = resolveNamedFeeCurrency(subscription?.currency);
  const formatPlanMoney = (amount: unknown) =>
    formatFeeAggregate(amount, planCurrency);
  // Generate next 6 billing dates
  const upcomingBillings = Array.from({ length: 6 }, (_, i) => {
    const date = addMonths(new Date(), i + 1);
    return {
      date,
      amount: subscription?.monthly_price ?? "10000.00",
      status: i === 0 ? "upcoming" : "scheduled",
    };
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment Schedule</CardTitle>
        <CardDescription>
          Upcoming billing dates for your subscription
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* Current Billing Info */}
        <Box sx={{ p: 2, borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1, bgcolor: 'action.hover' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
              <Box component="span" sx={{ fontWeight: 500 }}>Current Billing Cycle</Box>
            </Box>
            <Badge>Active</Badge>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, fontSize: '0.875rem' }}>
            <div>
              <Box component="p" sx={{ color: 'text.secondary' }}>Start Date</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>{format(new Date(), "MMM d, yyyy")}</Box>
            </div>
            <div>
              <Box component="p" sx={{ color: 'text.secondary' }}>Next Billing</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>
                {format(addMonths(new Date(), 1), "MMM d, yyyy")}
              </Box>
            </div>
          </Box>
        </Box>

        {/* Upcoming Billings */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Upcoming Payments</Box>
          {upcomingBillings.map((billing, i) => (
            <Box
              key={i}
              sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{
                  p: 1, borderRadius: '50%',
                  bgcolor: billing.status === "upcoming" ? 'action.selected' : 'action.disabledBackground',
                  color: billing.status === "upcoming" ? 'primary.main' : 'text.secondary',
                }}>
                  <AccessTimeIcon sx={{ height: 16, width: 16 }} />
                </Box>
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    {format(billing.date, "MMMM d, yyyy")}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {billing.status === "upcoming" ? "Next payment" : "Scheduled"}
                  </Box>
                </div>
              </Box>
              <Box sx={{ textAlign: 'right' }}>
                <Box component="p" sx={{ fontWeight: 600 }}>
                  {formatPlanMoney(billing.amount)}
                </Box>
                {billing.status === "upcoming" && (
                  <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                    <AttachMoneyIcon sx={{ mr: 0.5, height: 12, width: 12 }} />
                    Auto-pay
                  </Badge>
                )}
              </Box>
            </Box>
          ))}
        </Box>

        {/* Annual Summary */}
        <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>
              Annual commitment (12 months)
            </Box>
            <Box component="span" sx={{ fontWeight: 700, fontSize: '1.125rem' }}>
              {formatPlanMoney(
                multiplyExactMoneyByInteger(
                  subscription?.monthly_price ?? "10000.00",
                  12,
                ),
              )}
            </Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
