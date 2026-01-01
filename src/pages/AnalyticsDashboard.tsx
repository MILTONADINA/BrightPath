import { useState } from 'react';
import DownloadIcon from "@mui/icons-material/Download";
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

export default function AnalyticsDashboard() {
    const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
        from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        to: new Date(),
    });

    return (
        <div className="space-y-6 p-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Analytics Dashboard</h1>
                    <p className="text-muted-foreground">
                        Track onboarding, user engagement, and payment performance
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" className="w-[280px] justify-start text-left font-normal">
                                <CalendarIcon className="mr-2 h-4 w-4" />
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
                        <PopoverContent className="w-auto p-0" align="end">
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
                    <Button variant="outline">
                        <DownloadIcon className="mr-2 h-4 w-4" />
                        Export
                    </Button>
                </div>
            </div>

            {/* Analytics Tabs */}
            <Tabs defaultValue="onboarding" className="space-y-6">
                <TabsList className="grid w-full grid-cols-3 lg:w-[600px]">
                    <TabsTrigger value="onboarding">Onboarding</TabsTrigger>
                    <TabsTrigger value="engagement">Engagement</TabsTrigger>
                    <TabsTrigger value="payments">Payments</TabsTrigger>
                </TabsList>

                <TabsContent value="onboarding" className="space-y-6">
                    <OnboardingFunnel startDate={dateRange.from} endDate={dateRange.to} />
                </TabsContent>

                <TabsContent value="engagement" className="space-y-6">
                    <EngagementDashboard days={Math.ceil((dateRange.to.getTime() - dateRange.from.getTime()) / (1000 * 60 * 60 * 24))} />
                </TabsContent>

                <TabsContent value="payments" className="space-y-6">
                    <PaymentInsights startDate={dateRange.from} endDate={dateRange.to} />
                </TabsContent>
            </Tabs>

            {/* Quick Stats */}
            <Card>
                <CardHeader>
                    <CardTitle>Quick Actions</CardTitle>
                    <CardDescription>Common analytics tasks and reports</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-3">
                    <Button variant="outline" className="justify-start">
                        📊 Download Funnel Report
                    </Button>
                    <Button variant="outline" className="justify-start">
                        📈 Download Engagement Report
                    </Button>
                    <Button variant="outline" className="justify-start">
                        💰 Download Payment Report
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
