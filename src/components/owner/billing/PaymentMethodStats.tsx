import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import BusinessIcon from "@mui/icons-material/Business";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { CHART_COLORS } from "@/lib/chart-colors";
import { Payment } from "@/types/common";

interface PaymentMethodStatsProps {
  payments?: Payment[];
}

export function PaymentMethodStats({ payments = [] }: PaymentMethodStatsProps) {
  // Group payments by method
  const methodStats = payments.reduce((acc: Record<string, number>, payment: Payment) => {
    const method = payment.method || "unknown";
    acc[method] = (acc[method] || 0) + (payment.amount || 0);
    return acc;
  }, {});

  const chartData = Object.entries(methodStats).map(([method, amount]) => ({
    name: method.replace(/_/g, " ").toUpperCase(),
    value: amount as number,
  }));

  const COLORS = CHART_COLORS;

  const methodIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    mpesa: Smartphone,
    bank_transfer: Building2,
    card: CreditCard,
    cash: Wallet,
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
          <div className="text-center text-muted-foreground py-12">
            No payment data available
          </div>
        ) : (
          <div className="space-y-6">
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
                  formatter={(value: number) =>
                    new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(value)
                  }
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Method Details */}
            <div className="space-y-3">
              {Object.entries(methodStats).map(([method, amount]) => {
                const Icon = methodIcons[method] || Wallet;
                const color = COLORS[method as keyof typeof COLORS] || COLORS.unknown;

                return (
                  <div
                    key={method}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                  <div className="flex items-center gap-3">
                      <div className="p-2 rounded-full bg-muted" style={{ color }}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="font-medium capitalize">
                        {method.replace(/_/g, " ")}
                      </span>
                    </div>
                    <span className="font-semibold">
                      {new Intl.NumberFormat("en-KE", {
                        style: "currency",
                        currency: "KES",
                      }).format(amount as number)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
