import { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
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

    const { data: examPeriods } = useExamPeriods();
    const { data: timetable } = useTertiaryExamTimetable(selectedPeriod || undefined);

    const activePeriod = examPeriods?.find(p => p.status === 'in_progress') || examPeriods?.[0];

    return (
        <div className="space-y-6">
            <PageHeader
                title="Exam Management"
                description="Manage exam periods, timetables, and venues for tertiary education"
                action={
                    <Button>
                        <AddIcon className="h-4 w-4 mr-2" />
                        Create Exam Period
                    </Button>
                }
            />

            {/* Stats */}
            <div className="grid gap-4 md:grid-cols-4">
                <Card className="p-6">
                    <h3 className="text-sm font-medium text-muted-foreground">Active Period</h3>
                    <p className="text-lg font-bold mt-2">{activePeriod?.exam_period_name || 'None'}</p>
                </Card>
                <Card className="p-6">
                    <h3 className="text-sm font-medium text-muted-foreground">Total Exams</h3>
                    <p className="text-2xl font-bold mt-2">{timetable?.length || 0}</p>
                </Card>
                <Card className="p-6">
                    <h3 className="text-sm font-medium text-muted-foreground">Registrations</h3>
                    <p className="text-2xl font-bold mt-2">-</p>
                </Card>
                <Card className="p-6">
                    <h3 className="text-sm font-medium text-muted-foreground">Venues</h3>
                    <p className="text-2xl font-bold mt-2">-</p>
                </Card>
            </div>

            {/* Exam Periods */}
            <Card className="p-6">
                <h2 className="text-lg font-semibold mb-4">Exam Periods</h2>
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
                        {examPeriods?.map((period) => (
                            <TableRow key={period.id}>
                                <TableCell className="font-medium">{period.exam_period_name}</TableCell>
                                <TableCell>
                                    <Badge variant="outline">{period.exam_type}</Badge>
                                </TableCell>
                                <TableCell className="text-sm">
                                    {new Date(period.start_date).toLocaleDateString()} - {new Date(period.end_date).toLocaleDateString()}
                                </TableCell>
                                <TableCell className="text-sm">
                                    {new Date(period.registration_start).toLocaleDateString()} - {new Date(period.registration_end).toLocaleDateString()}
                                </TableCell>
                                <TableCell>
                                    <Badge>{period.status}</Badge>
                                </TableCell>
                                <TableCell>
                                    <Button size="sm" variant="outline" onClick={() => setSelectedPeriod(period.id)}>
                                        <CalendarTodayIcon className="h-4 w-4 mr-2" />
                                        Timetable
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>

            {/* Exam Timetable */}
            {selectedPeriod && (
                <Card className="p-6">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-lg font-semibold">Exam Timetable</h2>
                        <div className="flex gap-2">
                            <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
                                <SelectTrigger className="w-[250px]">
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
                                <AddIcon className="h-4 w-4 mr-2" />
                                Schedule Exam
                            </Button>
                        </div>
                    </div>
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
                            {timetable?.map((exam) => (
                                <TableRow key={exam.id}>
                                    <TableCell>{new Date(exam.exam_date).toLocaleDateString()}</TableCell>
                                    <TableCell>{exam.start_time} - {exam.end_time}</TableCell>
                                    <TableCell className="font-medium">Course Code</TableCell>
                                    <TableCell>{exam.duration_minutes} mins</TableCell>
                                    <TableCell>-</TableCell>
                                    <TableCell>-</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </Card>
            )}
        </div>
    );
}
