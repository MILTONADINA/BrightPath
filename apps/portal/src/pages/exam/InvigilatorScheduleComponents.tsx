import { useState } from 'react';
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import PlaceIcon from "@mui/icons-material/Place";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useInvigilatorAssignments, useAssignInvigilator } from '@/hooks/queries/useAdvancedFeatures';
import { StaffSelector } from '@/components/shared/Selectors';
import { format } from 'date-fns';
import { toast } from 'sonner';
import Box from "@mui/material/Box";

export interface ExamTimetableEntry {
    id: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    venue: string;
    duration_minutes?: number;
    subjects?: { name: string };
    grade_levels?: { name: string };
    invigilator_assignments?: { count: number };
}

export interface InvigilatorAssignment {
    id: string;
    exam_timetable_entries?: ExamTimetableEntry; // backend Prisma relation key is plural
    // STAFF_IDENTITY_SELECT projects profiles.full_name. Keep the older users
    // fields optional while mixed-version responses drain from caches.
    staff?: {
        profiles?: { full_name?: string | null } | null;
        users?: { first_name?: string | null; last_name?: string | null } | null;
    } | null;
    role: InvigilatorRole;
    room: string;
    notes?: string;
}

export type InvigilatorRole = 'invigilator' | 'chief_invigilator' | 'relief';
// @db.Time serializes to an ISO string (`...T09:00:00Z`) or bare `HH:mm[:ss]`; slice out HH:mm — never `new Date`, which TZ-shifts a bare time-of-day.
function formatDbTime(t?: string | null): string {
    const s = String(t ?? ''), i = s.indexOf('T');
    return i === -1 ? s.slice(0, 5) : s.slice(i + 1, i + 6);
}

export function MyInvigilationSchedule({ schedule }: { schedule: InvigilatorAssignment[] }) {
    if (schedule.length === 0) {
        return (
            <Card>
                <CardContent sx={{ pt: 3 }}>
                    <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                        No invigilation duties assigned
                    </Box>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardContent sx={{ pt: 3 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {schedule.map((assignment) => (
                        <Box key={assignment.id} sx={{ p: 2, borderRadius: '8px', border: 1, borderColor: 'divider' }}>
                            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 1 }}>
                                <div>
                                    <Box component="h4" sx={{ fontWeight: 600 }}>
                                        {assignment.exam_timetable_entries?.subjects?.name}
                                    </Box>
                                    <Badge variant={assignment.role === 'chief_invigilator' ? 'default' : 'secondary'}>
                                        {assignment.role}
                                    </Badge>
                                </div>
                                <Box sx={{ textAlign: 'right', fontSize: '0.875rem', color: 'text.secondary' }}>
                                    <div>{assignment.exam_timetable_entries?.exam_date ? format(new Date(assignment.exam_timetable_entries.exam_date), 'MMM dd, yyyy') : '—'}</div>
                                    <div>{formatDbTime(assignment.exam_timetable_entries?.start_time)} - {formatDbTime(assignment.exam_timetable_entries?.end_time)}</div>
                                </Box>
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.875rem', color: 'text.secondary' }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <PlaceIcon sx={{ height: 16, width: 16 }} />
                                    {assignment.room}
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <AccessTimeIcon sx={{ height: 16, width: 16 }} />
                                    {assignment.exam_timetable_entries?.duration_minutes} minutes
                                </Box>
                            </Box>
                            {assignment.notes && (
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>{assignment.notes}</Box>
                            )}
                        </Box>
                    ))}
                </Box>
            </CardContent>
        </Card>
    );
}

export function AllInvigilationAssignments({ timetable }: { timetable: ExamTimetableEntry[] }) {
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {timetable.map((entry) => (
                <Card key={entry.id}>
                    <CardHeader>
                        <CardTitle sx={{ fontSize: '1.125rem' }}>{entry.subjects?.name} - {entry.grade_levels?.name}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                                {format(new Date(entry.exam_date), 'MMM dd, yyyy')}
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <AccessTimeIcon sx={{ height: 16, width: 16 }} />
                                {formatDbTime(entry.start_time)} - {formatDbTime(entry.end_time)}
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <PlaceIcon sx={{ height: 16, width: 16 }} />
                                {entry.venue}
                            </Box>
                        </Box>
                        <InvigilatorsList entryId={entry.id} />
                    </CardContent>
                </Card>
            ))}
        </Box>
    );
}

