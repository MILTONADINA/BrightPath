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
                            Total Alumni
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.total || 0}</Box>
                        {/* Was "{stats.publicProfiles} public profiles" — there
                            is no is_public_profile column, and the backend
                            hard-codes publicProfiles: 0, so this line read
                            "0 public profiles" forever. byDecade IS computed
                            from real graduation_year rows. */}
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            across {graduationDecades} graduation {graduationDecades === 1 ? 'decade' : 'decades'}
                        </Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                            <AttachMoneyIcon sx={{ height: 16, width: 16 }} />
                            Total Donations
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                            KES {(donationStats?.totalAmount || 0).toLocaleString()}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {donationStats?.totalDonations || 0} donations this year
                        </Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                            <WorkIcon sx={{ height: 16, width: 16 }} />
                            Career Network
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {/* Was `stats.mentors` — the backend reports mentors: 0
                            unconditionally because mentorship is not modelled,
                            so this card read 0 for every school forever. Counted
                            from the directory rows actually loaded, which is
                            exactly the list the Career Network tab below shows. */}
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{careerNetwork.length}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            Contactable, with an employer on file
                        </Box>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                            <TrendingUpIcon sx={{ height: 16, width: 16 }} />
                            Recent Graduates
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.recentGraduates || 0}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            Last 5 years
                        </Box>
                    </CardContent>
                </Card>
            </Box>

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
