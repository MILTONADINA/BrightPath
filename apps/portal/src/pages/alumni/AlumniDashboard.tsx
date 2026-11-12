/**
 * Enhanced Alumni Dashboard
 *
 * Complete alumni management with donations, employment, and events
 */

import { useState } from 'react';

import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import FavoriteIcon from "@mui/icons-material/Favorite";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WorkIcon from "@mui/icons-material/Work";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    useAlumni,
    useAlumniDonations,
    useAlumniDonationStats,
    useAlumniEvents,
    useAlumniStatistics,
} from '@/hooks/queries/useDocumentsAlumni';
import Box from "@mui/material/Box";
import { AlumniDirectory, DonationsTable, AlumniEvents, CareerNetworkList } from './AlumniTabContent';
import { RecordDonationDialog, CreateAlumniEventDialog } from './AlumniDialogs';
import { selectCareerNetwork } from '@/lib/api/alumni-mapper';
import type { AlumniDonationStats } from '@/lib/api/alumni-donation-stats';
import { formatStoredFeeMoney } from '@/lib/fee-currency';
import { formatCurrency as formatMoneyByCode } from '@/lib/utils';
import { AlumniOutcomeTilesSection } from './outcomes/AlumniOutcomeTilesSection';

/** Feature 49 FR-002: an absent record count is "Not reported", never 0. */
function recordCount(n: number | null | undefined): number | string {
    return typeof n === 'number' && Number.isFinite(n) ? n : 'Not reported';
}

/**
 * Same rule as pages/support/alumni/Dashboard.tsx: never stamp a currency the
 * backend did not report, and never sum across currencies (INV-MONEY-002).
 */
function donationTotalText(stats: AlumniDonationStats | undefined): string {
    if (!stats) return '…';
    const groups = stats.amountsByCurrency ?? [];
    if (stats.mixedCurrency && groups.length > 0) {
        return groups.map((g) => formatStoredFeeMoney(g.amount, g.currency)).join(' + ');
    }
    if (stats.totalAmount == null) return 'Amount unavailable';
    if (!stats.currency) return 'Currency not reported';
    return formatMoneyByCode(stats.totalAmount, stats.currency);
}

export function AlumniDashboardPage() {
    const [donationDialogOpen, setDonationDialogOpen] = useState(false);
    const [eventDialogOpen, setEventDialogOpen] = useState(false);

    const { data: alumni } = useAlumni({});
    const { data: donations } = useAlumniDonations({});
    const { data: donationStats } = useAlumniDonationStats(new Date().getFullYear());
    const { data: events } = useAlumniEvents({ isPublished: true });
    const { data: stats } = useAlumniStatistics();

    // Was `alumni.filter(a => a.is_willing_to_mentor)`. There is no such column
    // on the alumni table, so the predicate was undefined for every row and the
    // tab rendered its empty state however many alumni existed.
    const careerNetwork = selectCareerNetwork(alumni);
    const graduationDecades = Object.keys(stats?.byDecade ?? {}).length;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Alumni Network</Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>Manage alumni relations and engagement</Box>
                </div>
                <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button variant="outline" onClick={() => setEventDialogOpen(true)}>
                        <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                        Create Event
                    </Button>
                    <Button onClick={() => setDonationDialogOpen(true)}>
                        <FavoriteIcon sx={{ mr: 1, height: 16, width: 16 }} />
                        Record Donation
                    </Button>
                </Box>
            </Box>

            {/* Statistics */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', md: 'repeat(4, 1fr)' }, gap: 2 }}>
                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                            <PeopleIcon sx={{ height: 16, width: 16 }} />
                            Alumni records
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{recordCount(stats?.total)}</Box>
                        {/* Was "{stats.publicProfiles} public profiles" — there
                            is no is_public_profile column, and the backend
                            hard-codes publicProfiles: 0, so this line read
                            "0 public profiles" forever. byDecade IS computed
                            from real graduation_year rows. */}
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {stats
                                ? `across ${graduationDecades} graduation ${graduationDecades === 1 ? 'decade' : 'decades'}`
                                : 'Graduation decades not reported'}
                        </Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                            <AttachMoneyIcon sx={{ height: 16, width: 16 }} />
                            Donation records (total)
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                            {donationTotalText(donationStats)}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {recordCount(donationStats?.totalDonations)} donation records this year
                        </Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                            <WorkIcon sx={{ height: 16, width: 16 }} />
                            Career network records
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {/* Was `stats.mentors` — the backend reports mentors: 0
                            unconditionally because mentorship is not modelled,
                            so this card read 0 for every school forever. Counted
                            from the directory rows actually loaded, which is
                            exactly the list the Career Network tab below shows. */}
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{recordCount(alumni ? careerNetwork.length : undefined)}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            Contactable, with an employer on file
                        </Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                            <TrendingUpIcon sx={{ height: 16, width: 16 }} />
                            Recent graduate records
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{recordCount(stats?.recentGraduates)}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            Last 5 years
                        </Box>
                    </CardContent>
                </Card>
            </Box>

            <AlumniOutcomeTilesSection />

            {/* Main Content Tabs */}
            <Tabs defaultValue="directory">
                <TabsList>
                    <TabsTrigger value="directory">Alumni Directory</TabsTrigger>
                    <TabsTrigger value="donations">Donations</TabsTrigger>
                    <TabsTrigger value="events">Events</TabsTrigger>
                    <TabsTrigger value="career-network">Career Network</TabsTrigger>
                </TabsList>

                <TabsContent value="directory">
                    <AlumniDirectory alumni={alumni || []} />
                </TabsContent>

                <TabsContent value="donations">
                    <DonationsTable donations={donations || []} />
                </TabsContent>

                <TabsContent value="events">
                    <AlumniEvents events={events || []} />
                </TabsContent>

                <TabsContent value="career-network">
                    <CareerNetworkList alumni={careerNetwork} />
                </TabsContent>
            </Tabs>

            <RecordDonationDialog open={donationDialogOpen} onOpenChange={setDonationDialogOpen} />
            <CreateAlumniEventDialog open={eventDialogOpen} onOpenChange={setEventDialogOpen} />
        </Box>
    );
}
