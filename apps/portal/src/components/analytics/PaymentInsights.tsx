import Box from "@mui/material/Box";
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
                <CardContent sx={{ p: 6, textAlign: 'center' }}>
                    <Box sx={{  height: 32, width: 32, border: 4, borderColor: 'primary.main', borderTop: '4px solid transparent', borderRadius: '50%', mx: 'auto' ,  animation: 'spin 1s linear infinite'  }} />
                    <Box component="p" sx={{ mt: 2, color: 'text.secondary' }}>Loading payment analytics...</Box>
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
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Summary Cards */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Revenue</CardTitle>
                        <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatCurrency(total_revenue)}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>From {total_transactions} transactions</Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Success Rate</CardTitle>
                        {success_rate >= 95 ? (
                            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                        ) : (
                            <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
                        )}
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: success_rate >= 95 ? 'success.main' : 'warning.main' }}>
                            {success_rate.toFixed(1)}%
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {success_rate >= 95 ? 'Excellent' : 'Needs attention'}
                        </Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Transactions</CardTitle>
                        <CreditCardIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatNumber(total_transactions)}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Processed payments</Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Failed</CardTitle>
                        <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{failed_transactions}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Require investigation</Box>
                    </CardContent>
                </Card>
            </Box>

            {/* Charts */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' } }}>
                {/* Revenue by Gateway - Pie Chart */}
                <Card>
                    <CardHeader>
                        <CardTitle>Revenue by Payment Gateway</CardTitle>
                        <CardDescription>Distribution of revenue across payment methods</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={300}>
                            <PieChart>
                                <Pie data={pieData} cx="50%" cy="50%" labelLine={false}
                                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                                    outerRadius={80} fill="#8884d8" dataKey="value">
                                    {pieData.map((entry, index) => (
                                        <Cell key={`cell-${entry.name}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip formatter={(value: number) => formatCurrency(value)}
                                    contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))' }} />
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
                                <Tooltip formatter={(value: number) => `${value.toFixed(1)}%`}
                                    contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))' }} />
                                <Bar dataKey="success_rate" fill="#10b981">
                                    {by_gateway.map((entry, _index) => (
                                        <Cell key={`cell-${entry.gateway_name}`} fill={entry.success_rate >= 95 ? '#10b981' : '#f59e0b'} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            </Box>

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
                            <Tooltip labelFormatter={date => new Date(date).toLocaleDateString()}
                                contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))' }} />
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
                    <Box sx={{ overflowX: 'auto' }}>
                        <Box component="table" sx={{ width: '100%', fontSize: '0.875rem' }}>
                            <Box component="thead">
                                <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                                    <Box component="th" sx={{ textAlign: 'left', py: 1 }}>Gateway</Box>
                                    <Box component="th" sx={{ textAlign: 'right', py: 1 }}>Revenue</Box>
                                    <Box component="th" sx={{ textAlign: 'right', py: 1 }}>Transactions</Box>
                                    <Box component="th" sx={{ textAlign: 'right', py: 1 }}>Avg. Value</Box>
                                    <Box component="th" sx={{ textAlign: 'right', py: 1 }}>Success Rate</Box>
                                </Box>
                            </Box>
                            <Box component="tbody">
                                {by_gateway.map((gateway) => (
                                    <Box component="tr" key={gateway.gateway_name} sx={{ borderBottom: 1, borderColor: 'divider' }}>
                                        <Box component="td" sx={{ py: 1, fontWeight: 500 }}>{gateway.gateway_name}</Box>
                                        <Box component="td" sx={{ textAlign: 'right' }}>{formatCurrency(gateway.revenue)}</Box>
                                        <Box component="td" sx={{ textAlign: 'right' }}>{gateway.transaction_count}</Box>
                                        <Box component="td" sx={{ textAlign: 'right' }}>{formatCurrency(gateway.avg_transaction_value)}</Box>
                                        <Box component="td" sx={{ textAlign: 'right' }}>
                                            <Box component="span" sx={{ color: gateway.success_rate >= 95 ? 'success.main' : 'warning.main' }}>
                                                {gateway.success_rate.toFixed(1)}%
                                            </Box>
                                        </Box>
                                    </Box>
                                ))}
                            </Box>
                        </Box>
                    </Box>
                </CardContent>
            </Card>
        </Box>
    );
}
