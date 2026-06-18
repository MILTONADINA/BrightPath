/**
 * Disciplinary Management Page
 * Orchestrates incident management, hearings, and sanctions views
 */

import { useState, useMemo } from 'react';
import AddIcon from "@mui/icons-material/Add";
import DescriptionIcon from "@mui/icons-material/Description";
import GavelIcon from "@mui/icons-material/Gavel";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
    useIncidents,
    useCreateIncident,
    useUpdateIncident,
    useHearings,
    useSanctions,
    useDisciplinaryStats,
} from '@/hooks/useDisciplinary';
import { useStudents } from '@/hooks/useStudents';
import { PageHeader } from '@/components/shared/PageHeader';
import { format } from 'date-fns';
import Box from "@mui/material/Box";
import { DisciplinaryStats } from './disciplinary/DisciplinaryStats';
import { IncidentTable } from './disciplinary/IncidentTable';
import { IncidentForm } from './disciplinary/IncidentForm';
import { IncidentViewDialog } from './disciplinary/IncidentViewDialog';
import { type Incident, type IncidentFormData, getDefaultFormData } from './disciplinary/disciplinaryConstants';

export default function DisciplinaryManagement() {

    // Dialog states
    const [incidentDialogOpen, setIncidentDialogOpen] = useState(false);
    const [editingIncidentId, setEditingIncidentId] = useState<string | null>(null);
    const [viewingIncidentId, setViewingIncidentId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [severityFilter, setSeverityFilter] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');

    // Form state
    const [formData, setFormData] = useState<IncidentFormData>(getDefaultFormData());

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

    const viewingIncident = useMemo(
        () => incidents?.find((i) => i.id === viewingIncidentId) ?? null,
        [incidents, viewingIncidentId],
    );

    // Handlers
    const handleOpenCreateDialog = () => {
        setEditingIncidentId(null);
        setFormData(getDefaultFormData());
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
            // UpdateIncidentDto whitelists only these editable fields — student_id
            // is immutable and reported_by is derived server-side from req.user.
            const { student_id: _student_id, ...editable } = formData;
            await updateIncidentMutation.mutateAsync({
                id: editingIncidentId,
                ...editable,
            });
        } else {
            // reported_by is set server-side from req.user.sub (CreateIncidentDto
            // forbids it via forbidNonWhitelisted — sending it would 400).
            await createIncidentMutation.mutateAsync({
                ...formData,
                status: 'reported',
            });
        }

        setIncidentDialogOpen(false);
    };

    const isSubmitting = createIncidentMutation.isPending || updateIncidentMutation.isPending;
    const pendingReviewCount = incidents?.filter((i) => i.status === 'reported').length || 0;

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
            <DisciplinaryStats
                stats={stats}
                pendingReviewCount={pendingReviewCount}
                isLoading={statsLoading}
            />

            {/* Main Content Tabs */}
            <Tabs defaultValue="incidents" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TabsList>
                    <TabsTrigger value="incidents">Incidents</TabsTrigger>
                    <TabsTrigger value="hearings">Hearings ({hearings?.length || 0})</TabsTrigger>
                    <TabsTrigger value="sanctions">Sanctions ({sanctions?.length || 0})</TabsTrigger>
                </TabsList>

                {/* Incidents Tab */}
                <TabsContent value="incidents">
                    <IncidentTable
                        incidents={filteredIncidents}
                        isLoading={incidentsLoading}
                        searchQuery={searchQuery}
                        onSearchChange={setSearchQuery}
                        severityFilter={severityFilter}
                        onSeverityFilterChange={setSeverityFilter}
                        statusFilter={statusFilter}
                        onStatusFilterChange={setStatusFilter}
                        onCreateClick={handleOpenCreateDialog}
                        onEditClick={handleEditIncident}
                        onViewClick={(id) => setViewingIncidentId(id)}
                    />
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
            <IncidentForm
                open={incidentDialogOpen}
                onOpenChange={setIncidentDialogOpen}
                formData={formData}
                onFormDataChange={setFormData}
                onSubmit={handleSubmit}
                isSubmitting={isSubmitting}
                isEditing={!!editingIncidentId}
                students={students}
            />

            {/* View Incident Dialog */}
            <IncidentViewDialog
                open={!!viewingIncidentId}
                onOpenChange={(open) => { if (!open) setViewingIncidentId(null); }}
                incident={viewingIncident}
            />
        </Box>
    );
}
