import { useState } from 'react';
import DownloadIcon from "@mui/icons-material/Download";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { OnboardingFunnel } from '@/components/analytics/OnboardingFunnel';
import { EngagementDashboard } from '@/components/analytics/EngagementDashboard';
import { PaymentInsights } from '@/components/analytics/PaymentInsights';
import { format } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import { Box } from "@mui/material";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/useToast';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import {
    exportAllReports,
    exportFunnelReport,
    exportEngagementReport,
    exportPaymentReport,
} from '@/lib/analytics/exportReports';

export default function AnalyticsDashboard() {
    const { profile } = useAuth();
    const { toast } = useToast();
    const { locale, availability } = useTenantConfig();
    const tenantTimezone = availability === 'ready' ? locale.timezone : undefined;
    const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
        from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        to: new Date(),
    });
    const [exporting, setExporting] = useState<string | null>(null);

    const rangeDays = Math.max(
        1,
        Math.ceil((dateRange.to.getTime() - dateRange.from.getTime()) / (1000 * 60 * 60 * 24)),
    );

    const runExport = async (key: string, task: () => Promise<void>) => {
        setExporting(key);
        try {
            await task();
            toast({ title: 'Export complete', description: 'Your report has been downloaded.' });
        } catch (err) {
            toast({
                title: 'Export failed',
                description: err instanceof Error ? err.message : 'Could not export the report.',
                variant: 'destructive',
            });
        } finally {
            setExporting(null);
        }
    };

    const tenantId = profile?.tenant_id ?? '';
    const handleExportAll = () =>
        runExport('all', () => exportAllReports(tenantId, dateRange.from, dateRange.to, rangeDays, tenantTimezone));
    const handleExportFunnel = () =>
        runExport('funnel', () => exportFunnelReport(tenantId, dateRange.from, dateRange.to));
    const handleExportEngagement = () =>
        runExport('engagement', () => exportEngagementReport(rangeDays));
    const handleExportPayment = () => runExport('payment', () => exportPaymentReport(dateRange.from, dateRange.to, tenantTimezone));

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: { xs: 0, sm: 3 }, minWidth: 0 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                <div>
                    <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Analytics Dashboard</Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>
                        Track onboarding, user engagement, and payment performance
                    </Box>
                </div>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, maxWidth: '100%' }}>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" aria-label="Date range" sx={{ width: { xs: '100%', sm: '280px' }, maxWidth: '100%', minHeight: '48px', justifyContent: 'flex-start', textAlign: 'left', fontWeight: 400 }}>
                                <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} aria-hidden="true" />
                                {dateRange.from ? (
                                    dateRange.to ? (
                                        <>
                                            {format(dateRange.from, 'LLL dd, y')} - {format(dateRange.to, 'LLL dd, y')}
                                        </>
                                    ) : (
                                        format(dateRange.from, 'LLL dd, y')
                                    )
                                ) : (
                                    <span>Pick a date range</span>
                                )}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent sx={{ width: 'auto', p: 0 }} align="end">
                            <Calendar
                                initialFocus
                                mode="range"
                                defaultMonth={dateRange.from}
                                selected={{ from: dateRange.from, to: dateRange.to }}
                                onSelect={(range: DateRange | undefined) => {
                                    if (range?.from && range?.to) {
                                        setDateRange({ from: range.from, to: range.to });
                                    }
                                }}
                                numberOfMonths={2}
                            />
                        </PopoverContent>
                    </Popover>
                    <Button variant="outline" onClick={() => { void handleExportAll(); }} disabled={exporting !== null} sx={{ minHeight: '48px', minWidth: '48px' }}>
                        <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} aria-hidden="true" />
                        {exporting === 'all' ? 'Exporting…' : 'Export'}
                    </Button>
                </Box>
            </Box>

            {/* Analytics Tabs */}
            <Tabs defaultValue="onboarding" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <TabsList sx={{ display: 'grid', height: 'auto', width: { xs: '100%', lg: '600px' }, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                    <TabsTrigger value="onboarding" sx={{ minHeight: '48px', whiteSpace: 'normal' }}>Onboarding</TabsTrigger>
                    <TabsTrigger value="engagement" sx={{ minHeight: '48px', whiteSpace: 'normal' }}>Engagement</TabsTrigger>
                    <TabsTrigger value="payments" sx={{ minHeight: '48px', whiteSpace: 'normal' }}>Payments</TabsTrigger>
                </TabsList>

                <TabsContent value="onboarding" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <OnboardingFunnel startDate={dateRange.from} endDate={dateRange.to} />
                </TabsContent>

                <TabsContent value="engagement" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <EngagementDashboard days={Math.ceil((dateRange.to.getTime() - dateRange.from.getTime()) / (1000 * 60 * 60 * 24))} />
                </TabsContent>

                <TabsContent value="payments" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <PaymentInsights startDate={dateRange.from} endDate={dateRange.to} timezone={tenantTimezone} />
                </TabsContent>
            </Tabs>

            {/* Quick Stats */}
            <Card>
                <CardHeader>
                    <CardTitle>Quick Actions</CardTitle>
                    <CardDescription>Common analytics tasks and reports</CardDescription>
                </CardHeader>
                <CardContent sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(3, minmax(0, 1fr))' } }}>
                    <Button variant="outline" sx={{ justifyContent: 'flex-start', minHeight: '48px', whiteSpace: 'normal' }} onClick={() => { void handleExportFunnel(); }} disabled={exporting !== null}>
                        <span aria-hidden="true">📊</span> {exporting === 'funnel' ? 'Downloading…' : 'Download Funnel Report'}
                    </Button>
                    <Button variant="outline" sx={{ justifyContent: 'flex-start', minHeight: '48px', whiteSpace: 'normal' }} onClick={() => { void handleExportEngagement(); }} disabled={exporting !== null}>
                        <span aria-hidden="true">📈</span> {exporting === 'engagement' ? 'Downloading…' : 'Download Engagement Report'}
                    </Button>
                    <Button variant="outline" sx={{ justifyContent: 'flex-start', minHeight: '48px', whiteSpace: 'normal' }} onClick={() => { void handleExportPayment(); }} disabled={exporting !== null}>
                        <span aria-hidden="true">💰</span> {exporting === 'payment' ? 'Downloading…' : 'Download Payment Report'}
                    </Button>
                </CardContent>
            </Card>
        </Box>
    );
}