function InvigilatorsList({ entryId }: { entryId: string }) {
    const { data: invigilators } = useInvigilatorAssignments(entryId);

    if (!invigilators || invigilators.length === 0) {
        return <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No invigilators assigned</Box>;
    }

    return (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {invigilators.map((inv) => (
                <Box key={inv.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1, borderRadius: '8px', bgcolor: 'action.hover' }}>
                    <HowToRegIcon sx={{ height: 16, width: 16 }} />
                    <Box component="span" sx={{ fontSize: '0.875rem' }}>
                        {inv.staff?.profiles?.full_name?.trim() || `${inv.staff?.users?.first_name ?? ''} ${inv.staff?.users?.last_name ?? ''}`.trim() || 'Unknown'}
                    </Box>
                    <Badge variant={inv.role === 'chief_invigilator' ? 'default' : 'outline'} sx={{ fontSize: '0.75rem' }}>
                        {inv.role}
                    </Badge>
                    <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{inv.room}</Box>
                </Box>
            ))}
        </Box>
    );
}

export function UnassignedExams({ timetable, onAssign }: { timetable: ExamTimetableEntry[]; onAssign: (entry: ExamTimetableEntry) => void }) {
    const unassigned = timetable.filter((entry) => (entry.invigilator_assignments?.count ?? 0) === 0);

    if (unassigned.length === 0) {
        return (
            <Card>
                <CardContent sx={{ pt: 3 }}>
                    <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                        All exams have invigilators assigned
                    </Box>
                </CardContent>
            </Card>
        );
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {unassigned.map((entry) => (
                <Card key={entry.id}>
                    <CardContent sx={{ pt: 3 }}>
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                            <div>
                                <Box component="h4" sx={{ fontWeight: 600 }}>{entry.subjects?.name} - {entry.grade_levels?.name}</Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                                        {format(new Date(entry.exam_date), 'MMM dd, yyyy')}
                                    </Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <AccessTimeIcon sx={{ height: 16, width: 16 }} />
                                        {formatDbTime(entry.start_time)} - {formatDbTime(entry.end_time)}
                                    </Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <PlaceIcon sx={{ height: 16, width: 16 }} />
                                        {entry.venue}
                                    </Box>
                                </Box>
                            </div>
                            <Button size="sm" onClick={() => onAssign(entry)}>
                                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                                Assign Invigilator
                            </Button>
                        </Box>
                    </CardContent>
                </Card>
            ))}
        </Box>
    );
}

export function AssignInvigilatorDialog({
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
        if (!examEntry) return;
        // R67: surface backend rejections + isPending-guard against double-assign.
        try {
            await assignMutation.mutateAsync({
                exam_timetable_entry_id: examEntry.id,
                ...formData,
            });
            toast.success('Invigilator assigned successfully');
            onOpenChange(false);
            setFormData({ staff_id: '', room: '', role: 'invigilator', notes: '' });
        } catch {
            toast.error('Failed to assign invigilator. Please try again.');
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
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Staff Member *</Label>
                        <StaffSelector
                            value={formData.staff_id}
                            onValueChange={(v) => setFormData({ ...formData, staff_id: v })}
                            teachingOnly={true}
                        />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Role *</Label>
                        <select
                            sx={{ width: '100%', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}
                            value={formData.role}
                            onChange={(e) => setFormData({ ...formData, role: e.target.value as InvigilatorRole })}
                        >
                            <option value="invigilator">Invigilator</option>
                            <option value="chief_invigilator">Chief Invigilator</option>
                            <option value="relief">Relief</option>
                        </select>
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Room *</Label>
                        <Input
                            value={formData.room}
                            onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                            placeholder="e.g., Hall A"
                        />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Notes (Optional)</Label>
                        <Input
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            placeholder="Any special instructions"
                        />
                    </Box>
                </Box>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={assignMutation.isPending || !formData.staff_id || !formData.room}>
                        {assignMutation.isPending ? 'Assigning…' : 'Assign'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
