import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useFinancialAnalytics, useRevenueChartData } from "@/hooks/useAnalytics";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { CreditCard, TrendingUp, DollarSign, AlertCircle } from "lucide-react";

export function FinancialAnalytics() {
  const { data: analytics, isLoading } = useFinancialAnalytics();
  const { data: revenueChartData } = useRevenueChartData();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <div className="h-4 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="h-8 bg-muted animate-pulse rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <div className="h-6 bg-muted animate-pulse rounded"></div>
          </CardHeader>
          <CardContent>
            <div className="h-64 bg-muted animate-pulse rounded"></div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const collectionRate = analytics?.totalRevenue && analytics?.pendingFees ? 
    ((analytics.totalRevenue / (analytics.totalRevenue + analytics.pendingFees)) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-success" />
              <p className="text-sm text-muted-foreground">Total Revenue</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-success">
              KES {(analytics?.totalRevenue || 0).toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground">
              All time collected
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-destructive" />
              <p className="text-sm text-muted-foreground">Pending Fees</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-destructive">
              KES {(analytics?.pendingFees || 0).toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground">
              Outstanding amount
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-warning" />
              <p className="text-sm text-muted-foreground">Collection Rate</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-warning">
              {collectionRate.toFixed(1)}%
            </p>
            <p className="text-xs text-muted-foreground">
              Payment efficiency
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-blue-500" />
              <p className="text-sm text-muted-foreground">Avg. Payment</p>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-blue-500">
              KES 15,000
            </p>
            <p className="text-xs text-muted-foreground">
              Per transaction
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Trend Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Monthly Revenue Trend</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={(revenueChartData?.labels || []).map((month, index) => ({
              month,
              revenue: revenueChartData?.datasets?.[0]?.data?.[index] || 0
            }))}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip formatter={(value) => [`KES ${value.toLocaleString()}`, 'Revenue']} />
              <Line type="monotone" dataKey="revenue" stroke="#10B981" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Payment Methods Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Methods</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Object.entries(analytics?.methodDistribution || {}).map(([method, count]) => (
              <div key={method} className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <p className="font-medium capitalize">{method.replace('_', ' ')}</p>
                  <p className="text-sm text-muted-foreground">
                    {count} transactions
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold">{count}</p>
                  <p className="text-xs text-muted-foreground">
                    {Object.values(analytics?.methodDistribution || {}).reduce((sum, c) => sum + c, 0) > 0 ? 
                      Math.round((count / Object.values(analytics?.methodDistribution || {}).reduce((sum, c) => sum + c, 0)) * 100) : 0}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Financial Summary */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Revenue Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm">Tuition Fees</span>
                <span className="text-sm font-medium">KES {(analytics?.totalRevenue || 0) * 0.7}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Activity Fees</span>
                <span className="text-sm font-medium">KES {(analytics?.totalRevenue || 0) * 0.15}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Exam Fees</span>
                <span className="text-sm font-medium">KES {(analytics?.totalRevenue || 0) * 0.1}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Transport</span>
                <span className="text-sm font-medium">KES {(analytics?.totalRevenue || 0) * 0.05}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Collection Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm">Collected</span>
                <span className="text-sm font-medium text-success">
                  KES {(analytics?.totalRevenue || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Pending</span>
                <span className="text-sm font-medium text-destructive">
                  KES {(analytics?.pendingFees || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Total Expected</span>
                <span className="text-sm font-medium">
                  KES {((analytics?.totalRevenue || 0) + (analytics?.pendingFees || 0)).toLocaleString()}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
