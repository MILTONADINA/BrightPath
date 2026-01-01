/**
 * Invigilator Schedule Management Page
 * 
 * View and manage exam invigilation assignments
 */

import { useState } from 'react';
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import PlaceIcon from "@mui/icons-material/Place";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
    useExamSessions,
    useExamTimetable,
    useInvigilatorAssignments,
    useStaffInvigilationSchedule,
    useAssignInvigilator,
} from '@/hooks/queries/useAdvancedFeatures';
import { StaffSelector } from '@/components/shared/Selectors';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { toast } from 'sonner';

// Type definitions
interface ExamTimetableEntry {
    id: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    venue: string;
    duration_minutes?: number;
    subjects?: { name: string };
    grade_levels?: { name: string };
    invigilator_assignments?: InvigilatorAssignment[];
}

interface InvigilatorAssignment {
    id: string;
    exam_timetable_entry?: ExamTimetableEntry;
    staff?: { users?: { profiles?: { full_name: string } } };
    role: InvigilatorRole;
    room: string;
    notes?: string;
}

type InvigilatorRole = 'invigilator' | 'chief_invigilator' | 'relief';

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
        <div className="space-y-6 p-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold">Invigilation Schedule</h1>
                    <p className="text-muted-foreground">Manage exam invigilation assignments</p>
                </div>
            </div>

            {/* Current Session Info */}
            {currentSession && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center justify-between">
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
                        <div className="flex items-center gap-6 text-sm text-muted-foreground">
                            <div className="flex items-center gap-2">
                                <CalendarTodayIcon className="h-4 w-4" />
                                {format(new Date(currentSession.start_date), 'MMM dd')} -
                                {format(new Date(currentSession.end_date), 'MMM dd, yyyy')}
                            </div>
                            <div>{currentSession.exam_type}</div>
                        </div>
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
        </div>
    );
}

