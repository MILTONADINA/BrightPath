import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PeopleIcon from "@mui/icons-material/People";
import TimelineIcon from "@mui/icons-material/Timeline";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useEngagementMetrics, useActiveUserMetrics } from '@/hooks/useOnboardingAnalytics';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { formatNumber, calculatePercentageChange } from '@/lib/utils/time';

interface EngagementDashboardProps {
    days?: number;
}

export function EngagementDashboard({ days = 30 }: EngagementDashboardProps) {
    const theme = useTheme();
    const { data: engagementData, isLoading } = useEngagementMetrics(days);
    const { dau, wau, mau } = useActiveUserMetrics();

    if (isLoading) {
        return (
            <Card>
                <CardContent sx={{ p: 6, textAlign: 'center' }}>
                    <Box sx={{  height: 32, width: 32, border: 4, borderColor: 'primary.main', borderTop: '4px solid transparent', borderRadius: '50%', mx: 'auto' ,  animation: 'spin 1s linear infinite'  }} />
                    <Box component="p" sx={{ mt: 2, color: 'text.secondary' }}>Loading engagement data...</Box>
                </CardContent>
            </Card>
        );
    }

    if (!engagementData || engagementData.length === 0) {
        return (
            <Card>
                <CardContent sx={{ p: 6, textAlign: 'center' }}>
                    <TimelineIcon sx={{ height: 48, width: 48, mx: 'auto', color: 'text.secondary', opacity: 0.5 }} />
                    <Box component="p" sx={{ mt: 2, color: 'text.secondary' }}>No engagement data available yet</Box>
                </CardContent>
            </Card>
        );
    }

    // Calculate metrics
    const _totalActiveUsers = engagementData.reduce((sum, d) => sum + d.active_users, 0);
    const avgSessionDuration = Math.round(
        engagementData.reduce((sum, d) => sum + d.avg_session_duration, 0) / engagementData.length
    );

    // Get previous period for comparison
    const currentPeriodUsers = engagementData.slice(-7).reduce((sum, d) => sum + d.active_users, 0);
    const previousPeriodUsers = engagementData
        .slice(-14, -7)
        .reduce((sum, d) => sum + d.active_users, 0);
    const userGrowth = calculatePercentageChange(currentPeriodUsers, previousPeriodUsers);

    // Format data for chart
    const chartData = engagementData.map(d => ({
        date: new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        activeUsers: d.active_users,
        engagedUsers: d.engaged_users,
        events: d.total_events,
    }));

    // Calculate engagement rate
    const engagementRate =
        currentPeriodUsers > 0
            ? (engagementData.slice(-7).reduce((sum, d) => sum + d.engaged_users, 0) / currentPeriodUsers) * 100
            : 0;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Metric Cards */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>DAU</CardTitle>
                        <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatNumber(dau)}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Daily active users</Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>WAU</CardTitle>
                        <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatNumber(wau)}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Weekly active users</Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>MAU</CardTitle>
                        <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatNumber(mau)}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Monthly active users</Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>User Growth</CardTitle>
                        <TrendingUpIcon sx={{ height: 16, width: 16, color: userGrowth >= 0 ? 'success.main' : 'error.main' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: userGrowth >= 0 ? 'success.main' : 'error.main' }}>
                            {userGrowth > 0 ? '+' : ''}
                            {userGrowth.toFixed(1)}%
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>vs. previous week</Box>
                    </CardContent>
                </Card>
            </Box>

            {/* Engagement Chart */}
            <Card>
                <CardHeader>
                    <CardTitle>User Activity Trend</CardTitle>
                    <CardDescription>Daily active and engaged users over time</CardDescription>
                </CardHeader>
                <CardContent>
                    <ResponsiveContainer width="100%" height={350}>
                        <LineChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" />
                            <YAxis />
                            <Tooltip
                                content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                        const data = payload[0].payload;
                                        return (
                                            <Box sx={{ bgcolor: 'background.default', border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5, boxShadow: 3 }}>
                                                <Box component="p" sx={{ fontWeight: 500 }}>{data.date}</Box>
                                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'primary.main' }}>Active: {data.activeUsers}</Box>
                                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'success.main' }}>Engaged: {data.engagedUsers}</Box>
                                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Events: {data.events}</Box>
                                            </Box>
                                        );
                                    }
                                    return null;
                                }}
                            />
                            <Legend />
                            <Line
                                type="monotone"
                                dataKey="activeUsers"
                                stroke={theme.palette.info.main}
                                strokeWidth={2}
                                name="Active Users"
                                dot={{ r: 3 }}
                            />
                            <Line
                                type="monotone"
                                dataKey="engagedUsers"
                                stroke={theme.palette.success.main}
                                strokeWidth={2}
                                name="Engaged Users"
                                dot={{ r: 3 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            {/* Additional Metrics */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' } }}>
                <Card>
                    <CardHeader>
                        <CardTitle>Engagement Rate</CardTitle>
                        <CardDescription>Percentage of active users who are engaged</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '2.25rem', fontWeight: 700 }}>{engagementRate.toFixed(1)}%</Box>
                        <Box sx={{ mt: 2 }}>
                            <Box sx={{ width: '100%', bgcolor: 'grey.200', borderRadius: 999, height: 12 }}>
                                <Box
                                    sx={{ bgcolor: 'primary.main', height: 12, borderRadius: 999, transition: 'all 0.2s', width: `${Math.min(engagementRate, 100)}%` }}
                                />
                            </Box>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                            {engagementRate >= 70
                                ? 'Great engagement!'
                                : engagementRate >= 50
                                    ? 'Room for improvement'
                                    : 'Needs attention'}
                        </Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Avg. Session Duration</CardTitle>
                        <CardDescription>Average time users spend in the system</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <AccessTimeIcon sx={{ height: 32, width: 32, color: 'text.secondary' }} />
                            <Box sx={{ fontSize: '2.25rem', fontWeight: 700 }}>
                                {Math.floor(avgSessionDuration / 60)}
                                <Box component="span" sx={{ fontSize: '1.5rem', color: 'text.secondary' }}>m</Box>
                                {avgSessionDuration % 60 > 0 && (
                                    <>
                                        {' '}
                                        {avgSessionDuration % 60}
                                        <Box component="span" sx={{ fontSize: '1.5rem', color: 'text.secondary' }}>s</Box>
                                    </>
                                )}
                            </Box>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 2 }}>
                            {avgSessionDuration > 600
                                ? 'High engagement time'
                                : avgSessionDuration > 300
                                    ? 'Moderate engagement'
                                    : 'Low engagement time'}
                        </Box>
                    </CardContent>
                </Card>
            </Box>

            {/* Insights */}
            <Card>
                <CardHeader>
                    <CardTitle>Insights &amp; Recommendations</CardTitle>
                </CardHeader>
                <CardContent>
                    <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                        {userGrowth > 20 && <Box component="li" sx={{ color: 'success.main' }}>Strong user growth trend</Box>}
                        {userGrowth < 0 && <Box component="li" sx={{ color: 'error.main' }}>User decline detected - investigate causes</Box>}
                        {engagementRate < 50 && (
                            <Box component="li" sx={{ color: 'warning.main' }}>Low engagement rate - consider improving onboarding UX</Box>
                        )}
                        {avgSessionDuration < 300 && (
                            <Box component="li" sx={{ color: 'warning.main' }}>
                                Short session duration - users may be encountering friction
                            </Box>
                        )}
                        {mau > 1000 && <Box component="li" sx={{ color: 'success.main' }}>Reached 1K+ monthly active users milestone</Box>}
                    </Box>
                </CardContent>
            </Card>
        </Box>
    );
}
