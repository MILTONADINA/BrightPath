import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PeopleIcon from "@mui/icons-material/People";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useOnboardingFunnelData } from '@/hooks/useOnboardingAnalytics';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import { formatDuration } from '@/lib/utils/time';

interface OnboardingFunnelProps {
    startDate?: Date;
    endDate?: Date;
}

export function OnboardingFunnel({ startDate, endDate }: OnboardingFunnelProps) {
    const { data: funnelData, isLoading } = useOnboardingFunnelData(startDate, endDate);

    if (isLoading) {
        return (
            <Card>
                <CardContent className="p-12 text-center">
                    <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
                    <p className="mt-4 text-muted-foreground">Loading funnel data...</p>
                </CardContent>
            </Card>
        );
    }

    if (!funnelData) {
        return null;
    }

    const { total_started, step_completion, overall_completion_rate, avg_completion_time } = funnelData;

    // Format data for chart
    const chartData = step_completion.map(step => ({
        name: formatStepName(step.step_name),
        completed: step.completed,
        abandoned: step.abandoned,
        conversionRate: step.conversion_rate,
        avgTime: step.avg_time_spent,
    }));

    // Calculate drop-off between steps
    const dropOffData = step_completion.map((step, index) => {
        if (index === 0) return { step: formatStepName(step.step_name), dropOff: 0 };
        const previous = step_completion[index - 1];
        const dropOff = ((previous.completed - step.completed) / previous.completed) * 100;
        return {
            step: formatStepName(step.step_name),
            dropOff: Math.round(dropOff * 10) / 10,
        };
    });

    return (
        <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Started</CardTitle>
                        <PeopleIcon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{total_started}</div>
                        <p className="text-xs text-muted-foreground">Onboarding attempts</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
                        {overall_completion_rate >= 70 ? (
                            <TrendingUpIcon className="h-4 w-4 text-green-600" />
                        ) : (
                            <TrendingDownIcon className="h-4 w-4 text-red-600" />
                        )}
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{overall_completion_rate.toFixed(1)}%</div>
                        <p className="text-xs text-muted-foreground">
                            {overall_completion_rate >= 70 ? 'Healthy conversion' : 'Needs improvement'}
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Avg. Time</CardTitle>
                        <AccessTimeIcon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatDuration(avg_completion_time)}</div>
                        <p className="text-xs text-muted-foreground">To complete onboarding</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Completed</CardTitle>
                        <TrendingUpIcon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            {Math.round((total_started * overall_completion_rate) / 100)}
                        </div>
                        <p className="text-xs text-muted-foreground">Successful completions</p>
                    </CardContent>
                </Card>
            </div>

            {/* Funnel Visualization */}
            <Card>
                <CardHeader>
                    <CardTitle>Onboarding Funnel</CardTitle>
                    <CardDescription>Step-by-step conversion rates and drop-offs</CardDescription>
                </CardHeader>
                <CardContent>
                    <ResponsiveContainer width="100%" height={400}>
                        <BarChart data={chartData} layout="horizontal">
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis type="number" />
                            <YAxis dataKey="name" type="category" width={150} />
                            <Tooltip
                                content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                        const data = payload[0].payload;
                                        return (
                                            <div className="bg-background border rounded-lg p-3 shadow-lg">
                                                <p className="font-medium">{data.name}</p>
                                                <p className="text-sm text-green-600">Completed: {data.completed}</p>
                                                <p className="text-sm text-red-600">Abandoned: {data.abandoned}</p>
                                                <p className="text-sm text-blue-600">
                                                    Conversion: {data.conversionRate}%
                                                </p>
                                                <p className="text-sm text-muted-foreground">
                                                    Avg. Time: {formatDuration(data.avgTime)}
                                                </p>
                                            </div>
                                        );
                                    }
                                    return null;
                                }}
                            />
                            <Legend />
                            <Bar dataKey="completed" fill="#10b981" name="Completed" />
                            <Bar dataKey="abandoned" fill="#ef4444" name="Abandoned" />
                        </BarChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            {/* Drop-off Analysis */}
            <Card>
                <CardHeader>
                    <CardTitle>Drop-off Analysis</CardTitle>
                    <CardDescription>Percentage of users dropping off at each step</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        {dropOffData.map((item, index) => {
                            if (index === 0) return null; // Skip first step (no previous step to compare)
                            const severity = item.dropOff > 30 ? 'high' : item.dropOff > 15 ? 'medium' : 'low';
                            return (
                                <div key={item.step} className="flex items-center justify-between">
                                    <span className="text-sm font-medium">{item.step}</span>
                                    <div className="flex items-center gap-2">
                                        <div className="w-48 bg-secondary rounded-full h-2">
                                            <div
                                                className={`h-2 rounded-full ${severity === 'high'
                                                        ? 'bg-red-600'
                                                        : severity === 'medium'
                                                            ? 'bg-yellow-600'
                                                            : 'bg-green-600'
                                                    }`}
                                                style={{ width: `${Math.min(item.dropOff, 100)}%` }}
                                            />
                                        </div>
                                        <span
                                            className={`text-sm font-medium ${severity === 'high'
                                                    ? 'text-red-600'
                                                    : severity === 'medium'
                                                        ? 'text-yellow-600'
                                                        : 'text-green-600'
                                                }`}
                                        >
                                            {item.dropOff}%
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <div className="mt-4 pt-4 border-t">
                        <h4 className="text-sm font-medium mb-2">Recommendations:</h4>
                        <ul className="text-sm text-muted-foreground space-y-1">
                            {dropOffData.filter(d => d.dropOff > 30).length > 0 && (
                                <li>• High drop-off detected. Consider simplifying or providing help text for these steps.</li>
                            )}
                            {avg_completion_time > 1800 && (
                                <li>• Average completion time is long. Consider reducing required fields.</li>
                            )}
                            {overall_completion_rate < 70 && (
                                <li>• Completion rate is below target. Review step complexity and user guidance.</li>
                            )}
                        </ul>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

function formatStepName(stepName: string): string {
    return stepName
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}
