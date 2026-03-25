/**
 * Enhanced Alumni Dashboard
 * 
 * Complete alumni management with donations, employment, and events
 */

import { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import FavoriteIcon from "@mui/icons-material/Favorite";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WorkIcon from "@mui/icons-material/Work";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    useAlumni,
    useAlumniDonations,
    useAlumniDonationStats,
    useAlumniEvents,
    useAlumniStatistics,
    useRecordAlumniDonation,
    useCreateAlumniEvent,
} from '@/hooks/queries/useDocumentsAlumni';
import { format } from 'date-fns';
import { toast } from 'sonner';
import Box from "@mui/material/Box";

type DonationType = 'monetary' | 'in_kind' | 'scholarship' | 'infrastructure';
type EventType = 'reunion' | 'networking' | 'fundraising' | 'mentorship' | 'social' | 'other';

interface AlumnusRecord {
    id: string;
    graduation_year?: number;
    current_occupation?: string;
    current_company?: string;
    current_location?: string;
    is_willing_to_mentor?: boolean;
    linkedin_url?: string;
    bio?: string;
    students?: { first_name?: string; last_name?: string };
}

interface DonationRecord {
    id: string;
    is_anonymous?: boolean;
    donation_type?: string;
    purpose?: string;
    currency?: string;
    amount?: number;
    donation_date?: string;
    alumni?: { students?: { first_name?: string; last_name?: string } };
}

interface EventRecord {
    id: string;
    title?: string;
    description?: string;
    event_type?: string;
    event_date?: string;
    location?: string;
}

export function AlumniDashboardPage() {
    const [donationDialogOpen, setDonationDialogOpen] = useState(false);
    const [eventDialogOpen, setEventDialogOpen] = useState(false);

    const { data: alumni } = useAlumni({});
    const { data: donations } = useAlumniDonations({});
    const { data: donationStats } = useAlumniDonationStats(new Date().getFullYear());
    const { data: events } = useAlumniEvents({ isPublished: true });
    const { data: stats } = useAlumniStatistics();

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
            <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2 }}>
                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                            <PeopleIcon sx={{ height: 16, width: 16 }} />
                            Total Alumni
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.total || 0}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {stats?.publicProfiles || 0} public profiles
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
                            Mentors Available
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.mentors || 0}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            Willing to mentor students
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
                    <TabsTrigger value="mentors">Mentors</TabsTrigger>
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

                <TabsContent value="mentors">
                    <MentorsList alumni={alumni?.filter(a => a.is_willing_to_mentor) || []} />
                </TabsContent>
            </Tabs>

            <RecordDonationDialog open={donationDialogOpen} onOpenChange={setDonationDialogOpen} />
            <CreateAlumniEventDialog open={eventDialogOpen} onOpenChange={setEventDialogOpen} />
        </Box>
    );
}

function AlumniDirectory({ alumni }: { alumni: AlumnusRecord[] }) {
    return (
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2 }}>
            {alumni.map((alumnus) => (
                <Card key={alumnus.id}>
                    <CardHeader>
                        <CardTitle sx={{ fontSize: '1.125rem' }}>
                            {alumnus.students?.first_name} {alumnus.students?.last_name}
                        </CardTitle>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Class of {alumnus.graduation_year}</Box>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                            {alumnus.current_occupation && (
                                <div>
                                    <Box component="span" sx={{ fontWeight: 500 }}>Occupation:</Box> {alumnus.current_occupation}
                                </div>
                            )}
                            {alumnus.current_company && (
                                <div>
                                    <Box component="span" sx={{ fontWeight: 500 }}>Company:</Box> {alumnus.current_company}
                                </div>
                            )}
                            {alumnus.current_location && (
                                <div>
                                    <Box component="span" sx={{ fontWeight: 500 }}>Location:</Box> {alumnus.current_location}
                                </div>
                            )}
                            {alumnus.is_willing_to_mentor && (
                                <Badge variant="secondary">Available for Mentorship</Badge>
                            )}
                        </Box>
                    </CardContent>
                </Card>
            ))}
        </Box>
    );
}

