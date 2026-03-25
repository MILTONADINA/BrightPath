/**
 * Disciplinary Management Page
 * Complete implementation for managing student behavior incidents, hearings, and sanctions
 */

import { useState, useMemo } from 'react';
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import GavelIcon from "@mui/icons-material/Gavel";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    useIncidents,
    useCreateIncident,
    useUpdateIncident,
    useHearings,
    useSanctions,
    useDisciplinaryStats,
} from '@/hooks/useDisciplinary';
import { useStudents } from '@/hooks/useStudents';
import { useAuth } from '@/contexts/AuthContext';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { PageHeader } from '@/components/shared/PageHeader';
import { format } from 'date-fns';
import Box from "@mui/material/Box";

const INCIDENT_CATEGORIES = [
    'Bullying',
    'Fighting',
    'Vandalism',
    'Theft',
    'Cheating',
    'Truancy',
    'Insubordination',
    'Dress Code Violation',
    'Drug/Alcohol',
    'Other',
];

const SEVERITY_LEVELS = [
    { value: 'minor', label: 'Minor', color: 'bg-yellow-500' },
    { value: 'moderate', label: 'Moderate', color: 'bg-orange-500' },
    { value: 'major', label: 'Major', color: 'bg-red-500' },
    { value: 'severe', label: 'Severe', color: 'bg-red-700' },
];

const INCIDENT_STATUSES = [
    { value: 'reported', label: 'Reported' },
    { value: 'investigating', label: 'Under Investigation' },
    { value: 'resolved', label: 'Resolved' },
    { value: 'closed', label: 'Closed' },
];

interface IncidentFormData {
    student_id: string;
    incident_date: string;
    category: string;
    severity: string;
    description: string;
    location: string;
    witnesses: string;
}

interface Incident {
    id: string;
    student_id: string;
    incident_date: string;
    category: string;
    severity: string;
    description: string;
    location?: string;
    witnesses?: string;
    status: string;
    students?: { first_name?: string; last_name?: string };
}

