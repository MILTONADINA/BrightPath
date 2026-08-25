/**
 * Clinic & Health Services UI Components
 *
 * Student health management and clinic visit recording
 */

import { useMemo, useState } from 'react';
import AssignmentIcon from "@mui/icons-material/Assignment";
import FavoriteIcon from "@mui/icons-material/Favorite";
import VaccinesIcon from "@mui/icons-material/Vaccines";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useClinicStatistics, useClinicVisits } from '@/hooks/queries/useAdvancedFeatures';
import { useStudents } from '@/hooks/useStudents';
import { Box } from "@mui/material";
import { RecordClinicVisitDialog } from './RecordClinicVisitDialog';
import { RecordImmunizationDialog } from './RecordImmunizationDialog';
import { formatDbDate } from "@/lib/db-calendar-date";
import { shiftCalendarDay, tenantToday } from "@/lib/date/tenant-day";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { ErrorState } from "@/components/shared/ErrorState";

export function ClinicManagementPage() {
    const { locale } = useTenantConfig();
    const today = tenantToday(locale.timezone);
    const intervalStart = shiftCalendarDay(today, -29);
    const [visitDialogOpen, setVisitDialogOpen] = useState(false);
    const [immunizationDialogOpen, setImmunizationDialogOpen] = useState(false);

    const visitsQuery = useClinicVisits({ startDate: intervalStart, endDate: today });
    const statsQuery = useClinicStatistics(intervalStart, today);
    const { data: visits } = visitsQuery;
    // GET /clinic-visits does not include the students relation, so resolve
    // each visit's display name from the tenant's student list by student_id
    // (same source the record dialog uses) instead of the absent visit.students.
    const studentsQuery = useStudents();
    const { data: studentsData } = studentsQuery;
    const studentNames = useMemo(() => {
        const map = new Map<string, string>();
        (Array.isArray(studentsData) ? studentsData : []).forEach((s) => {
            map.set(s.id, `${s.first_name ?? ''} ${s.last_name ?? ''}`.trim());
        });
        return map;
    }, [studentsData]);

    const readError = visitsQuery.error ?? statsQuery.error ?? studentsQuery.error;
    if (visitsQuery.isLoading || statsQuery.isLoading || studentsQuery.isLoading) {
        return <Box role="status" sx={{ p: 6, textAlign: 'center' }}>Loading clinic records…</Box>;
    }
    if (readError) {
        return (
            <ErrorState
                error={readError}
                title="Clinic records unavailable"
                retry={() => {
                    void visitsQuery.refetch();
                    void statsQuery.refetch();
                    void studentsQuery.refetch();
                }}
            />
        );
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                    <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
                        <FavoriteIcon sx={{ height: 32, width: 32, color: 'error.main' }} />
                        School Clinic
                    </Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>Health services and medical records</Box>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'row', gap: 1 }}>
                    <Button variant="outline" onClick={() => setImmunizationDialogOpen(true)}>
                        <VaccinesIcon sx={{ mr: 1, height: 16, width: 16 }} />
                        Record Immunization
                    </Button>
                    <Button onClick={() => setVisitDialogOpen(true)}>
                        <AssignmentIcon sx={{ mr: 1, height: 16, width: 16 }} />
                        New Clinic Visit
                    </Button>
                </Box>
            </Box>

            {/* Quick Stats */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(4, 1fr)' }, gap: 2 }}>
                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Today's Visits</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                            {visits?.filter((visit) => visit.visit_date.slice(0, 10) === today).length ?? 0}
                        </Box>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Returned to Class</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>
                            {visits?.filter(v => v.return_to_class).length ?? 0}
                        </Box>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Referrals</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>
                            {statsQuery.data?.referrals ?? 0}
                        </Box>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Visits (30 days)</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{statsQuery.data?.totalVisits ?? 0}</Box>
                    </CardContent>
                </Card>
            </Box>

            {/* Recent Visits */}
            <Card>
                <CardHeader>
                    <CardTitle>Recent Clinic Visits</CardTitle>
                </CardHeader>
                <CardContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                        {visits?.slice(0, 10).map((visit) => (
                            <Box key={visit.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 2, borderRadius: 2, border: 1, borderColor: 'divider' }}>
                                <Box sx={{ flex: 1 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                                        <Box component="h4" sx={{ fontWeight: 600 }}>
                                            {studentNames.get(visit.student_id) || 'Identity unavailable'}
                                        </Box>
                                        <Badge variant={visit.return_to_class ? 'default' : 'destructive'}>
                                            {visit.return_to_class ? 'Returned to Class' : 'Stayed in Clinic'}
                                        </Badge>
                                    </Box>
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                                        {visit.complaint}
                                    </Box>
                                    {visit.diagnosis && (
                                        <Box component="p" sx={{ fontSize: '0.875rem' }}><Box component="strong">Diagnosis:</Box> {visit.diagnosis}</Box>
                                    )}
                                    {visit.treatment && (
                                        <Box component="p" sx={{ fontSize: '0.875rem' }}><Box component="strong">Treatment:</Box> {visit.treatment}</Box>
                                    )}
                                </Box>
                                <Box sx={{ textAlign: 'right', fontSize: '0.875rem', color: 'text.secondary' }}>
                                    <Box>{formatDbDate(visit.visit_date, 'MMM dd, yyyy')}</Box>
                                    <Box>{visit.visit_time}</Box>
                                </Box>
                            </Box>
                        ))}
                    </Box>
                </CardContent>
            </Card>

            <RecordClinicVisitDialog open={visitDialogOpen} onOpenChange={setVisitDialogOpen} />
            <RecordImmunizationDialog open={immunizationDialogOpen} onOpenChange={setImmunizationDialogOpen} />
        </Box>
    );
}
