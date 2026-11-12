/**
 * Invigilator Schedule Management Page
 *
 * View and manage exam invigilation assignments
 */

import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    useExamSessions,
    useExamTimetable,
    useStaffInvigilationSchedule,
} from '@/hooks/queries/useAdvancedFeatures';
import { useAuth } from '@/contexts/AuthContext';
import { ErrorState } from '@/components/shared/ErrorState';
import { getStaffIdFromUserId } from '@/lib/api/timetable/teachers';
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import {
    MyInvigilationSchedule,
    AllInvigilationAssignments,
    UnassignedExams,
    AssignInvigilatorDialog,
    type ExamTimetableEntry,
} from './InvigilatorScheduleComponents';
import { formatDbDate } from "@/lib/db-calendar-date";
import type { ExamSession } from "@/lib/api/exams/sessions";

export function InvigilatorSchedulePage() {
    const { user } = useAuth();
    const [assignDialogOpen, setAssignDialogOpen] = useState(false);
    const [selectedEntry, setSelectedEntry] = useState<ExamTimetableEntry | null>(null);

    const sessionsQuery = useExamSessions();
    const currentSession = sessionsQuery.data?.find((s: ExamSession) => s.status === 'ongoing') || sessionsQuery.data?.[0];

    const timetableQuery = useExamTimetable(currentSession?.id || '');
    const staffIdQuery = useQuery({
        queryKey: ['current-user-staff-id', user?.id],
        queryFn: async () => (await getStaffIdFromUserId(user!.id)) ?? null,
        enabled: Boolean(user?.id),
    });
    const scheduleQuery = useStaffInvigilationSchedule(
        staffIdQuery.data || '',
        currentSession?.id || ''
    );

    const loading = (label: string) => (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.5, minHeight: 200 }}>
            <CircularProgress size={24} />
            <Box component="span" sx={{ color: 'text.secondary' }}>{label}</Box>
        </Box>
    );

    let content: ReactNode;
    if (sessionsQuery.isLoading) {
        content = loading('Loading exam sessions…');
    } else if (sessionsQuery.isError) {
        content = <ErrorState error={sessionsQuery.error} title="Unable to load exam sessions" retry={() => void sessionsQuery.refetch()} />;
    } else if (!currentSession) {
        content = <Card><CardContent sx={{ pt: 3 }}>No exam sessions available</CardContent></Card>;
    } else if (!user?.id) {
        content = <ErrorState title="Unable to identify your account" message="Sign in again before viewing an invigilation schedule." />;
    } else if (staffIdQuery.isLoading || timetableQuery.isLoading) {
        content = loading('Loading invigilation schedule…');
    } else if (staffIdQuery.isError) {
        content = <ErrorState error={staffIdQuery.error} title="Unable to identify your staff profile" retry={() => void staffIdQuery.refetch()} />;
    } else if (!staffIdQuery.data) {
        content = <ErrorState title="Staff profile unavailable" message="Your account is not linked to a staff record for this tenant." retry={() => void staffIdQuery.refetch()} />;
    } else if (timetableQuery.isError) {
        content = <ErrorState error={timetableQuery.error} title="Unable to load exam timetable" retry={() => void timetableQuery.refetch()} />;
    } else if (scheduleQuery.isLoading) {
        content = loading('Loading your invigilation duties…');
    } else if (scheduleQuery.isError) {
        content = <ErrorState error={scheduleQuery.error} title="Unable to load your invigilation duties" retry={() => void scheduleQuery.refetch()} />;
    } else {
        content = (
            <>
                <Card>
                    <CardHeader>
                        <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span>{currentSession.name}</span>
                            <Badge variant={currentSession.status === 'ongoing' ? 'default' : currentSession.status === 'completed' ? 'secondary' : 'outline'}>
                                {currentSession.status}
                            </Badge>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: '0.875rem', color: 'text.secondary' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                                {formatDbDate(currentSession.start_date, 'MMM dd')} - {formatDbDate(currentSession.end_date, 'MMM dd, yyyy')}
                            </Box>
                            <div>{currentSession.exam_type}</div>
                        </Box>
                    </CardContent>
                </Card>

                <Tabs defaultValue="my-schedule">
                    <TabsList>
                        <TabsTrigger value="my-schedule">My Schedule</TabsTrigger>
                        <TabsTrigger value="all-assignments">All Assignments</TabsTrigger>
                        <TabsTrigger value="unassigned">Unassigned</TabsTrigger>
                    </TabsList>
                    <TabsContent value="my-schedule"><MyInvigilationSchedule schedule={scheduleQuery.data ?? []} /></TabsContent>
                    <TabsContent value="all-assignments"><AllInvigilationAssignments timetable={timetableQuery.data ?? []} /></TabsContent>
                    <TabsContent value="unassigned">
                        <UnassignedExams timetable={timetableQuery.data ?? []} onAssign={(entry) => {
                            setSelectedEntry(entry);
                            setAssignDialogOpen(true);
                        }} />
                    </TabsContent>
                </Tabs>

                <AssignInvigilatorDialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen} examEntry={selectedEntry} />
            </>
        );
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Invigilation Schedule</Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>Manage exam invigilation assignments</Box>
                </div>
            </Box>

            {content}
        </Box>
    );
}
