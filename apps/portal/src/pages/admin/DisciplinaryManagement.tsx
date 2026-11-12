/**
 * Disciplinary Management Page — incidents, hearings, and sanctions views.
 */

import { useState, useMemo } from 'react';
import AddIcon from "@mui/icons-material/Add";
import DescriptionIcon from "@mui/icons-material/Description";
import GavelIcon from "@mui/icons-material/Gavel";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useIncidents, useCreateIncident, useUpdateIncident, useHearings, useSanctions, useDisciplinaryStats } from '@/hooks/useDisciplinary';
import { useStudents } from '@/hooks/useStudents';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import { formatWallClockTime } from '@/lib/format-wall-clock-time';
import Box from "@mui/material/Box";
import { DisciplinaryStats } from './disciplinary/DisciplinaryStats';
import { IncidentTable } from './disciplinary/IncidentTable';
import { IncidentForm } from './disciplinary/IncidentForm';
import { IncidentViewDialog } from './disciplinary/IncidentViewDialog';
import { type Incident, type IncidentFormData, getDefaultFormData } from './disciplinary/disciplinaryConstants';
import { formatDbDate } from "@/lib/db-calendar-date";
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';

export default function DisciplinaryManagement() {
    const { locale, isLoading: configLoading } = useTenantConfig();

    // Dialog / filter state
    const [incidentDialogOpen, setIncidentDialogOpen] = useState(false);
    const [editingIncidentId, setEditingIncidentId] = useState<string | null>(null);
    const [viewingIncidentId, setViewingIncidentId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [severityFilter, setSeverityFilter] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [formData, setFormData] = useState<IncidentFormData>(getDefaultFormData());

    // Data hooks
    const { data: incidents, isLoading: incidentsLoading, error: incidentsError, refetch: refetchIncidents } = useIncidents({
        severity: severityFilter || undefined,
        status: statusFilter || undefined,
    });
    const { data: hearings, error: hearingsError, refetch: refetchHearings } = useHearings({ upcoming: true });
    const { data: sanctions, error: sanctionsError, refetch: refetchSanctions } = useSanctions({ active: true });
    const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useDisciplinaryStats();
    const { data: students, error: studentsError, refetch: refetchStudents } = useStudents();

    const createIncidentMutation = useCreateIncident();
    const updateIncidentMutation = useUpdateIncident();

    // The backend column is `incident_type`; the portal reads `category`.
    // Backfill it so search, the Category column, and dialog pre-fill resolve
    // (and `category.toLowerCase()` in search never hits undefined).
    const normalizedIncidents = useMemo(
        () => (incidents ?? []).map((i) => ({ ...i, category: i.category ?? i.incident_type ?? '' })),
        [incidents],
    );

    const filteredIncidents = useMemo(() => {
        if (!searchQuery) return normalizedIncidents;
        const search = searchQuery.toLowerCase();
        return normalizedIncidents.filter((incident) => {
            const studentName = incident.students
                ? `${incident.students.first_name} ${incident.students.last_name}`.toLowerCase()
                : '';
            return (
                studentName.includes(search) ||
                incident.category.toLowerCase().includes(search) ||
                incident.description.toLowerCase().includes(search)
            );
        });
    }, [normalizedIncidents, searchQuery]);

    const viewingIncident = useMemo(
        () => normalizedIncidents.find((i) => i.id === viewingIncidentId) ?? null,
        [normalizedIncidents, viewingIncidentId],
    );

    const handleOpenCreateDialog = () => {
        setEditingIncidentId(null);
        // INV-TIME-001: incident_date persists as behavior_incidents DATE.
        setFormData(getDefaultFormData(tenantToday(locale.timezone)));
        setIncidentDialogOpen(true);
    };

    const handleEditIncident = (incident: Incident) => {
        setEditingIncidentId(incident.id);
        setFormData({
            student_id: incident.student_id,
            incident_date: incident.incident_date.split('T')[0],
            category: incident.category,
            severity: incident.severity ?? '',
            description: incident.description,
            location: incident.location || '',
            witnesses: incident.witnesses || '',
        });
        setIncidentDialogOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        if (editingIncidentId) {
              // student_id is immutable; reported_by is derived server-side.
              const { student_id: _student_id, ...editable } = formData;
              await updateIncidentMutation.mutateAsync({
                  id: editingIncidentId,
                  ...editable,
              });
          } else {
              // reported_by is set server-side from req.user.sub.
              await createIncidentMutation.mutateAsync({
                  ...formData,
                  status: 'reported',
              });
          }
        setIncidentDialogOpen(false);
      } catch {
        // useCreateIncident / useUpdateIncident onError already toasts the failure; keep the dialog open
      }
    };

    const isSubmitting = createIncidentMutation.isPending || updateIncidentMutation.isPending;
    const pendingReviewCount = incidents?.filter((i) => i.status === 'reported').length || 0;
    const readError = incidentsError ?? hearingsError ?? sanctionsError ?? statsError ?? studentsError;
    // INV-TRUTH-001: failed inventories/counts/selectors are unknown, not empty tabs, zero KPIs, or an empty student picker.
    if (readError) return <ErrorState error={readError} title="Disciplinary data unavailable" retry={() => void Promise.all([refetchIncidents(), refetchHearings(), refetchSanctions(), refetchStats(), refetchStudents()])} />;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Disciplinary Management"
                description="Manage student behavior incidents, hearings, and sanctions"
                actions={
                    <Button onClick={handleOpenCreateDialog} disabled={configLoading}>
                        <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        Report Incident
                    </Button>
                }
            />

            <DisciplinaryStats
                stats={stats}
                pendingReviewCount={pendingReviewCount}
                isLoading={statsLoading}
                error={statsError}
                retry={() => void refetchStats()}
            />

            <Tabs defaultValue="incidents" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TabsList>
                    <TabsTrigger value="incidents">Incidents</TabsTrigger>
                    <TabsTrigger value="hearings">Hearings ({hearings?.length || 0})</TabsTrigger>
                    <TabsTrigger value="sanctions">Sanctions ({sanctions?.length || 0})</TabsTrigger>
                </TabsList>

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
                                                    {formatDbDate(hearing.hearing_date, 'MMM dd, yyyy')} {formatWallClockTime(hearing.hearing_time)}
                                                </TableCell>
                                                <TableCell>
                                                    {hearing.behavior_incidents?.students
                                                        ? `${hearing.behavior_incidents.students.first_name} ${hearing.behavior_incidents.students.last_name}`
                                                        : '-'}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">
                                                        {hearing.is_final
                                                            ? 'Final'
                                                            : hearing.decision && hearing.decision !== 'pending'
                                                                ? 'Decided'
                                                                : 'Scheduled'}
                                                    </Badge>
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
                                                    {formatDbDate(sanction.start_date, 'MMM dd, yyyy')}
                                                </TableCell>
                                                <TableCell>
                                                    {sanction.end_date
                                                        ? formatDbDate(sanction.end_date, 'MMM dd, yyyy')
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

            <IncidentForm
                open={incidentDialogOpen}
                onOpenChange={setIncidentDialogOpen}
                formData={formData}
                onFormDataChange={setFormData}
                onSubmit={(e) => { void handleSubmit(e); /* handleSubmit catches its own errors */ }}
                isSubmitting={isSubmitting}
                isEditing={!!editingIncidentId}
                students={students}
            />

            <IncidentViewDialog
                open={!!viewingIncidentId}
                onOpenChange={(open) => { if (!open) setViewingIncidentId(null); }}
                incident={viewingIncident}
            />
        </Box>
    );
}
