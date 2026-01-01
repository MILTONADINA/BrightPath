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
} from '@/hooks/use-disciplinary';
import { useStudents } from '@/hooks/useStudents';
import { useAuth } from '@/contexts/AuthContext';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { PageHeader } from '@/components/shared/PageHeader';
import { format } from 'date-fns';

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
        <div className="space-y-6">
            <PageHeader
                title="Disciplinary Management"
                description="Manage student behavior incidents, hearings, and sanctions"
                action={
                    <Button onClick={handleOpenCreateDialog}>
                        <AddIcon className="h-4 w-4 mr-2" />
                        Report Incident
                    </Button>
                }
            />

            {/* Stats Cards */}
            {statsLoading ? (
                <LoadingSpinner />
            ) : (
                <div className="grid gap-4 md:grid-cols-4">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground">
                                Total Incidents
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center gap-2">
                                <WarningIcon className="h-5 w-5 text-orange-500" />
                                <span className="text-2xl font-bold">{stats?.totalIncidents || 0}</span>
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground">
                                Pending Review
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center gap-2">
                                <DescriptionIcon className="h-5 w-5 text-blue-500" />
                                <span className="text-2xl font-bold">
                                    {incidents?.filter((i) => i.status === 'reported').length || 0}
                                </span>
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground">
                                Active Sanctions
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center gap-2">
                                <GavelIcon className="h-5 w-5 text-red-500" />
                                <span className="text-2xl font-bold">{stats?.activeSanctions || 0}</span>
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground">
                                Upcoming Hearings
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center gap-2">
                                <PeopleIcon className="h-5 w-5 text-purple-500" />
                                <span className="text-2xl font-bold">{stats?.pendingHearings || 0}</span>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Main Content Tabs */}
            <Tabs defaultValue="incidents" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="incidents">Incidents</TabsTrigger>
                    <TabsTrigger value="hearings">Hearings ({hearings?.length || 0})</TabsTrigger>
                    <TabsTrigger value="sanctions">Sanctions ({sanctions?.length || 0})</TabsTrigger>
                </TabsList>

                {/* Incidents Tab */}
                <TabsContent value="incidents">
                    <Card>
                        <CardHeader>
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div>
                                    <CardTitle>Behavior Incidents</CardTitle>
                                    <CardDescription>
                                        Track and manage student behavior incidents
                                    </CardDescription>
                                </div>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <div className="relative">
                                        <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                        <Input
                                            placeholder="Search incidents..."
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className="pl-9 w-full sm:w-64"
                                        />
                                    </div>
                                    <Select value={severityFilter || "all"} onValueChange={(value) => setSeverityFilter(value === "all" ? "" : value)}>
                                        <SelectTrigger className="w-[140px]">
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
                                        <SelectTrigger className="w-[140px]">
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
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent>
                            {incidentsLoading ? (
                                <LoadingSpinner />
                            ) : filteredIncidents.length === 0 ? (
                                <div className="text-center py-12 text-muted-foreground">
                                    <WarningIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                                    <h3 className="text-lg font-semibold mb-2">No incidents found</h3>
                                    <p className="mb-4">
                                        {searchQuery || severityFilter || statusFilter
                                            ? 'Try adjusting your filters'
                                            : 'No behavior incidents have been reported yet'}
                                    </p>
                                    {!searchQuery && !severityFilter && !statusFilter && (
                                        <Button variant="outline" onClick={handleOpenCreateDialog}>
                                            <AddIcon className="h-4 w-4 mr-2" />
                                            Report First Incident
                                        </Button>
                                    )}
                                </div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Date</TableHead>
                                            <TableHead>Student</TableHead>
                                            <TableHead>Category</TableHead>
                                            <TableHead>Severity</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredIncidents.map((incident) => (
                                            <TableRow key={incident.id}>
                                                <TableCell>
                                                    {format(new Date(incident.incident_date), 'MMM dd, yyyy')}
                                                </TableCell>
                                                <TableCell className="font-medium">
                                                    {incident.students
                                                        ? `${incident.students.first_name} ${incident.students.last_name}`
                                                        : '-'}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">{incident.category}</Badge>
                                                </TableCell>
                                                <TableCell>{getSeverityBadge(incident.severity)}</TableCell>
                                                <TableCell>{getStatusBadge(incident.status)}</TableCell>
                                                <TableCell className="text-right">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="ghost" size="icon">
                                                                <MoreVertIcon className="h-4 w-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem
                                                                onClick={() => setViewingIncidentId(incident.id)}
                                                            >
                                                                <VisibilityIcon className="h-4 w-4 mr-2" />
                                                                View Details
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem onClick={() => handleEditIncident(incident)}>
                                                                <EditIcon className="h-4 w-4 mr-2" />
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
                                <div className="text-center py-8 text-muted-foreground">
                                    <GavelIcon className="h-10 w-10 mx-auto mb-2 opacity-50" />
                                    <p>No upcoming hearings scheduled</p>
                                </div>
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
                                <div className="text-center py-8 text-muted-foreground">
                                    <DescriptionIcon className="h-10 w-10 mx-auto mb-2 opacity-50" />
                                    <p>No active sanctions</p>
                                </div>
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
                <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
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

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {/* Student Selection */}
                        <div className="space-y-2">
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
                        </div>

                        {/* Date and Category */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="incident_date">Date *</Label>
                                <Input
                                    id="incident_date"
                                    type="date"
                                    value={formData.incident_date}
                                    onChange={(e) => setFormData({ ...formData, incident_date: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="space-y-2">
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
                            </div>
                        </div>

                        {/* Severity */}
                        <div className="space-y-2">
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
                        </div>

                        {/* Description */}
                        <div className="space-y-2">
                            <Label htmlFor="description">Description *</Label>
                            <Textarea
                                id="description"
                                placeholder="Describe what happened in detail..."
                                rows={4}
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                required
                            />
                        </div>

                        {/* Location & Witnesses */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="location">Location</Label>
                                <Input
                                    id="location"
                                    placeholder="e.g., Classroom 101"
                                    value={formData.location}
                                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="witnesses">Witnesses</Label>
                                <Input
                                    id="witnesses"
                                    placeholder="Names of witnesses"
                                    value={formData.witnesses}
                                    onChange={(e) => setFormData({ ...formData, witnesses: e.target.value })}
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIncidentDialogOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                                {editingIncidentId ? 'Update' : 'Report Incident'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}

