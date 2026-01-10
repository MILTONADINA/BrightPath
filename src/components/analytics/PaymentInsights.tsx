import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { usePaymentAnalytics } from '@/hooks/usePaymentAnalytics';
import { PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { formatNumber } from '@/lib/utils/time';

interface PaymentInsightsProps {
    startDate?: Date;
    endDate?: Date;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export function PaymentInsights({ startDate, endDate }: PaymentInsightsProps) {
    const { data: paymentData, isLoading } = usePaymentAnalytics(startDate, endDate);

    if (isLoading) {
        return (
            <Card>
                <CardContent className="p-12 text-center">
                    <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
                    <p className="mt-4 text-muted-foreground">Loading payment analytics...</p>
                </CardContent>
            </Card>
        );
    }

    if (!paymentData) {
        return null;
    }

    const { total_revenue, total_transactions, success_rate, failed_transactions, by_gateway, trend } = paymentData;

    // Format currency
    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(amount);
    };

    // Prepare pie chart data
    const pieData = by_gateway.map(g => ({
        name: g.gateway_name,
        value: g.revenue,
        count: g.transaction_count,
    }));

    return (
        <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                        <AttachMoneyIcon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatCurrency(total_revenue)}</div>
                        <p className="text-xs text-muted-foreground">From {total_transactions} transactions</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
                        {success_rate >= 95 ? (
                            <TrendingUpIcon className="h-4 w-4 text-green-600" />
                        ) : (
                            <WarningIcon className="h-4 w-4 text-yellow-600" />
                        )}
                    </CardHeader>
                    <CardContent>
                        <div className={`text-2xl font-bold ${success_rate >= 95 ? 'text-green-600' : 'text-yellow-600'}`}>
                            {success_rate.toFixed(1)}%
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {success_rate >= 95 ? 'Excellent' : 'Needs attention'}
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Transactions</CardTitle>
                        <CreditCardIcon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatNumber(total_transactions)}</div>
                        <p className="text-xs text-muted-foreground">Processed payments</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Failed</CardTitle>
                        <WarningIcon className="h-4 w-4 text-red-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-red-600">{failed_transactions}</div>
                        <p className="text-xs text-muted-foreground">Require investigation</p>
                    </CardContent>
                </Card>
            </div>

            {/* Charts */}
            <div className="grid gap-4 md:grid-cols-2">
                {/* Revenue by Gateway - Pie Chart */}
                <Card>
                    <CardHeader>
                        <CardTitle>Revenue by Payment Gateway</CardTitle>
                        <CardDescription>Distribution of revenue across payment methods</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={300}>
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    cx="50%"
                                    cy="50%"
                                    labelLine={false}
                                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                                    outerRadius={80}
                                    fill="#8884d8"
                                    dataKey="value"
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell key={`cell-${entry.name}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    formatter={(value: number) => formatCurrency(value)}
                                    contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))' }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                {/* Gateway Performance - Bar Chart */}
                <Card>
                    <CardHeader>
                        <CardTitle>Gateway Success Rates</CardTitle>
                        <CardDescription>Transaction success rate by payment gateway</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={by_gateway}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="gateway_name" />
                                <YAxis domain={[0, 100]} />
                                <Tooltip
                                    formatter={(value: number) => `${value.toFixed(1)}%`}
                                    contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))' }}
                                />
                                <Bar dataKey="success_rate" fill="#10b981">
                                    {by_gateway.map((entry, index) => (
                                        <Cell key={`cell-${entry.gateway_name}`} fill={entry.success_rate >= 95 ? '#10b981' : '#f59e0b'} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            </div>

            {/* Revenue Trend */}
            <Card>
                <CardHeader>
                    <CardTitle>Revenue Trend</CardTitle>
                    <CardDescription>Daily revenue and transaction volume</CardDescription>
                </CardHeader>
                <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={trend}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" tickFormatter={date => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} />
                            <YAxis yAxisId="left" />
                            <YAxis yAxisId="right" orientation="right" />
                            <Tooltip
                                labelFormatter={date => new Date(date).toLocaleDateString()}
                                contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))' }}
                            />
                            <Legend />
                            <Line yAxisId="left" type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2} name="Revenue" />
                            <Line yAxisId="right" type="monotone" dataKey="transactions" stroke="#10b981" strokeWidth={2} name="Transactions" />
                        </LineChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            {/* Gateway Details Table */}
            <Card>
                <CardHeader>
                    <CardTitle>Gateway Performance Details</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b">
                                    <th className="text-left py-2">Gateway</th>
                                    <th className="text-right py-2">Revenue</th>
                                    <th className="text-right py-2">Transactions</th>
                                    <th className="text-right py-2">Avg. Value</th>
                                    <th className="text-right py-2">Success Rate</th>
                                </tr>
                            </thead>
                            <tbody>
                                {by_gateway.map((gateway) => (
                                    <tr key={gateway.gateway_name} className="border-b">
                                        <td className="py-2 font-medium">{gateway.gateway_name}</td>
                                        <td className="text-right">{formatCurrency(gateway.revenue)}</td>
                                        <td className="text-right">{gateway.transaction_count}</td>
                                        <td className="text-right">{formatCurrency(gateway.avg_transaction_value)}</td>
                                        <td className="text-right">
                                            <span className={gateway.success_rate >= 95 ? 'text-green-600' : 'text-yellow-600'}>
                                                {gateway.success_rate.toFixed(1)}%
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
