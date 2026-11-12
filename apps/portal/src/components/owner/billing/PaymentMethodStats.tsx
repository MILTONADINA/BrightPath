import type { SvgIconProps } from "@mui/material/SvgIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { CHART_COLORS } from "@/lib/chart-colors";
import { Payment } from "@/types/common";
import { Box } from "@mui/material";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import BusinessIcon from "@mui/icons-material/Business";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import { formatFeeAggregate } from "@/lib/fee-currency";
import { resolveSubscriptionAggregateCurrency } from "@/lib/subscription-currency";
import { exactMoneyDisplayNumber, sumExactMoney } from "@/lib/exact-money";

interface PaymentMethodStatsProps {
  payments?: Array<Payment & { currency?: string | null }>;
}

export function PaymentMethodStats({ payments = [] }: PaymentMethodStatsProps) {
  const aggregateCurrency = resolveSubscriptionAggregateCurrency(payments);
  const formatSubscriptionMoney = (amount: unknown) =>
    formatFeeAggregate(amount, aggregateCurrency);
  // Group payments by method
  const methodStats = payments.reduce((acc: Record<string, string>, payment: Payment) => {
    const method = payment.method || "unknown";
    acc[method] = sumExactMoney(
      [acc[method] ?? "0.00", payment.amount],
      "payment method amount",
    );
    return acc;
  }, {});

  const chartData = Object.entries(methodStats).map(([method, amount]) => ({
    name: method.replace(/_/g, " ").toUpperCase(),
    value: exactMoneyDisplayNumber(amount) ?? 0,
    exactAmount: amount,
  }));

  const COLORS = CHART_COLORS;

  const methodIcons: Record<string, React.ComponentType<SvgIconProps>> = {
    mpesa: SmartphoneIcon,
    bank_transfer: BusinessIcon,
    card: CreditCardIcon,
    cash: AccountBalanceWalletIcon,
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment Methods</CardTitle>
        <CardDescription>
          Distribution of payments by method
        </CardDescription>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <Box sx={{ textAlign: 'center', color: 'text.secondary', py: 6 }}>
            No payment data available
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  outerRadius={80}
                  fill="hsl(var(--primary))"
                  dataKey="value"
                  label={({ name, percent }) =>
                    `${name} ${(percent * 100).toFixed(0)}%`
                  }
                >
                  {chartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={COLORS[entry.name.toLowerCase().replace(" ", "_") as keyof typeof COLORS] || COLORS.unknown}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number) => formatSubscriptionMoney(value)}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Method Details */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {Object.entries(methodStats).map(([method, amount]) => {
                const Icon = methodIcons[method] || AccountBalanceWalletIcon;
                const color = COLORS[method as keyof typeof COLORS] || COLORS.unknown;

                return (
                  <Box
                    key={method}
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
                  >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Box sx={{ p: 1, borderRadius: '50%', bgcolor: 'grey.100', color }}>
                        <Icon sx={{ height: 16, width: 16 }} />
                      </Box>
                      <Box component="span" sx={{ fontWeight: 500, textTransform: 'capitalize' }}>
                        {method.replace(/_/g, " ")}
                      </Box>
                    </Box>
                    <Box component="span" sx={{ fontWeight: 600 }}>
                      {formatSubscriptionMoney(amount)}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
