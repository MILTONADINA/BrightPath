/**
 * Invigilator Schedule Management Page
 *
 * View and manage exam invigilation assignments
 */

import { useState } from 'react';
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
import { format } from 'date-fns';
import Box from "@mui/material/Box";
import {
    MyInvigilationSchedule,
    AllInvigilationAssignments,
    UnassignedExams,
    AssignInvigilatorDialog,
    type ExamTimetableEntry,
} from './InvigilatorScheduleComponents';

export function InvigilatorSchedulePage() {
    const { user } = useAuth();
    const [assignDialogOpen, setAssignDialogOpen] = useState(false);
    const [selectedEntry, setSelectedEntry] = useState<ExamTimetableEntry | null>(null);

    const { data: examSessions } = useExamSessions();
    const currentSession = examSessions?.find(s => s.status === 'ongoing') || examSessions?.[0];

    const { data: timetable } = useExamTimetable(currentSession?.id || '');
    const { data: mySchedule } = useStaffInvigilationSchedule(
        user?.staff_id || '',
        currentSession?.id || ''
    );

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Invigilation Schedule</Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>Manage exam invigilation assignments</Box>
                </div>
            </Box>

            {/* Current Session Info */}
            {currentSession && (
                <Card>
                    <CardHeader>
                        <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span>{currentSession.name}</span>
                            <Badge variant={
                                currentSession.status === 'ongoing' ? 'default' :
                                    currentSession.status === 'completed' ? 'secondary' :
                                        'outline'
                            }>
                                {currentSession.status}
                            </Badge>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: '0.875rem', color: 'text.secondary' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                                {format(new Date(currentSession.start_date), 'MMM dd')} -
                                {format(new Date(currentSession.end_date), 'MMM dd, yyyy')}
                            </Box>
                            <div>{currentSession.exam_type}</div>
                        </Box>
                    </CardContent>
                </Card>
            )}

            <Tabs defaultValue="my-schedule">
                <TabsList>
                    <TabsTrigger value="my-schedule">My Schedule</TabsTrigger>
                    <TabsTrigger value="all-assignments">All Assignments</TabsTrigger>
                    <TabsTrigger value="unassigned">Unassigned</TabsTrigger>
                </TabsList>

                <TabsContent value="my-schedule">
                    <MyInvigilationSchedule schedule={mySchedule || []} />
                </TabsContent>

                <TabsContent value="all-assignments">
                    <AllInvigilationAssignments timetable={timetable || []} />
                </TabsContent>

                <TabsContent value="unassigned">
                    <UnassignedExams timetable={timetable || []} onAssign={(entry) => {
                        setSelectedEntry(entry);
                        setAssignDialogOpen(true);
                    }} />
                </TabsContent>
            </Tabs>

            <AssignInvigilatorDialog
                open={assignDialogOpen}
                onOpenChange={setAssignDialogOpen}
                examEntry={selectedEntry}
            />
        </Box>
    );
}