function DonationsTable({ donations }: { donations: DonationRecord[] }) {
    return (
        <Card>
            <CardContent sx={{ pt: 3 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {donations.map((donation) => (
                        <Box key={donation.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 2, borderRadius: '8px', border: 1, borderColor: 'divider' }}>
                            <Box sx={{ flex: 1 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                                    <Box component="h4" sx={{ fontWeight: 600 }}>
                                        {donation.is_anonymous ? 'Anonymous' :
                                            `${donation.alumni?.students?.first_name} ${donation.alumni?.students?.last_name}`}
                                    </Box>
                                    <Badge variant="outline">{donation.donation_type}</Badge>
                                </Box>
                                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                    {donation.purpose || 'General donation'}
                                </Box>
                            </Box>
                            <Box sx={{ textAlign: 'right' }}>
                                <Box sx={{ fontWeight: 700, fontSize: '1.125rem' }}>
                                    {donation.currency} {donation.amount.toLocaleString()}
                                </Box>
                                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                    {format(new Date(donation.donation_date), 'MMM dd, yyyy')}
                                </Box>
                            </Box>
                        </Box>
                    ))}
                </Box>
            </CardContent>
        </Card>
    );
}

function AlumniEvents({ events }: { events: EventRecord[] }) {
    return (
        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2 }}>
            {events.map((event) => (
                <Card key={event.id}>
                    <CardHeader>
                        <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span>{event.title}</span>
                            <Badge>{event.event_type}</Badge>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>{event.description}</Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.875rem' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                                {format(new Date(event.event_date), 'MMM dd, yyyy')}
                            </Box>
                            {event.location && (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <span>📍</span>
                                    {event.location}
                                </Box>
                            )}
                        </Box>
                    </CardContent>
                </Card>
            ))}
        </Box>
    );
}

function MentorsList({ alumni }: { alumni: AlumnusRecord[] }) {
    return (
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2 }}>
            {alumni.map((alumnus) => (
                <Card key={alumnus.id}>
                    <CardHeader>
                        <CardTitle sx={{ fontSize: '1.125rem' }}>
                            {alumnus.students?.first_name} {alumnus.students?.last_name}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                            <div><strong>Occupation:</strong> {alumnus.current_occupation}</div>
                            <div><strong>Company:</strong> {alumnus.current_company}</div>
                            {alumnus.linkedin_url && (
                                <a href={alumnus.linkedin_url} target="_blank" rel="noopener noreferrer" sx={{ color: 'primary.main' }}>
                                    LinkedIn Profile
                                </a>
                            )}
                            {alumnus.bio && (
                                <Box component="p" sx={{ color: 'text.secondary', mt: 1 }}>{alumnus.bio}</Box>
                            )}
                        </Box>
                    </CardContent>
                </Card>
            ))}
        </Box>
    );
}

function RecordDonationDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    const [formData, setFormData] = useState({
        alumni_id: '',
        amount: 0,
        currency: 'KES',
        donation_type: 'monetary' as DonationType,
        purpose: '',
        payment_method: '',
        payment_reference: '',
        donation_date: new Date().toISOString().split('T')[0],
        is_anonymous: false,
    });

    const recordMutation = useRecordAlumniDonation();

    const handleSubmit = async () => {
        await recordMutation.mutateAsync(formData);
        toast.success('Donation recorded successfully');
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Record Alumni Donation</DialogTitle>
                    <DialogDescription>Document a donation from an alumnus</DialogDescription>
                </DialogHeader>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Amount *</Label>
                            <Input
                                type="number"
                                value={formData.amount}
                                onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) })}
                            />
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Currency</Label>
                            <Input value={formData.currency} onChange={(e) => setFormData({ ...formData, currency: e.target.value })} />
                        </Box>
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Donation Type *</Label>
                        <Select value={formData.donation_type} onValueChange={(v) => setFormData({ ...formData, donation_type: v as DonationType })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="monetary">Monetary</SelectItem>
                                <SelectItem value="in_kind">In-Kind</SelectItem>
                                <SelectItem value="scholarship">Scholarship</SelectItem>
                                <SelectItem value="infrastructure">Infrastructure</SelectItem>
                            </SelectContent>
                        </Select>
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Purpose</Label>
                        <Textarea value={formData.purpose} onChange={(e) => setFormData({ ...formData, purpose: e.target.value })} />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Date</Label>
                        <Input type="date" value={formData.donation_date} onChange={(e) => setFormData({ ...formData, donation_date: e.target.value })} />
                    </Box>
                </Box>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={!formData.amount}>Record Donation</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function CreateAlumniEventDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        event_date: '',
        location: '',
        event_type: 'reunion' as EventType,
    });

    const createMutation = useCreateAlumniEvent();

    const handleSubmit = async () => {
        await createMutation.mutateAsync(formData);
        toast.success('Event created successfully');
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Create Alumni Event</DialogTitle>
                    <DialogDescription>Schedule a new alumni event</DialogDescription>
                </DialogHeader>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Event Title *</Label>
                        <Input value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Event Type</Label>
                        <Select value={formData.event_type} onValueChange={(v) => setFormData({ ...formData, event_type: v as EventType })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="reunion">Reunion</SelectItem>
                                <SelectItem value="networking">Networking</SelectItem>
                                <SelectItem value="fundraising">Fundraising</SelectItem>
                                <SelectItem value="mentorship">Mentorship</SelectItem>
                                <SelectItem value="social">Social</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                        </Select>
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Date *</Label>
                        <Input type="date" value={formData.event_date} onChange={(e) => setFormData({ ...formData, event_date: e.target.value })} />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Location</Label>
                        <Input value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Description</Label>
                        <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={3} />
                    </Box>
                </Box>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={!formData.title || !formData.event_date}>Create Event</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
