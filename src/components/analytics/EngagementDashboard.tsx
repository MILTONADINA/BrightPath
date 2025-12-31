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
    const { data: engagementData, isLoading } = useEngagementMetrics(days);
    const { dau, wau, mau } = useActiveUserMetrics();

    if (isLoading) {
        return (
            <Card>
                <CardContent className="p-12 text-center">
                    <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
                    <p className="mt-4 text-muted-foreground">Loading engagement data...</p>
                </CardContent>
            </Card>
        );
    }

    if (!engagementData || engagementData.length === 0) {
        return (
            <Card>
                <CardContent className="p-12 text-center">
                    <TimelineIcon className="h-12 w-12 mx-auto text-muted-foreground opacity-50" />
                    <p className="mt-4 text-muted-foreground">No engagement data available yet</p>
                </CardContent>
            </Card>
        );
    }

    // Calculate metrics
    const totalActiveUsers = engagementData.reduce((sum, d) => sum + d.active_users, 0);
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
        <div className="space-y-6">
            {/* Metric Cards */}
            <div className="grid gap-4 md:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">DAU</CardTitle>
                        <PeopleIcon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatNumber(dau)}</div>
                        <p className="text-xs text-muted-foreground">Daily active users</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">WAU</CardTitle>
                        <PeopleIcon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatNumber(wau)}</div>
                        <p className="text-xs text-muted-foreground">Weekly active users</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">MAU</CardTitle>
                        <PeopleIcon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatNumber(mau)}</div>
                        <p className="text-xs text-muted-foreground">Monthly active users</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">User Growth</CardTitle>
                        <TrendingUpIcon className={`h-4 w-4 ${userGrowth >= 0 ? 'text-green-600' : 'text-red-600'}`} />
                    </CardHeader>
                    <CardContent>
                        <div className={`text-2xl font-bold ${userGrowth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {userGrowth > 0 ? '+' : ''}
                            {userGrowth.toFixed(1)}%
                        </div>
                        <p className="text-xs text-muted-foreground">vs. previous week</p>
                    </CardContent>
                </Card>
            </div>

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
                                            <div className="bg-background border rounded-lg p-3 shadow-lg">
                                                <p className="font-medium">{data.date}</p>
                                                <p className="text-sm text-blue-600">Active: {data.activeUsers}</p>
                                                <p className="text-sm text-green-600">Engaged: {data.engagedUsers}</p>
                                                <p className="text-sm text-muted-foreground">Events: {data.events}</p>
                                            </div>
                                        );
                                    }
                                    return null;
                                }}
                            />
                            <Legend />
                            <Line
                                type="monotone"
                                dataKey="activeUsers"
                                stroke="#3b82f6"
                                strokeWidth={2}
                                name="Active Users"
                                dot={{ r: 3 }}
                            />
                            <Line
                                type="monotone"
                                dataKey="engagedUsers"
                                stroke="#10b981"
                                strokeWidth={2}
                                name="Engaged Users"
                                dot={{ r: 3 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            {/* Additional Metrics */}
            <div className="grid gap-4 md:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Engagement Rate</CardTitle>
                        <CardDescription>Percentage of active users who are engaged</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="text-4xl font-bold">{engagementRate.toFixed(1)}%</div>
                        <div className="mt-4">
                            <div className="w-full bg-secondary rounded-full h-3">
                                <div
                                    className="bg-primary h-3 rounded-full transition-all"
                                    style={{ width: `${Math.min(engagementRate, 100)}%` }}
                                />
                            </div>
                        </div>
                        <p className="text-sm text-muted-foreground mt-2">
                            {engagementRate >= 70
                                ? '✅ Great engagement!'
                                : engagementRate >= 50
                                    ? '⚠️ Room for improvement'
                                    : '❌ Needs attention'}
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Avg. Session Duration</CardTitle>
                        <CardDescription>Average time users spend in the system</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-2">
                            <AccessTimeIcon className="h-8 w-8 text-muted-foreground" />
                            <div className="text-4xl font-bold">
                                {Math.floor(avgSessionDuration / 60)}
                                <span className="text-2xl text-muted-foreground">m</span>
                                {avgSessionDuration % 60 > 0 && (
                                    <>
                                        {' '}
                                        {avgSessionDuration % 60}
                                        <span className="text-2xl text-muted-foreground">s</span>
                                    </>
                                )}
                            </div>
                        </div>
                        <p className="text-sm text-muted-foreground mt-4">
                            {avgSessionDuration > 600
                                ? '✅ High engagement time'
                                : avgSessionDuration > 300
                                    ? '⚠️ Moderate engagement'
                                    : '❌ Low engagement time'}
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Insights */}
            <Card>
                <CardHeader>
                    <CardTitle>Insights & Recommendations</CardTitle>
                </CardHeader>
                <CardContent>
                    <ul className="space-y-2 text-sm">
                        {userGrowth > 20 && <li className="text-green-600">✅ Strong user growth trend</li>}
                        {userGrowth < 0 && <li className="text-red-600">❌ User decline detected - investigate causes</li>}
                        {engagementRate < 50 && (
                            <li className="text-yellow-600">⚠️ Low engagement rate - consider improving onboarding UX</li>
                        )}
                        {avgSessionDuration < 300 && (
                            <li className="text-yellow-600">
                                ⚠️ Short session duration - users may be encountering friction
                            </li>
                        )}
                        {mau > 1000 && <li className="text-green-600">✅ Reached 1K+ monthly active users milestone</li>}
                    </ul>
                </CardContent>
            </Card>
        </div>
    );
}
