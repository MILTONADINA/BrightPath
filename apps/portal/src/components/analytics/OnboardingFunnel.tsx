import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PeopleIcon from "@mui/icons-material/People";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useOnboardingFunnelData } from '@/hooks/useOnboardingAnalytics';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { formatDuration } from '@/lib/utils/time';
import { ErrorState } from '@/components/shared/ErrorState';

interface OnboardingFunnelProps {
    startDate?: Date;
    endDate?: Date;
}

export function OnboardingFunnel({ startDate, endDate }: OnboardingFunnelProps) {
    const theme = useTheme();
    const { data: funnelData, isLoading, error, refetch } = useOnboardingFunnelData(startDate, endDate);

    if (isLoading) {
        return (
            <Card>
                <CardContent sx={{ p: 6, textAlign: 'center' }}>
                    <Box sx={{  height: 32, width: 32, border: 4, borderColor: 'primary.main', borderTop: '4px solid transparent', borderRadius: '50%', mx: 'auto' ,  animation: 'spin 1s linear infinite'  }} />
                    <Box component="p" sx={{ mt: 2, color: 'text.secondary' }}>Loading funnel data...</Box>
                </CardContent>
            </Card>
        );
    }

    if (error) {
        // INV-TRUTH-001: a rejected funnel read is not an absent funnel.
        return <ErrorState error={error} title="Failed to load onboarding funnel" retry={() => void refetch()} />;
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
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Summary Cards */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Started</CardTitle>
                        <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{total_started}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Onboarding attempts</Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completion Rate</CardTitle>
                        {overall_completion_rate >= 70 ? (
                            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                        ) : (
                            <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                        )}
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{overall_completion_rate.toFixed(1)}%</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {overall_completion_rate >= 70 ? 'Healthy conversion' : 'Needs improvement'}
                        </Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg. Time</CardTitle>
                        <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatDuration(avg_completion_time)}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>To complete onboarding</Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
                        <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                            {Math.round((total_started * overall_completion_rate) / 100)}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Successful completions</Box>
                    </CardContent>
                </Card>
            </Box>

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
                                            <Box sx={{ bgcolor: 'background.default', border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5, boxShadow: 3 }}>
                                                <Box component="p" sx={{ fontWeight: 500 }}>{data.name}</Box>
                                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'success.main' }}>Completed: {data.completed}</Box>
                                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>Abandoned: {data.abandoned}</Box>
                                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'primary.main' }}>
                                                    Conversion: {data.conversionRate}%
                                                </Box>
                                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                                    Avg. Time: {formatDuration(data.avgTime)}
                                                </Box>
                                            </Box>
                                        );
                                    }
                                    return null;
                                }}
                            />
                            <Legend />
                            <Bar dataKey="completed" fill={theme.palette.success.main} name="Completed" />
                            <Bar dataKey="abandoned" fill={theme.palette.error.main} name="Abandoned" />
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
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {dropOffData.map((item, index) => {
                            if (index === 0) return null;
                            const severity = item.dropOff > 30 ? 'high' : item.dropOff > 15 ? 'medium' : 'low';
                            return (
                                <Box key={item.step} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{item.step}</Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <Box sx={{ width: 192, bgcolor: 'grey.200', borderRadius: 999, height: 8 }}>
                                            <Box
                                                sx={{
                                                    height: 8,
                                                    borderRadius: 999,
                                                    bgcolor: severity === 'high' ? 'error.main' : severity === 'medium' ? 'warning.main' : 'success.main',
                                                    width: `${Math.min(item.dropOff, 100)}%`,
                                                }}
                                            />
                                        </Box>
                                        <Box
                                            component="span"
                                            sx={{
                                                fontSize: '0.875rem',
                                                fontWeight: 500,
                                                color: severity === 'high' ? 'error.main' : severity === 'medium' ? 'warning.main' : 'success.main'
                                            }}
                                        >
                                            {item.dropOff}%
                                        </Box>
                                    </Box>
                                </Box>
                            );
                        })}
                    </Box>
                    <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                        <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>Recommendations:</Box>
                        <Box component="ul" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                            {dropOffData.filter(d => d.dropOff > 30).length > 0 && (
                                <li>High drop-off detected. Consider simplifying or providing help text for these steps.</li>
                            )}
                            {avg_completion_time > 1800 && (
                                <li>Average completion time is long. Consider reducing required fields.</li>
                            )}
                            {overall_completion_rate < 70 && (
                                <li>Completion rate is below target. Review step complexity and user guidance.</li>
                            )}
                        </Box>
                    </Box>
                </CardContent>
            </Card>
        </Box>
    );
}

function formatStepName(stepName: string): string {
    return stepName
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}