function MyInvigilationSchedule({ schedule }: { schedule: InvigilatorAssignment[] }) {
    if (schedule.length === 0) {
        return (
            <Card>
                <CardContent className="pt-6">
                    <div className="text-center py-8 text-muted-foreground">
                        No invigilation duties assigned
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardContent className="pt-6">
                <div className="space-y-3">
                    {schedule.map((assignment) => (
                        <div key={assignment.id} className="p-4 rounded-lg border">
                            <div className="flex items-start justify-between mb-2">
                                <div>
                                    <h4 className="font-semibold">
                                        {assignment.exam_timetable_entry?.subjects?.name}
                                    </h4>
                                    <Badge variant={assignment.role === 'chief_invigilator' ? 'default' : 'secondary'}>
                                        {assignment.role}
                                    </Badge>
                                </div>
                                <div className="text-right text-sm text-muted-foreground">
                                    <div>{format(new Date(assignment.exam_timetable_entry?.exam_date), 'MMM dd, yyyy')}</div>
                                    <div>{assignment.exam_timetable_entry?.start_time} - {assignment.exam_timetable_entry?.end_time}</div>
                                </div>
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                <div className="flex items-center gap-2">
                                    <PlaceIcon className="h-4 w-4" />
                                    {assignment.room}
                                </div>
                                <div className="flex items-center gap-2">
                                    <AccessTimeIcon className="h-4 w-4" />
                                    {assignment.exam_timetable_entry?.duration_minutes} minutes
                                </div>
                            </div>
                            {assignment.notes && (
                                <p className="text-sm text-muted-foreground mt-2">{assignment.notes}</p>
                            )}
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}

function AllInvigilationAssignments({ timetable }: { timetable: ExamTimetableEntry[] }) {
    return (
        <div className="space-y-3">
            {timetable.map((entry) => (
                <Card key={entry.id}>
                    <CardHeader>
                        <CardTitle className="text-lg">
                            {entry.subjects?.name} - {entry.grade_levels?.name}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-6 text-sm text-muted-foreground mb-4">
                            <div className="flex items-center gap-2">
                                <CalendarTodayIcon className="h-4 w-4" />
                                {format(new Date(entry.exam_date), 'MMM dd, yyyy')}
                            </div>
                            <div className="flex items-center gap-2">
                                <AccessTimeIcon className="h-4 w-4" />
                                {entry.start_time} - {entry.end_time}
                            </div>
                            <div className="flex items-center gap-2">
                                <PlaceIcon className="h-4 w-4" />
                                {entry.venue}
                            </div>
                        </div>
                        <InvigilatorsList entryId={entry.id} />
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}

function InvigilatorsList({ entryId }: { entryId: string }) {
    const { data: invigilators } = useInvigilatorAssignments(entryId);

    if (!invigilators || invigilators.length === 0) {
        return <div className="text-sm text-muted-foreground">No invigilators assigned</div>;
    }

    return (
        <div className="flex flex-wrap gap-2">
            {invigilators.map((inv) => (
                <div key={inv.id} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted">
                    <HowToRegIcon className="h-4 w-4" />
                    <span className="text-sm">{inv.staff?.users?.profiles?.full_name}</span>
                    <Badge variant={inv.role === 'chief_invigilator' ? 'default' : 'outline'} className="text-xs">
                        {inv.role}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{inv.room}</span>
                </div>
            ))}
        </div>
    );
}

function UnassignedExams({ timetable, onAssign }: { timetable: ExamTimetableEntry[]; onAssign: (entry: ExamTimetableEntry) => void }) {
    const unassigned = timetable.filter(entry =>
        !entry.invigilator_assignments || entry.invigilator_assignments.length === 0
    );

    if (unassigned.length === 0) {
        return (
            <Card>
                <CardContent className="pt-6">
                    <div className="text-center py-8 text-muted-foreground">
                        All exams have invigilators assigned
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-3">
            {unassigned.map((entry) => (
                <Card key={entry.id}>
                    <CardContent className="pt-6">
                        <div className="flex items-start justify-between">
                            <div>
                                <h4 className="font-semibold">{entry.subjects?.name} - {entry.grade_levels?.name}</h4>
                                <div className="flex items-center gap-4 text-sm text-muted-foreground mt-2">
                                    <div className="flex items-center gap-2">
                                        <CalendarTodayIcon className="h-4 w-4" />
                                        {format(new Date(entry.exam_date), 'MMM dd, yyyy')}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <AccessTimeIcon className="h-4 w-4" />
                                        {entry.start_time} - {entry.end_time}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <PlaceIcon className="h-4 w-4" />
                                        {entry.venue}
                                    </div>
                                </div>
                            </div>
                            <Button size="sm" onClick={() => onAssign(entry)}>
                                <AddIcon className="mr-2 h-4 w-4" />
                                Assign Invigilator
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}

function AssignInvigilatorDialog({
    open,
    onOpenChange,
    examEntry
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    examEntry: ExamTimetableEntry | null;
}) {
    const [formData, setFormData] = useState({
        staff_id: '',
        room: '',
        role: 'invigilator' as InvigilatorRole,
        notes: '',
    });

    const assignMutation = useAssignInvigilator();

    const handleSubmit = async () => {
        if (examEntry) {
            await assignMutation.mutateAsync({
                exam_timetable_entry_id: examEntry.id,
                ...formData,
            });
            toast.success('Invigilator assigned successfully');
            onOpenChange(false);
            setFormData({ staff_id: '', room: '', role: 'invigilator', notes: '' });
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Assign Invigilator</DialogTitle>
                    <DialogDescription>
                        {examEntry && (
                            <span>
                                {examEntry.subjects?.name} on {format(new Date(examEntry.exam_date), 'MMM dd, yyyy')}
                            </span>
                        )}
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label>Staff Member *</Label>
                        <StaffSelector
                            value={formData.staff_id}
                            onValueChange={(v) => setFormData({ ...formData, staff_id: v })}
                            teachingOnly={true}
                        />
                    </div>
                    <div className="space-y-2">
                        <Label>Role *</Label>
                        <select
                            className="w-full p-2 border rounded"
                            value={formData.role}
                            onChange={(e) => setFormData({ ...formData, role: e.target.value as InvigilatorRole })}
                        >
                            <option value="invigilator">Invigilator</option>
                            <option value="chief_invigilator">Chief Invigilator</option>
                            <option value="relief">Relief</option>
                        </select>
                    </div>
                    <div className="space-y-2">
                        <Label>Room *</Label>
                        <Input
                            value={formData.room}
                            onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                            placeholder="e.g., Hall A"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label>Notes (Optional)</Label>
                        <Input
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            placeholder="Any special instructions"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={!formData.staff_id || !formData.room}>
                        Assign
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
