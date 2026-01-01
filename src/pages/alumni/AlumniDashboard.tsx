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
        <div className="space-y-6 p-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold">Alumni Network</h1>
                    <p className="text-muted-foreground">Manage alumni relations and engagement</p>
                </div>
                <div className="space-x-2">
                    <Button variant="outline" onClick={() => setEventDialogOpen(true)}>
                        <CalendarTodayIcon className="mr-2 h-4 w-4" />
                        Create Event
                    </Button>
                    <Button onClick={() => setDonationDialogOpen(true)}>
                        <FavoriteIcon className="mr-2 h-4 w-4" />
                        Record Donation
                    </Button>
                </div>
            </div>

            {/* Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                            <PeopleIcon className="h-4 w-4" />
                            Total Alumni
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats?.total || 0}</div>
                        <p className="text-xs text-muted-foreground">
                            {stats?.publicProfiles || 0} public profiles
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                            <AttachMoneyIcon className="h-4 w-4" />
                            Total Donations
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            KES {(donationStats?.totalAmount || 0).toLocaleString()}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {donationStats?.totalDonations || 0} donations this year
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                            <WorkIcon className="h-4 w-4" />
                            Mentors Available
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats?.mentors || 0}</div>
                        <p className="text-xs text-muted-foreground">
                            Willing to mentor students
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                            <TrendingUpIcon className="h-4 w-4" />
                            Recent Graduates
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats?.recentGraduates || 0}</div>
                        <p className="text-xs text-muted-foreground">
                            Last 5 years
                        </p>
                    </CardContent>
                </Card>
            </div>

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
        </div>
    );
}

function AlumniDirectory({ alumni }: { alumni: AlumnusRecord[] }) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {alumni.map((alumnus) => (
                <Card key={alumnus.id}>
                    <CardHeader>
                        <CardTitle className="text-lg">
                            {alumnus.students?.first_name} {alumnus.students?.last_name}
                        </CardTitle>
                        <p className="text-sm text-muted-foreground">Class of {alumnus.graduation_year}</p>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2 text-sm">
                            {alumnus.current_occupation && (
                                <div>
                                    <span className="font-medium">Occupation:</span> {alumnus.current_occupation}
                                </div>
                            )}
                            {alumnus.current_company && (
                                <div>
                                    <span className="font-medium">Company:</span> {alumnus.current_company}
                                </div>
                            )}
                            {alumnus.current_location && (
                                <div>
                                    <span className="font-medium">Location:</span> {alumnus.current_location}
                                </div>
                            )}
                            {alumnus.is_willing_to_mentor && (
                                <Badge variant="secondary">Available for Mentorship</Badge>
                            )}
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}

function DonationsTable({ donations }: { donations: DonationRecord[] }) {
    return (
        <Card>
            <CardContent className="pt-6">
                <div className="space-y-3">
                    {donations.map((donation) => (
                        <div key={donation.id} className="flex items-start justify-between p-4 rounded-lg border">
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                    <h4 className="font-semibold">
                                        {donation.is_anonymous ? 'Anonymous' :
                                            `${donation.alumni?.students?.first_name} ${donation.alumni?.students?.last_name}`}
                                    </h4>
                                    <Badge variant="outline">{donation.donation_type}</Badge>
                                </div>
                                <div className="text-sm text-muted-foreground">
                                    {donation.purpose || 'General donation'}
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="font-bold text-lg">
                                    {donation.currency} {donation.amount.toLocaleString()}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    {format(new Date(donation.donation_date), 'MMM dd, yyyy')}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}

function AlumniEvents({ events }: { events: EventRecord[] }) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {events.map((event) => (
                <Card key={event.id}>
                    <CardHeader>
                        <CardTitle className="flex items-center justify-between">
                            <span>{event.title}</span>
                            <Badge>{event.event_type}</Badge>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground mb-4">{event.description}</p>
                        <div className="flex items-center gap-4 text-sm">
                            <div className="flex items-center gap-2">
                                <CalendarTodayIcon className="h-4 w-4" />
                                {format(new Date(event.event_date), 'MMM dd, yyyy')}
                            </div>
                            {event.location && (
                                <div className="flex items-center gap-2">
                                    <span>📍</span>
                                    {event.location}
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}

function MentorsList({ alumni }: { alumni: AlumnusRecord[] }) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {alumni.map((alumnus) => (
                <Card key={alumnus.id}>
                    <CardHeader>
                        <CardTitle className="text-lg">
                            {alumnus.students?.first_name} {alumnus.students?.last_name}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2 text-sm">
                            <div><strong>Occupation:</strong> {alumnus.current_occupation}</div>
                            <div><strong>Company:</strong> {alumnus.current_company}</div>
                            {alumnus.linkedin_url && (
                                <a href={alumnus.linkedin_url} target="_blank" rel="noopener noreferrer" className="text-blue-600">
                                    LinkedIn Profile
                                </a>
                            )}
                            {alumnus.bio && (
                                <p className="text-muted-foreground mt-2">{alumnus.bio}</p>
                            )}
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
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
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Amount *</Label>
                            <Input
                                type="number"
                                value={formData.amount}
                                onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Currency</Label>
                            <Input value={formData.currency} onChange={(e) => setFormData({ ...formData, currency: e.target.value })} />
                        </div>
                    </div>
                    <div className="space-y-2">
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
                    </div>
                    <div className="space-y-2">
                        <Label>Purpose</Label>
                        <Textarea value={formData.purpose} onChange={(e) => setFormData({ ...formData, purpose: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                        <Label>Date</Label>
                        <Input type="date" value={formData.donation_date} onChange={(e) => setFormData({ ...formData, donation_date: e.target.value })} />
                    </div>
                </div>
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
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label>Event Title *</Label>
                        <Input value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
                    </div>
                    <div className="space-y-2">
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
                    </div>
                    <div className="space-y-2">
                        <Label>Date *</Label>
                        <Input type="date" value={formData.event_date} onChange={(e) => setFormData({ ...formData, event_date: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                        <Label>Location</Label>
                        <Input value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                        <Label>Description</Label>
                        <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={3} />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={!formData.title || !formData.event_date}>Create Event</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