export default function DisciplinaryManagement() {
    const { user } = useAuth();

    // Dialog states
    const [incidentDialogOpen, setIncidentDialogOpen] = useState(false);
    const [editingIncidentId, setEditingIncidentId] = useState<string | null>(null);
    const [viewingIncidentId, setViewingIncidentId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [severityFilter, setSeverityFilter] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');

    // Form state
    const [formData, setFormData] = useState<IncidentFormData>({
        student_id: '',
        incident_date: new Date().toISOString().split('T')[0],
        category: '',
        severity: 'minor',
        description: '',
        location: '',
        witnesses: '',
    });

    // Data hooks
    const { data: incidents, isLoading: incidentsLoading } = useIncidents({
        severity: severityFilter || undefined,
        status: statusFilter || undefined,
    });
    const { data: hearings } = useHearings({ upcoming: true });
    const { data: sanctions } = useSanctions({ active: true });
    const { data: stats, isLoading: statsLoading } = useDisciplinaryStats();
    const { data: students } = useStudents();

    // Mutations
    const createIncidentMutation = useCreateIncident();
    const updateIncidentMutation = useUpdateIncident();

    // Filter incidents by search query
    const filteredIncidents = useMemo(() => {
        if (!incidents) return [];
        if (!searchQuery) return incidents;

        const search = searchQuery.toLowerCase();
        return incidents.filter((incident) => {
            const studentName = incident.students
                ? `${incident.students.first_name} ${incident.students.last_name}`.toLowerCase()
                : '';
            return (
                studentName.includes(search) ||
                incident.category.toLowerCase().includes(search) ||
                incident.description.toLowerCase().includes(search)
            );
        });
    }, [incidents, searchQuery]);

    // Handlers
    const handleOpenCreateDialog = () => {
        setEditingIncidentId(null);
        setFormData({
            student_id: '',
            incident_date: new Date().toISOString().split('T')[0],
            category: '',
            severity: 'minor',
            description: '',
            location: '',
            witnesses: '',
        });
        setIncidentDialogOpen(true);
    };

    const handleEditIncident = (incident: Incident) => {
        setEditingIncidentId(incident.id);
        setFormData({
            student_id: incident.student_id,
            incident_date: incident.incident_date.split('T')[0],
            category: incident.category,
            severity: incident.severity,
            description: incident.description,
            location: incident.location || '',
            witnesses: incident.witnesses || '',
        });
        setIncidentDialogOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (editingIncidentId) {
            await updateIncidentMutation.mutateAsync({
                id: editingIncidentId,
                ...formData,
                reported_by: user?.id,
            });
        } else {
            await createIncidentMutation.mutateAsync({
                ...formData,
                reported_by: user?.id,
                status: 'reported',
            });
        }

        setIncidentDialogOpen(false);
    };

    const isSubmitting = createIncidentMutation.isPending || updateIncidentMutation.isPending;

    const getSeverityBadge = (severity: string) => {
        const level = SEVERITY_LEVELS.find((s) => s.value === severity);
        if (!level) return <Badge variant="secondary">{severity}</Badge>;

        return (
            <Badge className={`${level.color} text-white`}>
                {level.label}
            </Badge>
        );
    };

    const getStatusBadge = (status: string) => {
        const statusInfo = INCIDENT_STATUSES.find((s) => s.value === status);
        const variants: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
            reported: 'destructive',
            investigating: 'default',
            resolved: 'secondary',
            closed: 'outline',
        };

        return (
            <Badge variant={variants[status] || 'secondary'}>
                {statusInfo?.label || status}
            </Badge>
        );
    };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Disciplinary Management"
                description="Manage student behavior incidents, hearings, and sanctions"
                action={
                    <Button onClick={handleOpenCreateDialog}>
                        <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        Report Incident
                    </Button>
                }
            />

            {/* Stats Cards */}
            {statsLoading ? (
                <LoadingSpinner />
            ) : (
                <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
                    <Card>
                        <CardHeader sx={{ pb: 1 }}>
                            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                                Total Incidents
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <WarningIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
                                <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalIncidents || 0}</Box>
                            </Box>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader sx={{ pb: 1 }}>
                            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                                Pending Review
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <DescriptionIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                                <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                                    {incidents?.filter((i) => i.status === 'reported').length || 0}
                                </Box>
                            </Box>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader sx={{ pb: 1 }}>
                            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                                Active Sanctions
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <GavelIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
                                <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.activeSanctions || 0}</Box>
                            </Box>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader sx={{ pb: 1 }}>
                            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                                Upcoming Hearings
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <PeopleIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
                                <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.pendingHearings || 0}</Box>
                            </Box>
                        </CardContent>
                    </Card>
                </Box>
            )}

            {/* Main Content Tabs */}
            <Tabs defaultValue="incidents" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TabsList>
                    <TabsTrigger value="incidents">Incidents</TabsTrigger>
                    <TabsTrigger value="hearings">Hearings ({hearings?.length || 0})</TabsTrigger>
                    <TabsTrigger value="sanctions">Sanctions ({sanctions?.length || 0})</TabsTrigger>
                </TabsList>

                {/* Incidents Tab */}
                <TabsContent value="incidents">
                    <Card>
                        <CardHeader>
                            <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' } ,  display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 2 }}>
                                <div>
                                    <CardTitle>Behavior Incidents</CardTitle>
                                    <CardDescription>
                                        Track and manage student behavior incidents
                                    </CardDescription>
                                </div>
                                <Box sx={{ flexDirection: { sm: 'row' } ,  display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    <Box sx={{ position: 'relative' }}>
                                        <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
                                        <Input
                                            placeholder="Search incidents..."
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            sx={{ pl: 4.5, width: { sm: 256 } }}
                                        />
                                    </Box>
                                    <Select value={severityFilter || "all"} onValueChange={(value) => setSeverityFilter(value === "all" ? "" : value)}>
                                        <SelectTrigger sx={{ width: '140px' }}>
                                            <SelectValue placeholder="Severity" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All</SelectItem>
                                            {SEVERITY_LEVELS.map((level) => (
                                                <SelectItem key={level.value} value={level.value}>
                                                    {level.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Select value={statusFilter || "all"} onValueChange={(value) => setStatusFilter(value === "all" ? "" : value)}>
                                        <SelectTrigger sx={{ width: '140px' }}>
                                            <SelectValue placeholder="Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All</SelectItem>
                                            {INCIDENT_STATUSES.map((status) => (
                                                <SelectItem key={status.value} value={status.value}>
                                                    {status.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </Box>
                            </Box>
                        </CardHeader>
                        <CardContent>
                            {incidentsLoading ? (
                                <LoadingSpinner />
                            ) : filteredIncidents.length === 0 ? (
                                <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                                    <WarningIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                                    <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No incidents found</Box>
                                    <Box component="p" sx={{ mb: 2 }}>
                                        {searchQuery || severityFilter || statusFilter
                                            ? 'Try adjusting your filters'
                                            : 'No behavior incidents have been reported yet'}
                                    </Box>
                                    {!searchQuery && !severityFilter && !statusFilter && (
                                        <Button variant="outline" onClick={handleOpenCreateDialog}>
                                            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                            Report First Incident
                                        </Button>
                                    )}
                                </Box>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Date</TableHead>
                                            <TableHead>Student</TableHead>
                                            <TableHead>Category</TableHead>
                                            <TableHead>Severity</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredIncidents.map((incident) => (
                                            <TableRow key={incident.id}>
                                                <TableCell>
                                                    {format(new Date(incident.incident_date), 'MMM dd, yyyy')}
                                                </TableCell>
                                                <TableCell sx={{ fontWeight: 500 }}>
                                                    {incident.students
                                                        ? `${incident.students.first_name} ${incident.students.last_name}`
                                                        : '-'}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">{incident.category}</Badge>
                                                </TableCell>
                                                <TableCell>{getSeverityBadge(incident.severity)}</TableCell>
                                                <TableCell>{getStatusBadge(incident.status)}</TableCell>
                                                <TableCell sx={{ textAlign: 'right' }}>
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="ghost" size="icon">
                                                                <MoreVertIcon sx={{ height: 16, width: 16 }} />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem
                                                                onClick={() => setViewingIncidentId(incident.id)}
                                                            >
                                                                <VisibilityIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                                                View Details
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem onClick={() => handleEditIncident(incident)}>
                                                                <EditIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                                                Edit Incident
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Hearings Tab */}
                <TabsContent value="hearings">
                    <Card>
                        <CardHeader>
                            <CardTitle>Upcoming Hearings</CardTitle>
                            <CardDescription>Scheduled disciplinary hearings</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {hearings?.length === 0 ? (
                                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                                    <GavelIcon sx={{ height: 40, width: 40, mx: 'auto', mb: 1, opacity: 0.5 }} />
                                    <p>No upcoming hearings scheduled</p>
                                </Box>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Date</TableHead>
                                            <TableHead>Student</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Decision</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {hearings?.map((hearing) => (
                                            <TableRow key={hearing.id}>
                                                <TableCell>
                                                    {format(new Date(hearing.hearing_date), 'MMM dd, yyyy HH:mm')}
                                                </TableCell>
                                                <TableCell>{hearing.student_id}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">{hearing.status}</Badge>
                                                </TableCell>
                                                <TableCell>{hearing.decision || '-'}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Sanctions Tab */}
                <TabsContent value="sanctions">
                    <Card>
                        <CardHeader>
                            <CardTitle>Active Sanctions</CardTitle>
                            <CardDescription>Currently active disciplinary sanctions</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {sanctions?.length === 0 ? (
                                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                                    <DescriptionIcon sx={{ height: 40, width: 40, mx: 'auto', mb: 1, opacity: 0.5 }} />
                                    <p>No active sanctions</p>
                                </Box>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Student</TableHead>
                                            <TableHead>Type</TableHead>
                                            <TableHead>Start Date</TableHead>
                                            <TableHead>End Date</TableHead>
                                            <TableHead>Status</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {sanctions?.map((sanction) => (
                                            <TableRow key={sanction.id}>
                                                <TableCell>{sanction.student_id}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">{sanction.sanction_type}</Badge>
                                                </TableCell>
                                                <TableCell>
                                                    {format(new Date(sanction.start_date), 'MMM dd, yyyy')}
                                                </TableCell>
                                                <TableCell>
                                                    {sanction.end_date
                                                        ? format(new Date(sanction.end_date), 'MMM dd, yyyy')
                                                        : 'Indefinite'}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="destructive">{sanction.status}</Badge>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* Report Incident Dialog */}
            <Dialog open={incidentDialogOpen} onOpenChange={setIncidentDialogOpen}>
                <DialogContent sx={{ maxWidth: { sm: 'lg' }, maxHeight: '90vh', overflowY: 'auto' }}>
                    <DialogHeader>
                        <DialogTitle>
                            {editingIncidentId ? 'Edit Incident' : 'Report Behavior Incident'}
                        </DialogTitle>
                        <DialogDescription>
                            {editingIncidentId
                                ? 'Update incident details'
                                : 'Document a student behavior incident for review'}
                        </DialogDescription>
                    </DialogHeader>

                    <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {/* Student Selection */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="student_id">Student *</Label>
                            <Select
                                value={formData.student_id}
                                onValueChange={(value) => setFormData({ ...formData, student_id: value })}
                                required
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select student" />
                                </SelectTrigger>
                                <SelectContent>
                                    {students?.map((student) => (
                                        <SelectItem key={student.id} value={student.id}>
                                            {student.first_name} {student.last_name} - {student.admission_number}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </Box>

                        {/* Date and Category */}
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="incident_date">Date *</Label>
                                <Input
                                    id="incident_date"
                                    type="date"
                                    value={formData.incident_date}
                                    onChange={(e) => setFormData({ ...formData, incident_date: e.target.value })}
                                    required
                                />
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="category">Category *</Label>
                                <Select
                                    value={formData.category}
                                    onValueChange={(value) => setFormData({ ...formData, category: value })}
                                    required
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select category" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {INCIDENT_CATEGORIES.map((cat) => (
                                            <SelectItem key={cat} value={cat}>
                                                {cat}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Box>
                        </Box>

                        {/* Severity */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="severity">Severity *</Label>
                            <Select
                                value={formData.severity}
                                onValueChange={(value) => setFormData({ ...formData, severity: value })}
                                required
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select severity" />
                                </SelectTrigger>
                                <SelectContent>
                                    {SEVERITY_LEVELS.map((level) => (
                                        <SelectItem key={level.value} value={level.value}>
                                            {level.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </Box>

                        {/* Description */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="description">Description *</Label>
                            <Textarea
                                id="description"
                                placeholder="Describe what happened in detail..."
                                rows={4}
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                required
                            />
                        </Box>

                        {/* Location & Witnesses */}
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="location">Location</Label>
                                <Input
                                    id="location"
                                    placeholder="e.g., Classroom 101"
                                    value={formData.location}
                                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                />
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="witnesses">Witnesses</Label>
                                <Input
                                    id="witnesses"
                                    placeholder="Names of witnesses"
                                    value={formData.witnesses}
                                    onChange={(e) => setFormData({ ...formData, witnesses: e.target.value })}
                                />
                            </Box>
                        </Box>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIncidentDialogOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                                {editingIncidentId ? 'Update' : 'Report Incident'}
                            </Button>
                        </DialogFooter>
                    </Box>
                </DialogContent>
            </Dialog>
        </Box>
    );
}

