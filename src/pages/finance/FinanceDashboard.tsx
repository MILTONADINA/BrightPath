/**
 * Finance Dashboard
 * Fee management and collections
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, TrendingUp, AlertCircle, CheckCircle } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";

export default function FinanceDashboard() {
  const stats = [
    { label: "Total Collections", value: "KES 0", icon: DollarSign, color: "text-success" },
    { label: "Outstanding Fees", value: "KES 0", icon: AlertCircle, color: "text-destructive" },
    { label: "Invoices Sent", value: "0", icon: CheckCircle, color: "text-primary" },
    { label: "Collection Rate", value: "0%", icon: TrendingUp, color: "text-accent" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance Dashboard"
        description="Fee management and collections"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <Card key={index}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.label}
              </CardTitle>
              <stat.icon className={`h-5 w-5 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No recent transactions
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
