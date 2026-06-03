import { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import EventBusyIcon from "@mui/icons-material/EventBusy";
import Box from "@mui/material/Box";
import MuiAlert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/PageHeader';
import { useExamPeriods, useTertiaryExamTimetable } from '@/hooks/useTertiaryExams';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export default function ExamManagementPage() {
    const [selectedPeriod, setSelectedPeriod] = useState<string>('');

    const { data: examPeriods, isLoading: periodsLoading, error: periodsError } = useExamPeriods();
    const { data: timetable, isLoading: timetableLoading, error: timetableError } = useTertiaryExamTimetable(selectedPeriod || undefined);

    const activePeriod = examPeriods?.find(p => p.status === 'in_progress') || examPeriods?.[0];

    if (periodsLoading) {
        return (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
                <CircularProgress />
            </Box>
        );
    }

    if (periodsError || timetableError) {
        const errorMessage = periodsError?.message || timetableError?.message || "An unexpected error occurred";
        return (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <PageHeader
                    title="Exam Management"
                    description="Manage exam periods, timetables, and venues for tertiary education"
                />
                <MuiAlert severity="error">
                    Failed to load exam data: {errorMessage}
                </MuiAlert>
            </Box>
        );
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Exam Management"
                description="Manage exam periods, timetables, and venues for tertiary education"
                action={
                    <Button>
                        <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        Create Exam Period
                    </Button>
                }
            />

            {/* Stats */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
                <Card sx={{ p: 3 }}>
                    <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Active Period</Box>
                    <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 700, mt: 1 }}>{activePeriod?.exam_period_name || 'None'}</Box>
                </Card>
                <Card sx={{ p: 3 }}>
                    <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Exams</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>{timetable?.length || 0}</Box>
                </Card>
                <Card sx={{ p: 3 }}>
                    <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Registrations</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>-</Box>
                </Card>
                <Card sx={{ p: 3 }}>
                    <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Venues</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>-</Box>
                </Card>
            </Box>

            {/* Exam Periods */}
            <Card sx={{ p: 3 }}>
                <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 2 }}>Exam Periods</Box>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Period Name</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Dates</TableHead>
                            <TableHead>Registration</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {examPeriods && examPeriods.length > 0 ? (
                            examPeriods.map((period) => (
                                <TableRow key={period.id}>
                                    <TableCell sx={{ fontWeight: 500 }}>{period.exam_period_name}</TableCell>
                                    <TableCell>
                                        <Badge variant="outline">{period.exam_type}</Badge>
                                    </TableCell>
                                    <TableCell sx={{ fontSize: '0.875rem' }}>
                                        {new Date(period.start_date).toLocaleDateString()} - {new Date(period.end_date).toLocaleDateString()}
                                    </TableCell>
                                    <TableCell sx={{ fontSize: '0.875rem' }}>
                                        {new Date(period.registration_start).toLocaleDateString()} - {new Date(period.registration_end).toLocaleDateString()}
                                    </TableCell>
                                    <TableCell>
                                        <Badge>{period.status}</Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Button size="sm" variant="outline" onClick={() => setSelectedPeriod(period.id)}>
                                            <CalendarTodayIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                            Timetable
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={6}>
                                    <Box sx={{ py: 6, textAlign: 'center' }}>
                                        <EventBusyIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.3 }} />
                                        <Typography color="text.secondary">
                                            No exam periods have been created yet
                                        </Typography>
                                    </Box>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </Card>

            {/* Exam Timetable */}
            {selectedPeriod && (
                <Card sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                        <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Exam Timetable</Box>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                            <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
                                <SelectTrigger sx={{ width: '250px' }}>
                                    <SelectValue placeholder="Select period" />
                                </SelectTrigger>
                                <SelectContent>
                                    {examPeriods?.map((period) => (
                                        <SelectItem key={period.id} value={period.id}>
                                            {period.exam_period_name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button>
                                <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                Schedule Exam
                            </Button>
                        </Box>
                    </Box>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Time</TableHead>
                                <TableHead>Course</TableHead>
                                <TableHead>Duration</TableHead>
                                <TableHead>Venue</TableHead>
                                <TableHead>Invigilators</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {timetableLoading ? (
                                <TableRow>
                                    <TableCell colSpan={6}>
                                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                                            <CircularProgress size={24} />
                                        </Box>
                                    </TableCell>
                                </TableRow>
                            ) : timetable && timetable.length > 0 ? (
                                timetable.map((exam) => (
                                    <TableRow key={exam.id}>
                                        <TableCell>{new Date(exam.exam_date).toLocaleDateString()}</TableCell>
                                        <TableCell>{exam.start_time} - {exam.end_time}</TableCell>
                                        <TableCell sx={{ fontWeight: 500 }}>Course Code</TableCell>
                                        <TableCell>{exam.duration_minutes} mins</TableCell>
                                        <TableCell>-</TableCell>
                                        <TableCell>-</TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={6}>
                                        <Box sx={{ py: 4, textAlign: 'center' }}>
                                            <Typography color="text.secondary">
                                                No exams scheduled for this period
                                            </Typography>
                                        </Box>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </Card>
            )}
        </Box>
    );
}
